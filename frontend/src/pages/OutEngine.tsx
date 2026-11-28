import React, { useState, useEffect } from 'react';
import {
    Users, Clock, TrendingUp,
    CheckCircle, ArrowRight, Menu, X, Shield, Zap, Target
} from 'lucide-react';
import { authUtils } from '../utils/auth';

const colors = {
    // Brand Core Colors
    deepBlue: '#0D47A1',
    deepBlueHover: '#1976D2',

    // Grayscale Foundation
    backgroundDark: '#121212',
    backgroundCard: '#1E1E1E',
    borderGray: '#2A2A2A',

    // Text Hierarchy
    primaryText: '#F5F5F5',
    secondaryText: '#B0B0B0',
    mutedText: '#808080',

    // Status Colors
    success: '#00C853',
    warning: '#FFB300',
    error: '#D32F2F',

    // Effects
    blueGlow: 'rgba(13, 71, 161, 0.4)',
};

const OutEngine = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [openFaq, setOpenFaq] = useState<number | null>(null);

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const currentUser = await authUtils.getCurrentUser();
                if (currentUser) {
                    setUser(currentUser);
                    setIsAuthenticated(true);
                }
            } catch (error) {
                console.error('Auth check error:', error);
            }
        };
        checkAuth();
    }, []);

    const handleSignInRedirect = () => {
        window.location.href = '/login';
    };

    const handleStartClick = () => {
        if (isAuthenticated && user) {
            window.location.href = '/dashboard';
        } else {
            window.location.href = '/login?checkout=true';
        }
    };

    const toggleFaq = (index: number) => {
        setOpenFaq(openFaq === index ? null : index);
    };

    const primaryButtonStyle = {
        background: colors.deepBlue,
        color: colors.primaryText,
        boxShadow: '0 18px 45px rgba(13, 71, 161, 0.45)'
    } as React.CSSProperties;

    const secondaryButtonStyle = {
        border: '1px solid rgba(245,245,245,0.25)',
        color: colors.primaryText,
        background: 'rgba(255,255,255,0.02)'
    } as React.CSSProperties;

    const glassCardStyle = {
        background: 'linear-gradient(160deg, rgba(18,18,24,0.82) 0%, rgba(18,18,24,0.55) 100%)',
        border: '1px solid rgba(245,245,245,0.08)',
        boxShadow: '0 30px 80px rgba(0,0,0,0.45)'
    } as React.CSSProperties;

    const heroMetrics = [
        {
            value: '3.2x',
            label: 'Average Response Rate',
            description: 'Compared to manual LinkedIn outreach'
        },
        {
            value: '15-20',
            label: 'Conversations Per Week',
            description: 'On average per connected account'
        },
        {
            value: '< 2 min',
            label: 'Setup Time',
            description: 'From signup to first message sent'
        }
    ];

    const problems = [
        'Manual outreach takes 2-3 hours every day',
        'Hiring an SDR costs $4,000-6,000 per month',
        'Most leads never get followed up',
        'Tools are fragmented and complex to use',
        'Inconsistency kills conversion rates'
    ];

    const solutionSteps = [
        {
            step: '01',
            title: 'Connect Your LinkedIn',
            description: 'One-click secure connection. No credentials shared.'
        },
        {
            step: '02',
            title: 'Define Your ICP',
            description: 'Tell us who you want to reach and what you offer.'
        },
        {
            step: '03',
            title: 'Launch the Engine',
            description: 'Automated outreach, follow-ups, and booking begin instantly.'
        }
    ];

    const whatThisIs = [
        'An outbound appointment engine',
        'Built to book conversations automatically',
        'Designed for speed and simplicity',
        'LinkedIn-native and account-safe'
    ];

    const whatThisIsNot = [
        'Not a CRM',
        'Not a generic chatbot',
        'Not a spam tool',
        'Not a complex workflow builder'
    ];

    const features = [
        {
            icon: Target,
            title: 'Automated Follow-ups',
            outcome: 'Never lose a warm lead. The engine remembers every conversation and follows up at the right time.'
        },
        {
            icon: Users,
            title: 'Reply Detection',
            outcome: 'Stop messaging people who already responded. Conversations move to your inbox automatically.'
        },
        {
            icon: Clock,
            title: 'Calendar Booking',
            outcome: 'Qualified prospects book directly on your calendar. No back-and-forth needed.'
        },
        {
            icon: Shield,
            title: 'Safe Sending Limits',
            outcome: 'Account-friendly automation that respects LinkedIn limits and protects your profile.'
        },
        {
            icon: Zap,
            title: 'One-Click Launch',
            outcome: 'No technical setup. No integrations. Connect and start booking calls in under 2 minutes.'
        },
        {
            icon: TrendingUp,
            title: 'Performance Tracking',
            outcome: 'See exactly how many messages sent, replies received, and calls booked.'
        }
    ];

    const objections = [
        {
            question: 'Will this get my LinkedIn account banned?',
            answer: 'No. The engine operates within LinkedIn safe sending limits and mimics human behavior patterns. Thousands of accounts run safely every day.'
        },
        {
            question: 'Is this hard to set up?',
            answer: 'No. Connect your LinkedIn account, define your target audience, and launch. The entire process takes under 2 minutes.'
        },
        {
            question: 'What if it does not work for my business?',
            answer: 'Cancel anytime. No contracts. No setup fees. If it does not book calls, stop paying.'
        },
        {
            question: 'Do I need any other tools?',
            answer: 'No. The engine includes automated follow-ups, reply detection, and calendar booking. Everything works out of the box.'
        }
    ];

    return (
        <div
            className="relative min-h-screen overflow-hidden"
            style={{
                backgroundColor: colors.backgroundDark,
                backgroundImage: 'radial-gradient(circle at top, rgba(25,118,210,0.18), transparent 55%)'
            }}
        >
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(25,118,210,0.12), transparent 45%)'
                }}
            />

            <div className="relative z-10">
                {/* Navigation */}
                <nav
                    className="sticky top-0 z-50 px-6 py-5 backdrop-blur-2xl"
                    style={{
                        background: 'rgba(9, 11, 19, 0.72)',
                        borderBottom: '1px solid rgba(255,255,255,0.05)'
                    }}
                >
                    <div className="mx-auto flex max-w-7xl items-center justify-between">
                        <div className="flex items-center gap-3">
                            <img className="h-10 w-10 rounded-xl" src="/logo.png" alt="GramFunnels logo" />
                            <span className="text-lg font-semibold tracking-wide" style={{ color: colors.primaryText }}>
                                Out<span style={{ color: colors.deepBlue }}>Engine</span>
                            </span>
                        </div>

                        <div className="hidden items-center gap-10 md:flex">
                            <a href="#how-it-works" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                How It Works
                            </a>
                            <a href="#pricing" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                Pricing
                            </a>
                            <a href="#faq" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                FAQ
                            </a>
                        </div>

                        <div className="hidden items-center gap-4 md:flex">
                            {isAuthenticated ? (
                                <>
                                    <span className="text-xs uppercase tracking-[0.22em]" style={{ color: colors.secondaryText }}>
                                        {user?.user_metadata?.full_name || user?.email}
                                    </span>
                                    <button
                                        onClick={() => authUtils.signOut().then(() => {
                                            setIsAuthenticated(false);
                                            setUser(null);
                                        })}
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-colors duration-200"
                                        style={secondaryButtonStyle}
                                    >
                                        Sign Out
                                    </button>
                                    <a
                                        href="/dashboard"
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Dashboard
                                    </a>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={handleSignInRedirect}
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-colors duration-200"
                                        style={secondaryButtonStyle}
                                    >
                                        Sign In
                                    </button>
                                    <button
                                        onClick={handleStartClick}
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Start for $49/mo
                                    </button>
                                </>
                            )}
                        </div>

                        <button
                            className="inline-flex h-12 w-12 items-center justify-center rounded-full border md:hidden"
                            style={{ borderColor: 'rgba(245,245,245,0.16)', color: colors.primaryText }}
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                        >
                            {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                    </div>

                    {isMenuOpen && (
                        <div
                            className="mt-5 space-y-5 rounded-2xl border px-5 py-6 md:hidden"
                            style={{
                                ...glassCardStyle,
                                borderColor: 'rgba(255,255,255,0.08)'
                            }}
                        >
                            <div className="flex flex-col gap-4 text-sm">
                                {[
                                    { href: '#how-it-works', label: 'How It Works' },
                                    { href: '#pricing', label: 'Pricing' },
                                    { href: '#faq', label: 'FAQ' }
                                ].map((link) => (
                                    <a
                                        key={link.href}
                                        href={link.href}
                                        onClick={() => setIsMenuOpen(false)}
                                        className="font-medium"
                                        style={{ color: colors.primaryText }}
                                    >
                                        {link.label}
                                    </a>
                                ))}
                            </div>

                            <div className="flex flex-col gap-3 pt-4">
                                {isAuthenticated ? (
                                    <>
                                        <a
                                            href="/dashboard"
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={primaryButtonStyle}
                                            onClick={() => setIsMenuOpen(false)}
                                        >
                                            Dashboard
                                        </a>
                                        <button
                                            onClick={() => {
                                                authUtils.signOut().then(() => {
                                                    setIsAuthenticated(false);
                                                    setUser(null);
                                                    setIsMenuOpen(false);
                                                });
                                            }}
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={secondaryButtonStyle}
                                        >
                                            Sign Out
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button
                                            onClick={() => {
                                                handleSignInRedirect();
                                                setIsMenuOpen(false);
                                            }}
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={secondaryButtonStyle}
                                        >
                                            Sign In
                                        </button>
                                        <button
                                            onClick={() => {
                                                handleStartClick();
                                                setIsMenuOpen(false);
                                            }}
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={primaryButtonStyle}
                                        >
                                            Start for $49/mo
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </nav>

                <main>
                    {/* Hero */}
                    <section
                        id="hero"
                        className="relative overflow-hidden px-6 pt-20 pb-32"
                        style={{
                            background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)'
                        }}
                    >
                        <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                                backgroundImage: 'radial-gradient(circle at top right, rgba(25,118,210,0.22), transparent 55%)'
                            }}
                        />

                        <div className="relative mx-auto max-w-4xl text-center">
                            <span
                                className="inline-block rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em]"
                                style={{ borderColor: 'rgba(245,245,245,0.12)', color: colors.secondaryText }}
                            >
                                LinkedIn Outbound Automation
                            </span>

                            <h1
                                className="mt-8 text-5xl md:text-6xl lg:text-7xl font-bold leading-tight text-white"
                                style={{
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400
                                }}
                            >
                                Book Calls While You Sleep
                            </h1>

                            <p
                                className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed md:text-xl"
                                style={{ color: colors.secondaryText }}
                            >
                                Plug-and-play outbound engine that automates LinkedIn outreach end-to-end. No SDR required.
                            </p>

                            <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                                <button
                                    onClick={handleStartClick}
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Start for $49/mo
                                </button>
                                <a
                                    href="#how-it-works"
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    See How It Works
                                </a>
                            </div>

                            <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                No setup fee • Cancel anytime • One booked call covers the cost
                            </p>

                            <div className="mt-24 grid gap-6 md:grid-cols-3">
                                {heroMetrics.map((metric) => (
                                    <div
                                        key={metric.label}
                                        className="rounded-3xl border px-6 py-8"
                                        style={{
                                            background: 'linear-gradient(160deg, rgba(18,18,26,0.92) 0%, rgba(18,18,26,0.6) 100%)',
                                            borderColor: 'rgba(245,245,245,0.06)',
                                            boxShadow: '0 25px 60px rgba(0,0,0,0.35)'
                                        }}
                                    >
                                        <p className="text-3xl font-semibold" style={{ color: colors.primaryText }}>
                                            {metric.value}
                                        </p>
                                        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: colors.secondaryText }}>
                                            {metric.label}
                                        </p>
                                        <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {metric.description}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Problem Section */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-4xl text-center">
                            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                The Reality
                            </span>
                            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                Manual outreach does not scale.
                            </h2>

                            <div className="mt-12 space-y-4">
                                {problems.map((problem) => (
                                    <div
                                        key={problem}
                                        className="flex items-start gap-4 rounded-2xl border p-5"
                                        style={{
                                            ...glassCardStyle,
                                            borderColor: 'rgba(211,47,47,0.25)'
                                        }}
                                    >
                                        <div className="mt-1 rounded-full bg-[rgba(211,47,47,0.16)] p-2">
                                            <X size={16} style={{ color: colors.error }} />
                                        </div>
                                        <span className="text-left text-base" style={{ color: colors.secondaryText }}>
                                            {problem}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <p className="mt-8 text-base leading-relaxed" style={{ color: colors.secondaryText }}>
                                You need a system that runs 24/7 without burning hours or hiring headcount.
                            </p>
                        </div>
                    </section>

                    {/* Solution Section */}
                    <section id="how-it-works" className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    How It Works
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Three steps to booked conversations.
                                </h2>
                            </div>

                            <div className="mt-16 grid gap-8 md:grid-cols-3">
                                {solutionSteps.map((step) => (
                                    <div
                                        key={step.title}
                                        className="rounded-3xl border p-8"
                                        style={glassCardStyle}
                                    >
                                        <span className="text-xs font-semibold uppercase tracking-[0.32em]" style={{ color: colors.secondaryText }}>
                                            {step.step}
                                        </span>
                                        <h3 className="mt-4 text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {step.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {step.description}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* What This Is / What This Is Not */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Clear Positioning
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    What this is. What this is not.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-2">
                                <div
                                    className="rounded-3xl border p-8"
                                    style={{
                                        ...glassCardStyle,
                                        borderColor: 'rgba(25,118,210,0.35)'
                                    }}
                                >
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.28em]" style={{ color: colors.deepBlue }}>
                                        This Is
                                    </h3>
                                    <ul className="mt-6 space-y-4">
                                        {whatThisIs.map((item) => (
                                            <li key={item} className="flex items-start gap-3">
                                                <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.18)] p-2">
                                                    <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                                </div>
                                                <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div
                                    className="rounded-3xl border p-8"
                                    style={{
                                        ...glassCardStyle,
                                        borderColor: 'rgba(176,176,176,0.25)'
                                    }}
                                >
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        This Is Not
                                    </h3>
                                    <ul className="mt-6 space-y-4">
                                        {whatThisIsNot.map((item) => (
                                            <li key={item} className="flex items-start gap-3">
                                                <div className="mt-1 rounded-full bg-[rgba(176,176,176,0.12)] p-2">
                                                    <X size={16} style={{ color: colors.secondaryText }} />
                                                </div>
                                                <span className="text-sm md:text-base" style={{ color: colors.secondaryText }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Features as Outcomes */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-16 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    What You Get
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Features that deliver results.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                                {features.map((feature) => (
                                    <div
                                        key={feature.title}
                                        className="rounded-3xl border p-8"
                                        style={glassCardStyle}
                                    >
                                        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(25,118,210,0.15)' }}>
                                            <feature.icon size={24} style={{ color: colors.primaryText }} />
                                        </div>
                                        <h3 className="mt-6 text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {feature.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {feature.outcome}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Pricing */}
                    <section id="pricing" className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-2xl">
                            <div className="text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Pricing
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    One price. No games.
                                </h2>
                            </div>

                            <div
                                className="mt-12 rounded-3xl border p-10"
                                style={{
                                    background: 'linear-gradient(150deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 55%, rgba(18,18,18,0.6) 100%)',
                                    borderColor: colors.deepBlue,
                                    boxShadow: '0 35px 85px rgba(0,0,0,0.55)'
                                }}
                            >
                                <div className="text-center">
                                    <div className="flex items-end justify-center gap-2">
                                        <span className="text-5xl font-semibold" style={{ color: colors.primaryText }}>
                                            $49
                                        </span>
                                        <span className="pb-2 text-lg" style={{ color: colors.secondaryText }}>
                                            per month
                                        </span>
                                    </div>
                                    <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: colors.secondaryText }}>
                                        Cancel anytime • No setup fee • No contracts
                                    </p>
                                </div>

                                <div className="mt-10 space-y-4">
                                    {[
                                        '1 LinkedIn account',
                                        '1 active outreach engine',
                                        'Automated follow-ups',
                                        'Reply detection',
                                        'Calendar booking',
                                        'Performance tracking',
                                        'Account-safe sending limits'
                                    ].map((item) => (
                                        <div key={item} className="flex items-start gap-3">
                                            <CheckCircle size={18} style={{ color: colors.primaryText, flexShrink: 0, marginTop: 2 }} />
                                            <span className="text-base" style={{ color: colors.primaryText }}>
                                                {item}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <button
                                    onClick={handleStartClick}
                                    className="mt-10 w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                    style={{
                                        backgroundColor: colors.primaryText,
                                        color: colors.backgroundDark,
                                        boxShadow: `0 12px 30px ${colors.blueGlow}`
                                    }}
                                >
                                    Start for $49/mo
                                </button>

                                <p className="mt-6 text-center text-sm" style={{ color: colors.secondaryText }}>
                                    One booked call covers the cost.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Objection Handling / FAQ */}
                    <section id="faq" className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-3xl">
                            <div className="mb-12 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Questions
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Clear answers.
                                </h2>
                            </div>

                            <div className="space-y-5">
                                {objections.map((objection, index) => {
                                    const isOpen = openFaq === index;
                                    return (
                                        <div
                                            key={objection.question}
                                            className="rounded-3xl border transition-all duration-300"
                                            style={{
                                                ...glassCardStyle,
                                                borderColor: isOpen ? colors.deepBlue : 'rgba(255,255,255,0.08)'
                                            }}
                                        >
                                            <button
                                                className="flex w-full items-center justify-between px-6 py-5 text-left"
                                                onClick={() => toggleFaq(index)}
                                            >
                                                <span className="text-sm font-semibold" style={{ color: colors.primaryText }}>
                                                    {objection.question}
                                                </span>
                                                <span style={{ color: colors.deepBlue }}>
                                                    {isOpen ? '−' : '+'}
                                                </span>
                                            </button>
                                            {isOpen && (
                                                <div className="px-6 pb-6">
                                                    <p className="text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                                        {objection.answer}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    {/* Final CTA */}
                    <section className="px-6 py-24" style={{ background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)' }}>
                        <div
                            className="mx-auto max-w-3xl rounded-[40px] border px-10 py-14 text-center"
                            style={{
                                background: 'linear-gradient(160deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 100%)',
                                borderColor: 'rgba(245,245,245,0.08)',
                                boxShadow: '0 35px 85px rgba(0,0,0,0.55)'
                            }}
                        >
                            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                Ready to Launch
                            </span>
                            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                Start booking calls today.
                            </h2>
                            <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                Connect your LinkedIn. Define your ICP. Launch your engine. Conversations happen automatically.
                            </p>

                            <button
                                onClick={handleStartClick}
                                className="mt-10 rounded-full px-10 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                style={primaryButtonStyle}
                            >
                                Start for $49/mo
                            </button>

                            <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                No setup fee • Cancel anytime
                            </p>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="px-6 py-16" style={{ backgroundColor: colors.backgroundDark, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="mx-auto max-w-6xl">
                        <div className="grid gap-12 md:grid-cols-[1.1fr,1fr]">
                            <div>
                                <div className="flex items-center gap-3">
                                    <img src="/logo.png" alt="OutEngine" className="h-9 w-9 rounded-xl" />
                                    <span className="text-lg font-semibold tracking-wide" style={{ color: colors.primaryText }}>
                                        OutEngine
                                    </span>
                                </div>
                                <p className="mt-4 max-w-md text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                    Plug-and-play outbound engine that automates LinkedIn outreach and books conversations automatically.
                                </p>
                            </div>

                            <div className="grid gap-6 text-sm md:grid-cols-2">
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        Product
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="#how-it-works" style={{ color: colors.primaryText }}>How It Works</a></li>
                                        <li><a href="#pricing" style={{ color: colors.primaryText }}>Pricing</a></li>
                                        <li><a href="#faq" style={{ color: colors.primaryText }}>FAQ</a></li>
                                    </ul>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        Company
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="mailto:hello@gramfunnels.com" style={{ color: colors.primaryText }}>Contact</a></li>
                                        <li><a href="/" style={{ color: colors.primaryText }}>GramFunnels</a></li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div className="mt-12 border-t border-[rgba(255,255,255,0.08)] pt-6 text-center text-xs text-[rgba(255,255,255,0.45)]">
                            <p>© {new Date().getFullYear()} OutEngine by GramFunnels. All rights reserved.</p>
                        </div>
                    </div>
                </footer>
            </div>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');
            `}</style>
        </div>
    );
};

export default OutEngine;
