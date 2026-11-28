import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Linkedin, RefreshCw, Trash2, ArrowLeft, Database, FileSpreadsheet, AlertTriangle, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import DashboardSidebar from '../components/DashboardSidebar';
import HandlePasteInput from '../components/linkedin-dedupe/HandlePasteInput';
import CSVCleanerSection from '../components/linkedin-dedupe/CSVCleanerSection';
import { getHandleCount, clearAllHandles, getDailyStats, type DailyStat } from '../utils/linkedinDedupeApi';

const LinkedInDedupeTool: React.FC = () => {
    const navigate = useNavigate();
    const [handleCount, setHandleCount] = useState<number>(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [isClearing, setIsClearing] = useState(false);

    // Daily stats state
    const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);
    const [dailyStatsTotal, setDailyStatsTotal] = useState(0);
    const [dailyStatsPage, setDailyStatsPage] = useState(1);
    const [isDailyStatsLoading, setIsDailyStatsLoading] = useState(true);
    const pageSize = 10;

    const fetchHandleCount = useCallback(async () => {
        try {
            const count = await getHandleCount();
            setHandleCount(count);
        } catch (error) {
            console.error('Failed to fetch handle count:', error);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    const fetchDailyStats = useCallback(async (page: number) => {
        setIsDailyStatsLoading(true);
        try {
            const result = await getDailyStats(page, pageSize);
            setDailyStats(result.stats);
            setDailyStatsTotal(result.total);
        } catch (error) {
            console.error('Failed to fetch daily stats:', error);
        } finally {
            setIsDailyStatsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchHandleCount();
        fetchDailyStats(1);
    }, [fetchHandleCount, fetchDailyStats]);

    useEffect(() => {
        fetchDailyStats(dailyStatsPage);
    }, [dailyStatsPage, fetchDailyStats]);

    const handleRefresh = () => {
        setIsRefreshing(true);
        fetchHandleCount();
        fetchDailyStats(dailyStatsPage);
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const formattedDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        if (date.getTime() === today.getTime()) {
            return { day: 'Today', date: formattedDate };
        } else if (date.getTime() === yesterday.getTime()) {
            return { day: 'Yesterday', date: formattedDate };
        }
        return { day: dayName, date: formattedDate };
    };

    const totalPages = Math.ceil(dailyStatsTotal / pageSize);

    const handleClearAll = async () => {
        setIsClearing(true);
        try {
            await clearAllHandles();
            setHandleCount(0);
            setShowClearConfirm(false);
        } catch (error) {
            console.error('Failed to clear handles:', error);
        } finally {
            setIsClearing(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#121212]">
            {/* Sidebar */}
            <DashboardSidebar
                activePage="linkedin-dedupe"
                setActivePage={() => { }}
            />

            {/* Main Content */}
            <div className="lg:ml-72 p-6">
                {/* Header */}
                <div className="mb-8">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center gap-2 text-[#808080] hover:text-[#F5F5F5] transition-colors mb-4"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span className="text-sm">Back to Dashboard</span>
                    </button>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-[#0A66C2] rounded-lg flex items-center justify-center">
                                <Linkedin className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#F5F5F5]">LinkedIn Dedupe Tool</h1>
                                <p className="text-[#808080] text-sm">Prevent duplicate outreach by tracking contacted handles</p>
                            </div>
                        </div>

                        {/* Stats & Actions */}
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 px-4 py-2 bg-[#1A1A1A] rounded-lg border border-[#2A2A2A]">
                                <Database className="w-4 h-4 text-[#808080]" />
                                <span className="text-[#F5F5F5] font-medium">
                                    {isLoading ? '...' : handleCount.toLocaleString()}
                                </span>
                                <span className="text-[#808080] text-sm">saved handles</span>
                            </div>

                            <button
                                onClick={handleRefresh}
                                disabled={isRefreshing}
                                className="p-2 text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg transition-colors disabled:opacity-50"
                                title="Refresh count"
                            >
                                <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
                            </button>

                            {/*<button*/}
                            {/*    onClick={() => setShowClearConfirm(true)}*/}
                            {/*    disabled={handleCount === 0}*/}
                            {/*    className="p-2 text-[#808080] hover:text-[#F44336] hover:bg-[#F44336]/10 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"*/}
                            {/*    title="Clear all handles"*/}
                            {/*>*/}
                            {/*    <Trash2 className="w-5 h-5" />*/}
                            {/*</button>*/}
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Quick Check & Save Section */}
                    <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-8 h-8 bg-[#0D47A1]/20 rounded-lg flex items-center justify-center">
                                <Linkedin className="w-4 h-4 text-[#0D47A1]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-medium text-[#F5F5F5]">Quick Check & Save</h2>
                                <p className="text-[#808080] text-sm">Paste a LinkedIn URL or handle to check and save</p>
                            </div>
                        </div>

                        <HandlePasteInput onHandleSaved={handleRefresh} />
                    </div>

                    {/* CSV Cleaner Section */}
                    <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-8 h-8 bg-[#00C853]/20 rounded-lg flex items-center justify-center">
                                <FileSpreadsheet className="w-4 h-4 text-[#00C853]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-medium text-[#F5F5F5]">CSV Cleaner</h2>
                                <p className="text-[#808080] text-sm">Upload a CSV to filter out already-contacted handles</p>
                            </div>
                        </div>

                        <CSVCleanerSection />
                    </div>
                </div>

                {/* Daily Activity Table */}
                <div className="mt-6 bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-[#7C4DFF]/20 rounded-lg flex items-center justify-center">
                                <Calendar className="w-4 h-4 text-[#7C4DFF]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-medium text-[#F5F5F5]">Daily Activity</h2>
                                <p className="text-[#808080] text-sm">Handles saved per day</p>
                            </div>
                        </div>
                    </div>

                    {isDailyStatsLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <RefreshCw className="w-6 h-6 text-[#808080] animate-spin" />
                        </div>
                    ) : dailyStats.length === 0 ? (
                        <div className="text-center py-12 text-[#808080]">
                            No activity recorded yet
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-[#2A2A2A]">
                                            <th className="text-left py-3 px-4 text-[#808080] text-sm font-medium">Day</th>
                                            <th className="text-left py-3 px-4 text-[#808080] text-sm font-medium">Date</th>
                                            <th className="text-right py-3 px-4 text-[#808080] text-sm font-medium">Handles Saved</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dailyStats.map((stat) => {
                                            const { day, date } = formatDate(stat.date);
                                            return (
                                                <tr key={stat.date} className="border-b border-[#2A2A2A]/50 hover:bg-[#2A2A2A]/30 transition-colors">
                                                    <td className="py-3 px-4 text-[#F5F5F5] font-medium">{day}</td>
                                                    <td className="py-3 px-4 text-[#808080]">{date}</td>
                                                    <td className="py-3 px-4 text-right">
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-medium bg-[#0A66C2]/20 text-[#0A66C2]">
                                                            {stat.count.toLocaleString()}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#2A2A2A]">
                                    <span className="text-[#808080] text-sm">
                                        Page {dailyStatsPage} of {totalPages}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setDailyStatsPage(p => Math.max(1, p - 1))}
                                            disabled={dailyStatsPage === 1}
                                            className="p-2 text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <ChevronLeft className="w-5 h-5" />
                                        </button>
                                        <button
                                            onClick={() => setDailyStatsPage(p => Math.min(totalPages, p + 1))}
                                            disabled={dailyStatsPage === totalPages}
                                            className="p-2 text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <ChevronRight className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Clear Confirmation Modal */}
                {showClearConfirm && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                        <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6 max-w-md w-full mx-4">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-[#F44336]/20 rounded-full flex items-center justify-center">
                                    <AlertTriangle className="w-5 h-5 text-[#F44336]" />
                                </div>
                                <h3 className="text-lg font-medium text-[#F5F5F5]">Clear All Handles?</h3>
                            </div>

                            <p className="text-[#808080] mb-6">
                                This will permanently delete all {handleCount.toLocaleString()} saved handles.
                                This action cannot be undone.
                            </p>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowClearConfirm(false)}
                                    disabled={isClearing}
                                    className="flex-1 px-4 py-2 bg-[#2A2A2A] text-[#F5F5F5] rounded-lg hover:bg-[#3A3A3A] transition-colors disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleClearAll}
                                    disabled={isClearing}
                                    className="flex-1 px-4 py-2 bg-[#F44336] text-white rounded-lg hover:bg-[#F44336]/90 transition-colors disabled:opacity-50"
                                >
                                    {isClearing ? 'Clearing...' : 'Clear All'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LinkedInDedupeTool;

