import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';

interface AddSourceModalProps {
    isOpen: boolean;
    onClose: () => void;
    campaignId: string;
    onSuccess?: () => void;
}

type SourceType = 'keyword' | 'influencer_profile' | 'company_page';

interface SourceTypeOption {
    value: SourceType;
    label: string;
    placeholder: string;
    helper: string;
}

const sourceTypeOptions: SourceTypeOption[] = [
    {
        value: 'keyword',
        label: 'Keyword',
        placeholder: 'e.g., AI, machine learning',
        helper: 'Search for posts containing these keywords'
    },
    {
        value: 'influencer_profile',
        label: 'Influencer Profile',
        placeholder: 'https://linkedin.com/in/username',
        helper: 'Monitor posts from a specific LinkedIn profile'
    },
    {
        value: 'company_page',
        label: 'Company Page',
        placeholder: 'https://linkedin.com/company/name',
        helper: 'Monitor posts from a company page'
    }
];

export const AddSourceModal: React.FC<AddSourceModalProps> = ({
    isOpen,
    onClose,
    campaignId,
    onSuccess
}) => {
    const toast = useToast();
    const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';

    const [sourceType, setSourceType] = useState<SourceType>('keyword');
    const [sourceValue, setSourceValue] = useState('');
    const [loading, setLoading] = useState(false);

    const getAuthHeaders = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        return {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };
    };

    const getCurrentOption = () => {
        return sourceTypeOptions.find(opt => opt.value === sourceType) || sourceTypeOptions[0];
    };

    const handleAddSource = async () => {
        if (!sourceValue.trim()) {
            toast.error('Source value is required');
            return;
        }

        setLoading(true);
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sources`, {
                method: 'POST',
                headers,
                credentials: 'include',
                body: JSON.stringify({
                    source_type: sourceType,
                    source_value: sourceValue.trim()
                })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                toast.success('Source added successfully');
                setSourceValue('');
                setSourceType('keyword');
                onClose();
                onSuccess?.();
            } else {
                toast.error(data.error || 'Failed to add source');
            }
        } catch (error) {
            console.error('Error adding source:', error);
            toast.error('Failed to add source');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            setSourceValue('');
            setSourceType('keyword');
            onClose();
        }
    };

    if (!isOpen) return null;

    const currentOption = getCurrentOption();

    return (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] max-w-md w-full p-6">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Add Source</h3>
                    <button
                        onClick={handleClose}
                        disabled={loading}
                        className="p-1 hover:bg-[#2A2A2A] rounded transition-colors disabled:opacity-50"
                    >
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                            Source Type
                        </label>
                        <select
                            className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1]"
                            value={sourceType}
                            onChange={(e) => setSourceType(e.target.value as SourceType)}
                            disabled={loading}
                        >
                            {sourceTypeOptions.map(option => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                            Source Value
                        </label>
                        <input
                            type="text"
                            className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1]"
                            placeholder={currentOption.placeholder}
                            value={sourceValue}
                            onChange={(e) => setSourceValue(e.target.value)}
                            disabled={loading}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !loading && sourceValue.trim()) {
                                    handleAddSource();
                                }
                            }}
                        />
                        <p className="text-xs text-[#808080] mt-1">
                            {currentOption.helper}
                        </p>
                    </div>

                    <div className="flex space-x-3 pt-4">
                        <button
                            onClick={handleAddSource}
                            disabled={loading || !sourceValue.trim()}
                            className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Adding...' : 'Add Source'}
                        </button>
                        <button
                            onClick={handleClose}
                            disabled={loading}
                            className="px-4 py-2 text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
