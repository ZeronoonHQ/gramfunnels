import React, { useState, useEffect } from 'react';
import {
    Users, Clock, TrendingUp,
    CheckCircle, ArrowRight, Menu, X, Star,
    Instagram, Twitter, MessageSquare, Zap,
    Target, Inbox, Sparkles, Cloud, Layers, Calendar
} from 'lucide-react';
import { authUtils } from '../utils/auth';

const colors = {
    // Brand Core Colors (Grayscale + Deep Blue Theme)
    deepBlue: '#0D47A1',           // Primary brand color for CTAs and highlights
    deepBlueHover: '#1976D2',      // Hover state for blue elements

    // Grayscale Foundation
    backgroundDark: '#121212',      // Primary dark background
    backgroundCard: '#1E1E1E',      // Cards and alternate sections
    borderGray: '#2A2A2A',         // Borders and dividers

    // Text Hierarchy
    primaryText: '#F5F5F5',        // Primary white text
    secondaryText: '#B0B0B0',      // Secondary gray text
    mutedText: '#808080',          // Muted/placeholder text

    // Status Colors (minimal use)
    success: '#00C853',
    warning: '#FFB300',
    error: '#D32F2F',

    // Effects
    blueGlow: 'rgba(13, 71, 161, 0.4)',

    // Legacy mappings for compatibility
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
    background: '#121212',          // Changed from white to match dark theme
    gold: '#FFB300'                 // Using warning color for consistency
};

