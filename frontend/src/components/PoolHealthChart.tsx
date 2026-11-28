// PoolHealthChart.tsx - Real-time pool health visualization
import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { Loader2 } from 'lucide-react';

interface PoolHealthChartProps {
    workflowId: string;
}

interface DataPoint {
    time: string;
    poolSize: number;
    targetSize: number;
    refillRate: number;
    consumptionRate: number;
    timestamp: number;
}

const PoolHealthChart: React.FC<PoolHealthChartProps> = ({ workflowId }) => {
    const [data, setData] = useState<DataPoint[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchPoolStatus = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/workflows/${workflowId}/pool-status`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const poolData = await response.json();
                const now = new Date();

                const newDataPoint: DataPoint = {
                    time: now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                    poolSize: poolData.pool_health.current_size,
                    targetSize: poolData.pool_health.target_size,
                    refillRate: poolData.pool_health.refill_rate_per_hour,
                    consumptionRate: poolData.pool_health.consumption_rate_per_hour,
                    timestamp: now.getTime()
                };

                setData(prev => {
                    // Keep last 20 data points (20 minutes if updating every minute)
                    const updated = [...prev, newDataPoint].slice(-20);
                    return updated;
                });

                setIsLoading(false);
                setError(null);
            } else {
                throw new Error('Failed to fetch pool status');
            }
        } catch (err: any) {
            console.error('Error fetching pool status:', err);
            setError(err.message);
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!workflowId) return;

        // Initial fetch
        fetchPoolStatus();

        // Poll every 60 seconds
        const interval = setInterval(() => {
            fetchPoolStatus();
        }, 60000);

        return () => clearInterval(interval);
    }, [workflowId]);

    if (isLoading && data.length === 0) {
        return (
            <div className="flex items-center justify-center py-12 bg-[#2A2A2A] rounded-xl border border-[#333333]">
                <Loader2 className="w-8 h-8 text-[#1D9BF0] animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-[#2A2A2A] rounded-xl border border-[#333333] p-6">
                <p className="text-[#D32F2F] text-sm">Error loading chart: {error}</p>
            </div>
        );
    }

    if (data.length === 0) {
        return (
            <div className="bg-[#2A2A2A] rounded-xl border border-[#333333] p-12 text-center">
                <p className="text-[#808080]">Collecting data...</p>
            </div>
        );
    }

    // Custom tooltip
    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-[#1A1A1A] border border-[#333333] rounded-lg p-3 shadow-xl">
                    <p className="text-white text-xs mb-2 font-medium">{payload[0].payload.time}</p>
                    {payload.map((entry: any, index: number) => (
                        <p key={index} className="text-xs" style={{ color: entry.color }}>
                            {entry.name}: {entry.value.toFixed(1)}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="bg-[#2A2A2A] rounded-xl border border-[#333333] p-6">
            <div className="mb-4">
                <h4 className="text-white font-semibold mb-1">Pool Health Timeline</h4>
                <p className="text-xs text-[#808080]">Last 20 minutes • Updates every minute</p>
            </div>

            <ResponsiveContainer width="100%" height={300}>
                <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333333" />
                    <XAxis
                        dataKey="time"
                        stroke="#808080"
                        style={{ fontSize: '12px' }}
                        tick={{ fill: '#808080' }}
                    />
                    <YAxis
                        stroke="#808080"
                        style={{ fontSize: '12px' }}
                        tick={{ fill: '#808080' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        wrapperStyle={{ fontSize: '12px', color: '#808080' }}
                        iconType="line"
                    />
                    <Line
                        type="monotone"
                        dataKey="poolSize"
                        stroke="#1D9BF0"
                        strokeWidth={2}
                        dot={{ fill: '#1D9BF0', r: 3 }}
                        activeDot={{ r: 5 }}
                        name="Pool Size"
                    />
                    <Line
                        type="monotone"
                        dataKey="targetSize"
                        stroke="#16A34A"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                        name="Target Size"
                    />
                    <Line
                        type="monotone"
                        dataKey="refillRate"
                        stroke="#F59E0B"
                        strokeWidth={1.5}
                        dot={{ fill: '#F59E0B', r: 2 }}
                        name="Refill Rate/hr"
                    />
                    <Line
                        type="monotone"
                        dataKey="consumptionRate"
                        stroke="#D32F2F"
                        strokeWidth={1.5}
                        dot={{ fill: '#D32F2F', r: 2 }}
                        name="Consumption Rate/hr"
                    />
                </LineChart>
            </ResponsiveContainer>

            {/* Legend Helper */}
            <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                <div className="flex items-center space-x-2">
                    <div className="w-3 h-0.5 bg-[#1D9BF0]" />
                    <span className="text-[#808080]">Pool Size (leads)</span>
                </div>
                <div className="flex items-center space-x-2">
                    <div className="w-3 h-0.5 bg-[#16A34A] border-dashed" style={{ borderWidth: '1px 0' }} />
                    <span className="text-[#808080]">Target (150)</span>
                </div>
                <div className="flex items-center space-x-2">
                    <div className="w-3 h-0.5 bg-[#F59E0B]" />
                    <span className="text-[#808080]">Refill (leads/hr)</span>
                </div>
                <div className="flex items-center space-x-2">
                    <div className="w-3 h-0.5 bg-[#D32F2F]" />
                    <span className="text-[#808080]">Consumption (leads/hr)</span>
                </div>
            </div>
        </div>
    );
};

export default PoolHealthChart;
