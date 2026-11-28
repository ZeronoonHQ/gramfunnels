import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Check, X, AlertCircle, Users } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';

interface SocialAccount {
    id: string;
    username: string;
    status: string;
    outreach_health_score: number;
    connection_count_today: number;
    daily_connection_limit: number;
    cooldown_until: string | null;
}

interface CampaignAccount {
    id: string;
    campaign_id: string;
    sender_account_id: string;
    daily_connection_limit: number;
    is_active: boolean;
    sent_today_count: number;
    last_used_at: string | null;
    social_accounts: SocialAccount;
}

interface Props {
    campaignId: string;
    onAccountsChanged?: () => void;
}

export const CampaignSenderAccountsManager: React.FC<Props> = ({ campaignId, onAccountsChanged }) => {
    const toast = useToast();
    const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
    const [campaignAccounts, setCampaignAccounts] = useState<CampaignAccount[]>([]);
    const [availableAccounts, setAvailableAccounts] = useState<SocialAccount[]>([]);
    const [showAddModal, setShowAddModal] = useState(false);
    const [selectedAccountId, setSelectedAccountId] = useState('');
    const [dailyLimit, setDailyLimit] = useState(20);
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(true);
    const [editingLimitId, setEditingLimitId] = useState<string | null>(null);
    const [editingLimitValue, setEditingLimitValue] = useState(20);

    useEffect(() => {
        fetchData();
    }, [campaignId]);

    const getAuthHeaders = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        return {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };
    };

    const fetchData = async () => {
        setInitialLoading(true);
        await Promise.all([fetchCampaignAccounts(), fetchAvailableAccounts()]);
        setInitialLoading(false);
    };

    const fetchCampaignAccounts = async () => {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sender-accounts`, {
                credentials: 'include',
                headers
            });

            if (!response.ok) {
                throw new Error('Failed to fetch');
            }

            const data = await response.json();
            if (data.success) {
                setCampaignAccounts(data.accounts || []);
            }
        } catch (error) {
            console.error('Error fetching campaign accounts:', error);
            // Only show error if not initial load
            if (!initialLoading) {
                toast.error('Failed to load sender accounts');
            }
        }
    };

    const fetchAvailableAccounts = async () => {
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/sender-accounts`, {
                credentials: 'include',
                headers
            });

            if (!response.ok) {
                return;
            }

            const data = await response.json();
            setAvailableAccounts(data.accounts || []);
        } catch (error) {
            console.error('Error fetching available accounts:', error);
        }
    };

    const handleAddAccount = async () => {
        if (!selectedAccountId) {
            toast.error('Please select an account');
            return;
        }

        if (dailyLimit < 5 || dailyLimit > 100) {
            toast.error('Daily limit must be between 5 and 100');
            return;
        }

        setLoading(true);
        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sender-accounts`, {
                method: 'POST',
                headers,
                credentials: 'include',
                body: JSON.stringify({
                    sender_account_id: selectedAccountId,
                    daily_connection_limit: dailyLimit
                })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                toast.success('Account added successfully');
                setShowAddModal(false);
                setSelectedAccountId('');
                setDailyLimit(20);
                fetchCampaignAccounts();
                onAccountsChanged?.();
            } else {
                toast.error(data.error || 'Failed to add account');
            }
        } catch (error) {
            console.error('Error adding account:', error);
            toast.error('Failed to add account');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateLimit = async (accountId: string, newLimit: number) => {
        if (newLimit < 5 || newLimit > 100) {
            toast.error('Daily limit must be between 5 and 100');
            return;
        }

        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sender-accounts/${accountId}`, {
                method: 'PATCH',
                headers,
                credentials: 'include',
                body: JSON.stringify({ daily_connection_limit: newLimit })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                toast.success('Limit updated');
                fetchCampaignAccounts();
                setEditingLimitId(null);
            } else {
                toast.error(data.error || 'Failed to update limit');
            }
        } catch (error) {
            console.error('Error updating limit:', error);
            toast.error('Failed to update limit');
        }
    };

    const handleRemoveAccount = async (accountId: string) => {
        if (campaignAccounts.length === 1) {
            toast.error('Cannot remove the last account');
            return;
        }

        if (!confirm('Are you sure you want to remove this account from the campaign?')) {
            return;
        }

        try {
            const headers = await getAuthHeaders();
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sender-accounts/${accountId}`, {
                method: 'DELETE',
                credentials: 'include',
                headers
            });

            const data = await response.json();

            if (response.ok && data.success) {
                toast.success('Account removed');
                fetchCampaignAccounts();
                onAccountsChanged?.();
            } else {
                toast.error(data.error || 'Failed to remove account');
            }
        } catch (error) {
            console.error('Error removing account:', error);
            toast.error('Failed to remove account');
        }
    };

    const getHealthColor = (score: number): string => {
        if (score >= 80) return '#10B981';
        if (score >= 60) return '#F59E0B';
        return '#EF4444';
    };

    const availableAccountsForAdd = availableAccounts.filter(
        acc => !campaignAccounts.find(ca => ca.sender_account_id === acc.id)
    );

    if (initialLoading) {
        return (
            <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] p-6">
                <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0D47A1]"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] p-6">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                    <Users className="w-5 h-5 text-[#0D47A1]" />
                    <h3 className="text-lg font-semibold text-[#F5F5F5]">
                        Sender Accounts ({campaignAccounts.length})
                    </h3>
                </div>
                <button
                    onClick={() => setShowAddModal(true)}
                    className="flex items-center space-x-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Account</span>
                </button>
            </div>

            {campaignAccounts.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-[#2A2A2A] rounded-xl">
                    <AlertCircle className="w-12 h-12 text-[#808080] mx-auto mb-3 opacity-50" />
                    <p className="text-[#B0B0B0] mb-4">No sender accounts configured</p>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="text-[#0D47A1] hover:text-[#1976D2] text-sm font-medium"
                    >
                        Add your first account →
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    {campaignAccounts.map(ca => {
                        const account = ca.social_accounts;
                        const usagePercentage = (ca.sent_today_count / ca.daily_connection_limit) * 100;

                        return (
                            <div key={ca.id} className="bg-[#121212] rounded-lg border border-[#2A2A2A] p-4 hover:border-[#0D47A1]/30 transition-colors">
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex-1">
                                        <div className="flex items-center space-x-3 mb-2">
                                            <h4 className="text-[#F5F5F5] font-medium">{account.username}</h4>
                                            <span
                                                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium"
                                                style={{
                                                    backgroundColor: `${getHealthColor(account.outreach_health_score)}20`,
                                                    color: getHealthColor(account.outreach_health_score)
                                                }}
                                            >
                                                Health: {account.outreach_health_score}/100
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleRemoveAccount(ca.sender_account_id)}
                                        className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors text-[#D32F2F]"
                                        title="Remove account"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs text-[#808080] mb-1">Campaign Limit</div>
                                        {editingLimitId === ca.id ? (
                                            <div className="flex items-center space-x-1">
                                                <input
                                                    type="number"
                                                    className="w-16 bg-[#1E1E1E] border border-[#2A2A2A] rounded px-2 py-1 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                                    value={editingLimitValue}
                                                    onChange={(e) => setEditingLimitValue(parseInt(e.target.value))}
                                                    min={5}
                                                    max={100}
                                                />
                                                <button
                                                    onClick={() => handleUpdateLimit(ca.sender_account_id, editingLimitValue)}
                                                    className="p-1 hover:bg-[#2A2A2A] rounded"
                                                >
                                                    <Check className="w-4 h-4 text-[#00C853]" />
                                                </button>
                                                <button
                                                    onClick={() => setEditingLimitId(null)}
                                                    className="p-1 hover:bg-[#2A2A2A] rounded"
                                                >
                                                    <X className="w-4 h-4 text-[#D32F2F]" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center space-x-2">
                                                <span className="text-sm font-medium text-[#F5F5F5]">{ca.daily_connection_limit}/day</span>
                                                <button
                                                    onClick={() => {
                                                        setEditingLimitId(ca.id);
                                                        setEditingLimitValue(ca.daily_connection_limit);
                                                    }}
                                                    className="text-[#808080] hover:text-[#F5F5F5] text-xs"
                                                >
                                                    Edit
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <div>
                                        <div className="text-xs text-[#808080] mb-1">Sent Today</div>
                                        <div className="text-sm font-medium text-[#F5F5F5]">
                                            {ca.sent_today_count}/{ca.daily_connection_limit}
                                        </div>
                                        <div className="w-full bg-[#2A2A2A] rounded-full h-1.5 mt-1">
                                            <div
                                                className="bg-gradient-to-r from-[#0D47A1] to-[#1976D2] h-1.5 rounded-full transition-all"
                                                style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-xs text-[#808080] mb-1">Global Usage</div>
                                        <div className="text-sm font-medium text-[#F5F5F5]">
                                            {account.connection_count_today}/{account.daily_connection_limit}
                                        </div>
                                    </div>
                                </div>

                                {ca.last_used_at && (
                                    <div className="mt-3 pt-3 border-t border-[#2A2A2A]">
                                        <span className="text-xs text-[#808080]">
                                            Last used: {new Date(ca.last_used_at).toLocaleString()}
                                        </span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add Account Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] max-w-md w-full p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-semibold text-[#F5F5F5]">Add Sender Account</h3>
                            <button
                                onClick={() => setShowAddModal(false)}
                                className="p-1 hover:bg-[#2A2A2A] rounded transition-colors"
                            >
                                <X className="w-5 h-5 text-[#808080]" />
                            </button>
                        </div>

                        {availableAccountsForAdd.length === 0 ? (
                            <div className="text-center py-8">
                                <AlertCircle className="w-12 h-12 text-[#808080] mx-auto mb-3 opacity-50" />
                                <p className="text-[#B0B0B0]">All available LinkedIn accounts have been added.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Select Account
                                    </label>
                                    <select
                                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1]"
                                        value={selectedAccountId}
                                        onChange={(e) => setSelectedAccountId(e.target.value)}
                                    >
                                        <option value="">Choose an account...</option>
                                        {availableAccountsForAdd.map(account => (
                                            <option key={account.id} value={account.id}>
                                                {account.username} (Health: {account.outreach_health_score}/100)
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                        Daily Connection Limit
                                    </label>
                                    <input
                                        type="number"
                                        className="w-full bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] text-sm focus:outline-none focus:border-[#0D47A1]"
                                        value={dailyLimit}
                                        onChange={(e) => setDailyLimit(parseInt(e.target.value))}
                                        min={5}
                                        max={100}
                                    />
                                    <p className="text-xs text-[#808080] mt-1">
                                        Connections per day for this campaign (5-100)
                                    </p>
                                </div>

                                <div className="flex space-x-3 pt-4">
                                    <button
                                        onClick={handleAddAccount}
                                        disabled={loading || !selectedAccountId}
                                        className="flex-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {loading ? 'Adding...' : 'Add Account'}
                                    </button>
                                    <button
                                        onClick={() => setShowAddModal(false)}
                                        className="px-4 py-2 text-[#B0B0B0] hover:text-[#F5F5F5] hover:bg-[#2A2A2A] rounded-lg text-sm font-medium transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
