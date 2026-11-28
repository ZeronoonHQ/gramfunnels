import React, { useState, useEffect } from 'react';
import {
    CheckCircle, ArrowRight, Menu, X,
    Target, Phone, Calendar, Shield, Zap,
    TrendingUp, Users, Clock, Mail, Search,
    BarChart3, Sparkles, MessageSquare
} from 'lucide-react';
import { useAuthState } from '../utils/auth';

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

const OutboundLanding = () => {
    const { user } = useAuthState();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [openFaq, setOpenFaq] = useState<number | null>(null);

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

    const processSteps = [
        {
            step: '01',
            icon: Search,
            title: 'Map',
            description: 'We identify stacked signals-people engaging with your competitors, searching for solutions, showing live buying behavior. This is your Demand Surface.',
            detail: 'Live intent signals mapped'
        },
        {
            step: '02',
            icon: Mail,
            title: 'Intercept',
            description: 'Controlled outreach via external infrastructure. Your brand stays protected. We test messaging, positioning, and offer-market fit in real time.',
            detail: 'Zero risk to your accounts'
        },
        {
            step: '03',
            icon: Calendar,
            title: 'Convert',
            description: 'Qualified leads flow in, pipeline grows, and calls land on your calendar. You scale what works-backed by real buyer intent, not assumptions.',
            detail: 'Pipeline, not guesswork'
        }
    ];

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

    const painPoints = [
        'Cold outreach with zero signal-spraying messages and hoping something sticks',
        'Wasting hours on prospects who were never going to buy',
        'Guessing at positioning while your pipeline stays empty',
        'Scaling outbound channels that never had intent in the first place',
        'Hiring SDRs before you know where real demand lives'
    ];

    const whyItWorks = [
        {
            icon: Target,
            title: 'Demand Surface Mapping',
            description: 'We don\'t guess. We identify 300+ live intent signals-people already raising their hands for solutions like yours.'
        },
        {
            icon: Sparkles,
            title: 'External Infrastructure',
            description: 'Your brand stays protected. We intercept demand through isolated systems. Zero risk to your LinkedIn or domain reputation.'
        },
        {
            icon: Shield,
            title: 'The Intelligence Layer',
            description: 'We don\'t just send messages. We map who responds, why they respond, and what they actually want. This is market research that sells.'
        },
        {
            icon: BarChart3,
            title: 'Signal Before Scale',
            description: 'Know your market wants your offer before you invest in a team. Real intent data first. Scale second.'
        }
    ];

    const caseStudies = [
        {
            company: 'B2B SaaS Startup',
            industry: 'HR Tech',
            result: '47 qualified calls',
            timeframe: '90 days',
            quote: 'We went from struggling to book demos to having more qualified calls than our sales team could handle.',
            metric: '312% pipeline increase'
        },
        {
            company: 'Marketing Agency',
            industry: 'Digital Services',
            result: '28 booked calls',
            timeframe: '60 days',
            quote: 'The quality of leads was incredible. These were decision-makers who actually wanted to talk.',
            metric: '$180K in closed deals'
        },
        {
            company: 'Consulting Firm',
            industry: 'Strategy',
            result: '35 qualified meetings',
            timeframe: '75 days',
            quote: 'Finally, an outbound solution that delivers. We\'ve tried everything else.',
            metric: '8 new enterprise clients'
        }
    ];

    const faqData = [
        {
            question: "What is intent interception and how does it work?",
            answer: "Intent interception identifies people already showing buying signals-engaging with competitors, searching for solutions, exhibiting live purchase behavior-and reaches them before anyone else. Instead of cold outreach, you're contacting prospects who are actively looking for what you sell."
        },
        {
            question: "How is this different from hiring an SDR or agency?",
            answer: "SDRs and agencies blast cold lists and hope for replies. We start with intent data-real signals that tell us who's ready to buy right now. That means higher reply rates, better-qualified calls, and no wasted effort on prospects who were never in-market."
        },
        {
            question: "What is the 'Demand Surface'?",
            answer: "It's the map of people already raising their hands for solutions like yours-engaging with competitors, searching for relevant topics, showing buying behavior. We don't create demand. We intercept demand that already exists. Your Demand Surface tells us exactly where to aim."
        },
        {
            question: "Will this put my LinkedIn account at risk?",
            answer: "No. All outreach runs through external infrastructure-isolated systems that never touch your personal accounts. 100% brand safety. Your reputation stays protected while we generate pipeline."
        },
        {
            question: "How quickly will I see results?",
            answer: "Most clients see their first qualified replies within the first two weeks. The Done-For-You plan guarantees 20 booked calls within 60 days, or you get a full setup refund."
        },
        {
            question: "What's included in the $99/mo Starter plan?",
            answer: "You get 2 LinkedIn accounts, 1 fully automated AI SDR account, AI-personalized outreach messaging, and 100% brand-safe external infrastructure. It's an always-on outreach engine that finds and contacts high-intent prospects for you."
        },
        {
            question: "What about the Done-For-You plan and the guarantee?",
            answer: "The $500/mo Done-For-You plan includes everything: Demand Surface mapping, full-scale intent interception, inbox management, warm handoffs, and calls booked directly to your calendar. If we don't deliver 20 booked calls in 60 days, you get a full setup refund."
        }
    ];


    const handleBookPilot = () => {
        window.location.href = user ? '/dashboard' : '/login';
    };

    const handleBookCall = () => {
        window.location.href = 'https://cal.com/gramfunnels/10-min-signal-calibration';
    };

    const handleStarterCheckout = () => {
        window.location.href = user ? '/dashboard' : '/login';
    };

    const handleLearnMore = () => {
        document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
    };

    const toggleFaq = (index: number) => {
        setOpenFaq(openFaq === index ? null : index);
    };

    let h1 = <>Stop Guessing</>;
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
                {/* Promo Banner */}
                {/*<div*/}
                {/*    className="relative border-b"*/}
                {/*    style={{*/}
                {/*        background: colors.success,*/}
                {/*        borderColor: 'rgba(0,0,0,0.1)'*/}
                {/*    }}*/}
                {/*>*/}
                {/*    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">*/}
                {/*        <p className="flex-1 text-center text-sm font-medium sm:text-left" style={{ color: colors.backgroundDark }}>*/}
                {/*            <span className="font-bold">20 BOOKED CALLS GUARANTEED</span>*/}
                {/*            <span className="hidden sm:inline"> - Or Your Money Back</span>*/}
                {/*        </p>*/}
                {/*        <a*/}
                {/*            href="#pricing"*/}
                {/*            className="shrink-0 rounded-full px-5 py-2 text-sm font-semibold transition-transform hover:scale-105"*/}
                {/*            style={{ backgroundColor: colors.backgroundDark, color: colors.success }}*/}
                {/*        >*/}
                {/*            See Pricing*/}
                {/*        </a>*/}
                {/*    </div>*/}
                {/*</div>*/}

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
                            <img className="h-10 w-10 rounded-xl" src="/logo.png" alt="GramFunnels logo"/>
                            <span className="text-lg font-semibold tracking-wide" style={{color: colors.primaryText}}>
                                Gram<span style={{color: colors.deepBlue}}>Funnels</span>
                            </span>
                        </div>

                        <div className="hidden items-center gap-10 md:flex">
                            <a href="#how-it-works"
                               className="text-sm font-medium transition-colors duration-200 hover:opacity-80"
                               style={{color: colors.secondaryText}}>
                                How It Works
                            </a>
                            <a href="#results"
                               className="text-sm font-medium transition-colors duration-200 hover:opacity-80"
                               style={{color: colors.secondaryText}}>
                                Results
                            </a>
                            <a href="#pricing"
                               className="text-sm font-medium transition-colors duration-200 hover:opacity-80"
                               style={{color: colors.secondaryText}}>
                                Pricing
                            </a>
                            <a href="#faq"
                               className="text-sm font-medium transition-colors duration-200 hover:opacity-80"
                               style={{color: colors.secondaryText}}>
                                FAQ
                            </a>
                        </div>

                        <div className="hidden items-center gap-4 md:flex">
                            <button
                                onClick={handleBookPilot}
                                className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em] transition-transform duration-300 hover:-translate-y-0.5"
                                style={primaryButtonStyle}
                            >
                                {user ? 'Dashboard' : 'Try GramFunnels For Free'}
                            </button>
                        </div>

                        <button
                            className="inline-flex h-12 w-12 items-center justify-center rounded-full border md:hidden"
                            style={{borderColor: 'rgba(245,245,245,0.16)', color: colors.primaryText}}
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                        >
                            {isMenuOpen ? <X size={20}/> : <Menu size={20}/>}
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
                                    {href: '#how-it-works', label: 'How It Works'},
                                    {href: '#results', label: 'Results'},
                                    {href: '#pricing', label: 'Pricing'},
                                    {href: '#faq', label: 'FAQ'}
                                ].map((link) => (
                                    <a
                                        key={link.href}
                                        href={link.href}
                                        onClick={() => setIsMenuOpen(false)}
                                        className="font-medium"
                                        style={{color: colors.primaryText}}
                                    >
                                        {link.label}
                                    </a>
                                ))}
                            </div>

                            <div className="flex flex-col gap-3 pt-4">
                                <button
                                    onClick={() => {
                                        handleBookPilot();
                                        setIsMenuOpen(false);
                                    }}
                                    className="rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.24em]"
                                    style={primaryButtonStyle}
                                >
                                    Try GramFunnels For Free
                                </button>
                            </div>
                        </div>
                    )}
                </nav>

                <main>
                    {/* Hero Section */}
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
                                style={{borderColor: 'rgba(245,245,245,0.12)', color: colors.secondaryText}}
                            >
                                Add 20+ sales calls in 60 days
  or your money back
                            </span>

                            <h1
                                className="mt-6 text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-tight text-white"
                                style={{
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400
                                }}
                            >
                                Intercept Buyers Already <br/>
                                <span style={{color: colors.success}}>Raising Their Hand</span>
                            </h1>

                            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-center">
                                <button
                                    onClick={handleBookPilot}
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Try GramFunnels For Free
                                </button>
                                <button
                                    onClick={handleLearnMore}
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    See How It Works
                                </button>
                            </div>

                            <p className="mt-4 text-xs uppercase tracking-[0.28em]"
                               style={{color: colors.secondaryText}}>
                                Map your Demand Surface. Intercept live intent. Know the truth before you scale.
                            </p>

                            {/* Hero Video */}
                            <div className="relative mt-16">
                                <div
                                    className="relative rounded-[32px] border p-4"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(25,118,210,0.15) 0%, rgba(18,18,26,0.65) 100%)',
                                        borderColor: 'rgba(245,245,245,0.06)',
                                        boxShadow: '0 45px 90px rgba(0,0,0,0.55)'
                                    }}
                                >
                                    <div className="overflow-hidden rounded-3xl border"
                                         style={{borderColor: 'rgba(245,245,245,0.08)', filter: 'brightness(1.06) contrast(1.06)'}}>
                                        <wistia-player media-id="q428gj3thh" aspect="1.7777777777777777"></wistia-player>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Problem Section */}
                    <section
                        className="px-6 py-24"
                        style={{backgroundColor: colors.backgroundCard}}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="grid gap-16 lg:grid-cols-2 lg:items-center">
                                <div>
                                    <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                          style={{color: colors.error}}>
                                        The Problem
                                    </span>
                                    <h2
                                        className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                        style={{
                                            color: colors.primaryText,
                                            fontFamily: '"Anton SC", sans-serif',
                                            fontWeight: 400
                                        }}
                                    >
                                        The Outbound Guessing Game.
                                    </h2>
                                    <p className="mt-6 text-base leading-relaxed md:text-lg"
                                       style={{color: colors.secondaryText}}>
                                        Most founders waste months on outbound that goes nowhere. They hire SDRs, buy
                                        tools, build sequences-all without knowing if their market is actually in-market.
                                        No intent data. No signal. Just noise.
                                    </p>

                                    <ul className="mt-10 space-y-4">
                                        {painPoints.map((pain) => (
                                            <li key={pain} className="flex items-start gap-3">
                                                <div className="mt-1 rounded-full bg-[rgba(211,47,47,0.16)] p-2">
                                                    <X size={14} style={{color: colors.error}}/>
                                                </div>
                                                <span className="text-sm md:text-base"
                                                      style={{color: colors.secondaryText}}>
                                                    {pain}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div
                                    className="rounded-3xl border p-8"
                                    style={{
                                        background: 'linear-gradient(160deg, rgba(0,200,83,0.08) 0%, rgba(18,18,26,0.85) 100%)',
                                        borderColor: 'rgba(0,200,83,0.25)'
                                    }}
                                >
                                    <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                          style={{color: colors.success}}>
                                        The Solution
                                    </span>
                                    <h3
                                        className="mt-5 text-2xl md:text-3xl"
                                        style={{
                                            color: colors.primaryText,
                                            fontFamily: '"Anton SC", sans-serif',
                                            fontWeight: 400
                                        }}
                                    >
                                        The Intelligence Layer.<br/>Signal Before Scale.
                                    </h3>
                                    <p className="mt-6 text-base leading-relaxed" style={{color: colors.secondaryText}}>
                                        We don't just send messages. We map the Demand Surface-people already raising
                                        their hands for your competitors. Then we intercept that intent and prove
                                        whether your market actually wants what you're selling.
                                    </p>
                                    <ul className="mt-8 space-y-4">
                                        <li className="flex items-start gap-3">
                                            <div className="mt-1 rounded-full bg-[rgba(0,200,83,0.16)] p-2">
                                                <CheckCircle size={14} style={{color: colors.success}}/>
                                            </div>
                                            <span className="text-sm md:text-base" style={{color: colors.primaryText}}>
                                                Map 300+ live intent signals in your market
                                            </span>
                                        </li>
                                        <li className="flex items-start gap-3">
                                            <div className="mt-1 rounded-full bg-[rgba(0,200,83,0.16)] p-2">
                                                <CheckCircle size={14} style={{color: colors.success}}/>
                                            </div>
                                            <span className="text-sm md:text-base" style={{color: colors.primaryText}}>
                                                Generate qualified sales calls on autopilot
                                            </span>
                                        </li>
                                        <li className="flex items-start gap-3">
                                            <div className="mt-1 rounded-full bg-[rgba(0,200,83,0.16)] p-2">
                                                <CheckCircle size={14} style={{color: colors.success}}/>
                                            </div>
                                            <span className="text-sm md:text-base" style={{color: colors.primaryText}}>
                                                Scale with confidence-backed by real intent data
                                            </span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* How It Works Section */}
                    <section
                        id="how-it-works"
                        className="px-6 py-24"
                        style={{backgroundColor: colors.backgroundDark}}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                      style={{color: colors.secondaryText}}>
                                    How It Works
                                </span>
                                <h2
                                    className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    The Intent Interception Process
                                </h2>
                                <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed md:text-lg"
                                   style={{color: colors.secondaryText}}>
                                    Three phases. One outcome: A pipeline full of buyers who already want what you're
                                    selling.
                                </p>
                            </div>

                            <div className="mt-16 grid gap-8 md:grid-cols-3">
                                {processSteps.map((step) => (
                                    <div
                                        key={step.title}
                                        className="group rounded-3xl border p-8 transition-all duration-300 hover:-translate-y-1"
                                        style={glassCardStyle}
                                    >
                                        <span className="text-xs font-semibold uppercase tracking-[0.32em]"
                                              style={{color: colors.deepBlue}}>
                                            Step {step.step}
                                        </span>
                                        <div
                                            className="mt-6 flex h-14 w-14 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                                            style={{
                                                background: 'linear-gradient(135deg, rgba(25,118,210,0.2) 0%, rgba(13,71,161,0.15) 100%)',
                                                boxShadow: '0 8px 20px rgba(25,118,210,0.2)'
                                            }}
                                        >
                                            <step.icon size={26} style={{color: colors.primaryText}}/>
                                        </div>
                                        <h3 className="mt-5 text-xl font-semibold" style={{color: colors.primaryText}}>
                                            {step.title}
                                        </h3>
                                        <p className="mt-4 text-sm leading-relaxed"
                                           style={{color: colors.secondaryText}}>
                                            {step.description}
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

                    {/* Why It Works Section */}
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
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                      style={{color: colors.secondaryText}}>
                                    Why It Works
                                </span>
                                <h2
                                    className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    The Intelligence Advantage
                                </h2>
                            </div>

                            <div className="mt-16 grid gap-6 md:grid-cols-2">
                                {whyItWorks.map((item) => (
                                    <div
                                        key={item.title}
                                        className="group rounded-2xl border p-8 transition-all duration-300 hover:-translate-y-1"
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
                                            <item.icon size={26} style={{color: colors.primaryText}}/>
                                        </div>
                                        <h3 className="mt-5 text-xl font-bold" style={{color: colors.primaryText}}>
                                            {item.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed"
                                           style={{color: colors.secondaryText}}>
                                            {item.description}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Guarantee Section */}
                    <section
                        className="px-6 py-24"
                        style={{backgroundColor: colors.backgroundCard}}
                    >
                        <div className="mx-auto max-w-4xl text-center">
                            <div
                                className="rounded-[40px] border px-8 py-16 md:px-16"
                                style={{
                                    background: 'linear-gradient(160deg, rgba(0,200,83,0.12) 0%, rgba(0,200,83,0.03) 100%)',
                                    borderColor: 'rgba(0,200,83,0.35)',
                                    boxShadow: '0 35px 85px rgba(0,0,0,0.4)'
                                }}
                            >
                                <div
                                    className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl"
                                    style={{
                                        background: 'linear-gradient(135deg, rgba(0,200,83,0.25) 0%, rgba(0,200,83,0.1) 100%)',
                                        boxShadow: '0 12px 30px rgba(0,200,83,0.25)'
                                    }}
                                >
                                    <Shield size={36} style={{color: colors.success}}/>
                                </div>

                                <h2
                                    className="mt-8 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    The 20-Call Guarantee
                                </h2>

                                <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed md:text-lg"
                                   style={{color: colors.secondaryText}}>
                                    Our Done-For-You Intent Engine delivers
                                    20 qualified, booked sales calls within 60 days-or you get a <strong
                                    style={{color: colors.primaryText}}>full setup refund</strong>. We only scale what's
                                    working.
                                </p>

                                <div className="mt-10 flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
                                    <div className="text-center">
                                        <span className="text-4xl font-bold" style={{color: colors.success}}>20</span>
                                        <p className="mt-1 text-xs uppercase tracking-[0.2em]"
                                           style={{color: colors.secondaryText}}>Booked Calls</p>
                                    </div>
                                    <div className="hidden h-12 w-px sm:block"
                                         style={{backgroundColor: 'rgba(255,255,255,0.1)'}}/>
                                    <div className="text-center">
                                        <span className="text-4xl font-bold" style={{color: colors.success}}>60</span>
                                        <p className="mt-1 text-xs uppercase tracking-[0.2em]"
                                           style={{color: colors.secondaryText}}>Days</p>
                                    </div>
                                    <div className="hidden h-12 w-px sm:block"
                                         style={{backgroundColor: 'rgba(255,255,255,0.1)'}}/>
                                    <div className="text-center">
                                        <span className="text-4xl font-bold" style={{color: colors.success}}>100%</span>
                                        <p className="mt-1 text-xs uppercase tracking-[0.2em]"
                                           style={{color: colors.secondaryText}}>Setup Refund</p>
                                    </div>
                                </div>

                                <p className="mt-8 text-sm" style={{color: colors.mutedText}}>
                                    Signal first. Scale second. Guarantee applies to the Done-For-You Intent Engine plan.
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Case Studies / Social Proof */}
                    {/*<section*/}
                    {/*    id="results"*/}
                    {/*    className="px-6 py-24"*/}
                    {/*    style={{ backgroundColor: colors.backgroundDark }}*/}
                    {/*>*/}
                    {/*    <div className="mx-auto max-w-6xl">*/}
                    {/*        <div className="text-center">*/}
                    {/*            <span className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: colors.secondaryText }}>*/}
                    {/*                Real Results*/}
                    {/*            </span>*/}
                    {/*            <h2*/}
                    {/*                className="mt-5 text-3xl md:text-4xl lg:text-5xl"*/}
                    {/*                style={{*/}
                    {/*                    color: colors.primaryText,*/}
                    {/*                    fontFamily: '"Anton SC", sans-serif',*/}
                    {/*                    fontWeight: 400*/}
                    {/*                }}*/}
                    {/*            >*/}
                    {/*                What Our Clients Achieve*/}
                    {/*            </h2>*/}
                    {/*        </div>*/}

                    {/*        <div className="mt-16 grid gap-8 lg:grid-cols-3">*/}
                    {/*            {caseStudies.map((study) => (*/}
                    {/*                <div*/}
                    {/*                    key={study.company}*/}
                    {/*                    className="flex flex-col rounded-3xl border p-8 transition-all duration-300 hover:-translate-y-1"*/}
                    {/*                    style={glassCardStyle}*/}
                    {/*                >*/}
                    {/*                    <div className="flex items-center gap-3">*/}
                    {/*                        <div*/}
                    {/*                            className="flex h-12 w-12 items-center justify-center rounded-xl"*/}
                    {/*                            style={{ backgroundColor: 'rgba(25,118,210,0.15)' }}*/}
                    {/*                        >*/}
                    {/*                            <TrendingUp size={22} style={{ color: colors.deepBlue }} />*/}
                    {/*                        </div>*/}
                    {/*                        <div>*/}
                    {/*                            <p className="text-sm font-semibold" style={{ color: colors.primaryText }}>{study.company}</p>*/}
                    {/*                            <p className="text-xs" style={{ color: colors.secondaryText }}>{study.industry}</p>*/}
                    {/*                        </div>*/}
                    {/*                    </div>*/}

                    {/*                    <div className="mt-6 flex-1">*/}
                    {/*                        <p className="text-sm italic leading-relaxed" style={{ color: colors.secondaryText }}>*/}
                    {/*                            "{study.quote}"*/}
                    {/*                        </p>*/}
                    {/*                    </div>*/}

                    {/*                    <div className="mt-8 rounded-2xl p-4" style={{ backgroundColor: 'rgba(25,118,210,0.08)' }}>*/}
                    {/*                        <div className="flex items-center justify-between">*/}
                    {/*                            <div>*/}
                    {/*                                <p className="text-2xl font-bold" style={{ color: colors.primaryText }}>{study.result}</p>*/}
                    {/*                                <p className="text-xs" style={{ color: colors.secondaryText }}>in {study.timeframe}</p>*/}
                    {/*                            </div>*/}
                    {/*                            <div className="text-right">*/}
                    {/*                                <p className="text-sm font-semibold" style={{ color: colors.success }}>{study.metric}</p>*/}
                    {/*                            </div>*/}
                    {/*                        </div>*/}
                    {/*                    </div>*/}
                    {/*                </div>*/}
                    {/*            ))}*/}
                    {/*        </div>*/}
                    {/*    </div>*/}
                    {/*</section>*/}

                    {/* Pricing Section */}
                    <section
                        id="pricing"
                        className="px-6 py-24"
                        style={{backgroundColor: colors.backgroundCard}}
                    >
                        <div className="mx-auto max-w-6xl">
                            <div className="text-center">
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                      style={{color: colors.secondaryText}}>
                                    Transparent Pricing
                                </span>
                                <h2
                                    className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    Validate First. Scale Second.
                                </h2>
                                <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed md:text-lg"
                                   style={{color: colors.secondaryText}}>
                                    Know your market wants what you're selling before you invest in infrastructure.
                                </p>
                            </div>

                            {/* Pricing Cards */}
                            <div className="mt-16 grid gap-8 lg:grid-cols-2 items-stretch">
                                {/* AI SDR Starter Plan */}
                                <article
                                    className="relative overflow-hidden rounded-3xl border"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(25,118,210,0.12) 0%, rgba(25,118,210,0.02) 55%, rgba(18,18,18,0.6) 100%)',
                                        borderColor: 'rgba(25,118,210,0.3)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                                    }}
                                >
                                    <div className="relative flex h-full flex-col p-8 lg:p-10">
                                        <span
                                            className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{
                                                backgroundColor: 'rgba(25,118,210,0.15)',
                                                color: colors.deepBlue,
                                                border: `1px solid ${colors.deepBlue}`
                                            }}
                                        >
                                            Starter
                                        </span>

                                        <h3 className="mt-6 text-2xl font-bold" style={{color: colors.primaryText}}>
                                            AI SDR Starter
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed"
                                           style={{color: colors.secondaryText}}>
                                            Automated outreach with AI-powered SDR infrastructure
                                        </p>

                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-5xl font-bold"
                                                      style={{color: colors.primaryText}}>
                                                    $99
                                                </span>
                                                <span className="text-sm" style={{color: colors.secondaryText}}>
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]"
                                               style={{color: colors.deepBlue}}>
                                                Always-On Outreach Engine
                                            </p>
                                        </div>

                                        <ul className="mt-8 flex-1 space-y-4">
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.deepBlue,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    2 LinkedIn accounts included
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.deepBlue,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    1 AI SDR account - fully automated prospecting
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.deepBlue,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    AI-personalized outreach messaging
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.deepBlue,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    100% brand safety - external infrastructure
                                                </span>
                                            </li>
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={handleStarterCheckout}
                                                className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={primaryButtonStyle}
                                            >
                                                {/*Try GramFunnels for Free*/}
                                                Try GramFunnels For Free
                                            </button>
                                        </div>
                                    </div>
                                </article>

                                {/* Done-For-You */}
                                <article
                                    className="relative overflow-hidden rounded-3xl border"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(0,200,83,0.08) 0%, rgba(0,200,83,0.01) 55%, rgba(18,18,18,0.5) 100%)',
                                        borderColor: 'rgba(0,200,83,0.3)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                                    }}
                                >
                                    <div className="relative flex h-full flex-col p-8 lg:p-10">
                                        <span
                                            className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{
                                                backgroundColor: 'rgba(0,200,83,0.15)',
                                                color: colors.success,
                                                border: `1px solid ${colors.success}`
                                            }}
                                        >
                                            Done-For-You
                                        </span>

                                        <h3 className="mt-6 text-2xl font-bold" style={{color: colors.primaryText}}>
                                            Full Intent Engine
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed"
                                           style={{color: colors.secondaryText}}>
                                            300-500 messages sent to identified high-intent touchpoints on fully managed accounts. No account setup or connection needed from you.
                                        </p>

                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-5xl font-bold"
                                                      style={{color: colors.primaryText}}>
                                                    $500
                                                </span>
                                                <span className="text-sm" style={{color: colors.secondaryText}}>
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]"
                                               style={{color: colors.success}}>
                                                20 Booked Calls in 60 Days Guaranteed
                                            </p>
                                        </div>

                                        <ul className="mt-8 flex-1 space-y-4">
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm font-semibold" style={{color: colors.primaryText}}>
                                                    300-500 messages sent to high-intent touchpoints monthly
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    Fully managed accounts - no setup or connection needed from you
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    Demand Surface mapping (300+ live intent signals)
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    Inbox management & warm handoffs
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    Calls booked directly to your calendar
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm" style={{color: colors.primaryText}}>
                                                    Weekly intelligence reports & optimization
                                                </span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <CheckCircle size={18} style={{
                                                    color: colors.success,
                                                    flexShrink: 0,
                                                    marginTop: 1
                                                }}/>
                                                <span className="text-sm font-semibold" style={{color: colors.success}}>
                                                    Full setup refund if we don't deliver 20 calls
                                                </span>
                                            </li>
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={handleBookCall}
                                                className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={{
                                                    backgroundColor: colors.success,
                                                    color: colors.backgroundDark,
                                                    boxShadow: '0 12px 30px rgba(0,200,83,0.4)'
                                                }}
                                            >
                                                Book a Strategy Session
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            </div>
                        </div>
                    </section>

                    {/* FAQ Section */}
                    <section id="faq" className="px-6 py-24" style={{backgroundColor: colors.backgroundDark}}>
                        <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-[0.9fr,1.1fr]">
                            <div>
                                <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                      style={{color: colors.secondaryText}}>
                                    Questions
                                </span>
                                <h2
                                    className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                    style={{
                                        color: colors.primaryText,
                                        fontFamily: '"Anton SC", sans-serif',
                                        fontWeight: 400
                                    }}
                                >
                                    How Intent Interception Works
                                </h2>
                                <p className="mt-6 text-base leading-relaxed md:text-lg"
                                   style={{color: colors.secondaryText}}>
                                    Still have questions? Book a quick call and we'll map out exactly what your Demand
                                    Surface looks like.
                                </p>

                                <div className="mt-8 rounded-3xl border p-6" style={glassCardStyle}>
                                    <h3 className="text-sm font-semibold uppercase tracking-[0.24em]"
                                        style={{color: colors.primaryText}}>
                                        See your Demand Surface
                                    </h3>
                                    <p className="mt-3 text-sm leading-relaxed" style={{color: colors.secondaryText}}>
                                        10-minute call. We'll show you the intent signals already active in your market.
                                    </p>
                                    <button
                                        onClick={handleBookCall}
                                        className="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em]"
                                        style={{color: colors.primaryText}}
                                    >
                                        Book a call <ArrowRight size={14}/>
                                    </button>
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
                                                <span className="text-sm font-semibold"
                                                      style={{color: colors.primaryText}}>
                                                    {faq.question}
                                                </span>
                                                <span style={{color: colors.deepBlue}}>
                                                    {isOpen ? '−' : '+'}
                                                </span>
                                            </button>
                                            {isOpen && (
                                                <div className="px-6 pb-6">
                                                    <p className="text-sm leading-relaxed"
                                                       style={{color: colors.secondaryText}}>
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
                    <section className="px-6 py-24"
                             style={{background: 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(10,12,20,0.85) 100%)'}}>
                        <div
                            className="mx-auto max-w-4xl rounded-[40px] border px-10 py-14 text-center"
                            style={{
                                background: 'linear-gradient(160deg, rgba(25,118,210,0.18) 0%, rgba(25,118,210,0.05) 100%)',
                                borderColor: 'rgba(245,245,245,0.08)',
                                boxShadow: '0 35px 85px rgba(0,0,0,0.55)'
                            }}
                        >
                            <span className="text-xs font-semibold uppercase tracking-[0.28em]"
                                  style={{color: colors.secondaryText}}>
                                Stop Guessing
                            </span>
                            <h2
                                className="mt-5 text-3xl md:text-4xl lg:text-5xl"
                                style={{
                                    color: colors.primaryText,
                                    fontFamily: '"Anton SC", sans-serif',
                                    fontWeight: 400
                                }}
                            >
                                Know The Truth Before You Scale
                            </h2>
                            <p className="mt-6 text-base leading-relaxed md:text-lg"
                               style={{color: colors.secondaryText}}>
                                300+ intent signals. One outcome: A calendar full of qualified sales calls.
                            </p>

                            <div className="mt-12 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                                <button
                                    onClick={handleBookPilot}
                                    className="w-full rounded-full px-8 py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 sm:w-auto"
                                    style={primaryButtonStyle}
                                >
                                    Try GramFunnels For Free
                                </button>
                                <button
                                    onClick={handleLearnMore}
                                    className="w-full rounded-full px-8 py-4 text-center text-sm font-semibold uppercase tracking-[0.22em] transition-colors duration-300 sm:w-auto"
                                    style={secondaryButtonStyle}
                                >
                                    Learn More →
                                </button>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="px-6 py-16"
                        style={{backgroundColor: colors.backgroundDark, borderTop: '1px solid rgba(255,255,255,0.05)'}}>
                    <div className="mx-auto max-w-6xl">
                        <div className="grid gap-12 md:grid-cols-[1.1fr,1fr]">
                            <div>
                                <div className="flex items-center gap-3">
                                    <img src="/logo.png" alt="GramFunnels" className="h-9 w-9 rounded-xl"/>
                                    <span className="text-lg font-semibold tracking-wide"
                                          style={{color: colors.primaryText}}>
                                        GramFunnels
                                    </span>
                                </div>
                                <p className="mt-4 max-w-md text-sm leading-relaxed"
                                   style={{color: colors.secondaryText}}>
                                    High-Intent Outbound Engine for B2B. Map your Demand Surface. Intercept live
                                    intent. Scale with confidence.
                                </p>
                            </div>

                            <div className="grid gap-6 text-sm md:grid-cols-2">
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]"
                                        style={{color: colors.secondaryText}}>
                                        Service
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="#how-it-works" style={{color: colors.primaryText}}>How It Works</a>
                                        </li>
                                        <li><a href="#results" style={{color: colors.primaryText}}>Results</a></li>
                                        <li><a href="#pricing" style={{color: colors.primaryText}}>Pricing</a></li>
                                    </ul>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-[0.28em]"
                                        style={{color: colors.secondaryText}}>
                                        Contact
                                    </h3>
                                    <ul className="mt-4 space-y-2">
                                        <li><a href="mailto:hello@gramfunnels.com"
                                               style={{color: colors.primaryText}}>Email</a></li>
                                        <li><a href="https://cal.com/gramfunnels/10-min-signal-calibration"
                                               target="_blank" rel="noopener noreferrer"
                                               style={{color: colors.primaryText}}>Book a Call</a></li>
                                        <li><a href="#faq" style={{color: colors.primaryText}}>FAQ</a></li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        <div
                            className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.08)] pt-6 text-xs text-[rgba(255,255,255,0.45)] md:flex-row">
                            <p>© {new Date().getFullYear()} GramFunnels. All rights reserved.</p>
                        </div>
                    </div>
                </footer>
            </div>

            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');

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

export default OutboundLanding;
