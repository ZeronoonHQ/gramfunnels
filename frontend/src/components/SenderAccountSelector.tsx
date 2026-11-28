import React, { useState, useEffect } from 'react';
import { Loader2, CheckCircle, AlertCircle, Plus, Activity } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../contexts/ToastContext';

interface SenderAccount {
  id: string;
  username: string; // from social_accounts
  unipile_account_id: string;
  status: string; // 'active' | 'paused' | 'suspended' | 'error' | 'pending'
  outreach_health_score: number; // renamed from health_score
  connection_count_today: number;
  daily_connection_limit: number;
  message_count_today: number;
  daily_message_limit: number;
  profile_verified: boolean; // renamed from is_verified
}

interface SenderAccountSelectorProps {
  selectedAccountId: string | null;
  onChange: (accountId: string | null) => void;
  onConnectNew?: () => void;
}

export default function SenderAccountSelector({
  selectedAccountId,
  onChange,
  onConnectNew
}: SenderAccountSelectorProps) {
  const [accounts, setAccounts] = useState<SenderAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const { error: showErrorToast } = useToast();

  useEffect(() => {
    fetchSenderAccounts();
  }, []);

  const fetchSenderAccounts = async () => {
    try {
      setLoading(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';

      const response = await fetch(`${apiBaseUrl}/linkedin-intent/sender-accounts`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch sender accounts');
      }

      const data = await response.json();
      setAccounts(data.accounts || []);

    } catch (error: any) {
      console.error('Error fetching sender accounts:', error);
      showErrorToast(error.message || 'Failed to load sender accounts');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'text-green-500';
      case 'paused':
        return 'text-yellow-500';
      case 'suspended':
      case 'error':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  const getHealthColor = (healthScore: number) => {
    if (healthScore >= 90) return 'text-green-500';
    if (healthScore >= 70) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getHealthLabel = (healthScore: number) => {
    if (healthScore >= 90) return 'Excellent';
    if (healthScore >= 70) return 'Good';
    if (healthScore >= 50) return 'Fair';
    return 'Poor';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 text-[#0D47A1] animate-spin" />
        <span className="ml-2 text-[#B0B0B0]">Loading sender accounts...</span>
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-[#FFA500] mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">No Sender Accounts Found</h3>
          <p className="text-sm text-[#808080] mb-4">
            You need to connect a LinkedIn account to enable outreach
          </p>
          {onConnectNew && (
            <button
              onClick={onConnectNew}
              className="inline-flex items-center px-4 py-2 bg-[#0D47A1] hover:bg-[#1565C0] text-white rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Connect LinkedIn Account
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <label className="block text-sm font-medium text-[#F5F5F5]">
          Select LinkedIn Account for Outreach <span className="text-[#D32F2F]">*</span>
        </label>
        {onConnectNew && (
          <button
            onClick={onConnectNew}
            className="text-sm text-[#0D47A1] hover:text-[#1565C0] flex items-center"
          >
            <Plus className="w-4 h-4 mr-1" />
            Connect New Account
          </button>
        )}
      </div>

      <div className="space-y-3">
        {accounts.map((account) => {
          const isSelected = account.id === selectedAccountId;
          const isAvailable = account.status === 'active';
          const usagePercentage = (account.connection_count_today / account.daily_connection_limit) * 100;

          return (
            <div
              key={account.id}
              onClick={() => isAvailable && onChange(account.id)}
              className={`
                relative bg-[#1A1A1A] border-2 rounded-xl p-4 transition-all duration-200 cursor-pointer
                ${isSelected ? 'border-[#0D47A1] bg-[#0D47A1]/10' : 'border-[#2A2A2A] hover:border-[#3A3A3A]'}
                ${!isAvailable ? 'opacity-50 cursor-not-allowed' : ''}
              `}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <h4 className="text-base font-semibold text-[#F5F5F5]">
                      {account.username}
                    </h4>
                    {isSelected && (
                      <CheckCircle className="w-5 h-5 text-[#0D47A1]" />
                    )}
                    {account.profile_verified && (
                      <span className="text-xs bg-green-500/20 text-green-500 px-2 py-0.5 rounded-full">
                        Verified
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {/* Status */}
                    <div>
                      <span className="text-[#808080]">Status: </span>
                      <span className={`font-medium capitalize ${getStatusColor(account.status)}`}>
                        {account.status}
                      </span>
                    </div>

                    {/* Health Score */}
                    <div>
                      <span className="text-[#808080]">Health: </span>
                      <span className={`font-medium ${getHealthColor(account.outreach_health_score || 100)}`}>
                        {account.outreach_health_score || 100}/100 ({getHealthLabel(account.outreach_health_score || 100)})
                      </span>
                    </div>

                    {/* Daily Usage */}
                    <div className="col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[#808080]">Daily Connections</span>
                        <span className="text-[#F5F5F5] font-medium">
                          {account.connection_count_today}/{account.daily_connection_limit}
                        </span>
                      </div>
                      <div className="w-full bg-[#2A2A2A] rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all ${
                            usagePercentage >= 90 ? 'bg-red-500' :
                            usagePercentage >= 70 ? 'bg-yellow-500' :
                            'bg-green-500'
                          }`}
                          style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Health Indicator Icon */}
                <div className="ml-4">
                  <Activity className={`w-6 h-6 ${getHealthColor(account.outreach_health_score || 100)}`} />
                </div>
              </div>

              {/* Warning if account is not active */}
              {!isAvailable && (
                <div className="mt-3 text-xs text-[#FFA500] bg-[#FFA500]/10 px-3 py-2 rounded-lg">
                  This account is currently {account.status} and cannot be used for outreach
                </div>
              )}

              {/* Warning if daily limit reached */}
              {isAvailable && account.connection_count_today >= account.daily_connection_limit && (
                <div className="mt-3 text-xs text-[#FFA500] bg-[#FFA500]/10 px-3 py-2 rounded-lg">
                  Daily connection limit reached. Resets at midnight UTC.
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-sm text-[#808080] mt-4">
        Select an active LinkedIn account to use for sending connection requests. The account's health score and daily limits ensure safe, LinkedIn-compliant outreach.
      </p>
    </div>
  );
}
