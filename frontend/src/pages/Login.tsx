import React, { useState, useEffect } from 'react';
import { authUtils } from '../utils/auth';
import { useNavigate } from 'react-router-dom';

const colors = {
    primary: '#0D47A1',
    primaryHover: '#1976D2',
    backgroundDark: '#121212',
    backgroundLight: '#1E1E1E',
    borderGray: '#2A2A2A',
    primaryText: '#F5F5F5',
    secondaryText: '#B0B0B0',
    mutedText: '#808080',
    white: '#FFFFFF',
    success: '#00C853',
    warning: '#FFB300',
    error: '#D32F2F',
};

const Login = () => {
    const [formData, setFormData] = useState({ email: '', password: '' });
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const checkAuthStatus = async () => {
            try {
                const user = await authUtils.getCurrentUser();
                if (user) {
                    navigate('/dashboard');
                }
            } catch (error) {
                console.error('Error checking auth status:', error);
            }
        };

        checkAuthStatus();
    }, [navigate]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
        setError('');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.email || !formData.password) {
            setError('Please enter both email and password');
            return;
        }

        setIsProcessing(true);
        setError('');

        try {
            if (isSignUp) {
                // Sign up flow
                const { data, error } = await authUtils.signUpWithEmail(formData.email, formData.password);

                if (error) {
                    console.error('Sign up error:', error);
                    setError(error.message || 'Sign up failed. Please try again.');
                    setIsProcessing(false);
                    return;
                }

                if (data?.user) {
                    // Wait a moment for auth state to propagate
                    setTimeout(() => {
                        navigate('/dashboard');
                    }, 100);
                } else {
                    setError('Account creation failed. Please try again.');
                    setIsProcessing(false);
                }
            } else {
                // Sign in flow
                const { data, error } = await authUtils.signInWithEmail(formData.email, formData.password);

                if (error) {
                    console.error('Sign in error:', error);
                    setError(error.message || 'Login failed. Please check your credentials.');
                    setIsProcessing(false);
                    return;
                }

                if (data?.user) {
                    // Wait a moment for auth state to propagate
                    setTimeout(() => {
                        navigate('/dashboard');
                    }, 100);
                } else {
                    setError('User information missing. Please try signing in again.');
                    setIsProcessing(false);
                }
            }
        } catch (error: any) {
            console.error('Authentication error:', error);
            setError('An unexpected error occurred. Please try again.');
            setIsProcessing(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsProcessing(true);
        setError('');

        try {
            const { error } = await authUtils.signInWithGoogle();

            if (error) {
                console.error('Google sign in error:', error);
                setError(`Google sign in error: ${error.message}`);
                setIsProcessing(false);
            }
            // Note: Google sign in will redirect automatically, so we don't set processing to false here
        } catch (error: any) {
            console.error('Authentication error:', error);
            setError('Google sign in failed. Please try again.');
            setIsProcessing(false);
        }
    };

    return (
        <div
            className="min-h-screen flex items-center justify-center"
            style={{ backgroundColor: colors.backgroundDark }}
        >
            <div className="max-w-md w-full mx-4">
                <div
                    className="rounded-2xl shadow-2xl p-8 hover:shadow-blue-500/10 transition-all duration-300"
                    style={{
                        backgroundColor: colors.backgroundLight,
                        border: `1px solid ${colors.borderGray}`,
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)'
                    }}
                >
                    {/* Logo */}
                    <div className="text-center mb-8">
                        <div className="flex items-center justify-center space-x-3 mb-6">
                            <img className="w-8 h-8 rounded-lg" src="/logo.png" alt="logo" />
                            <span
                                className="text-3xl font-bold tracking-tight"
                                style={{
                                    color: colors.primaryText,
                                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                                }}
                            >
                                Gram<span style={{ color: colors.primary }}>Funnels</span>
                            </span>
                        </div>
                        <h1
                            className="text-3xl font-bold mb-3 tracking-tight"
                            style={{
                                color: colors.primaryText,
                                fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                            }}
                        >
                            {isSignUp ? 'Create Account' : 'Welcome Back'}
                        </h1>
                        <p
                            className="text-base"
                            style={{ color: colors.secondaryText }}
                        >
                            {isSignUp ? 'Start automating your DMs today' : 'Sign in to continue your automation'}
                        </p>
                    </div>

                    {error && (
                        <div
                            className="mb-6 p-4 rounded-lg border"
                            style={{
                                backgroundColor: 'rgba(211, 47, 47, 0.1)',
                                color: colors.error,
                                border: `1px solid ${colors.error}`,
                                boxShadow: '0 0 0 3px rgba(211, 47, 47, 0.1)'
                            }}
                        >
                            <div className="text-sm font-medium">{error}</div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6 mb-8">
                        <div>
                            <input
                                type="email"
                                name="email"
                                placeholder="Email address"
                                value={formData.email}
                                onChange={handleInputChange}
                                className="w-full p-4 rounded-xl border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                                style={{
                                    backgroundColor: colors.backgroundDark,
                                    borderColor: colors.borderGray,
                                    color: colors.primaryText,
                                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                                }}
                                required
                            />
                        </div>

                        <div>
                            <input
                                type="password"
                                name="password"
                                placeholder="Password"
                                value={formData.password}
                                onChange={handleInputChange}
                                className="w-full p-4 rounded-xl border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                                style={{
                                    backgroundColor: colors.backgroundDark,
                                    borderColor: colors.borderGray,
                                    color: colors.primaryText,
                                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                                }}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isProcessing}
                            className="w-full py-4 rounded-xl font-bold text-lg disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            style={{
                                backgroundColor: colors.primary,
                                color: colors.white,
                                boxShadow: isProcessing
                                    ? 'none'
                                    : '0 4px 16px rgba(13, 71, 161, 0.3), 0 0 0 1px rgba(13, 71, 161, 0.1)',
                                fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                            }}
                            onMouseEnter={(e) => {
                                if (!isProcessing) {
                                    e.currentTarget.style.backgroundColor = colors.primaryHover;
                                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(25, 118, 210, 0.4), 0 0 0 1px rgba(25, 118, 210, 0.2)';
                                }
                            }}
                            onMouseLeave={(e) => {
                                if (!isProcessing) {
                                    e.currentTarget.style.backgroundColor = colors.primary;
                                    e.currentTarget.style.boxShadow = '0 4px 16px rgba(13, 71, 161, 0.3), 0 0 0 1px rgba(13, 71, 161, 0.1)';
                                }
                            }}
                        >
                            {isProcessing ? (
                                <div className="flex items-center justify-center space-x-2">
                                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    <span>{isSignUp ? 'Creating Account...' : 'Signing In...'}</span>
                                </div>
                            ) : (
                                isSignUp ? 'Create Account' : 'Sign In'
                            )}
                        </button>
                    </form>

                    <div className="relative mb-8">
                        <div className="absolute inset-0 flex items-center">
                            <div
                                className="w-full border-t"
                                style={{ borderColor: colors.borderGray }}
                            ></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span
                                className="px-4"
                                style={{
                                    backgroundColor: colors.backgroundLight,
                                    color: colors.mutedText,
                                    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                                }}
                            >
                                or continue with
                            </span>
                        </div>
                    </div>

                    <button
                        onClick={handleGoogleSignIn}
                        disabled={isProcessing}
                        className="w-full p-4 rounded-xl border font-medium flex items-center justify-center gap-3 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed hover:border-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-500/50"
                        style={{
                            backgroundColor: colors.backgroundLight,
                            borderColor: colors.borderGray,
                            color: colors.primaryText,
                            fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                        }}
                        onMouseEnter={(e) => {
                            if (!isProcessing) {
                                e.currentTarget.style.backgroundColor = colors.backgroundDark;
                                e.currentTarget.style.borderColor = '#404040';
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (!isProcessing) {
                                e.currentTarget.style.backgroundColor = colors.backgroundLight;
                                e.currentTarget.style.borderColor = colors.borderGray;
                            }
                        }}
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                        {isProcessing ? (
                            <div className="flex items-center space-x-2">
                                <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                                <span>Processing...</span>
                            </div>
                        ) : (
                            isSignUp ? 'Sign Up with Google' : 'Sign In with Google'
                        )}
                    </button>

                    <div className="mt-8 text-center">
                        <p
                            className="text-sm"
                            style={{
                                color: colors.secondaryText,
                                fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif'
                            }}
                        >
                            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
                            <button
                                onClick={() => setIsSignUp(!isSignUp)}
                                className="font-semibold hover:underline transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded px-1"
                                style={{ color: colors.primary }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.color = colors.primaryHover;
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.color = colors.primary;
                                }}
                            >
                                {isSignUp ? 'Sign in here' : 'Sign up here'}
                            </button>
                        </p>
                    </div>
                </div>
            </div>

            <style jsx>{`
                input::placeholder {
                    color: ${colors.mutedText};
                    opacity: 1;
                }
                
                input:focus::placeholder {
                    color: ${colors.secondaryText};
                }
                
                @keyframes glow {
                    0%, 100% { box-shadow: 0 4px 16px rgba(13, 71, 161, 0.3), 0 0 0 1px rgba(13, 71, 161, 0.1); }
                    50% { box-shadow: 0 6px 20px rgba(13, 71, 161, 0.4), 0 0 0 1px rgba(13, 71, 161, 0.15); }
                }
                
                button[type="submit"]:not(:disabled):hover {
                    animation: glow 2s ease-in-out infinite;
                }
            `}</style>
        </div>
    );
};

export default Login;