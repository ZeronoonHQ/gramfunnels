/**
 * Pool Stats Card Component
 * Displays AI qualification pool statistics with 4 key metrics
 */

import React from 'react';
import type { PoolStats } from '../../types/infiniteOutreach';

interface PoolStatsCardProps {
    stats: PoolStats;
    loading?: boolean;
}

export const PoolStatsCard: React.FC<PoolStatsCardProps> = ({ stats, loading }) => {
    if (loading) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Lead Pool Statistics</h3>
                    <div className="animate-pulse bg-[#2A2A2A] h-4 w-16 rounded"></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="animate-pulse">
                            <div className="bg-[#2A2A2A] h-16 rounded"></div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    const qualificationRate = stats.total_pool_size > 0
        ? Math.round((stats.qualified_leads / stats.total_pool_size) * 100)
        : 0;

    return (
        <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#F5F5F5]">Lead Pool Statistics</h3>
                {stats.unscored_leads > 0 && (
                    <div className="flex items-center gap-2 text-yellow-500 text-sm">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <span>{stats.unscored_leads} leads awaiting qualification</span>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-4">
                {/* Total Pool Size */}
                <div className="bg-[#1E1E1E] rounded-lg p-4 border border-[#2A2A2A]">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[#808080] text-sm font-medium">Total Pool</span>
                        <svg className="w-5 h-5 text-[#0D47A1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-[#F5F5F5]">
                        {stats.total_pool_size.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#808080] mt-1">
                        All leads in pool
                    </div>
                </div>

                {/* Qualified Leads */}
                <div className="bg-[#1E1E1E] rounded-lg p-4 border border-[#00C853]/20">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[#808080] text-sm font-medium">Qualified</span>
                        <svg className="w-5 h-5 text-[#00C853]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-[#00C853]">
                        {stats.qualified_leads.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#808080] mt-1">
                        {qualificationRate}% qualification rate
                    </div>
                </div>

                {/* Average Score */}
                <div className="bg-[#1E1E1E] rounded-lg p-4 border border-[#0D47A1]/20">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[#808080] text-sm font-medium">Avg Score</span>
                        <svg className="w-5 h-5 text-[#0D47A1]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-[#0D47A1]">
                        {stats.avg_score.toFixed(1)}/100
                    </div>
                    <div className="text-xs text-[#808080] mt-1">
                        Average lead quality
                    </div>
                </div>

                {/* Rejected Leads */}
                <div className="bg-[#1E1E1E] rounded-lg p-4 border border-red-500/20">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[#808080] text-sm font-medium">Rejected</span>
                        <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <div className="text-2xl font-bold text-red-400">
                        {stats.below_soft_floor.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#808080] mt-1">
                        Below soft floor (score &lt; 30)
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PoolStatsCard;
