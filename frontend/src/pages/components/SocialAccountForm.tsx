import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle,
    Settings,
    Shield,
    Eye,
    EyeOff,
    Play,
    Save,
    AlertTriangle,
    Info,
    Clock,
    Loader2,
    X,
    Instagram,
    Twitter,
    Linkedin,
    Users,
    Key,
    Cookie,
    Globe,
    RefreshCw
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { API_BASE_URL } from '../../config/api';
import { checkAccountLimits, getAccountLimitMessage, type AccountLimitCheck } from '../../utils/accountLimits';
import ConnectionTutorial from '../../components/ConnectionTutorial';
import CheckpointModal from '../../components/CheckpointModal';
import { useToast } from '../../contexts/ToastContext';
import { fetchPlatforms } from '../../utils/platformQueries';

interface Platform {
    id: string;
    name: string;
    display_name: string;
    is_active: boolean;
    coming_soon: boolean;
    created_at?: string;
}

interface SocialAccountFormProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const PROXY_COUNTRIES = {
    "ar": "Argentina",
    "au": "Australia",
    "at": "Austria",
    "bd": "Bangladesh",
    "be": "Belgium",
    "bg": "Bulgaria",
    "br": "Brazil",
    "ca": "Canada",
    "cn": "China",
    "co": "Colombia",
    "cy": "Cyprus",
    "cz": "Czechia",
    "dk": "Denmark",
    "eg": "Egypt",
    "ee": "Estonia",
    "fr": "France",
    "de": "Germany",
    "hk": "Hong Kong",
    "in": "India",
    "id": "Indonesia",
    "ie": "Ireland",
    "it": "Italy",
    "jp": "Japan",
    "my": "Malaysia",
    "ma": "Morocco",
    "mx": "Mexico",
    "nl": "Netherlands",
    "no": "Norway",
    "pk": "Pakistan",
    "pl": "Poland",
    "pt": "Portugal",
    "ro": "Romania",
    "sa": "Saudi Arabia",
    "sg": "Singapore",
    "za": "South Africa",
    "es": "Spain",
    "se": "Sweden",
    "ch": "Switzerland",
    "th": "Thailand",
    "tn": "Tunisia",
    "tr": "Turkey",
    "ua": "Ukraine",
    "ae": "United Arab Emirates",
    "gb": "United Kingdom",
    "us": "United States"
};

