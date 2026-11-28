import React, { useState } from 'react';
import { Play, X, ExternalLink, Download, AlertCircle, CheckCircle, Copy } from 'lucide-react';

// Premium UI Components
import { 
    Button, 
    Card
} from './ui';
import { theme } from '../config/theme';

interface VideoGuideProps {
    platform: string;
    isOpen: boolean;
    onClose: () => void;
}

const VideoGuide = ({ platform, isOpen, onClose }: VideoGuideProps) => {
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);
    const [copiedStep, setCopiedStep] = useState<number | null>(null);

    if (!isOpen) return null;

    const copyToClipboard = (text: string, stepIndex: number) => {
        navigator.clipboard.writeText(text);
        setCopiedStep(stepIndex);
        setTimeout(() => setCopiedStep(null), 2000);
    };

    const getGuideContent = () => {
        switch (platform) {
            case 'twitter':
                return {
                    title: 'How to Export Twitter/X Cookies',
                    videoId: 'dQw4w9WgXcQ', // Replace with actual video ID
                    videoThumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
                    description: 'Learn how to safely export your Twitter/X cookies using the Cookie-Editor browser extension.',
                    steps: [
                        {
                            title: 'Install Cookie-Editor Extension',
                            description: 'Download and install the Cookie-Editor browser extension from the official website.',
                            action: 'Visit cookie-editor.com',
                            actionUrl: 'https://cookie-editor.com',
                            warning: 'Only install from the official website to ensure security.'
                        },
                        {
                            title: 'Log in to Twitter/X',
                            description: 'Go to twitter.com or x.com and log in to your account normally.',
                            action: 'Go to Twitter',
                            actionUrl: 'https://twitter.com',
                            note: 'Make sure you\'re fully logged in and can see your home timeline.'
                        },
                        {
                            title: 'Open Cookie-Editor',
                            description: 'Click the Cookie-Editor extension icon in your browser toolbar.',
                            note: 'The icon usually appears in the top-right corner of your browser.'
                        },
                        {
                            title: 'Export Cookies',
                            description: 'In the Cookie-Editor popup, click the "Export" button at the bottom.',
                            note: 'This will copy all Twitter cookies to your clipboard as JSON.'
                        },
                        {
                            title: 'Paste in GramFunnels',
                            description: 'Go back to GramFunnels and paste the copied JSON data into the cookies field.',
                            note: 'The cookies should start with [ and end with ] - this is the JSON format we need.'
                        }
                    ],
                    tips: [
                        'Cookies expire after some time. If your account stops working, export fresh cookies.',
                        'Never share your cookies with anyone - they provide full access to your account.',
                        'Use a dedicated browser profile for your automation accounts.',
                        'Consider using a VPN or proxy for additional security.'
                    ],
                    troubleshooting: [
                        {
                            issue: 'Cookies not working',
                            solution: 'Make sure you exported cookies while logged in and that they\'re in JSON format.'
                        },
                        {
                            issue: 'Extension not showing cookies',
                            solution: 'Refresh the Twitter page and make sure you\'re logged in before opening Cookie-Editor.'
                        },
                        {
                            issue: 'JSON format error',
                            solution: 'The exported data should be a JSON array. Check that it starts with [ and ends with ].'
                        }
                    ]
                };
            case 'instagram':
                return {
                    title: 'How to Set Up Instagram Account',
                    videoId: 'dQw4w9WgXcQ', // Replace with actual video ID
                    videoThumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
                    description: 'Learn how to safely add your Instagram account with optional 2FA setup.',
                    steps: [
                        {
                            title: 'Prepare Your Account',
                            description: 'Make sure your Instagram account is in good standing and fully set up.',
                            note: 'Complete profiles with photos and bio work better for automation.'
                        },
                        {
                            title: 'Enable 2FA (Recommended)',
                            description: 'Go to Instagram Settings → Security → Two-Factor Authentication and enable it.',
                            action: 'Instagram Security Settings',
                            actionUrl: 'https://www.instagram.com/accounts/two_factor_authentication/',
                            note: 'Choose "Authentication app" method for the best compatibility.'
                        },
                        {
                            title: 'Get Your 2FA Secret Key',
                            description: 'When setting up 2FA, Instagram shows a secret key. Copy this key.',
                            note: 'It is a 32-character string of letters and digits.'
                        },
                        {
                            title: 'Add Account to GramFunnels',
                            description: 'Enter your username, password, and 2FA secret key in the form.',
                            note: 'The 2FA secret key is optional but highly recommended for account security.'
                        }
                    ],
                    tips: [
                        'Use a strong, unique password for your Instagram account.',
                        'Enable 2FA for better security and reduced chance of account suspension.',
                        'Complete your profile with a photo and bio before automation.',
                        'Start with low activity limits and gradually increase.'
                    ],
                    troubleshooting: [
                        {
                            issue: 'Login failed',
                            solution: 'Double-check your username and password. Remove @ symbol from username.'
                        },
                        {
                            issue: '2FA code invalid',
                            solution: 'Make sure you copied the full secret key, not just a 6-digit code.'
                        },
                        {
                            issue: 'Account suspended',
                            solution: 'Wait a few days and try again. Consider using a proxy and lower limits.'
                        }
                    ]
                };
            default:
                return null;
        }
    };

    const content = getGuideContent();
    if (!content) return null;

    return (
        <div style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.6)',
            overflowY: 'auto',
            height: '100%',
            width: '100%',
            zIndex: 50,
            backdropFilter: 'blur(4px)'
        }}>
            <div style={{
                position: 'relative',
                top: '20px',
                margin: '0 auto 20px',
                padding: theme.spacing.lg,
                width: '100%',
                maxWidth: '1200px',
                background: theme.colors.dark.surface,
                border: `1px solid ${theme.colors.dark.border}`,
                borderRadius: theme.borderRadius.xl,
                boxShadow: theme.shadows.xl
            }}>
                <div style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between', 
                    marginBottom: theme.spacing.lg,
                    borderBottom: `1px solid ${theme.colors.dark.border}`,
                    paddingBottom: theme.spacing.md
                }}>
                    <h2 style={{
                        fontSize: theme.typography.fontSize.xl,
                        fontWeight: theme.typography.fontWeight.bold,
                        color: theme.colors.dark.textPrimary,
                        margin: 0
                    }}>
                        {content.title}
                    </h2>
                    <button 
                        onClick={onClose}
                        style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: theme.colors.dark.textMuted,
                            transition: `color ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                            padding: theme.spacing.xs,
                            borderRadius: theme.borderRadius.md
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = theme.colors.dark.textPrimary}
                        onMouseLeave={(e) => e.currentTarget.style.color = theme.colors.dark.textMuted}
                    >
                        <X size={24} />
                    </button>
                </div>

                <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: '2fr 1fr', 
                    gap: theme.spacing.lg 
                }}>
                    {/* Video Section */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.lg }}>
                        <Card variant="elevated" style={{ padding: 0, overflow: 'hidden' }}>
                            <div style={{
                                position: 'relative',
                                background: '#000',
                                borderRadius: theme.borderRadius.lg,
                                overflow: 'hidden',
                                aspectRatio: '16 / 9'
                            }}>
                                {!isVideoLoaded ? (
                                    <div 
                                        style={{
                                            position: 'absolute',
                                            inset: 0,
                                            background: 'rgba(0, 0, 0, 0.8)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            cursor: 'pointer',
                                            transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeInOut}`
                                        }}
                                        onClick={() => setIsVideoLoaded(true)}
                                        onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.9)'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(0, 0, 0, 0.8)'}
                                    >
                                        <img 
                                            src={content.videoThumbnail}
                                            alt="Video thumbnail"
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                objectFit: 'cover',
                                                opacity: 0.7,
                                                transition: `opacity ${theme.animation.duration.normal} ${theme.animation.easing.easeInOut}`
                                            }}
                                        />
                                        <div style={{
                                            position: 'absolute',
                                            inset: 0,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}>
                                            <div style={{
                                                background: theme.colors.errorRed,
                                                borderRadius: '50%',
                                                padding: theme.spacing.md,
                                                transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                                boxShadow: theme.shadows.lg
                                            }}>
                                                <Play size={32} color="#ffffff" style={{ marginLeft: '4px' }} />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <iframe
                                        src={`https://www.youtube.com/embed/${content.videoId}?autoplay=1`}
                                        title={content.title}
                                        style={{ width: '100%', height: '100%', border: 'none' }}
                                        allowFullScreen
                                        allow="autoplay; encrypted-media"
                                    />
                                )}
                            </div>
                        </Card>
                        
                        <Card variant="glass" padding="lg">
                            <p style={{
                                fontSize: theme.typography.fontSize.base,
                                color: theme.colors.dark.textSecondary,
                                lineHeight: 1.6,
                                margin: 0
                            }}>
                                {content.description}
                            </p>
                        </Card>

                        {/* Tips Section */}
                        <Card variant="glass" padding="lg">
                            <h3 style={{
                                fontSize: theme.typography.fontSize.lg,
                                fontWeight: theme.typography.fontWeight.semibold,
                                color: theme.colors.dark.textPrimary,
                                marginBottom: theme.spacing.md,
                                margin: 0
                            }}>
                                💡 Pro Tips
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                                {content.tips.map((tip, index) => (
                                    <div key={index} style={{ display: 'flex', alignItems: 'flex-start', gap: theme.spacing.sm }}>
                                        <CheckCircle 
                                            size={20} 
                                            color={theme.colors.successGreen} 
                                            style={{ marginTop: '2px', flexShrink: 0 }} 
                                        />
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            color: theme.colors.dark.textSecondary,
                                            lineHeight: 1.5,
                                            margin: 0
                                        }}>
                                            {tip}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </Card>

                        {/* Troubleshooting Section */}
                        <Card variant="glass" padding="lg">
                            <h3 style={{
                                fontSize: theme.typography.fontSize.lg,
                                fontWeight: theme.typography.fontWeight.semibold,
                                color: theme.colors.dark.textPrimary,
                                marginBottom: theme.spacing.md,
                                margin: 0
                            }}>
                                🔧 Troubleshooting
                            </h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                                {content.troubleshooting.map((item, index) => (
                                    <div key={index} style={{
                                        border: `1px solid ${theme.colors.warningYellow}40`,
                                        background: `${theme.colors.warningYellow}10`,
                                        borderRadius: theme.borderRadius.lg,
                                        padding: theme.spacing.md
                                    }}>
                                        <h4 style={{
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary,
                                            margin: 0,
                                            marginBottom: theme.spacing.xs
                                        }}>
                                            {item.issue}
                                        </h4>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            color: theme.colors.dark.textSecondary,
                                            margin: 0,
                                            lineHeight: 1.5
                                        }}>
                                            {item.solution}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    {/* Steps Section */}
                    <div>
                        <h3 style={{
                            fontSize: theme.typography.fontSize.lg,
                            fontWeight: theme.typography.fontWeight.semibold,
                            color: theme.colors.dark.textPrimary,
                            marginBottom: theme.spacing.lg,
                            margin: 0
                        }}>
                            Step-by-Step Guide
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                            {content.steps.map((step, index) => (
                                <Card key={index} variant="elevated" padding="lg">
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: theme.spacing.md }}>
                                        <div style={{
                                            width: '24px',
                                            height: '24px',
                                            background: theme.colors.twitterBlue,
                                            color: '#ffffff',
                                            fontSize: theme.typography.fontSize.xs,
                                            fontWeight: theme.typography.fontWeight.bold,
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0
                                        }}>
                                            {index + 1}
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <h4 style={{
                                                fontWeight: theme.typography.fontWeight.medium,
                                                color: theme.colors.dark.textPrimary,
                                                margin: 0,
                                                marginBottom: theme.spacing.xs
                                            }}>
                                                {step.title}
                                            </h4>
                                            <p style={{
                                                fontSize: theme.typography.fontSize.sm,
                                                color: theme.colors.dark.textSecondary,
                                                margin: 0,
                                                marginBottom: step.action || step.note || step.warning ? theme.spacing.sm : 0,
                                                lineHeight: 1.5
                                            }}>
                                                {step.description}
                                            </p>
                                            
                                            {step.action && (
                                                <a
                                                    href={step.actionUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: theme.spacing.xs,
                                                        fontSize: theme.typography.fontSize.xs,
                                                        color: theme.colors.twitterBlue,
                                                        textDecoration: 'none',
                                                        marginBottom: step.note || step.warning ? theme.spacing.sm : 0,
                                                        transition: `color ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`
                                                    }}
                                                    onMouseEnter={(e) => e.currentTarget.style.color = theme.colors.dark.textPrimary}
                                                    onMouseLeave={(e) => e.currentTarget.style.color = theme.colors.twitterBlue}
                                                >
                                                    <ExternalLink size={12} />
                                                    {step.action}
                                                </a>
                                            )}
                                            
                                            {step.note && (
                                                <div style={{
                                                    marginTop: theme.spacing.sm,
                                                    padding: theme.spacing.sm,
                                                    background: `${theme.colors.twitterBlue}10`,
                                                    border: `1px solid ${theme.colors.twitterBlue}40`,
                                                    borderRadius: theme.borderRadius.md,
                                                    fontSize: theme.typography.fontSize.xs,
                                                    color: theme.colors.dark.textSecondary,
                                                    display: 'flex',
                                                    alignItems: 'flex-start',
                                                    gap: theme.spacing.xs
                                                }}>
                                                    <AlertCircle size={12} color={theme.colors.twitterBlue} style={{ marginTop: '1px', flexShrink: 0 }} />
                                                    {step.note}
                                                </div>
                                            )}
                                            
                                            {step.warning && (
                                                <div style={{
                                                    marginTop: theme.spacing.sm,
                                                    padding: theme.spacing.sm,
                                                    background: `${theme.colors.warningYellow}10`,
                                                    border: `1px solid ${theme.colors.warningYellow}40`,
                                                    borderRadius: theme.borderRadius.md,
                                                    fontSize: theme.typography.fontSize.xs,
                                                    color: theme.colors.dark.textSecondary,
                                                    display: 'flex',
                                                    alignItems: 'flex-start',
                                                    gap: theme.spacing.xs
                                                }}>
                                                    <AlertCircle size={12} color={theme.colors.warningYellow} style={{ marginTop: '1px', flexShrink: 0 }} />
                                                    {step.warning}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>

                        <Card variant="glass" padding="lg" style={{ marginTop: theme.spacing.lg }}>
                            <h4 style={{
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textPrimary,
                                margin: 0,
                                marginBottom: theme.spacing.sm
                            }}>
                                Need Help?
                            </h4>
                            <p style={{
                                fontSize: theme.typography.fontSize.sm,
                                color: theme.colors.dark.textSecondary,
                                margin: 0,
                                marginBottom: theme.spacing.md,
                                lineHeight: 1.5
                            }}>
                                If you're still having issues, check our FAQ or contact support.
                            </p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                                <button style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    fontSize: theme.typography.fontSize.sm,
                                    color: theme.colors.twitterBlue,
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: theme.spacing.xs,
                                    borderRadius: theme.borderRadius.md,
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = theme.colors.dark.surfaceElevated}
                                onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                    📚 View FAQ
                                </button>
                                <button style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    fontSize: theme.typography.fontSize.sm,
                                    color: theme.colors.twitterBlue,
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: theme.spacing.xs,
                                    borderRadius: theme.borderRadius.md,
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.background = theme.colors.dark.surfaceElevated}
                                onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                                >
                                    💬 Contact Support
                                </button>
                            </div>
                        </Card>
                    </div>
                </div>

                <div style={{ 
                    marginTop: theme.spacing.lg, 
                    display: 'flex', 
                    justifyContent: 'flex-end',
                    borderTop: `1px solid ${theme.colors.dark.border}`,
                    paddingTop: theme.spacing.md
                }}>
                    <Button
                        variant="primary"
                        onClick={onClose}
                    >
                        Got it, thanks!
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default VideoGuide;