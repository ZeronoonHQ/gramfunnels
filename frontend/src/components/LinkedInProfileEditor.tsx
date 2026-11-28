import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, AlertCircle, User, Briefcase, GraduationCap, Award, Search, Link } from 'lucide-react';
import { fetchLinkedInProfile, updateLinkedInProfile } from '../utils/linkedinProfileApi';

// Import section components
import BasicInfoSection from './profile-editor/BasicInfoSection';
import ExperienceSection from './profile-editor/ExperienceSection';
import EducationSection from './profile-editor/EducationSection';
import SkillsSection from './profile-editor/SkillsSection';
import OpenToWorkSection from './profile-editor/OpenToWorkSection';
import CustomLinksSection from './profile-editor/CustomLinksSection';

interface Props {
    accountId: string;
    accountUsername: string;
    onClose: () => void;
    onSuccess: () => void;
}

const LinkedInProfileEditor: React.FC<Props> = ({
    accountId,
    accountUsername,
    onClose,
    onSuccess
}) => {
    const [activeTab, setActiveTab] = useState('basic');
    const [loading, setLoading] = useState({ fetch: false, save: false });
    const [error, setError] = useState<string | null>(null);
    const [profileData, setProfileData] = useState<any>(null);

    // Form state for each section
    const [formData, setFormData] = useState({
        headline: '',
        summary: '',
        location: { id: '', postal_code: '' },
        skills: [],
        experience: [],
        education: [],
        open_to_work: null,
        custom_link: null,
        picture: null,
        cover_picture: null
    });

    const tabs = [
        { id: 'basic', label: 'Basic Info', icon: User },
        { id: 'skills', label: 'Skills', icon: Award },
        { id: 'experience', label: 'Experience', icon: Briefcase },
        { id: 'education', label: 'Education', icon: GraduationCap },
        { id: 'job-seeking', label: 'Job Seeking', icon: Search },
        { id: 'links', label: 'Links', icon: Link }
    ];

    useEffect(() => {
        loadProfile();
    }, [accountId]);

    const loadProfile = async () => {
        setLoading(prev => ({ ...prev, fetch: true }));
        setError(null);

        try {
            const profile = await fetchLinkedInProfile(accountId);
            // console.log('Loaded profile data:', profile);
            // console.log('Profile keys:', Object.keys(profile));
            setProfileData(profile);

            // Extract skills from the profile data
            let skillsArray: string[] = [];
            if (profile.skills_preview?.items) {
                skillsArray = profile.skills_preview.items.map((skill: any) => skill.name).filter(Boolean);
            } else if (Array.isArray(profile.skills)) {
                skillsArray = profile.skills;
            }

            // Extract location data
            let locationData = { id: '', postal_code: '' };
            if (profile.location) {
                if (typeof profile.location === 'string') {
                    // Location is a string, leave empty for user to add LinkedIn location ID
                    console.log('Location is string:', profile.location);
                    locationData = { id: '', postal_code: '' };
                } else if (typeof profile.location === 'object' && profile.location.id) {
                    locationData = {
                        id: profile.location.id || '',
                        postal_code: profile.location.postal_code || ''
                    };
                }
            }

            // Map the actual fields returned by API
            // occupation = headline, but other fields may not exist in basic profile
            const headline = profile.occupation || profile.headline || profile.tagline || '';
            const summary = profile.summary || profile.about || profile.description || '';

            console.log('Mapped headline:', headline);
            console.log('Mapped summary:', summary);
            console.log('Mapped skills:', skillsArray);

            // Populate form with current values
            setFormData({
                headline: headline,
                summary: summary,
                location: locationData,
                skills: skillsArray,
                experience: profile.experience_preview?.items || profile.experience || [],
                education: profile.education_preview?.items || profile.education || [],
                open_to_work: profile.open_to_work || null,
                custom_link: profile.custom_link || null,
                picture: null,
                cover_picture: null
            });
        } catch (err: any) {
            console.error('Failed to load profile:', err);
            setError(err.message);
        } finally {
            setLoading(prev => ({ ...prev, fetch: false }));
        }
    };

    const handleSave = async () => {
        setLoading(prev => ({ ...prev, save: true }));
        setError(null);

        try {
            // Build profile data object (exclude nulls and empty values)
            const profileUpdate: any = {};

            if (formData.headline) profileUpdate.headline = formData.headline;
            if (formData.summary) profileUpdate.summary = formData.summary;
            // Location editing disabled for now - not user-friendly
            // if (formData.location.id) profileUpdate.location = formData.location;
            if (formData.skills.length > 0) profileUpdate.skills = formData.skills;
            if (formData.experience.length > 0) profileUpdate.experience = formData.experience;
            if (formData.education.length > 0) profileUpdate.education = formData.education;
            if (formData.open_to_work && formData.open_to_work.job_title?.length > 0) {
                profileUpdate.open_to_work = formData.open_to_work;
            }
            if (formData.custom_link && formData.custom_link.url) {
                profileUpdate.custom_link = formData.custom_link;
            }

            // Call API
            await updateLinkedInProfile(accountId, profileUpdate, {
                picture: formData.picture,
                cover_picture: formData.cover_picture
            });

            onSuccess();
            onClose();
        } catch (err: any) {
            console.error('Failed to save profile:', err);
            setError(err.message);
        } finally {
            setLoading(prev => ({ ...prev, save: false }));
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1A1A1A] rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-[#2A2A2A] flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-semibold text-white">Edit LinkedIn Profile</h2>
                        <p className="text-sm text-[#808080] mt-1">{accountUsername}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-[#808080] hover:text-white transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-[#2A2A2A] overflow-x-auto">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-4 py-3 flex items-center gap-2 whitespace-nowrap transition-colors ${
                                activeTab === tab.id
                                    ? 'text-[#0A66C2] border-b-2 border-[#0A66C2]'
                                    : 'text-[#808080] hover:text-white'
                            }`}
                        >
                            <tab.icon className="w-4 h-4" />
                            <span className="text-sm font-medium">{tab.label}</span>
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {loading.fetch ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-[#0A66C2]" />
                        </div>
                    ) : error ? (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                            <div>
                                <h3 className="text-red-500 font-medium">Error</h3>
                                <p className="text-red-400 text-sm mt-1">{error}</p>
                                <button
                                    onClick={loadProfile}
                                    className="mt-2 text-sm text-red-500 hover:text-red-400 underline"
                                >
                                    Try Again
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {activeTab === 'basic' && (
                                <BasicInfoSection formData={formData} setFormData={setFormData} />
                            )}
                            {activeTab === 'experience' && (
                                <ExperienceSection formData={formData} setFormData={setFormData} />
                            )}
                            {activeTab === 'education' && (
                                <EducationSection formData={formData} setFormData={setFormData} />
                            )}
                            {activeTab === 'skills' && (
                                <SkillsSection formData={formData} setFormData={setFormData} />
                            )}
                            {activeTab === 'job-seeking' && (
                                <OpenToWorkSection formData={formData} setFormData={setFormData} />
                            )}
                            {activeTab === 'links' && (
                                <CustomLinksSection formData={formData} setFormData={setFormData} />
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-[#2A2A2A] flex items-center justify-between">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-[#808080] hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={loading.save || loading.fetch}
                        className="flex items-center gap-2 px-6 py-2 bg-[#0A66C2] hover:bg-[#0952A5] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                    >
                        {loading.save ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Saving...</span>
                            </>
                        ) : (
                            <>
                                <Save className="w-4 h-4" />
                                <span>Save Changes</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LinkedInProfileEditor;
