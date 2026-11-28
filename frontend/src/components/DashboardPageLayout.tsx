import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Settings } from 'lucide-react';
import NotificationDropdown from './NotificationDropdown';
import { NotificationProvider } from '../contexts/NotificationContext';
import { ImpersonationBanner } from './ImpersonationBanner';
import DashboardSidebar from './DashboardSidebar';

interface DashboardPageLayoutProps {
    children: React.ReactNode;
    title?: string;
    subtitle?: string;
    activePage: string;
    setActivePage: (page: string) => void;
    realCampaigns?: any[];
    realLeads?: any[];
    realScrapingCampaigns?: any[];
}

export const DashboardPageLayout: React.FC<DashboardPageLayoutProps> = ({
    children,
    title,
    subtitle,
    activePage,
    setActivePage,
    realCampaigns = [],
    realLeads = [],
    realScrapingCampaigns = [],
}) => {
    const navigate = useNavigate();
    const [showMobileSidebar, setShowMobileSidebar] = useState(false);

    return (
        <NotificationProvider>
            <>
                <ImpersonationBanner />
                <div className="h-screen bg-[#121212] flex fixed inset-0">
                    {/* Sidebar */}
                    <DashboardSidebar
                        activePage={activePage}
                        setActivePage={setActivePage}
                        realCampaigns={realCampaigns}
                        realLeads={realLeads}
                        realScrapingCampaigns={realScrapingCampaigns}
                    />

                    {/* Main Content Container - Floating Panel */}
                    <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                        <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col">
                            {/* Header */}
                            <header className="px-6 py-4 border-b border-[#2A2A2A]">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-3">
                                        <button
                                            className="lg:hidden p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                            onClick={() => setShowMobileSidebar(true)}
                                        >
                                            <Menu className="w-5 h-5 text-[#808080]" />
                                        </button>
                                        {title && (
                                            <div className="hidden lg:block">
                                                <h1 className="text-2xl font-bold text-[#F5F5F5]">{title}</h1>
                                                {subtitle && (
                                                    <p className="text-sm text-[#808080] mt-1">{subtitle}</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3">
                                        <NotificationDropdown />
                                        <button
                                            className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150 hidden sm:block"
                                            onClick={() => navigate('/settings')}
                                        >
                                            <Settings className="w-4 h-4 text-[#808080]" />
                                        </button>
                                    </div>
                                </div>
                            </header>

                            {/* Content */}
                            <div className="px-6 py-6 flex-1 overflow-auto scrollbar-hide">
                                {children}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Mobile Sidebar Overlay */}
                {showMobileSidebar && (
                    <div
                        className="lg:hidden fixed inset-0 bg-black/50 z-40"
                        onClick={() => setShowMobileSidebar(false)}
                    >
                        <div
                            className="w-72 h-full bg-[#121212]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <DashboardSidebar
                                activePage={activePage}
                                setActivePage={setActivePage}
                                realCampaigns={realCampaigns}
                                realLeads={realLeads}
                                realScrapingCampaigns={realScrapingCampaigns}
                            />
                        </div>
                    </div>
                )}
            </>
        </NotificationProvider>
    );
};

export default DashboardPageLayout;
