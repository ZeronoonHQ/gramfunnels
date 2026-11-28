import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Scan, Lock, Zap, ChevronRight, ArrowRight } from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────
type ScanState = 'idle' | 'scanning' | 'results';

interface Lead {
    initials: string;
    name: string;
    role: string;
    context: string;
    signal: string;
    tag: string;
    tagColor: string;
    tagBg: string;
    time: string;
    blurred: boolean;
}

// ─── Constants ───────────────────────────────────────────────────────────────
const SCAN_STEPS = [
    { text: 'Initializing signal scanner...' },
    { text: 'Scanning public feeds & communities...' },
    { text: 'Identifying active pain point clusters...' },
    { text: 'Filtering competitor engagement signals...' },
    { text: 'Cross-referencing buying intent patterns...' },
    { text: '17 high-intent leads detected.', isResult: true },
];

// Each step appears at this ms offset after scan starts
const STEP_DELAYS = [0, 460, 900, 1330, 1750, 2270];
const RESULTS_DELAY = 3000;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function buildLeads(niche: string): Lead[] {
    return [
        {
            initials: 'JR',
            name: 'J. Richards',
            role: 'VP of Operations',
            context: `Posted in ${niche} community group`,
            signal: `"Tired of paying for tools that never deliver ROI. Time to consolidate our vendor stack and cut overhead , open to alternatives."`,
            tag: 'HIGH INTENT',
            tagColor: '#D32F2F',
            tagBg: 'rgba(211,47,47,0.14)',
            time: '2h ago',
            blurred: false,
        },
        {
            initials: 'MC',
            name: 'M. Chen',
            role: 'Founder & CEO',
            context: 'Commented on a competitor post',
            signal: `"Anyone actually switched away from [current vendor]? Our costs are eating margins and the support is non-existent. Looking for something better."`,
            tag: 'BUYING SIGNAL',
            tagColor: '#FFB300',
            tagBg: 'rgba(255,179,0,0.14)',
            time: '4h ago',
            blurred: false,
        },
        {
            initials: 'AL',
            name: 'A. Laurent',
            role: 'Head of Growth',
            context: 'Engaged with 3 competitor posts in 48h',
            signal: `"Looking for alternatives to [competitor] that actually integrate with our stack. Need to make a decision this week."`,
            tag: 'URGENT',
            tagColor: '#00C853',
            tagBg: 'rgba(0,200,83,0.14)',
            time: '47m ago',
            blurred: true,
        },
    ];
}

// ─── Animation variants ───────────────────────────────────────────────────────
const fadeSlide = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
    transition: { duration: 0.3 },
};

const stepVariant = {
    initial: { opacity: 0, x: -10 },
    animate: { opacity: 1, x: 0 },
    transition: { duration: 0.22 },
};

// ─── Component ────────────────────────────────────────────────────────────────
interface IntentScannerWidgetProps {
    onUnlock?: () => void;
}

