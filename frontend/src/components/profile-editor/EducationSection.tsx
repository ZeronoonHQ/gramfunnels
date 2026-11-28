import React, { useState } from 'react';
import { GraduationCap, Plus, Trash2, X } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

interface EducationEntry {
    id?: string;
    school: string;
    degree?: string;
    field_of_study?: string;
    grade?: string;
    activities?: string;
    description?: string;
    start_date?: { month: number; year: number };
    end_date?: { month: number; year: number };
    skills?: string[];
    notify_network?: boolean;
}

const EducationSection: React.FC<Props> = ({ formData, setFormData }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [currentEntry, setCurrentEntry] = useState<EducationEntry>({
        school: '',
        degree: '',
        field_of_study: '',
        grade: '',
        activities: '',
        description: '',
        start_date: { month: 9, year: new Date().getFullYear() - 4 },
        end_date: { month: 5, year: new Date().getFullYear() },
        notify_network: false
    });

    const handleAdd = () => {
        const education = [...(formData.education || [])];
        education.push(currentEntry);
        setFormData((prev: any) => ({ ...prev, education }));
        setCurrentEntry({
            school: '',
            degree: '',
            field_of_study: '',
            grade: '',
            activities: '',
            description: '',
            start_date: { month: 9, year: new Date().getFullYear() - 4 },
            end_date: { month: 5, year: new Date().getFullYear() },
            notify_network: false
        });
        setIsAdding(false);
    };

    const handleDelete = (index: number) => {
        const education = [...(formData.education || [])];
        education.splice(index, 1);
        setFormData((prev: any) => ({ ...prev, education }));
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
                    <GraduationCap className="w-4 h-4" />
                    <span>Education</span>
                </div>
                <button
                    onClick={() => setIsAdding(true)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg text-sm transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Education</span>
                </button>
            </div>

            {/* Add Form */}
            {isAdding && (
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-[#F5F5F5] font-medium">Add Education</h3>
                        <button
                            onClick={() => setIsAdding(false)}
                            className="text-[#808080] hover:text-white"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <input
                        type="text"
                        placeholder="School/University *"
                        value={currentEntry.school}
                        onChange={(e) => setCurrentEntry({ ...currentEntry, school: e.target.value })}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />

                    <div className="grid grid-cols-2 gap-4">
                        <input
                            type="text"
                            placeholder="Degree"
                            value={currentEntry.degree}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, degree: e.target.value })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                        <input
                            type="text"
                            placeholder="Field of Study"
                            value={currentEntry.field_of_study}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, field_of_study: e.target.value })}
                            className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                        />
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">Start Month</label>
                            <select
                                value={currentEntry.start_date?.month}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    start_date: { ...currentEntry.start_date!, month: parseInt(e.target.value) }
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
                                value={currentEntry.start_date?.year}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    start_date: { ...currentEntry.start_date!, year: parseInt(e.target.value) }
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
                                value={currentEntry.end_date?.month}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    end_date: { ...currentEntry.end_date!, month: parseInt(e.target.value) }
                                })}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2]"
                            >
                                {months.map((month, idx) => (
                                    <option key={idx} value={idx + 1}>{month}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">End Year</label>
                            <select
                                value={currentEntry.end_date?.year}
                                onChange={(e) => setCurrentEntry({
                                    ...currentEntry,
                                    end_date: { ...currentEntry.end_date!, year: parseInt(e.target.value) }
                                })}
                                className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-3 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0A66C2]"
                            >
                                {years.map(year => (
                                    <option key={year} value={year}>{year}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <input
                        type="text"
                        placeholder="Grade/GPA"
                        value={currentEntry.grade}
                        onChange={(e) => setCurrentEntry({ ...currentEntry, grade: e.target.value })}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />

                    <textarea
                        placeholder="Activities and Societies"
                        value={currentEntry.activities}
                        onChange={(e) => setCurrentEntry({ ...currentEntry, activities: e.target.value })}
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2] resize-none"
                    />

                    <textarea
                        placeholder="Description"
                        value={currentEntry.description}
                        onChange={(e) => setCurrentEntry({ ...currentEntry, description: e.target.value })}
                        rows={2}
                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2] resize-none"
                    />

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="notify_edu"
                            checked={currentEntry.notify_network}
                            onChange={(e) => setCurrentEntry({ ...currentEntry, notify_network: e.target.checked })}
                            className="rounded border-[#2A2A2A] bg-[#121212] text-[#0A66C2] focus:ring-0"
                        />
                        <label htmlFor="notify_edu" className="text-sm text-[#F5F5F5]">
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
                            disabled={!currentEntry.school}
                            className="px-4 py-2 bg-[#0A66C2] hover:bg-[#0952A5] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                        >
                            Add Education
                        </button>
                    </div>
                </div>
            )}

            {/* Education List */}
            <div className="space-y-3">
                {(formData.education || []).map((edu: EducationEntry, index: number) => (
                    <div key={index} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4">
                        <div className="flex items-start justify-between">
                            <div>
                                <h4 className="text-[#F5F5F5] font-medium">{edu.school}</h4>
                                {edu.degree && <p className="text-[#808080] text-sm">{edu.degree}</p>}
                                {edu.field_of_study && <p className="text-[#808080] text-sm">{edu.field_of_study}</p>}
                                {edu.start_date && (
                                    <p className="text-[#808080] text-xs mt-1">
                                        {months[edu.start_date.month - 1]} {edu.start_date.year} - {
                                            edu.end_date
                                                ? `${months[edu.end_date.month - 1]} ${edu.end_date.year}`
                                                : 'Present'
                                        }
                                    </p>
                                )}
                                {edu.grade && <p className="text-[#808080] text-xs mt-1">Grade: {edu.grade}</p>}
                            </div>
                            <button
                                onClick={() => handleDelete(index)}
                                className="text-[#D32F2F] hover:text-[#F44336] transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                        {edu.description && (
                            <p className="text-[#B0B0B0] text-sm mt-2">{edu.description}</p>
                        )}
                    </div>
                ))}
            </div>

            {(!formData.education || formData.education.length === 0) && !isAdding && (
                <div className="text-center py-8 text-[#808080] text-sm">
                    No education added yet. Click "Add Education" to get started.
                </div>
            )}
        </div>
    );
};

export default EducationSection;
