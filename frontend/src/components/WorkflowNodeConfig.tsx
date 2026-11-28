// WorkflowNodeConfig.tsx - Configuration panel for workflow nodes
import React, { useState } from 'react';
import {
    X,
    Users,
    Hash,
    Target,
    Calendar,
    Sparkles,
    Plus,
    Trash2,
    Save
} from 'lucide-react';

interface ConfigProps {
    nodeId: string;
    nodeType: 'trigger' | 'action' | 'condition';
    onClose: () => void;
    onSave: (config: any) => void;
    initialConfig?: any;
}

const WorkflowNodeConfig: React.FC<ConfigProps> = ({
    nodeId,
    nodeType,
    onClose,
    onSave,
    initialConfig
}) => {
    const [config, setConfig] = useState(initialConfig || {
        keywords: [''],
        target_leads_min: 50,
        target_leads_max: 100,
        target_period: 'daily',
        ai_enabled: true
    });

    const handleSave = () => {
        onSave(config);
        onClose();
    };

    const addKeyword = () => {
        if (config.keywords.length < 5) {
            setConfig({ ...config, keywords: [...config.keywords, ''] });
        }
    };

    const removeKeyword = (index: number) => {
        if (config.keywords.length > 1) {
            const newKeywords = config.keywords.filter((_: any, i: number) => i !== index);
            setConfig({ ...config, keywords: newKeywords });
        }
    };

    const updateKeyword = (index: number, value: string) => {
        const newKeywords = [...config.keywords];
        newKeywords[index] = value;
        setConfig({ ...config, keywords: newKeywords });
    };

    return (
        <div className="fixed right-0 top-0 h-full w-96 bg-[#1A1A1A] border-l border-[#333333] shadow-xl z-50 overflow-y-auto">
            {/* Header */}
            <div className="sticky top-0 bg-[#1A1A1A] border-b border-[#333333] p-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Configure Step</h3>
                <button
                    onClick={onClose}
                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                >
                    <X className="w-5 h-5 text-[#808080]" />
                </button>
            </div>

            {/* Content */}
            <div className="p-4 space-y-6">
                {/* Keywords Section */}
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-[#CCCCCC] flex items-center space-x-2">
                            <Hash className="w-4 h-4" />
                            <span>Keywords</span>
                        </label>
                        <div className="flex items-center space-x-1 px-2 py-1 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-lg">
                            <Sparkles className="w-3 h-3 text-[#1D9BF0]" />
                            <span className="text-xs text-[#1D9BF0]">AI</span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        {config.keywords.map((keyword: string, index: number) => (
                            <div key={index} className="flex items-center space-x-2">
                                <input
                                    type="text"
                                    value={keyword}
                                    onChange={(e) => updateKeyword(index, e.target.value)}
                                    placeholder={`Keyword ${index + 1}`}
                                    className="flex-1 px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white text-sm placeholder-[#808080] focus:border-[#1D9BF0] focus:outline-none"
                                />
                                {config.keywords.length > 1 && (
                                    <button
                                        onClick={() => removeKeyword(index)}
                                        className="p-2 text-[#D32F2F] hover:bg-[#D32F2F]/10 rounded-lg transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        ))}

                        {config.keywords.length < 5 && (
                            <button
                                onClick={addKeyword}
                                className="w-full flex items-center justify-center space-x-2 px-3 py-2 border border-[#1D9BF0]/20 text-[#1D9BF0] hover:bg-[#1D9BF0]/10 rounded-lg transition-colors text-sm"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Add Keyword</span>
                            </button>
                        )}
                    </div>

                    <p className="text-xs text-[#808080] mt-2">
                        AI will generate more related keywords automatically
                    </p>
                </div>

                {/* Target Period */}
                <div>
                    <label className="text-sm font-medium text-[#CCCCCC] flex items-center space-x-2 mb-3">
                        <Calendar className="w-4 h-4" />
                        <span>Target Period</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => setConfig({ ...config, target_period: 'daily' })}
                            className={`
                                p-3 rounded-lg border-2 transition-all text-sm
                                ${config.target_period === 'daily'
                                    ? 'border-[#1D9BF0] bg-[#1D9BF0]/10 text-white'
                                    : 'border-[#333333] bg-[#2A2A2A] text-[#808080] hover:border-[#1D9BF0]/50'
                                }
                            `}
                        >
                            <p className="font-medium">Daily</p>
                        </button>

                        <button
                            onClick={() => setConfig({ ...config, target_period: 'weekly' })}
                            className={`
                                p-3 rounded-lg border-2 transition-all text-sm
                                ${config.target_period === 'weekly'
                                    ? 'border-[#1D9BF0] bg-[#1D9BF0]/10 text-white'
                                    : 'border-[#333333] bg-[#2A2A2A] text-[#808080] hover:border-[#1D9BF0]/50'
                                }
                            `}
                        >
                            <p className="font-medium">Weekly</p>
                        </button>
                    </div>
                </div>

                {/* Lead Targets */}
                <div>
                    <label className="text-sm font-medium text-[#CCCCCC] flex items-center space-x-2 mb-3">
                        <Target className="w-4 h-4" />
                        <span>Lead Targets</span>
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">Min</label>
                            <input
                                type="number"
                                min="1"
                                value={config.target_leads_min}
                                onChange={(e) => setConfig({ ...config, target_leads_min: parseInt(e.target.value) || 1 })}
                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="text-xs text-[#808080] mb-1 block">Max</label>
                            <input
                                type="number"
                                min={config.target_leads_min}
                                value={config.target_leads_max}
                                onChange={(e) => setConfig({ ...config, target_leads_max: parseInt(e.target.value) || config.target_leads_min })}
                                className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="mt-2 p-3 bg-[#2A2A2A] rounded-lg">
                        <p className="text-xs text-[#CCCCCC]">
                            Target: <span className="text-white font-medium">{config.target_leads_min}-{config.target_leads_max}</span> leads per {config.target_period === 'daily' ? 'day' : 'week'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-[#1A1A1A] border-t border-[#333333] p-4">
                <button
                    onClick={handleSave}
                    className="w-full flex items-center justify-center space-x-2 px-4 py-3 bg-[#1D9BF0] hover:bg-[#1A8CD8] text-white rounded-lg transition-colors font-medium"
                >
                    <Save className="w-4 h-4" />
                    <span>Save Configuration</span>
                </button>
            </div>
        </div>
    );
};

export default WorkflowNodeConfig;
