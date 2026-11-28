import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, LogOut, User, Settings } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { authUtils } from '../utils/auth';

interface UserProfileProps {
    className?: string;
}

interface UserProfile {
    id: string;
    email: string;
    full_name?: string;
    business_name?: string;
    avatar_url?: string;
}

const UserProfile: React.FC<UserProfileProps> = ({ className = "" }) => {
    const [user, setUser] = useState<any>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        loadUserData();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const loadUserData = async () => {
        try {
            const currentUser = await authUtils.getCurrentUser();
            if (!currentUser) {
                setLoading(false);
                return;
            }

            setUser(currentUser);

            // Get user profile from user_profiles table
            const { data: profileData, error } = await supabase
                .from('user_profiles')
                .select('*')
                .eq('id', currentUser.id)
                .single();

            if (error && error.code !== 'PGRST116') { // PGRST116 = row not found
                console.error('Error fetching user profile:', error);
            } else if (profileData) {
                setProfile(profileData);
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        } finally {
            setLoading(false);
        }
    };

    const getDisplayName = (): string => {
        if (profile?.full_name) return profile.full_name;
        if (profile?.business_name) return profile.business_name;
        if (user?.user_metadata?.full_name) return user.user_metadata.full_name;
        if (user?.user_metadata?.name) return user.user_metadata.name;
        return 'GramFunnels User';
    };

    const getAvatarInitials = (): string => {
        const displayName = getDisplayName();
        
        if (displayName === 'GramFunnels User') return 'GU';
        
        const nameParts = displayName.trim().split(' ');
        if (nameParts.length >= 2) {
            return `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase();
        } else if (nameParts.length === 1 && nameParts[0].length > 0) {
            return nameParts[0][0].toUpperCase();
        }
        
        return 'GU';
    };

    const getAvatarContent = () => {
        if (profile?.avatar_url) {
            return (
                <img
                    src={profile.avatar_url}
                    alt={getDisplayName()}
                    className="w-8 h-8 rounded-full object-cover"
                    onError={(e) => {
                        // Fallback to initials if image fails to load
                        const target = e.target as HTMLElement;
                        target.style.display = 'none';
                    }}
                />
            );
        }

        return (
            <div className="w-16 h-8 bg-[#0D47A1] rounded-full flex items-center justify-center text-white text-sm font-medium">
                {getAvatarInitials()}
            </div>
        );
    };

    const handleSignOut = async () => {
        try {
            await authUtils.signOut();
            // Redirect will be handled by the app's auth state change listener
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    if (loading) {
        return (
            <div className={`flex items-center space-x-3 px-3 py-2 bg-[#1A1A1A] rounded-lg ${className}`}>
                <div className="w-8 h-8 bg-[#2A2A2A] rounded-full animate-pulse"></div>
                <div className="flex-1">
                    <div className="w-20 h-4 bg-[#2A2A2A] rounded animate-pulse mb-1"></div>
                    <div className="w-32 h-3 bg-[#2A2A2A] rounded animate-pulse"></div>
                </div>
                <ChevronDown className="w-4 h-4 text-[#808080]" />
            </div>
        );
    }

    if (!user) {
        return null;
    }

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            <div 
                className="flex items-center space-x-3 px-3 py-2 bg-[#1A1A1A] rounded-lg cursor-pointer hover:bg-[#2A2A2A] transition-colors duration-150"
                onClick={() => setShowDropdown(!showDropdown)}
            >
                {getAvatarContent()}
                <div className="flex-1">
                    <div className="text-[#F5F5F5] text-sm font-medium">{getDisplayName()}</div>
                    <div className="text-[#808080] text-xs">{user?.email || ''}</div>
                </div>
                <ChevronDown className={`w-4 h-4 text-[#808080] transition-transform duration-150 ${showDropdown ? 'rotate-180' : ''}`} />
            </div>

            {showDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg shadow-lg py-2 z-50">
                    {/*<button*/}
                    {/*    className="w-full flex items-center space-x-3 px-4 py-2 text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] transition-colors duration-150 text-sm"*/}
                    {/*    onClick={() => {*/}
                    {/*        setShowDropdown(false);*/}
                    {/*        // Handle profile settings*/}
                    {/*    }}*/}
                    {/*>*/}
                    {/*    <User className="w-4 h-4" />*/}
                    {/*    <span>Profile Settings</span>*/}
                    {/*</button>*/}
                    {/*<button*/}
                    {/*    className="w-full flex items-center space-x-3 px-4 py-2 text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] transition-colors duration-150 text-sm"*/}
                    {/*    onClick={() => {*/}
                    {/*        setShowDropdown(false);*/}
                    {/*        // Handle account settings*/}
                    {/*    }}*/}
                    {/*>*/}
                    {/*    <Settings className="w-4 h-4" />*/}
                    {/*    <span>Account Settings</span>*/}
                    {/*</button>*/}
                    <div className="border-t border-[#2A2A2A] my-1"></div>
                    <button
                        className="w-full flex items-center space-x-3 px-4 py-2 text-[#D32F2F] hover:bg-[#2A2A2A] transition-colors duration-150 text-sm"
                        onClick={() => {
                            setShowDropdown(false);
                            handleSignOut();
                        }}
                    >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default UserProfile;