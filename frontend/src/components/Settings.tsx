import React, { useState, useEffect } from 'react';
import {
    Settings,
    User,
    Bell,
    Shield,
    Globe,
    Monitor,
    Moon,
    Sun,
    Save,
    RefreshCw,
    Key,
    Mail,
    Phone,
    CreditCard
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// Premium UI Components
import { 
    Button, 
    Card, 
    TopBar, 
    LoadingSpinner,
    Input,
    TextArea
} from './ui';
import { theme } from '../config/theme';

const SettingsPanel = () => {
    const [activeTab, setActiveTab] = useState('profile');
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);
    const [user, setUser] = useState(null);

    const [settings, setSettings] = useState({
        profile: {
            firstName: '',
            lastName: '',
            email: '',
            phone: '',
            timezone: 'UTC'
        },
        notifications: {
            emailCampaigns: true,
            emailLeads: true,
            pushNotifications: true,
            weeklyReports: true
        },
        preferences: {
            theme: 'light',
            language: 'en',
            defaultPlatform: 'instagram'
        },
        security: {
            twoFactorEnabled: false,
            sessionTimeout: 60
        }
    });

    useEffect(() => {
        loadUserData();
    }, []);

    const loadUserData = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUser(user);
                setSettings(prev => ({
                    ...prev,
                    profile: {
                        ...prev.profile,
                        firstName: user.user_metadata?.firstName || '',
                        lastName: user.user_metadata?.lastName || '',
                        email: user.email || ''
                    }
                }));
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        setSaved(false);
        
        try {
            // Update user metadata in Supabase
            const { error } = await supabase.auth.updateUser({
                data: {
                    firstName: settings.profile.firstName,
                    lastName: settings.profile.lastName,
                    settings: settings
                }
            });

            if (error) throw error;

            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            console.error('Error saving settings:', error);
        } finally {
            setLoading(false);
        }
    };

    const updateSetting = (section, key, value) => {
        setSettings(prev => ({
            ...prev,
            [section]: {
                ...prev[section],
                [key]: value
            }
        }));
    };

    const tabs = [
        { id: 'profile', name: 'Profile', icon: User },
        { id: 'notifications', name: 'Notifications', icon: Bell },
        { id: 'preferences', name: 'Preferences', icon: Monitor },
        { id: 'security', name: 'Security', icon: Shield }
    ];

    const renderTabContent = () => {
        switch (activeTab) {
            case 'profile':
                return (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    First Name
                                </label>
                                <input
                                    type="text"
                                    value={settings.profile.firstName}
                                    onChange={(e) => updateSetting('profile', 'firstName', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: theme.spacing.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        borderRadius: theme.borderRadius.md,
                                        background: theme.colors.dark.surface,
                                        color: theme.colors.dark.textPrimary,
                                        fontSize: theme.typography.fontSize.sm,
                                        fontFamily: theme.typography.fontFamily.primary,
                                        outline: 'none',
                                        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    }}
                                    onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                    onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Last Name
                                </label>
                                <input
                                    type="text"
                                    value={settings.profile.lastName}
                                    onChange={(e) => updateSetting('profile', 'lastName', e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: theme.spacing.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        borderRadius: theme.borderRadius.md,
                                        background: theme.colors.dark.surface,
                                        color: theme.colors.dark.textPrimary,
                                        fontSize: theme.typography.fontSize.sm,
                                        fontFamily: theme.typography.fontFamily.primary,
                                        outline: 'none',
                                        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    }}
                                    onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                    onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                                />
                            </div>
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Email Address
                            </label>
                            <input
                                type="email"
                                value={settings.profile.email}
                                disabled
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surfaceElevated,
                                    color: theme.colors.dark.textMuted,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    cursor: 'not-allowed',
                                    opacity: 0.7
                                }}
                            />
                            <p className="text-sm text-gray-500 mt-1">Email cannot be changed from here</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Phone Number
                            </label>
                            <input
                                type="tel"
                                value={settings.profile.phone}
                                onChange={(e) => updateSetting('profile', 'phone', e.target.value)}
                                placeholder="+1 (555) 123-4567"
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Timezone
                            </label>
                            <select
                                value={settings.profile.timezone}
                                onChange={(e) => updateSetting('profile', 'timezone', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    cursor: 'pointer'
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            >
                                <option value="UTC">UTC</option>
                                <option value="America/New_York">Eastern Time</option>
                                <option value="America/Chicago">Central Time</option>
                                <option value="America/Denver">Mountain Time</option>
                                <option value="America/Los_Angeles">Pacific Time</option>
                                <option value="Europe/London">London</option>
                                <option value="Europe/Paris">Paris</option>
                                <option value="Asia/Tokyo">Tokyo</option>
                            </select>
                        </div>
                    </div>
                );

            case 'notifications':
                return (
                    <div className="space-y-6">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <Mail className="h-5 w-5 text-gray-400 mr-3" />
                                    <div>
                                        <label className="text-sm font-medium text-gray-900">
                                            Campaign Notifications
                                        </label>
                                        <p className="text-sm text-gray-500">Get notified about campaign status changes</p>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={settings.notifications.emailCampaigns}
                                    onChange={(e) => updateSetting('notifications', 'emailCampaigns', e.target.checked)}
                                    style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: theme.borderRadius.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        accentColor: theme.colors.twitterBlue
                                    }}
                                />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <Bell className="h-5 w-5 text-gray-400 mr-3" />
                                    <div>
                                        <label className="text-sm font-medium text-gray-900">
                                            Lead Notifications
                                        </label>
                                        <p className="text-sm text-gray-500">Get notified about new leads and responses</p>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={settings.notifications.emailLeads}
                                    onChange={(e) => updateSetting('notifications', 'emailLeads', e.target.checked)}
                                    style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: theme.borderRadius.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        accentColor: theme.colors.twitterBlue
                                    }}
                                />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <Phone className="h-5 w-5 text-gray-400 mr-3" />
                                    <div>
                                        <label className="text-sm font-medium text-gray-900">
                                            Push Notifications
                                        </label>
                                        <p className="text-sm text-gray-500">Receive push notifications in browser</p>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={settings.notifications.pushNotifications}
                                    onChange={(e) => updateSetting('notifications', 'pushNotifications', e.target.checked)}
                                    style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: theme.borderRadius.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        accentColor: theme.colors.twitterBlue
                                    }}
                                />
                            </div>

                            <div className="flex items-center justify-between">
                                <div className="flex items-center">
                                    <CreditCard className="h-5 w-5 text-gray-400 mr-3" />
                                    <div>
                                        <label className="text-sm font-medium text-gray-900">
                                            Weekly Reports
                                        </label>
                                        <p className="text-sm text-gray-500">Receive weekly performance reports</p>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={settings.notifications.weeklyReports}
                                    onChange={(e) => updateSetting('notifications', 'weeklyReports', e.target.checked)}
                                    style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: theme.borderRadius.sm,
                                        border: `2px solid ${theme.colors.dark.border}`,
                                        background: 'transparent',
                                        cursor: 'pointer',
                                        accentColor: theme.colors.twitterBlue
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                );

            case 'preferences':
                return (
                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Theme
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                <button
                                    onClick={() => updateSetting('preferences', 'theme', 'light')}
                                    className={`p-3 border rounded-lg flex items-center justify-center ${
                                        settings.preferences.theme === 'light' 
                                            ? 'border-blue-500 bg-blue-50' 
                                            : 'border-gray-300'
                                    }`}
                                >
                                    <Sun className="h-5 w-5 mr-2" />
                                    Light
                                </button>
                                <button
                                    onClick={() => updateSetting('preferences', 'theme', 'dark')}
                                    className={`p-3 border rounded-lg flex items-center justify-center ${
                                        settings.preferences.theme === 'dark' 
                                            ? 'border-blue-500 bg-blue-50' 
                                            : 'border-gray-300'
                                    }`}
                                >
                                    <Moon className="h-5 w-5 mr-2" />
                                    Dark
                                </button>
                                <button
                                    onClick={() => updateSetting('preferences', 'theme', 'auto')}
                                    className={`p-3 border rounded-lg flex items-center justify-center ${
                                        settings.preferences.theme === 'auto' 
                                            ? 'border-blue-500 bg-blue-50' 
                                            : 'border-gray-300'
                                    }`}
                                >
                                    <Monitor className="h-5 w-5 mr-2" />
                                    Auto
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Default Platform
                            </label>
                            <select
                                value={settings.preferences.defaultPlatform}
                                onChange={(e) => updateSetting('preferences', 'defaultPlatform', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    cursor: 'pointer'
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            >
                                <option value="instagram">Instagram</option>
                                <option value="twitter">Twitter</option>
                                <option value="linkedin">LinkedIn</option>
                                <option value="facebook">Facebook</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Language
                            </label>
                            <select
                                value={settings.preferences.language}
                                onChange={(e) => updateSetting('preferences', 'language', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    cursor: 'pointer'
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            >
                                <option value="en">English</option>
                                <option value="es">Spanish</option>
                                <option value="fr">French</option>
                                <option value="de">German</option>
                            </select>
                        </div>
                    </div>
                );

            case 'security':
                return (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center">
                                <Key className="h-5 w-5 text-gray-400 mr-3" />
                                <div>
                                    <label className="text-sm font-medium text-gray-900">
                                        Two-Factor Authentication
                                    </label>
                                    <p className="text-sm text-gray-500">Add an extra layer of security to your account</p>
                                </div>
                            </div>
                            <input
                                type="checkbox"
                                checked={settings.security.twoFactorEnabled}
                                onChange={(e) => updateSetting('security', 'twoFactorEnabled', e.target.checked)}
                                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Session Timeout (minutes)
                            </label>
                            <select
                                value={settings.security.sessionTimeout}
                                onChange={(e) => updateSetting('security', 'sessionTimeout', parseInt(e.target.value))}
                                style={{
                                    width: '100%',
                                    padding: theme.spacing.sm,
                                    border: `2px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    background: theme.colors.dark.surface,
                                    color: theme.colors.dark.textPrimary,
                                    fontSize: theme.typography.fontSize.sm,
                                    fontFamily: theme.typography.fontFamily.primary,
                                    outline: 'none',
                                    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                    cursor: 'pointer'
                                }}
                                onFocus={(e) => e.target.style.borderColor = theme.colors.twitterBlue}
                                onBlur={(e) => e.target.style.borderColor = theme.colors.dark.border}
                            >
                                <option value={30}>30 minutes</option>
                                <option value={60}>1 hour</option>
                                <option value={120}>2 hours</option>
                                <option value={240}>4 hours</option>
                                <option value={480}>8 hours</option>
                            </select>
                        </div>

                        <div className="border border-yellow-200 rounded-lg p-4 bg-yellow-50">
                            <div className="flex items-start">
                                <Shield className="h-5 w-5 text-yellow-600 mr-3 mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-medium text-yellow-800">Security Tips</h4>
                                    <ul className="text-sm text-yellow-700 mt-2 space-y-1">
                                        <li>• Use a strong, unique password</li>
                                        <li>• Enable two-factor authentication</li>
                                        <li>• Regularly review your account activity</li>
                                        <li>• Don't share your login credentials</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <TopBar
                title="Settings"
                subtitle="Manage your account preferences and configuration"
            />

            <Card variant="glass">
                <div style={{ borderBottom: `1px solid ${theme.colors.dark.border}` }}>
                    <nav style={{ display: 'flex', gap: theme.spacing.lg, padding: theme.spacing.md }}>
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        padding: `${theme.spacing.sm} ${theme.spacing.xs}`,
                                        borderBottom: `2px solid ${isActive ? theme.colors.twitterBlue : 'transparent'}`,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        fontSize: theme.typography.fontSize.sm,
                                        color: isActive ? theme.colors.twitterBlue : theme.colors.dark.textSecondary,
                                        background: 'transparent',
                                        border: 'none',
                                        cursor: 'pointer',
                                        transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
                                        gap: theme.spacing.xs,
                                    }}
                                    onMouseEnter={(e) => {
                                        if (!isActive) {
                                            e.currentTarget.style.color = theme.colors.dark.textPrimary;
                                            e.currentTarget.style.borderBottomColor = theme.colors.dark.border;
                                        }
                                    }}
                                    onMouseLeave={(e) => {
                                        if (!isActive) {
                                            e.currentTarget.style.color = theme.colors.dark.textSecondary;
                                            e.currentTarget.style.borderBottomColor = 'transparent';
                                        }
                                    }}
                                >
                                    <Icon size={20} />
                                    {tab.name}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                <div style={{ padding: theme.spacing.md }}>
                    {renderTabContent()}
                    
                    <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between', 
                        marginTop: theme.spacing.lg, 
                        paddingTop: theme.spacing.md, 
                        borderTop: `1px solid ${theme.colors.dark.border}` 
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', fontSize: theme.typography.fontSize.sm, color: theme.colors.dark.textMuted }}>
                            {saved && (
                                <div style={{ display: 'flex', alignItems: 'center', color: theme.colors.successGreen, gap: theme.spacing.xs }}>
                                    <RefreshCw size={16} />
                                    Settings saved successfully
                                </div>
                            )}
                        </div>
                        
                        <Button
                            onClick={handleSave}
                            loading={loading}
                            leftIcon={<Save size={16} />}
                            variant="primary"
                        >
                            Save Changes
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default SettingsPanel;