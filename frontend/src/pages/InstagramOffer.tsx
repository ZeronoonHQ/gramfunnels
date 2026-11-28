import React, { useState, useEffect } from 'react';
import {
    Zap, MessageCircle, Target, TrendingUp, CheckCircle,
    ArrowRight, Instagram, Clock, Users, Sparkles, Menu, X, Star
} from 'lucide-react';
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
    error: '#D32F2F',
    instagramPurple: '#E4405F',
};

const InstagramOffer = () => {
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

    const handleGetStarted = () => {
        if (isAuthenticated && user) {
            window.location.href = '/dashboard';
        } else {
            window.location.href = '/login';
        }
    };

    const handleSignInRedirect = () => {
        window.location.href = '/login';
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

    const heroHighlights = [
        'Never run out of leads with AI-powered prospect discovery',
        'Book qualified conversations while you sleep',
        'Scale to 450+ prospects per day per account'
    ];

    const heroMetricCards = [
        {
            value: '42K+',
            label: 'Conversations Started',
            description: 'Real Instagram DMs with qualified prospects'
        },
        {
            value: '38%',
            label: 'Average Reply Rate',
            description: 'Industry-leading engagement on Instagram'
        },
        {
            value: '24/7',
            label: 'Always Working',
            description: 'Infinite Outreach never stops finding leads'
        }
    ];

    const featureShowcase = [
        {
            id: 'infinite-outreach',
            eyebrow: 'The Instagram Difference',
            title: 'Infinite Outreach Engine - Your always-on Instagram revenue machine',
            description: 'This is where the magic happens. Our proprietary AI discovers unlimited Instagram prospects using intelligent keyword expansion, then sends personalized DMs automatically. Set it once, and watch it work 24/7, forever.',
            bullets: [
                'Autonomous lead discovery on Instagram with AI keyword expansion',
                'Self-renewing campaigns that never run out of prospects',
                'Intelligent conversation routing and priority scoring',
                'Never-ending pipeline that scales infinitely with your business'
            ],
            image: '/landing/workflow.png',
            imageAlt: 'GramFunnels Infinite Outreach Workflow Engine',
            reverse: false
        },
        {
            id: 'smart-targeting',
            eyebrow: 'Laser-focused Instagram targeting',
            title: 'Find your perfect customers on Instagram with AI-powered filtering',
            description: 'Our intelligent algorithms analyze Instagram profiles, bio content, engagement patterns, and hashtags to identify high-quality prospects who actually want to hear from you.',
            bullets: [
                'Smart bio and link analysis for Instagram accounts',
                'Follower count and engagement rate filtering',
                'Hashtag and keyword-based discovery',
                'AI-powered lead scoring for Instagram users'
            ],
            image: '/landing/featuretwo.png',
            imageAlt: 'GramFunnels Smart Instagram Targeting',
            reverse: true
        },
        {
            id: 'message-sequences',
            eyebrow: 'Human-quality Instagram DMs',
            title: 'Personalized Instagram DM sequences that feel genuinely human',
            description: 'Create dynamic Instagram message flows with AI-powered personalization and smart follow-ups. Your prospects will think you\'re messaging them personally.',
            bullets: [
                'AI-generated personalized openers for each prospect',
                'Smart follow-up automation that adapts to replies',
                'Natural conversation flow templates for Instagram'
            ],
            image: '/landing/featurethree.png',
            imageAlt: 'GramFunnels Instagram Message Sequences',
            reverse: false
        }
    ];

    const oldWayPainPoints = [
        'Spending hours manually finding prospects on Instagram',
        'Running out of people to message and starting over',
        'Generic copy-paste DMs that get ignored or flagged'
    ];

    const gramFunnelsWins = [
        'AI finds unlimited new Instagram prospects automatically',
        'Personalized DMs that feel human and get responses',
        'Book-ready leads delivered to your inbox 24/7'
    ];

    const workflowSteps = [
        {
            step: '01',
            title: 'Connect Instagram & Set Keywords',
            copy: 'Link your Instagram accounts and define your target keywords. Our AI will find and expand to related terms automatically.'
        },
        {
            step: '02',
            title: 'Launch Infinite Outreach',
            copy: 'Set up your personalized DM sequences. Our AI handles prospect discovery, filtering, and messaging on autopilot.'
        },
        {
            step: '03',
            title: 'Watch Conversations Flow In',
            copy: 'Monitor Instagram replies in real-time, book calls automatically, and scale across unlimited accounts from one dashboard.'
        }
    ];

    const platformHighlights = [
        {
            icon: Zap,
            title: 'Self-Renewing Campaigns',
            copy: 'Infinite Outreach continuously discovers new Instagram prospects. Your campaigns never run dry.'
        },
        {
            icon: MessageCircle,
            title: 'AI-Powered Conversations',
            copy: 'Every Instagram DM is personalized using AI. Messages adapt based on profile data and engagement signals.'
        },
        {
            icon: Instagram,
            title: 'Built for Instagram Scale',
            copy: 'Manage unlimited Instagram accounts with premium proxies, safety protocols, and account warmup automation.'
        }
    ];

    const benefits = [
        'Unlimited Instagram account connections',
        'Infinite Outreach with AI keyword expansion',
        'Personalized DM sequences that convert',
        'Premium mobile proxies for account safety',
        'Real-time analytics & conversation tracking',
        'Built-in spam prevention & warmup protocols',
        'Magic Formula Lead Gen Toolkit',
        'Concierge onboarding with proven playbooks'
    ];

    const faqData = [
        {
            question: "What is Infinite Outreach and how does it work on Instagram?",
            answer: "Infinite Outreach is our AI-powered system that continuously discovers new Instagram prospects using intelligent keyword expansion. Unlike traditional tools that run out of leads, our AI finds related keywords, hashtags, and accounts automatically - giving you an unlimited stream of qualified prospects to message."
        },
        {
            question: "How many Instagram accounts can I connect?",
            answer: "You can connect unlimited Instagram accounts. Each account can reach up to 450 new prospects per day, and you can manage all of them from one unified dashboard."
        },
        {
            question: "Is it safe for my Instagram accounts?",
            answer: "Yes. We use premium mobile proxies, human-like behavior patterns, and Instagram-compliant sending limits. Our proven safety protocols and gradual warming procedures protect your accounts."
        },
        {
            question: "Do Instagram cold DMs actually work to get new clients?",
            answer: "Absolutely! With proper targeting and personalization, Instagram DMs can achieve a 25–38% response rate. Our AI ensures your messages feel authentic and relevant, turning conversations into clients."
        },
        {
            question: "What makes GramFunnels different from other Instagram automation tools?",
            answer: "Infinite Outreach. Other tools make you manually find prospects or upload lists that run out. Our AI continuously discovers new leads using keyword expansion, giving you an unlimited pipeline of qualified Instagram users to message."
        },
        {
            question: "Can I control who gets messaged on Instagram?",
            answer: "Absolutely. You can filter targets by keywords, follower count, engagement rate, bio content, hashtags, and more. Our AI optimizes targeting, but you have full control."
        }
    ];

    return (
        <div
            className="relative min-h-screen overflow-hidden"
            style={{
                backgroundColor: colors.backgroundDark,
                backgroundImage: 'radial-gradient(circle at top, rgba(228,64,95,0.15), transparent 55%)'
            }}
        >
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(228,64,95,0.12), transparent 45%)'
                }}
            />

            <div className="relative z-50">
                {/* Premium Instagram Banner */}
                <div
                    className="relative overflow-hidden border-b"
                    style={{
                        background: 'linear-gradient(135deg, #f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%)',
                        borderColor: 'rgba(228,64,95,0.3)',
                        boxShadow: '0 4px 20px -5px rgba(228, 64, 95, 0.4)'
                    }}
                >
                    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-3 sm:flex-row sm:px-6 lg:px-8">
                        <div className="flex w-full flex-col items-center gap-3 sm:hidden">
                            <div className="text-center">
                                <h2 className="text-xl font-black uppercase leading-none tracking-tight text-white">
                                    Infinite Outreach <br /><span className="text-yellow-300">For Instagram</span>
                                </h2>
                                <p className="mt-1 text-xs font-semibold text-white/80">
                                    Never Run Out of Leads Again
                                </p>
                            </div>
                            <a
                                href="#features"
                                className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-xl transition-transform active:scale-95"
                                style={{
                                    background: colors.deepBlue,
                                    boxShadow: '0 4px 15px rgba(13, 71, 161, 0.4)'
                                }}
                            >
                                <span className="relative z-10 whitespace-nowrap">See How It Works</span>
                                <ArrowRight size={16} className="relative z-10" />
                                <div className="absolute inset-0 z-0 bg-white/20 opacity-0 transition-opacity group-hover:opacity-100" />
                            </a>
                        </div>

                        <div className="hidden w-full items-center justify-between sm:flex">
                            <div className="flex flex-1 flex-col justify-center text-left">
                                <h2 className="text-3xl font-black uppercase leading-none tracking-tight text-white">
                                    Infinite Outreach <span className="text-yellow-300">For Instagram</span>
                                </h2>
                                <div className="mt-1 flex items-center justify-start gap-2">
                                    <span className="text-sm font-bold text-white">AI-Powered Prospect Discovery.</span>
                                    <span className="h-1 w-1 rounded-full bg-white/40" />
                                    <span className="text-xs font-semibold text-white/80">Never Run Out of Leads.</span>
                                </div>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-2">
                                <div className="flex items-center gap-6">
                                    <a
                                        href="#features"
                                        className="group relative flex items-center gap-2 overflow-hidden rounded-full px-6 py-2.5 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
                                        style={{
                                            background: colors.deepBlue,
                                            boxShadow: '0 4px 15px rgba(13, 71, 161, 0.4)'
                                        }}
                                    >
                                        <span className="relative z-10 whitespace-nowrap">See How It Works</span>
                                        <ArrowRight size={16} className="relative z-10 transition-transform group-hover:translate-x-1" />
                                        <div className="absolute inset-0 z-0 bg-white/20 opacity-0 transition-opacity group-hover:opacity-100" />
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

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
                                Gram<span style={{ color: colors.deepBlue }}>Funnels</span>
                            </span>
                        </div>

                        <div className="hidden items-center gap-10 md:flex">
                            <a href="#features" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                Features
                            </a>
                            <a href="#workflow" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                How It Works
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
                                        onClick={handleGetStarted}
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Get Started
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
                                    { href: '#features', label: 'Features' },
                                    { href: '#workflow', label: 'How It Works' },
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
                                    <a
                                        href="/dashboard"
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                        style={primaryButtonStyle}
                                        onClick={() => setIsMenuOpen(false)}
                                    >
                                        Dashboard
                                    </a>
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
                                                handleGetStarted();
                                                setIsMenuOpen(false);
                                            }}
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={primaryButtonStyle}
                                        >
                                            Get Started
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
                                backgroundImage: 'radial-gradient(circle at top right, rgba(228,64,95,0.22), transparent 55%)'
                            }}
                        />

                        <div className="relative mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-[1fr,1.1fr]">
                            <div>
                                <span
                                    className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ borderColor: 'rgba(228,64,95,0.3)', color: colors.secondaryText }}
                                >
                                    <Instagram size={14} style={{ color: colors.instagramPurple }} />
                                    Instagram Automation Platform
                                </span>
                                <h1
                                    className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-tight mb-1 mt-6"
                                    style={{
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400,
                                        color: colors.primaryText
                                    }}
                                >
                                    Turn Instagram Into Your Lead Generation Machine
                                </h1>

                                <p
                                    className="mt-6 text-lg leading-relaxed md:text-xl"
                                    style={{ color: colors.secondaryText }}
                                >
                                    <strong style={{ color: colors.primaryText }}>Infinite Outreach</strong> never runs out of prospects. Our AI finds and messages qualified Instagram leads 24/7 — so you can focus on closing deals.
                                </p>

                                <div className="mt-10 grid gap-4">
                                    {heroHighlights.map((highlight) => (
                                        <div key={highlight} className="flex items-start gap-3">
                                            <div className="mt-1 rounded-full bg-[rgba(245,245,245,0.08)] p-1.5">
                                                <CheckCircle size={16} style={{ color: colors.deepBlue }} />
                                            </div>
                                            <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>
                                                {highlight}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center">
                                    <button
                                        onClick={handleGetStarted}
                                        className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                        style={primaryButtonStyle}
                                    >
                                        Start Free Trial
                                    </button>
                                    <a
                                        href="https://cal.com/gramfunnels/15min"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                        style={secondaryButtonStyle}
                                    >
                                        Book a Demo
                                    </a>
                                </div>
                                <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Launch in 2 minutes
                                </p>
                            </div>

                            <div className="relative">
                                <div
                                    className="relative rounded-[32px] border p-4"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(228,64,95,0.15) 0%, rgba(18,18,26,0.65) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 45px 90px rgba(0,0,0,0.55)'
                                    }}
                                >
                                    <div className="overflow-hidden rounded-3xl border" style={{ borderColor: 'rgba(245,245,245,0.08)' }}>
                                        <img
                                            src="/screenshot.png"
                                            alt="GramFunnels Instagram Dashboard"
                                            className="h-auto w-full"
                                            style={{ filter: 'brightness(1.06) contrast(1.06)' }}
                                        />
                                    </div>
                                    <div
                                        className="absolute -bottom-12 left-6 right-6 rounded-2xl px-5 py-4"
                                        style={glassCardStyle}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] uppercase tracking-[0.32em]" style={{ color: colors.secondaryText }}>
                                                    Today on Instagram
                                                </p>
                                                <p className="mt-2 text-lg font-semibold" style={{ color: colors.primaryText }}>
                                                    127 new prospects messaged
                                                </p>
                                            </div>
                                            <span
                                                className="rounded-full px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.24em]"
                                                style={{
                                                    background: 'rgba(228,64,95,0.18)',
                                                    color: colors.primaryText
                                                }}
                                            >
                                                Infinite Mode
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="relative z-10 mt-24">
                            <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
                                {heroMetricCards.map((metric) => (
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

                    {/* Feature Showcase */}
                    <section
                        id="features"
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundDark }}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    <Sparkles size={14} style={{ color: colors.deepBlue }} />
                                    Built for Instagram Growth
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Everything you need to dominate Instagram outreach.
                                </h2>
                            </div>

                            <div className="mt-16 space-y-20">
                                {featureShowcase.map((feature) => (
                                    <div
                                        key={feature.id}
                                        className="grid items-center gap-12 lg:grid-cols-2"
                                    >
                                        <div className={feature.reverse ? 'lg:order-2' : ''}>
                                            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                                {feature.eyebrow}
                                            </span>
                                            <h3 className="mt-4 text-3xl font-semibold md:text-4xl" style={{ color: colors.primaryText }}>
                                                {feature.title}
                                            </h3>
                                            <p className="mt-5 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                                {feature.description}
                                            </p>
                                            <ul className="mt-8 space-y-4">
                                                {feature.bullets.map((bullet) => (
                                                    <li key={bullet} className="flex items-start gap-3">
                                                        <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.16)] p-2">
                                                            <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                                        </div>
                                                        <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>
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
                                                    background: 'linear-gradient(160deg, rgba(228,64,95,0.12) 0%, rgba(18,18,26,0.7) 100%)',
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

                    {/* Instagram Outreach Comparison */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Instagram Teams Feel the Difference
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    The old way burns leads. Infinite Outreach never stops.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-2">
                                <div
                                    className="rounded-3xl border p-8"
                                    style={{
                                        ...glassCardStyle,
                                        borderColor: 'rgba(211,47,47,0.35)'
                                    }}
                                >
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.28em]" style={{ color: colors.error }}>
                                        Traditional Instagram Tools
                                    </h3>
                                    <h4 className="mt-3 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Instagram outreach without Infinite Outreach
                                    </h4>
                                    <ul className="mt-6 space-y-4">
                                        {oldWayPainPoints.map((pain) => (
                                            <li key={pain} className="flex items-start gap-3">
                                                <div className="mt-1 rounded-full bg-[rgba(211,47,47,0.16)] p-2">
                                                    <X size={16} style={{ color: colors.error }} />
                                                </div>
                                                <span className="text-sm md:text-base" style={{ color: colors.secondaryText }}>
                                                    {pain}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div
                                    className="rounded-3xl border p-8"
                                    style={{
                                        ...glassCardStyle,
                                        borderColor: 'rgba(25,118,210,0.35)'
                                    }}
                                >
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        The Infinite Outreach Advantage
                                    </h3>
                                    <h4 className="mt-3 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Instagram automation with GramFunnels
                                    </h4>
                                    <ul className="mt-6 space-y-4">
                                        {gramFunnelsWins.map((win) => (
                                            <li key={win} className="flex items-start gap-3">
                                                <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.18)] p-2">
                                                    <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                                </div>
                                                <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>
                                                    {win}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Platform Highlights */}
                    <section className="px-6 py-24" style={{ background: 'linear-gradient(180deg, rgba(10,12,20,0.92) 0%, rgba(10,12,20,0.82) 100%)' }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="grid gap-8 md:grid-cols-3">
                                {platformHighlights.map((highlight) => (
                                    <div
                                        key={highlight.title}
                                        className="flex h-full flex-col gap-5 rounded-3xl border p-8"
                                        style={glassCardStyle}
                                    >
                                        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(228,64,95,0.15)' }}>
                                            <highlight.icon size={24} style={{ color: colors.primaryText }} />
                                        </div>
                                        <h3 className="text-xl font-semibold" style={{ color: colors.primaryText }}>
                                            {highlight.title}
                                        </h3>
                                        <p className="text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {highlight.copy}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Workflow */}
                    <section
                        id="workflow"
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundCard }}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    How It Works
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Launch Instagram automation in minutes, scale forever.
                                </h2>
                            </div>

                            <div className="grid gap-8 md:grid-cols-3">
                                {workflowSteps.map((step) => (
                                    <div
                                        key={step.title}
                                        className="h-full rounded-3xl border p-8"
                                        style={glassCardStyle}
                                    >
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

                    {/* Benefits Section */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-5xl">
                            <div
                                className="rounded-[32px] border px-8 py-12 md:px-12 md:py-16"
                                style={{
                                    background: 'linear-gradient(160deg, rgba(228,64,95,0.08) 0%, rgba(18,18,26,0.85) 100%)',
                                    borderColor: 'rgba(245,245,245,0.08)',
                                    boxShadow: '0 40px 90px rgba(0,0,0,0.5)'
                                }}
                            >
                                <div className="text-center mb-12">
                                    <h2 className="text-3xl font-semibold md:text-4xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                        Everything Included for Instagram Growth
                                    </h2>
                                    <p className="mt-4 text-base md:text-lg" style={{ color: colors.secondaryText }}>
                                        Full-featured platform with enterprise-grade tools
                                    </p>
                                </div>

                                <div className="grid gap-5 md:grid-cols-2">
                                    {benefits.map((benefit) => (
                                        <div key={benefit} className="flex items-start gap-3">
                                            <div className="mt-1 rounded-full bg-[rgba(0,200,83,0.16)] p-2">
                                                <CheckCircle size={16} style={{ color: colors.success }} />
                                            </div>
                                            <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>
                                                {benefit}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-12 text-center">
                                    <button
                                        onClick={handleGetStarted}
                                        className="rounded-full px-10 py-4 text-sm font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Start Free Trial
                                    </button>
                                    {/*<p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>*/}
                                    {/*    No credit card required*/}
                                    {/*</p>*/}
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* FAQ Section */}
                    <section
                        id="faq"
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundCard }}
                    >
                        <div className="mx-auto max-w-4xl">
                            <div className="mb-12 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Frequently Asked Questions
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Everything you need to know about Instagram automation.
                                </h2>
                            </div>

                            <div className="space-y-4">
                                {faqData.map((faq, index) => (
                                    <div
                                        key={index}
                                        className="rounded-2xl border overflow-hidden"
                                        style={{
                                            background: openFaq === index ? 'linear-gradient(160deg, rgba(18,18,26,0.92) 0%, rgba(18,18,26,0.6) 100%)' : 'rgba(18,18,26,0.4)',
                                            borderColor: openFaq === index ? 'rgba(245,245,245,0.12)' : 'rgba(245,245,245,0.06)',
                                            transition: 'all 0.3s ease'
                                        }}
                                    >
                                        <button
                                            onClick={() => toggleFaq(index)}
                                            className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                                        >
                                            <span className="text-base font-semibold md:text-lg" style={{ color: colors.primaryText }}>
                                                {faq.question}
                                            </span>
                                            <div
                                                className="shrink-0 rounded-full p-1"
                                                style={{
                                                    background: openFaq === index ? 'rgba(25,118,210,0.18)' : 'rgba(245,245,245,0.08)',
                                                    transform: openFaq === index ? 'rotate(180deg)' : 'rotate(0deg)',
                                                    transition: 'all 0.3s ease'
                                                }}
                                            >
                                                <ArrowRight size={16} style={{ color: colors.primaryText, transform: 'rotate(90deg)' }} />
                                            </div>
                                        </button>
                                        {openFaq === index && (
                                            <div className="px-6 pb-5">
                                                <p className="text-sm leading-relaxed md:text-base" style={{ color: colors.secondaryText }}>
                                                    {faq.answer}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Final CTA */}
                    <section className="px-6 py-32" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-4xl text-center">
                            <h2 className="text-4xl font-semibold md:text-6xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                Ready to turn Instagram into your #1 revenue channel?
                            </h2>
                            <p className="mt-6 text-lg leading-relaxed md:text-xl" style={{ color: colors.secondaryText }}>
                                Join thousands of businesses using <strong style={{ color: colors.primaryText }}>Infinite Outreach</strong> to automate Instagram DMs and book qualified conversations on autopilot.
                            </p>
                            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-center">
                                <button
                                    onClick={handleGetStarted}
                                    className="rounded-full px-10 py-5 text-sm font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                    style={primaryButtonStyle}
                                >
                                    Start Free Trial
                                </button>
                                <a
                                    href="https://cal.com/gramfunnels/15min"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-full px-10 py-5 text-sm font-semibold uppercase tracking-[0.24em] transition-colors duration-300"
                                    style={secondaryButtonStyle}
                                >
                                    Schedule a Demo
                                </a>
                            </div>
                        </div>
                    </section>
                </main>
            </div>
        </div>
    );
};

export default InstagramOffer;