const SocialAccountForm: React.FC<SocialAccountFormProps> = ({ isOpen, onClose, onSuccess }) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [platforms, setPlatforms] = useState<Platform[]>([]);
    const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [showSecretKey, setShowSecretKey] = useState(false);
    const [validatingCookies, setValidatingCookies] = useState(false);
    const [cookieValidation, setCookieValidation] = useState<{success: boolean, error?: string} | null>(null);
    const [accountLimitCheck, setAccountLimitCheck] = useState<AccountLimitCheck | null>(null);
    const [checkingLimits, setCheckingLimits] = useState(false);
    const [authType, setAuthType] = useState<'credentials' | 'cookies'>('credentials');
    const [showCheckpointModal, setShowCheckpointModal] = useState(false);
    const [checkpointData, setCheckpointData] = useState<any>(null);
    const [sessionId, setSessionId] = useState('');
    const [userAgent, setUserAgent] = useState('');
    const [liAt, setLiAt] = useState('');
    const [allowedPlatforms, setAllowedPlatforms] = useState<string[] | null>(null);
    const [proxyCountry, setProxyCountry] = useState('');
    const [authError, setAuthError] = useState<{message: string, type?: string} | null>(null);

    const [formData, setFormData] = useState({
        username: '',
        password: '',
        secretKey: '',
        cookies: '',
        proxyUrl: ''
    });

    const steps = [
        { id: 1, title: 'Account', icon: Users, description: 'Enter account details' },
        { id: 2, title: 'Authentication', icon: Shield, description: 'Setup authentication' },
        { id: 3, title: 'Review', icon: CheckCircle, description: 'Review and add account' }
    ];

    useEffect(() => {
        if (isOpen) {
            loadPlatforms();
            loadAllowedPlatforms();
            resetForm();
            checkLimits();
        }
    }, [isOpen]);

    // Auto-select LinkedIn platform when platforms are loaded
    useEffect(() => {
        if (isOpen && platforms.length > 0 && !selectedPlatform) {
            const linkedinPlatform = platforms.find(p => p.name === 'linkedin');
            if (linkedinPlatform) {
                setSelectedPlatform(linkedinPlatform);
            }
        }
    }, [isOpen, platforms, selectedPlatform]);

    // Debug logging for button state
    useEffect(() => {
        if (currentStep === 3) {
            console.log('Final Step Debug:', {
                currentStep,
                canProceed: canProceed(currentStep),
                loading,
                accountLimitCheck,
                canAddAccount: accountLimitCheck?.canAddAccount,
                selectedPlatform,
                formData: {
                    username: formData.username,
                    hasPassword: !!formData.password,
                    hasCookies: !!formData.cookies,
                    hasSecretKey: !!formData.secretKey
                }
            });
        }
    }, [currentStep, formData, accountLimitCheck, loading, selectedPlatform]);

    const checkLimits = async () => {
        setCheckingLimits(true);
        try {
            const limitCheck = await checkAccountLimits();
            setAccountLimitCheck(limitCheck);
        } catch (error) {
            console.error('Error checking account limits:', error);
            setAccountLimitCheck({
                canAddAccount: false,
                currentCount: 0,
                limit: 0,
                planType: 'unknown',
                error: 'Failed to check account limits'
            });
        } finally {
            setCheckingLimits(false);
        }
    };

    const loadPlatforms = async () => {
        try {
            const platformsData = await fetchPlatforms();
            setPlatforms(platformsData);
        } catch (error) {
            console.error('Error fetching platforms:', error);
        }
    };

    const loadAllowedPlatforms = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: subscription, error } = await supabase
                .from('subscriptions')
                .select('allowed_platforms')
                .eq('user_id', user.id)
                .single();

            if (error) {
                console.error('Error fetching subscription:', error);
                // Default to all platforms if no subscription or error
                setAllowedPlatforms(['twitter', 'instagram', 'linkedin']);
                return;
            }

            // If allowed_platforms exists, use it; otherwise default to all platforms
            const platforms = subscription?.allowed_platforms || ['twitter', 'instagram', 'linkedin'];
            setAllowedPlatforms(platforms);
        } catch (error) {
            console.error('Error loading allowed platforms:', error);
            // Default to all platforms on error
            setAllowedPlatforms(['twitter', 'instagram', 'linkedin']);
        }
    };

    const resetForm = () => {
        setFormData({
            username: '',
            password: '',
            secretKey: '',
            cookies: '',
            proxyUrl: ''
        });
        setSelectedPlatform(null);
        setCurrentStep(1);
        setCookieValidation(null);
        setShowPassword(false);
        setShowSecretKey(false);
        setAuthType('credentials');
        setShowCheckpointModal(false);
        setCheckpointData(null);
        setSessionId('');
        setUserAgent('');
        setLiAt('');
        setProxyCountry('');
        setAuthError(null);
    };

    const validateCookies = async () => {
        if (!formData.cookies.trim() || !selectedPlatform) return;

        setValidatingCookies(true);
        setCookieValidation(null);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            
            const response = await fetch(`${API_BASE_URL}/social-accounts/validate-cookies`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    platform: selectedPlatform.name,
                    cookies: JSON.parse(formData.cookies)
                })
            });

            const result = await response.json();
            setCookieValidation({ 
                success: response.ok, 
                error: response.ok ? undefined : result.error || 'Validation failed'
            });
        } catch (error) {
            setCookieValidation({ success: false, error: 'Invalid cookie format or validation failed' });
        } finally {
            setValidatingCookies(false);
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        setAuthError(null); // Clear any previous errors

        try {
            // Check account limits before submitting
            const limitCheck = await checkAccountLimits();
            if (!limitCheck.canAddAccount) {
                alert(limitCheck.error || 'Account limit reached. Please upgrade your plan to add more accounts.');
                setLoading(false);
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            let authData: any = {};

            // Instagram authentication (Unipile)
            if (selectedPlatform?.name === 'instagram') {
                authData.authType = authType;

                if (authType === 'credentials') {
                    authData.password = formData.password;
                    if (userAgent) authData.userAgent = userAgent;
                } else if (authType === 'cookies') {
                    authData.sessionid = sessionId;
                    if (userAgent) authData.userAgent = userAgent;
                }

                // Add proxy country if selected
                if (proxyCountry) authData.country = proxyCountry;
            }
            // LinkedIn authentication (Unipile)
            else if (selectedPlatform?.name === 'linkedin') {
                authData.authType = authType;

                if (authType === 'credentials') {
                    authData.password = formData.password;
                    if (userAgent) authData.userAgent = userAgent;
                } else if (authType === 'cookies') {
                    authData.li_at = liAt;
                    if (userAgent) authData.userAgent = userAgent;
                }

                // Add proxy country if selected
                if (proxyCountry) authData.country = proxyCountry;
            }
            // Twitter authentication (Playwright)
            else if (selectedPlatform?.name === 'twitter') {
                authData = {
                    cookies: formData.cookies
                };
            }

            const accountPayload = {
                platform: selectedPlatform?.name,
                username: formData.username,
                authData,
                proxyUrl: formData.proxyUrl || null
            };

            const response = await fetch(`${API_BASE_URL}/social-accounts`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(accountPayload)
            });

            const data = await response.json();

            // Handle checkpoint required (202)
            if (response.status === 202) {
                setCheckpointData(data);
                setShowCheckpointModal(true);
                setLoading(false);
                return;
            }

            if (response.ok) {
                showSuccessToast('Account connected successfully!', {
                    title: '🎉 Account Added',
                    duration: 4000
                });
                onSuccess();
                onClose();
                resetForm();
            } else {
                // Set error state instead of showing toast/alert
                setAuthError({
                    message: data.error || 'Failed to add account',
                    type: data.errorType
                });
                // Go back to step 2 (authentication) to allow retry
                setCurrentStep(2);
            }
        } catch (error: any) {
            console.error('Error adding account:', error);
            setAuthError({
                message: error.message || 'Failed to add account. Please try again.'
            });
            // Go back to step 3 (authentication) to allow retry
            setCurrentStep(3);
        } finally {
            setLoading(false);
        }
    };

    const handleCheckpointSuccess = () => {
        setShowCheckpointModal(false);
        setCheckpointData(null);
        showSuccessToast('Account connected successfully!', {
            title: '🎉 Account Added',
            duration: 4000
        });
        onSuccess();
        onClose();
        resetForm();
    };

    const handleCheckpointCancel = () => {
        setShowCheckpointModal(false);
        setCheckpointData(null);
    };

    const canProceed = (step: number) => {
        switch (step) {
            case 1:
                return formData.username.trim() !== '';
            case 2:
                if (selectedPlatform?.name === 'instagram') {
                    if (authType === 'credentials') {
                        return formData.password.trim() !== '';
                    } else if (authType === 'cookies') {
                        return sessionId.trim() !== '';
                    }
                } else if (selectedPlatform?.name === 'linkedin') {
                    if (authType === 'credentials') {
                        return formData.password.trim() !== '';
                    } else if (authType === 'cookies') {
                        return liAt.trim() !== '';
                    }
                } else if (selectedPlatform?.name === 'twitter') {
                    return formData.cookies.trim() !== '';
                }
                return true;
            case 3:
                // Review step - all previous validations passed, can submit
                return true;
            default:
                return false;
        }
    };

    const getPlatformIcon = (platform: string) => {
        switch (platform) {
            case 'instagram':
                return <Instagram className="w-5 h-5" />;
            case 'twitter':
                return <Twitter className="w-5 h-5" />;
            case 'linkedin':
                return <Linkedin className="w-5 h-5" />;
            default:
                return <Users className="w-5 h-5" />;
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-[#1A1A1A] border border-[#333333] rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-[#333333] flex-shrink-0">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Add LinkedIn Account</h2>
                        <p className="text-sm text-[#808080] mt-1">Step {currentStep} of {steps.length}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                {/* Progress Bar */}
                <div className="px-6 py-4 bg-[#151515] border-b border-[#333333] flex-shrink-0">
                    <div className="flex items-center space-x-4">
                        {steps.map((step, index) => (
                            <React.Fragment key={step.id}>
                                <div className="flex flex-col items-center">
                                    <div className={`
                                        w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                                        ${currentStep >= step.id 
                                            ? 'bg-[#1D9BF0] text-white' 
                                            : 'bg-[#2A2A2A] text-[#808080]'
                                        }
                                    `}>
                                        {currentStep > step.id ? (
                                            <CheckCircle className="w-4 h-4" />
                                        ) : (
                                            <step.icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <span className="text-xs text-[#808080] mt-1 text-center">{step.title}</span>
                                </div>
                                {index < steps.length - 1 && (
                                    <div className={`
                                        flex-1 h-0.5 
                                        ${currentStep > step.id ? 'bg-[#1D9BF0]' : 'bg-[#333333]'}
                                    `} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                {/* Account Limit Information */}
                {accountLimitCheck && (
                    <div className={`mx-6 mt-4 p-4 rounded-lg ${
                        accountLimitCheck.canAddAccount 
                            ? 'bg-[#16A34A]/10 border border-[#16A34A]/20' 
                            : 'bg-[#D32F2F]/10 border border-[#D32F2F]/20'
                    }`}>
                        <div className="flex items-start space-x-3">
                            {accountLimitCheck.canAddAccount ? (
                                <CheckCircle className="w-5 h-5 text-[#16A34A] flex-shrink-0 mt-0.5" />
                            ) : (
                                <AlertTriangle className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                            )}
                            <div>
                                <h4 className={`font-medium mb-1 ${
                                    accountLimitCheck.canAddAccount ? 'text-[#16A34A]' : 'text-[#D32F2F]'
                                }`}>
                                    {accountLimitCheck.canAddAccount ? 'Ready to Add Account' : 'Account Limit Reached'}
                                </h4>
                                <p className={`text-sm ${
                                    accountLimitCheck.canAddAccount ? 'text-[#16A34A]/80' : 'text-[#D32F2F]/80'
                                }`}>
                                    {getAccountLimitMessage(accountLimitCheck)}
                                </p>
                                {!accountLimitCheck.canAddAccount && accountLimitCheck.planType === 'free' && (
                                    <p className="text-sm text-[#D32F2F]/60 mt-2">
                                        <a href="/billing" className="underline hover:no-underline">Upgrade your plan</a> to add more social media accounts.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Loading State for Limit Check */}
                {checkingLimits && (
                    <div className="mx-6 mt-4 p-4 bg-[#2A2A2A] border border-[#333333] rounded-lg">
                        <div className="flex items-center space-x-3">
                            <Loader2 className="w-5 h-5 animate-spin text-[#1D9BF0]" />
                            <p className="text-sm text-[#808080]">Checking account limits...</p>
                        </div>
                    </div>
                )}

                {/* Content */}
                <div className="p-6 overflow-y-auto flex-1">
                    {currentStep === 1 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">LinkedIn Account Details</h3>
                                <div className="space-y-4">
                                    {selectedPlatform && (
                                        <div className="flex items-center space-x-3 p-4 bg-[#0A66C2]/10 rounded-lg border border-[#0A66C2]/20">
                                            {getPlatformIcon(selectedPlatform.name)}
                                            <div>
                                                <span className="font-medium text-white">{selectedPlatform.display_name}</span>
                                                <p className="text-xs text-[#808080] mt-0.5">Connect your LinkedIn account to track intent signals</p>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                            Email Address
                                        </label>
                                        <input
                                            type="email"
                                            value={formData.username}
                                            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                            placeholder="your.email@example.com"
                                            className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                        />
                                        <p className="text-xs text-[#808080] mt-1">
                                            Use the email address you use to log in to LinkedIn
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {currentStep === 2 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Authentication Setup</h3>

                                {/* Authentication Error Banner */}
                                {authError && (
                                    <div className="bg-[#D32F2F]/10 border border-[#D32F2F]/20 rounded-lg p-4 mb-4">
                                        <div className="flex items-start space-x-3">
                                            <AlertTriangle className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                                            <div className="flex-1">
                                                <h4 className="font-medium text-[#D32F2F] mb-1">Connection Failed</h4>
                                                <p className="text-sm text-[#D32F2F]/80 mb-3">
                                                    {authError.message}
                                                </p>

                                                {/* Helpful suggestions based on error type */}
                                                {authError.type === 'errors/unknown_authentication_context' && (
                                                    <div className="bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-lg p-3 mb-3">
                                                        <div className="flex items-start space-x-2">
                                                            <Info className="w-4 h-4 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                                            <div className="text-xs text-[#1D9BF0]">
                                                                <p className="font-medium mb-1">Quick Fixes:</p>
                                                                <ul className="list-disc list-inside space-y-1 opacity-90">
                                                                    <li>Add a <strong>User Agent</strong> string below (recommended)</li>
                                                                    <li>Select a <strong>Proxy Location</strong> near you</li>
                                                                    <li>Try <strong>Cookie Authentication</strong> instead</li>
                                                                    <li>Login via browser first, then retry</li>
                                                                </ul>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Generic retry suggestion */}
                                                {!authError.type && (
                                                    <div className="bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-lg p-3 mb-3">
                                                        <div className="flex items-start space-x-2">
                                                            <Info className="w-4 h-4 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                                            <div className="text-xs text-[#1D9BF0]">
                                                                <p className="font-medium mb-1">Try these solutions:</p>
                                                                <ul className="list-disc list-inside space-y-1 opacity-90">
                                                                    <li>Double-check your credentials</li>
                                                                    <li>Add a User Agent and Proxy Location</li>
                                                                    <li>Wait a minute and try again</li>
                                                                    <li>Use Cookie Authentication for better reliability</li>
                                                                </ul>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => setAuthError(null)}
                                                        className="flex items-center space-x-2 px-4 py-2 bg-[#1D9BF0] hover:bg-[#1A8CD8] text-white rounded-lg text-sm transition-colors"
                                                    >
                                                        <RefreshCw className="w-4 h-4" />
                                                        <span>Try Again</span>
                                                    </button>
                                                    {authType === 'credentials' && (
                                                        <button
                                                            onClick={() => {
                                                                setAuthType('cookies');
                                                                setAuthError(null);
                                                            }}
                                                            className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-[#1D9BF0] border border-[#1D9BF0] rounded-lg text-sm transition-colors"
                                                        >
                                                            Switch to Cookies
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Instagram & LinkedIn - Auth Type Selector */}
                                {(selectedPlatform?.name === 'instagram' || selectedPlatform?.name === 'linkedin') && (
                                    <div className="space-y-4">
                                        {/* Auth Type Selector */}
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Authentication Method
                                            </label>
                                            <div className="grid grid-cols-2 gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setAuthType('credentials')}
                                                    className={`p-3 rounded-lg border text-left transition-all ${
                                                        authType === 'credentials'
                                                            ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                            : 'border-[#333333] bg-[#2A2A2A] hover:border-[#1D9BF0]/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center space-x-2">
                                                        <Key className="w-4 h-4" />
                                                        <span className="font-medium text-white">Credentials</span>
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">Username & Password</p>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setAuthType('cookies')}
                                                    className={`p-3 rounded-lg border text-left transition-all ${
                                                        authType === 'cookies'
                                                            ? 'border-[#1D9BF0] bg-[#1D9BF0]/10'
                                                            : 'border-[#333333] bg-[#2A2A2A] hover:border-[#1D9BF0]/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center space-x-2">
                                                        <Cookie className="w-4 h-4" />
                                                        <span className="font-medium text-white">Cookies</span>
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">Browser Session</p>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Credentials Auth */}
                                        {authType === 'credentials' && (
                                            <>
                                                <div>
                                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                        Password
                                                    </label>
                                                    <div className="relative">
                                                        <Key className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                        <input
                                                            type={showPassword ? 'text' : 'password'}
                                                            value={formData.password}
                                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                                            placeholder={`${selectedPlatform?.display_name} password`}
                                                            className="w-full pl-10 pr-10 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowPassword(!showPassword)}
                                                            className="absolute right-3 top-2.5 p-0.5 hover:bg-[#333333] rounded transition-colors"
                                                        >
                                                            {showPassword ? <EyeOff className="w-4 h-4 text-[#808080]" /> : <Eye className="w-4 h-4 text-[#808080]" />}
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 p-3 rounded-lg">
                                                    <div className="flex items-start space-x-2">
                                                        <Info className="w-4 h-4 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                                        <div className="text-xs text-[#1D9BF0]">
                                                            <p className="font-medium">Credentials authentication may take 1-2 minutes</p>
                                                            <p className="mt-1 opacity-80">
                                                                If your account has 2FA enabled, you'll be prompted to verify.
                                                                For faster setup, consider using cookie authentication instead.
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                        Proxy Location (Optional)
                                                    </label>
                                                    <div className="relative">
                                                        <Globe className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                        <select
                                                            value={proxyCountry}
                                                            onChange={(e) => setProxyCountry(e.target.value)}
                                                            className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                                        >
                                                            <option value="">Auto (based on your IP)</option>
                                                            {Object.entries(PROXY_COUNTRIES).map(([code, name]) => (
                                                                <option key={code} value={code}>{name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Choosing a proxy location near to you is recommended
                                                    </p>
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                        User Agent (Optional)
                                                    </label>
                                                    <div className="relative">
                                                        <Globe className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                        <input
                                                            type="text"
                                                            value={userAgent}
                                                            onChange={(e) => setUserAgent(e.target.value)}
                                                            placeholder="Browser user agent string"
                                                            className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                        />
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Recommended for better reliability.{' '}
                                                        <a
                                                            href="https://www.whatismybrowser.com/detect/what-is-my-user-agent/"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-[#1D9BF0] hover:underline"
                                                        >
                                                            Click here to find yours
                                                        </a>
                                                    </p>
                                                </div>
                                            </>
                                        )}

                                        {/* Cookies Auth */}
                                        {authType === 'cookies' && (
                                            <>
                                                {selectedPlatform?.name === 'instagram' && (
                                                    <div>
                                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                            Session ID (sessionid cookie)
                                                        </label>
                                                        <div className="relative">
                                                            <Cookie className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                            <input
                                                                type="text"
                                                                value={sessionId}
                                                                onChange={(e) => setSessionId(e.target.value)}
                                                                placeholder="Instagram sessionid cookie value"
                                                                className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none font-mono text-xs"
                                                            />
                                                        </div>
                                                        <p className="text-xs text-[#808080] mt-1">
                                                            Found in browser cookies after logging into Instagram
                                                        </p>
                                                    </div>
                                                )}

                                                {selectedPlatform?.name === 'linkedin' && (
                                                    <div>
                                                        <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                            LinkedIn Cookie (li_at)
                                                        </label>
                                                        <div className="relative">
                                                            <Cookie className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                            <input
                                                                type="text"
                                                                value={liAt}
                                                                onChange={(e) => setLiAt(e.target.value)}
                                                                placeholder="LinkedIn li_at cookie value"
                                                                className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none font-mono text-xs"
                                                            />
                                                        </div>
                                                        <p className="text-xs text-[#808080] mt-1">
                                                            Found in browser cookies after logging into LinkedIn
                                                        </p>
                                                    </div>
                                                )}

                                                <div>
                                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                        Proxy Location (Optional)
                                                    </label>
                                                    <div className="relative">
                                                        <Globe className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                        <select
                                                            value={proxyCountry}
                                                            onChange={(e) => setProxyCountry(e.target.value)}
                                                            className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                                        >
                                                            <option value="">Auto (based on your IP)</option>
                                                            {Object.entries(PROXY_COUNTRIES).map(([code, name]) => (
                                                                <option key={code} value={code}>{name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Choosing a proxy location near to you is recommended
                                                    </p>
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                        User Agent (Recommended)
                                                    </label>
                                                    <div className="relative">
                                                        <Globe className="absolute left-3 top-2.5 w-4 h-4 text-[#808080]" />
                                                        <input
                                                            type="text"
                                                            value={userAgent}
                                                            onChange={(e) => setUserAgent(e.target.value)}
                                                            placeholder="Browser user agent string"
                                                            className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                                        />
                                                    </div>
                                                    <p className="text-xs text-[#808080] mt-1">
                                                        Must match the browser where you exported the cookies.{' '}
                                                        <a
                                                            href="https://www.whatismybrowser.com/detect/what-is-my-user-agent/"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-[#1D9BF0] hover:underline"
                                                        >
                                                            Click here to find yours
                                                        </a>
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}

                                {/* Twitter - Cookie Auth Only */}
                                {selectedPlatform?.name === 'twitter' && (
                                    <div className="space-y-6">
                                        {/* Tutorial Section */}
                                        <ConnectionTutorial platform="twitter" />

                                        {/* Cookie Input Section */}
                                        <div>
                                            <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                                Browser Cookies (JSON Format)
                                            </label>
                                            <div className="relative">
                                                <Cookie className="absolute left-3 top-3 w-4 h-4 text-[#808080]" />
                                                <textarea
                                                    value={formData.cookies}
                                                    onChange={(e) => setFormData({ ...formData, cookies: e.target.value })}
                                                    placeholder='[{"name":"auth_token","value":"...","domain":".twitter.com"}]'
                                                    rows="4"
                                                    className="w-full pl-10 pr-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none resize-none font-mono text-xs"
                                                />
                                            </div>
                                            <div className="flex items-center justify-between mt-2">
                                                <p className="text-xs text-[#808080]">
                                                    Export cookies from your browser after logging into Twitter
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={validateCookies}
                                                    disabled={!formData.cookies.trim() || validatingCookies}
                                                    className="px-3 py-1 bg-[#1D9BF0] hover:bg-[#1A8CD8] disabled:bg-[#333333] disabled:text-[#808080] text-white text-xs rounded transition-colors"
                                                >
                                                    {validatingCookies ? (
                                                        <>
                                                            <Loader2 className="w-3 h-3 animate-spin inline mr-1" />
                                                            Validating...
                                                        </>
                                                    ) : (
                                                        'Validate'
                                                    )}
                                                </button>
                                            </div>

                                            {cookieValidation && (
                                                <div className={`
                                                    p-3 rounded-lg border flex items-start space-x-2 mt-2
                                                    ${cookieValidation.success
                                                        ? 'bg-[#16A34A]/10 border-[#16A34A]/20 text-[#16A34A]'
                                                        : 'bg-[#D32F2F]/10 border-[#D32F2F]/20 text-[#D32F2F]'}
                                                `}>
                                                    {cookieValidation.success ? (
                                                        <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                                                    ) : (
                                                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                                                    )}
                                                    <div className="text-sm">
                                                        <p className="font-medium">
                                                            {cookieValidation.success ? 'Cookies valid!' : 'Validation failed'}
                                                        </p>
                                                        {cookieValidation.error && (
                                                            <p className="text-xs mt-1 opacity-80">{cookieValidation.error}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {currentStep === 3 && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-lg font-medium text-white mb-4">Review Account</h3>
                                
                                <div className="space-y-4">
                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Account Details</h4>
                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Platform:</span>
                                                <div className="flex items-center space-x-2">
                                                    {selectedPlatform && getPlatformIcon(selectedPlatform.name)}
                                                    <span className="text-white">{selectedPlatform?.display_name}</span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Email:</span>
                                                <span className="text-white">{formData.username}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-[#2A2A2A] p-4 rounded-lg border border-[#333333]">
                                        <h4 className="font-medium text-white mb-2">Authentication</h4>
                                        <div className="space-y-2 text-sm">
                                            {selectedPlatform?.name === 'instagram' && (
                                                <>
                                                    <div className="flex justify-between">
                                                        <span className="text-[#808080]">Password:</span>
                                                        <span className="text-white">{'●'.repeat(formData.password.length)}</span>
                                                    </div>
                                                    {formData.secretKey && (
                                                        <div className="flex justify-between">
                                                            <span className="text-[#808080]">2FA:</span>
                                                            <span className="text-[#16A34A]">Enabled</span>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                            {selectedPlatform?.name === 'twitter' && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Cookies:</span>
                                                    <span className="text-white">
                                                        {cookieValidation?.success ? (
                                                            <span className="text-[#16A34A]">Valid</span>
                                                        ) : (
                                                            <span className="text-[#F59E0B]">Configured</span>
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 p-4 rounded-lg">
                                        <div className="flex items-start">
                                            <Info className="w-4 h-4 text-[#1D9BF0] mt-0.5 mr-2 flex-shrink-0" />
                                            <div className="text-sm">
                                                <p className="text-[#1D9BF0] font-medium">Account will be tested after creation</p>
                                                <p className="text-[#808080] mt-1">
                                                    The system will verify the account connection and may take a few minutes to complete.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-[#151515] border-t border-[#333333] flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center space-x-3">
                        {currentStep > 1 && (
                            <button
                                onClick={() => setCurrentStep(currentStep - 1)}
                                className="flex items-center space-x-2 px-4 py-2 text-[#808080] hover:text-white hover:bg-[#2A2A2A] rounded-lg transition-colors"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                <span>Back</span>
                            </button>
                        )}
                    </div>

                    <div className="flex items-center space-x-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-[#808080] hover:text-white hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        >
                            Cancel
                        </button>

                        {currentStep < steps.length ? (
                            <button
                                onClick={() => setCurrentStep(currentStep + 1)}
                                disabled={!canProceed(currentStep) || (accountLimitCheck && !accountLimitCheck.canAddAccount)}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#1D9BF0] hover:bg-[#1A8CD8] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg transition-colors"
                            >
                                <span>Next</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        ) : (
                            <button
                                onClick={() => {
                                    console.log('Add Account Button Debug:', {
                                        loading,
                                        currentStep,
                                        canProceed: canProceed(currentStep),
                                        accountLimitCheck,
                                        canAddAccount: accountLimitCheck?.canAddAccount,
                                        formData,
                                        selectedPlatform,
                                        isDisabled: loading || !canProceed(currentStep) || (accountLimitCheck && !accountLimitCheck.canAddAccount)
                                    });
                                    handleSubmit();
                                }}
                                disabled={loading || !canProceed(currentStep) || (accountLimitCheck && !accountLimitCheck.canAddAccount)}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] disabled:bg-[#333333] disabled:text-[#808080] text-white rounded-lg transition-colors"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Adding...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        <span>Add Account</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Checkpoint Modal */}
            {showCheckpointModal && checkpointData && (
                <CheckpointModal
                    isOpen={showCheckpointModal}
                    accountId={checkpointData.account_id}
                    checkpointType={checkpointData.checkpoint_type}
                    challengeData={checkpointData.challenge_data}
                    onSuccess={handleCheckpointSuccess}
                    onCancel={handleCheckpointCancel}
                />
            )}
        </div>
    );
};

export default SocialAccountForm;