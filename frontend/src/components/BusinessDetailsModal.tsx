import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import type { BusinessDetails } from '../utils/businessDetailsApi';

const industries = [
    'SaaS / Software', 'IT Services & Consulting', 'Cybersecurity', 'Cloud Computing',
    'AI / Machine Learning', 'Web Development', 'Mobile App Development', 'Data Analytics',
    'DevOps / Infrastructure', 'Blockchain / Web3',
    'Marketing Agency', 'Digital Marketing', 'SEO / Content Marketing', 'Social Media Marketing',
    'Advertising / PPC', 'Branding & Design', 'PR & Communications', 'Video Production',
    'Graphic Design', 'Copywriting',
    'Consulting', 'Business Coaching', 'HR / Recruiting', 'Staffing Agency', 'Legal Services',
    'Accounting / Bookkeeping', 'Tax Services', 'Virtual Assistant Services', 'Business Process Outsourcing',
    'E-commerce', 'Retail', 'Wholesale / Distribution', 'Dropshipping', 'Amazon / Marketplace Seller',
    'B2B Sales', 'Sales Training',
    'Financial Services', 'Investment / Wealth Management', 'Banking', 'Insurance', 'Fintech',
    'Cryptocurrency', 'Mortgage / Lending',
    'Real Estate', 'Property Management', 'Real Estate Investment', 'Commercial Real Estate', 'Real Estate Development',
    'Healthcare', 'Medical Devices', 'Pharmaceuticals', 'Mental Health Services', 'Fitness / Gym',
    'Wellness / Spa', 'Nutrition / Diet', 'Telemedicine', 'Dental', 'Chiropractic',
    'Education', 'Online Courses / E-learning', 'Coaching / Mentoring', 'Corporate Training',
    'Tutoring', 'Test Prep', 'Language Learning',
    'Manufacturing', 'Industrial Equipment', 'Automotive', 'Aerospace', 'Construction',
    'Architecture', 'Engineering Services',
    'Media & Entertainment', 'Gaming', 'Music', 'Film / TV Production', 'Publishing',
    'Podcasting', 'Streaming / Content Creation',
    'Travel & Hospitality', 'Hotels / Lodging', 'Restaurants / Food Service', 'Event Planning',
    'Tourism', 'Airlines / Transportation',
    'Photography', 'Interior Design', 'Home Services', 'Cleaning Services', 'Landscaping',
    'Security Services', 'Logistics / Shipping',
    'Agriculture / Farming', 'Energy / Utilities', 'Environmental Services', 'Non-profit / NGO',
    'Government / Public Sector', 'Religious Organization', 'Other'
];

const companyTypeOptions = [
    'Startup', 'Private Company', 'Public Company', 'Non-Profit', 'Government',
    'Educational Institution', 'Self-Employed', 'Partnership', 'Other (Custom)'
];

const companySizeOptions = [
    '1-10 employees', '11-50 employees', '51-200 employees', '201-500 employees',
    '501-1000 employees', '1001-5000 employees', '5001-10000 employees', '10001+ employees'
];

interface BusinessDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialData?: BusinessDetails;
    onSave: (data: BusinessDetails) => Promise<void>;
}

