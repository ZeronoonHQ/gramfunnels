import React, { useState, useEffect } from 'react';
import { MessageSquare, Zap, ArrowRight } from 'lucide-react';
import { getTrialDMStatus, type TrialDMStatus } from '../utils/accountLimits';
import { useNavigate } from 'react-router-dom';

interface TrialDMIndicatorProps {
    compact?: boolean;
    showUpgradeButton?: boolean;
}

const TrialDMIndicator: React.FC<TrialDMIndicatorProps> = ({
                                                               compact = false,
                                                               showUpgradeButton = true
                                                           }) => {
    const navigate = useNavigate();
    const [trialStatus, setTrialStatus] = useState<TrialDMStatus | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadTrialStatus();
    }, []);

    const loadTrialStatus = async () => {
        try {
            const status = await getTrialDMStatus();
            setTrialStatus(status);
        } catch (error) {
            console.error('Failed to load trial status:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="animate-pulse bg-[#2A2A2A] rounded-lg h-20" />
        );
    }

    // Don't show for paid users
    // if (!trialStatus || !trialStatus.isTrialUser) {
    //     return null;
    // }

    if (!trialStatus) return null;

    const dmsRemaining = trialStatus.trialDmsRemaining ?? 0;
    const percentage = (dmsRemaining / 50) * 100;
    const isLow = dmsRemaining <= 20 && dmsRemaining > 0;
    const isEmpty = dmsRemaining === 0;

    if (compact) {
        return (
            <div
                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                    isEmpty
                        ? 'bg-[#D32F2F]/10 border-[#D32F2F] hover:bg-[#D32F2F]/20'
                        : isLow
                            ? 'bg-[#FF9800]/10 border-[#FF9800] hover:bg-[#FF9800]/20'
                            : 'bg-[#0D47A1]/10 border-[#0D47A1] hover:bg-[#0D47A1]/20'
                }`}
                onClick={() => navigate('/billing')}
            >
                <div className="flex items-center space-x-2">
                    <MessageSquare className={`w-4 h-4 ${
                        isEmpty ? 'text-[#D32F2F]' : isLow ? 'text-[#FF9800]' : 'text-[#0D47A1]'
                    }`} />
                    <span className="text-sm font-medium text-[#F5F5F5]">
                        {dmsRemaining} / 50 DMs
                    </span>
                </div>
                {isEmpty && (
                    <span className="text-xs text-[#D32F2F] font-medium">Upgrade</span>
                )}
            </div>
        );
    }

    return (
        <div
            className="bg-gradient-to-br from-[#1A1A1A] to-[#121212] rounded-lg p-2.5 border border-[#2A2A2A] cursor-pointer hover:border-[#3A3A3A] transition-all shadow-lg"
            onClick={() => navigate('/billing')}
        >
            {/* Header */}
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${
                        isEmpty ? 'bg-[#EF4444]' : isLow ? 'bg-[#FF9800]' : 'bg-[#0D47A1]'
                    }`} />
                    <span className="text-[10px] font-semibold text-[#A0A0A0] uppercase tracking-wider">
                        Trial Status
                    </span>
                </div>
                {isEmpty && (
                    <span className="text-[8px] font-bold text-[#EF4444] uppercase tracking-widest bg-[#EF4444]/10 px-1.5 py-0.5 rounded">
                        Depleted
                    </span>
                )}
            </div>

            {/* Main Content */}
            <div className="flex items-end justify-between mb-2">
                <div>
                    <div className="flex items-baseline space-x-1">
                        <span className="text-xl font-bold text-[#F5F5F5] tabular-nums">
                            {dmsRemaining}
                        </span>
                        <span className="text-xs text-[#6B7280] font-medium">
                            / 50
                        </span>
                    </div>
                    <div className="text-[10px] text-[#6B7280] font-medium">
                        {isEmpty ? 'Credits Depleted' : 'Messages Available'}
                    </div>
                </div>
                <MessageSquare className={`w-4 h-4 ${
                    isEmpty ? 'text-[#EF4444]' : isLow ? 'text-[#FF9800]' : 'text-[#0D47A1]'
                }`} />
            </div>

            {/* Progress Bar */}
            <div className="relative mb-2">
                <div className="w-full h-1 bg-[#1F1F1F] rounded-full overflow-hidden">
                    <div
                        className={`h-full transition-all duration-700 ease-out ${
                            isEmpty
                                ? 'bg-gradient-to-r from-[#DC2626] to-[#EF4444]'
                                : isLow
                                    ? 'bg-gradient-to-r from-[#D97706] to-[#FF9800]'
                                    : 'bg-gradient-to-r from-[#0D47A1] to-[#1976D2]'
                        }`}
                        style={{ width: `${percentage}%` }}
                    />
                </div>
                {/* Subtle glow effect under progress bar */}
                <div
                    className={`absolute -bottom-0.5 left-0 h-1.5 blur-sm transition-all duration-700 ${
                        isEmpty
                            ? 'bg-[#EF4444]/20'
                            : isLow
                                ? 'bg-[#FF9800]/20'
                                : 'bg-[#0D47A1]/30'
                    }`}
                    style={{ width: `${percentage}%` }}
                />
            </div>

            {/* Upgrade CTA */}
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    navigate('/billing');
                }}
                className="w-full flex items-center justify-center space-x-1 py-1.5 rounded bg-[#2A2A2A] hover:bg-[#3A3A3A] transition-colors group"
            >
                <span className="text-[9px] font-semibold text-[#E5E7EB] uppercase tracking-wider">
                    {isEmpty ? 'Upgrade Now' : 'View Plans'}
                </span>
                <ArrowRight className="w-2.5 h-2.5 text-[#9CA3AF] group-hover:text-[#E5E7EB] transition-colors" />
            </button>
        </div>
    );

};



export default TrialDMIndicator;
