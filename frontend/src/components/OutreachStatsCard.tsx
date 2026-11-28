import React, { useState, useEffect } from 'react';
import { Send, CheckCircle, Clock, XCircle, TrendingUp, Activity, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface OutreachStats {
  connections_sent: number;
  connections_pending: number;
  connections_accepted: number;
  connections_rejected: number;
  acceptance_rate: number;
}

interface OutreachStatsCardProps {
  campaignId: string;
  enableOutreach: boolean;
  senderAccountId?: string | null;
}

export default function OutreachStatsCard({
  campaignId,
  enableOutreach,
  senderAccountId
}: OutreachStatsCardProps) {
  const [stats, setStats] = useState<OutreachStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (enableOutreach && campaignId) {
      fetchOutreachStats();
    } else {
      setLoading(false);
    }
  }, [campaignId, enableOutreach]);

  const fetchOutreachStats = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';

      const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/outreach-stats`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch outreach stats');
      }

      const data = await response.json();
      setStats(data.stats);

    } catch (error: any) {
      console.error('Error fetching outreach stats:', error);
      setError(error.message || 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  };

  if (!enableOutreach) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="text-center py-8">
          <Send className="w-12 h-12 text-[#808080] mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">Outreach Disabled</h3>
          <p className="text-sm text-[#808080]">
            Enable outreach in campaign settings to automatically connect with qualified leads
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="text-center py-8">
          <XCircle className="w-12 h-12 text-[#D32F2F] mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-[#F5F5F5] mb-2">Error Loading Stats</h3>
          <p className="text-sm text-[#808080]">{error}</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return null;
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat().format(num);
  };

  const getAcceptanceColor = (rate: number) => {
    if (rate >= 25) return 'text-green-500';
    if (rate >= 15) return 'text-yellow-500';
    return 'text-[#808080]';
  };

  return (
    <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-[#2A2A2A]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-[#F5F5F5]">Outreach Performance</h3>
            <p className="text-sm text-[#808080] mt-1">LinkedIn connection request stats</p>
          </div>
          <Activity className="w-8 h-8 text-[#0D47A1]" />
        </div>
      </div>

      {/* Stats Grid */}
      <div className="p-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Connections Sent */}
        <div className="bg-[#0D47A1]/10 border border-[#0D47A1]/30 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Send className="w-5 h-5 text-[#0D47A1]" />
            <span className="text-xs font-medium text-[#B0B0B0]">Sent</span>
          </div>
          <div className="text-2xl font-bold text-[#F5F5F5]">
            {formatNumber(stats.connections_sent)}
          </div>
        </div>

        {/* Pending Invites */}
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Clock className="w-5 h-5 text-yellow-500" />
            <span className="text-xs font-medium text-[#B0B0B0]">Pending</span>
          </div>
          <div className="text-2xl font-bold text-[#F5F5F5]">
            {formatNumber(stats.connections_pending)}
          </div>
        </div>

        {/* Accepted */}
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="text-xs font-medium text-[#B0B0B0]">Accepted</span>
          </div>
          <div className="text-2xl font-bold text-[#F5F5F5]">
            {formatNumber(stats.connections_accepted)}
          </div>
        </div>

        {/* Acceptance Rate */}
        <div className="bg-[#2A2A2A] border border-[#3A3A3A] rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <TrendingUp className={`w-5 h-5 ${getAcceptanceColor(stats.acceptance_rate)}`} />
            <span className="text-xs font-medium text-[#B0B0B0]">Accept Rate</span>
          </div>
          <div className={`text-2xl font-bold ${getAcceptanceColor(stats.acceptance_rate)}`}>
            {stats.acceptance_rate.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Benchmark Info */}
      {stats.connections_sent > 0 && (
        <div className="p-4 bg-[#0D47A1]/5 border-t border-[#2A2A2A]">
          <p className="text-xs text-[#808080]">
            Industry benchmark: 10-50% acceptance rate.
            {stats.acceptance_rate >= 15 && (
              <span className="text-green-500 font-medium"> Your campaign is performing well!</span>
            )}
            {stats.acceptance_rate < 15 && stats.acceptance_rate >= 10 && (
              <span className="text-yellow-500 font-medium"> Your campaign is on track.</span>
            )}
            {stats.acceptance_rate < 10 && stats.connections_sent >= 20 && (
              <span className="text-[#FFA500] font-medium"> Consider refining your message template.</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
