import React from 'react';
import { Link as LinkIcon, ExternalLink } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

const CustomLinksSection: React.FC<Props> = ({ formData, setFormData }) => {
    const customLink = formData.custom_link || {
        type: 'WEBSITE',
        url: '',
        display_on: 'EVERYWHERE'
    };

    const updateCustomLink = (updates: any) => {
        setFormData((prev: any) => ({
            ...prev,
            custom_link: { ...customLink, ...updates }
        }));
    };

    const linkTypes = [
        { value: 'STORE', label: 'Store', icon: '🛍️' },
        { value: 'WEBSITE', label: 'Website', icon: '🌐' },
        { value: 'PORTFOLIO', label: 'Portfolio', icon: '💼' },
        { value: 'BLOG', label: 'Blog', icon: '📝' },
        { value: 'NEWSLETTER', label: 'Newsletter', icon: '📧' }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-4">
                <LinkIcon className="w-4 h-4" />
                <span>Custom Link</span>
            </div>

            <p className="text-sm text-[#808080]">
                Add a custom link to your LinkedIn profile (website, portfolio, blog, etc.)
            </p>

            {/* Link Type */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Link Type *
                </label>
                <div className="grid grid-cols-5 gap-2">
                    {linkTypes.map((type) => (
                        <button
                            key={type.value}
                            onClick={() => updateCustomLink({ type: type.value })}
                            className={`flex flex-col items-center gap-1 px-3 py-3 rounded-lg text-sm transition-colors ${
                                customLink.type === type.value
                                    ? 'bg-[#0A66C2] text-white'
                                    : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                            }`}
                        >
                            <span className="text-2xl">{type.icon}</span>
                            <span className="text-xs">{type.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* URL */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    URL *
                </label>
                <div className="relative">
                    <input
                        type="url"
                        placeholder="https://example.com"
                        value={customLink.url}
                        onChange={(e) => updateCustomLink({ url: e.target.value })}
                        className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 pr-10 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                    {customLink.url && (
                        <a
                            href={customLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0A66C2] hover:text-[#0952A5]"
                        >
                            <ExternalLink className="w-4 h-4" />
                        </a>
                    )}
                </div>
                <p className="text-xs text-[#808080] mt-1">
                    Enter the full URL including https://
                </p>
            </div>

            {/* Display Settings */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Display On
                </label>
                <div className="flex gap-2">
                    <button
                        onClick={() => updateCustomLink({ display_on: 'PROFILE_ONLY' })}
                        className={`flex-1 px-4 py-3 rounded-lg text-sm transition-colors ${
                            customLink.display_on === 'PROFILE_ONLY'
                                ? 'bg-[#0A66C2] text-white'
                                : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                        }`}
                    >
                        <div className="font-medium">Profile Only</div>
                        <div className="text-xs opacity-75 mt-1">Show only on your profile</div>
                    </button>
                    <button
                        onClick={() => updateCustomLink({ display_on: 'EVERYWHERE' })}
                        className={`flex-1 px-4 py-3 rounded-lg text-sm transition-colors ${
                            customLink.display_on === 'EVERYWHERE'
                                ? 'bg-[#0A66C2] text-white'
                                : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                        }`}
                    >
                        <div className="font-medium">Everywhere</div>
                        <div className="text-xs opacity-75 mt-1">Show on profile and posts</div>
                    </button>
                </div>
            </div>

            {/* Preview */}
            {customLink.url && (
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4">
                    <h4 className="text-sm font-medium text-[#F5F5F5] mb-2">Preview</h4>
                    <div className="flex items-center gap-3">
                        <div className="text-2xl">
                            {linkTypes.find(t => t.value === customLink.type)?.icon}
                        </div>
                        <div className="flex-1">
                            <div className="text-[#F5F5F5] text-sm font-medium">
                                {linkTypes.find(t => t.value === customLink.type)?.label}
                            </div>
                            <div className="text-[#808080] text-xs truncate">
                                {customLink.url}
                            </div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-[#808080]" />
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomLinksSection;
