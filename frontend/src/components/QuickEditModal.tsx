import React, { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';

interface QuickEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    fieldName: string;
    initialValue: string;
    onSave: (fieldName: string, value: string) => Promise<void>;
    placeholder?: string;
    type?: 'text' | 'textarea';
}

const QuickEditModal: React.FC<QuickEditModalProps> = ({
    isOpen,
    onClose,
    title,
    fieldName,
    initialValue,
    onSave,
    placeholder,
    type = 'textarea'
}) => {
    const [value, setValue] = useState(initialValue || '');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        setValue(initialValue || '');
    }, [initialValue, isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await onSave(fieldName, value);
            onClose();
        } catch (error) {
            console.error('Error saving:', error);
        } finally {
            setIsSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black bg-opacity-50"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-[#121212] border border-[#2A2A2A] rounded-2xl w-full max-w-lg">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#2A2A2A]">
                    <h2 className="text-lg font-bold text-[#F5F5F5]">{title}</h2>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5 text-[#808080]" />
                    </button>
                </div>

                {/* Content */}
                <form onSubmit={handleSubmit}>
                    <div className="px-6 py-6">
                        {type === 'textarea' ? (
                            <textarea
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                                placeholder={placeholder}
                                className="w-full px-4 py-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] resize-none"
                                rows={4}
                                autoFocus
                            />
                        ) : (
                            <input
                                type="text"
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                                placeholder={placeholder}
                                className="w-full px-4 py-3 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                autoFocus
                            />
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#2A2A2A]">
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
                                    <span>Save</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default QuickEditModal;
