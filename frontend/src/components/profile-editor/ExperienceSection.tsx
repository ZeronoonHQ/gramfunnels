import React, { useState } from 'react';
import { Briefcase, Plus, Edit2, Trash2, X } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

interface ExperienceEntry {
    id?: string;
    role: string;
    company: string;
    company_id?: string;
    employment_type?: string;
    location?: string;
    presence?: 'ON_SITE' | 'HYBRID' | 'REMOTE';
    seniority?: {
        start_date: { month: number; year: number };
        end_date?: { month: number; year: number };
    };
    description?: string;
    skills?: string[];
    notify_network?: boolean;
}

const ExperienceSection: React.FC<Props> = ({ formData, setFormData }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [currentEntry, setCurrentEntry] = useState<ExperienceEntry>({
        role: '',
        company: '',
        location: '',
        presence: 'ON_SITE',
        seniority: {
            start_date: { month: 1, year: new Date().getFullYear() }
        },
        description: '',
        skills: [],
        notify_network: false
    });

    const handleAdd = () => {
        const experiences = [...(formData.experience || [])];
        experiences.push(currentEntry);
        setFormData((prev: any) => ({ ...prev, experience: experiences }));
        setCurrentEntry({
            role: '',
            company: '',
            location: '',
            presence: 'ON_SITE',
            seniority: {
                start_date: { month: 1, year: new Date().getFullYear() }
            },
            description: '',
            skills: [],
            notify_network: false
        });
        setIsAdding(false);
    };

    const handleDelete = (index: number) => {
        const experiences = [...(formData.experience || [])];
        experiences.splice(index, 1);
        setFormData((prev: any) => ({ ...prev, experience: experiences }));
    };

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const years = Array.from({ length: 50 }, (_, i) => new Date().getFullYear() - i);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5]">
                    <Briefcase className="w-4 h-4" />
                    <span>Professional Experience</span>
                </div>
                <button
                    onClick={() => setIsAdding(true)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg text-sm transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Experience</span>
                </button>
            </div>

            {/* Add/Edit Form */}
            {isAdding && (
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-[#F5F5F5] font-medium">Add Experience</h3>
                        <button
                            onClick={() => setIsAdding(false)}
                            className="text-[#808080] hover:text-white"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <input
                            type="text"
                            placeholder="Role/Title *"
                            value={currentEntry.role}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, role: e.target.value })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                        <input
                            type="text"
                            placeholder="Company *"
                            value={currentEntry.company}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, company: e.target.value })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <input
                            type="text"
                            placeholder="Location"
                            value={currentEntry.location}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, location: e.target.value })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                        <select
                            value={currentEntry.presence}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, presence: e.target.value as any })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] focus:outline-none focus:border-[#0A66C2]"
                        >
                            <option value="ON_SITE">On-site</option>
                            <option value="HYBRID">Hybrid</option>
                            <option value="REMOTE">Remote</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">Start Month</label>
                            <select
                                value={currentEntry.seniority?.start_date.month}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    seniority: {
                                        ...currentEntry.seniority!,
                                        start_date: { ...currentEntry.seniority!.start_date, month: parseInt(e.target.value) }
                                    }
                                })}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2]"
                            >
                                {months.map((month, idx) => (
                                    <option key={idx} value={idx + 1}>{month}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">Start Year</label>
                            <select
                                value={currentEntry.seniority?.start_date.year}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    seniority: {
                                        ...currentEntry.seniority!,
                                        start_date: { ...currentEntry.seniority!.start_date, year: parseInt(e.target.value) }
                                    }
                                })}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2]"
                            >
                                {years.map(year => (
                                    <option key={year} value={year}>{year}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">End Month</label>
                            <select
                                value={currentEntry.seniority?.end_date?.month || ''}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    seniority: {
                                        ...currentEntry.seniority!,
                                        end_date: e.target.value ? { month: parseInt(e.target.value), year: currentEntry.seniority?.end_date?.year || new Date().getFullYear() } : undefined
                                    }
                                })}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2]"
                            >
                                <option value="">Current</option>
                                {months.map((month, idx) => (
                                    <option key={idx} value={idx + 1}>{month}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">End Year</label>
                            <select
                                value={currentEntry.seniority?.end_date?.year || ''}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    seniority: {
                                        ...currentEntry.seniority!,
                                        end_date: e.target.value ? { month: currentEntry.seniority?.end_date?.month || 1, year: parseInt(e.target.value) } : undefined
                                    }
                                })}
                                disabled={!currentEntry.seniority?.end_date?.month}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2] disabled:opacity-50"
                            >
                                <option value="">Year</option>
                                {years.map(year => (
                                    <option key={year} value={year}>{year}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <textarea
                        placeholder="Description"
                        value={currentEntry.description}
                        onChange={(e) => setCurrentEntry({ ...currentEntry, description: e.target.value })}
                        rows={3}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2] resize-none"
                    />

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="notify_network"
                            checked={currentEntry.notify_network}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, notify_network: e.target.checked })}
                            className="rounded border-[#2A2A2A] bg-[#121212] text-[#0A66C2] focus:ring-0"
                        />
                        <label htmlFor="notify_network" className="text-sm text-[#F5F5F5]">
                            Notify network of changes
                        </label>
                    </div>

                    <div className="flex gap-2 justify-end">
                        <button
                            onClick={() => setIsAdding(false)}
                            className="px-4 py-2 text-[#808080] hover:text-white transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleAdd}
                            disabled={!currentEntry.role || !currentEntry.company}
                            className="px-4 py-2 bg-[#0A66C2] hover:bg-[#0952A5] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                        >
                            Add Experience
                        </button>
                    </div>
                </div>
            )}

            {/* Experience List */}
            <div className="space-y-3">
                {(formData.experience || []).map((exp: ExperienceEntry, index: number) => (
                    <div key={index} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4">
                        <div className="flex items-start justify-between">
                            <div>
                                <h4 className="text-[#F5F5F5] font-medium">{exp.role}</h4>
                                <p className="text-[#808080] text-sm">{exp.company}</p>
                                {exp.location && <p className="text-[#808080] text-xs mt-1">{exp.location}</p>}
                                {exp.seniority && (
                                    <p className="text-[#808080] text-xs mt-1">
                                        {months[exp.seniority.start_date.month - 1]} {exp.seniority.start_date.year} - {
                                            exp.seniority.end_date
                                                ? `${months[exp.seniority.end_date.month - 1]} ${exp.seniority.end_date.year}`
                                                : 'Present'
                                        }
                                    </p>
                                )}
                            </div>
                            <button
                                onClick={() => handleDelete(index)}
                                className="text-[#D32F2F] hover:text-[#F44336] transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                        {exp.description && (
                            <p className="text-[#B0B0B0] text-sm mt-2">{exp.description}</p>
                        )}
                    </div>
                ))}
            </div>

            {(!formData.experience || formData.experience.length === 0) && !isAdding && (
                <div className="text-center py-8 text-[#808080] text-sm">
                    No experience added yet. Click "Add Experience" to get started.
                </div>
            )}
        </div>
    );
};

export default ExperienceSection;
