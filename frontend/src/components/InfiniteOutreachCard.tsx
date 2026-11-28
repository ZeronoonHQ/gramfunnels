/**
 * Campaign Card Component for Infinite Outreach
 * Displays campaign status, quota, stats, and quick actions
 */

import React, { useState } from 'react';
import { Pause, Play, Trash2, Eye, MoreVertical, Zap, Hash } from 'lucide-react';
import type { InfiniteOutreachCampaign } from '../types/infiniteOutreach';

interface InfiniteOutreachCardProps {
    campaign: InfiniteOutreachCampaign;
    onPause: (id: string) => void;
    onResume: (id: string) => void;
    onDelete: (id: string) => void;
    onViewDetails: (id: string) => void;
}

const InfiniteOutreachCard: React.FC<InfiniteOutreachCardProps> = ({
    campaign,
    onPause,
    onResume,
    onDelete,
    onViewDetails
}) => {
    const [showMenu, setShowMenu] = useState(false);

    // Calculate quota percentage
    const quotaPercentage = campaign.daily_dm_target > 0
        ? ((campaign.daily_dm_target - campaign.daily_quota_remaining) / campaign.daily_dm_target) * 100
        : 0;

    // Calculate time to next cycle
    const calculateTimeRemaining = (nextCycleAt?: string): string => {
        if (!nextCycleAt) return 'N/A';

        const now = new Date();
        const next = new Date(nextCycleAt);
        const diff = next.getTime() - now.getTime();

        if (diff <= 0) return 'Starting soon...';

        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        return `in ${hours}h ${minutes}m`;
    };

    // Status badge colors
    const statusColors = {
        running: { bg: 'bg-[#00C853]/10', border: 'border-[#00C853]/20', text: 'text-[#00C853]', dot: 'bg-[#00C853]' },
        paused: { bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', text: 'text-yellow-500', dot: 'bg-yellow-500' },
        quota_reached: { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-500', dot: 'bg-blue-500' },
        stopped: { bg: 'bg-gray-500/10', border: 'border-gray-500/20', text: 'text-gray-500', dot: 'bg-gray-500' }
    };

    const colors = statusColors[campaign.status] || statusColors.stopped;

    // Format status text
    const statusText = campaign.status === 'quota_reached' ? 'Quota Reached' :
                      campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1);

    // Count keywords
    const totalKeywords = campaign.seed_keywords.length + campaign.ai_keywords_generated;

    return (
        <div
            onClick={() => onViewDetails(campaign.id)}
            className="bg-[#121212] rounded-[1.5rem] p-4 relative group border border-[#1E1E1E] hover:border-[#333] transition-all duration-300 hover:shadow-[0_0_30px_-10px_rgba(0,0,0,0.5)] cursor-pointer min-h-[280px] flex flex-col justify-between"
        >
            {/* Top Glow Accent for Active Campaigns */}
            {campaign.status === 'running' && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-0.5 bg-[#00C853] rounded-b-full opacity-50 shadow-[0_0_15px_#00C853]"></div>
            )}

            <div>
                {/* Header with Icon and Badge */}
                <div className="flex justify-between items-start mb-4">
                    {/* Icon */}
                    <div className={`w-10 h-10 rounded-xl ${colors.bg} border ${colors.border} flex items-center justify-center ${colors.text}`}>
                        <Zap size={20} strokeWidth={1.5} />
                    </div>

                    {/* Status Badge */}
                    <div className={`${colors.bg} border ${colors.border} px-2 py-0.5 rounded-full flex items-center gap-1.5`}>
                        <div className={`w-1 h-1 ${colors.dot} rounded-full ${campaign.status === 'running' ? 'animate-pulse' : ''}`}></div>
                        <span className={`${colors.text} text-[8px] font-bold tracking-widest uppercase`}>{statusText}</span>
                    </div>

                    {/* Menu Button - Small and subtle */}
                    <div className="relative ml-2">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu(!showMenu);
                            }}
                            className="p-1 hover:bg-[#1E1E1E] rounded transition-colors opacity-0 group-hover:opacity-100"
                        >
                            <MoreVertical size={14} className="text-[#666]" />
                        </button>

                        {showMenu && (
                            <div
                                className="absolute right-0 mt-1 w-44 bg-[#1E1E1E] border border-[#333] rounded-lg shadow-xl z-10"
                                onClick={(e) => e.stopPropagation()}
                            >
                                {campaign.status === 'running' ? (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onPause(campaign.id);
                                            setShowMenu(false);
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs text-yellow-500 hover:bg-[#2A2A2A] flex items-center gap-2 rounded-t-lg"
                                    >
                                        <Pause size={12} />
                                        Pause
                                    </button>
                                ) : campaign.status === 'paused' || campaign.status === 'quota_reached' ? (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onResume(campaign.id);
                                            setShowMenu(false);
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs text-[#00C853] hover:bg-[#2A2A2A] flex items-center gap-2 rounded-t-lg"
                                    >
                                        <Play size={12} />
                                        Resume
                                    </button>
                                ) : null}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (confirm('Are you sure you want to delete this campaign?')) {
                                            onDelete(campaign.id);
                                        }
                                        setShowMenu(false);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-[#2A2A2A] flex items-center gap-2 rounded-b-lg"
                                >
                                    <Trash2 size={12} />
                                    Delete
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Title and Description */}
                <h3 className="text-lg font-medium text-white mb-1.5 tracking-tight">
                    {campaign.name}
                </h3>
                <p className="text-[#808080] text-xs leading-relaxed mb-3">
                    {totalKeywords} keywords · {campaign.daily_dm_target} DMs/day
                </p>

                {/* Visual Element - Like "LIVE", "PREVIEW", etc. in WorkflowCanvas */}
                <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E] flex items-center justify-between">
                    <span className="text-[9px] uppercase text-[#444] font-bold tracking-widest">
                        {campaign.status === 'running' ? 'Live' :
                         campaign.status === 'paused' ? 'Paused' :
                         campaign.status === 'quota_reached' ? 'Quota Full' : 'Stopped'}
                    </span>

                    {/* Dynamic visual element based on status */}
                    {campaign.status === 'running' ? (
                        // Waveform for running campaigns
                        <div className="flex items-center gap-[1.5px] h-4">
                            {[40, 70, 30, 100, 60, 80].map((height, i) => (
                                <div
                                    key={i}
                                    className="w-[2px] rounded-full transition-all duration-500 bg-[#00C853]"
                                    style={{ height: `${height}%` }}
                                />
                            ))}
                        </div>
                    ) : campaign.status === 'paused' ? (
                        // Pause icon
                        <Pause className="text-yellow-500" size={14} />
                    ) : campaign.status === 'quota_reached' ? (
                        // Progress bar or check
                        <div className="flex items-center gap-1">
                            <div className="w-12 h-1 bg-[#1E1E1E] rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full" style={{ width: '100%' }}></div>
                            </div>
                        </div>
                    ) : (
                        // Stopped icon
                        <div className="w-3 h-3 rounded-full bg-gray-500/30 border border-gray-500/50"></div>
                    )}
                </div>

                {/* Stats Summary - Compact */}
                <div className="mb-3 p-2.5 rounded-xl bg-[#0A0A0A] border border-[#1E1E1E]">
                    <div className="flex items-center justify-between text-[9px] text-[#666] uppercase tracking-widest mb-1">
                        <span>Quota</span>
                        <span className="text-white font-bold text-xs">
                            {campaign.daily_dm_target - campaign.daily_quota_remaining}/{campaign.daily_dm_target}
                        </span>
                    </div>
                    {campaign.status === 'running' && (
                        <div className="text-[9px] text-[#666] flex items-center justify-between">
                            <span>Next</span>
                            <span className="text-[#00C853] font-medium">
                                {calculateTimeRemaining(campaign.next_cycle_at)}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Button */}
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onViewDetails(campaign.id);
                }}
                className={`w-full py-2 rounded-full font-bold text-[10px] tracking-wide transition active:scale-95 flex items-center justify-center gap-1.5 ${
                    campaign.status === 'running'
                        ? 'bg-white text-black hover:scale-[1.02] shadow-[0_0_15px_rgba(255,255,255,0.1)]'
                        : 'bg-transparent border border-[#333] text-white hover:border-white group-hover:bg-[#1E1E1E]'
                }`}
            >
                <Eye size={11} />
                VIEW DETAILS
            </button>
        </div>
    );
};

export default InfiniteOutreachCard;