const IntentScannerWidget: React.FC<IntentScannerWidgetProps> = ({ onUnlock }) => {
    const [state, setState] = useState<ScanState>('idle');
    const [query, setQuery] = useState('');
    const [currentStep, setCurrentStep] = useState(-1);
    const [shakeInput, setShakeInput] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

    // Derived
    const niche = query.trim() || 'Your Niche';
    const progressPct = currentStep >= 0
        ? Math.round(((currentStep + 1) / SCAN_STEPS.length) * 100)
        : 0;

    const clearTimers = () => {
        timersRef.current.forEach(clearTimeout);
        timersRef.current = [];
    };

    useEffect(() => () => clearTimers(), []);

    const handleScan = () => {
        if (!query.trim()) {
            setShakeInput(true);
            inputRef.current?.focus();
            setTimeout(() => setShakeInput(false), 600);
            return;
        }

        clearTimers();
        setState('scanning');
        setCurrentStep(-1);

        // Reveal each step in sequence
        STEP_DELAYS.forEach((delay, i) => {
            const t = setTimeout(() => setCurrentStep(i), delay);
            timersRef.current.push(t);
        });

        // Transition to results
        const t = setTimeout(() => setState('results'), RESULTS_DELAY);
        timersRef.current.push(t);
    };

    const handleReset = () => {
        clearTimers();
        setState('idle');
        setQuery('');
        setCurrentStep(-1);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') handleScan();
    };

    // Status label for chrome bar
    const statusLabel =
        state === 'idle' ? 'READY' : state === 'scanning' ? 'SCANNING' : 'COMPLETE';
    const statusColor =
        state === 'scanning' ? '#FFB300' : '#00C853';

    return (
        <>
            <style>{`
                @keyframes livePulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50%       { opacity: 0.35; transform: scale(0.8); }
                }
                @keyframes ctaPulse {
                    0%, 100% { box-shadow: 0 12px 35px rgba(13,71,161,0.5); }
                    50%       { box-shadow: 0 12px 55px rgba(13,71,161,0.8), 0 0 0 5px rgba(13,71,161,0.14); }
                }
                @keyframes blink {
                    0%, 49% { opacity: 1; }
                    50%, 100% { opacity: 0; }
                }
                @keyframes inputShake {
                    0%, 100% { transform: translateX(0); }
                    20%       { transform: translateX(-6px); }
                    40%       { transform: translateX(6px); }
                    60%       { transform: translateX(-4px); }
                    80%       { transform: translateX(4px); }
                }
                .iw-live-dot   { animation: livePulse 1.8s ease-in-out infinite; }
                .iw-pulse-cta  { animation: ctaPulse 2.4s ease-in-out infinite; }
                .iw-pulse-cta:hover { animation: none; }
                .iw-blink      { animation: blink 0.85s step-end infinite; }
                .iw-shake      { animation: inputShake 0.5s ease-in-out; }
            `}</style>

            <div
                className="w-full max-w-2xl mx-auto rounded-[24px] overflow-hidden"
                style={{
                    background: 'linear-gradient(160deg, rgba(10,12,20,0.97) 0%, rgba(6,8,16,0.99) 100%)',
                    border: '1px solid rgba(245,245,245,0.08)',
                    boxShadow: '0 45px 90px rgba(0,0,0,0.65), 0 0 0 1px rgba(25,118,210,0.12), inset 0 1px 0 rgba(255,255,255,0.04)',
                }}
            >
                {/* ── Chrome Bar ── */}
                <div
                    className="flex items-center justify-between px-4 py-3"
                    style={{
                        borderBottom: '1px solid rgba(245,245,245,0.06)',
                        background: 'rgba(0,0,0,0.35)',
                    }}
                >
                    {/* Traffic lights */}
                    <div className="flex items-center gap-1.5">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: '#FF5F57' }} />
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: '#FFBD2E' }} />
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: '#28C840' }} />
                    </div>

                    <span
                        className="text-xs font-mono font-medium tracking-[0.22em] uppercase select-none"
                        style={{ color: 'rgba(245,245,245,0.3)' }}
                    >
                        GRAMFUNNELS · INTENT SCANNER
                    </span>

                    {/* Status */}
                    <div className="flex items-center gap-1.5">
                        <div className="iw-live-dot h-1.5 w-1.5 rounded-full" style={{ backgroundColor: statusColor }} />
                        <span className="text-xs font-mono" style={{ color: 'rgba(245,245,245,0.3)' }}>
                            {statusLabel}
                        </span>
                    </div>
                </div>

                {/* ── Content Area ── */}
                <div className="p-6">
                    <AnimatePresence mode="wait">

                        {/* ═══════════════════════════════════════════════
                            STATE 1 , IDLE
                        ═══════════════════════════════════════════════ */}
                        {state === 'idle' && (
                            <motion.div key="idle" {...fadeSlide}>
                                {/* Label */}
                                <div className="flex items-center gap-2 mb-3">
                                    <Scan size={13} style={{ color: '#1976D2' }} />
                                    <span
                                        className="text-xs font-mono uppercase tracking-[0.22em]"
                                        style={{ color: '#1976D2' }}
                                    >
                                        Target Identification
                                    </span>
                                </div>

                                <h3 className="text-xl font-semibold mb-1" style={{ color: '#F5F5F5' }}>
                                    Who are you targeting?
                                </h3>
                                <p className="text-sm mb-5" style={{ color: '#808080' }}>
                                    We'll surface people actively asking for solutions like yours , right now.
                                </p>

                                {/* Input */}
                                <div
                                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 mb-4 cursor-text transition-colors duration-200 ${shakeInput ? 'iw-shake' : ''}`}
                                    style={{
                                        background: 'rgba(255,255,255,0.025)',
                                        borderColor: shakeInput
                                            ? 'rgba(211,47,47,0.6)'
                                            : 'rgba(245,245,245,0.1)',
                                    }}
                                    onClick={() => inputRef.current?.focus()}
                                >
                                    <span className="font-mono text-sm shrink-0" style={{ color: '#1976D2' }}>$</span>
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={query}
                                        onChange={e => setQuery(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder="e.g., SaaS Founders, Real Estate Agents, County Clerks..."
                                        className="flex-1 bg-transparent outline-none text-sm font-mono"
                                        style={{
                                            color: '#F5F5F5',
                                        }}
                                    />
                                    {query && (
                                        <button
                                            onClick={e => { e.stopPropagation(); setQuery(''); }}
                                            className="text-base leading-none opacity-30 hover:opacity-60 transition-opacity"
                                            style={{ color: '#F5F5F5' }}
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>

                                {/* Scan button */}
                                <button
                                    onClick={handleScan}
                                    className="iw-pulse-cta w-full rounded-xl py-3.5 text-sm font-semibold uppercase tracking-[0.2em] transition-transform duration-200 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                                    style={{
                                        background: '#0D47A1',
                                        color: '#F5F5F5',
                                    }}
                                >
                                    <Zap size={15} />
                                    Scan for Intent Signals
                                </button>

                                <p
                                    className="text-center mt-3 text-xs font-mono"
                                    style={{ color: 'rgba(245,245,245,0.22)' }}
                                >
                                    Scanning 300+ live signal sources
                                </p>
                            </motion.div>
                        )}

                        {/* ═══════════════════════════════════════════════
                            STATE 2 , SCANNING
                        ═══════════════════════════════════════════════ */}
                        {state === 'scanning' && (
                            <motion.div key="scanning" {...fadeSlide}>
                                {/* Command echo */}
                                <p className="font-mono text-xs mb-5" style={{ color: 'rgba(245,245,245,0.35)' }}>
                                    $ scan --target{' '}
                                    <span style={{ color: '#1976D2' }}>"{query}"</span>
                                    {' '}--depth full --intent-filter on
                                </p>

                                {/* Step list */}
                                <div className="space-y-2.5 mb-6" style={{ minHeight: 196 }}>
                                    {SCAN_STEPS.map((step, i) => {
                                        if (i > currentStep) return null;
                                        const isDone = i < currentStep || (i === currentStep && currentStep === SCAN_STEPS.length - 1 && state === 'scanning');
                                        const isActive = i === currentStep && !isDone;
                                        const isLast = step.isResult;

                                        return (
                                            <motion.div
                                                key={i}
                                                className="flex items-start gap-3 font-mono text-sm"
                                                {...stepVariant}
                                            >
                                                {/* Glyph */}
                                                <span
                                                    className="shrink-0 mt-px"
                                                    style={{
                                                        width: 14,
                                                        color: isDone
                                                            ? (isLast ? '#00C853' : 'rgba(0,200,83,0.7)')
                                                            : '#FFB300',
                                                    }}
                                                >
                                                    {isDone ? '✓' : <span className="iw-blink">▶</span>}
                                                </span>

                                                {/* Text */}
                                                <span
                                                    style={{
                                                        color: isDone
                                                            ? isLast
                                                                ? '#00C853'
                                                                : 'rgba(245,245,245,0.55)'
                                                            : '#F5F5F5',
                                                        fontWeight: isLast && isDone ? 600 : 400,
                                                    }}
                                                >
                                                    {step.text}
                                                    {isActive && (
                                                        <span className="iw-blink ml-0.5" style={{ color: '#FFB300' }}>_</span>
                                                    )}
                                                </span>
                                            </motion.div>
                                        );
                                    })}
                                </div>

                                {/* Progress bar */}
                                <div
                                    className="overflow-hidden rounded-full"
                                    style={{ height: 2, background: 'rgba(255,255,255,0.07)' }}
                                >
                                    <motion.div
                                        className="h-full rounded-full"
                                        style={{
                                            background: 'linear-gradient(90deg, #0D47A1 0%, #00C853 100%)',
                                        }}
                                        initial={{ width: 0 }}
                                        animate={{ width: `${progressPct}%` }}
                                        transition={{ duration: 0.38, ease: 'easeOut' }}
                                    />
                                </div>
                                <div className="flex justify-between mt-1.5">
                                    <span className="text-xs font-mono" style={{ color: 'rgba(245,245,245,0.28)' }}>
                                        Processing...
                                    </span>
                                    <span className="text-xs font-mono tabular-nums" style={{ color: 'rgba(245,245,245,0.28)' }}>
                                        {progressPct}%
                                    </span>
                                </div>
                            </motion.div>
                        )}

                        {/* ═══════════════════════════════════════════════
                            STATE 3 , RESULTS
                        ═══════════════════════════════════════════════ */}
                        {state === 'results' && (
                            <motion.div key="results" {...fadeSlide}>
                                {/* Result header */}
                                <div className="flex items-start justify-between mb-4 gap-2">
                                    <div>
                                        <div className="flex items-center gap-1.5">
                                            <div className="iw-live-dot h-1.5 w-1.5 rounded-full" style={{ backgroundColor: '#00C853' }} />
                                            <span
                                                className="text-xs font-mono uppercase tracking-[0.2em]"
                                                style={{ color: '#00C853' }}
                                            >
                                                17 signals detected
                                            </span>
                                        </div>
                                        <p className="text-sm mt-1" style={{ color: 'rgba(245,245,245,0.5)' }}>
                                            Showing intent signals for:{' '}
                                            <span className="font-semibold" style={{ color: '#F5F5F5' }}>
                                                {niche}
                                            </span>
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleReset}
                                        className="text-xs font-mono shrink-0 opacity-30 hover:opacity-60 transition-opacity"
                                        style={{ color: '#F5F5F5' }}
                                    >
                                        ↩ new scan
                                    </button>
                                </div>

                                {/* Lead cards */}
                                <div className="space-y-2 mb-3">
                                    {buildLeads(niche).map((lead, i) => (
                                        <motion.div
                                            key={i}
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: i * 0.1, duration: 0.28 }}
                                            className="relative rounded-xl border overflow-hidden"
                                            style={{
                                                background: 'linear-gradient(160deg, rgba(16,18,28,0.92) 0%, rgba(10,12,20,0.88) 100%)',
                                                borderColor: 'rgba(245,245,245,0.07)',
                                            }}
                                        >
                                            {/* ── Blurred lead ── */}
                                            {lead.blurred ? (
                                                <>
                                                    {/* Real content , blurred */}
                                                    <div
                                                        className="p-3.5"
                                                        style={{ filter: 'blur(5px)', userSelect: 'none', pointerEvents: 'none' }}
                                                        aria-hidden
                                                    >
                                                        <LeadCardInner lead={lead} />
                                                    </div>

                                                    {/* Lock overlay */}
                                                    <div
                                                        className="absolute inset-0 flex flex-col items-center justify-center gap-1"
                                                        style={{ background: 'rgba(6,8,16,0.58)' }}
                                                    >
                                                        <Lock size={16} style={{ color: 'rgba(245,245,245,0.55)' }} />
                                                        <span
                                                            className="text-xs font-semibold uppercase tracking-[0.2em]"
                                                            style={{ color: 'rgba(245,245,245,0.45)' }}
                                                        >
                                                            Locked
                                                        </span>
                                                    </div>
                                                </>
                                            ) : (
                                                /* ── Visible lead ── */
                                                <div className="p-3.5">
                                                    <LeadCardInner lead={lead} />
                                                </div>
                                            )}
                                        </motion.div>
                                    ))}
                                </div>

                                {/* Bottom action bar */}
                                <motion.div
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.35, duration: 0.28 }}
                                    className="rounded-xl border p-3 flex items-center justify-between gap-3"
                                    style={{
                                        background: 'linear-gradient(135deg, rgba(13,71,161,0.14) 0%, rgba(13,71,161,0.04) 100%)',
                                        borderColor: 'rgba(13,71,161,0.35)',
                                    }}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <div className="iw-live-dot h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: '#00C853' }} />
                                            <span className="text-xs font-semibold truncate" style={{ color: '#F5F5F5' }}>
                                                14 more signals waiting in this cluster.
                                            </span>
                                        </div>
                                        <p className="text-xs mt-0.5" style={{ color: 'rgba(245,245,245,0.35)' }}>
                                            New signals added every 15 minutes.
                                        </p>
                                    </div>

                                    <button
                                        onClick={onUnlock}
                                        className="shrink-0 flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] transition-transform hover:-translate-y-0.5 duration-200"
                                        style={{
                                            background: '#0D47A1',
                                            color: '#F5F5F5',
                                            boxShadow: '0 8px 24px rgba(13,71,161,0.5)',
                                        }}
                                    >
                                        See My First Leads
                                        <ArrowRight size={12} />
                                    </button>
                                </motion.div>
                            </motion.div>
                        )}

                    </AnimatePresence>
                </div>
            </div>
        </>
    );
};

// ─── Sub-component: visible lead card interior ────────────────────────────────
const LeadCardInner: React.FC<{ lead: Lead }> = ({ lead }) => (
    <div className="flex items-start gap-3">
        {/* Avatar */}
        <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
            style={{
                background: 'linear-gradient(135deg, rgba(25,118,210,0.22) 0%, rgba(13,71,161,0.18) 100%)',
                border: '1px solid rgba(25,118,210,0.2)',
                color: '#F5F5F5',
            }}
        >
            {lead.initials}
        </div>

        <div className="flex-1 min-w-0">
            {/* Name + role row */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold" style={{ color: '#F5F5F5' }}>
                    {lead.name}
                </span>
                <span className="text-xs" style={{ color: '#808080' }}>
                    · {lead.role}
                </span>
            </div>

            {/* Signal (green highlight bar) */}
            <div
                className="mt-2 rounded-lg px-2.5 py-2 text-xs italic leading-relaxed"
                style={{
                    background: 'rgba(0,200,83,0.06)',
                    borderLeft: '2px solid rgba(0,200,83,0.45)',
                    color: '#B0B0B0',
                }}
            >
                <ChevronRight
                    size={10}
                    className="inline mr-1 shrink-0"
                    style={{ color: '#00C853', verticalAlign: 'middle' }}
                />
                {lead.signal}
            </div>

            {/* Meta row */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2">
                <span
                    className="rounded px-2 py-0.5 text-xs font-semibold"
                    style={{
                        color: lead.tagColor,
                        backgroundColor: lead.tagBg,
                        border: `1px solid ${lead.tagColor}30`,
                    }}
                >
                    {lead.tag}
                </span>
                <span className="text-xs" style={{ color: '#808080' }}>{lead.time}</span>
                <span className="text-xs" style={{ color: 'rgba(245,245,245,0.22)' }}>
                    {lead.context}
                </span>
            </div>
        </div>
    </div>
);

export default IntentScannerWidget;
