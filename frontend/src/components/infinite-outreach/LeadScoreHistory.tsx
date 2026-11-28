/**
 * Lead Score History Component
 * Shows AI qualification trends over time with line chart
 */

import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { ScoreHistory } from '../../types/infiniteOutreach';

interface LeadScoreHistoryProps {
    history: ScoreHistory;
    loading?: boolean;
}

export const LeadScoreHistory: React.FC<LeadScoreHistoryProps> = ({ history, loading }) => {
    if (loading) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Qualification History</h3>
                <div className="animate-pulse bg-[#2A2A2A] h-64 rounded"></div>
            </div>
        );
    }

    if (!history.history || history.history.length === 0) {
        return (
            <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Qualification History</h3>
                <div className="text-center py-12">
                    <svg className="w-16 h-16 mx-auto text-[#3A3A3A] mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    <p className="text-[#808080] text-sm">No qualification history yet</p>
                    <p className="text-[#666] text-xs mt-1">Data will appear after AI qualification runs</p>
                </div>
            </div>
        );
    }

    // Format data for chart
    const chartData = history.history.map(point => ({
        timestamp: new Date(point.timestamp).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }),
        qualified: point.qualified,
        rejected: point.rejected,
        rate: point.qualification_rate,
        avgScore: Math.round(point.avg_score)
    }));

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-3 shadow-lg">
                    <p className="text-[#F5F5F5] font-semibold mb-2">{label}</p>
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-green-400"></div>
                            <span className="text-[#B0B0B0] text-sm">Qualified: {payload[0].value}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-red-400"></div>
                            <span className="text-[#B0B0B0] text-sm">Rejected: {payload[1].value}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-blue-400"></div>
                            <span className="text-[#B0B0B0] text-sm">Rate: {payload[2].value}%</span>
                        </div>
                    </div>
                </div>
            );
        }
        return null;
    };

    // Calculate summary stats
    const totalQualified = history.history.reduce((sum, p) => sum + p.qualified, 0);
    const totalRejected = history.history.reduce((sum, p) => sum + p.rejected, 0);
    const avgRate = history.history.length > 0
        ? Math.round(history.history.reduce((sum, p) => sum + p.qualification_rate, 0) / history.history.length)
        : 0;

    return (
        <div className="bg-[#121212] rounded-lg p-6 border border-[#2A2A2A]">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Qualification History</h3>
                    <p className="text-sm text-[#808080] mt-1">
                        Last {history.total_batches} qualification batches
                    </p>
                </div>
            </div>

            <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
                    <XAxis
                        dataKey="timestamp"
                        stroke="#808080"
                        tick={{ fill: '#808080', fontSize: 11 }}
                        angle={-15}
                        textAnchor="end"
                        height={60}
                    />
                    <YAxis
                        stroke="#808080"
                        tick={{ fill: '#808080', fontSize: 12 }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        wrapperStyle={{ paddingTop: '20px' }}
                        iconType="circle"
                        formatter={(value) => {
                            const labels: Record<string, string> = {
                                qualified: 'Qualified',
                                rejected: 'Rejected',
                                rate: 'Qualification Rate (%)'
                            };
                            return <span className="text-[#B0B0B0] text-sm">{labels[value] || value}</span>;
                        }}
                    />
                    <Line
                        type="monotone"
                        dataKey="qualified"
                        stroke="#22c55e"
                        strokeWidth={2}
                        dot={{ fill: '#22c55e', r: 3 }}
                        activeDot={{ r: 5 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="rejected"
                        stroke="#ef4444"
                        strokeWidth={2}
                        dot={{ fill: '#ef4444', r: 3 }}
                        activeDot={{ r: 5 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="rate"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        dot={{ fill: '#3b82f6', r: 3 }}
                        activeDot={{ r: 5 }}
                        strokeDasharray="5 5"
                    />
                </LineChart>
            </ResponsiveContainer>

            <div className="mt-4 pt-4 border-t border-[#2A2A2A]">
                <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                        <div className="text-[#808080]">Total Qualified</div>
                        <div className="text-green-400 font-semibold text-lg">
                            {totalQualified.toLocaleString()}
                        </div>
                    </div>
                    <div>
                        <div className="text-[#808080]">Total Rejected</div>
                        <div className="text-red-400 font-semibold text-lg">
                            {totalRejected.toLocaleString()}
                        </div>
                    </div>
                    <div>
                        <div className="text-[#808080]">Avg Qualification Rate</div>
                        <div className="text-blue-400 font-semibold text-lg">
                            {avgRate}%
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LeadScoreHistory;
