import React, { useState, useEffect, useCallback } from 'react';
import {
    X,
    AlertCircle,
    CheckCircle2,
    Clock,
    Loader2,
    Shield,
    Smartphone,
    Key,
    AlertTriangle,
    RefreshCw,
    Info
} from 'lucide-react';
import { solveCheckpoint, resendCheckpoint, getCheckpointStatus, type CheckpointStatus } from '../utils/platformQueries';
import { useToast } from '../contexts/ToastContext';

interface CheckpointModalProps {
    isOpen: boolean;
    accountId: string;
    checkpointType: string;
    challengeData?: any;
    onSuccess: () => void;
    onCancel: () => void;
}

const CheckpointModal: React.FC<CheckpointModalProps> = ({
    isOpen,
    accountId,
    checkpointType,
    challengeData,
    onSuccess,
    onCancel
}) => {
    const { success: showSuccessToast, error: showErrorToast } = useToast();
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [timeRemaining, setTimeRemaining] = useState(300); // 5 minutes in seconds
    const [attempts, setAttempts] = useState(0);
    const [maxAttempts, setMaxAttempts] = useState(3);
    const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
    const [approved, setApproved] = useState(false);
    const [resending, setResending] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);

    // Fetch initial status when modal opens
    useEffect(() => {
        if (isOpen && accountId) {
            fetchStatus();
        }
    }, [isOpen, accountId]);

    // Countdown timer
    useEffect(() => {
        if (!isOpen || timeRemaining <= 0) return;

        const timer = setInterval(() => {
            setTimeRemaining(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    handleTimeout();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [isOpen, timeRemaining]);

    // Auto-polling for IN_APP_VALIDATION
    useEffect(() => {
        if (!isOpen || checkpointType !== 'IN_APP_VALIDATION') return;

        const interval = setInterval(() => {
            fetchStatus();
        }, 2000); // Poll every 2 seconds

        setPollingInterval(interval);

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [isOpen, checkpointType]);

    // Resend cooldown timer
    useEffect(() => {
        if (!isOpen || resendCooldown <= 0) return;

        const timer = setInterval(() => {
            setResendCooldown(prev => Math.max(0, prev - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [isOpen, resendCooldown]);

    const fetchStatus = useCallback(async () => {
        try {
            const status: CheckpointStatus = await getCheckpointStatus(accountId);

            if (!status.has_checkpoint) {
                // Checkpoint resolved
                showSuccessToast('Account connected successfully!');
                onSuccess();
                return;
            }

            if (status.expired) {
                handleTimeout();
                return;
            }

            setAttempts(status.attempts || 0);
            setMaxAttempts(status.max_attempts || 3);
            setTimeRemaining(status.remaining_seconds || 0);
        } catch (err) {
            console.error('Error fetching checkpoint status:', err);
        }
    }, [accountId, onSuccess, showSuccessToast]);

    const handleTimeout = () => {
        setError('Checkpoint has expired. Please try connecting your account again.');
        showErrorToast('Verification timeout - please start over');
        setTimeout(() => {
            onCancel();
        }, 3000);
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        if (!code.trim() && checkpointType !== 'IN_APP_VALIDATION') {
            setError('Please enter the verification code');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const result = await solveCheckpoint(accountId, code);

            if (result.success) {
                showSuccessToast('Checkpoint solved successfully! Your account is now connected.');
                onSuccess();
            } else if (result.checkpoint_required) {
                // Another checkpoint (rare case)
                setError('Additional verification required. Please check your platform.');
                setAttempts(0); // Reset attempts for new checkpoint
            } else {
                // Failed attempt
                const attemptsLeft = result.attempts_remaining ?? (maxAttempts - attempts - 1);
                setAttempts(prev => prev + 1);
                setError(
                    result.error ||
                    `Incorrect code. ${attemptsLeft} attempt${attemptsLeft !== 1 ? 's' : ''} remaining.`
                );

                if (attemptsLeft <= 0) {
                    showErrorToast('Maximum attempts reached. Please try again later.');
                    setTimeout(() => {
                        onCancel();
                    }, 2000);
                }
            }
        } catch (err: any) {
            setError(err.message || 'Failed to verify code. Please try again.');
            showErrorToast(err.message || 'Verification failed');
        } finally {
            setLoading(false);
        }
    };

    const handleApprovalCheck = () => {
        setApproved(true);
        handleSubmit();
    };

    const handleResend = async () => {
        setResending(true);
        setError('');

        try {
            await resendCheckpoint(accountId);
            showSuccessToast('Verification code resent! Please check your email, SMS, or mobile app.');
            setResendCooldown(30); // 30 second cooldown before next resend
        } catch (err: any) {
            setError(err.message || 'Failed to resend code. Please try again.');
            showErrorToast(err.message || 'Failed to resend code');
        } finally {
            setResending(false);
        }
    };

    const handleTryAnotherWay = async () => {
        setLoading(true);
        setError('');

        try {
            const result = await solveCheckpoint(accountId, 'TRY_ANOTHER_WAY');

            if (result.checkpoint_required) {
                // Switched to a new checkpoint type
                showSuccessToast(`Switched to ${result.checkpoint_type} verification. Please check for a new code.`);
                // The parent component should handle reopening the modal with the new checkpoint type
                onSuccess();
            } else if (result.success) {
                showSuccessToast('Checkpoint solved successfully!');
                onSuccess();
            } else {
                setError('Unable to switch verification method. Please try again.');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to switch verification method');
            showErrorToast(err.message || 'Switch failed');
        } finally {
            setLoading(false);
        }
    };

    const formatTime = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getCheckpointIcon = () => {
        switch (checkpointType) {
            case '2FA':
            case 'OTP':
                return <Key className="w-12 h-12 text-[#00C853]" />;
            case 'IN_APP_VALIDATION':
                return <Smartphone className="w-12 h-12 text-[#FF9800]" />;
            case 'PHONE_REGISTER':
                return <Smartphone className="w-12 h-12 text-[#0D47A1]" />;
            case 'CAPTCHA':
                return <Shield className="w-12 h-12 text-[#D32F2F]" />;
            default:
                return <AlertCircle className="w-12 h-12 text-[#B0B0B0]" />;
        }
    };

    const getCheckpointTitle = () => {
        switch (checkpointType) {
            case '2FA':
                return 'Two-Factor Authentication Required';
            case 'OTP':
                return 'One-Time Password Required';
            case 'IN_APP_VALIDATION':
                return 'In-App Approval Required';
            case 'PHONE_REGISTER':
                return 'Phone Registration Required';
            case 'CAPTCHA':
                return 'CAPTCHA Verification';
            default:
                return 'Verification Required';
        }
    };

    const getCheckpointInstructions = () => {
        switch (checkpointType) {
            case '2FA':
                return 'Please enter the 6-digit code from your authenticator app.';
            case 'OTP':
                return 'Please enter the verification code sent to your registered email or phone number.';
            case 'IN_APP_VALIDATION':
                return 'Please open your mobile app and approve the login request. This modal will automatically close once approved.';
            case 'PHONE_REGISTER':
                return 'Please complete the phone registration process on the platform, then return here.';
            case 'CAPTCHA':
                return 'CAPTCHA verification is currently not supported. Please try again later or contact support.';
            default:
                return 'Please complete the verification process.';
        }
    };

    const renderCheckpointUI = () => {
        if (checkpointType === 'IN_APP_VALIDATION') {
            return (
                <div className="space-y-4">
                    <div className="flex items-center justify-center">
                        <div className="animate-pulse">
                            <Smartphone className="w-16 h-16 text-[#FF9800]" />
                        </div>
                    </div>
                    <p className="text-center text-[#B0B0B0]">
                        Waiting for approval on your mobile device...
                    </p>
                    {approved && (
                        <div className="flex items-center justify-center gap-2 text-[#00C853]">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>Verifying approval...</span>
                        </div>
                    )}
                    <div className="flex flex-col gap-2">
                        <button
                            onClick={handleApprovalCheck}
                            disabled={loading}
                            className="w-full px-4 py-3 bg-[#00C853] hover:bg-[#00E676] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? (
                                <div className="flex items-center justify-center gap-2">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>Checking...</span>
                                </div>
                            ) : (
                                "I've Approved"
                            )}
                        </button>
                        <button
                            onClick={handleTryAnotherWay}
                            disabled={loading || resending}
                            className="w-full px-4 py-3 bg-[#2A2A2A] hover:bg-[#333333] text-[#1D9BF0] border border-[#1D9BF0] rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Try Another Way (2FA/OTP)
                        </button>
                        <button
                            onClick={handleResend}
                            disabled={resending || resendCooldown > 0 || loading}
                            className="w-full px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-[#B0B0B0] rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {resending ? (
                                <div className="flex items-center justify-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Resending...</span>
                                </div>
                            ) : resendCooldown > 0 ? (
                                `Resend Notification (${resendCooldown}s)`
                            ) : (
                                <div className="flex items-center justify-center gap-2">
                                    <RefreshCw className="w-4 h-4" />
                                    <span>Resend Notification</span>
                                </div>
                            )}
                        </button>
                    </div>
                </div>
            );
        }

        if (checkpointType === 'CAPTCHA') {
            return (
                <div className="bg-[#2A2A2A] border border-[#D32F2F] rounded-lg p-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                        <div>
                            <p className="text-[#E0E0E0] font-medium">Feature Not Available</p>
                            <p className="text-[#B0B0B0] text-sm mt-1">
                                CAPTCHA verification is not currently supported. Please try connecting your account using cookies instead, or contact support for assistance.
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        if (checkpointType === 'PHONE_REGISTER') {
            return (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="bg-[#2A2A2A] border border-[#0D47A1] rounded-lg p-4">
                        <div className="flex items-start gap-3">
                            <Info className="w-5 h-5 text-[#0D47A1] flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="text-[#E0E0E0] font-medium">Phone Number Required</p>
                                <p className="text-[#B0B0B0] text-sm mt-1">
                                    Enter your phone number with country code in brackets. Format: (+1)2345678900
                                </p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[#E0E0E0] mb-2">
                            Phone Number
                        </label>
                        <input
                            type="text"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="(+1)2345678900"
                            className="w-full px-4 py-3 bg-[#2A2A2A] border border-[#404040] rounded-lg text-[#E0E0E0] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                            autoFocus
                            disabled={loading}
                        />
                        <p className="text-xs text-[#808080] mt-1">
                            Include country code in brackets, e.g., (+33)0612345678 for France
                        </p>
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !code.trim()}
                        className="w-full px-4 py-3 bg-[#0D47A1] hover:bg-[#1565C0] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <div className="flex items-center justify-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span>Submitting...</span>
                            </div>
                        ) : (
                            'Submit Phone Number'
                        )}
                    </button>
                </form>
            );
        }

        // Default: Code input for 2FA/OTP
        return (
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-[#E0E0E0] mb-2">
                        Verification Code
                    </label>
                    <input
                        type="text"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit code"
                        maxLength={6}
                        className="w-full px-4 py-3 bg-[#2A2A2A] border border-[#404040] rounded-lg text-[#E0E0E0] placeholder-[#808080] focus:outline-none focus:border-[#00C853] transition-colors text-center text-2xl tracking-widest"
                        autoFocus
                        disabled={loading}
                    />
                </div>

                <div className="flex flex-col gap-2">
                    <button
                        type="submit"
                        disabled={loading || code.length !== 6}
                        className="w-full px-4 py-3 bg-[#00C853] hover:bg-[#00E676] text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? (
                            <div className="flex items-center justify-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                <span>Verifying...</span>
                            </div>
                        ) : (
                            'Verify Code'
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={resending || resendCooldown > 0 || loading}
                        className="w-full px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-[#B0B0B0] rounded-lg text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {resending ? (
                            <div className="flex items-center justify-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Resending...</span>
                            </div>
                        ) : resendCooldown > 0 ? (
                            `Resend Code (${resendCooldown}s)`
                        ) : (
                            <div className="flex items-center justify-center gap-2">
                                <RefreshCw className="w-4 h-4" />
                                <span>Didn't receive code? Resend</span>
                            </div>
                        )}
                    </button>
                </div>
            </form>
        );
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1A1A1A] rounded-xl shadow-2xl max-w-md w-full border border-[#404040] max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="p-6 border-b border-[#404040]">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            {getCheckpointIcon()}
                            <h2 className="text-xl font-bold text-[#E0E0E0]">
                                {getCheckpointTitle()}
                            </h2>
                        </div>
                        <button
                            onClick={onCancel}
                            className="text-[#808080] hover:text-[#E0E0E0] transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Timer and Attempts */}
                    <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#FF9800]" />
                            <span className={`font-mono ${timeRemaining < 60 ? 'text-[#D32F2F]' : 'text-[#B0B0B0]'}`}>
                                {formatTime(timeRemaining)}
                            </span>
                        </div>
                        <div className="text-[#B0B0B0]">
                            Attempts: <span className={attempts >= maxAttempts - 1 ? 'text-[#D32F2F]' : 'text-[#E0E0E0]'}>{attempts}/{maxAttempts}</span>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                    {/* Instructions */}
                    <p className="text-[#B0B0B0] text-sm">
                        {getCheckpointInstructions()}
                    </p>

                    {/* Challenge Data (if any) */}
                    {challengeData && Object.keys(challengeData).length > 0 && (
                        <div className="bg-[#2A2A2A] rounded-lg p-3 text-sm">
                            <p className="text-[#808080] mb-1">Additional Info:</p>
                            <pre className="text-[#B0B0B0] whitespace-pre-wrap break-words">
                                {JSON.stringify(challengeData, null, 2)}
                            </pre>
                        </div>
                    )}

                    {/* Error Message */}
                    {error && (
                        <div className="bg-[#2A2A2A] border border-[#D32F2F] rounded-lg p-3">
                            <div className="flex items-start gap-2">
                                <AlertCircle className="w-5 h-5 text-[#D32F2F] flex-shrink-0 mt-0.5" />
                                <p className="text-[#D32F2F] text-sm">{error}</p>
                            </div>
                        </div>
                    )}

                    {/* Checkpoint-specific UI */}
                    {renderCheckpointUI()}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-[#404040] bg-[#2A2A2A] rounded-b-xl">
                    <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-[#808080] flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-[#808080]">
                            You have {formatTime(timeRemaining)} to complete this verification. After that, you'll need to start the connection process again.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckpointModal;
