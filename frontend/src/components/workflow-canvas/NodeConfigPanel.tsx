// NodeConfigPanel.tsx - Configuration panel for selected nodes
import React, { useState, useEffect } from 'react';
import type { Node } from 'reactflow';
import { X, Clock, Calendar, Hash, MessageCircle, Users, Filter, TrendingUp } from 'lucide-react';

interface NodeConfigPanelProps {
    node: Node | null;
    onClose: () => void;
    onUpdate: (nodeId: string, data: any) => void;
}

const NodeConfigPanel: React.FC<NodeConfigPanelProps> = ({ node, onClose, onUpdate }) => {
    const [config, setConfig] = useState<any>({});

    useEffect(() => {
        if (node) {
            setConfig(node.data.config || {});
        }
    }, [node]);

    if (!node) return null;

    const handleInputChange = (key: string, value: any) => {
        const newConfig = { ...config, [key]: value };
        setConfig(newConfig);
        onUpdate(node.id, { ...node.data, config: newConfig });
    };

    const handleKeywordArrayChange = (value: string) => {
        // Convert comma-separated string to array
        const keywordArray = value.split(',').map(k => k.trim()).filter(k => k.length > 0);
        handleInputChange('keywords', keywordArray);
    };

    const handleMessageChange = (index: number, value: string) => {
        const messages = [...(config.messages || [])];
        messages[index] = value;
        handleInputChange('messages', messages);
    };

    const addMessage = () => {
        const messages = [...(config.messages || []), ''];
        handleInputChange('messages', messages);
    };

    const removeMessage = (index: number) => {
        const messages = [...(config.messages || [])];
        messages.splice(index, 1);
        handleInputChange('messages', messages);
    };

    const handleScheduleChange = (key: string, value: any) => {
        const schedule = { ...(config.schedule || {}), [key]: value };
        handleInputChange('schedule', schedule);
    };

    const renderScrapeConfig = () => {
        return (
            <div className="space-y-4">
                <div>
                    <label className="block text-sm text-gray-400 mb-2">Keywords</label>
                    <input
                        type="text"
                        value={(config.keywords || []).join(', ')}
                        onChange={(e) => handleKeywordArrayChange(e.target.value)}
                        placeholder="e.g., startup, saas, b2b"
                        className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#FF6B35] focus:outline-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">Separate keywords with commas</p>
                </div>
                <div>
                    <label className="block text-sm text-gray-400 mb-2">Daily Target</label>
                    <input
                        type="number"
                        value={config.dailyTarget || 200}
                        onChange={(e) => handleInputChange('dailyTarget', parseInt(e.target.value))}
                        className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#FF6B35] focus:outline-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">Number of leads to scrape per day</p>
                </div>

                <div className="border-t border-[#2A2A2A] pt-4">
                    <h5 className="text-sm text-gray-400 font-medium mb-3">Filters (Optional)</h5>

                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs text-gray-400 mb-1">Min Followers</label>
                                <input
                                    type="number"
                                    value={config.minFollowers || 0}
                                    onChange={(e) => handleInputChange('minFollowers', parseInt(e.target.value))}
                                    placeholder="0"
                                    className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#FF6B35] focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-gray-400 mb-1">Max Followers</label>
                                <input
                                    type="number"
                                    value={config.maxFollowers || ''}
                                    onChange={(e) => handleInputChange('maxFollowers', e.target.value ? parseInt(e.target.value) : null)}
                                    placeholder="None"
                                    className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#FF6B35] focus:outline-none"
                                />
                            </div>
                        </div>

                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                checked={config.verifiedOnly || false}
                                onChange={(e) => handleInputChange('verifiedOnly', e.target.checked)}
                                className="mr-2"
                            />
                            <span className="text-sm text-white">Verified accounts only</span>
                        </label>

                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                checked={config.hasBio || false}
                                onChange={(e) => handleInputChange('hasBio', e.target.checked)}
                                className="mr-2"
                            />
                            <span className="text-sm text-white">Must have bio</span>
                        </label>

                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                checked={config.excludeBusiness || false}
                                onChange={(e) => handleInputChange('excludeBusiness', e.target.checked)}
                                className="mr-2"
                            />
                            <span className="text-sm text-white">Exclude business accounts</span>
                        </label>
                    </div>
                </div>
            </div>
        );
    };

    const renderDMConfig = () => {
        const messages = config.messages || [];
        const schedule = config.schedule || { timezone: 'UTC', timeFrom: '09:00', timeTo: '17:00', activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] };

        return (
            <div className="space-y-4">
                <div>
                    <label className="block text-sm text-gray-400 mb-2">DM Messages</label>
                    {messages.map((message: string, index: number) => (
                        <div key={index} className="mb-3">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-xs text-gray-500">Message {index + 1}</span>
                                {messages.length > 1 && (
                                    <button
                                        onClick={() => removeMessage(index)}
                                        className="text-xs text-red-400 hover:text-red-300"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                            <textarea
                                value={message}
                                onChange={(e) => handleMessageChange(index, e.target.value)}
                                placeholder="Hi {name}, I noticed..."
                                rows={3}
                                className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white text-sm focus:border-[#1D9BF0] focus:outline-none resize-none"
                            />
                        </div>
                    ))}
                    <button
                        onClick={addMessage}
                        className="text-sm text-[#1D9BF0] hover:text-[#1D9BF0]/80 transition-colors"
                    >
                        + Add Message
                    </button>
                </div>

                <div>
                    <label className="block text-sm text-gray-400 mb-2">Daily Limit</label>
                    <input
                        type="number"
                        value={config.dailyLimit || 50}
                        onChange={(e) => handleInputChange('dailyLimit', parseInt(e.target.value))}
                        className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">Maximum DMs to send per day</p>
                </div>

                <div className="border-t border-[#2A2A2A] pt-4">
                    <h5 className="text-sm text-gray-400 font-medium mb-3">Schedule</h5>

                    <div className="grid grid-cols-2 gap-3 mb-3">
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">Start Time</label>
                            <input
                                type="time"
                                value={schedule.timeFrom}
                                onChange={(e) => handleScheduleChange('timeFrom', e.target.value)}
                                className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">End Time</label>
                            <input
                                type="time"
                                value={schedule.timeTo}
                                onChange={(e) => handleScheduleChange('timeTo', e.target.value)}
                                className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs text-gray-400 mb-1">Timezone</label>
                        <input
                            type="text"
                            value={schedule.timezone}
                            onChange={(e) => handleScheduleChange('timezone', e.target.value)}
                            placeholder="UTC"
                            className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                        />
                    </div>
                </div>

                <div className="border-t border-[#2A2A2A] pt-4">
                    <h5 className="text-sm text-gray-400 font-medium mb-3">Trigger Settings</h5>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs text-gray-400 mb-1">Start after leads collected</label>
                            <input
                                type="number"
                                value={config.startAfterLeads || 50}
                                onChange={(e) => handleInputChange('startAfterLeads', parseInt(e.target.value))}
                                className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                            />
                            <p className="text-xs text-gray-500 mt-1">Auto-start DMs when this many leads are collected</p>
                        </div>

                        <label className="flex items-center">
                            <input
                                type="checkbox"
                                checked={config.excludePrevious !== false}
                                onChange={(e) => handleInputChange('excludePrevious', e.target.checked)}
                                className="mr-2"
                            />
                            <span className="text-sm text-white">Exclude previously contacted leads</span>
                        </label>

                        {config.excludePrevious !== false && (
                            <div>
                                <label className="block text-xs text-gray-400 mb-1">Exclusion Scope</label>
                                <select
                                    value={config.excludeScope || 'account'}
                                    onChange={(e) => handleInputChange('excludeScope', e.target.value)}
                                    className="w-full px-2 py-1 bg-[#121212] border border-[#2A2A2A] rounded text-white text-sm focus:border-[#1D9BF0] focus:outline-none"
                                >
                                    <option value="account">This account only</option>
                                    <option value="user">All my accounts</option>
                                </select>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const renderConfig = () => {
        switch (node.type) {
            case 'start':
                return (
                    <div className="text-sm text-gray-400">
                        <p>This is the start node. It runs automatically on a daily schedule.</p>
                        <p className="mt-2">No configuration needed.</p>
                    </div>
                );
            case 'scrape':
                return renderScrapeConfig();
            case 'dm':
                return renderDMConfig();
            default:
                return null;
        }
    };

    return (
        <div className="w-80 bg-[#1A1A1A] border-l border-[#2A2A2A] h-full overflow-y-auto">
            <div className="p-4">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-white font-semibold">Node Configuration</h3>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-[#2A2A2A] rounded transition-colors"
                    >
                        <X className="w-5 h-5 text-gray-400" />
                    </button>
                </div>

                {node.type !== 'start' && (
                    <div className="mb-6">
                        <label className="block text-sm text-gray-400 mb-2">Label</label>
                        <input
                            type="text"
                            value={node.data.label}
                            onChange={(e) => onUpdate(node.id, { ...node.data, label: e.target.value })}
                            className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-white focus:border-white focus:outline-none"
                        />
                    </div>
                )}

                <div className={node.type === 'start' ? '' : 'border-t border-[#2A2A2A] pt-6'}>
                    <h4 className="text-sm text-gray-400 uppercase font-medium mb-4">
                        {node.type === 'start' ? 'Info' : 'Settings'}
                    </h4>
                    {renderConfig()}
                </div>
            </div>
        </div>
    );
};

export default NodeConfigPanel;
