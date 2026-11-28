import React, { useState, useEffect } from 'react';
import { Clock, Activity, Loader2, BarChart2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface DaytrackEntry {
  id: string;
  activity: string;
  category: 'work' | 'growth' | 'personal' | 'idle' | null;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  is_sleeping?: boolean;
}

const CAT_COLOR: Record<string, string> = {
  work: 'bg-blue-500',
  growth: 'bg-green-500',
  personal: 'bg-yellow-500',
  idle: 'bg-gray-600',
};

const CAT_LABEL: Record<string, string> = {
  work: '🔵 Work',
  growth: '🟢 Growth',
  personal: '🟡 Personal',
  idle: '⚫ Idle',
};

function fmtTime(ts: string): string {
  return new Date(ts).toLocaleTimeString('en-MY', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kuala_Lumpur',
  });
}

function fmtDuration(mins: number | null, startedAt: string): string {
  const m = mins ?? Math.round((Date.now() - new Date(startedAt).getTime()) / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
}

const DaytrackTab: React.FC = () => {
  const [entries, setEntries] = useState<DaytrackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEntries = async () => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error: err } = await supabase
        .from('daytrack_entries')
        .select('id, activity, category, started_at, ended_at, duration_minutes, is_sleeping')
        .eq('day_date', today)
        .order('started_at', { ascending: true });

      if (err) throw err;
      setEntries(data || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to load daytrack data';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries();
    const interval = setInterval(loadEntries, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  // Calculate category totals
  const catTotals: Record<string, number> = {};
  let totalTracked = 0;
  for (const e of entries) {
    if (e.is_sleeping) continue;
    const cat = e.category || 'idle';
    const mins = e.duration_minutes ?? Math.round((Date.now() - new Date(e.started_at).getTime()) / 60000);
    catTotals[cat] = (catTotals[cat] || 0) + mins;
    totalTracked += mins;
  }

  const lastEntry = entries[entries.length - 1];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#1A1A1A] border-2 border-[#F44336] rounded-xl p-6 text-center">
        <p className="text-[#F44336] font-medium">{error.includes('does not exist') ? 'Daytrack table not set up yet — run the SQL schema in Supabase first.' : error}</p>
        <button onClick={loadEntries} className="mt-4 px-6 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-medium transition-all duration-300">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Activity */}
      <div className="bg-[#1A1A1A] rounded-2xl p-6 border-2 border-[#2A2A2A]">
        <div className="flex items-center gap-2 mb-3">
          <Activity className="w-5 h-5 text-[#0D47A1]" />
          <h2 className="text-lg font-semibold">Right Now</h2>
        </div>
        {lastEntry && !lastEntry.ended_at ? (
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full animate-pulse ${CAT_COLOR[lastEntry.category || 'idle']}`} />
            <span className="text-[#F5F5F5] font-medium">{lastEntry.activity}</span>
            <span className="text-[#808080] text-sm">since {fmtTime(lastEntry.started_at)}</span>
          </div>
        ) : (
          <p className="text-[#808080]">Nothing logged yet — message the AI to log your current activity.</p>
        )}
      </div>

      {/* Summary Stats */}
      {totalTracked > 0 && (
        <div className="bg-[#1A1A1A] rounded-2xl p-6 border-2 border-[#2A2A2A]">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 className="w-5 h-5 text-[#0D47A1]" />
            <h2 className="text-lg font-semibold">Today's Breakdown</h2>
            <span className="text-[#808080] text-sm ml-auto">
              {Math.floor(totalTracked / 60)}h {totalTracked % 60}m tracked
            </span>
          </div>
          <div className="space-y-3">
            {Object.entries(catTotals)
              .sort(([, a], [, b]) => b - a)
              .map(([cat, mins]) => {
                const pct = Math.round((mins / totalTracked) * 100);
                return (
                  <div key={cat}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-[#B0B0B0]">{CAT_LABEL[cat] || cat}</span>
                      <span className="text-[#808080]">{fmtDuration(mins, '')} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-[#2A2A2A] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${CAT_COLOR[cat] || 'bg-gray-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-[#1A1A1A] rounded-2xl p-6 border-2 border-[#2A2A2A]">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-[#0D47A1]" />
          <h2 className="text-lg font-semibold">Today's Timeline</h2>
          <span className="text-[#808080] text-sm ml-auto">{entries.length} entries</span>
        </div>

        {entries.length === 0 ? (
          <p className="text-[#808080] text-center py-8">No activity logged today yet.</p>
        ) : (
          <div className="space-y-2">
            {entries.map((e, i) => (
              <div key={e.id} className={`flex items-start gap-3 p-3 rounded-lg ${i === entries.length - 1 && !e.ended_at ? 'bg-[#0D47A1]/10 border border-[#0D47A1]/30' : 'bg-[#222]'}`}>
                <div className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${e.is_sleeping ? 'bg-gray-700' : CAT_COLOR[e.category || 'idle']}`} />
                <div className="flex-1 min-w-0">
                  <span className="text-[#F5F5F5] font-medium">{e.activity}</span>
                  {e.is_sleeping && <span className="ml-2 text-xs text-[#606060]">😴</span>}
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[#808080] text-xs">{fmtTime(e.started_at)}</div>
                  <div className="text-[#606060] text-xs">{fmtDuration(e.duration_minutes, e.started_at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DaytrackTab;
