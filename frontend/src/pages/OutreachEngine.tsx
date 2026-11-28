import React, { useEffect, useState } from 'react';
import { CheckCircle, X } from 'lucide-react';
import { authUtils } from '../utils/auth';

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
    hero: '#121212',
    alternateSection: '#1E1E1E',
    white: '#F5F5F5',
    mutedGray: '#B0B0B0',
    border: '#2A2A2A',
    darkBlue: '#0D47A1',
    brightBlue: '#1976D2',
    gray: '#B0B0B0',
    lightGray: '#2A2A2A',
    lightBlue: '#1E1E1E',
    background: '#121212',
    gold: '#FFB300'
};

const OutreachEngine = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);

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

    const handleStartClick = () => {
        if (isAuthenticated && user) {
            window.location.href = '/dashboard';
        } else {
            window.location.href = '/login?checkout=true';
        }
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

    const problemPoints = [
        'Manual outreach steals hours every day.',
        'SDR hiring is expensive and hard to scale.',
        'Tools are scattered and slow to manage.',
        'Follow-ups get missed or rushed.',
        'Inconsistency kills reply rates and bookings.'
    ];

    const solutionSteps = [
        {
            step: '01',
            title: 'Connect your LinkedIn',
            copy: 'Log in once. The engine takes it from there.'
        },
        {
            step: '02',
            title: 'Choose your ICP',
            copy: 'Define who you want to reach and why they should care.'
        },
        {
            step: '03',
            title: 'Launch the engine',
            copy: 'Outreach and follow-ups run in the background.'
        },
        {
            step: '04',
            title: 'Book calls automatically',
            copy: 'Replies are detected and meetings get scheduled.'
        }
    ];

    const whatThisIs = [
        'An outbound engine that books conversations',
        'Built for speed and simplicity',
        'Designed for LinkedIn-first teams'
    ];

    const whatThisIsNot = [
        'A CRM',
        'A chatbot',
        'A spam tool'
    ];

    const outcomeFeatures = [
        {
            title: 'Automated follow-ups',
            copy: 'Never lose warm leads because you forgot to nudge.'
        },
        {
            title: 'Reply detection',
            copy: 'Stop messaging people who already replied.'
        },
        {
            title: 'Calendar booking',
            copy: 'Fewer back-and-forths to get a call on the books.'
        },
        {
            title: 'Safe limits',
            copy: 'Account-friendly automation that respects daily caps.'
        }
    ];

    const pricingIncludes = [
        '1 LinkedIn account',
        '1 active outreach engine',
        'Automated follow-ups',
        'Calendar booking',
        'Cancel anytime'
    ];

    const objections = [
        {
            question: 'Will this get my account banned?',
            answer: 'The engine respects safe limits and warms activity over time. You stay in control.'
        },
        {
            question: 'Is this hard to set up?',
            answer: 'No. Connect your account, define your ICP, and launch.'
        },
        {
            question: 'What if it doesn’t work?',
            answer: 'Cancel anytime. You are not locked in, and we keep improving sequences based on replies.'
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
                                Gram<span style={{ color: colors.deepBlue }}>Funnels</span>
                            </span>
                        </div>
                        <div className="hidden items-center gap-4 md:flex">
                            <a href="#pricing" className="text-xs font-semibold uppercase tracking-[0.24em]" style={{ color: colors.secondaryText }}>
                                Pricing
                            </a>
                            <button
                                onClick={handleStartClick}
                                className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                style={primaryButtonStyle}
                            >
                                Start for $49/month
                            </button>
                        </div>
                    </div>
                </nav>

                <main>
                    <section
                        id="hero"
                        className="relative overflow-hidden px-6 pt-20 pb-24"
                        style={{
                            background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)'
                        }}
                    >
                        <div className="pointer-events-none absolute inset-0" style={{
                            backgroundImage: 'radial-gradient(circle at top right, rgba(25,118,210,0.22), transparent 55%)'
                        }} />

                        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.1fr,0.9fr]">
                            <div>
                                <span
                                    className="inline-block rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ borderColor: 'rgba(245,245,245,0.12)', color: colors.secondaryText }}
                                >
                                    LinkedIn outbound engine
                                </span>
                                <h1
                                    className="mt-6 text-5xl md:text-6xl font-bold leading-tight text-white"
                                    style={{ fontFamily: '"Anton SC", sans-serif', fontWeight: 400 }}
                                >
                                    Book LinkedIn calls without hiring an SDR.
                                </h1>
                                <p className="mt-6 text-lg leading-relaxed md:text-xl" style={{ color: colors.secondaryText }}>
                                    Connect your LinkedIn, choose your ICP, and let the engine handle outreach, follow-ups, and booking. AI only where it helps.
                                </p>

                                <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <button
                                        onClick={handleStartClick}
                                        className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                        style={primaryButtonStyle}
                                    >
                                        Start for $49/month
                                    </button>
                                    <a
                                        href="#pricing"
                                        className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                        style={secondaryButtonStyle}
                                    >
                                        See what’s included
                                    </a>
                                </div>
                                <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    No setup fee · Cancel anytime · One booked call covers the cost
                                </p>
                            </div>

                            <div className="rounded-[32px] border p-6" style={glassCardStyle}>
                                <div className="space-y-6">
                                    <div className="flex items-start gap-3">
                                        <CheckCircle size={18} style={{ color: colors.deepBlue }} />
                                        <p className="text-sm leading-relaxed" style={{ color: colors.primaryText }}>
                                            End-to-end LinkedIn outreach without a complex stack.
                                        </p>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <CheckCircle size={18} style={{ color: colors.deepBlue }} />
                                        <p className="text-sm leading-relaxed" style={{ color: colors.primaryText }}>
                                            Follow-ups happen on time, every time.
                                        </p>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <CheckCircle size={18} style={{ color: colors.deepBlue }} />
                                        <p className="text-sm leading-relaxed" style={{ color: colors.primaryText }}>
                                            Conversations move to booking without manual chasing.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section id="problem" className="px-6 py-20" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-10 max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    The problem
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Outbound falls apart when it depends on you.
                                </h2>
                                <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    You are busy. Your prospects are busy. The gap between first touch and booked call is where most deals die.
                                </p>
                            </div>

                            <div className="grid gap-6 md:grid-cols-2">
                                {problemPoints.map((pain) => (
                                    <div key={pain} className="rounded-3xl border p-6" style={glassCardStyle}>
                                        <div className="flex items-start gap-3">
                                            <X size={16} style={{ color: colors.error }} />
                                            <p className="text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                                {pain}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section id="solution" className="px-6 py-20" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    The solution
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    A simple engine that runs LinkedIn outreach for you.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-2">
                                {solutionSteps.map((step) => (
                                    <div key={step.title} className="rounded-3xl border p-8" style={glassCardStyle}>
                                        <span className="text-xs font-semibold uppercase tracking-[0.32em]" style={{ color: colors.secondaryText }}>
                                            {step.step}
                                        </span>
                                        <h3 className="mt-4 text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {step.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {step.copy}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section id="positioning" className="px-6 py-20" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="grid gap-8 md:grid-cols-2">
                                <div className="rounded-3xl border p-8" style={glassCardStyle}>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        What this is
                                    </h3>
                                    <ul className="mt-6 space-y-4">
                                        {whatThisIs.map((item) => (
                                            <li key={item} className="flex items-start gap-3">
                                                <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="rounded-3xl border p-8" style={glassCardStyle}>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        What this is not
                                    </h3>
                                    <ul className="mt-6 space-y-4">
                                        {whatThisIsNot.map((item) => (
                                            <li key={item} className="flex items-start gap-3">
                                                <X size={16} style={{ color: colors.error }} />
                                                <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section id="features" className="px-6 py-20" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Features with outcomes
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Every feature is built to move a call forward.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-2">
                                {outcomeFeatures.map((feature) => (
                                    <div key={feature.title} className="rounded-3xl border p-8" style={glassCardStyle}>
                                        <h3 className="text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {feature.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {feature.copy}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section id="pricing" className="px-6 py-20" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center md:mx-auto md:max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Pricing
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    One plan. One price. No confusion.
                                </h2>
                            </div>

                            <div className="mt-12 mx-auto max-w-3xl">
                                <article
                                    className="relative overflow-hidden rounded-3xl border p-10 text-center"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 55%, rgba(18,18,18,0.6) 100%)',
                                        borderColor: colors.deepBlue
                                    }}
                                >
                                    <h3 className="text-3xl font-semibold" style={{ color: colors.primaryText }}>
                                        $49/month
                                    </h3>
                                    <p className="mt-2 text-sm uppercase tracking-[0.22em]" style={{ color: colors.secondaryText }}>
                                        One booked call covers the cost
                                    </p>

                                    <ul className="mt-8 space-y-4 text-left">
                                        {pricingIncludes.map((item) => (
                                            <li key={item} className="flex items-start gap-3">
                                                <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    {item}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>

                                    <button
                                        onClick={handleStartClick}
                                        className="mt-10 w-full rounded-full px-8 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Start for $49/month
                                    </button>
                                    <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        No setup fee · Cancel anytime
                                    </p>
                                </article>
                            </div>
                        </div>
                    </section>

                    <section id="objections" className="px-6 py-20" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Questions, answered
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Straight answers before you start.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-3">
                                {objections.map((item) => (
                                    <div key={item.question} className="rounded-3xl border p-8" style={glassCardStyle}>
                                        <h3 className="text-lg font-semibold" style={{ color: colors.primaryText }}>
                                            {item.question}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {item.answer}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    <section className="px-6 py-24" style={{ background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)' }}>
                        <div
                            className="mx-auto max-w-4xl rounded-[40px] border px-10 py-14 text-center"
                            style={{
                                background: 'linear-gradient(160deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 100%)',
                                borderColor: 'rgba(245,245,245,0.08)',
                                boxShadow: '0 35px 85px rgba(0,0,0,0.55)'
                            }}
                        >
                            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                Final step
                            </span>
                            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                Start the outreach engine. Book calls on autopilot.
                            </h2>
                            <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                One plan. One price. One job: consistent LinkedIn outreach that turns into meetings.
                            </p>

                            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                                <button
                                    onClick={handleStartClick}
                                    className="w-full rounded-full px-8 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Start for $49/month
                                </button>
                                <a
                                    href="#pricing"
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    See the plan
                                </a>
                            </div>
                            <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                No setup fee · Cancel anytime
                            </p>
                        </div>
                    </section>
                </main>
            </div>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');
            `}</style>
        </div>
    );
};

export default OutreachEngine;
