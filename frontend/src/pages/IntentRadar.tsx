import React, { useState, useEffect } from 'react';
import { Radio, Zap, Filter, ArrowRight, CheckCircle, Mail, Calendar } from 'lucide-react';
import { useAuthState } from '../utils/auth';
import IntentScannerWidget from '../components/IntentScannerWidget';

// Declare Wistia custom element for TypeScript
declare global {
    namespace JSX {
        interface IntrinsicElements {
            'wistia-player': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
                'media-id': string;
                aspect?: string;
            };
        }
    }
}

const colors = {
    deepBlue: '#0D47A1',
    deepBlueHover: '#1976D2',
    backgroundDark: '#121212',
    backgroundCard: '#1E1E1E',
    borderGray: '#2A2A2A',
    primaryText: '#F5F5F5',
    secondaryText: '#B0B0B0',
    mutedText: '#808080',
    success: '#00C853',
    warning: '#FFB300',
    error: '#D32F2F',
    blueGlow: 'rgba(13, 71, 161, 0.4)',
};

const glassCardStyle = {
    background: 'linear-gradient(160deg, rgba(18,18,24,0.82) 0%, rgba(18,18,24,0.55) 100%)',
    border: '1px solid rgba(245,245,245,0.08)',
    boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
} as React.CSSProperties;

const primaryButtonStyle = {
    background: colors.deepBlue,
    color: colors.primaryText,
    boxShadow: '0 18px 45px rgba(13, 71, 161, 0.45)',
} as React.CSSProperties;

const featureShowcase = [
    {
        id: 'demand-surface',
        eyebrow: 'It Can...',
        title: 'Map Your Demand Surface (And Stop Guessing Who\'s Ready To Buy)',
        description: 'Most outbound is a spray-and-pray nightmare. You blast messages to cold lists and hope someone responds. GramFunnels identifies 300+ live intent signals-people already engaging with your competitors, searching for solutions, and showing real buying behavior. No more guessing. Only real demand.',
        bullets: [
            'Identify high-intent buyers by tracking competitor engagement and search behavior',
            'Score prospects based on real buying signals, not guesswork or firmographic data',
            'Focus your outreach on people already raising their hand for solutions like yours'
        ],
        image: '/landing/Intercept.png',
        imageAlt: 'GramFunnels Demand Surface Mapping',
        reverse: false
    },
    {
        id: 'intent-interception',
        eyebrow: 'It Can...',
        title: 'Intercept Buyers Before Your Competitors Do',
        description: 'By the time you find a lead on a cold list, they\'ve already been pitched 50 times. GramFunnels intercepts demand in real time-reaching prospects the moment they show buying behavior. Your message lands when they\'re actively looking, not months after they\'ve already chosen someone else.',
        bullets: [
            'Reach prospects at the exact moment they\'re evaluating solutions',
            'AI-personalized messages that reference their actual activity and interests',
            'Multi-touch sequences that adapt based on how they engage with your outreach'
        ],
        image: '/landing/demand-surface.png',
        imageAlt: 'GramFunnels Intent Interception Engine',
        reverse: true
    },
    {
        id: 'ai-sdr',
        eyebrow: 'It Can...',
        title: 'Deploy An AI SDR That Books Calls While You Sleep',
        description: 'Hiring an SDR costs $60K+ a year and takes months to ramp. GramFunnels gives you a fully automated AI SDR that prospects, messages, and follows up around the clock. It learns what works, adapts messaging in real time, and hands off warm leads directly to your calendar. No training. No ramp time. No overhead.',
        bullets: [
            'Always-on prospecting that finds and contacts high-intent buyers 24/7',
            'AI-written messages that adapt based on prospect behavior and replies',
            'Warm leads handed off directly to your calendar-ready to close'
        ],
        image: '/landing/aisdr.png',
        imageAlt: 'GramFunnels AI SDR Automation',
        reverse: false
    },
    {
        id: 'unified-inbox',
        eyebrow: 'It Can...',
        title: 'Manage Every Conversation From One Unified Inbox',
        description: 'Juggling replies across multiple accounts and platforms is a mess. Leads slip through the cracks. Follow-ups get missed. Deals die in your DMs. GramFunnels pulls every conversation into one unified inbox so you never lose track of a warm lead again. See all replies, manage handoffs, and close deals from a single screen.',
        bullets: [
            'All replies from every account and platform in one clean inbox',
            'Never miss a warm lead-prioritized conversations surface automatically',
            'Hand off qualified prospects to your calendar with one click'
        ],
        image: '/landing/feature-three-new.png',
        imageAlt: 'GramFunnels Unified Inbox',
        reverse: true
    },
];

