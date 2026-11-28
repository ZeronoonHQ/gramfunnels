/**
 * OutreachPreQueuePanel
 *
 * Shows all leads that are qualified but not yet contacted, with their
 * prepared AI messages. Each message is editable inline before it gets sent.
 * Shows estimated send time per lead based on scheduler cadence.
 */

import { useState, useEffect, useCallback } from 'react';
import { Edit2, Check, X, Loader2, Send, Clock, AlertCircle, RefreshCw, SkipForward } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../contexts/ToastContext';

interface QueueLead {
  id: string;
  name: string;
  headline: string;
  profile_url: string;
  profile_picture_url?: string;
  company?: string;
  title?: string;
  intent_score: number;
  ai_message: string | null;
  ai_message_status: 'pending' | 'ready' | 'skipped' | null;
  outreach_status: string;
  updated_at: string;
}

interface Meta {
  aiPersonalizationEnabled: boolean;
  outreachEnabled: boolean;
  qualificationMode: string;
}

interface ScheduleParams {
  lastRunISO: string | null;
  schedulerIntervalMin: number;
  batchSize: number;
  avgMinPerRequest: number;
  dailyLimit: number;
  sentToday: number;
  sendWindowStartHour: number;
  sendWindowEndHour: number;
}

interface Props {
  campaignId: string;
}

/** Compute estimated send times for a list of leads */
function computeSchedule(leads: QueueLead[], params: ScheduleParams): Map<string, Date> {
  const {
    lastRunISO,
    schedulerIntervalMin,
    batchSize,
    avgMinPerRequest,
    dailyLimit,
    sentToday,
    sendWindowStartHour,
    sendWindowEndHour,
  } = params;

  const now = Date.now();
  const lastRun = lastRunISO ? new Date(lastRunISO).getTime() : now - 60000;
  // Next scheduler run
  const nextRunMs = Math.max(now + 5000, lastRun + schedulerIntervalMin * 60 * 1000);

  function clampToWindow(ms: number): number {
    const d = new Date(ms);
    const h = d.getHours();
    if (h >= sendWindowEndHour) {
      d.setDate(d.getDate() + 1);
      d.setHours(sendWindowStartHour, 0, 0, 0);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    } else if (h < sendWindowStartHour) {
      d.setHours(sendWindowStartHour, 0, 0, 0);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    }
    return d.getTime();
  }

  const result = new Map<string, Date>();
  let batchStart = clampToWindow(nextRunMs);
  let usedToday = 0;
  let dayBudget = Math.max(0, dailyLimit - sentToday);

  for (let i = 0; i < leads.length; i++) {
    const batchIdx = Math.floor(i / batchSize);
    const posInBatch = i % batchSize;

    // New batch: advance by scheduler interval
    if (posInBatch === 0 && batchIdx > 0) {
      batchStart += schedulerIntervalMin * 60 * 1000;
      batchStart = clampToWindow(batchStart);
    }

    // Daily budget exhausted — roll to next day
    if (dayBudget > 0 && usedToday >= dayBudget) {
      const d = new Date(batchStart);
      d.setDate(d.getDate() + 1);
      d.setHours(sendWindowStartHour, 0, 0, 0);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
      batchStart = d.getTime();
      usedToday = 0;
      dayBudget = dailyLimit;
    }

    const estimatedMs = batchStart + posInBatch * avgMinPerRequest * 60 * 1000;
    result.set(leads[i].id, new Date(estimatedMs));
    usedToday++;
  }

  return result;
}

