/**
 * Score Distribution Chart Component
 * Displays bar chart showing distribution of AI scores across ranges
 */

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { PoolStats } from '../../types/infiniteOutreach';

interface ScoreDistributionChartProps {
    stats: PoolStats;
    loading?: boolean;
}

export const ScoreDistributionChart: React.FC<ScoreDistributionChartProps> = ({ stats, loading }) => {
    if (loading) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Score Distribution</h3>
                <div className="animate-pulse bg-[#2A2A2A] h-64 rounded"></div>
            </div>
        );
    }

    // Check if stats has valid score_distribution data
    if (!stats || !stats.score_distribution) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Score Distribution</h3>
                <div className="text-[#808080] text-center py-8">No score distribution data available</div>
            </div>
        );
    }

    // Transform score distribution into chart data with safe fallbacks
    const chartData = [
        { range: '0-29', count: stats.score_distribution['0-29'] || 0, color: '#ef4444' },      // Red (rejected)
        { range: '30-39', count: stats.score_distribution['30-39'] || 0, color: '#f97316' },    // Orange (low)
        { range: '40-49', count: stats.score_distribution['40-49'] || 0, color: '#f59e0b' },    // Amber (fair)
        { range: '50-59', count: stats.score_distribution['50-59'] || 0, color: '#eab308' },    // Yellow (moderate)
        { range: '60-69', count: stats.score_distribution['60-69'] || 0, color: '#84cc16' },    // Lime (good)
        { range: '70-79', count: stats.score_distribution['70-79'] || 0, color: '#22c55e' },    // Green (very good)
        { range: '80-89', count: stats.score_distribution['80-89'] || 0, color: '#10b981' },    // Emerald (excellent)
        { range: '90-100', count: stats.score_distribution['90-100'] || 0, color: '#14b8a6' }   // Teal (perfect)
    ];

    const maxCount = Math.max(...chartData.map(d => d.count), 1);

    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            const percentage = stats.total_pool_size > 0
                ? Math.round((data.count / stats.total_pool_size) * 100)
                : 0;

            return (
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-3 shadow-lg">
                    <p className="text-[#F5F5F5] font-semibold mb-1">Score: {data.range}</p>
                    <p className="text-[#B0B0B0] text-sm">{data.count.toLocaleString()} leads</p>
                    <p className="text-[#808080] text-xs">{percentage}% of total</p>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#F5F5F5]">Score Distribution</h3>
                <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-red-500"></div>
                        <span className="text-[#808080]">Rejected (&lt;30)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-[#00C853]"></div>
                        <span className="text-[#808080]">Qualified (30+)</span>
                    </div>
                </div>
            </div>

            <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
                    <XAxis
                        dataKey="range"
                        stroke="#808080"
                        tick={{ fill: '#808080', fontSize: 12 }}
                    />
                    <YAxis
                        stroke="#808080"
                        tick={{ fill: '#808080', fontSize: 12 }}
                        domain={[0, maxCount]}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(42, 42, 42, 0.3)' }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>

            <div className="mt-4 pt-4 border-t border-[#2A2A2A]">
                <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                        <div className="text-[#808080]">Total Scored</div>
                        <div className="text-[#F5F5F5] font-semibold">
                            {(stats.total_pool_size - stats.unscored_leads).toLocaleString()}
                        </div>
                    </div>
                    <div>
                        <div className="text-[#808080]">Above 70</div>
                        <div className="text-[#00C853] font-semibold">
                            {(
                                (stats.score_distribution['70-79'] || 0) +
                                (stats.score_distribution['80-89'] || 0) +
                                (stats.score_distribution['90-100'] || 0)
                            ).toLocaleString()}
                        </div>
                    </div>
                    <div>
                        <div className="text-[#808080]">Below 30 (Rejected)</div>
                        <div className="text-red-400 font-semibold">
                            {(stats.score_distribution['0-29'] || 0).toLocaleString()}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ScoreDistributionChart;
