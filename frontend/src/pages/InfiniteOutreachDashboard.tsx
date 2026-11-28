/**
 * Infinite Outreach Dashboard - Main Page
 * Displays all infinite outreach campaigns grouped by status
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Zap, Filter, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import InfiniteOutreachCard from '../components/InfiniteOutreachCard';
import InfiniteOutreachSkeleton from '../components/InfiniteOutreachSkeleton';
import CreateInfiniteOutreachWizard from '../components/CreateInfiniteOutreachWizard';
import DashboardSidebar from '../components/DashboardSidebar';
import infiniteOutreachApi from '../utils/infiniteOutreachApi';
import type { InfiniteOutreachCampaign } from '../types/infiniteOutreach';
import { useToast } from '../contexts/ToastContext';

const InfiniteOutreachDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [campaigns, setCampaigns] = useState<InfiniteOutreachCampaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const { success, error } = useToast();

    // Load campaigns on mount
    useEffect(() => {
        loadCampaigns();
    }, []);

    const loadCampaigns = async () => {
        try {
            setLoading(true);
            const data = await infiniteOutreachApi.getCampaigns();
            setCampaigns(data || []);
        } catch (err) {
            console.error('Failed to load campaigns:', err);
            error('Failed to load campaigns');
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = async () => {
        try {
            setRefreshing(true);
            await loadCampaigns();
            success('Campaigns refreshed');
        } catch (err) {
            error('Failed to refresh campaigns');
        } finally {
            setRefreshing(false);
        }
    };

    const handlePause = async (id: string) => {
        try {
            await infiniteOutreachApi.pauseCampaign(id);
            success('Campaign paused');
            await loadCampaigns();
        } catch (err) {
            console.error('Failed to pause campaign:', err);
            error('Failed to pause campaign');
        }
    };

    const handleResume = async (id: string) => {
        try {
            await infiniteOutreachApi.resumeCampaign(id);
            success('Campaign resumed');
            await loadCampaigns();
        } catch (err) {
            console.error('Failed to resume campaign:', err);
            error('Failed to resume campaign');
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await infiniteOutreachApi.deleteCampaign(id);
            success('Campaign deleted');
            await loadCampaigns();
        } catch (err) {
            console.error('Failed to delete campaign:', err);
            error('Failed to delete campaign');
        }
    };

    const handleViewDetails = (id: string) => {
        navigate(`/infinite-outreach/${id}`);
    };

    // Group campaigns by status
    const groupedCampaigns = {
        running: campaigns.filter(c => c.status === 'running'),
        paused: campaigns.filter(c => c.status === 'paused'),
        quota_reached: campaigns.filter(c => c.status === 'quota_reached'),
        stopped: campaigns.filter(c => c.status === 'stopped')
    };

    // Loading state
    if (loading) {
        return (
            <>
                <DashboardSidebar activePage="infinite-outreach" setActivePage={() => {}} />
                <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                    <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-[#2A2A2A]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h1 className="text-2xl font-bold text-[#F5F5F5]">
                                        Infinite Outreach
                                    </h1>
                                    <p className="text-sm text-[#808080] mt-1">
                                        Loading campaigns...
                                    </p>
                                </div>

                                {/* Skeleton button */}
                                <div className="h-10 w-40 bg-[#2A2A2A] rounded-lg animate-pulse"></div>
                            </div>
                        </div>

                        {/* Skeleton Campaign Cards */}
                        <div className="flex-1 overflow-auto p-6">
                            <InfiniteOutreachSkeleton count={6} />
                        </div>
                    </div>
                </div>
            </>
        );
    }

    // Show create wizard if open
    if (showCreateModal) {
        return (
            <CreateInfiniteOutreachWizard
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onSuccess={() => {
                    setShowCreateModal(false);
                    loadCampaigns();
                }}
            />
        );
    }

    // Empty state
    if (campaigns.length === 0) {
        return (
            <>
                <DashboardSidebar activePage="infinite-outreach" setActivePage={() => {}} />
                <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                    <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-[#2A2A2A]">
                            <div>
                                <h1 className="text-2xl font-bold text-[#F5F5F5]">
                                    Infinite Outreach
                                </h1>
                                <p className="text-sm text-[#808080] mt-1">
                                    Self-renewing Instagram DM campaigns
                                </p>
                            </div>
                        </div>

                        {/* Empty State */}
                        <div className="flex-1 flex items-center justify-center p-6">
                            <div className="text-center max-w-md">
                                <div className="w-16 h-16 bg-[#0D47A1]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Zap size={32} className="text-[#0D47A1]" />
                                </div>
                                <h2 className="text-2xl font-bold text-[#F5F5F5] mb-2">
                                    No Campaigns Yet
                                </h2>
                                <p className="text-[#808080] mb-6">
                                    Create your first infinite outreach campaign to start automating Instagram DM outreach with AI-powered keyword expansion.
                                </p>
                                <button
                                    onClick={() => setShowCreateModal(true)}
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors"
                                >
                                    <Plus size={20} />
                                    Create First Campaign
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <DashboardSidebar activePage="infinite-outreach" setActivePage={() => {}} />
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
                    {/* Header */}
                    <div className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-2xl font-bold text-[#F5F5F5]">
                                    Infinite Outreach
                                </h1>
                                <p className="text-sm text-[#808080] mt-1">
                                    {campaigns.length} campaign{campaigns.length !== 1 ? 's' : ''} total
                                </p>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleRefresh}
                                    disabled={refreshing}
                                    className="flex items-center gap-2 px-4 py-2 bg-[#121212] text-[#F5F5F5] rounded-lg hover:bg-[#2A2A2A] transition-colors border border-[#2A2A2A]"
                                >
                                    <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
                                    Refresh
                                </button>
                                <button
                                    onClick={() => setShowCreateModal(true)}
                                    className="flex items-center gap-2 px-4 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors"
                                >
                                    <Plus size={18} />
                                    New Campaign
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-auto p-6">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                        >
                {/* Running Campaigns */}
                {groupedCampaigns.running.length > 0 && (
                    <div className="mb-8">
                        <div className="flex items-center gap-2 mb-4">
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                Active Campaigns
                            </h2>
                            <span className="px-2 py-0.5 bg-[#00C853]/10 text-[#00C853] text-sm rounded-full border border-[#00C853]/20">
                                {groupedCampaigns.running.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedCampaigns.running.map(campaign => (
                                <InfiniteOutreachCard
                                    key={campaign.id}
                                    campaign={campaign}
                                    onPause={handlePause}
                                    onResume={handleResume}
                                    onDelete={handleDelete}
                                    onViewDetails={handleViewDetails}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Paused Campaigns */}
                {groupedCampaigns.paused.length > 0 && (
                    <div className="mb-8">
                        <div className="flex items-center gap-2 mb-4">
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                Paused Campaigns
                            </h2>
                            <span className="px-2 py-0.5 bg-yellow-500/10 text-yellow-500 text-sm rounded-full border border-yellow-500/20">
                                {groupedCampaigns.paused.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedCampaigns.paused.map(campaign => (
                                <InfiniteOutreachCard
                                    key={campaign.id}
                                    campaign={campaign}
                                    onPause={handlePause}
                                    onResume={handleResume}
                                    onDelete={handleDelete}
                                    onViewDetails={handleViewDetails}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Quota Reached Campaigns */}
                {groupedCampaigns.quota_reached.length > 0 && (
                    <div className="mb-8">
                        <div className="flex items-center gap-2 mb-4">
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                Quota Reached
                            </h2>
                            <span className="px-2 py-0.5 bg-blue-500/10 text-blue-500 text-sm rounded-full border border-blue-500/20">
                                {groupedCampaigns.quota_reached.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedCampaigns.quota_reached.map(campaign => (
                                <InfiniteOutreachCard
                                    key={campaign.id}
                                    campaign={campaign}
                                    onPause={handlePause}
                                    onResume={handleResume}
                                    onDelete={handleDelete}
                                    onViewDetails={handleViewDetails}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Stopped Campaigns */}
                {groupedCampaigns.stopped.length > 0 && (
                    <div className="mb-8">
                        <div className="flex items-center gap-2 mb-4">
                            <h2 className="text-xl font-semibold text-[#F5F5F5]">
                                Stopped Campaigns
                            </h2>
                            <span className="px-2 py-0.5 bg-gray-500/10 text-gray-500 text-sm rounded-full border border-gray-500/20">
                                {groupedCampaigns.stopped.length}
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedCampaigns.stopped.map(campaign => (
                                <InfiniteOutreachCard
                                    key={campaign.id}
                                    campaign={campaign}
                                    onPause={handlePause}
                                    onResume={handleResume}
                                    onDelete={handleDelete}
                                    onViewDetails={handleViewDetails}
                                />
                            ))}
                        </div>
                    </div>
                )}
                        </motion.div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default InfiniteOutreachDashboard;
