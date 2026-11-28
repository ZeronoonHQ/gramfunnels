import React, { useState, useEffect } from 'react';
import {
    Play, Users, Zap, Shield, Clock, Target, Bot, TrendingUp,
    CheckCircle, ArrowRight, Menu, X, Plus, Minus, Star,
    AlertCircle, Flame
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

const GoogleAdsLanding = () => {
    // State Management
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState('monthly');
    const [billingPeriod, setBillingPeriod] = useState('yearly');
    const [accountCount, setAccountCount] = useState(1);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [openFaq, setOpenFaq] = useState(null);
    const [timeLeft, setTimeLeft] = useState({ hours: 23, minutes: 59, seconds: 59 });
    const [slotsLeft, setSlotsLeft] = useState(12);
    const [expandedFeatures, setExpandedFeatures] = useState<{[key: string]: boolean}>({});

    // Check authentication on mount and set tracking
    useEffect(() => {
        // Set traffic source tracking for google-ads
        sessionStorage.setItem('traffic_source', 'google-ads');
        localStorage.setItem('conversion_source', 'google-ads');

        // Initialize Google Ads conversion tracking
        const initGoogleAds = () => {
            // gtag conversion tracking setup would go here
            // gtag('config', 'AW-CONVERSION_ID');
            (window as any).gtag = (window as any).gtag || function() {
                ((window as any).dataLayer = (window as any).dataLayer || []).push(arguments);
            };
            (window as any).gtag('js', new Date());
            (window as any).gtag('config', 'GA_MEASUREMENT_ID'); // Replace with actual Google Ads conversion ID
            (window as any).gtag('event', 'page_view', {
                page_title: 'Google Ads Landing Page',
                page_location: window.location.href,
                content_group1: 'Google Ads'
            });
        };

        // Load Google Ads tracking
        initGoogleAds();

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

    // Countdown timer
    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev.seconds > 0) {
                    return { ...prev, seconds: prev.seconds - 1 };
                } else if (prev.minutes > 0) {
                    return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
                } else if (prev.hours > 0) {
                    return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
                } else {
                    return { hours: 23, minutes: 59, seconds: 59 };
                }
            });
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    // Simulate slots being taken
    useEffect(() => {
        const slotTimer = setTimeout(() => {
            if (slotsLeft > 5) {
                setSlotsLeft(slotsLeft - 1);
            }
        }, 60000); // Decrease every minute

        return () => clearTimeout(slotTimer);
    }, [slotsLeft]);

    // Calculate Growth Plan pricing based on account count
    const getGrowthPlanPricing = (accounts: number) => {
        if (accounts <= 5) return 39;
        if (accounts <= 20) return 29;
        if (accounts <= 50) return 19;
        return 0; // Contact us for 51+
    };

    // Pricing Plans Configuration
    const plans = [
        {
            id: 'starter',
            name: 'Starter Plan',
            price: billingPeriod === 'yearly' ? 39 : 49,
            billing: billingPeriod === 'yearly' ? 'per month (billed annually)' : 'per month',
            accounts: 1,
            features: [
                'Fully Automated Outreach',
                '100% Cloud-based (no software/computer needed)',
                'Send up to 450 DMs/day',
                'Premium Proxy included',
                'Consistent daily outreach'
            ],
            allFeatures: [
                'Fully Automated Outreach',
                '100% Cloud-based (no software/computer needed)',
                'Send up to 450 DMs/day',
                'Premium Proxy included',
                'Consistent daily outreach',
                'Smart AI Lead Filtering & Advanced Targeting',
                'Scrape Unlimited Leads & Advanced Lead Scraping',
                'Private Community Access',
                'Priority Founder Support',
                'Unlimited Message History'
            ],
            badge: null,
            popular: false
        },
        {
            id: 'growth',
            name: 'Growth Plan',
            price: getGrowthPlanPricing(accountCount),
            billing: `per account/month`,
            accounts: accountCount,
            features: [
                'Fully Automated Outreach',
                '100% Cloud-based (no software/computer needed)',
                'No Software or Computer needed',
                `Send up to ${accountCount * 450} DMs/day (${accountCount} account${accountCount > 1 ? 's' : ''})`,
                'Premium Proxy included',
                'Consistent daily outreach',
                'Smart AI Lead Filtering & Advanced Targeting',
                'Scrape Unlimited Leads & Advanced Lead Scraping',
                'Private Community Access',
                'Priority Founder Support',
                'Add more Seats with one click',
                'Unlimited Message History'
            ],
            badge: 'POPULAR',
            badgeColor: colors.deepBlue,
            popular: true,
            scalable: true
        },
        {
            id: 'enterprise',
            name: 'Enterprise',
            price: 0,
            billing: 'Contact us',
            accounts: '51+',
            features: [
                'Fully Automated Outreach',
                '100% Cloud-based (no software/computer needed)',
                'No Software or Computer needed',
                'Send unlimited DMs/day (51+ accounts)',
                'Premium Proxy included',
                'Consistent daily outreach',
                'Smart AI Lead Filtering & Advanced Targeting',
                'Scrape Unlimited Leads & Advanced Lead Scraping',
                'Private Community Access',
                'Priority Founder Support',
                'Add more Seats with one click',
                'Unlimited Message History',
                'Dedicated account manager',
                'Custom integrations',
                'White-glove onboarding'
            ],
            badge: 'CUSTOM',
            badgeColor: colors.gold,
            popular: false,
            contact: true
        }
    ];

    // FAQ Data
    const faqData = [
        {
            question: "How quickly can I start getting leads?",
            answer: "Most users start receiving qualified leads within 24-48 hours of setup. Our AI immediately begins finding and messaging your ideal prospects based on your targeting criteria."
        },
        {
            question: "Is this safe for my Twitter/X account?",
            answer: "Absolutely. We use premium mobile proxies, human-like behavior patterns, and platform-compliant sending limits. Our safety protocols have kept thousands of accounts secure for years."
        },
        {
            question: "How does the AI personalization work?",
            answer: "Our AI analyzes each prospect's profile, bio, recent posts, and engagement patterns to craft personalized messages that feel natural and relevant to their interests and business."
        },
        {
            question: "Can I control who gets messaged?",
            answer: "Yes, you have complete control. Set filters by keywords, follower count, engagement rate, bio content, location, and more. Our AI follows your exact targeting criteria."
        },
        {
            question: "What kind of response rates can I expect?",
            answer: "With proper targeting and personalization, users typically see 25-35% response rates. This is significantly higher than traditional cold outreach methods."
        },
        {
            question: "Do I need any technical skills to use this?",
            answer: "Not at all. GramFunnels is designed for non-technical users. Simply connect your Twitter/X account, set your targeting preferences, and let our AI handle the rest."
        },
        {
            question: "How many accounts can I manage?",
            answer: "You can connect unlimited Twitter/X accounts. Each account requires a separate subscription, but you manage them all from one centralized dashboard."
        },
        {
            question: "What if I'm not satisfied with the results?",
            answer: "We offer a 30-day money-back guarantee. If you're not satisfied with the quality of leads and results, we'll provide a full refund."
        }
    ];

    // Event Handlers
    const handleSignInRedirect = () => {
        // Track Google Ads click
        (window as any).gtag('event', 'login_attempt', {
            event_category: 'engagement',
            event_label: 'Google Ads Traffic'
        });
        // Redirect to login page for authentication
        window.location.href = '/login';
    };

    const handleStartFreeTrialClick = () => {
        // Track Google Ads conversion
        (window as any).gtag('event', 'conversion', {
            send_to: 'AW-CONVERSION_ID/CONVERSION_LABEL', // Replace with actual conversion tracking
            event_category: 'conversion',
            event_label: 'Free Trial Start',
            value: 1
        });

        if (isAuthenticated && user) {
            // Redirect to dashboard with source tracking
            window.location.href = '/dashboard?source=google-ads';
        } else {
            // Redirect to login with checkout and source parameters
            window.location.href = '/login?checkout=true&source=google-ads';
        }
    };

    const toggleFaq = (index: number) => {
        setOpenFaq(openFaq === index ? null : index);
    };

    return (
        <div className="min-h-screen" style={{ backgroundColor: colors.hero }}>

            {/* Navigation */}
            <nav className="px-6 py-4" style={{ backgroundColor: colors.hero, borderBottom: `1px solid ${colors.border}` }}>
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                        <img className="w-10 h-10 rounded-lg" src="/logo.png" alt="logo" />
                        <span className="text-xl font-bold" style={{ color: colors.white }}>
              Gram<span style={{ color: colors.deepBlue }}>Funnels</span>
            </span>
                    </div>

                    <div className="hidden md:flex items-center space-x-8">
                        <a href="#features" className="font-medium hover:opacity-80 transition" style={{ color: colors.white }}>
                            Features
                        </a>
                        <a href="#pricing" className="font-medium hover:opacity-80 transition" style={{ color: colors.white }}>
                            Pricing
                        </a>

                        {isAuthenticated ? (
                            <>
                <span className="text-sm" style={{ color: colors.mutedGray }}>
                  Hi, {user?.user_metadata?.full_name || user?.email}
                </span>
                                <button
                                    onClick={() => authUtils.signOut().then(() => {
                                        setIsAuthenticated(false);
                                        setUser(null);
                                    })}
                                    className="px-4 py-2 border rounded-lg font-medium hover:opacity-80 transition"
                                    style={{ borderColor: colors.border, color: colors.mutedGray }}
                                >
                                    Sign Out
                                </button>
                                <a
                                    href="/dashboard"
                                    className="px-6 py-2 rounded-lg font-medium transition-all duration-200"
                                    style={{
                                        backgroundColor: colors.deepBlue,
                                        color: colors.white,
                                        boxShadow: 'none'
                                    }}
                                    onMouseEnter={(e) => {
                                        (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                        (e.target as HTMLElement).style.boxShadow = `0 0 12px ${colors.blueGlow}`;
                                    }}
                                    onMouseLeave={(e) => {
                                        (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                        (e.target as HTMLElement).style.boxShadow = 'none';
                                    }}
                                >
                                    Dashboard
                                </a>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={handleSignInRedirect}
                                    className="px-4 py-2 border rounded-lg font-medium hover:opacity-80 transition"
                                    style={{ borderColor: colors.border, color: colors.mutedGray }}
                                >
                                    Sign In
                                </button>
                                <a
                                    href="#pricing"
                                    className="px-6 py-2 rounded-lg font-medium transition-all duration-200"
                                    style={{
                                        backgroundColor: colors.deepBlue,
                                        color: colors.white,
                                        boxShadow: 'none'
                                    }}
                                    onMouseEnter={(e) => {
                                        (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                        (e.target as HTMLElement).style.boxShadow = `0 0 12px ${colors.blueGlow}`;
                                    }}
                                    onMouseLeave={(e) => {
                                        (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                        (e.target as HTMLElement).style.boxShadow = 'none';
                                    }}
                                >
                                    Start Now
                                </a>
                            </>
                        )}
                    </div>

                    <button className="md:hidden" style={{ color: colors.white }} onClick={() => setIsMenuOpen(!isMenuOpen)}>
                        {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </nav>

            {/* Hero Section - Optimized for Google Ads */}
            <section
                className="hero-bg relative px-6 pt-16 pb-0 overflow-hidden"
                style={{ backgroundColor: colors.hero }}
            >
                <div className="max-w-7xl mx-auto relative z-10">
                    {/* Limited Time Offer Banner */}
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center gap-4 bg-gradient-to-r from-red-600 to-red-500 text-white px-6 py-3 rounded-full shadow-lg animate-pulse">
                            <Flame size={20} />
                            <span className="font-bold text-sm">
                                LIMITED TIME: {slotsLeft} spots left today
                            </span>
                            <div className="flex items-center gap-1 text-sm">
                                <Clock size={16} />
                                <span>{timeLeft.hours}h {timeLeft.minutes}m {timeLeft.seconds}s</span>
                            </div>
                        </div>
                    </div>

                    {/* Hero Content */}
                    <div className="text-center mb-16">
                        {/* Hero Headline - Google Ads Optimized */}
                        <div className="mb-8 animate-fadeInUp">
                            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold leading-tight mb-6" style={{
                                color: colors.white,
                                maxWidth: '900px',
                                margin: '0 auto',
                                letterSpacing: '-0.02em'
                            }}>
                                Generate <span style={{ color: colors.deepBlue }}>500+ Qualified Leads</span>
                                <span className="block text-3xl md:text-4xl lg:text-5xl mt-4" style={{ color: colors.mutedGray }}>Every Month on Autopilot</span>
                            </h1>
                        </div>

                        {/* Subtext - Value Focused */}
                        <p className="text-xl md:text-2xl mb-8 max-w-4xl mx-auto leading-relaxed" style={{ color: colors.mutedGray }}>
                            Stop wasting hours on manual Twitter outreach. Our AI finds your perfect customers and sends personalized messages 24/7 while you sleep.
                        </p>

                        {/* Social Proof Numbers */}
                        <div className="flex flex-wrap justify-center gap-8 text-sm font-medium mb-12" style={{ color: colors.mutedGray }}>
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-green-500"></div>
                                <span>2,500+ Active Users</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                                <span>34% Average Response Rate</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                                <span>500+ Leads/Month Average</span>
                            </div>
                        </div>

                        {/* CTA Buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
                            <button
                                onClick={handleStartFreeTrialClick}
                                className="px-12 py-6 rounded-lg font-bold text-xl uppercase tracking-wider transition-all duration-300 transform hover:scale-105 shadow-xl"
                                style={{
                                    backgroundColor: colors.deepBlue,
                                    color: colors.white,
                                    boxShadow: `0 8px 32px ${colors.blueGlow}`
                                }}
                                onMouseEnter={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                    (e.target as HTMLElement).style.boxShadow = `0 12px 40px ${colors.blueGlow}`;
                                }}
                                onMouseLeave={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                    (e.target as HTMLElement).style.boxShadow = `0 8px 32px ${colors.blueGlow}`;
                                }}
                            >
                                🚀 Start Free Trial
                            </button>

                            <a
                                href="#demo"
                                rel="noopener noreferrer"
                                className="inline-block px-8 py-6 rounded-lg font-semibold text-lg uppercase tracking-wider transition-all duration-300 hover:opacity-80"
                                style={{
                                    border: `2px solid ${colors.border}`,
                                    color: colors.mutedGray,
                                    backgroundColor: 'transparent'
                                }}
                            >
                                📺 Watch 2-Min Demo
                            </a>
                        </div>

                        {/* Trust Indicators */}
                        <div className="flex flex-wrap justify-center gap-8 text-sm font-medium mb-16" style={{ color: colors.mutedGray }}>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>✅ No Setup Required</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>✅ 30-Day Money Back Guarantee</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>✅ Account Safety Guaranteed</span>
                            </div>
                        </div>
                    </div>

                    {/* Hero Screenshot - Enhanced */}
                    <div className="relative pb-16">
                        {/* Decorative Elements */}
                        <div className="absolute -top-8 -left-8 w-32 h-32 rounded-full opacity-20" style={{ backgroundColor: colors.deepBlue }}></div>
                        <div className="absolute -bottom-8 -right-8 w-24 h-24 rounded-full opacity-15" style={{ backgroundColor: colors.deepBlue }}></div>

                        {/* Main Screenshot Container */}
                        <div className="relative mx-auto max-w-6xl">
                            <div
                                className="rounded-2xl lg:rounded-3xl overflow-hidden shadow-2xl transform hover:scale-105 transition-transform duration-700"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                    padding: '3px'
                                }}
                            >
                                <div className="rounded-2xl lg:rounded-3xl overflow-hidden" style={{ backgroundColor: colors.hero }}>
                                    <img
                                        src="/screenshot.png"
                                        alt="GramFunnels Dashboard - Twitter Automation Platform"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: 'brightness(1.1) contrast(1.1)',
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Floating Stats Cards - Enhanced */}
                            <div className="absolute -top-6 -left-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '0.5s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.success }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>3,247</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>Messages Sent Today</div>
                                    </div>
                                </div>
                            </div>

                            <div className="absolute -top-6 -right-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '1s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.deepBlue }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>37%</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>Response Rate</div>
                                    </div>
                                </div>
                            </div>

                            <div className="absolute -bottom-6 -left-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '1.5s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.warning }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>184</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>New Leads This Week</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Add CSS animation */}
                <style>{`
                    @keyframes fadeInUp {
                        from {
                            opacity: 0;
                            transform: translateY(50px);
                        }
                        to {
                            opacity: 1;
                            transform: translateY(0);
                        }
                    }
                    .animate-fadeInUp {
                        animation: fadeInUp 0.6s ease-out;
                    }
                    .feature-card {
                        transition: all 0.3s ease;
                    }
                    .feature-card:hover {
                        transform: translateY(-8px);
                        box-shadow: 0 12px 24px rgba(0, 0, 0, 0.3);
                    }
                    .icon-pulse:hover {
                        animation: pulse 0.6s infinite;
                    }
                    @keyframes pulse {
                        0%, 100% {
                            transform: scale(1);
                        }
                        50% {
                            transform: scale(1.1);
                        }
                    }
                    .section-slide-up {
                        opacity: 0;
                        transform: translateY(50px);
                        transition: all 0.6s ease-out;
                    }
                    .section-slide-up.visible {
                        opacity: 1;
                        transform: translateY(0);
                    }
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
                        background: ${colors.deepBlue};
                        cursor: pointer;
                        border: 2px solid ${colors.white};
                    }
                    input[type="range"]::-moz-range-thumb {
                        width: 20px;
                        height: 20px;
                        border-radius: 50%;
                        background: ${colors.deepBlue};
                        cursor: pointer;
                        border: 2px solid ${colors.white};
                    }
                    @keyframes bounce-slow {
                        0%, 100% {
                            transform: translateY(0);
                        }
                        50% {
                            transform: translateY(-10px);
                        }
                    }
                    .animate-bounce-slow {
                        animation: bounce-slow 3s ease-in-out infinite;
                    }
                    .hero-bg {
                        position: relative;
                        overflow: hidden;
                    }
                    .hero-bg::before {
                        content: '';
                        position: absolute;
                        top: 30%;
                        left: 50%;
                        width: 1000px;
                        height: 600px;
                        background: radial-gradient(ellipse 500px 300px, ${colors.blueGlow} 0%, transparent 70%);
                        transform: translate(-50%, -50%);
                        z-index: 1;
                    }
                `}</style>
            </section>

            {/* Benefits Section - Google Ads Optimized */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.alternateSection }}>
                <div className="max-w-6xl mx-auto">
                    <h2 className="text-3xl md:text-4xl font-bold text-center mb-4" style={{ color: colors.white }}>
                        Why Top Marketers Choose <span style={{ color: colors.deepBlue }}>GramFunnels</span>
                    </h2>
                    <p className="text-xl text-center mb-12" style={{ color: colors.mutedGray }}>
                        Join 2,500+ successful businesses already scaling their outreach
                    </p>

                    <div className="grid md:grid-cols-3 gap-8 mt-12">
                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <TrendingUp size={32} style={{ color: colors.success }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                10x More Leads Than Manual Outreach
                            </h3>
                            <p style={{ color: colors.mutedGray }}>
                                Reach 500+ prospects daily vs 20-30 manually. Scale your lead generation without scaling your team.
                            </p>
                        </div>

                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <Bot size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                AI That Actually Converts
                            </h3>
                            <p style={{ color: colors.mutedGray }}>
                                Our AI writes personalized messages that get 25-35% response rates vs 2-5% generic messages.
                            </p>
                        </div>

                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <Shield size={32} style={{ color: colors.warning }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                100% Account Safety Guaranteed
                            </h3>
                            <p style={{ color: colors.mutedGray }}>
                                Premium proxies and human-like behavior keep your accounts safe. Zero account bans in 3+ years.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Demo Video Section */}
            <section id="demo" className="px-6 py-16" style={{ backgroundColor: colors.hero }}>
                <div className="max-w-6xl mx-auto text-center">
                    <div className="mb-12">
                        <h2 className="text-3xl md:text-4xl font-bold mb-6" style={{ color: colors.white }}>
                            See How It Works in <span style={{ color: colors.deepBlue }}>2 Minutes</span>
                        </h2>
                        <p className="text-xl mb-8 max-w-3xl mx-auto" style={{ color: colors.mutedGray }}>
                            Watch real users get qualified leads on autopilot with GramFunnels
                        </p>
                    </div>

                    {/* Video Container */}
                    <div className="relative max-w-4xl mx-auto">
                        {/* Decorative Elements */}
                        <div className="absolute -top-6 -left-6 w-24 h-24 rounded-full opacity-20" style={{ backgroundColor: colors.deepBlue }}></div>
                        <div className="absolute -bottom-6 -right-6 w-32 h-32 rounded-full opacity-15" style={{ backgroundColor: colors.deepBlue }}></div>

                        {/* Video Wrapper */}
                        <div
                            className="relative rounded-2xl overflow-hidden shadow-2xl transform hover:scale-[1.02] transition-transform duration-500"
                            style={{
                                background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                padding: '4px'
                            }}
                        >
                            <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.hero }}>
                                <div
                                    className="relative w-full"
                                    style={{
                                        paddingBottom: '56.25%', /* 16:9 aspect ratio */
                                        height: '0'
                                    }}
                                >
                                    <iframe
                                        src="https://www.loom.com/embed/d3e4bdd108f84f96824978476cb8c0fb?sid=26b5f53f-5572-4e8d-8d1c-e23196c00321"
                                        frameBorder="0"
                                        allowFullScreen
                                        className="absolute top-0 left-0 w-full h-full"
                                        style={{
                                            borderRadius: '12px',
                                            filter: 'brightness(1.05) contrast(1.05)'
                                        }}
                                        title="GramFunnels Demo Video"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Floating Benefits */}
                        <div className="absolute -top-4 -left-8 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow hidden lg:block" style={{ backgroundColor: colors.alternateSection, animationDelay: '0.5s' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.success }}></div>
                                <div className="text-sm font-medium" style={{ color: colors.white }}>
                                    2 min setup
                                </div>
                            </div>
                        </div>

                        <div className="absolute -top-4 -right-8 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow hidden lg:block" style={{ backgroundColor: colors.alternateSection, animationDelay: '1s' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.deepBlue }}></div>
                                <div className="text-sm font-medium" style={{ color: colors.white }}>
                                    500+ leads/month
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* CTA Below Video */}
                    <div className="mt-12">
                        <p className="text-lg mb-6" style={{ color: colors.mutedGray }}>
                            Ready to get the same results for your business?
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <button
                                onClick={handleStartFreeTrialClick}
                                className="px-10 py-5 rounded-lg font-bold text-xl uppercase tracking-wider transition-all duration-300 transform hover:scale-105 shadow-lg"
                                style={{
                                    backgroundColor: colors.deepBlue,
                                    color: colors.white,
                                    boxShadow: `0 8px 32px ${colors.blueGlow}`
                                }}
                                onMouseEnter={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                    (e.target as HTMLElement).style.boxShadow = `0 12px 40px ${colors.blueGlow}`;
                                }}
                                onMouseLeave={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                    (e.target as HTMLElement).style.boxShadow = `0 8px 32px ${colors.blueGlow}`;
                                }}
                            >
                                🚀 Start Free Trial Now
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Pricing Section - Google Ads Optimized */}
            <section id="pricing" className="px-6 py-20" style={{ backgroundColor: colors.backgroundDark }}>
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl md:text-5xl font-bold mb-6" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                            Simple, Transparent Pricing
                        </h2>
                        <p className="text-xl text-center max-w-2xl mx-auto" style={{ color: colors.secondaryText }}>
                            Start free, scale as you grow. No hidden fees, cancel anytime.
                        </p>
                    </div>

                    {/* Special Offer Banner */}
                    <div className="text-center mb-12">
                        <div className="inline-block bg-gradient-to-r from-red-600 to-red-500 text-white px-8 py-4 rounded-lg shadow-lg">
                            <div className="flex items-center gap-4">
                                <Flame size={24} />
                                <div>
                                    <div className="font-bold text-lg">LIMITED TIME OFFER</div>
                                    <div className="text-sm">First month FREE + 30-day money-back guarantee</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Billing Toggle - Minimalist */}
                    <div className="flex justify-center mb-16">
                        <div className="inline-flex items-center p-1 rounded-full" style={{ backgroundColor: colors.backgroundCard }}>
                            <button
                                onClick={() => setBillingPeriod('monthly')}
                                className={`px-6 py-3 rounded-full text-sm font-medium transition-all duration-200 ${billingPeriod === 'monthly' ? '' : ''}`}
                                style={{
                                    backgroundColor: billingPeriod === 'monthly' ? colors.primaryText : 'transparent',
                                    color: billingPeriod === 'monthly' ? colors.backgroundDark : colors.secondaryText
                                }}
                            >
                                Monthly
                            </button>
                            <button
                                onClick={() => setBillingPeriod('yearly')}
                                className={`px-6 py-3 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-2 ${billingPeriod === 'yearly' ? '' : ''}`}
                                style={{
                                    backgroundColor: billingPeriod === 'yearly' ? colors.primaryText : 'transparent',
                                    color: billingPeriod === 'yearly' ? colors.backgroundDark : colors.secondaryText
                                }}
                            >
                                Annual
                                <span className="text-xs px-2 py-1 rounded-full font-semibold" style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}>
                                    Save 20%
                                </span>
                            </button>
                        </div>
                    </div>

                    <div className="grid md:grid-cols-3 gap-6 mb-12">
                        {plans.map((plan) => {
                            // Skip Growth Plan here, we'll render it separately with slider
                            if (plan.id === 'growth') return null;

                            // Show starter plan and special offer
                            if (plan.id === 'enterprise') {
                                return (
                                    <div
                                        key="special-offer"
                                        className="relative rounded-lg p-6 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
                                        style={{
                                            backgroundColor: colors.primaryText,
                                            border: `2px solid ${colors.deepBlue}`,
                                            color: colors.backgroundDark,
                                            boxShadow: `0 4px 12px rgba(0,0,0,0.4)`
                                        }}
                                        onMouseEnter={(e) => {
                                            (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 20px rgba(0,0,0,0.6), 0 0 0 1px ${colors.blueGlow}`;
                                        }}
                                        onMouseLeave={(e) => {
                                            (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 12px rgba(0,0,0,0.4)';
                                        }}
                                    >
                                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                                            <span className="px-4 py-1 rounded-full text-xs font-bold bg-red-500 text-white">
                                                🔥 BEST VALUE
                                            </span>
                                        </div>

                                        <div className="text-center mb-6">
                                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.backgroundDark }}>
                                                Special Offer
                                            </h3>
                                        </div>

                                        <div className="text-center mb-6">
                                            <div className="mb-3">
                                                <div className="text-4xl font-bold mb-2" style={{ color: colors.backgroundDark }}>
                                                    FREE
                                                </div>
                                                <div className="text-sm font-medium" style={{ color: colors.mutedText }}>
                                                    First month free, then $39/month
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3 mb-6">
                                            {[
                                                '✅ First month completely FREE',
                                                '✅ 500+ qualified leads per month',
                                                '✅ AI-powered personalization',
                                                '✅ Premium proxy protection',
                                                '✅ 30-day money-back guarantee',
                                                '✅ Priority support'
                                            ].map((feature, index) => (
                                                <div key={index} className="flex items-start gap-3">
                                                    <span className="text-sm font-medium" style={{ color: colors.backgroundDark }}>
                                                        {feature}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>

                                        <button
                                            onClick={handleStartFreeTrialClick}
                                            className="w-full py-4 rounded-lg font-bold text-lg transition-all duration-200 mb-4"
                                            style={{
                                                backgroundColor: colors.backgroundDark,
                                                color: colors.primaryText,
                                                border: 'none'
                                            }}
                                        >
                                            🚀 Start FREE Trial
                                        </button>

                                        <div className="text-center">
                                            <p className="text-xs font-bold mb-2" style={{ color: colors.backgroundDark }}>
                                                ⏰ Limited time offer for Google Ads visitors only
                                            </p>
                                            <p className="text-xs leading-relaxed" style={{ color: colors.backgroundDark }}>
                                                Cancel anytime.
                                            </p>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={plan.id}
                                    className="relative rounded-lg p-6 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
                                    style={{
                                        backgroundColor: colors.backgroundCard,
                                        border: `1px solid ${colors.borderGray}`,
                                        boxShadow: `0 2px 6px rgba(0,0,0,0.4)`
                                    }}
                                    onMouseEnter={(e) => {
                                        (e.currentTarget as HTMLElement).style.border = `1px solid ${colors.deepBlue}`;
                                        (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 12px rgba(0,0,0,0.6), 0 0 0 1px ${colors.blueGlow}`;
                                    }}
                                    onMouseLeave={(e) => {
                                        (e.currentTarget as HTMLElement).style.border = `1px solid ${colors.borderGray}`;
                                        (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
                                    }}
                                >

                                    <div className="text-center mb-6">
                                        <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                            {plan.name}
                                        </h3>
                                    </div>

                                    <div className="text-center mb-6">
                                        <div className="mb-3">
                                            <div className="text-4xl font-bold mb-2" style={{ color: colors.primaryText }}>
                                                ${plan.price}
                                            </div>
                                            <div className="text-sm" style={{ color: colors.secondaryText }}>
                                                {plan.billing}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-3 mb-6">
                                        {(expandedFeatures[plan.id] ? plan.allFeatures : plan.features).map((feature, index) => (
                                            <div key={index} className="flex items-start gap-3">
                                                <div className="w-4 h-4 rounded-full flex items-center justify-center mt-0.5" style={{ backgroundColor: colors.success }}>
                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors.primaryText }}></div>
                                                </div>
                                                <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                    {feature}
                                                </span>
                                            </div>
                                        ))}
                                        {plan.allFeatures && plan.allFeatures.length > plan.features.length && (
                                            <button
                                                onClick={() => setExpandedFeatures({
                                                    ...expandedFeatures,
                                                    [plan.id]: !expandedFeatures[plan.id]
                                                })}
                                                className="flex items-center gap-1 text-sm font-medium mt-3 transition-colors duration-150 hover:opacity-80"
                                                style={{ color: colors.deepBlue }}
                                            >
                                                {expandedFeatures[plan.id] ? (
                                                    <>
                                                        <Minus size={14} />
                                                        See fewer features
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus size={14} />
                                                        See more features
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        onClick={handleStartFreeTrialClick}
                                        className="w-full py-3 rounded-lg font-bold text-sm transition-all duration-150"
                                        style={{
                                            backgroundColor: colors.deepBlue,
                                            color: colors.primaryText,
                                            border: `1px solid ${colors.deepBlue}`,
                                            boxShadow: 'none'
                                        }}
                                        onMouseEnter={(e) => {
                                            (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                            (e.target as HTMLElement).style.boxShadow = `0 0 8px ${colors.blueGlow}`;
                                        }}
                                        onMouseLeave={(e) => {
                                            (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                            (e.target as HTMLElement).style.boxShadow = 'none';
                                        }}
                                    >
                                        Start Free Trial
                                    </button>
                                </div>
                            );
                        })}

                        {/* Growth Plan with Slider - Enhanced */}
                        <div
                            className="relative rounded-lg p-6 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
                            style={{
                                backgroundColor: colors.backgroundCard,
                                border: `2px solid ${colors.deepBlue}`,
                                boxShadow: `0 4px 12px rgba(0,0,0,0.4)`
                            }}
                            onMouseEnter={(e) => {
                                (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 20px rgba(0,0,0,0.6), 0 0 0 1px ${colors.blueGlow}`;
                            }}
                            onMouseLeave={(e) => {
                                (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 12px rgba(0,0,0,0.4)';
                            }}
                        >
                            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                                <span className="px-4 py-1 rounded-full text-xs font-bold" style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}>
                                    ⭐ MOST POPULAR
                                </span>
                            </div>

                            <div className="text-center mb-6">
                                <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                    Growth Plan
                                </h3>
                            </div>

                            {/* Account Count Slider */}
                            <div className="mb-6">
                                <div className="flex justify-between items-center mb-4">
                                    <label className="text-sm font-medium" style={{ color: colors.primaryText }}>Twitter Accounts</label>
                                    <span className="text-sm font-bold px-3 py-1 rounded" style={{ backgroundColor: colors.backgroundDark, color: colors.primaryText }}>
                                        {accountCount}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min="1"
                                    max="50"
                                    value={accountCount}
                                    onChange={(e) => setAccountCount(parseInt(e.target.value))}
                                    className="w-full h-2 rounded-full appearance-none cursor-pointer"
                                    style={{
                                        background: `linear-gradient(to right, ${colors.deepBlue} 0%, ${colors.deepBlue} ${(accountCount / 50) * 100}%, ${colors.borderGray} ${(accountCount / 50) * 100}%, ${colors.borderGray} 100%)`
                                    }}
                                />
                                <div className="flex justify-between text-xs mt-2" style={{ color: colors.secondaryText }}>
                                    <span>1</span>
                                    <span>50+</span>
                                </div>
                            </div>

                            <div className="text-center mb-6">
                                {accountCount >= 50 ? (
                                    <div>
                                        <div className="mb-3">
                                            <div className="text-xl font-bold mb-2" style={{ color: colors.primaryText }}>
                                                Contact Sales
                                            </div>
                                            <div className="text-sm" style={{ color: colors.secondaryText }}>
                                                Custom enterprise pricing
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="mb-3">
                                            <div className="flex items-baseline justify-center gap-1 mb-2">
                                                <span className="text-3xl font-bold" style={{ color: colors.primaryText }}>
                                                    ${getGrowthPlanPricing(accountCount)}
                                                </span>
                                                <span className="text-sm" style={{ color: colors.secondaryText }}>
                                                    per account/month
                                                </span>
                                            </div>
                                            {billingPeriod === 'yearly' && (
                                                <div className="text-sm font-medium" style={{ color: colors.deepBlue }}>
                                                    Save 20% with annual billing
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-3 mb-6">
                                {(accountCount >= 50 ? [
                                    `✅ ${accountCount * 450} DMs per day capacity`,
                                    '✅ AI-powered personalization',
                                    '✅ Premium proxy protection',
                                    '✅ Advanced analytics',
                                    '✅ Priority support',
                                    '✅ Account safety guarantee'
                                ] : [
                                    `✅ ${accountCount * 450} DMs per day (${accountCount} account${accountCount > 1 ? 's' : ''})`,
                                    '✅ AI-powered personalization',
                                    '✅ Premium proxy protection',
                                    '✅ Advanced analytics',
                                    '✅ Priority support',
                                    '✅ Account safety guarantee'
                                ]).map((feature, index) => (
                                    <div key={index} className="flex items-start gap-3">
                                        <span className="text-sm font-medium" style={{ color: colors.secondaryText }}>
                                            {feature}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={() => accountCount >= 50 ? window.location.href = 'https://cal.com/gramfunnels/15min' : handleStartFreeTrialClick()}
                                className="w-full py-3 rounded-lg font-bold text-sm transition-all duration-150"
                                style={{
                                    backgroundColor: colors.deepBlue,
                                    color: colors.primaryText,
                                    border: 'none',
                                    boxShadow: 'none'
                                }}
                                onMouseEnter={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
                                    (e.target as HTMLElement).style.boxShadow = `0 0 8px ${colors.blueGlow}`;
                                }}
                                onMouseLeave={(e) => {
                                    (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
                                    (e.target as HTMLElement).style.boxShadow = 'none';
                                }}
                            >
                                {accountCount >= 50 ? 'Contact Sales' : '🚀 Start Free Trial'}
                            </button>
                        </div>
                    </div>

                    {/* Trust Signals */}
                    <div className="text-center">
                        <div className="flex flex-wrap justify-center gap-8 text-sm" style={{ color: colors.secondaryText }}>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={16} style={{ color: colors.success }} />
                                <span>30-Day Money Back Guarantee</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={16} style={{ color: colors.success }} />
                                <span>No Setup Fees</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={16} style={{ color: colors.success }} />
                                <span>Cancel Anytime</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ Section - Optimized for Google Ads */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundCard }}>
                <div className="max-w-4xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl font-bold mb-4" style={{ color: colors.primaryText }}>
                            Frequently Asked Questions
                        </h2>
                        <p className="text-lg" style={{ color: colors.secondaryText }}>
                            Everything you need to know about GramFunnels
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            {faqData.slice(0, 4).map((faq, index) => (
                                <div
                                    key={index}
                                    className="rounded-lg shadow-md border-l-4"
                                    style={{ backgroundColor: colors.backgroundDark, borderLeftColor: colors.deepBlue }}
                                >
                                    <button
                                        className="w-full p-4 text-left"
                                        onClick={() => toggleFaq(index)}
                                    >
                                        <div className="flex justify-between items-center">
                      <span className="font-medium" style={{ color: colors.primaryText }}>
                        {faq.question}
                      </span>
                                            <span style={{ color: colors.deepBlue }}>
                        {openFaq === index ? '▲' : '▼'}
                      </span>
                                        </div>
                                    </button>
                                    {openFaq === index && (
                                        <div className="px-4 pb-4">
                                            <p className="text-sm" style={{ color: colors.secondaryText }}>
                                                {faq.answer}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="space-y-4">
                            {faqData.slice(4, 8).map((faq, index) => (
                                <div
                                    key={index + 4}
                                    className="rounded-lg shadow-md border-l-4"
                                    style={{ backgroundColor: colors.backgroundDark, borderLeftColor: colors.deepBlue }}
                                >
                                    <button
                                        className="w-full p-4 text-left"
                                        onClick={() => toggleFaq(index + 4)}
                                    >
                                        <div className="flex justify-between items-center">
                      <span className="font-medium" style={{ color: colors.primaryText }}>
                        {faq.question}
                      </span>
                                            <span style={{ color: colors.deepBlue }}>
                        {openFaq === index + 4 ? '▲' : '▼'}
                      </span>
                                        </div>
                                    </button>
                                    {openFaq === index + 4 && (
                                        <div className="px-4 pb-4">
                                            <p className="text-sm" style={{ color: colors.secondaryText }}>
                                                {faq.answer}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* CTA in FAQ */}
                    <div className="text-center mt-12 p-8 rounded-xl" style={{ backgroundColor: colors.backgroundDark }}>
                        <h3 className="text-2xl font-bold mb-4" style={{ color: colors.primaryText }}>
                            Still have questions?
                        </h3>
                        <p className="mb-6" style={{ color: colors.secondaryText }}>
                            Talk directly with our founder and get personalized answers
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <button
                                onClick={handleStartFreeTrialClick}
                                className="px-8 py-3 rounded-lg font-bold transition-all duration-200"
                                style={{
                                    backgroundColor: colors.deepBlue,
                                    color: colors.primaryText
                                }}
                            >
                                🚀 Start Free Trial
                            </button>
                            <a
                                href="https://cal.com/gramfunnels/15min"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block px-8 py-3 rounded-lg border-2 font-medium transition-all duration-200 hover:opacity-80"
                                style={{ borderColor: colors.deepBlue, color: colors.deepBlue }}
                            >
                                📞 Book a Call
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer - Simplified */}
            <footer className="px-6 py-12" style={{ backgroundColor: '#121212', borderTop: '1px solid #2A2A2A' }}>
                <div className="max-w-6xl mx-auto">
                    {/* Main Footer Content */}
                    <div className="text-center mb-8">
                        <div className="flex items-center justify-center mb-4">
                            <img src="/logo.png" alt="GramFunnels" className="w-8 h-8 mr-3" />
                            <span className="text-xl font-bold" style={{ color: '#F5F5F5' }}>
                GramFunnels
              </span>
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: '#B0B0B0' }}>
                            The #1 Twitter automation platform trusted by 2,500+ businesses worldwide
                        </p>
                    </div>

                    {/* Divider */}
                    <div className="w-full h-px mb-8" style={{ backgroundColor: '#2A2A2A' }}></div>

                    {/* Footer Bottom */}
                    <div className="flex flex-col md:flex-row items-center justify-between">
                        {/* Founder Info */}
                        <div className="flex items-center mb-6 md:mb-0">
                            <img
                                src="/founder.png"
                                alt="Michael Fort"
                                className="w-12 rounded-lg mr-4 border-2"
                                style={{ borderColor: '#2A2A2A', height: 'auto' }}
                            />

                            <div>
                                <p className="text-sm font-semibold" style={{ color: '#F5F5F5' }}>
                                    Fort Michael
                                </p>
                                <p className="text-xs" style={{ color: '#B0B0B0' }}>
                                    Founder & CEO @ GramFunnels
                                </p>
                            </div>
                        </div>

                        {/* Copyright */}
                        <div className="text-center md:text-right">
                            <p className="text-sm" style={{ color: '#808080' }}>
                                &copy; 2025 GramFunnels. All rights reserved.
                            </p>
                        </div>
                    </div>
                </div>
            </footer>

            {/* Google Ads Conversion Tracking Script */}
            <script async src="https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID"></script>

        </div>
    );
};

export default GoogleAdsLanding;