const BusinessDetailsModal: React.FC<BusinessDetailsModalProps> = ({
    isOpen,
    onClose,
    initialData,
    onSave
}) => {
    const [formData, setFormData] = useState<BusinessDetails>({
        targetJobTitles: [],
        targetIndustries: [],
        companyTypes: [],
        companySizes: [],
        excludedCompanies: [],
        mandatoryKeywords: [],
        excludeServiceProviders: false,
        skipIcpFiltering: false,
        includeOpenToWork: false,
        business_description: '',
        pain_points: '',
        value_proposition: '',
        target_industry: '',
    });

    const [jobTitleInput, setJobTitleInput] = useState('');
    const [excludeCompanyInput, setExcludeCompanyInput] = useState('');
    const [keywordInput, setKeywordInput] = useState('');
    const [customIndustryInput, setCustomIndustryInput] = useState('');
    const [customCompanyTypeInput, setCustomCompanyTypeInput] = useState('');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (initialData) {
            setFormData({
                targetJobTitles: initialData.targetJobTitles || [],
                targetIndustries: initialData.targetIndustries || [],
                companyTypes: initialData.companyTypes || [],
                companySizes: initialData.companySizes || [],
                excludedCompanies: initialData.excludedCompanies || [],
                mandatoryKeywords: initialData.mandatoryKeywords || [],
                excludeServiceProviders: initialData.excludeServiceProviders || false,
                skipIcpFiltering: initialData.skipIcpFiltering || false,
                includeOpenToWork: initialData.includeOpenToWork || false,
                business_description: initialData.business_description || '',
                pain_points: initialData.pain_points || '',
                value_proposition: initialData.value_proposition || '',
                target_industry: initialData.target_industry || '',
                // Preserve other fields
                icp_description: initialData.icp_description,
                target_company_size: initialData.target_company_size,
                target_job_titles: initialData.target_job_titles,
                business_name: initialData.business_name,
            });
            // Auto-show advanced filters if any advanced data exists
            if (
                (initialData.companySizes && initialData.companySizes.length > 0) ||
                (initialData.mandatoryKeywords && initialData.mandatoryKeywords.length > 0) ||
                initialData.excludeServiceProviders ||
                initialData.skipIcpFiltering ||
                initialData.includeOpenToWork
            ) {
                setShowAdvancedFilters(true);
            }
        }
    }, [initialData]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await onSave(formData);
            onClose();
        } catch (error) {
            console.error('Error saving business details:', error);
        } finally {
            setIsSaving(false);
        }
    };

    const updateField = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const selectDropdownArrowStyle = {
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 16px center'
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black bg-opacity-70" onClick={onClose} />

            <div className="relative bg-[#121212] border border-[#2A2A2A] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#2A2A2A] flex-shrink-0">
                    <div>
                        <h2 className="text-xl font-bold text-[#F5F5F5]">ICP Mapping</h2>
                        <p className="text-sm text-[#808080] mt-0.5">Define your Ideal Customer Profile</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors">
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                {/* Content */}
                <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
                    <div className="flex-1 overflow-y-auto px-6 py-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                            {/* Target Job Titles */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Target Job Titles</label>
                                <div className="flex space-x-2">
                                    <input
                                        type="text"
                                        value={jobTitleInput}
                                        onChange={(e) => setJobTitleInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && jobTitleInput.trim()) {
                                                e.preventDefault();
                                                updateField('targetJobTitles', [...(formData.targetJobTitles || []), jobTitleInput.trim()]);
                                                setJobTitleInput('');
                                            }
                                        }}
                                        placeholder="e.g., Sales Manager"
                                        className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (jobTitleInput.trim()) {
                                                updateField('targetJobTitles', [...(formData.targetJobTitles || []), jobTitleInput.trim()]);
                                                setJobTitleInput('');
                                            }
                                        }}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                                    >
                                        Add
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    {(formData.targetJobTitles || []).map((title, index) => (
                                        <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                            {title}
                                            <button
                                                type="button"
                                                onClick={() => updateField('targetJobTitles', (formData.targetJobTitles || []).filter((_, i) => i !== index))}
                                                className="ml-2 hover:text-[#1976D2]"
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Target Industries */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Target Industries</label>
                                <select
                                    onChange={(e) => {
                                        if (e.target.value === 'Other') {
                                            e.target.value = '';
                                        } else if (e.target.value && !(formData.targetIndustries || []).includes(e.target.value)) {
                                            updateField('targetIndustries', [...(formData.targetIndustries || []), e.target.value]);
                                            e.target.value = '';
                                        }
                                    }}
                                    className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                                    style={selectDropdownArrowStyle}
                                >
                                    <option value="">{(formData.targetIndustries || []).length} selected</option>
                                    {industries.filter(ind => ind !== 'Other').map((ind) => (
                                        <option key={ind} value={ind} disabled={(formData.targetIndustries || []).includes(ind)}>{ind}</option>
                                    ))}
                                    <option value="Other">Other (Custom)</option>
                                </select>

                                <div className="flex space-x-2 mt-3">
                                    <input
                                        type="text"
                                        value={customIndustryInput}
                                        onChange={(e) => setCustomIndustryInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && customIndustryInput.trim()) {
                                                e.preventDefault();
                                                if (!(formData.targetIndustries || []).includes(customIndustryInput.trim())) {
                                                    updateField('targetIndustries', [...(formData.targetIndustries || []), customIndustryInput.trim()]);
                                                }
                                                setCustomIndustryInput('');
                                            }
                                        }}
                                        placeholder="Add custom industry..."
                                        className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (customIndustryInput.trim() && !(formData.targetIndustries || []).includes(customIndustryInput.trim())) {
                                                updateField('targetIndustries', [...(formData.targetIndustries || []), customIndustryInput.trim()]);
                                                setCustomIndustryInput('');
                                            }
                                        }}
                                        disabled={!customIndustryInput.trim()}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                                    >
                                        Add
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2 mt-3">
                                    {(formData.targetIndustries || []).map((ind, index) => (
                                        <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                            {ind}
                                            <button
                                                type="button"
                                                onClick={() => updateField('targetIndustries', (formData.targetIndustries || []).filter((_, i) => i !== index))}
                                                className="ml-2 hover:text-[#1976D2]"
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Company Types */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Types</label>
                                <select
                                    onChange={(e) => {
                                        if (e.target.value === 'Other (Custom)') {
                                            e.target.value = '';
                                        } else if (e.target.value && !(formData.companyTypes || []).includes(e.target.value)) {
                                            updateField('companyTypes', [...(formData.companyTypes || []), e.target.value]);
                                            e.target.value = '';
                                        }
                                    }}
                                    className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                                    style={selectDropdownArrowStyle}
                                >
                                    <option value="">{(formData.companyTypes || []).length} selected</option>
                                    {companyTypeOptions.filter(type => type !== 'Other (Custom)').map((type) => (
                                        <option key={type} value={type} disabled={(formData.companyTypes || []).includes(type)}>{type}</option>
                                    ))}
                                    <option value="Other (Custom)">Other (Custom)</option>
                                </select>

                                <div className="flex space-x-2 mt-3">
                                    <input
                                        type="text"
                                        value={customCompanyTypeInput}
                                        onChange={(e) => setCustomCompanyTypeInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && customCompanyTypeInput.trim()) {
                                                e.preventDefault();
                                                if (!(formData.companyTypes || []).includes(customCompanyTypeInput.trim())) {
                                                    updateField('companyTypes', [...(formData.companyTypes || []), customCompanyTypeInput.trim()]);
                                                }
                                                setCustomCompanyTypeInput('');
                                            }
                                        }}
                                        placeholder="Add custom company type..."
                                        className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (customCompanyTypeInput.trim() && !(formData.companyTypes || []).includes(customCompanyTypeInput.trim())) {
                                                updateField('companyTypes', [...(formData.companyTypes || []), customCompanyTypeInput.trim()]);
                                                setCustomCompanyTypeInput('');
                                            }
                                        }}
                                        disabled={!customCompanyTypeInput.trim()}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] disabled:bg-[#2A2A2A] disabled:text-[#808080] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                                    >
                                        Add
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2 mt-3">
                                    {(formData.companyTypes || []).map((type, index) => (
                                        <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                            {type}
                                            <button
                                                type="button"
                                                onClick={() => updateField('companyTypes', (formData.companyTypes || []).filter((_, i) => i !== index))}
                                                className="ml-2 hover:text-[#1976D2]"
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Companies & Keywords to Exclude */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Companies & Keywords to exclude</label>
                                <div className="flex space-x-2">
                                    <input
                                        type="text"
                                        value={excludeCompanyInput}
                                        onChange={(e) => setExcludeCompanyInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && excludeCompanyInput.trim()) {
                                                e.preventDefault();
                                                updateField('excludedCompanies', [...(formData.excludedCompanies || []), excludeCompanyInput.trim()]);
                                                setExcludeCompanyInput('');
                                            }
                                        }}
                                        placeholder="e.g., Google"
                                        className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (excludeCompanyInput.trim()) {
                                                updateField('excludedCompanies', [...(formData.excludedCompanies || []), excludeCompanyInput.trim()]);
                                                setExcludeCompanyInput('');
                                            }
                                        }}
                                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                                    >
                                        Add
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    {(formData.excludedCompanies || []).map((company, index) => (
                                        <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                            {company}
                                            <button
                                                type="button"
                                                onClick={() => updateField('excludedCompanies', (formData.excludedCompanies || []).filter((_, i) => i !== index))}
                                                className="ml-2 hover:text-[#1976D2]"
                                            >
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Advanced Filters Toggle */}
                        <div className="text-center mt-6">
                            <button
                                type="button"
                                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                className="inline-flex items-center gap-2 text-[#0D47A1] hover:text-[#1976D2] font-medium transition-colors duration-200"
                            >
                                Advanced filters
                                {showAdvancedFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                        </div>

                        {/* Advanced Filters Section */}
                        {showAdvancedFilters && (
                            <div className="space-y-6 pt-4" style={{ animation: 'fadeInUp 0.3s ease-out' }}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Company Sizes */}
                                    <div>
                                        <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Company Sizes</label>
                                        <select
                                            onChange={(e) => {
                                                if (e.target.value && !(formData.companySizes || []).includes(e.target.value)) {
                                                    updateField('companySizes', [...(formData.companySizes || []), e.target.value]);
                                                }
                                                e.target.value = '';
                                            }}
                                            className="w-full bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-all duration-300 appearance-none cursor-pointer"
                                            style={selectDropdownArrowStyle}
                                        >
                                            <option value="">{(formData.companySizes || []).length} selected</option>
                                            {companySizeOptions.map((size) => (
                                                <option key={size} value={size} disabled={(formData.companySizes || []).includes(size)}>{size}</option>
                                            ))}
                                        </select>
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            {(formData.companySizes || []).map((size, index) => (
                                                <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                                    {size}
                                                    <button
                                                        type="button"
                                                        onClick={() => updateField('companySizes', (formData.companySizes || []).filter((_, i) => i !== index))}
                                                        className="ml-2 hover:text-[#1976D2]"
                                                    >
                                                        &times;
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Checkboxes */}
                                    <div className="space-y-4">
                                        <label className="flex items-start space-x-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.excludeServiceProviders || false}
                                                onChange={(e) => updateField('excludeServiceProviders', e.target.checked)}
                                                className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-[#F5F5F5] font-medium">Exclude service providers, freelancers, and consultants</span>
                                                <p className="text-sm text-[#808080]">Filter out agencies, consultants, and B2B service companies from your results</p>
                                            </div>
                                        </label>

                                        <label className="flex items-start space-x-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.skipIcpFiltering || false}
                                                onChange={(e) => updateField('skipIcpFiltering', e.target.checked)}
                                                className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-[#F5F5F5] font-medium">Skip ICP Filtering & Scoring</span>
                                                <p className="text-sm text-[#808080]">If checked, ICP filtering and scoring will be skipped for this agent, and all found leads will be added.</p>
                                            </div>
                                        </label>

                                        <label className="flex items-start space-x-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.includeOpenToWork || false}
                                                onChange={(e) => updateField('includeOpenToWork', e.target.checked)}
                                                className="mt-1 w-5 h-5 rounded border-2 border-[#2A2A2A] bg-[#1A1A1A] checked:bg-[#0D47A1] checked:border-[#0D47A1] cursor-pointer"
                                            />
                                            <div>
                                                <span className="text-[#F5F5F5] font-medium">Include Open to Work Profiles</span>
                                                <p className="text-sm text-[#808080]">If not checked, profiles with "Open to Work" status will be excluded from the results.</p>
                                            </div>
                                        </label>
                                    </div>
                                </div>

                                {/* Preferred Keywords */}
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">Preferred keywords</label>
                                    <div className="flex space-x-2 max-w-md">
                                        <input
                                            type="text"
                                            value={keywordInput}
                                            onChange={(e) => setKeywordInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && keywordInput.trim()) {
                                                    e.preventDefault();
                                                    updateField('mandatoryKeywords', [...(formData.mandatoryKeywords || []), keywordInput.trim()]);
                                                    setKeywordInput('');
                                                }
                                            }}
                                            placeholder="e.g., AI, Machine Learning, etc."
                                            className="flex-1 bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl px-4 py-3 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-all duration-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (keywordInput.trim()) {
                                                    updateField('mandatoryKeywords', [...(formData.mandatoryKeywords || []), keywordInput.trim()]);
                                                    setKeywordInput('');
                                                }
                                            }}
                                            className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-5 py-3 rounded-xl font-semibold transition-all duration-300"
                                        >
                                            Add
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {(formData.mandatoryKeywords || []).map((keyword, index) => (
                                            <span key={index} className="inline-flex items-center bg-[#0D47A1]/20 text-[#0D47A1] px-3 py-1 rounded-full text-sm">
                                                {keyword}
                                                <button
                                                    type="button"
                                                    onClick={() => updateField('mandatoryKeywords', (formData.mandatoryKeywords || []).filter((_, i) => i !== index))}
                                                    className="ml-2 hover:text-[#1976D2]"
                                                >
                                                    &times;
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Tip */}
                        <div className="flex items-start space-x-2 text-sm text-[#808080] mt-6">
                            <span className="text-[#0D47A1]">💡</span>
                            <p>Changes to your ICP will affect how future leads are scored and filtered.</p>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#2A2A2A] flex-shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex items-center gap-2 px-4 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#0D47A1]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSaving ? (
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
                </form>
            </div>
        </div>
    );
};

export default BusinessDetailsModal;
