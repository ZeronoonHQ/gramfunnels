import React, { useState, useEffect } from 'react';
import {
    Plus,
    Instagram,
    Twitter,
    TestTube,
    Trash2,
    CheckCircle,
    XCircle,
    AlertCircle,
    Eye,
    EyeOff,
    ExternalLink,
    Clock,
    Users,
    MessageSquare,
    Shield,
    TrendingUp,
    Zap,
    RefreshCw,
    Info,
    Video,
    Globe,
    Activity
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import VideoGuide from './VideoGuide';

// Premium UI Components
import { 
    Button, 
    Card, 
    StatsCard,
    TopBar, 
    LoadingSpinner,
    StatusBadge,
    PlatformBadge,
    Input,
    TextArea
} from './ui';
import { theme } from '../config/theme';

// API Configuration
import { API_BASE_URL } from '../config/api';
import {
    fetchPlatforms,
    fetchUserSocialAccounts,
    fetchPlatformLeadSources,
    fetchPlatformCampaignFilters,
    createSocialAccount,
    updateSocialAccount,
    deleteSocialAccount,
    testSocialAccountConnection,
    validateSocialAccountCookies
} from '../utils/platformQueries';

interface Platform {
    id: string;
    name: string;
    display_name: string;
    is_active: boolean;
    coming_soon: boolean;
}

interface SocialAccount {
    id: string;
    username: string;
    platform_name: string;
    platform_display_name: string;
    status: 'pending' | 'active' | 'error';
    error_message?: string;
    last_login?: string;
    created_at: string;
    warmup_enabled?: boolean;
    warmup?: {
        phase: number;
        phaseName: string;
        trustScore: number;
        dailyLimits: {
            messages: number;
            follows: number;
            likes: number;
        };
        todayActivity: {
            messagesSent: number;
            messagesFailed: number;
        };
        remainingLimits: {
            messages: number;
            canSendMore: boolean;
        };
        isAgedAccount: boolean;
        isBypassed?: boolean;
        bypassWarning?: string;
    };
}

interface LeadSource {
    id: string;
    source_type: string;
    display_name: string;
    description: string;
}

interface CampaignFilter {
    id: string;
    filter_type: string;
    display_name: string;
    input_type: 'number_range' | 'text' | 'boolean' | 'select';
}

const PlatformIcon = ({ platform }: { platform: string }) => {
    switch (platform) {
        case 'instagram':
            return <Instagram className="h-5 w-5" />;
        case 'twitter':
            return <Twitter className="h-5 w-5" />;
        default:
            return <Users className="h-5 w-5" />;
    }
};

// Removed - now using premium StatusBadge from UI components

const WarmupProgressBar = ({ warmup }: { warmup: any }) => {
    if (!warmup) return null;

    const progressPercentage = (warmup.trustScore * 100);
    const isAged = warmup.isAgedAccount;
    const isWarmingUp = warmup.phase < 3 && !isAged;
    const isNewAccount = warmup.phase === 1 && warmup.trustScore < 0.3;

    // Determine status color and message
    let statusColor = theme.colors.twitterBlue;
    let statusMessage = warmup.phaseName;
    
    if (isAged) {
        statusColor = '#8B5CF6';
        statusMessage = 'Fully Trusted';
    } else if (isWarmingUp) {
        statusColor = '#F59E0B';
        statusMessage = 'Warming Up';
    }

    return (
        <div style={{ marginTop: theme.spacing.sm }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.dark.textSecondary,
                marginBottom: theme.spacing.xs
            }}>
                <span style={{ display: 'flex', alignItems: 'center' }}>
                    <Shield style={{ 
                        height: '12px', 
                        width: '12px', 
                        marginRight: theme.spacing.xs,
                        color: statusColor
                    }} />
                    <span style={{ color: statusColor, fontWeight: theme.typography.fontWeight.medium }}>
                        {statusMessage}
                    </span>
                    {isNewAccount && (
                        <span style={{
                            marginLeft: theme.spacing.xs,
                            padding: '2px 6px',
                            background: 'rgba(245, 158, 11, 0.2)',
                            color: '#F59E0B',
                            borderRadius: theme.borderRadius.full,
                            fontSize: '10px',
                            fontWeight: theme.typography.fontWeight.medium,
                            animation: 'pulse 2s infinite'
                        }}>
                            New
                        </span>
                    )}
                    {isAged && (
                        <span style={{
                            marginLeft: theme.spacing.xs,
                            padding: '2px 6px',
                            background: 'rgba(139, 92, 246, 0.2)',
                            color: '#A855F7',
                            borderRadius: theme.borderRadius.full,
                            fontSize: '10px',
                            fontWeight: theme.typography.fontWeight.medium
                        }}>
                            Aged
                        </span>
                    )}
                </span>
                <span style={{ color: statusColor }}>
                    {Math.round(progressPercentage)}% Trust
                </span>
            </div>
            <div style={{
                width: '100%',
                background: theme.colors.dark.border,
                borderRadius: theme.borderRadius.full,
                height: '8px',
                overflow: 'hidden'
            }}>
                <div style={{
                    height: '8px',
                    borderRadius: theme.borderRadius.full,
                    transition: 'all 300ms ease',
                    background: isWarmingUp && !isAged ? 
                        'linear-gradient(90deg, #F59E0B, #EAB308)' : 
                        statusColor,
                    width: `${Math.min(100, Math.max(5, progressPercentage))}%`, // Minimum 5% visibility
                    boxShadow: isWarmingUp ? '0 0 8px rgba(245, 158, 11, 0.4)' : 'none'
                }} />
            </div>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.dark.textMuted,
                marginTop: theme.spacing.xs
            }}>
                <span>
                    Daily: {warmup.todayActivity?.messagesSent || 0}/{warmup.dailyLimits?.messages || 0} messages
                    {isWarmingUp && (
                        <span style={{ 
                            color: '#F59E0B', 
                            marginLeft: theme.spacing.xs,
                            fontWeight: theme.typography.fontWeight.medium 
                        }}>
                            ⚡ Building Trust
                        </span>
                    )}
                </span>
                <span style={{ 
                    color: warmup.remainingLimits?.canSendMore ? theme.colors.successGreen : theme.colors.warningYellow 
                }}>
                    {warmup.remainingLimits?.messages || 0} remaining
                </span>
            </div>
            
            {/* Show bypass warning if bypassed */}
            {warmup.isBypassed && (
                <div style={{
                    marginTop: theme.spacing.xs,
                    padding: theme.spacing.xs,
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: theme.borderRadius.sm,
                    fontSize: theme.typography.fontSize.xs,
                    color: '#DC2626'
                }}>
                    ⚠️ {warmup.bypassWarning}
                </div>
            )}
        </div>
    );
};

