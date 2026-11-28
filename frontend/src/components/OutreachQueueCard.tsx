import React, { useState, useEffect } from 'react';
import { Send, Clock, CheckCircle, AlertCircle, Loader2, Play, Edit2, Check, X, Pause, Globe, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../contexts/ToastContext';

interface OutreachQueueCardProps {
  campaignId: string;
  enableOutreach: boolean;
}

interface QueueStats {
  waiting: number;
  active: number;
  delayed: number;
  total: number;
}

interface SchedulerStats {
  isRunning: boolean;
  lastRun: string | null;
  lastSuccess: string | null;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
}

interface SendWindow {
  start: string;
  end: string;
  timezone: string;
}

interface MessageStats {
  ready: number;
  pending: number;
  skipped: number;
}

interface QueueData {
  queueStats: QueueStats;
  globalQueueStats: QueueStats;
  schedulerStats: SchedulerStats;
  leadsReady: number;
  messageStats: MessageStats;
  outreachEnabled: boolean;
  campaignStatus: string;
  campaignDailyLimit: number;
  sentTodayForCampaign: number;
  sendWindow: SendWindow;
  schedulerIntervalMin: number;
  batchSize: number;
  avgMinPerRequest: number;
}

interface TimeWindowStatus {
  withinWindow: boolean;
  timezone: string;
  startTime: string;
  endTime: string;
  senderAccount: string;
}

const COMMON_TIMEZONES = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'US Eastern (ET)' },
  { value: 'America/Chicago', label: 'US Central (CT)' },
  { value: 'America/Denver', label: 'US Mountain (MT)' },
  { value: 'America/Los_Angeles', label: 'US Pacific (PT)' },
  { value: 'America/Sao_Paulo', label: 'Brazil (BRT)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
  { value: 'Europe/Amsterdam', label: 'Amsterdam (CET/CEST)' },
  { value: 'Europe/Madrid', label: 'Madrid (CET/CEST)' },
  { value: 'Europe/Rome', label: 'Rome (CET/CEST)' },
  { value: 'Europe/Warsaw', label: 'Warsaw (CET/CEST)' },
  { value: 'Europe/Moscow', label: 'Moscow (MSK)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'China (CST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
];

export default function OutreachQueueCard({ campaignId, enableOutreach }: OutreachQueueCardProps) {
  const [queueData, setQueueData] = useState<QueueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [showTimeWindowWarning, setShowTimeWindowWarning] = useState(false);
  const [timeWindowStatus, setTimeWindowStatus] = useState<TimeWindowStatus | null>(null);
  // Daily limit editing
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);
  // Pause / resume
  const [pausing, setPausing] = useState(false);
  const [resuming, setResuming] = useState(false);
  // Send window editing
  const [editingWindow, setEditingWindow] = useState(false);
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [windowTimezone, setWindowTimezone] = useState('');
  const [savingWindow, setSavingWindow] = useState(false);
  // Scheduler status collapsible
  const [showSchedulerStatus, setShowSchedulerStatus] = useState(false);
  const { success: showSuccess, error: showError } = useToast();

  const fetchQueueStatus = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/outreach-queue-status`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to fetch queue status' }));
        throw new Error(errorData.error || 'Failed to fetch queue status');
      }

      const result = await response.json();
      setQueueData(result.data);
    } catch (error: any) {
      console.error('Error fetching queue status:', error);
      showError(error.message || 'Failed to fetch queue status');
    } finally {
      setLoading(false);
    }
  };

  const checkTimeWindow = async (): Promise<TimeWindowStatus | null> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/time-window-status`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!response.ok) {
        return null;
      }

      return await response.json();
    } catch (error) {
      console.error('Error checking time window:', error);
      return null;
    }
  };

  const handleTriggerClick = async () => {
    const status = await checkTimeWindow();

    if (status && !status.withinWindow) {
      setTimeWindowStatus(status);
      setShowTimeWindowWarning(true);
    } else {
      await executeTrigger(false);
    }
  };

  const executeTrigger = async (bypassTimeWindow: boolean) => {
    try {
      setTriggering(true);
      setShowTimeWindowWarning(false);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/trigger-outreach-now`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ bypassTimeWindow })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to trigger outreach' }));
        throw new Error(errorData.error || 'Failed to trigger outreach');
      }

      showSuccess('Outreach triggered successfully!');

      // Refresh status after a short delay
      setTimeout(() => {
        fetchQueueStatus();
      }, 2000);

    } catch (error: any) {
      console.error('Error triggering outreach:', error);
      showError(error.message || 'Failed to trigger outreach');
    } finally {
      setTriggering(false);
    }
  };

  const saveDailyLimit = async () => {
    const val = parseInt(limitInput, 10);
    if (isNaN(val) || val < 1 || val > 100) {
      showError('Daily limit must be between 1 and 100');
      return;
    }
    try {
      setSavingLimit(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({
          outreach_config: { ...(queueData ? {} : {}), daily_connection_limit: val }
        })
      });
      if (!res.ok) throw new Error('Failed to save');
      showSuccess('Daily limit updated');
      setEditingLimit(false);
      fetchQueueStatus();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to save daily limit');
    } finally {
      setSavingLimit(false);
    }
  };

  const pauseOutreach = async () => {
    try {
      setPausing(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/pause-outreach`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      if (!res.ok) throw new Error('Failed to pause outreach');
      const data = await res.json();
      showSuccess(`Outreach paused${data.jobsRemoved > 0 ? ` — ${data.jobsRemoved} queued job${data.jobsRemoved !== 1 ? 's' : ''} cancelled` : ''}`);
      fetchQueueStatus();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to pause outreach');
    } finally {
      setPausing(false);
    }
  };

  const resumeOutreach = async () => {
    try {
      setResuming(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/resume-outreach`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      if (!res.ok) throw new Error('Failed to resume outreach');
      showSuccess('Outreach resumed');
      fetchQueueStatus();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to resume outreach');
    } finally {
      setResuming(false);
    }
  };

  const openWindowEditor = () => {
    setWindowStart(queueData?.sendWindow.start.slice(0, 5) ?? '09:00');
    setWindowEnd(queueData?.sendWindow.end.slice(0, 5) ?? '18:00');
    setWindowTimezone(queueData?.sendWindow.timezone ?? 'UTC');
    setEditingWindow(true);
  };

  const saveWindow = async () => {
    try {
      setSavingWindow(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/send-window`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({
          send_window_start: windowStart,
          send_window_end: windowEnd,
          outreach_timezone: windowTimezone
        })
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to save');
      }
      showSuccess('Send window updated');
      setEditingWindow(false);
      fetchQueueStatus();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to save send window');
    } finally {
      setSavingWindow(false);
    }
  };

  useEffect(() => {
    fetchQueueStatus();

    // Auto-refresh every 5 seconds if jobs are active or scheduler is running
    const interval = setInterval(() => {
      if (queueData?.queueStats.active > 0 || queueData?.schedulerStats.isRunning) {
        fetchQueueStatus();
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [campaignId, queueData?.queueStats.active, queueData?.schedulerStats.isRunning]);

  if (loading) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
        </div>
      </div>
    );
  }

  // Outreach was never configured on this campaign
  if (!enableOutreach) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-6 h-6 text-[#808080] flex-shrink-0" />
          <div>
            <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">Outreach Queue Disabled</h3>
            <p className="text-sm text-[#808080]">Enable outreach in campaign settings to use this feature</p>
          </div>
        </div>
      </div>
    );
  }

  // Outreach configured but currently paused
  if (!queueData?.outreachEnabled) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-orange-500/20 p-2 rounded-lg">
              <Pause className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#F5F5F5]">Outreach Paused</h3>
              <p className="text-sm text-[#808080]">No connection requests will be sent until you resume</p>
            </div>
          </div>
          <button
            onClick={resumeOutreach}
            disabled={resuming}
            className="flex items-center space-x-2 px-4 py-2 rounded-lg font-semibold bg-[#0D47A1] hover:bg-[#1976D2] text-white transition-colors disabled:opacity-50"
          >
            {resuming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{resuming ? 'Resuming...' : 'Resume Outreach'}</span>
          </button>
        </div>
      </div>
    );
  }

  const canTrigger =
    queueData.leadsReady > 0 &&
    !queueData.schedulerStats.isRunning &&
    queueData.campaignStatus === 'active';

  const formatTimestamp = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hours ago`;
    return date.toLocaleString();
  };

  const getNextBatchEstimate = (): string => {
    const lastRun = queueData.schedulerStats.lastRun;
    if (!lastRun) return 'within 5 min';
    const lastRunMs = new Date(lastRun).getTime();
    const nextRunMs = lastRunMs + queueData.schedulerIntervalMin * 60 * 1000;
    const now = Date.now();
    if (nextRunMs <= now) return 'any moment';
    const secsLeft = Math.ceil((nextRunMs - now) / 1000);
    if (secsLeft < 60) return `~${secsLeft}s`;
    return `~${Math.ceil(secsLeft / 60)} min`;
  };

  const successRate = queueData.schedulerStats.totalRuns > 0
    ? Math.round((queueData.schedulerStats.successfulRuns / queueData.schedulerStats.totalRuns) * 100)
    : 0;

  const dailyLimit = queueData.campaignDailyLimit;
  const sentToday = queueData.sentTodayForCampaign;
  const remainingToday = Math.max(0, dailyLimit - sentToday);
  const pct = dailyLimit > 0 ? Math.round((sentToday / dailyLimit) * 100) : 0;

  return (
    <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="bg-[#0D47A1]/20 p-2 rounded-lg">
            <Send className="w-6 h-6 text-[#0D47A1]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#F5F5F5]">Outreach Queue</h3>
            <p className="text-sm text-[#808080]">Real-time queue and scheduler status</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Pause outreach kill-switch */}
          <button
            onClick={pauseOutreach}
            disabled={pausing}
            className="flex items-center space-x-2 px-4 py-2 rounded-lg font-semibold bg-orange-600/20 hover:bg-orange-600/30 text-orange-400 border border-orange-600/40 transition-colors disabled:opacity-50"
            title="Stop all outreach immediately"
          >
            {pausing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pause className="w-4 h-4" />}
            <span>{pausing ? 'Pausing...' : 'Pause'}</span>
          </button>

          <div className="relative group">
            <button
              onClick={handleTriggerClick}
              disabled={!canTrigger || triggering}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-semibold transition-all duration-200 ${
                canTrigger && !triggering
                  ? 'bg-[#0D47A1] hover:bg-[#1976D2] text-white'
                  : 'bg-[#2A2A2A] text-[#808080] cursor-not-allowed'
              }`}
            >
              {triggering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Send Immediately</span>
                </>
              )}
            </button>
            <div className="absolute bottom-full right-0 mb-2 px-3 py-1.5 bg-[#1E1E1E] border border-[#2A2A2A] text-xs text-[#B0B0B0] rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none shadow-lg">
              Overrides scheduled timing and runs outreach now.
              <div className="absolute top-full right-4 border-4 border-transparent border-t-[#2A2A2A]" />
            </div>
          </div>
        </div>
      </div>

      {/* Daily capacity bar */}
      <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-[#F5F5F5]">Today's sends</span>
          <div className="flex items-center gap-2">
            <span className="text-sm text-[#808080]">{sentToday} /</span>
            {editingLimit ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={limitInput}
                  onChange={e => setLimitInput(e.target.value.replace(/\D/g, ''))}
                  className="w-14 bg-[#0D0D0D] border border-[#0D47A1] rounded-md px-2 py-1 text-sm text-[#F5F5F5] text-center focus:outline-none focus:ring-1 focus:ring-[#1976D2]"
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') saveDailyLimit(); if (e.key === 'Escape') setEditingLimit(false); }}
                />
                <span className="text-xs text-[#606060]">/ day</span>
                <button
                  onClick={saveDailyLimit}
                  disabled={savingLimit}
                  className="px-2.5 py-1 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-xs rounded-md font-medium transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {savingLimit ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                  Save
                </button>
                <button onClick={() => setEditingLimit(false)} className="p-1 text-[#606060] hover:text-[#F5F5F5] transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setLimitInput(String(dailyLimit)); setEditingLimit(true); }}
                className="flex items-center gap-1 text-sm text-[#F5F5F5] hover:text-[#0D47A1] transition-colors group"
              >
                <span>{dailyLimit} / day</span>
                <Edit2 className="w-3 h-3 text-[#606060] group-hover:text-[#0D47A1] transition-colors" />
              </button>
            )}
          </div>
        </div>
        <div className="w-full bg-[#2A2A2A] rounded-full h-2">
          <div
            className="bg-[#0D47A1] h-2 rounded-full transition-all"
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>

        {/* Send window row */}
        <div className="flex justify-between items-center mt-2">
          <span className="text-xs text-[#606060]">{remainingToday} remaining today</span>
          <button
            onClick={openWindowEditor}
            className="flex items-center gap-1 text-xs text-[#606060] hover:text-[#0D47A1] transition-colors group"
            title="Edit send window"
          >
            <Globe className="w-3 h-3" />
            <span>{queueData.sendWindow.start.slice(0, 5)}–{queueData.sendWindow.end.slice(0, 5)} {queueData.sendWindow.timezone}</span>
            <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        </div>

        {/* Send window edit panel — expands below */}
        {editingWindow && (
          <div className="mt-3 pt-3 border-t border-[#2A2A2A]">
            <p className="text-xs text-[#808080] mb-2">Send window</p>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-[#606060] whitespace-nowrap">From</label>
                <input
                  type="text"
                  value={windowStart}
                  onChange={e => setWindowStart(e.target.value)}
                  placeholder="09:00"
                  maxLength={5}
                  className="w-16 bg-[#0D0D0D] border border-[#333] rounded-md px-2 py-1.5 text-sm text-[#F5F5F5] text-center font-mono focus:outline-none focus:border-[#0D47A1] transition-colors"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-[#606060] whitespace-nowrap">To</label>
                <input
                  type="text"
                  value={windowEnd}
                  onChange={e => setWindowEnd(e.target.value)}
                  placeholder="18:00"
                  maxLength={5}
                  className="w-16 bg-[#0D0D0D] border border-[#333] rounded-md px-2 py-1.5 text-sm text-[#F5F5F5] text-center font-mono focus:outline-none focus:border-[#0D47A1] transition-colors"
                />
              </div>
              <select
                value={windowTimezone}
                onChange={e => setWindowTimezone(e.target.value)}
                className="flex-1 min-w-[140px] bg-[#0D0D0D] border border-[#333] rounded-md px-2 py-1.5 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors appearance-none cursor-pointer"
              >
                {COMMON_TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value}>{tz.label}</option>
                ))}
              </select>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={saveWindow}
                  disabled={savingWindow}
                  className="px-3 py-1.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-xs rounded-md font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingWindow ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                  Save
                </button>
                <button
                  onClick={() => setEditingWindow(false)}
                  className="px-3 py-1.5 bg-[#2A2A2A] hover:bg-[#333] text-[#808080] hover:text-[#F5F5F5] text-xs rounded-md font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
            <p className="text-xs text-[#606060] mt-2">Use 24-hour format, e.g. 09:00 – 18:00</p>
          </div>
        )}
      </div>

      {/* Queue Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#808080]">Leads Ready</span>
            <Clock className="w-4 h-4 text-[#0D47A1]" />
          </div>
          <div className="text-2xl font-bold text-[#F5F5F5]">{queueData.leadsReady}</div>
        </div>

        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#808080]">Messages Ready</span>
            <CheckCircle className="w-4 h-4 text-green-500" />
          </div>
          <div className="text-2xl font-bold text-[#00C853]">{queueData.messageStats.ready}</div>
          <div className="text-xs text-[#606060] mt-1">ready to send</div>
        </div>

        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#808080]">Preparing</span>
            <Loader2 className={`w-4 h-4 ${queueData.messageStats.pending > 0 ? 'text-yellow-500 animate-spin' : 'text-[#808080]'}`} />
          </div>
          <div className="text-2xl font-bold text-[#FFB300]">{queueData.messageStats.pending}</div>
          <div className="text-xs text-[#606060] mt-1">generating AI</div>
        </div>

        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#808080]">Preparing</span>
            <AlertCircle className="w-4 h-4 text-[#808080]" />
          </div>
          <div className="text-2xl font-bold text-[#808080]">{queueData.messageStats.skipped}</div>
          <div className="text-xs text-[#606060] mt-1">needs message</div>
        </div>
      </div>

      {/* Scheduler Status (Collapsible) */}
      <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg overflow-hidden">
        <button
          onClick={() => setShowSchedulerStatus(!showSchedulerStatus)}
          className="w-full flex items-center justify-between p-4 hover:bg-[#1A1A1A] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#808080]" />
            <h4 className="text-sm font-medium text-[#808080]">Scheduler Status</h4>
          </div>
          <ChevronDown className={`w-4 h-4 text-[#808080] transition-transform ${showSchedulerStatus ? 'rotate-180' : ''}`} />
        </button>

        {showSchedulerStatus && (
          <div className="px-4 pb-4 border-t border-[#2A2A2A] bg-[#0A0A0A]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <div>
                <div className="flex items-center space-x-2 mb-1">
                  {queueData.schedulerStats.isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 text-green-500 animate-spin" />
                      <span className="text-sm font-medium text-green-500">Running</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 text-[#808080]" />
                      <span className="text-sm font-medium text-[#808080]">Idle</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#606060]">Last run: {formatTimestamp(queueData.schedulerStats.lastRun)}</div>
                {queueData.leadsReady > 0 && remainingToday > 0 && (
                  <div className="text-xs text-[#0D47A1] mt-0.5">Next batch: {getNextBatchEstimate()}</div>
                )}
              </div>

              <div>
                <div className="text-sm font-medium text-[#F5F5F5] mb-1">
                  Success Rate
                </div>
                <div className="flex items-baseline space-x-1">
                  <span className="text-lg font-bold text-[#0D47A1]">{successRate}%</span>
                  <span className="text-xs text-[#606060]">
                    ({queueData.schedulerStats.successfulRuns}/{queueData.schedulerStats.totalRuns})
                  </span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-[#F5F5F5] mb-1">
                  Last Success
                </div>
                <div className="text-xs text-[#808080]">
                  {formatTimestamp(queueData.schedulerStats.lastSuccess)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Info boxes */}
      {queueData.leadsReady === 0 && (
        <div className="mt-4 bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
          <p className="text-sm text-blue-400">
            No qualified leads ready for outreach. The scheduler will automatically enqueue new leads when they become qualified.
          </p>
        </div>
      )}

      {queueData.campaignStatus !== 'active' && (
        <div className="mt-4 bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
          <p className="text-sm text-orange-400">
            Campaign must be active to trigger outreach manually.
          </p>
        </div>
      )}

      {remainingToday === 0 && queueData.leadsReady > 0 && (
        <div className="mt-4 bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
          <p className="text-sm text-orange-400">
            Daily limit of {dailyLimit} reached. Outreach will resume tomorrow. <button onClick={() => { setLimitInput(String(dailyLimit + 5)); setEditingLimit(true); }} className="underline hover:text-orange-300">Increase limit</button>
          </p>
        </div>
      )}

      {/* Time Window Warning Modal */}
      {showTimeWindowWarning && timeWindowStatus && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1A1A1A] border-2 border-[#2A2A2A] rounded-xl max-w-md w-full p-6">
            <div className="flex items-start space-x-3 mb-4">
              <AlertCircle className="w-6 h-6 text-orange-500 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold text-[#F5F5F5] mb-2">Outside Time Window</h3>
                <p className="text-sm text-[#808080] mb-3">
                  The sender account <span className="text-[#F5F5F5] font-medium">{timeWindowStatus.senderAccount}</span> is configured to send connection requests between{' '}
                  <span className="text-[#F5F5F5] font-medium">{timeWindowStatus.startTime}</span> and{' '}
                  <span className="text-[#F5F5F5] font-medium">{timeWindowStatus.endTime}</span> ({timeWindowStatus.timezone}).
                </p>
                <p className="text-sm text-orange-400">
                  Sending outside these hours may reduce authenticity or affect account health. Do you want to proceed anyway?
                </p>
              </div>
            </div>

            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setShowTimeWindowWarning(false)}
                disabled={triggering}
                className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-[#F5F5F5] rounded-lg font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => executeTrigger(true)}
                disabled={triggering}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-semibold transition-colors flex items-center space-x-2"
              >
                {triggering ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Running...</span>
                  </>
                ) : (
                  <span>Proceed Anyway</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
