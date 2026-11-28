import React, { useState, useEffect } from 'react';
import {
    BarChart3,
    TrendingUp,
    TrendingDown,
    Users,
    MessageSquare,
    Target,
    Clock,
    Calendar,
    Download,
    RefreshCw,
    Filter,
    Eye,
    Activity,
    Zap,
    PieChart,
    LineChart,
    DollarSign,
    Percent,
    ArrowUp,
    ArrowDown,
    Minus,
    ChevronDown,
    ChevronUp
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';

interface AnalyticsData {
    overview: {
        total_campaigns: number;
        active_campaigns: number;
        total_leads: number;
        total_messages: number;
        total_replies: number;
        total_conversions: number;
        overall_reply_rate: number;
        overall_conversion_rate: number;
        avg_leads_per_campaign: number;
        revenue_generated?: number;
    };
    trends: {
        period: string;
        leads_collected: number[];
        messages_sent: number[];
        replies_received: number[];
        conversions: number[];
        dates: string[];
    };
    campaign_performance: Array<{
        id: string;
        name: string;
        platform: string;
        account: string;
        status: string;
        leads_collected: number;
        messages_sent: number;
        replies_received: number;
        conversions: number;
        reply_rate: number;
        conversion_rate: number;
        cost_per_lead?: number;
        roi?: number;
        created_at: string;
    }>;
    platform_breakdown: Record<string, {
        campaigns: number;
        leads: number;
        messages: number;
        replies: number;
        conversions: number;
        reply_rate: number;
        conversion_rate: number;
    }>;
    time_analysis: {
        best_hours: Array<{ hour: number; reply_rate: number; volume: number }>;
        best_days: Array<{ day: string; reply_rate: number; volume: number }>;
        response_times: {
            avg_first_response: number;
            avg_response_time: number;
            fastest_responders: Array<{ username: string; avg_response_time: number }>;
        };
    };
    lead_quality: {
        follower_distribution: Array<{ range: string; count: number; reply_rate: number }>;
        verification_impact: { verified: number; unverified: number; verified_reply_rate: number; unverified_reply_rate: number };
        engagement_correlation: Array<{ engagement_level: string; count: number; conversion_rate: number }>;
    };
}

const CampaignAnalytics = () => {
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState('30'); // days
    const [selectedCampaigns, setSelectedCampaigns] = useState<string[]>([]);
    const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
        overview: true,
        trends: true,
        performance: true,
        platforms: false,
        timing: false,
        quality: false
    });
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        fetchAnalytics();
    }, [dateRange, selectedCampaigns, selectedPlatforms]);

    const fetchAnalytics = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const params = new URLSearchParams({
                days: dateRange,
                ...(selectedCampaigns.length > 0 && { campaigns: selectedCampaigns.join(',') }),
                ...(selectedPlatforms.length > 0 && { platforms: selectedPlatforms.join(',') })
            });

            const response = await fetch(`${API_BASE_URL}/analytics/campaigns?${params}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                setAnalytics(data);
            }
        } catch (error) {
            console.error('Error fetching analytics:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchAnalytics();
        setRefreshing(false);
    };

    const handleExportReport = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const params = new URLSearchParams({
                days: dateRange,
                ...(selectedCampaigns.length > 0 && { campaigns: selectedCampaigns.join(',') }),
                ...(selectedPlatforms.length > 0 && { platforms: selectedPlatforms.join(',') })
            });

            const response = await fetch(`${API_BASE_URL}/analytics/export?${params}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                }
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `campaign-analytics-${new Date().toISOString().split('T')[0]}.pdf`;
                a.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('Error exporting report:', error);
        }
    };

    const formatNumber = (num: number) => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toString();
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    };

    const getChangeIndicator = (current: number, previous: number) => {
        if (!previous) return { icon: Minus, color: 'text-gray-500', text: 'No data' };
        
        const change = ((current - previous) / previous) * 100;
        if (change > 0) {
            return { icon: ArrowUp, color: 'text-green-600', text: `+${change.toFixed(1)}%` };
        } else if (change < 0) {
            return { icon: ArrowDown, color: 'text-red-600', text: `${change.toFixed(1)}%` };
        } else {
            return { icon: Minus, color: 'text-gray-500', text: '0%' };
        }
    };

    const toggleSection = (section: string) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!analytics) {
        return (
            <div className="text-center py-12">
                <BarChart3 className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No analytics data available</h3>
                <p className="mt-1 text-sm text-gray-500">Run some campaigns to see analytics data.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header and Controls */}
            <div className="bg-white p-6 rounded-lg border border-gray-200">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Campaign Analytics</h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Performance insights and detailed metrics for your campaigns
                        </p>
                    </div>

                    <div className="flex items-center space-x-4">
                        <select
                            value={dateRange}
                            onChange={(e) => setDateRange(e.target.value)}
                            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="7">Last 7 days</option>
                            <option value="30">Last 30 days</option>
                            <option value="90">Last 90 days</option>
                            <option value="365">Last year</option>
                        </select>

                        <button
                            onClick={handleRefresh}
                            disabled={refreshing}
                            className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                        >
                            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                            Refresh
                        </button>

                        <button
                            onClick={handleExportReport}
                            className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                        >
                            <Download className="h-4 w-4 mr-2" />
                            Export Report
                        </button>
                    </div>
                </div>
            </div>

            {/* Overview Section */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="p-6 border-b border-gray-200">
                    <button
                        onClick={() => toggleSection('overview')}
                        className="flex items-center justify-between w-full text-left"
                    >
                        <h3 className="text-lg font-medium text-gray-900">Overview</h3>
                        {expandedSections.overview ? (
                            <ChevronUp className="h-5 w-5 text-gray-500" />
                        ) : (
                            <ChevronDown className="h-5 w-5 text-gray-500" />
                        )}
                    </button>
                </div>

                {expandedSections.overview && (
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-6 rounded-lg text-white">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-blue-100 text-sm">Total Campaigns</p>
                                        <p className="text-2xl font-bold">{analytics.overview.total_campaigns}</p>
                                        <p className="text-sm text-blue-100 mt-1">
                                            {analytics.overview.active_campaigns} active
                                        </p>
                                    </div>
                                    <Target className="h-8 w-8 text-blue-200" />
                                </div>
                            </div>

                            <div className="bg-gradient-to-r from-green-500 to-green-600 p-6 rounded-lg text-white">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-green-100 text-sm">Total Leads</p>
                                        <p className="text-2xl font-bold">{formatNumber(analytics.overview.total_leads)}</p>
                                        <p className="text-sm text-green-100 mt-1">
                                            {Math.round(analytics.overview.avg_leads_per_campaign)} avg per campaign
                                        </p>
                                    </div>
                                    <Users className="h-8 w-8 text-green-200" />
                                </div>
                            </div>

                            <div className="bg-gradient-to-r from-purple-500 to-purple-600 p-6 rounded-lg text-white">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-purple-100 text-sm">Messages Sent</p>
                                        <p className="text-2xl font-bold">{formatNumber(analytics.overview.total_messages)}</p>
                                        <p className="text-sm text-purple-100 mt-1">
                                            {analytics.overview.total_replies} replies
                                        </p>
                                    </div>
                                    <MessageSquare className="h-8 w-8 text-purple-200" />
                                </div>
                            </div>

                            <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-6 rounded-lg text-white">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-orange-100 text-sm">Conversions</p>
                                        <p className="text-2xl font-bold">{analytics.overview.total_conversions}</p>
                                        <p className="text-sm text-orange-100 mt-1">
                                            {analytics.overview.overall_conversion_rate.toFixed(1)}% rate
                                        </p>
                                    </div>
                                    <Zap className="h-8 w-8 text-orange-200" />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
                            <div className="bg-gray-50 p-4 rounded-lg">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-gray-600">Reply Rate</p>
                                        <p className="text-xl font-bold text-gray-900">
                                            {analytics.overview.overall_reply_rate.toFixed(1)}%
                                        </p>
                                    </div>
                                    <TrendingUp className="h-6 w-6 text-green-600" />
                                </div>
                            </div>

                            <div className="bg-gray-50 p-4 rounded-lg">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-gray-600">Conversion Rate</p>
                                        <p className="text-xl font-bold text-gray-900">
                                            {analytics.overview.overall_conversion_rate.toFixed(1)}%
                                        </p>
                                    </div>
                                    <Percent className="h-6 w-6 text-blue-600" />
                                </div>
                            </div>

                            {analytics.overview.revenue_generated && (
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-medium text-gray-600">Revenue</p>
                                            <p className="text-xl font-bold text-gray-900">
                                                {formatCurrency(analytics.overview.revenue_generated)}
                                            </p>
                                        </div>
                                        <DollarSign className="h-6 w-6 text-green-600" />
                                    </div>
                                </div>
                            )}

                            <div className="bg-gray-50 p-4 rounded-lg">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-gray-600">Avg Leads/Campaign</p>
                                        <p className="text-xl font-bold text-gray-900">
                                            {Math.round(analytics.overview.avg_leads_per_campaign)}
                                        </p>
                                    </div>
                                    <BarChart3 className="h-6 w-6 text-purple-600" />
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Campaign Performance */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="p-6 border-b border-gray-200">
                    <button
                        onClick={() => toggleSection('performance')}
                        className="flex items-center justify-between w-full text-left"
                    >
                        <h3 className="text-lg font-medium text-gray-900">Campaign Performance</h3>
                        {expandedSections.performance ? (
                            <ChevronUp className="h-5 w-5 text-gray-500" />
                        ) : (
                            <ChevronDown className="h-5 w-5 text-gray-500" />
                        )}
                    </button>
                </div>

                {expandedSections.performance && (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Campaign
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Platform
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Leads
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Messages
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Reply Rate
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Conversions
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Conv. Rate
                                    </th>
                                    {analytics.campaign_performance.some(c => c.roi) && (
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            ROI
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {analytics.campaign_performance.map((campaign) => (
                                    <tr key={campaign.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div>
                                                <div className="text-sm font-medium text-gray-900">
                                                    {campaign.name}
                                                </div>
                                                <div className="text-sm text-gray-500">
                                                    @{campaign.account}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                                {campaign.platform.charAt(0).toUpperCase() + campaign.platform.slice(1)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {campaign.leads_collected.toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            <div>
                                                {campaign.messages_sent.toLocaleString()}
                                                <div className="text-xs text-gray-500">
                                                    {campaign.replies_received} replies
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="flex-1">
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {campaign.reply_rate.toFixed(1)}%
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-1">
                                                        <div 
                                                            className="bg-green-600 h-1 rounded-full" 
                                                            style={{ width: `${Math.min(campaign.reply_rate, 100)}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                            {campaign.conversions}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                <div className="flex-1">
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {campaign.conversion_rate.toFixed(1)}%
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-1">
                                                        <div 
                                                            className="bg-purple-600 h-1 rounded-full" 
                                                            style={{ width: `${Math.min(campaign.conversion_rate * 10, 100)}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        {campaign.roi && (
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`text-sm font-medium ${campaign.roi > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                    {campaign.roi.toFixed(0)}%
                                                </span>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Platform Breakdown */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="p-6 border-b border-gray-200">
                    <button
                        onClick={() => toggleSection('platforms')}
                        className="flex items-center justify-between w-full text-left"
                    >
                        <h3 className="text-lg font-medium text-gray-900">Platform Performance</h3>
                        {expandedSections.platforms ? (
                            <ChevronUp className="h-5 w-5 text-gray-500" />
                        ) : (
                            <ChevronDown className="h-5 w-5 text-gray-500" />
                        )}
                    </button>
                </div>

                {expandedSections.platforms && (
                    <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {Object.entries(analytics.platform_breakdown).map(([platform, data]) => (
                                <div key={platform} className="border border-gray-200 rounded-lg p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h4 className="text-lg font-medium text-gray-900 capitalize">
                                            {platform}
                                        </h4>
                                        <PieChart className="h-6 w-6 text-blue-600" />
                                    </div>
                                    
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Campaigns</span>
                                            <span className="text-sm font-medium text-gray-900">{data.campaigns}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Leads</span>
                                            <span className="text-sm font-medium text-gray-900">{formatNumber(data.leads)}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Messages</span>
                                            <span className="text-sm font-medium text-gray-900">{formatNumber(data.messages)}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Reply Rate</span>
                                            <span className="text-sm font-medium text-gray-900">{data.reply_rate.toFixed(1)}%</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm text-gray-600">Conversion Rate</span>
                                            <span className="text-sm font-medium text-gray-900">{data.conversion_rate.toFixed(1)}%</span>
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <div className="bg-gray-200 rounded-full h-2">
                                            <div 
                                                className="bg-blue-600 h-2 rounded-full" 
                                                style={{ width: `${(data.reply_rate / Math.max(...Object.values(analytics.platform_breakdown).map(p => p.reply_rate))) * 100}%` }}
                                            ></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Time Analysis */}
            {analytics.time_analysis && (
                <div className="bg-white rounded-lg border border-gray-200">
                    <div className="p-6 border-b border-gray-200">
                        <button
                            onClick={() => toggleSection('timing')}
                            className="flex items-center justify-between w-full text-left"
                        >
                            <h3 className="text-lg font-medium text-gray-900">Timing Analysis</h3>
                            {expandedSections.timing ? (
                                <ChevronUp className="h-5 w-5 text-gray-500" />
                            ) : (
                                <ChevronDown className="h-5 w-5 text-gray-500" />
                            )}
                        </button>
                    </div>

                    {expandedSections.timing && (
                        <div className="p-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Best Hours */}
                                <div>
                                    <h4 className="text-md font-medium text-gray-900 mb-4">Best Hours to Send</h4>
                                    <div className="space-y-3">
                                        {analytics.time_analysis.best_hours.slice(0, 5).map((hour, index) => (
                                            <div key={hour.hour} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <div>
                                                    <span className="text-sm font-medium text-gray-900">
                                                        {hour.hour}:00 - {hour.hour + 1}:00
                                                    </span>
                                                    <div className="text-xs text-gray-500">
                                                        {hour.volume} messages sent
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-medium text-green-600">
                                                        {hour.reply_rate.toFixed(1)}%
                                                    </div>
                                                    <div className="text-xs text-gray-500">reply rate</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Best Days */}
                                <div>
                                    <h4 className="text-md font-medium text-gray-900 mb-4">Best Days to Send</h4>
                                    <div className="space-y-3">
                                        {analytics.time_analysis.best_days.map((day, index) => (
                                            <div key={day.day} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <div>
                                                    <span className="text-sm font-medium text-gray-900 capitalize">
                                                        {day.day}
                                                    </span>
                                                    <div className="text-xs text-gray-500">
                                                        {day.volume} messages sent
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-medium text-green-600">
                                                        {day.reply_rate.toFixed(1)}%
                                                    </div>
                                                    <div className="text-xs text-gray-500">reply rate</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Response Times */}
                            <div className="mt-8">
                                <h4 className="text-md font-medium text-gray-900 mb-4">Response Time Analysis</h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="bg-blue-50 p-4 rounded-lg">
                                        <div className="flex items-center">
                                            <Clock className="h-6 w-6 text-blue-600 mr-2" />
                                            <div>
                                                <p className="text-sm font-medium text-gray-600">Avg First Response</p>
                                                <p className="text-lg font-bold text-gray-900">
                                                    {Math.round(analytics.time_analysis.response_times.avg_first_response / 60)} hours
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-green-50 p-4 rounded-lg">
                                        <div className="flex items-center">
                                            <Activity className="h-6 w-6 text-green-600 mr-2" />
                                            <div>
                                                <p className="text-sm font-medium text-gray-600">Avg Response Time</p>
                                                <p className="text-lg font-bold text-gray-900">
                                                    {Math.round(analytics.time_analysis.response_times.avg_response_time / 60)} hours
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-purple-50 p-4 rounded-lg">
                                        <div className="flex items-center">
                                            <Zap className="h-6 w-6 text-purple-600 mr-2" />
                                            <div>
                                                <p className="text-sm font-medium text-gray-600">Fast Responders</p>
                                                <p className="text-lg font-bold text-gray-900">
                                                    {analytics.time_analysis.response_times.fastest_responders.length}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Lead Quality Analysis */}
            {analytics.lead_quality && (
                <div className="bg-white rounded-lg border border-gray-200">
                    <div className="p-6 border-b border-gray-200">
                        <button
                            onClick={() => toggleSection('quality')}
                            className="flex items-center justify-between w-full text-left"
                        >
                            <h3 className="text-lg font-medium text-gray-900">Lead Quality Insights</h3>
                            {expandedSections.quality ? (
                                <ChevronUp className="h-5 w-5 text-gray-500" />
                            ) : (
                                <ChevronDown className="h-5 w-5 text-gray-500" />
                            )}
                        </button>
                    </div>

                    {expandedSections.quality && (
                        <div className="p-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Follower Distribution */}
                                <div>
                                    <h4 className="text-md font-medium text-gray-900 mb-4">Reply Rate by Follower Count</h4>
                                    <div className="space-y-3">
                                        {analytics.lead_quality.follower_distribution.map((range, index) => (
                                            <div key={range.range} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                                <div>
                                                    <span className="text-sm font-medium text-gray-900">
                                                        {range.range} followers
                                                    </span>
                                                    <div className="text-xs text-gray-500">
                                                        {range.count.toLocaleString()} leads
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-medium text-blue-600">
                                                        {range.reply_rate.toFixed(1)}%
                                                    </div>
                                                    <div className="text-xs text-gray-500">reply rate</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Verification Impact */}
                                <div>
                                    <h4 className="text-md font-medium text-gray-900 mb-4">Verification Impact</h4>
                                    <div className="space-y-4">
                                        <div className="p-4 bg-blue-50 rounded-lg">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm font-medium text-gray-900 flex items-center">
                                                    Verified Accounts
                                                    <div className="h-2 w-2 bg-blue-600 rounded-full ml-2"></div>
                                                </span>
                                                <span className="text-sm text-gray-600">
                                                    {analytics.lead_quality.verification_impact.verified.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="text-lg font-bold text-blue-600">
                                                {analytics.lead_quality.verification_impact.verified_reply_rate.toFixed(1)}% reply rate
                                            </div>
                                        </div>

                                        <div className="p-4 bg-gray-50 rounded-lg">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-sm font-medium text-gray-900 flex items-center">
                                                    Unverified Accounts
                                                    <div className="h-2 w-2 bg-gray-400 rounded-full ml-2"></div>
                                                </span>
                                                <span className="text-sm text-gray-600">
                                                    {analytics.lead_quality.verification_impact.unverified.toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="text-lg font-bold text-gray-600">
                                                {analytics.lead_quality.verification_impact.unverified_reply_rate.toFixed(1)}% reply rate
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default CampaignAnalytics;