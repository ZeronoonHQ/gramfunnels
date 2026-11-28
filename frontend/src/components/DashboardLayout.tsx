import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Menu } from 'lucide-react';
import NotificationDropdown from './NotificationDropdown';
import { NotificationProvider } from '../contexts/NotificationContext';
import { ImpersonationBanner } from './ImpersonationBanner';

interface DashboardLayoutProps {
    children: React.ReactNode;
    title?: string;
    subtitle?: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
    children,
    title,
    subtitle
}) => {
    const navigate = useNavigate();

    return (
        <NotificationProvider>
            <>
            <ImpersonationBanner />
            <div className="min-h-screen bg-[#121212]">
                {/* Header */}
                <header className="bg-[#1E1E1E] border-b border-[#2A2A2A] sticky top-0 z-10">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center justify-between h-16">
                            <div className="flex items-center space-x-4">
                                <button
                                    onClick={() => navigate('/dashboard')}
                                    className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                                >
                                    <img className="w-8 h-8" src="/logo.png" alt="GramFunnels" />
                                </button>
                                {title && (
                                    <div>
                                        <h1 className="text-xl font-bold text-[#F5F5F5]">{title}</h1>
                                        {subtitle && (
                                            <p className="text-sm text-[#808080]">{subtitle}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center space-x-3">
                                <NotificationDropdown />
                                <button
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                                    onClick={() => navigate('/settings')}
                                >
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                </button>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    {children}
                </main>
            </div>
            </>
        </NotificationProvider>
    );
};

export default DashboardLayout;
