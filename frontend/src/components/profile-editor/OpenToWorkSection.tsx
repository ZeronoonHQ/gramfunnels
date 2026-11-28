import React, { useState } from 'react';
import { Search, Plus, X } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

const OpenToWorkSection: React.FC<Props> = ({ formData, setFormData }) => {
    const [jobTitle, setJobTitle] = useState({ name: '', id: '' });
    const [onSiteLocation, setOnSiteLocation] = useState('');
    const [remoteLocation, setRemoteLocation] = useState('');

    const openToWork = formData.open_to_work || {
        job_title: [],
        presence: [],
        location: { on_site: [], remote: [] },
        start_date: 'IMMEDIATELY',
        employment_type: [],
        visibility: 'ALL'
    };

    const updateOpenToWork = (updates: any) => {
        setFormData((prev: any) => ({
            ...prev,
            open_to_work: { ...openToWork, ...updates }
        }));
    };

    const addJobTitle = () => {
        if (jobTitle.name && jobTitle.id) {
            updateOpenToWork({
                job_title: [...openToWork.job_title, jobTitle]
            });
            setJobTitle({ name: '', id: '' });
        }
    };

    const removeJobTitle = (index: number) => {
        const titles = [...openToWork.job_title];
        titles.splice(index, 1);
        updateOpenToWork({ job_title: titles });
    };

    const togglePresence = (presence: string) => {
        const current = openToWork.presence || [];
        if (current.includes(presence)) {
            updateOpenToWork({ presence: current.filter((p: string) => p !== presence) });
        } else {
            updateOpenToWork({ presence: [...current, presence] });
        }
    };

    const toggleEmploymentType = (type: string) => {
        const current = openToWork.employment_type || [];
        if (current.includes(type)) {
            updateOpenToWork({ employment_type: current.filter((t: string) => t !== type) });
        } else {
            updateOpenToWork({ employment_type: [...current, type] });
        }
    };

    const addLocation = (type: 'on_site' | 'remote', value: string) => {
        if (!value) return;
        const locations = { ...openToWork.location };
        if (!locations[type]) locations[type] = [];
        locations[type] = [...locations[type], value];
        updateOpenToWork({ location: locations });
        if (type === 'on_site') setOnSiteLocation('');
        else setRemoteLocation('');
    };

    const removeLocation = (type: 'on_site' | 'remote', index: number) => {
        const locations = { ...openToWork.location };
        locations[type] = [...locations[type]];
        locations[type].splice(index, 1);
        updateOpenToWork({ location: locations });
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-4">
                <Search className="w-4 h-4" />
                <span>Open to Work Settings</span>
            </div>

            {/* Job Titles */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Job Titles *
                </label>
                <p className="text-xs text-[#808080] mb-3">
                    Add job titles you're interested in. Use LinkedIn's job title IDs.
                </p>
                <div className="flex gap-2 mb-2">
                    <input
                        type="text"
                        placeholder="Job Title Name"
                        value={jobTitle.name}
                        onChange={(e) => setJobTitle({ ...jobTitle, name: e.target.value })}
                        className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                    <input
                        type="text"
                        placeholder="LinkedIn Job ID"
                        value={jobTitle.id}
                        onChange={(e) => setJobTitle({ ...jobTitle, id: e.target.value })}
                        className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                    <button
                        onClick={addJobTitle}
                        className="px-4 py-2 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                    </button>
                </div>
                <div className="flex flex-wrap gap-2">
                    {openToWork.job_title.map((title: any, idx: number) => (
                        <div key={idx} className="flex items-center gap-2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-full px-3 py-1.5">
                            <span className="text-sm text-[#F5F5F5]">{title.name}</span>
                            <button
                                onClick={() => removeJobTitle(idx)}
                                className="text-[#808080] hover:text-[#D32F2F]"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* Work Presence */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Work Presence *
                </label>
                <div className="flex flex-wrap gap-2">
                    {['ON_SITE', 'HYBRID', 'REMOTE'].map((presence) => (
                        <button
                            key={presence}
                            onClick={() => togglePresence(presence)}
                            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                                openToWork.presence?.includes(presence)
                                    ? 'bg-[#0A66C2] text-white'
                                    : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                            }`}
                        >
                            {presence.replace('_', ' ')}
                        </button>
                    ))}
                </div>
            </div>

            {/* Locations */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                        On-site Locations
                    </label>
                    <div className="flex gap-2 mb-2">
                        <input
                            type="text"
                            placeholder="LinkedIn Location ID"
                            value={onSiteLocation}
                            onChange={(e) => setOnSiteLocation(e.target.value)}
                            className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                        <button
                            onClick={() => addLocation('on_site', onSiteLocation)}
                            className="px-3 py-2 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="space-y-1">
                        {openToWork.location?.on_site?.map((loc: string, idx: number) => (
                            <div key={idx} className="flex items-center justify-between bg-[#1E1E1E] border border-[#2A2A2A] rounded px-3 py-2">
                                <span className="text-sm text-[#F5F5F5]">{loc}</span>
                                <button
                                    onClick={() => removeLocation('on_site', idx)}
                                    className="text-[#D32F2F] hover:text-[#F44336]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                        Remote Locations
                    </label>
                    <div className="flex gap-2 mb-2">
                        <input
                            type="text"
                            placeholder="LinkedIn Location ID"
                            value={remoteLocation}
                            onChange={(e) => setRemoteLocation(e.target.value)}
                            className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                        <button
                            onClick={() => addLocation('remote', remoteLocation)}
                            className="px-3 py-2 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="space-y-1">
                        {openToWork.location?.remote?.map((loc: string, idx: number) => (
                            <div key={idx} className="flex items-center justify-between bg-[#1E1E1E] border border-[#2A2A2A] rounded px-3 py-2">
                                <span className="text-sm text-[#F5F5F5]">{loc}</span>
                                <button
                                    onClick={() => removeLocation('remote', idx)}
                                    className="text-[#D32F2F] hover:text-[#F44336]"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Start Date */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Start Date
                </label>
                <div className="flex gap-2">
                    {['IMMEDIATELY', 'FLEXIBLE'].map((start) => (
                        <button
                            key={start}
                            onClick={() => updateOpenToWork({ start_date: start })}
                            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                                openToWork.start_date === start
                                    ? 'bg-[#0A66C2] text-white'
                                    : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                            }`}
                        >
                            {start}
                        </button>
                    ))}
                </div>
            </div>

            {/* Employment Type */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Employment Type
                </label>
                <div className="flex flex-wrap gap-2">
                    {['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'TEMPORARY'].map((type) => (
                        <button
                            key={type}
                            onClick={() => toggleEmploymentType(type)}
                            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                                openToWork.employment_type?.includes(type)
                                    ? 'bg-[#0A66C2] text-white'
                                    : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                            }`}
                        >
                            {type.replace('_', ' ')}
                        </button>
                    ))}
                </div>
            </div>

            {/* Visibility */}
            <div>
                <label className="text-sm font-medium text-[#F5F5F5] mb-2 block">
                    Visibility
                </label>
                <div className="flex gap-2">
                    {['ALL', 'RECRUITERS_ONLY'].map((vis) => (
                        <button
                            key={vis}
                            onClick={() => updateOpenToWork({ visibility: vis })}
                            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                                openToWork.visibility === vis
                                    ? 'bg-[#0A66C2] text-white'
                                    : 'bg-[#1E1E1E] text-[#808080] border border-[#2A2A2A] hover:text-white'
                            }`}
                        >
                            {vis.replace('_', ' ')}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default OpenToWorkSection;
