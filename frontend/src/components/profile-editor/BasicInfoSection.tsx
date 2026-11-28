import React from 'react';
import { User, MapPin, FileText } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

const BasicInfoSection: React.FC<Props> = ({ formData, setFormData }) => {
    const handleChange = (field: string, value: any) => {
        setFormData((prev: any) => ({
            ...prev,
            [field]: value
        }));
    };

    const handleLocationChange = (field: string, value: string) => {
        setFormData((prev: any) => ({
            ...prev,
            location: {
                ...prev.location,
                [field]: value
            }
        }));
    };

    const handleFileChange = (field: string, file: File | null) => {
        setFormData((prev: any) => ({
            ...prev,
            [field]: file
        }));
    };

    return (
        <div className="space-y-6">
            {/* Headline */}
            <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-2">
                    <User className="w-4 h-4" />
                    <span>Headline</span>
                </label>
                <input
                    type="text"
                    value={formData.headline || ''}
                    onChange={(e) => handleChange('headline', e.target.value)}
                    maxLength={190}
                    placeholder="e.g., Senior Software Engineer at TechCorp"
                    className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                />
                <p className="text-xs text-[#808080] mt-1">
                    {formData.headline?.length || 0}/190 characters
                </p>
            </div>

            {/* Summary/About */}
            <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-2">
                    <FileText className="w-4 h-4" />
                    <span>About / Summary</span>
                </label>
                <textarea
                    value={formData.summary || ''}
                    onChange={(e) => handleChange('summary', e.target.value)}
                    maxLength={2600}
                    rows={6}
                    placeholder="Tell your professional story..."
                    className="w-full bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2] resize-none"
                />
                <p className="text-xs text-[#808080] mt-1">
                    {formData.summary?.length || 0}/2600 characters
                </p>
            </div>

            {/* Location - COMMENTED OUT: Not user-friendly to require location ID search */}
            {/* <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-2">
                    <MapPin className="w-4 h-4" />
                    <span>Location</span>
                </label>
                <div className="grid grid-cols-2 gap-4">
                    <input
                        type="text"
                        value={formData.location?.id || ''}
                        onChange={(e) => handleLocationChange('id', e.target.value)}
                        placeholder="LinkedIn Location ID (required)"
                        className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                    <input
                        type="text"
                        value={formData.location?.postal_code || ''}
                        onChange={(e) => handleLocationChange('postal_code', e.target.value)}
                        placeholder="Postal Code (5 digits)"
                        maxLength={5}
                        className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                </div>
                <p className="text-xs text-[#808080] mt-1">
                    💡 To find LinkedIn location IDs, use the API search parameters endpoint with type LOCATION
                </p>
            </div> */}

            {/* Profile Picture */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Profile Picture
                </label>
                <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange('picture', e.target.files?.[0] || null)}
                    className="block w-full text-sm text-[#808080] file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-[#0A66C2] file:text-white hover:file:bg-[#0952A5] file:cursor-pointer"
                />
                <p className="text-xs text-[#808080] mt-1">
                    Max 5MB. Supported formats: JPG, PNG, GIF
                </p>
            </div>

            {/* Cover Picture */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Cover Picture
                </label>
                <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange('cover_picture', e.target.files?.[0] || null)}
                    className="block w-full text-sm text-[#808080] file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-[#0A66C2] file:text-white hover:file:bg-[#0952A5] file:cursor-pointer"
                />
                <p className="text-xs text-[#808080] mt-1">
                    Max 5MB. Supported formats: JPG, PNG, GIF
                </p>
            </div>
        </div>
    );
};

export default BasicInfoSection;