function formatEst(d: Date): string {
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();

  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `~${timeStr} today`;
  if (isTomorrow) return `~${timeStr} tomorrow`;
  return `~${timeStr} ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export default function OutreachPreQueuePanel({ campaignId }: Props) {
  const [leads, setLeads] = useState<QueueLead[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [scheduleParams, setScheduleParams] = useState<ScheduleParams | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [skippingId, setSkippingId] = useState<string | null>(null);
  const [sendingNowId, setSendingNowId] = useState<string | null>(null);
  const { success: showSuccess, error: showError } = useToast();

  const fetchQueue = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const apiBase = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';

      // Fetch leads and schedule params in parallel
      const [queueRes, statusRes] = await Promise.all([
        fetch(`${apiBase}/linkedin-intent/campaigns/${campaignId}/outreach-queue`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        }),
        fetch(`${apiBase}/linkedin-intent/campaigns/${campaignId}/outreach-queue-status`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        })
      ]);

      if (!queueRes.ok) throw new Error('Failed to load outreach queue');

      const data = await queueRes.json();
      setLeads(data.leads || []);
      setMeta(data.meta || null);

      if (statusRes.ok) {
        const statusData = await statusRes.json();
        const d = statusData.data;
        // Parse send window hours from "HH:MM:SS" strings
        const parseHour = (s: string) => parseInt(s?.split(':')[0] || '9', 10);
        setScheduleParams({
          lastRunISO: d.schedulerStats?.lastRun || null,
          schedulerIntervalMin: d.schedulerIntervalMin || 5,
          batchSize: d.batchSize || 5,
          avgMinPerRequest: d.avgMinPerRequest || 3,
          dailyLimit: d.campaignDailyLimit || 20,
          sentToday: d.sentTodayForCampaign || 0,
          sendWindowStartHour: parseHour(d.sendWindow?.start),
          sendWindowEndHour: parseHour(d.sendWindow?.end),
        });
      }
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to load outreach queue');
    } finally {
      setLoading(false);
    }
  }, [campaignId, showError]);

  useEffect(() => { fetchQueue(); }, [fetchQueue]);

  const startEdit = (lead: QueueLead) => {
    setEditingId(lead.id);
    setEditValue(lead.ai_message || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue('');
  };

  const saveMessage = async (leadId: string) => {
    try {
      setSavingId(leadId);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      const apiBase = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBase}/linkedin-intent/leads/${leadId}/ai-message`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ message: editValue })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save message');
      }

      const { lead: updated } = await res.json();

      setLeads(prev => prev.map(l =>
        l.id === leadId
          ? { ...l, ai_message: updated.ai_message, ai_message_status: updated.ai_message_status }
          : l
      ));

      setEditingId(null);
      setEditValue('');
      showSuccess('Message saved');
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to save message');
    } finally {
      setSavingId(null);
    }
  };

  const skipLead = async (leadId: string) => {
    try {
      setSkippingId(leadId);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBase = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBase}/linkedin-intent/leads/${leadId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ reason: 'skipped_in_queue' })
      });
      if (!res.ok) throw new Error('Failed to skip lead');
      setLeads(prev => prev.filter(l => l.id !== leadId));
      showSuccess('Lead removed from queue');
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to skip lead');
    } finally {
      setSkippingId(null);
    }
  };

  const sendNow = async (leadId: string) => {
    try {
      setSendingNowId(leadId);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');
      const apiBase = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
      const res = await fetch(`${apiBase}/linkedin-intent/campaigns/${campaignId}/leads/${leadId}/send-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      if (data.skipped) {
        showSuccess(data.reason || 'Lead skipped');
      } else {
        showSuccess('Connection request sent!');
        setLeads(prev => prev.filter(l => l.id !== leadId));
      }
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSendingNowId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-[#0D47A1]" />
      </div>
    );
  }

  if (!meta?.outreachEnabled) {
    return (
      <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-xl p-8 text-center">
        <Send className="w-8 h-8 text-[#808080] mx-auto mb-3" />
        <p className="text-[#808080]">Outreach is disabled for this campaign.</p>
      </div>
    );
  }

  const pendingCount = leads.filter(l => l.ai_message_status === 'pending').length;
  const readyCount = leads.filter(l => l.ai_message_status === 'ready').length;
  const skippedCount = leads.filter(l => !l.ai_message || l.ai_message_status === 'skipped').length;

  // Compute schedule map
  const scheduleMap = scheduleParams ? computeSchedule(leads, scheduleParams) : null;

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-[#F5F5F5]">
            Outreach Queue
            {leads.length > 0 && (
              <span className="ml-2 text-sm font-normal text-[#808080]">({leads.length} lead{leads.length !== 1 ? 's' : ''} ready)</span>
            )}
          </h3>
          {meta?.aiPersonalizationEnabled && leads.length > 0 && (
            <div className="flex items-center gap-3 mt-1 text-xs text-[#808080]">
              {readyCount > 0 && <span className="text-[#00C853]">{readyCount} message{readyCount !== 1 ? 's' : ''} ready</span>}
              {pendingCount > 0 && <span className="text-[#FFB300]">{pendingCount} preparing...</span>}
              {skippedCount > 0 && <span>{skippedCount} no message</span>}
            </div>
          )}
        </div>
        <button
          onClick={fetchQueue}
          className="flex items-center gap-1.5 text-xs text-[#808080] hover:text-[#F5F5F5] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {leads.length === 0 ? (
        <div className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-xl p-10 text-center">
          <Send className="w-8 h-8 text-[#2A2A2A] mx-auto mb-3" />
          <p className="text-[#808080] text-sm">No leads queued for outreach yet.</p>
          <p className="text-xs text-[#606060] mt-1">Leads appear here once they're qualified and haven't been contacted.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {leads.map((lead, idx) => {
            const isEditing = editingId === lead.id;
            const isSaving = savingId === lead.id;
            const charCount = (isEditing ? editValue : lead.ai_message || '').length;
            const overLimit = charCount > 300;
            const estimatedTime = scheduleMap?.get(lead.id);

            return (
              <div
                key={lead.id}
                className="bg-[#1A1A1A] border border-[#2A2A2A] rounded-xl p-5"
              >
                {/* Lead header */}
                <div className="flex items-start gap-3 mb-4">
                  {lead.profile_picture_url ? (
                    <img
                      src={lead.profile_picture_url}
                      alt={lead.name}
                      className="w-10 h-10 rounded-full object-cover flex-shrink-0 bg-[#2A2A2A]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-semibold text-[#808080]">
                        {lead.name?.charAt(0)?.toUpperCase() || '?'}
                      </span>
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={lead.profile_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#F5F5F5] hover:text-[#7EB3FF] transition-colors text-sm"
                      >
                        {lead.name}
                      </a>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#0D47A1]/20 text-[#7EB3FF]">
                        {lead.intent_score}
                      </span>
                      {/* Position badge */}
                      <span className="text-xs text-[#606060]">#{idx + 1}</span>
                    </div>
                    {lead.headline && (
                      <p className="text-xs text-[#808080] mt-0.5 truncate">{lead.headline}</p>
                    )}
                    {/* Estimated send time */}
                    {estimatedTime && (
                      <div className="flex items-center gap-1 mt-1">
                        <Clock className="w-3 h-3 text-[#606060]" />
                        <span className="text-xs text-[#606060]">{formatEst(estimatedTime)}</span>
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="flex-shrink-0 flex items-center gap-1.5">
                    {/* Send Now button — only when message is ready */}
                    {lead.ai_message_status === 'ready' && lead.ai_message && (
                      <button
                        onClick={() => sendNow(lead.id)}
                        disabled={sendingNowId === lead.id || skippingId === lead.id}
                        title="Send connection request now"
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-[#0D47A1]/20 hover:bg-[#0D47A1]/40 text-[#7EB3FF] hover:text-white border border-[#0D47A1]/30 hover:border-[#0D47A1] transition-colors disabled:opacity-50"
                      >
                        {sendingNowId === lead.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Send className="w-3.5 h-3.5" />
                        }
                        Send
                      </button>
                    )}
                    {/* Skip button */}
                    <button
                      onClick={() => skipLead(lead.id)}
                      disabled={skippingId === lead.id || sendingNowId === lead.id}
                      title="Remove from queue (archives this lead)"
                      className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-[#2A2A2A] hover:bg-red-500/20 text-[#808080] hover:text-red-400 border border-transparent hover:border-red-500/30 transition-colors disabled:opacity-50"
                    >
                      {skippingId === lead.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <SkipForward className="w-3.5 h-3.5" />
                      }
                      Skip
                    </button>
                  </div>
                </div>

                {/* Message area */}
                {meta?.aiPersonalizationEnabled ? (
                  <div>
                    {lead.ai_message_status === 'pending' && !isEditing ? (
                      <div className="flex items-center gap-2 text-xs text-[#FFB300] bg-[#FFB300]/10 border border-[#FFB300]/20 rounded-lg px-3 py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Message being prepared by AI...
                      </div>
                    ) : isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          rows={3}
                          autoFocus
                          className="w-full bg-[#121212] border border-[#0D47A1] rounded-lg px-3 py-2.5 text-sm text-[#F5F5F5] placeholder-[#808080] focus:outline-none resize-none"
                          placeholder="Write a connection message (optional — leave blank to send without one)..."
                        />
                        <div className="flex items-center justify-between">
                          <span className={`text-xs ${overLimit ? 'text-red-400' : 'text-[#808080]'}`}>
                            {charCount}/300 characters
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={cancelEdit}
                              disabled={isSaving}
                              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#808080] hover:text-[#F5F5F5] transition-colors"
                            >
                              <X className="w-3 h-3" /> Cancel
                            </button>
                            <button
                              onClick={() => saveMessage(lead.id)}
                              disabled={isSaving || overLimit}
                              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#0D47A1] hover:bg-[#1976D2] text-white transition-colors disabled:opacity-50"
                            >
                              {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : lead.ai_message ? (
                      <div className="group relative">
                        <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg px-4 py-3 pr-20">
                          <p className="text-sm text-[#D0D0D0] leading-relaxed">{lead.ai_message}</p>
                          <span className="absolute top-2 right-2 text-xs text-[#606060]">
                            {lead.ai_message.length}/300
                          </span>
                        </div>
                        <button
                          onClick={() => startEdit(lead)}
                          className="absolute top-2 right-8 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-xs px-2 py-1 rounded bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#808080] hover:text-[#F5F5F5]"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      </div>
                    ) : (
                      /* skipped / no message */
                      <div className="flex items-center justify-between bg-[#121212] border border-dashed border-[#2A2A2A] rounded-lg px-4 py-3">
                        <div className="flex items-center gap-2 text-xs text-[#808080]">
                          <AlertCircle className="w-3.5 h-3.5" />
                          No message yet — messages are being personalized
                        </div>
                        <button
                          onClick={() => startEdit(lead)}
                          className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#808080] hover:text-[#F5F5F5] transition-colors"
                        >
                          <Edit2 className="w-3 h-3" /> Add message
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* AI personalization off — just show send info */
                  <div className="flex items-center gap-2 text-xs text-[#606060]">
                    <Send className="w-3.5 h-3.5" />
                    Will be sent without a message (AI personalization disabled)
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {pendingCount > 0 && (
        <p className="text-xs text-[#606060] text-center">
          <Clock className="w-3 h-3 inline-block mr-1" />
          {pendingCount} message{pendingCount !== 1 ? 's are' : ' is'} still being generated. Refresh in a few minutes.
        </p>
      )}
    </div>
  );
}