const GramFunnelsLanding = () => {
    // State Management
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [openFaq, setOpenFaq] = useState<number | null>(null);
    const [expandedPlanFeatures, setExpandedPlanFeatures] = useState<Record<string, boolean>>({});
    const [growthAccountCount, setGrowthAccountCount] = useState(1);
    const [agencyAccountCount, setAgencyAccountCount] = useState(50);
    // Check authentication on mount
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

    // Get pricing for Growth plan (monthly subscription, $49/account/month)
    const getGrowthPricing = () => {
        const pricePerAccount = 49;
        const total = pricePerAccount * growthAccountCount;
        return {
            pricePerAccount,
            accountCount: growthAccountCount,
            total
        };
    };

    // Get pricing for Agency plan
    const getAgencyPricing = () => {
        return {
            pricePerMonth: 999,
            accounts: agencyAccountCount,
            total: 999
        };
    };

    // Countdown Logic
    const [timeLeft, setTimeLeft] = useState({
        days: 2,
        hours: 14,
        minutes: 45,
        seconds: 12
    });

    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                let { days, hours, minutes, seconds } = prev;
                if (seconds > 0) {
                    seconds--;
                } else {
                    seconds = 59;
                    if (minutes > 0) {
                        minutes--;
                    } else {
                        minutes = 59;
                        if (hours > 0) {
                            hours--;
                        } else {
                            hours = 23;
                            if (days > 0) {
                                days--;
                            }
                        }
                    }
                }
                return { days, hours, minutes, seconds };
            });
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // Shared base features for Growth and Agency plans
    const baseFeatures = [
        'AI-managed outreach that books conversations for you',
        'Personalized DM journeys across up to 450 prospects daily',
        'Advanced targeting filters and predictive lead scoring',
        'Premium mobile proxies with built-in account safety',
        'Real-time analytics and conversation tracking',
        'Magic Formula (Lead Gen Tool-Kit)',
        'Concierge onboarding with proven playbooks'
    ];

    // Additional features for Agency plan
    const agencyFeatures = [
        ...baseFeatures,
        'Dedicated account manager',
        'Priority support and strategy sessions'
    ];

    // Features for Done-For-You plan
    const doneForYouFeatures = [
        '3 Scout Accounts (10-year-old profiles) pre-configured with proxies',
        'Software license for 1 year (3 seats, 150 DMs/day capacity)',
        '1,000 targeted leads scraped from your competitor',
        '30-day account replacement warranty',
        'No monthly fees for 12 months - own the infrastructure',
        'Done-for-you setup - ready to run from day one'
    ];

    const heroHighlights = [
        'Run automated outbound campaigns 24/7 while you Sleep',
        'Scale without hiring more team members',
        'Concierge onboarding - Close more deals - faster'
    ];

    const heroMetricCards = [
        {
            value: '42K+',
            label: 'Qualified Conversations Started',
            description: 'Across founders, agencies, and SaaS growth teams'
        },
        {
            value: '38%',
            label: 'Average Reply Rate',
            description: 'Driven by human-sounding multi-touch sequences'
        },
        {
            value: '4.9/5',
            label: 'Founder-Led Support Score',
            description: 'Hands-on team that ships campaigns with you'
        }
    ];

    const featureShowcase = [
        {
            id: 'smart-targeting',
            eyebrow: 'It Can...',
            title: 'Find Your Perfect Leads (And Stop Wasting Time On Dead Ends)',
            description: 'Manually scrolling through Instagram trying to find buyers? That\'s a nightmare. You spend hours chasing people who will never convert. GramFunnels uses AI to scrape your competitors\' followers and analyze profiles, bio content, and engagement patterns - so you only message people who actually match your ideal customer profile. No more guessing. No more time wasters.',
            bullets: [
                'Find high-intent buyers automatically with AI that reads profiles, bios, and engagement',
                'Scrape your competitors\' followers and turn them into your customers',
                'Filter out fake accounts and tire-kickers before you waste a single message'
            ],
            image: '/landing/featuretwo.png',
            imageAlt: 'GramFunnels Smart Targeting Interface',
            reverse: false
        },
        {
            id: 'message-sequences',
            eyebrow: 'It Can...',
            title: 'Send Messages That Sound Like You (Not A Robot)',
            description: 'Nothing kills a DM campaign faster than sounding like a bot. Those generic "Hey [NAME], I loved your post!" messages? Everyone can smell them from a mile away. GramFunnels uses AI to write personalized messages that sound like you actually wrote them. Each DM references their recent posts, bio details, and activity. Smart follow-ups only stop when they reply - so you never leave money on the table.',
            bullets: [
                'Every message references their actual posts and bio - no more "Hey [NAME]" garbage',
                'Follow-ups adapt based on how they engage (or don\'t) with your messages',
                'Conversations feel natural and human, not like they came from a template'
            ],
            image: '/landing/featurethree.png',
            imageAlt: 'GramFunnels Message Automation Sequences',
            reverse: true
        },
        {
            id: 'infinite-outreach',
            eyebrow: 'It Can...',
            title: 'Run Your Outreach 24/7 with One Setup',
            description: 'Consistency is everything in outbound. But humans get tired. You can\'t send DMs at 2 AM. You forget to follow up. Your pipeline dries up the moment you stop. GramFunnels never stops. It\'s an always-on revenue machine that orchestrates thousands of personalized touchpoints simultaneously. Set it once, and it fills your calendar every single day - without you lifting a finger.',
            bullets: [
                'Keep your pipeline full nights, weekends, and holidays - GramFunnels never sleeps',
                'Discover new leads on autopilot so you never run out of people to message',
                'Sequences get smarter over time, learning what works and what doesn\'t'
            ],
            image: '/landing/workflow.png',
            imageAlt: 'GramFunnels Infinite Outreach Workflow Engine',
            reverse: false
        },
        {
            id: 'multi-account',
            eyebrow: 'It Can...',
            title: 'Manage Your Entire Agency From One Dashboard (No More Phone Juggling)',
            description: 'Running multiple client accounts? Logging in and out of 10 different phones is insane. You\'re wasting hours just switching between accounts - and the risk of posting to the wrong profile is real. GramFunnels gives you one centralized dashboard to manage unlimited Instagram and X accounts. Control your entire agency portfolio from one screen. Enterprise-grade security and premium proxies keep every account safe.',
            bullets: [
                'Control unlimited Instagram and X accounts from one clean dashboard',
                'Premium proxies protect every account from bans and shadowbans',
                'Give team members and clients access without sharing passwords'
            ],
            image: '/landing/featureone.png',
            imageAlt: 'GramFunnels Multi-Account Dashboard',
            reverse: true
        },
        {
            id: 'smart-scheduling',
            eyebrow: 'It Can...',
            title: 'Hit Their Inbox When They\'re Actually Awake (And Keep Your Accounts Safe)',
            description: 'Sending 50 DMs at 3 AM? That\'s how you get flagged. Instagram\'s algorithm watches for bot behavior - and blasting messages at weird hours is a red flag. GramFunnels mimics real human behavior. It schedules messages based on timezone, adds random delays between sends, and even takes "days off" to look natural. Your outreach feels authentic - and your accounts stay protected.',
            bullets: [
                'Send messages when people are actually online, based on their timezone',
                'Random delays between messages make you look human, not like a bot',
                'Takes strategic "breaks" to avoid triggering Instagram\'s spam filters'
            ],
            image: '/landing/featurefour.png',
            imageAlt: 'GramFunnels Smart Scheduling Interface',
            reverse: false
        }
    ];

    const workflowSteps = [
        {
            step: '01',
            title: 'Connect & Calibrate',
            copy: 'Plug in your X/Twitter accounts, define the ICP, and import proven messaging angles in minutes.'
        },
        {
            step: '02',
            title: 'Launch Intelligent Sequences',
            copy: 'Layer AI-personalized messages, conditional follow-ups, and smart throttles tailored to each profile.'
        },
        {
            step: '03',
            title: 'Scale Qualified Conversations',
            copy: 'Monitor replies, book calls automatically, and expand to new accounts - all from one pane of glass.'
        }
    ];

    const platformHighlights = [
        {
            icon: TrendingUp,
            title: 'Revenue dashboards in real time',
            copy: 'See which cold DM campaigns are booking calls with live reply, booking, and revenue attribution analytics.'
        },
        {
            icon: Clock,
            title: 'Always-on execution',
            copy: 'Sequences respect quiet hours, natural pauses, and daily rotations so outreach stays human - even at volume.'
        },
        {
            icon: Users,
            title: 'Built for multi-account teams',
            copy: 'Manage unlimited brands or clients with role-based permissions, unified inboxes, and instant seat upgrades.'
        }
    ];

    const ctaHighlights = [
        'Done-for-you onboarding to launch your first campaign fast',
        'AI keeps copy fresh so prospects never see recycled scripts',
        'Founder community swapping targeting packs and playbooks'
    ];

    const orchestrationChecklist = [
        'Multi-touch DM sequences that adapt to every reply',
        'AI-written variations tuned to each persona and offer',
        'Native handoffs to calendars, CRMs, and Slack alerts'
    ];

    const oldWayPainPoints = [
        'Spending 3-4 hours every day manually prospecting and messaging',
        'Generic copy-paste scripts that get ignored or flagged',
        'Reaching just a handful of high-fit prospects before hitting rate limits'
    ];

    const gramFunnelsWins = [
        'Launch once, then let automation run cold outreach 24/7',
        'AI-personalized conversations that feel human from first touch',
        'Book-ready leads delivered to your CRM, calendar, or inbox automatically'
    ];

    const allInOneFeatures = [
        {
            icon: Instagram,
            title: 'Instagram Lead Generation',
            description: 'Find and qualify your ideal customers on Instagram automatically'
        },
        {
            icon: MessageSquare,
            title: 'Instagram Outreach',
            description: 'Send personalized DMs that convert followers into customers'
        },
        {
            icon: Twitter,
            title: 'Twitter Lead Generation',
            description: 'Discover high-intent prospects on X/Twitter at scale'
        },
        {
            icon: Zap,
            title: 'Infinite Outreach',
            description: 'Never-ending pipeline that runs 24/7 on autopilot'
        },
        {
            icon: MessageSquare,
            title: 'Message Sequences',
            description: 'Multi-touch DM journeys that adapt to every reply'
        },
        {
            icon: Inbox,
            title: 'Unified Inbox',
            description: 'Manage all conversations across platforms in one place'
        },
        {
            icon: Sparkles,
            title: 'AI Personalization',
            description: 'Every message references their posts and bio automatically'
        },
        {
            icon: Target,
            title: 'AI Targeting',
            description: 'Smart filtering to find buyers and weed out tire-kickers'
        },
        {
            icon: Cloud,
            title: 'Cloud Infrastructure',
            description: 'Reliable cloud-based automation that never goes down'
        },
        {
            icon: Layers,
            title: 'Multi-Account Manager',
            description: 'Control unlimited Instagram and X accounts from one dashboard'
        },
        {
            icon: Calendar,
            title: 'Calendar Integration',
            description: 'Book calls automatically and track conversations in real-time'
        }
    ];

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

    // FAQ Data
    const faqData = [
        {
            question: "What is GramFunnels, and how does it work?",
            answer: "GramFunnels is an AI-powered Instagram and X automation platform that finds your ideal prospects, sends personalized DMs, and books conversations automatically. Running 24/7 in the cloud, it targets audiences based on your criteria and engages them with natural, personalized messages."
        },
        {
            question: "What makes GramFunnels different from other DM automation tools?",
            answer: "GramFunnels uses advanced AI for smart targeting, personalized message creation, and natural conversation flows. It includes premium proxies, enterprise-grade security, and adaptive follow-up sequences based on recipient behavior."
        },
        {
            question: "How does Smart AI targeting work?",
            answer: "Our AI analyzes profile data, bio content, recent posts, engagement patterns, and follower demographics to score prospects. It detects buying signals and business indicators to prioritize high-quality leads."
        },
        {
            question: "Can I control who gets messaged?",
            answer: "Absolutely. You can filter targets by keywords, follower count, engagement rate, bio content, and more. Our AI can suggest optimizations, but you have full control over who receives your messages."
        },
        {
            question: "Do Instagram and X cold DMs actually work to get new clients?",
            answer: "Yes! With proper targeting and personalization, Instagram and X DMs can achieve a 25–35% response rate. Our AI ensures your messages feel authentic and relevant, boosting your chances of turning conversations into clients."
        },
        {
            question: "What results can I expect?",
            answer: "Results vary based on your message, targeting, and consistency. Many users book calls, close clients, and scale outreach across multiple accounts within weeks."
        },
        {
            question: "What's the biggest reason to sign up for GramFunnels?",
            answer: "Time freedom and scalability. Instead of spending hours daily on manual outreach, our AI handles prospecting, initial contact, and follow-ups, freeing you to focus on closing deals. Most users see 4x more leads in their first month."
        },
        {
            question: "Is it safe for my Instagram and X accounts?",
            answer: "Yes. We use premium mobile proxies, human-like behavior patterns, and platform-compliant sending limits. Our proven safety protocols and gradual warming procedures have kept user accounts secure for years."
        },
        {
            question: "How many Instagram and X accounts can I connect/manage?",
            answer: "You can connect unlimited Instagram and X accounts. Each account requires a separate subscription (starting at $49/month for 1 account, with volume discounts available), but you can manage them all from one dashboard - perfect for agencies or multi-brand businesses."
        },
        {
            question: "Do I need any other tools or software?",
            answer: "No. GramFunnels is fully cloud-based and includes premium proxies, AI targeting, message templates, analytics, and account management. Just connect your Instagram or X account and you're ready to go."
        },
        {
            question: "Can I cancel anytime?",
            answer: "Yes. You can cancel at any time with no contracts or fees. Your account stays active until the end of your billing period."
        }
    ];

    // Event Handlers
    const handleSignInRedirect = () => {
        // Redirect to login page for authentication
        window.location.href = '/login';
    };

    const handleStartFreeTrialClick = () => {
        if (isAuthenticated && user) {
            // Redirect to dashboard where onboarding will be handled
            window.location.href = '/dashboard';
        } else {
            // Redirect to login with checkout parameter
            window.location.href = '/login?checkout=true';
        }
    };

    const toggleFaq = (index: number) => {
        setOpenFaq(openFaq === index ? null : index);
    };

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

            <div className="relative z-50">
                {/* Minimal Promo Banner */}
                <div
                    className="relative border-b"
                    style={{
                        background: '#D32F2F',
                        borderColor: 'rgba(0,0,0,0.1)'
                    }}
                >
                    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
                        <p className="flex-1 text-center text-sm font-medium text-white sm:text-left">
                            <span className="font-bold">LIMITED SPOTS AVAILABLE</span>
                        </p>
                        <a
                            href="#pricing"
                            className="shrink-0 rounded-full bg-white px-5 py-2 text-sm font-semibold text-[#D32F2F] transition-transform hover:scale-105"
                        >
                            Get Access
                        </a>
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
                                Product
                            </a>
                            <a href="#workflow" className="text-sm font-medium transition-colors duration-200 hover:opacity-80" style={{ color: colors.secondaryText }}>
                                Workflow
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
                                        onClick={handleStartFreeTrialClick}
                                        className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Get Instant Access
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
                                    { href: '#features', label: 'Product' },
                                    { href: '#workflow', label: 'Workflow' },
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
                                                handleStartFreeTrialClick();
                                                setIsMenuOpen(false);
                                            }}
                                            className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                            style={primaryButtonStyle}
                                        >
                                            Get Instant Access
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

                        <div className="relative mx-auto max-w-5xl text-center">
                            <span
                                className="inline-block rounded-full border px-3 sm:px-4 py-2 text-[0.65rem] sm:text-xs font-semibold uppercase tracking-[0.14em] sm:tracking-[0.2em] text-center"
                                style={{ borderColor: 'rgba(245,245,245,0.12)', color: colors.secondaryText }}
                            >
                                Struggling To Get Customers From Instagram?
                            </span>
                            <h1
                                className="mt-6 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-tight text-white"
                                style={{
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400
                                }}
                            >
                                Automated Instagram DMs<br />
                                That Close Deals.
                            </h1>

                            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-center">
                                <button
                                    onClick={handleStartFreeTrialClick}
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Get Instant Access
                                </button>
                                <a
                                    href="https://cal.com/gramfunnels/15min"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    See It In Action (Demo)
                                </a>
                            </div>
                            <p className="mt-4 text-xs uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                Set it once. Leads come in daily.
                            </p>

                            <div className="relative mt-16">
                                <div
                                    className="relative rounded-[32px] border p-4"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(25,118,210,0.15) 0%, rgba(18,18,26,0.65) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 45px 90px rgba(0,0,0,0.55)'
                                    }}
                                >
                                    <div className="overflow-hidden rounded-3xl border" style={{ borderColor: 'rgba(245,245,245,0.08)' }}>
                                        <img
                                            src="/screenshot.png"
                                            alt="GramFunnels Dashboard"
                                            className="h-auto w-full"
                                            style={{ filter: 'brightness(1.06) contrast(1.06)' }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="relative z-10 mt-24">
                            <div className="mx-auto max-w-5xl text-center">
                                <h2 className="text-3xl font-semibold md:text-4xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Automated DM Outreach That Generates Leads
                                </h2>
                                <p className="mt-4 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    Target. Initiate. Close. All on autopilot.
                                </p>
                            </div>

                            <div className="mx-auto mt-12 grid max-w-6xl gap-6 md:grid-cols-3">
                                <div
                                    className="rounded-3xl border px-6 py-8"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(18,18,26,0.92) 0%, rgba(18,18,26,0.6) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.35)'
                                    }}
                                >
                                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(25,118,210,0.15)' }}>
                                        <Users size={24} style={{ color: colors.primaryText }} />
                                    </div>
                                    <h3 className="mt-5 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Target
                                    </h3>
                                    <p className="mt-3 text-base" style={{ color: colors.secondaryText }}>
                                        AI finds your ideal customers on Instagram 24/7
                                    </p>
                                </div>

                                <div
                                    className="rounded-3xl border px-6 py-8"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(18,18,26,0.92) 0%, rgba(18,18,26,0.6) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.35)'
                                    }}
                                >
                                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(25,118,210,0.15)' }}>
                                        <TrendingUp size={24} style={{ color: colors.primaryText }} />
                                    </div>
                                    <h3 className="mt-5 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Initiate
                                    </h3>
                                    <p className="mt-3 text-base" style={{ color: colors.secondaryText }}>
                                        Personalized DMs sent automatically without spam
                                    </p>
                                </div>

                                <div
                                    className="rounded-3xl border px-6 py-8"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(18,18,26,0.92) 0%, rgba(18,18,26,0.6) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.35)'
                                    }}
                                >
                                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(25,118,210,0.15)' }}>
                                        <Clock size={24} style={{ color: colors.primaryText }} />
                                    </div>
                                    <h3 className="mt-5 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Close
                                    </h3>
                                    <p className="mt-3 text-base" style={{ color: colors.secondaryText }}>
                                        Qualified leads booked straight to your calendar
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Forbes Feature Section */}
                    <section
                        className="px-6 py-24"
                        style={{ backgroundColor: colors.backgroundCard }}
                    >
                        <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">
                            <div className="flex flex-col justify-center">
                                <h2 className="text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    "The Strategy That Generates Millions."
                                </h2>
                                <p className="mt-6 text-base font-semibold leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    Forbes confirms it: Direct Messaging is the #1 driver for sales in 2024. But you can't do it manually.
                                </p>
                                <p className="mt-3 text-xs" style={{ color: colors.mutedText }}>
                                    Source:{' '}
                                    <a
                                        href="https://www.forbes.com/councils/forbesagencycouncil/2024/02/13/direct-messaging-on-instagram-a-proven-strategy-for-businesses/"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="underline transition-colors duration-200 hover:opacity-70"
                                        style={{ color: colors.mutedText }}
                                    >
                                        Forbes.com
                                    </a>
                                </p>

                                <p className="mt-10 text-base font-semibold md:text-lg" style={{ color: colors.primaryText }}>
                                    GramFunnels automates this exact workflow 24/7:
                                </p>

                                <ul className="mt-6 space-y-4">
                                    <li className="flex items-start gap-3">
                                        <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.16)] p-2">
                                            <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                        </div>
                                        <span className="text-base font-medium md:text-lg" style={{ color: colors.primaryText }}>
                                            Identify Target Customers
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-3">
                                        <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.16)] p-2">
                                            <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                        </div>
                                        <span className="text-base font-medium md:text-lg" style={{ color: colors.primaryText }}>
                                            Initiate Conversations
                                        </span>
                                    </li>
                                    <li className="flex items-start gap-3">
                                        <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.16)] p-2">
                                            <CheckCircle size={16} style={{ color: colors.primaryText }} />
                                        </div>
                                        <span className="text-base font-medium md:text-lg" style={{ color: colors.primaryText }}>
                                            Close Deals While You Sleep
                                        </span>
                                    </li>
                                </ul>

                                <div className="mt-10">
                                    <a
                                        href="#pricing"
                                        className="inline-block rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Automate My Sales Now
                                    </a>
                                </div>
                            </div>

                            <div className="flex items-center justify-center">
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
                                            src="/landing/forbes.png"
                                            alt="Forbes Article - DM Sales Strategy"
                                            className="h-auto w-full"
                                            style={{ filter: 'brightness(1.06) contrast(1.06)' }}
                                        />
                                    </div>
                                </div>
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
                                <h2 className="text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    What Can GramFunnels Actually Do?
                                </h2>
                                <p className="mt-5 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    Look, we get it. You're drowning in manual DM work and missed follow-ups. Here's what GramFunnels handles for you - so you can focus on closing deals instead of sending messages all day.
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

                    {/* All-In-One Platform Features */}
                    <section
                        className="relative px-6 py-24"
                        style={{
                            background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)'
                        }}
                    >
                        <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                                backgroundImage: 'radial-gradient(circle at bottom, rgba(25,118,210,0.15), transparent 50%)'
                            }}
                        />

                        <div className="relative mx-auto max-w-6xl">
                            <div className="text-center">
                                <span
                                    className="inline-block rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em]"
                                    style={{ borderColor: 'rgba(245,245,245,0.12)', color: colors.secondaryText }}
                                >
                                    Everything You Need In One Place
                                </span>
                                <h2
                                    className="mt-6 text-4xl font-bold md:text-5xl lg:text-6xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400,
                                        letterSpacing: '0.02em'
                                    }}
                                >
                                    COMPLETE INSTAGRAM & X<br />AUTOMATION PLATFORM
                                </h2>
                                <p className="mt-5 text-sm uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    11 powerful features working together
                                </p>
                            </div>

                            <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {allInOneFeatures.map((feature) => (
                                    <div
                                        key={feature.title}
                                        className="group rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1"
                                        style={{
                                            background: 'linear-gradient(160deg, rgba(25,118,210,0.08) 0%, rgba(18,18,26,0.85) 100%)',
                                            borderColor: 'rgba(245,245,245,0.06)',
                                            boxShadow: '0 10px 40px rgba(0,0,0,0.3)'
                                        }}
                                    >
                                        <div
                                            className="inline-flex h-14 w-14 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                                            style={{
                                                background: 'linear-gradient(135deg, rgba(25,118,210,0.2) 0%, rgba(13,71,161,0.15) 100%)',
                                                boxShadow: '0 8px 20px rgba(25,118,210,0.2)'
                                            }}
                                        >
                                            <feature.icon size={26} style={{ color: colors.primaryText }} />
                                        </div>
                                        <h3 className="mt-5 text-lg font-bold" style={{ color: colors.primaryText }}>
                                            {feature.title}
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            {feature.description}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Cold Outreach Comparison */}
                    <section className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-6xl">
                            <div className="mb-12 text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Sales teams feel the difference
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    The old way burns time. The GramFunnels way books pipeline.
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
                                        The manual grind
                                    </h3>
                                    <h4 className="mt-3 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Cold outreach without GramFunnels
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
                                        The GramFunnels advantage
                                    </h3>
                                    <h4 className="mt-3 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                        Cold outreach with our automation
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

                    {/* Orchestration Section */}
                    {/*<section className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>*/}
                    {/*    <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-[1.05fr,1fr]">*/}
                    {/*        <div className="order-2 lg:order-1">*/}
                    {/*            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>*/}
                    {/*                Automated, never impersonal*/}
                    {/*            </span>*/}
                    {/*            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>*/}
                    {/*                Orchestrate DM journeys that adapt in real time.*/}
                    {/*            </h2>*/}
                    {/*            <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>*/}
                    {/*                Build multi-touch conversations with conditional logic, persona-aware copy, and built-in fail-safes so every reply feels intentional.*/}
                    {/*            </p>*/}

                    {/*            <div className="mt-10 space-y-4">*/}
                    {/*                {orchestrationChecklist.map((item) => (*/}
                    {/*                    <div key={item} className="flex items-start gap-3">*/}
                    {/*                        <div className="mt-1 rounded-full bg-[rgba(25,118,210,0.16)] p-2">*/}
                    {/*                            <CheckCircle size={16} style={{ color: colors.primaryText }} />*/}
                    {/*                        </div>*/}
                    {/*                        <span className="text-sm md:text-base" style={{ color: colors.primaryText }}>*/}
                    {/*                            {item}*/}
                    {/*                        </span>*/}
                    {/*                    </div>*/}
                    {/*                ))}*/}
                    {/*            </div>*/}

                    {/*            <a*/}
                    {/*                href="https://cal.com/gramfunnels/15min"*/}
                    {/*                className="mt-10 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em]"*/}
                    {/*                style={{ color: colors.secondaryText }}*/}
                    {/*            >*/}
                    {/*                See It In Action (Demo)*/}
                    {/*                <ArrowRight size={16} />*/}
                    {/*            </a>*/}
                    {/*        </div>*/}

                    {/*        <div className="order-1 lg:order-2">*/}
                    {/*            <div*/}
                    {/*                className="relative rounded-[32px] border p-4"*/}
                    {/*                style={{*/}
                    {/*                    background: 'linear-gradient(160deg, rgba(25,118,210,0.12) 0%, rgba(18,18,26,0.65) 100%)',*/}
                    {/*                    borderColor: 'rgba(245,245,245,0.06)',*/}
                    {/*                    boxShadow: '0 40px 80px rgba(0,0,0,0.5)'*/}
                    {/*                }}*/}
                    {/*            >*/}
                    {/*                <div className="overflow-hidden rounded-3xl border" style={{ borderColor: 'rgba(245,245,245,0.08)' }}>*/}
                    {/*                    <img*/}
                    {/*                        src="/landing/featuretwo.png"*/}
                    {/*                        alt="Sequence builder interface"*/}
                    {/*                        className="h-auto w-full"*/}
                    {/*                        style={{ filter: 'brightness(1.05) contrast(1.05)' }}*/}
                    {/*                    />*/}
                    {/*                </div>*/}
                    {/*            </div>*/}
                    {/*        </div>*/}
                    {/*    </div>*/}
                    {/*</section>*/}

                    {/* Platform Highlights */}
                    {/*<section className="px-6 py-24" style={{ background: 'linear-gradient(180deg, rgba(10,12,20,0.92) 0%, rgba(10,12,20,0.82) 100%)' }}>*/}
                    {/*    <div className="mx-auto max-w-6xl">*/}
                    {/*        <div className="grid gap-8 md:grid-cols-3">*/}
                    {/*            {platformHighlights.map((highlight) => (*/}
                    {/*                <div*/}
                    {/*                    key={highlight.title}*/}
                    {/*                    className="flex h-full flex-col gap-5 rounded-3xl border p-8"*/}
                    {/*                    style={glassCardStyle}*/}
                    {/*                >*/}
                    {/*                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'rgba(25,118,210,0.15)' }}>*/}
                    {/*                        <highlight.icon size={24} style={{ color: colors.primaryText }} />*/}
                    {/*                    </div>*/}
                    {/*                    <h3 className="text-xl font-semibold" style={{ color: colors.primaryText }}>*/}
                    {/*                        {highlight.title}*/}
                    {/*                    </h3>*/}
                    {/*                    <p className="text-sm leading-relaxed" style={{ color: colors.secondaryText }}>*/}
                    {/*                        {highlight.copy}*/}
                    {/*                    </p>*/}
                    {/*                </div>*/}
                    {/*            ))}*/}
                    {/*        </div>*/}
                    {/*    </div>*/}
                    {/*</section>*/}

                    {/* Workflow */}
                    {/*<section*/}
                    {/*    id="workflow"*/}
                    {/*    className="px-6 py-24"*/}
                    {/*    style={{ backgroundColor: colors.backgroundCard }}*/}
                    {/*>*/}
                    {/*    <div className="mx-auto max-w-6xl">*/}
                    {/*        <div className="mb-12 max-w-3xl">*/}
                    {/*            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>*/}
                    {/*                How it works*/}
                    {/*            </span>*/}
                    {/*            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>*/}
                    {/*                Launch in days, scale for years.*/}
                    {/*            </h2>*/}
                    {/*        </div>*/}

                    {/*        <div className="grid gap-8 md:grid-cols-3">*/}
                    {/*            {workflowSteps.map((step) => (*/}
                    {/*                <div*/}
                    {/*                    key={step.title}*/}
                    {/*                    className="h-full rounded-3xl border p-8"*/}
                    {/*                    style={glassCardStyle}*/}
                    {/*                >*/}
                    {/*                    <span className="text-xs font-semibold uppercase tracking-[0.32em]" style={{ color: colors.secondaryText }}>*/}
                    {/*                        {step.step}*/}
                    {/*                    </span>*/}
                    {/*                    <h3 className="mt-4 text-xl font-semibold" style={{ color: colors.primaryText }}>*/}
                    {/*                        {step.title}*/}
                    {/*                    </h3>*/}
                    {/*                    <p className="mt-4 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>*/}
                    {/*                        {step.copy}*/}
                    {/*                    </p>*/}
                    {/*                </div>*/}
                    {/*            ))}*/}
                    {/*        </div>*/}
                    {/*    </div>*/}
                    {/*</section>*/}

                    {/* Demo */}
                    {/*<section id="demo" className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>*/}
                    {/*    <div className="mx-auto max-w-5xl text-center">*/}
                    {/*        <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>*/}
                    {/*            In-platform walkthrough*/}
                    {/*        </span>*/}
                    {/*        <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>*/}
                    {/*            See exactly how GramFunnels runs Instagram and X cold outreach for you.*/}
                    {/*        </h2>*/}
                    {/*        <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>*/}
                    {/*            A bite-sized demo showing cold audience targeting, multi-touch DM sequencing, safety controls, analytics, and how agencies manage dozens of accounts effortlessly.*/}
                    {/*        </p>*/}

                    {/*        <div*/}
                    {/*            className="mt-12 overflow-hidden rounded-[32px] border p-4"*/}
                    {/*            style={{*/}
                    {/*                background: 'linear-gradient(160deg, rgba(25,118,210,0.15) 0%, rgba(18,18,26,0.7) 100%)',*/}
                    {/*                borderColor: 'rgba(245,245,245,0.06)',*/}
                    {/*                boxShadow: '0 40px 90px rgba(0,0,0,0.55)'*/}
                    {/*            }}*/}
                    {/*        >*/}
                    {/*            <div className="overflow-hidden rounded-3xl border" style={{ borderColor: 'rgba(245,245,245,0.08)' }}>*/}
                    {/*                <img*/}
                    {/*                    src="/screenshot.png"*/}
                    {/*                    alt="GramFunnels Demo"*/}
                    {/*                    className="h-auto w-full"*/}
                    {/*                    style={{ filter: 'brightness(1.06) contrast(1.06)' }}*/}
                    {/*                />*/}
                    {/*            </div>*/}
                    {/*        </div>*/}
                    {/*    </div>*/}
                    {/*</section>*/}

                    {/* Pricing Section */}
                    <section id="pricing" className="px-6 py-24" style={{ backgroundColor: colors.backgroundDark }}>
                        <div className="mx-auto max-w-7xl">
                            <div className="text-center md:mx-auto md:max-w-3xl">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Limited Time Offer
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Choose Your Plan
                                </h2>
                                <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    Start with our flexible monthly plan, scale with our agency option, or get guaranteed results with our done-for-you service.
                                </p>
                            </div>

                            <div className="mt-16 grid gap-8 lg:grid-cols-3">
                                {/* Growth Plan */}
                                <article
                                    className="relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(255,179,0,0.18) 0%, rgba(255,179,0,0.05) 55%, rgba(18,18,18,0.6) 100%)',
                                        borderColor: colors.gold
                                    }}
                                >
                                    <div className="relative flex h-full flex-col p-8">
                                        <h3 className="text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                            Growth
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            Instagram DM automation
                                        </p>

                                        {/* Account Selector */}
                                        <div className="mt-8">
                                            <label className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: colors.secondaryText }}>
                                                Number of Accounts (Max 10)
                                            </label>
                                            <select
                                                value={growthAccountCount}
                                                onChange={(e) => setGrowthAccountCount(parseInt(e.target.value))}
                                                className="mt-2 w-full rounded-xl border px-4 py-3 text-base font-semibold"
                                                style={{
                                                    backgroundColor: 'rgba(255,255,255,0.05)',
                                                    borderColor: 'rgba(245,245,245,0.12)',
                                                    color: colors.primaryText
                                                }}
                                            >
                                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                                                    <option key={num} value={num}>{num} Account{num > 1 ? 's' : ''}</option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Pricing Display */}
                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-4xl font-semibold" style={{ color: colors.primaryText }}>
                                                    ${getGrowthPricing().total}
                                                </span>
                                                <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: colors.gold }}>
                                                Free Trial • Cancel Anytime
                                            </p>
                                        </div>

                                        {/* Features */}
                                        <ul className="mt-8 flex-1 space-y-3">
                                            {baseFeatures.map((feature, index) => (
                                                <li key={index} className="flex items-start gap-3">
                                                    <CheckCircle size={18} style={{ color: colors.gold, flexShrink: 0, marginTop: 1 }} />
                                                    <span className="text-sm" style={{ color: colors.primaryText }}>
                                                        {feature}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={handleStartFreeTrialClick}
                                                className="w-full rounded-xl py-3 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={{
                                                    backgroundColor: colors.gold,
                                                    color: colors.backgroundDark,
                                                    boxShadow: '0 12px 30px rgba(255,179,0,0.4)'
                                                }}
                                            >
                                                Start Free Trial
                                            </button>
                                        </div>
                                    </div>
                                </article>

                                {/* Agency Plan */}
                                <article
                                    className="relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(13,71,161,0.18) 0%, rgba(13,71,161,0.05) 55%, rgba(18,18,18,0.6) 100%)',
                                        borderColor: colors.deepBlue
                                    }}
                                >
                                    <div className="relative flex h-full flex-col p-8">
                                        <span
                                            className="self-start rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}
                                        >
                                            FOR AGENCIES
                                        </span>

                                        <h3 className="mt-6 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                            Agency
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            Scale your outreach with 50 accounts
                                        </p>

                                        {/* Pricing Display */}
                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-4xl font-semibold" style={{ color: colors.primaryText }}>
                                                    $999
                                                </span>
                                                <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: colors.deepBlue }}>
                                                50 Accounts Included
                                            </p>
                                        </div>

                                        {/* Features */}
                                        <ul className="mt-8 flex-1 space-y-3">
                                            {agencyFeatures.map((feature, index) => (
                                                <li key={index} className="flex items-start gap-3">
                                                    <CheckCircle size={18} style={{ color: colors.deepBlue, flexShrink: 0, marginTop: 1 }} />
                                                    <span className="text-sm" style={{ color: colors.primaryText }}>
                                                        {feature}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={handleStartFreeTrialClick}
                                                className="w-full rounded-xl py-3 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={{
                                                    backgroundColor: colors.deepBlue,
                                                    color: colors.primaryText,
                                                    boxShadow: '0 12px 30px rgba(13,71,161,0.4)'
                                                }}
                                            >
                                                Get Started
                                            </button>
                                        </div>
                                    </div>
                                </article>

                                {/* Done-For-You Plan */}
                                <article
                                    className="relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(0,200,83,0.12) 0%, rgba(18,18,18,0.85) 65%)',
                                        borderColor: colors.success
                                    }}
                                >
                                    <div className="relative flex h-full flex-col p-8">
                                        <span
                                            className="self-start rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{ backgroundColor: colors.success, color: colors.backgroundDark }}
                                        >
                                            MOST POPULAR
                                        </span>

                                        <h3 className="mt-6 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                            Done-For-You
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            Distributed Account Architecture
                                        </p>

                                        {/* Pricing Display */}
                                        <div className="mt-6">
                                            <p className="text-xs font-semibold uppercase tracking-[0.2em] mb-3" style={{ color: colors.success }}>
                                                One-Time Payment
                                            </p>
                                            <div className="space-y-2">
                                                <div>
                                                    <div className="flex items-baseline gap-2">
                                                        <span className="text-5xl font-semibold" style={{ color: colors.primaryText }}>
                                                            $497
                                                        </span>
                                                        <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                            one-time
                                                        </span>
                                                    </div>
                                                    <p className="text-xs mt-2" style={{ color: colors.secondaryText }}>
                                                        No monthly fees for 12 months
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Features */}
                                        <ul className="mt-8 flex-1 space-y-3">
                                            {doneForYouFeatures.map((feature, index) => (
                                                <li key={index} className="flex items-start gap-3">
                                                    <CheckCircle size={18} style={{ color: colors.success, flexShrink: 0, marginTop: 1 }} />
                                                    <span className="text-sm" style={{ color: colors.primaryText }}>
                                                        {feature}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>


                                        <div className="mt-10">
                                            <button
                                                onClick={() => window.location.href = '/dfy'}
                                                className="w-full rounded-xl py-3 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={{
                                                    backgroundColor: colors.success,
                                                    color: colors.backgroundDark,
                                                    boxShadow: '0 10px 28px rgba(0,200,83,0.4)'
                                                }}
                                            >
                                                Learn More
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            </div>

                            {/* Money Back Guarantee CTA */}
                            <article
                                className="relative mt-8 rounded-3xl border p-8 transition-transform duration-300 hover:-translate-y-1"
                                style={{
                                    background: 'linear-gradient(140deg, rgba(25,118,210,0.12) 0%, rgba(13,71,161,0.05) 100%)',
                                    borderColor: 'rgba(25,118,210,0.4)'
                                }}
                            >
                                <div className="flex flex-col gap-6 text-left md:flex-row md:items-center md:justify-between">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                            30 Day Money Back Guarantee
                                        </p>
                                        <h3 className="mt-3 text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                            Risk-free. Full refund within 30 days.
                                        </h3>
                                        <p className="mt-2 text-sm" style={{ color: colors.secondaryText }}>
                                            Start in 2 minutes - Secure payment
                                        </p>
                                    </div>
                                    <button
                                        onClick={handleStartFreeTrialClick}
                                        className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                        style={primaryButtonStyle}
                                    >
                                        Get Instant Access
                                        <ArrowRight size={16} />
                                    </button>
                                </div>
                            </article>

                            {/* Enterprise / Done For You Plan */}
                            <article
                                className="relative mt-8 overflow-hidden rounded-3xl border p-8 transition-transform duration-300 hover:-translate-y-1"
                                style={{
                                    background: 'linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(18,18,18,0.8) 70%)',
                                    borderColor: colors.borderGray
                                }}
                            >
                                <div className="flex flex-col gap-6 text-left md:flex-row md:items-center md:justify-between">
                                    <div className="flex-1">
                                        <h3 className="text-2xl font-semibold" style={{ color: colors.primaryText }}>
                                            Enterprise - Done For You
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                            Monthly charges for full-service management • Expertise consultation included
                                        </p>
                                        <div className="mt-4">
                                            <span className="text-3xl font-semibold" style={{ color: colors.primaryText }}>
                                                Custom Pricing
                                            </span>
                                        </div>
                                        <ul className="mt-6 grid gap-3 md:grid-cols-2">
                                            <li className="flex items-start gap-2">
                                                <CheckCircle size={16} style={{ color: colors.primaryText, flexShrink: 0, marginTop: 2 }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    Full-service campaign setup
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle size={16} style={{ color: colors.primaryText, flexShrink: 0, marginTop: 2 }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    Dedicated account manager
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle size={16} style={{ color: colors.primaryText, flexShrink: 0, marginTop: 2 }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    White-glove onboarding
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle size={16} style={{ color: colors.primaryText, flexShrink: 0, marginTop: 2 }} />
                                                <span className="text-sm" style={{ color: colors.primaryText }}>
                                                    Monthly strategy sessions
                                                </span>
                                            </li>
                                        </ul>
                                    </div>
                                    <div className="shrink-0">
                                        <button
                                            onClick={() => window.location.href = '/dfy'}
                                            className="w-full md:w-auto rounded-full px-8 py-3 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                            style={{
                                                backgroundColor: colors.primaryText,
                                                color: colors.backgroundDark,
                                                boxShadow: '0 12px 30px rgba(245,245,245,0.25)'
                                            }}
                                        >
                                            Learn More
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </section>
                    {/* FAQ */}
                    <section id="faq" className="px-6 py-24" style={{ backgroundColor: colors.backgroundCard }}>
                        <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[0.9fr,1.1fr]">
                            <div>
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                    Questions
                                </span>
                                <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                    Answers for founders who demand more.
                                </h2>
                                <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                    We work hands-on with every customer. If you need clarity, our team is one Calendly link away.
                                </p>

                                <div className="mt-8 rounded-3xl border p-6" style={glassCardStyle}>
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.24em]" style={{ color: colors.primaryText }}>
                                        Prefer a guided tour?
                                    </h3>
                                    <p className="mt-3 text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                        Book 15 minutes with our founder and walk through your use case live.
                                    </p>
                                    <a
                                        href="https://cal.com/gramfunnels/15min"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em]"
                                        style={{ color: colors.primaryText }}
                                    >
                                        Book a call →
                                    </a>
                                </div>
                            </div>

                            <div className="space-y-5">
                                {faqData.map((faq, index) => {
                                    const isOpen = openFaq === index;
                                    return (
                                        <div
                                            key={faq.question}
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
                                                    {faq.question}
                                                </span>
                                                <span style={{ color: colors.deepBlue }}>
                                                    {isOpen ? '−' : '+'}
                                                </span>
                                            </button>
                                            {isOpen && (
                                                <div className="px-6 pb-6">
                                                    <p className="text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                                        {faq.answer}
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
                            className="mx-auto max-w-4xl rounded-[40px] border px-10 py-14 text-center"
                            style={{
                                background: 'linear-gradient(160deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 100%)',
                                borderColor: 'rgba(245,245,245,0.08)',
                                boxShadow: '0 35px 85px rgba(0,0,0,0.55)'
                            }}
                        >
                            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                Stop wasting hours on manual DMs
                            </span>
                            <h2 className="mt-5 text-4xl font-semibold md:text-5xl" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                                Start Getting Leads on Autopilot
                            </h2>
                            <p className="mt-6 text-base leading-relaxed md:text-lg" style={{ color: colors.secondaryText }}>
                                Set it up once. Wake up to qualified leads in your inbox every day.
                            </p>

                            <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                                <button
                                    onClick={handleStartFreeTrialClick}
                                    className="w-full rounded-full px-8 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Get Instant Access
                                </button>
                                <a
                                    href="https://cal.com/gramfunnels/15min"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    See It In Action (Demo) →
                                </a>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="px-6 py-16" style={{ backgroundColor: colors.backgroundDark, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="mx-auto max-w-6xl">
                        <div className="grid gap-12 md:grid-cols-[1.1fr,1fr]">
                            <div>
                                <div className="flex items-center gap-3">
                                    <img src="/logo.png" alt="GramFunnels" className="h-9 w-9 rounded-xl" />
                                    <span className="text-lg font-semibold tracking-wide" style={{ color: colors.primaryText }}>
                                        GramFunnels
                                    </span>
                                </div>
                                <p className="mt-4 max-w-md text-sm leading-relaxed" style={{ color: colors.secondaryText }}>
                                    Automate your outreach with AI-personalized DMs, enterprise safety, and analytics that prove revenue impact.
                                </p>
                            </div>

                            <div className="grid gap-6 text-sm md:grid-cols-2">
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        Platform
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="#features" style={{ color: colors.primaryText }}>Features</a></li>
                                        <li><a href="#workflow" style={{ color: colors.primaryText }}>Workflow</a></li>
                                        <li><a href="#pricing" style={{ color: colors.primaryText }}>Pricing</a></li>
                                    </ul>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>
                                        Company
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="mailto:hello@gramfunnels.com" style={{ color: colors.primaryText }}>Email</a></li>
                                        <li><a href="https://cal.com/gramfunnels/15min" target="_blank" rel="noopener noreferrer" style={{ color: colors.primaryText }}>Book a call</a></li>
                                        <li><a href="#faq" style={{ color: colors.primaryText }}>Support</a></li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.08)] pt-6 text-xs text-[rgba(255,255,255,0.45)] md:flex-row">
                            <div className="flex items-center gap-3">
                                <img
                                    src="/founder.png"
                                    alt="Fort Michael"
                                    className="h-10 w-10 rounded-xl border border-[rgba(255,255,255,0.12)]"
                                />
                                <div>
                                    <p className="font-semibold text-[rgba(255,255,255,0.7)]">Fort Michael</p>
                                    <p>Founder & CEO @ GramFunnels</p>
                                </div>
                            </div>
                            <p>© {new Date().getFullYear()} GramFunnels. All rights reserved.</p>
                        </div>
                    </div>
                </footer>
            </div>

            <style>{`
            
            @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');
            
                input[type="range"] {
                    -webkit-appearance: none;
                    appearance: none;
                }
                input[type="range"]::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    appearance: none;
                    width: 20px;
                    height: 20px;
                    border-radius: 50%;
                    background: ${colors.primaryText};
                    cursor: pointer;
                    border: 2px solid rgba(18,18,26,0.9);
                }
                input[type="range"]::-moz-range-thumb {
                    width: 20px;
                    height: 20px;
                    border-radius: 50%;
                    background: ${colors.primaryText};
                    cursor: pointer;
                    border: 2px solid rgba(18,18,26,0.9);
                }
            `}</style>


        </div>
    );
};

export default GramFunnelsLanding;