const AddAccountModal = ({ 
    isOpen, 
    onClose, 
    onAdd, 
    platforms,
    leadSources,
    campaignFilters 
}: {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (data: any) => void;
    platforms: Platform[];
    leadSources: { [key: string]: LeadSource[] };
    campaignFilters: { [key: string]: CampaignFilter[] };
}) => {
    const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
    const [formData, setFormData] = useState({
        username: '',
        password: '',
        secretKey: '',
        cookies: '',
        proxyUrl: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showSecretKey, setShowSecretKey] = useState(false);
    const [isValidatingCookies, setIsValidatingCookies] = useState(false);
    const [cookieValidation, setCookieValidation] = useState(null);

    const handlePlatformSelect = (platform: Platform) => {
        if (platform.coming_soon) {
            alert(`${platform.display_name} is coming soon!`);
            return;
        }
        setSelectedPlatform(platform);
        setFormData({
            username: '',
            password: '',
            secretKey: '',
            cookies: '',
            proxyUrl: ''
        });
        setCookieValidation(null);
    };

    const validateCookies = async () => {
        if (!formData.cookies.trim()) return;

        setIsValidatingCookies(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            
            if (!token) {
                throw new Error('No authentication token found');
            }

            const result = await validateSocialAccountCookies(JSON.parse(formData.cookies), selectedPlatform?.name);
            setCookieValidation({ 
                success: result.valid, 
                error: result.message 
            });
        } catch (error) {
            setCookieValidation({ success: false, error: 'Validation failed' });
        } finally {
            setIsValidatingCookies(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedPlatform) return;

        let authData: any = {};

        if (selectedPlatform.name === 'instagram') {
            authData = {
                password: formData.password,
                secretKey: formData.secretKey || null
            };
        } else if (selectedPlatform.name === 'twitter') {
            authData = {
                cookies: formData.cookies
            };
        }

        onAdd({
            platform: selectedPlatform.name,
            username: formData.username,
            authData,
            proxyUrl: formData.proxyUrl || null
        });

        onClose();
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.7)',
            overflowY: 'auto',
            height: '100%',
            width: '100%',
            zIndex: 50,
            backdropFilter: 'blur(8px)'
        }}>
            <Card variant="glass" style={{
                position: 'relative',
                top: '80px',
                margin: '0 auto',
                padding: theme.spacing.lg,
                width: '100%',
                maxWidth: '640px'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: theme.spacing.md
                }}>
                    <h3 style={{
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: theme.colors.dark.textPrimary
                    }}>Add Social Media Account</h3>
                    <Button variant="ghost" onClick={onClose}>
                        <XCircle style={{ height: '20px', width: '20px' }} />
                    </Button>
                </div>

                {!selectedPlatform ? (
                    <div>
                        <h4 style={{
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            color: theme.colors.dark.textSecondary,
                            marginBottom: theme.spacing.md
                        }}>Select Platform</h4>
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: theme.spacing.md
                        }}>
                            {platforms.map((platform) => (
                                <Button
                                    key={platform.id}
                                    variant="ghost"
                                    onClick={() => handlePlatformSelect(platform)}
                                    disabled={platform.coming_soon || !platform.is_active}
                                    style={{
                                        position: 'relative',
                                        padding: theme.spacing.md,
                                        textAlign: 'left',
                                        height: 'auto',
                                        background: platform.is_active && !platform.coming_soon 
                                            ? theme.colors.dark.surface 
                                            : theme.colors.dark.border,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        borderRadius: theme.borderRadius.lg,
                                        color: platform.coming_soon || !platform.is_active 
                                            ? theme.colors.dark.textMuted 
                                            : theme.colors.dark.textPrimary
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center' }}>
                                        <PlatformIcon platform={platform.name} />
                                        <div style={{ marginLeft: theme.spacing.sm }}>
                                            <h5 style={{ fontWeight: theme.typography.fontWeight.medium }}>{platform.display_name}</h5>
                                            {platform.coming_soon && (
                                                <span style={{
                                                    fontSize: theme.typography.fontSize.xs,
                                                    color: theme.colors.warningYellow
                                                }}>Coming Soon</span>
                                            )}
                                        </div>
                                    </div>
                                    {platform.name === 'twitter' && !platform.coming_soon && (
                                        <div style={{
                                            marginTop: theme.spacing.xs,
                                            fontSize: theme.typography.fontSize.xs,
                                            color: theme.colors.dark.textMuted
                                        }}>
                                            Uses cookie authentication for easier setup
                                        </div>
                                    )}
                                </Button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <PlatformIcon platform={selectedPlatform.name} />
                                <h4 style={{
                                    marginLeft: theme.spacing.xs,
                                    fontSize: theme.typography.fontSize.lg,
                                    fontWeight: theme.typography.fontWeight.medium,
                                    color: theme.colors.dark.textPrimary
                                }}>{selectedPlatform.display_name} Account</h4>
                            </div>
                            <Button
                                variant="ghost"
                                onClick={() => setSelectedPlatform(null)}
                            >
                                Change Platform
                            </Button>
                        </div>

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>Username</label>
                            <Input
                                type="text"
                                value={formData.username}
                                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                placeholder={`${selectedPlatform.display_name} username (without @)`}
                                required
                            />
                        </div>

                        {selectedPlatform.name === 'instagram' && (
                            <>
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: theme.typography.fontSize.sm,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        color: theme.colors.dark.textSecondary,
                                        marginBottom: theme.spacing.xs
                                    }}>Password</label>
                                    <div style={{ position: 'relative' }}>
                                        <Input
                                            type={showPassword ? 'text' : 'password'}
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                            placeholder="Instagram password"
                                            required
                                            style={{ paddingRight: '40px' }}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => setShowPassword(!showPassword)}
                                            style={{
                                                position: 'absolute',
                                                right: '8px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                padding: '4px'
                                            }}
                                        >
                                            {showPassword ? <EyeOff style={{ height: '16px', width: '16px' }} /> : <Eye style={{ height: '16px', width: '16px' }} />}
                                        </Button>
                                    </div>
                                </div>

                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: theme.typography.fontSize.sm,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        color: theme.colors.dark.textSecondary,
                                        marginBottom: theme.spacing.xs
                                    }}>
                                        2FA Secret Key (Optional)
                                    </label>
                                    <div style={{ position: 'relative' }}>
                                        <Input
                                            type={showSecretKey ? 'text' : 'password'}
                                            value={formData.secretKey}
                                            onChange={(e) => setFormData({ ...formData, secretKey: e.target.value })}
                                            placeholder="Only if 2FA is enabled"
                                            style={{ paddingRight: '40px' }}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={() => setShowSecretKey(!showSecretKey)}
                                            style={{
                                                position: 'absolute',
                                                right: '8px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                padding: '4px'
                                            }}
                                        >
                                            {showSecretKey ? <EyeOff style={{ height: '16px', width: '16px' }} /> : <Eye style={{ height: '16px', width: '16px' }} />}
                                        </Button>
                                    </div>
                                    <p style={{
                                        marginTop: theme.spacing.xs,
                                        fontSize: theme.typography.fontSize.xs,
                                        color: theme.colors.dark.textMuted
                                    }}>
                                        Find this in Instagram Settings → Security → Two-Factor Authentication
                                    </p>
                                </div>
                            </>
                        )}

                        {selectedPlatform.name === 'twitter' && (
                            <>
                                <div>
                                    <label style={{
                                        display: 'block',
                                        fontSize: theme.typography.fontSize.sm,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        color: theme.colors.dark.textSecondary,
                                        marginBottom: theme.spacing.xs
                                    }}>
                                        Twitter/X Cookies (JSON format)
                                    </label>
                                    <TextArea
                                        value={formData.cookies}
                                        onChange={(e) => setFormData({ ...formData, cookies: e.target.value })}
                                        onBlur={validateCookies}
                                        rows={4}
                                        placeholder='[{"name":"auth_token","value":"...","domain":".twitter.com",...}]'
                                        required
                                    />
                                    
                                    {cookieValidation && (
                                        <Card style={{
                                            marginTop: theme.spacing.xs,
                                            padding: theme.spacing.xs,
                                            background: cookieValidation.success 
                                                ? 'rgba(74, 222, 128, 0.1)'
                                                : 'rgba(244, 63, 94, 0.1)',
                                            border: `1px solid ${
                                                cookieValidation.success 
                                                    ? theme.colors.successGreen
                                                    : theme.colors.errorRed
                                            }`,
                                            color: cookieValidation.success 
                                                ? theme.colors.successGreen
                                                : theme.colors.errorRed
                                        }}>
                                            {cookieValidation.success ? (
                                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                                    <CheckCircle style={{ height: '16px', width: '16px', marginRight: theme.spacing.xs }} />
                                                    Valid cookies detected ({cookieValidation.count} cookies)
                                                </div>
                                            ) : (
                                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                                    <XCircle style={{ height: '16px', width: '16px', marginRight: theme.spacing.xs }} />
                                                    {cookieValidation.error}
                                                </div>
                                            )}
                                        </Card>
                                    )}

                                    <Card style={{
                                        marginTop: theme.spacing.xs,
                                        padding: theme.spacing.sm,
                                        background: 'rgba(29, 155, 240, 0.1)',
                                        border: `1px solid ${theme.colors.twitterBlue}`
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center' }}>
                                            <AlertCircle style={{
                                                height: '16px',
                                                width: '16px',
                                                color: theme.colors.twitterBlue,
                                                marginRight: theme.spacing.xs
                                            }} />
                                            <span style={{
                                                fontSize: theme.typography.fontSize.sm,
                                                fontWeight: theme.typography.fontWeight.medium,
                                                color: theme.colors.twitterBlue
                                            }}>How to get cookies:</span>
                                        </div>
                                        <div style={{
                                            marginTop: theme.spacing.xs,
                                            fontSize: theme.typography.fontSize.sm,
                                            color: theme.colors.dark.textSecondary
                                        }}>
                                            <p>1. Install the Cookie-Editor extension from <a href="https://cookie-editor.com" target="_blank" rel="noopener noreferrer" style={{
                                                textDecoration: 'underline',
                                                color: theme.colors.twitterBlue
                                            }}>cookie-editor.com</a></p>
                                            <p>2. Go to twitter.com and log in</p>
                                            <p>3. Click the Cookie-Editor extension icon</p>
                                            <p>4. Click "Export" and copy the JSON data</p>
                                            <p>5. Paste the JSON data in the field above</p>
                                        </div>
                                    </Card>
                                </div>
                            </>
                        )}

                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                color: theme.colors.dark.textSecondary,
                                marginBottom: theme.spacing.xs
                            }}>
                                Proxy URL (Optional)
                            </label>
                            <Input
                                type="text"
                                value={formData.proxyUrl}
                                onChange={(e) => setFormData({ ...formData, proxyUrl: e.target.value })}
                                placeholder="http://username:password@proxy:port"
                            />
                            <p style={{
                                marginTop: theme.spacing.xs,
                                fontSize: theme.typography.fontSize.xs,
                                color: theme.colors.dark.textMuted
                            }}>
                                Use a proxy for better security and avoiding rate limits
                            </p>
                        </div>

                        <div style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: theme.spacing.sm,
                            paddingTop: theme.spacing.md,
                            borderTop: `1px solid ${theme.colors.dark.border}`
                        }}>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={selectedPlatform.name === 'twitter' && !cookieValidation?.success}
                            >
                                Add Account
                            </Button>
                        </div>
                    </form>
                )}
            </Card>
        </div>
    );
};

