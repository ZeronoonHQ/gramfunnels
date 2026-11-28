import React, { useState, useEffect } from 'react';
import {
    Save,
    RefreshCw,
    ArrowLeft,
    Upload,
    Lock,
    Eye,
    EyeOff,
    ChevronDown,
    ChevronUp,
    Check,
    X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { useToastHelpers } from '../hooks/useToast';



const SettingsPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [saved, setSaved] = useState(false);
    const [user, setUser] = useState<SupabaseUser | null>(null);
    const { showSuccess, showError, showSaved } = useToastHelpers();

    const [settings, setSettings] = useState({
        profile: {
            fullName: '',
            email: '',
            businessName: '',
            avatarUrl: ''
        },
        company: {
            website: '',
            industry: '',
            companyDescription: ''
        }
    });

    // Password section state
    const [passwordSection, setPasswordSection] = useState({
        isExpanded: false,
        newPassword: '',
        confirmPassword: ''
    });
    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordErrors, setPasswordErrors] = useState({
        newPassword: '',
        confirmPassword: '',
        general: ''
    });

    // Password visibility toggles
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    useEffect(() => {
        loadUserData();
    }, []);

    const loadUserData = async () => {
        try {
            setLoading(true);
            
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUser(user);
                
                // Load user profile
                const { data: profile } = await supabase
                    .from('user_profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();
                
                if (profile) {
                    setSettings(prev => ({
                        ...prev,
                        profile: {
                            fullName: profile.full_name || '',
                            email: user.email || '',
                            businessName: profile.business_name || '',
                            avatarUrl: profile.avatar_url || ''
                        },
                        company: {
                            website: profile.website || '',
                            industry: profile.industry || '',
                            companyDescription: profile.company_description || ''
                        }
                    }));
                }

            }
        } catch (error) {
            console.error('Error loading user data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        setSaved(false);
        
        try {
            if (user) {
                // Update user profile
                const { error: profileError } = await supabase
                    .from('user_profiles')
                    .update({
                        full_name: settings.profile.fullName,
                        business_name: settings.profile.businessName,
                        avatar_url: settings.profile.avatarUrl,
                        website: settings.company.website,
                        industry: settings.company.industry,
                        company_description: settings.company.companyDescription,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', user.id);

                if (profileError) throw profileError;

                setSaved(true);
                showSaved('Profile settings');
                setTimeout(() => setSaved(false), 3000);
            }
        } catch (error) {
            console.error('Error saving settings:', error);
            showError('Failed to save profile settings. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const updateSetting = (section: string, key: string, value: string) => {
        setSettings(prev => ({
            ...prev,
            [section]: {
                ...prev[section as keyof typeof prev],
                [key]: value
            }
        }));
    };

    const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !user) return;

        try {
            setLoading(true);
            
            // Upload file to Supabase storage
            const fileExt = file.name.split('.').pop();
            const fileName = `${user.id}/avatar.${fileExt}`;
            
            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            // Update settings state
            updateSetting('profile', 'avatarUrl', publicUrl);
            
            // Update database
            const { error: profileError } = await supabase
                .from('user_profiles')
                .update({
                    avatar_url: publicUrl,
                    updated_at: new Date().toISOString()
                })
                .eq('id', user.id);

            if (profileError) throw profileError;

            setSaved(true);
            showSuccess('Profile photo updated successfully!', 'Photo Upload Complete');
            setTimeout(() => setSaved(false), 3000);
        } catch (error) {
            console.error('Error uploading photo:', error);
            showError('Failed to upload profile photo. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const validatePassword = (password: string): { isValid: boolean; error: string } => {
        if (password.length < 8) {
            return { isValid: false, error: 'Password must be at least 8 characters' };
        }
        return { isValid: true, error: '' };
    };

    const handlePasswordChange = async () => {
        // Reset errors
        setPasswordErrors({
            newPassword: '',
            confirmPassword: '',
            general: ''
        });

        // Validation
        const validation = validatePassword(passwordSection.newPassword);
        if (!validation.isValid) {
            setPasswordErrors(prev => ({ ...prev, newPassword: validation.error }));
            return;
        }

        if (passwordSection.newPassword !== passwordSection.confirmPassword) {
            setPasswordErrors(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
            return;
        }

        setPasswordLoading(true);

        try {
            // Update password
            const { error } = await supabase.auth.updateUser({
                password: passwordSection.newPassword
            });

            if (error) {
                if (error.message.includes('New password should be different')) {
                    setPasswordErrors(prev => ({ ...prev, general: 'New password must be different from your current password' }));
                } else {
                    setPasswordErrors(prev => ({ ...prev, general: error.message }));
                }
                showError('Failed to update password. Please try again.');
            } else {
                // Success - clear form and collapse section
                setPasswordSection({
                    isExpanded: false,
                    newPassword: '',
                    confirmPassword: ''
                });
                showSuccess('Password updated successfully!', 'Security Update');
            }
        } catch (error) {
            console.error('Password update error:', error);
            showError('An unexpected error occurred. Please try again.');
        } finally {
            setPasswordLoading(false);
        }
    };


    const renderProfileContent = () => {
        return (
            <div className="space-y-6">
                <div className="flex items-center space-x-4">
                    <div className="w-20 h-20 bg-[#0D47A1] rounded-full flex items-center justify-center text-white font-bold text-2xl overflow-hidden">
                        {settings.profile.avatarUrl ? (
                            <img 
                                src={settings.profile.avatarUrl} 
                                alt="Profile" 
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            settings.profile.fullName ? settings.profile.fullName.charAt(0).toUpperCase() : 'U'
                        )}
                    </div>
                    <div className="flex-1">
                        <h3 className="text-lg font-medium text-[#F5F5F5]">Profile Photo</h3>
                        <p className="text-[#808080] text-sm">Upload a profile photo to personalize your account</p>
                        <label className="mt-2 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-4 py-2 rounded-lg text-sm transition-colors cursor-pointer inline-flex items-center">
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Photo
                            <input 
                                type="file" 
                                accept="image/*" 
                                onChange={handlePhotoUpload}
                                className="hidden"
                            />
                        </label>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Full Name
                        </label>
                        <input
                            type="text"
                            value={settings.profile.fullName}
                            onChange={(e) => updateSetting('profile', 'fullName', e.target.value)}
                            className="w-full p-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                            placeholder="Enter your full name"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Business Name
                        </label>
                        <input
                            type="text"
                            value={settings.profile.businessName}
                            onChange={(e) => updateSetting('profile', 'businessName', e.target.value)}
                            className="w-full p-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                            placeholder="Enter your business name"
                        />
                    </div>
                </div>
                
                <div>
                    <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                        Email Address
                    </label>
                    <input
                        type="email"
                        value={settings.profile.email}
                        disabled
                        className="w-full p-3 bg-[#2A2A2A] border border-[#2A2A2A] rounded-lg text-[#808080] cursor-not-allowed opacity-60"
                    />
                    <p className="text-sm text-[#808080] mt-1">Email cannot be changed. Contact support if needed.</p>
                </div>

            </div>
        );
    };

    const renderCompanyContent = () => {
        // Industry options from onboarding
        const industries = [
            'SaaS / Software',
            'IT Services & Consulting',
            'Cybersecurity',
            'Cloud Computing',
            'AI / Machine Learning',
            'Marketing Agency',
            'Digital Marketing',
            'Consulting',
            'E-commerce',
            'Financial Services',
            'Real Estate',
            'Healthcare',
            'Education',
            'Manufacturing',
            'Other'
        ];

        return (
            <div className="mt-6 pt-6 border-t border-[#2A2A2A]">
                <div className="mb-6">
                    <h3 className="text-lg font-medium text-[#F5F5F5] mb-2">Company Details</h3>
                    <p className="text-[#808080] text-sm">Information about your company used for campaign generation</p>
                </div>

                <div className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Website
                        </label>
                        <input
                            type="url"
                            value={settings.company.website}
                            onChange={(e) => updateSetting('company', 'website', e.target.value)}
                            className="w-full p-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                            placeholder="https://yourcompany.com"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Industry
                        </label>
                        <select
                            value={settings.company.industry}
                            onChange={(e) => updateSetting('company', 'industry', e.target.value)}
                            className="w-full p-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors appearance-none cursor-pointer"
                            style={{
                                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: 'right 16px center'
                            }}
                        >
                            <option value="">Select your industry</option>
                            {industries.map((industry) => (
                                <option key={industry} value={industry}>{industry}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Company Description
                        </label>
                        <textarea
                            value={settings.company.companyDescription}
                            onChange={(e) => updateSetting('company', 'companyDescription', e.target.value)}
                            rows={4}
                            className="w-full p-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors resize-none"
                            placeholder="Briefly describe what your company does..."
                        />
                    </div>
                </div>
            </div>
        );
    };

    // Helper component for password requirements
    const PasswordRequirement = ({ met, text }: { met: boolean; text: string }) => (
        <div className="flex items-center text-sm">
            {met ? (
                <Check className="h-4 w-4 text-[#00C853] mr-2" />
            ) : (
                <X className="h-4 w-4 text-[#808080] mr-2" />
            )}
            <span className={met ? 'text-[#00C853]' : 'text-[#808080]'}>{text}</span>
        </div>
    );

    const renderSecurityContent = () => {
        return (
            <div className="mt-6 pt-6 border-t border-[#2A2A2A]">
                {/* Collapsible Header */}
                <button
                    onClick={() => setPasswordSection(prev => ({ ...prev, isExpanded: !prev.isExpanded }))}
                    className="w-full flex items-center justify-between p-4 bg-[#1A1A1A] hover:bg-[#2A2A2A] rounded-lg transition-colors border border-[#2A2A2A] hover:border-[#3A3A3A]"
                >
                    <div className="flex items-center">
                        <Lock className="h-5 w-5 text-[#B0B0B0] mr-3" />
                        <div className="text-left">
                            <h3 className="text-lg font-medium text-[#F5F5F5]">Security</h3>
                            <p className="text-[#808080] text-sm">Update your password</p>
                        </div>
                    </div>
                    {passwordSection.isExpanded ? (
                        <ChevronUp className="h-6 w-6 text-[#B0B0B0]" />
                    ) : (
                        <ChevronDown className="h-6 w-6 text-[#B0B0B0]" />
                    )}
                </button>

                {/* Expandable Content */}
                {passwordSection.isExpanded && (
                    <div className="p-4 space-y-4">
                        {/* General Error */}
                        {passwordErrors.general && (
                            <div className="bg-[#D32F2F]/10 border border-[#D32F2F]/30 rounded-lg p-3">
                                <p className="text-[#D32F2F] text-sm">{passwordErrors.general}</p>
                            </div>
                        )}

                        {/* New Password */}
                        <div>
                            <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                New Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showNewPassword ? "text" : "password"}
                                    value={passwordSection.newPassword}
                                    onChange={(e) => setPasswordSection(prev => ({ ...prev, newPassword: e.target.value }))}
                                    autoComplete="new-password"
                                    className={`w-full p-3 pr-12 bg-[#1A1A1A] border ${
                                        passwordErrors.newPassword ? 'border-[#D32F2F]' : 'border-[#2A2A2A]'
                                    } rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors`}
                                    placeholder="Enter new password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#808080] hover:text-[#F5F5F5] transition-colors"
                                >
                                    {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </button>
                            </div>
                            {passwordErrors.newPassword && (
                                <p className="text-[#D32F2F] text-sm mt-1">{passwordErrors.newPassword}</p>
                            )}
                        </div>

                        {/* Confirm Password */}
                        <div>
                            <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                Confirm New Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showConfirmPassword ? "text" : "password"}
                                    value={passwordSection.confirmPassword}
                                    onChange={(e) => setPasswordSection(prev => ({ ...prev, confirmPassword: e.target.value }))}
                                    autoComplete="new-password"
                                    className={`w-full p-3 pr-12 bg-[#1A1A1A] border ${
                                        passwordErrors.confirmPassword ? 'border-[#D32F2F]' : 'border-[#2A2A2A]'
                                    } rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors`}
                                    placeholder="Confirm new password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#808080] hover:text-[#F5F5F5] transition-colors"
                                >
                                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                                </button>
                            </div>
                            {passwordErrors.confirmPassword && (
                                <p className="text-[#D32F2F] text-sm mt-1">{passwordErrors.confirmPassword}</p>
                            )}
                        </div>

                        {/* Password Requirements */}
                        {passwordSection.newPassword && (
                            <div className="bg-[#1A1A1A] rounded-lg p-4 space-y-2">
                                <p className="text-sm font-medium text-[#B0B0B0] mb-2">Password Requirements:</p>
                                <div className="space-y-1">
                                    <PasswordRequirement
                                        met={passwordSection.newPassword.length >= 8}
                                        text="At least 8 characters"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Update Password Button */}
                        <div className="flex justify-end pt-4">
                            <button
                                onClick={handlePasswordChange}
                                disabled={passwordLoading}
                                className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
                            >
                                {passwordLoading ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                        Updating...
                                    </>
                                ) : (
                                    <>
                                        <Lock className="h-4 w-4 mr-2" />
                                        Update Password
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="h-screen bg-[#121212] flex fixed inset-0">
            {/* Main Content Container - Floating Panel */}
            <div className="w-full flex flex-col">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col m-6">
                    {/* Header */}
                    <header className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <button
                                    onClick={() => navigate('/dashboard')}
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                >
                                    <ArrowLeft className="w-5 h-5 text-[#808080]" />
                                </button>
                                <div>
                                    <h1 className="text-xl font-semibold text-[#F5F5F5]">Settings</h1>
                                    <p className="text-xs text-[#808080]">Manage your account preferences</p>
                                </div>
                            </div>
                        </div>
                    </header>


                    {/* Content */}
                    <div className="px-6 py-6 flex-1 overflow-auto">
                        {loading && !saved ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0D47A1]"></div>
                                <p className="ml-3 text-[#B0B0B0]">Loading...</p>
                            </div>
                        ) : (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                                {renderProfileContent()}
                                {renderCompanyContent()}
                                {renderSecurityContent()}

                                {/* Save Button */}
                                <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#2A2A2A]">
                                    <div className="flex items-center">
                                        {saved && (
                                            <div className="flex items-center text-[#00C853] text-sm">
                                                <RefreshCw className="h-4 w-4 mr-2" />
                                                Settings saved successfully
                                            </div>
                                        )}
                                    </div>
                                    
                                    <button
                                        onClick={handleSave}
                                        disabled={loading}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors flex items-center"
                                    >
                                        {loading ? (
                                            <>
                                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="h-4 w-4 mr-2" />
                                                Save Changes
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsPage;