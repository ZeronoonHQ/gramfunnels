/**
 * MultiAccountDisplay Component
 *
 * Displays the accounts used in a multi-account Infinite Outreach campaign
 * with rotation order, stats, and visual indicators for the next account in rotation.
 *
 * Features:
 * - Shows all accounts in round-robin order
 * - Highlights next account to be used
 * - Displays per-account DM stats
 * - Adapts UI for single vs multiple accounts
 */

import React from 'react';
import { Users, RotateCw, Instagram } from 'lucide-react';

interface AccountStats {
    id: string;
    username: string;
    position: number;
    total_dms_sent: number;
    last_used_at?: string;
}

interface MultiAccountDisplayProps {
    accounts: AccountStats[];
    currentIndex?: number;
    className?: string;
}

const MultiAccountDisplay: React.FC<MultiAccountDisplayProps> = ({
    accounts,
    currentIndex = 0,
    className = ''
}) => {
    if (!accounts || accounts.length === 0) {
        return (
            <div className={`bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4 ${className}`}>
                <div className="text-[#808080] text-sm">No accounts configured</div>
            </div>
        );
    }

    const isSingleAccount = accounts.length === 1;

    // Sort accounts by position
    const sortedAccounts = [...accounts].sort((a, b) => a.position - b.position);

    // Format last used timestamp
    const formatLastUsed = (timestamp?: string) => {
        if (!timestamp) return 'Never';
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
        return `${Math.floor(diffMins / 1440)}d ago`;
    };

    return (
        <div className={`bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-4 ${className}`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4 text-[#0D47A1]" />
                    <span className="text-sm font-semibold text-[#F5F5F5]">
                        {isSingleAccount ? 'Account' : `Accounts (${accounts.length})`}
                    </span>
                </div>
                {!isSingleAccount && (
                    <div className="flex items-center space-x-1.5 text-xs text-[#808080]">
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Round-robin rotation</span>
                    </div>
                )}
            </div>

            {/* Account List */}
            <div className="space-y-2">
                {sortedAccounts.map((account, index) => {
                    const isNext = index === currentIndex;

                    return (
                        <div
                            key={account.id}
                            className={`flex items-center justify-between p-3 rounded-lg transition-all ${isNext
                                    ? 'bg-[#0D47A1]/10 border border-[#0D47A1] shadow-sm'
                                    : 'bg-[#121212] border border-[#2A2A2A]'
                                }`}
                        >
                            {/* Left: Position & Account Info */}
                            <div className="flex items-center space-x-3">
                                {/* Position Badge */}
                                <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${isNext
                                            ? 'bg-[#0D47A1] text-white'
                                            : 'bg-[#2A2A2A] text-[#808080]'
                                        }`}
                                >
                                    {index + 1}
                                </div>

                                {/* Account Details */}
                                <div>
                                    <div className="flex items-center space-x-1.5">
                                        <Instagram className="w-3.5 h-3.5 text-[#808080]" />
                                        <span className="text-sm font-medium text-[#F5F5F5]">
                                            @{account.username}
                                        </span>
                                    </div>
                                    <div className="flex items-center space-x-3 mt-0.5">
                                        <span className="text-xs text-[#808080]">
                                            {account.total_dms_sent} DM{account.total_dms_sent !== 1 ? 's' : ''} sent
                                        </span>
                                        {account.last_used_at && (
                                            <>
                                                <span className="text-[#2A2A2A]">•</span>
                                                <span className="text-xs text-[#808080]">
                                                    Last used {formatLastUsed(account.last_used_at)}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Right: Next Badge */}
                            {isNext && (
                                <div className="flex items-center space-x-2">
                                    <div className="text-xs text-[#0D47A1] font-semibold px-2 py-1 bg-[#0D47A1]/10 rounded-md">
                                        Next
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Footer Info */}
            {!isSingleAccount && (
                <div className="mt-4 pt-4 border-t border-[#2A2A2A]">
                    <div className="flex items-start space-x-2 text-xs text-[#808080]">
                        <div className="w-4 h-4 flex-shrink-0 mt-0.5">
                            <svg
                                className="w-full h-full"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                            </svg>
                        </div>
                        <p className="leading-relaxed">
                            DMs are distributed evenly across all accounts in sequential order.
                            Each account sends DMs in rotation to avoid hitting rate limits.
                        </p>
                    </div>
                </div>
            )}

            {/* Single Account Note */}
            {isSingleAccount && (
                <div className="mt-3 pt-3 border-t border-[#2A2A2A]">
                    <p className="text-xs text-[#808080]">
                        This campaign uses a single account. Add more accounts to enable round-robin distribution.
                    </p>
                </div>
            )}
        </div>
    );
};

export default MultiAccountDisplay;