const PlatformAccountManager = () => {
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [platforms, setPlatforms] = useState<Platform[]>([]);
    const [leadSources, setLeadSources] = useState<{ [key: string]: LeadSource[] }>({});
    const [campaignFilters, setCampaignFilters] = useState<{ [key: string]: CampaignFilter[] }>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [testingAccounts, setTestingAccounts] = useState<Set<string>>(new Set());
    const [deletingAccounts, setDeletingAccounts] = useState<Set<string>>(new Set());
    const [videoGuideOpen, setVideoGuideOpen] = useState(false);
    const [videoGuidePlatform, setVideoGuidePlatform] = useState('');
    const [selectedPlatformFilter, setSelectedPlatformFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [warmupBypassingAccounts, setWarmupBypassingAccounts] = useState<Set<string>>(new Set());

    const fetchData = async (showRefresh = false) => {
        if (showRefresh) setIsRefreshing(true);
        else setIsLoading(true);
        
        try {
            // Fetch platforms and accounts using direct Supabase queries
            const [platformsData, accountsData] = await Promise.all([
                fetchPlatforms(),
                fetchUserSocialAccounts()
            ]);

            setPlatforms(platformsData);
            setAccounts(accountsData);

            // Fetch lead sources and campaign filters for each platform
            const leadSourcesData: { [key: string]: LeadSource[] } = {};
            const campaignFiltersData: { [key: string]: CampaignFilter[] } = {};

            for (const platform of platformsData) {
                if (platform.is_active) {
                    try {
                        const [sources, filters] = await Promise.all([
                            fetchPlatformLeadSources(platform.name),
                            fetchPlatformCampaignFilters(platform.name)
                        ]);
                        
                        leadSourcesData[platform.name] = sources;
                        campaignFiltersData[platform.name] = filters;
                    } catch (platformError) {
                        console.warn(`Failed to fetch config for ${platform.name}:`, platformError);
                    }
                }
            }

            setLeadSources(leadSourcesData);
            setCampaignFilters(campaignFiltersData);

        } catch (error) {
            console.error('Error fetching data:', error);
            alert(`Failed to load data: ${error.message}. Please check your connection and try again.`);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const handleRefresh = () => {
        fetchData(true);
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleAddAccount = async (accountData: any) => {
        try {
            const account = await createSocialAccount(accountData);
            alert(`${accountData.platform} account added successfully!`);
            fetchData(); // Refresh the accounts list
        } catch (error) {
            console.error('Error adding account:', error);
            alert(`Failed to add account: ${error.message || 'Please try again.'}`);
        }
    };

    const handleTestAccount = async (accountId: string) => {
        setTestingAccounts(prev => new Set(prev).add(accountId));
        
        try {
            const result = await testSocialAccountConnection(accountId);
            
            if (result.status === 'success') {
                alert('Account test successful!');
                fetchData(); // Refresh to get updated status
            } else {
                alert(`Account test failed: ${result.message}`);
            }
        } catch (error) {
            console.error('Error testing account:', error);
            alert('Failed to test account. Please try again.');
        } finally {
            setTestingAccounts(prev => {
                const newSet = new Set(prev);
                newSet.delete(accountId);
                return newSet;
            });
        }
    };

    const handleDeleteAccount = async (accountId: string, username: string) => {
        if (!confirm(`Are you sure you want to delete the account @${username}?`)) return;

        setDeletingAccounts(prev => new Set(prev).add(accountId));

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            
            if (!token) {
                throw new Error('No authentication token found');
            }

            await deleteSocialAccount(accountId);
            alert('Account deleted successfully!');
            fetchData(); // Refresh the accounts list
        } catch (error) {
            console.error('Error deleting account:', error);
            alert('Failed to delete account. Please try again.');
        } finally {
            setDeletingAccounts(prev => {
                const newSet = new Set(prev);
                newSet.delete(accountId);
                return newSet;
            });
        }
    };

    const handleToggleWarmupBypass = async (accountId: string, username: string, currentlyBypassed: boolean) => {
        const action = currentlyBypassed ? 'enable' : 'disable';
        const warningMessage = currentlyBypassed 
            ? `Are you sure you want to enable warmup protection for @${username}? This will restore daily limits and natural timing.`
            : `⚠️ WARNING: Are you sure you want to disable warmup protection for @${username}?\n\nThis will:\n• Remove daily message limits\n• Disable natural timing delays\n• Increase the risk of account suspension\n\nOnly do this if you understand the risks!`;

        if (!confirm(warningMessage)) return;

        setWarmupBypassingAccounts(prev => new Set(prev).add(accountId));

        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;
            
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${API_BASE_URL}/api/social-accounts/${accountId}/bypass-warmup`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ bypass: !currentlyBypassed })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to update warmup setting');
            }

            const result = await response.json();
            alert(result.message);
            fetchData(); // Refresh to get updated warmup status
        } catch (error) {
            console.error('Error toggling warmup bypass:', error);
            alert(`Failed to ${action} warmup bypass. Please try again.`);
        } finally {
            setWarmupBypassingAccounts(prev => {
                const newSet = new Set(prev);
                newSet.delete(accountId);
                return newSet;
            });
        }
    };

    // Filter accounts based on selected filters
    const filteredAccounts = accounts.filter(account => {
        if (selectedPlatformFilter !== 'all' && account.platform_name !== selectedPlatformFilter) {
            return false;
        }
        if (statusFilter !== 'all' && account.status !== statusFilter) {
            return false;
        }
        return true;
    });

    // Get platform stats
    const platformStats = platforms.map(platform => {
        const platformAccounts = accounts.filter(acc => acc.platform_name === platform.name);
        const activeAccounts = platformAccounts.filter(acc => acc.status === 'active');
        return {
            ...platform,
            totalAccounts: platformAccounts.length,
            activeAccounts: activeAccounts.length,
            todayMessages: platformAccounts.reduce((sum, acc) => 
                sum + (acc.warmup?.todayActivity?.messagesSent || 0), 0)
        };
    });

    if (isLoading) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '256px'
            }}>
                <LoadingSpinner size="lg" message="Loading your social media accounts..." />
            </div>
        );
    }

    return (
        <div style={{ gap: theme.spacing.md, display: 'flex', flexDirection: 'column' }}>
            {/* Header with Stats */}
            <Card>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: theme.spacing.md
                }}>
                    <div>
                        <h2 style={{
                            fontSize: theme.typography.fontSize['2xl'],
                            fontWeight: theme.typography.fontWeight.bold,
                            color: theme.colors.dark.textPrimary
                        }}>Social Media Accounts</h2>
                        <p style={{
                            color: theme.colors.dark.textSecondary
                        }}>Manage your multi-platform automation accounts</p>
                    </div>
                    <div style={{ display: 'flex', gap: theme.spacing.sm }}>
                        <Button
                            variant="secondary"
                            onClick={() => {
                                setVideoGuidePlatform('twitter');
                                setVideoGuideOpen(true);
                            }}
                        >
                            <Video style={{ height: '16px', width: '16px', marginRight: theme.spacing.xs }} />
                            Setup Guide
                        </Button>
                        <Button
                            variant="secondary"
                            onClick={handleRefresh}
                            disabled={isRefreshing}
                        >
                            <RefreshCw style={{
                                height: '16px',
                                width: '16px',
                                marginRight: theme.spacing.xs,
                                animation: isRefreshing ? 'spin 1s linear infinite' : 'none'
                            }} />
                            Refresh
                        </Button>
                        <Button
                            variant="primary"
                            onClick={() => setIsAddModalOpen(true)}
                        >
                            <Plus style={{ height: '16px', width: '16px', marginRight: theme.spacing.xs }} />
                            Add Account
                        </Button>
                    </div>
                </div>

                {/* Platform Stats */}
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: theme.spacing.md
                }}>
                    {platformStats.map(platform => (
                        <StatsCard key={platform.id}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                    <PlatformIcon platform={platform.name} />
                                    <div style={{ marginLeft: theme.spacing.sm }}>
                                        <h4 style={{
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary
                                        }}>
                                            {platform.display_name}
                                        </h4>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            color: theme.colors.dark.textSecondary
                                        }}>
                                            {platform.activeAccounts}/{platform.totalAccounts} active
                                        </p>
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    {platform.coming_soon ? (
                                        <StatusBadge status="pending" label="Coming Soon" />
                                    ) : platform.is_active ? (
                                        <div style={{ fontSize: theme.typography.fontSize.sm }}>
                                            <div style={{
                                                fontWeight: theme.typography.fontWeight.medium,
                                                color: theme.colors.dark.textPrimary
                                            }}>
                                                {platform.todayMessages}
                                            </div>
                                            <div style={{ color: theme.colors.dark.textSecondary }}>messages today</div>
                                        </div>
                                    ) : (
                                        <StatusBadge status="inactive" />
                                    )}
                                </div>
                            </div>
                        </StatsCard>
                    ))}
                </div>
            </Card>

            {/* Filters */}
            <Card>
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: theme.spacing.md,
                    alignItems: 'center'
                }}>
                    <div>
                        <label style={{
                            display: 'block',
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            color: theme.colors.dark.textSecondary,
                            marginBottom: theme.spacing.xs
                        }}>Platform</label>
                        <Input
                            as="select"
                            value={selectedPlatformFilter}
                            onChange={(e) => setSelectedPlatformFilter(e.target.value)}
                        >
                            <option value="all">All Platforms</option>
                            {platforms.map(platform => (
                                <option key={platform.id} value={platform.name}>
                                    {platform.display_name}
                                </option>
                            ))}
                        </Input>
                    </div>
                    <div>
                        <label style={{
                            display: 'block',
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            color: theme.colors.dark.textSecondary,
                            marginBottom: theme.spacing.xs
                        }}>Status</label>
                        <Input
                            as="select"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All Status</option>
                            <option value="active">Active</option>
                            <option value="pending">Pending</option>
                            <option value="error">Error</option>
                        </Input>
                    </div>
                    <div style={{ flex: 1 }}></div>
                    <div style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textMuted
                    }}>
                        Showing {filteredAccounts.length} of {accounts.length} accounts
                    </div>
                </div>
            </Card>

            {/* Accounts Grid */}
            {accounts.length === 0 ? (
                <Card style={{ textAlign: 'center', padding: theme.spacing.xl }}>
                    <Users style={{
                        margin: '0 auto',
                        height: '48px',
                        width: '48px',
                        color: theme.colors.dark.textMuted
                    }} />
                    <h3 style={{
                        marginTop: theme.spacing.xs,
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: theme.colors.dark.textPrimary
                    }}>No accounts</h3>
                    <p style={{
                        marginTop: theme.spacing.xs,
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textSecondary
                    }}>
                        Get started by adding your first social media account.
                    </p>
                    <div style={{ marginTop: theme.spacing.md }}>
                        <Button
                            variant="primary"
                            onClick={() => setIsAddModalOpen(true)}
                        >
                            <Plus style={{ height: '16px', width: '16px', marginRight: theme.spacing.xs }} />
                            Add Account
                        </Button>
                    </div>
                </Card>
            ) : filteredAccounts.length === 0 ? (
                <Card style={{ textAlign: 'center', padding: theme.spacing.xl }}>
                    <Users style={{
                        margin: '0 auto',
                        height: '48px',
                        width: '48px',
                        color: theme.colors.dark.textMuted
                    }} />
                    <h3 style={{
                        marginTop: theme.spacing.xs,
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: theme.colors.dark.textPrimary
                    }}>No matching accounts</h3>
                    <p style={{
                        marginTop: theme.spacing.xs,
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textSecondary
                    }}>
                        Try adjusting your filters or add a new account.
                    </p>
                </Card>
            ) : (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                    gap: theme.spacing.md
                }}>
                    {filteredAccounts.map((account) => (
                        <Card key={account.id} variant="glass">
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                    <PlatformIcon platform={account.platform_name} />
                                    <div style={{ marginLeft: theme.spacing.sm }}>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            color: theme.colors.dark.textPrimary
                                        }}>
                                            @{account.username}
                                        </p>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.xs,
                                            color: theme.colors.dark.textSecondary
                                        }}>
                                            {account.platform_display_name}
                                        </p>
                                    </div>
                                </div>
                                <StatusBadge status={account.status} />
                            </div>

                                {account.error_message && (
                                    <Card style={{
                                        marginTop: theme.spacing.sm,
                                        padding: theme.spacing.xs,
                                        background: 'rgba(244, 63, 94, 0.1)',
                                        border: `1px solid ${theme.colors.errorRed}`
                                    }}>
                                        <p style={{
                                            fontSize: theme.typography.fontSize.xs,
                                            color: theme.colors.errorRed
                                        }}>{account.error_message}</p>
                                    </Card>
                                )}

                                <WarmupProgressBar warmup={account.warmup} />

                                {account.warmup && (
                                    <div style={{
                                        marginTop: theme.spacing.md,
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(3, 1fr)',
                                        gap: theme.spacing.md,
                                        textAlign: 'center'
                                    }}>
                                        <div style={{ fontSize: theme.typography.fontSize.xs }}>
                                            <div style={{ color: theme.colors.dark.textMuted }}>Phase</div>
                                            <div style={{ fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary }}>{account.warmup.phase}</div>
                                        </div>
                                        <div style={{ fontSize: theme.typography.fontSize.xs }}>
                                            <div style={{ color: theme.colors.dark.textMuted }}>Daily Limit</div>
                                            <div style={{ fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary }}>{account.warmup.dailyLimits?.messages || 0}</div>
                                        </div>
                                        <div style={{ fontSize: theme.typography.fontSize.xs }}>
                                            <div style={{ color: theme.colors.dark.textMuted }}>Trust Score</div>
                                            <div style={{ fontWeight: theme.typography.fontWeight.medium, color: theme.colors.dark.textPrimary }}>{Math.round(account.warmup.trustScore * 100)}%</div>
                                        </div>
                                    </div>
                                )}

                                <div style={{
                                    marginTop: theme.spacing.md,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    gap: theme.spacing.xs,
                                    flexWrap: 'wrap'
                                }}>
                                    <Button
                                        variant="secondary"
                                        onClick={() => handleTestAccount(account.id)}
                                        disabled={testingAccounts.has(account.id)}
                                        style={{ fontSize: theme.typography.fontSize.xs, minWidth: '60px' }}
                                    >
                                        {testingAccounts.has(account.id) ? (
                                            <>
                                                <LoadingSpinner size="sm" />
                                                Testing...
                                            </>
                                        ) : (
                                            <>
                                                <TestTube style={{ height: '12px', width: '12px', marginRight: theme.spacing.xs }} />
                                                Test
                                            </>
                                        )}
                                    </Button>

                                    {/* Warmup Bypass Toggle */}
                                    {account.warmup && account.platform_name === 'twitter' && (
                                        <Button
                                            variant="secondary"
                                            onClick={() => handleToggleWarmupBypass(
                                                account.id, 
                                                account.username, 
                                                account.warmup?.isBypassed || false
                                            )}
                                            disabled={warmupBypassingAccounts.has(account.id)}
                                            style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                minWidth: '70px',
                                                color: account.warmup?.isBypassed ? '#DC2626' : '#F59E0B',
                                                borderColor: account.warmup?.isBypassed ? '#DC2626' : '#F59E0B'
                                            }}
                                        >
                                            {warmupBypassingAccounts.has(account.id) ? (
                                                <>
                                                    <LoadingSpinner size="sm" />
                                                    ...
                                                </>
                                            ) : account.warmup?.isBypassed ? (
                                                <>
                                                    <Shield style={{ height: '12px', width: '12px', marginRight: theme.spacing.xs }} />
                                                    Enable
                                                </>
                                            ) : (
                                                <>
                                                    <Zap style={{ height: '12px', width: '12px', marginRight: theme.spacing.xs }} />
                                                    Bypass
                                                </>
                                            )}
                                        </Button>
                                    )}

                                    <Button
                                        variant="secondary"
                                        onClick={() => handleDeleteAccount(account.id, account.username)}
                                        disabled={deletingAccounts.has(account.id)}
                                        style={{
                                            fontSize: theme.typography.fontSize.xs,
                                            minWidth: '60px',
                                            color: theme.colors.errorRed,
                                            borderColor: theme.colors.errorRed
                                        }}
                                    >
                                        {deletingAccounts.has(account.id) ? (
                                            <>
                                                <LoadingSpinner size="sm" />
                                                Deleting...
                                            </>
                                        ) : (
                                            <>
                                                <Trash2 style={{ height: '12px', width: '12px', marginRight: theme.spacing.xs }} />
                                                Delete
                                            </>
                                        )}
                                    </Button>
                                </div>
                        </Card>
                    ))}
                </div>
            )}

            <AddAccountModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onAdd={handleAddAccount}
                platforms={platforms}
                leadSources={leadSources}
                campaignFilters={campaignFilters}
            />

            <VideoGuide 
                platform={videoGuidePlatform}
                isOpen={videoGuideOpen}
                onClose={() => setVideoGuideOpen(false)}
            />
        </div>
    );
};

export default PlatformAccountManager;