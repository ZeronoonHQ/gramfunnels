/**
 * Top Leads Queue Component
 * Shows preview of next leads to be sent, ordered by priority (score)
 */

import React from 'react';
import type { QueuePreview } from '../../types/infiniteOutreach';

interface TopLeadsQueueProps {
    queue: QueuePreview;
    loading?: boolean;
    onRefresh?: () => void;
}

export const TopLeadsQueue: React.FC<TopLeadsQueueProps> = ({ queue, loading, onRefresh }) => {
    const getScoreColor = (score: number): string => {
        if (score >= 90) return 'text-teal-400 bg-teal-900/30 border-teal-500';
        if (score >= 80) return 'text-emerald-400 bg-emerald-900/30 border-emerald-500';
        if (score >= 70) return 'text-green-400 bg-green-900/30 border-green-500';
        if (score >= 60) return 'text-lime-400 bg-lime-900/30 border-lime-500';
        if (score >= 50) return 'text-yellow-400 bg-yellow-900/30 border-yellow-500';
        if (score >= 40) return 'text-amber-400 bg-amber-900/30 border-amber-500';
        if (score >= 30) return 'text-orange-400 bg-orange-900/30 border-orange-500';
        return 'text-red-400 bg-red-900/30 border-red-500';
    };

    if (loading) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Priority Queue Preview</h3>
                <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="animate-pulse bg-[#2A2A2A] h-16 rounded"></div>
                    ))}
                </div>
            </div>
        );
    }

    if (queue.count === 0) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Priority Queue Preview</h3>
                    {onRefresh && (
                        <button
                            onClick={onRefresh}
                            className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                        </button>
                    )}
                </div>
                <div className="text-center py-12">
                    <svg className="w-16 h-16 mx-auto text-[#3A3A3A] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    <p className="text-[#808080] text-sm">No leads in queue</p>
                    <p className="text-[#666] text-xs mt-1">Leads are being qualified or scraped</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Priority Queue Preview</h3>
                    <p className="text-sm text-[#808080] mt-1">
                        Next {queue.count} leads to be sent (ordered by score)
                    </p>
                </div>
                {onRefresh && (
                    <button
                        onClick={onRefresh}
                        className="text-[#808080] hover:text-[#F5F5F5] transition-colors p-2 rounded-lg hover:bg-[#2A2A2A]"
                        title="Refresh queue"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                    </button>
                )}
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
                {queue.queue.map((lead, index) => (
                    <div
                        key={lead.id}
                        className="flex items-center gap-3 p-3 bg-[#1E1E1E] rounded-lg border border-[#2A2A2A] hover:border-[#3A3A3A] transition-colors"
                    >
                        {/* Position */}
                        <div className="flex-shrink-0 w-8 text-center">
                            <span className="text-lg font-bold text-[#808080]">#{index + 1}</span>
                        </div>

                        {/* Profile Picture */}
                        <div className="flex-shrink-0">
                            {lead.profile_data?.profile_pic_url ? (
                                <img
                                    src={lead.profile_data.profile_pic_url}
                                    alt={lead.username}
                                    className="w-10 h-10 rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                                    <span className="text-white font-semibold text-sm">
                                        {lead.username.charAt(0).toUpperCase()}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Lead Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="font-medium text-[#F5F5F5] truncate">
                                    @{lead.username}
                                </span>
                                {lead.profile_data?.is_verified && (
                                    <svg className="w-4 h-4 text-blue-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                    </svg>
                                )}
                            </div>
                            {lead.profile_data?.full_name && (
                                <div className="text-sm text-[#808080] truncate">
                                    {lead.profile_data.full_name}
                                </div>
                            )}
                        </div>

                        {/* Score Badge */}
                        <div className="flex-shrink-0">
                            {lead.ai_qualification_score !== undefined && (
                                <div className={`px-3 py-1 rounded-full border text-sm font-semibold ${getScoreColor(lead.ai_qualification_score)}`}>
                                    {lead.ai_qualification_score}/100
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TopLeadsQueue;
