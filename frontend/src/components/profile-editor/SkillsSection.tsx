import React, { useState } from 'react';
import { Award, Plus, X } from 'lucide-react';

interface Props {
    formData: any;
    setFormData: (data: any) => void;
}

const SkillsSection: React.FC<Props> = ({ formData, setFormData }) => {
    const [newSkill, setNewSkill] = useState('');

    const handleAddSkill = () => {
        if (!newSkill.trim()) return;

        const currentSkills = formData.skills || [];
        if (currentSkills.length >= 50) {
            alert('Maximum 50 skills allowed');
            return;
        }

        if (currentSkills.includes(newSkill.trim())) {
            alert('Skill already added');
            return;
        }

        setFormData((prev: any) => ({
            ...prev,
            skills: [...currentSkills, newSkill.trim()]
        }));
        setNewSkill('');
    };

    const handleRemoveSkill = (skillToRemove: string) => {
        setFormData((prev: any) => ({
            ...prev,
            skills: (prev.skills || []).filter((skill: string) => skill !== skillToRemove)
        }));
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddSkill();
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#F5F5F5] mb-2">
                    <Award className="w-4 h-4" />
                    <span>Skills</span>
                </label>
                <p className="text-xs text-[#808080] mb-4">
                    Add up to 50 skills. These will appear on your LinkedIn profile.
                </p>

                {/* Add skill input */}
                <div className="flex gap-2 mb-4">
                    <input
                        type="text"
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="e.g., React, Node.js, TypeScript"
                        className="flex-1 bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0A66C2]"
                    />
                    <button
                        onClick={handleAddSkill}
                        className="flex items-center gap-2 px-4 py-2 bg-[#0A66C2] hover:bg-[#0952A5] text-white rounded-lg transition-colors"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add</span>
                    </button>
                </div>

                {/* Skills list */}
                <div className="flex flex-wrap gap-2">
                    {(formData.skills || []).map((skill: string, index: number) => (
                        <div
                            key={index}
                            className="flex items-center gap-2 bg-[#1E1E1E] border border-[#2A2A2A] rounded-full px-3 py-1.5"
                        >
                            <span className="text-sm text-[#F5F5F5]">{skill}</span>
                            <button
                                onClick={() => handleRemoveSkill(skill)}
                                className="text-[#808080] hover:text-[#D32F2F] transition-colors"
                            >
                                <X className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>

                {formData.skills && formData.skills.length > 0 && (
                    <p className="text-xs text-[#808080] mt-2">
                        {formData.skills.length}/50 skills added
                    </p>
                )}

                {(!formData.skills || formData.skills.length === 0) && (
                    <div className="text-center py-8 text-[#808080] text-sm">
                        No skills added yet. Add skills to showcase your expertise.
                    </div>
                )}
            </div>
        </div>
    );
};

export default SkillsSection;