const logicCards = [
    {
        icon: Radio,
        step: '01',
        title: 'The Radar',
        description: '24/7 Monitoring. We track competitor comments and niche keywords around the clock-so you never miss a buyer showing their hand.',
        accent: colors.deepBlue,
        accentBg: 'rgba(25,118,210,0.15)',
    },
    {
        icon: Filter,
        step: '02',
        title: 'The Filter',
        description: 'Intent Verification. We strip out noise, lurkers, and tire-kickers. Only people explicitly asking for help make the cut.',
        accent: colors.warning,
        accentBg: 'rgba(255,179,0,0.12)',
    },
    {
        icon: Zap,
        step: '03',
        title: 'The Strike',
        description: 'Timing. You get the lead the moment they post-not two weeks later when your competitor already booked the call.',
        accent: colors.success,
        accentBg: 'rgba(0,200,83,0.12)',
    },
];

const IntentRadar = () => {
    const { user } = useAuthState();
    const [signalCount, setSignalCount] = useState(39);

    useEffect(() => {
        // Simulate live count ticking up
        const interval = setInterval(() => {
            setSignalCount(prev => {
                const delta = Math.random() < 0.3 ? 1 : 0;
                return prev + delta;
            });
        }, 4200);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        // Load Wistia player scripts
        const script1 = document.createElement('script');
        script1.src = 'https://fast.wistia.com/player.js';
        script1.async = true;
        document.body.appendChild(script1);

        const script2 = document.createElement('script');
        script2.src = 'https://fast.wistia.com/embed/q428gj3thh.js';
        script2.async = true;
        script2.type = 'module';
        document.body.appendChild(script2);

        return () => {
            document.body.removeChild(script1);
            document.body.removeChild(script2);
        };
    }, []);

    const handleUnlock = () => {
        window.location.href = user ? '/dashboard' : '/login';
    };

    const handleBookCall = () => {
        window.location.href = 'https://cal.com/gramfunnels/10-min-signal-calibration';
    };

    return (
        <div
            className="relative min-h-screen overflow-hidden"
            style={{
                backgroundColor: colors.backgroundDark,
                backgroundImage: 'radial-gradient(circle at top, rgba(25,118,210,0.18), transparent 55%)',
            }}
        >
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(25,118,210,0.12), transparent 45%)',
                }}
            />

            <div className="relative z-50">
                {/* Minimal Nav — logo + CTA only, no distracting links */}
                <nav
                    className="sticky top-0 z-50 px-6 py-5 backdrop-blur-2xl"
                    style={{
                        background: 'rgba(9, 11, 19, 0.72)',
                        borderBottom: '1px solid rgba(255,255,255,0.05)',
                    }}
                >
                    <div className="mx-auto flex max-w-7xl items-center justify-between">
                        <div className="flex items-center gap-3">
                            <img className="h-10 w-10 rounded-xl" src="/logo.png" alt="GramFunnels logo" />
                            <span className="text-lg font-semibold tracking-wide" style={{ color: colors.primaryText }}>
                                Gram<span style={{ color: colors.deepBlue }}>Funnels</span>
                            </span>
                        </div>

                        {/* Live badge */}
                        <div className="flex items-center gap-2 rounded-full border px-4 py-2"
                            style={{ borderColor: 'rgba(0,200,83,0.3)', background: 'rgba(0,200,83,0.06)' }}>
                            <span className="live-dot h-2 w-2 rounded-full" style={{ backgroundColor: colors.success }} />
                            <span className="text-xs font-semibold uppercase tracking-[0.18em]"
                                style={{ color: colors.success }}>
                                Radar Active
                            </span>
                        </div>

                        <button
                            onClick={handleUnlock}
                            className="hidden rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5 md:block"
                            style={primaryButtonStyle}
                        >
                            See My First Leads Free →
                        </button>
                    </div>
                </nav>

                <main>
                    {/* ── HERO ── */}
                    <section
                        className="relative overflow-hidden px-6 pt-20 pb-16"
                        style={{
                            background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)',
                        }}
                    >
                        <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                                backgroundImage: 'radial-gradient(circle at top right, rgba(25,118,210,0.22), transparent 55%)',
                            }}
                        />

                        <div className="relative mx-auto max-w-4xl text-center">
                            {/* Live count badge */}
                            <div className="inline-flex items-center gap-2 rounded-full border px-4 py-2"
                                style={{ borderColor: 'rgba(0,200,83,0.25)', background: 'rgba(0,200,83,0.06)' }}>
                                <span className="live-dot h-2 w-2 rounded-full" style={{ backgroundColor: colors.success }} />
                                <span className="text-xs font-semibold" style={{ color: colors.success }}>
                                    Tracking{' '}
                                    <span className="tabular-nums">{signalCount}</span> active signals in your niche
                                </span>
                            </div>

                            <h1
                                className="mt-8 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-tight"
                                style={{
                                    color: colors.primaryText,
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400,
                                }}
                            >
                                The Intent Radar<br />
                                <span style={{ color: colors.success }}>Is Active.</span>
                            </h1>

                            {/* ── Full-loop value prop strip ── */}
                            <div className="mt-10 inline-flex flex-col sm:flex-row items-center gap-0 rounded-2xl border overflow-hidden"
                                style={{
                                    borderColor: 'rgba(245,245,245,0.08)',
                                    background: 'rgba(255,255,255,0.02)',
                                }}>
                                {[
                                    { icon: Radio, label: 'Finds High-Intent Leads', sub: '300+ live signals' },
                                    { icon: Mail,  label: 'Sends AI Outreach',       sub: 'Automated, personalized' },
                                    { icon: Calendar, label: 'Books Calls For You',  sub: 'Direct to your calendar' },
                                ].map((item, i) => (
                                    <React.Fragment key={item.label}>
                                        {i > 0 && (
                                            <div className="hidden sm:flex items-center self-stretch px-0"
                                                style={{ borderLeft: '1px solid rgba(245,245,245,0.07)' }}>
                                                <ArrowRight size={13} style={{ color: 'rgba(245,245,245,0.2)' }} />
                                            </div>
                                        )}
                                        <div className="flex items-center gap-3 px-5 py-4">
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                                                style={{ background: 'rgba(25,118,210,0.15)' }}>
                                                <item.icon size={14} style={{ color: colors.deepBlue }} />
                                            </div>
                                            <div className="text-left">
                                                <p className="text-xs font-semibold" style={{ color: colors.primaryText }}>
                                                    {item.label}
                                                </p>
                                                <p className="text-xs" style={{ color: colors.mutedText }}>
                                                    {item.sub}
                                                </p>
                                            </div>
                                        </div>
                                    </React.Fragment>
                                ))}
                            </div>

                            {/* ── Hero Video ── */}
                            <div className="relative mt-16">
                                <div
                                    className="relative rounded-[32px] border p-4"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(25,118,210,0.15) 0%, rgba(18,18,26,0.65) 100%)',
                                        borderColor: 'rgba(245,245,255,0.06)',
                                        boxShadow: '0 45px 90px rgba(0,0,0,0.55)'
                                    }}
                                >
                                    <div className="overflow-hidden rounded-3xl border"
                                         style={{borderColor: 'rgba(245,245,245,0.08)', filter: 'brightness(1.06) contrast(1.06)'}}>
                                        <wistia-player media-id="q428gj3thh" aspect="1.7777777777777777"></wistia-player>
                                    </div>
                                </div>
                            </div>

                            {/* ── Intent Scanner Widget ── */}
                            <div className="mt-10 w-full">
                                <IntentScannerWidget onUnlock={handleUnlock} />
                            </div>
                        </div>
                    </section>

                    {/* ── CONTEXT BRIDGE: What GramFunnels Actually Is ── */}
                    <section
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundCard }}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="grid gap-16 lg:grid-cols-2 lg:items-center">

                                {/* Left: copy */}
                                <div>
                                    <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                        style={{ color: colors.deepBlue }}>
                                        What GramFunnels Is
                                    </span>
                                    <h2
                                        className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                        style={{
                                            color: colors.primaryText,
                                            fontFamily: '"Anton SC", sans-serif',
                                            fontWeight: 400,
                                        }}
                                    >
                                        An Outbound Engine That Only Targets Buyers Already Looking.
                                    </h2>
                                    <p className="mt-6 text-base leading-relaxed md:text-lg"
                                        style={{ color: colors.secondaryText }}>
                                        You are here because you want to see who is looking for help right now.
                                    </p>

                                    <p className="mt-5 text-sm font-semibold uppercase tracking-[0.2em]"
                                        style={{ color: colors.mutedText }}>
                                        The dashboard filters specifically for:
                                    </p>

                                    <ul className="mt-4 space-y-3">
                                        {[
                                            { label: 'Competitor Dissatisfaction', detail: 'People venting about tools they hate' },
                                            { label: 'Hiring Surges', detail: 'Companies growing fast and spending now' },
                                            { label: '"Pain Point" Keywords', detail: 'Posts explicitly asking for a solution' },
                                        ].map(item => (
                                            <li key={item.label} className="flex items-center gap-3">
                                                <div
                                                    className="flex items-center gap-2 rounded-lg border px-3 py-2"
                                                    style={{
                                                        background: 'rgba(0,200,83,0.07)',
                                                        borderColor: 'rgba(0,200,83,0.25)',
                                                    }}
                                                >
                                                    <CheckCircle size={13} style={{ color: colors.success, flexShrink: 0 }} />
                                                    <span className="text-sm font-semibold"
                                                        style={{ color: colors.primaryText }}>
                                                        {item.label}
                                                    </span>
                                                </div>
                                                <span className="text-xs hidden sm:block"
                                                    style={{ color: colors.mutedText }}>
                                                    {item.detail}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="mt-10">
                                        <button
                                            onClick={handleUnlock}
                                            className="rounded-full px-8 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                            style={primaryButtonStyle}
                                        >
                                            See My First Leads Free
                                        </button>
                                        <p className="mt-3 text-xs" style={{ color: colors.mutedText }}>

                                        </p>
                                    </div>
                                </div>

                                {/* Right: dashboard screenshot */}
                                <div>
                                    <div
                                        className="relative rounded-[32px] border p-4"
                                        style={{
                                            background: 'linear-gradient(160deg, rgba(25,118,210,0.15) 0%, rgba(18,18,26,0.65) 100%)',
                                            borderColor: 'rgba(245,245,245,0.06)',
                                            boxShadow: '0 45px 90px rgba(0,0,0,0.55)',
                                        }}
                                    >
                                        <div className="overflow-hidden rounded-3xl border"
                                            style={{ borderColor: 'rgba(245,245,245,0.08)' }}>
                                            <img
                                                src="/hero-board.png"
                                                alt="GramFunnels Dashboard — live intent feed"
                                                className="h-auto w-full"
                                                style={{ filter: 'brightness(1.06) contrast(1.06)' }}
                                            />
                                        </div>


                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* ── FEATURE SHOWCASE ── */}
                    <section
                        id="features"
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundDark }}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <h2
                                    className="text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    What Can GramFunnels Actually Do?
                                </h2>
                                <p className="mt-5 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    Stop spraying cold messages into the void. Here's how GramFunnels finds real buyers and fills your pipeline with qualified calls.
                                </p>
                            </div>

                            <div className="mt-16 space-y-24">
                                {featureShowcase.map((feature) => (
                                    <div
                                        key={feature.id}
                                        className="grid items-center gap-16 lg:grid-cols-2"
                                    >
                                        <div className={feature.reverse ? 'lg:order-2' : ''}>
                                            <span
                                                className="text-xs font-bold uppercase tracking-[0.24em]"
                                                style={{
                                                    background: 'linear-gradient(135deg, #1976D2 0%, #0D47A1 100%)',
                                                    WebkitBackgroundClip: 'text',
                                                    WebkitTextFillColor: 'transparent',
                                                    backgroundClip: 'text'
                                                }}
                                            >
                                                {feature.eyebrow}
                                            </span>
                                            <h3 className="mt-3 text-3xl font-semibold leading-tight md:text-4xl" style={{ color: colors.primaryText }}>
                                                {feature.title}
                                            </h3>
                                            <ul className="mt-10 space-y-5">
                                                {feature.bullets.map((bullet) => (
                                                    <li key={bullet} className="flex items-start gap-4">
                                                        <div className="mt-0.5 rounded-full bg-[rgba(25,118,210,0.16)] p-2">
                                                            <CheckCircle size={18} style={{ color: colors.primaryText }} />
                                                        </div>
                                                        <span className="text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                                            {bullet}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className={feature.reverse ? 'lg:order-1' : ''}>
                                            <div
                                                className="relative rounded-[32px] border p-4"
                                                style={{
                                                    background: 'linear-gradient(160deg, rgba(25,118,210,0.12) 0%, rgba(18,18,26,0.7) 100%)',
                                                    borderColor: 'rgba(245,245,245,0.06)',
                                                    boxShadow: '0 40px 80px rgba(0,0,0,0.55)'
                                                }}
                                            >
                                                <div className="overflow-hidden rounded-3xl border" style={{ borderColor: 'rgba(245,245,245,0.08)' }}>
                                                    <img
                                                        src={feature.image}
                                                        alt={feature.imageAlt}
                                                        className="h-auto w-full"
                                                        style={{ filter: 'brightness(1.06) contrast(1.06)' }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ── LOGIC SECTION ── */}
                    <section
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundCard }}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                    style={{ color: colors.secondaryText }}>
                                    The Method
                                </span>
                                <h2
                                    className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400,
                                    }}
                                >
                                    How We Flagged These For You
                                </h2>
                                <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed"
                                    style={{ color: colors.secondaryText }}>
                                    Three steps. One outcome: buyers who are already looking, delivered the moment they raise their hand.
                                </p>
                            </div>

                            <div className="mt-16 grid gap-8 md:grid-cols-3">
                                {logicCards.map((card) => (
                                    <div
                                        key={card.title}
                                        className="group rounded-3xl border p-8 transition-all duration-300 hover:-translate-y-1"
                                        style={glassCardStyle}
                                    >
                                        <span className="text-xs font-semibold uppercase tracking-[0.32em]"
                                            style={{ color: card.accent }}>
                                            Step {card.step}
                                        </span>
                                        <div
                                            className="mt-6 flex h-14 w-14 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                                            style={{
                                                background: card.accentBg,
                                                boxShadow: `0 8px 20px ${card.accent}33`,
                                            }}
                                        >
                                            <card.icon size={26} style={{ color: card.accent }} />
                                        </div>
                                        <h3 className="mt-5 text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {card.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {card.description}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ── BOTTOM CTA ── */}
                    <section
                        className="px-6 py-24"
                        style={{
                            background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)',
                        }}
                    >
                        <div
                            className="mx-auto max-w-3xl rounded-[40px] border px-10 py-16 text-center"
                            style={{
                                background: 'linear-gradient(160deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 100%)',
                                borderColor: 'rgba(245,245,245,0.08)',
                                boxShadow: '0 35px 85px rgba(0,0,0,0.55)',
                            }}
                        >
                            <div className="inline-flex items-center gap-2 rounded-full border px-4 py-2 mb-6"
                                style={{ borderColor: 'rgba(0,200,83,0.25)', background: 'rgba(0,200,83,0.06)' }}>
                                <span className="live-dot h-2 w-2 rounded-full" style={{ backgroundColor: colors.success }} />
                                <span className="text-xs font-semibold" style={{ color: colors.success }}>
                                    {signalCount} signals waiting
                                </span>
                            </div>

                            <h2
                                className="text-3xl md:text-4xl lg:text-5xl"
                                style={{
                                    color: colors.primaryText,
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400,
                                }}
                            >
                                The Signals Are Waiting.
                            </h2>

                            <p className="mt-6 text-base leading-relaxed md:text-lg"
                                style={{ color: colors.secondaryText }}>
                                Every hour you wait, someone else intercepts the buyers you should own.<br />
                                Unlock the current batch now.
                            </p>

                            <div className="mt-10 flex flex-col items-center gap-3">
                                <button
                                    onClick={handleUnlock}
                                    className="pulse-cta w-full rounded-full px-10 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    See My First Leads Free
                                </button>
                                <p className="text-xs" style={{ color: colors.mutedText }}>
                                    
                                </p>
                                <button
                                    onClick={handleBookCall}
                                    className="mt-2 text-xs font-medium underline underline-offset-4 opacity-50 hover:opacity-80 transition-opacity"
                                    style={{ color: colors.primaryText }}
                                >
                                    Or book a 10-min call first →
                                </button>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Minimal footer */}
                <footer
                    className="px-6 py-10"
                    style={{
                        backgroundColor: colors.backgroundDark,
                        borderTop: '1px solid rgba(255,255,255,0.05)',
                    }}
                >
                    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs md:flex-row"
                        style={{ color: 'rgba(255,255,255,0.35)' }}>
                        <div className="flex items-center gap-2">
                            <img src="/logo.png" alt="GramFunnels" className="h-6 w-6 rounded-lg" />
                            <span>GramFunnels</span>
                        </div>
                        <p>© {new Date().getFullYear()} GramFunnels. All rights reserved.</p>
                        <a
                            href="mailto:hello@gramfunnels.com"
                            style={{ color: 'rgba(255,255,255,0.35)' }}
                        >
                            hello@gramfunnels.com
                        </a>
                    </div>
                </footer>
            </div>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');

                @keyframes livePulse {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.4; transform: scale(0.85); }
                }

                @keyframes ctaPulse {
                    0%, 100% { box-shadow: 0 18px 45px rgba(13,71,161,0.45); }
                    50% { box-shadow: 0 18px 65px rgba(13,71,161,0.75), 0 0 0 6px rgba(13,71,161,0.15); }
                }

                .live-dot {
                    animation: livePulse 1.8s ease-in-out infinite;
                }

                .pulse-cta {
                    animation: ctaPulse 2.4s ease-in-out infinite;
                }

                .pulse-cta:hover {
                    animation: none;
                }

                wistia-player[media-id='q428gj3thh']:not(:defined) {
                    background: center / contain no-repeat url('https://fast.wistia.com/embed/medias/q428gj3thh/swatch');
                    display: block;
                    filter: blur(5px);
                    padding-top: 56.25%;
                }
            `}</style>
        </div>
    );
};

export default IntentRadar;
