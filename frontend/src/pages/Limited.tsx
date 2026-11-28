import React, { useState, useEffect, useRef } from 'react';
import {
    Play, Users, Zap, Shield, Clock, Target, Bot, TrendingUp,
    CheckCircle, ArrowRight, Menu, X, Plus, Minus, Star,
    AlertCircle, Flame
} from 'lucide-react';
import ReactPlayer from 'react-player';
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
    const [selectedPlan, setSelectedPlan] = useState('monthly');
    const [billingPeriod, setBillingPeriod] = useState('yearly');
    const [accountCount, setAccountCount] = useState(1);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [openFaq, setOpenFaq] = useState(null);
    const [timeLeft, setTimeLeft] = useState({ hours: 23, minutes: 59, seconds: 59 });
    const [slotsLeft, setSlotsLeft] = useState(7);
    const [expandedFeatures, setExpandedFeatures] = useState<{[key: string]: boolean}>({});
    const [userCountry, setUserCountry] = useState<{code: string, name: string} | null>(null);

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
            if (slotsLeft > 3) {
                setSlotsLeft(slotsLeft - 1);
            }
        }, 45000); // Decrease every 45 seconds

        return () => clearTimeout(slotTimer);
    }, [slotsLeft]);

    // Fetch user's country from IP
    useEffect(() => {
        const fetchLocation = async () => {
            try {
                const response = await fetch('https://ipapi.co/json/');
                const data = await response.json();
                if (data.country_code && data.country_name) {
                    setUserCountry({
                        code: data.country_code,
                        name: data.country_name
                    });
                }
            } catch (error) {
                console.error('Error fetching location:', error);
            }
        };
        fetchLocation();
    }, []);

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
            question: "What is GramFunnels, and how does it work?",
            answer: "GramFunnels is an AI-powered X/Twitter automation platform that finds your ideal prospects, sends personalized DMs, and books conversations automatically. Running 24/7 in the cloud, it targets audiences based on your criteria and engages them with natural, personalized messages."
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
            question: "Do X/Twitter cold DMs actually work to get new clients?",
            answer: "Yes! With proper targeting and personalization, X/Twitter DMs can achieve a 25–35% response rate. Our AI ensures your messages feel authentic and relevant, boosting your chances of turning conversations into clients."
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
            question: "Is it safe for my X/Twitter account?",
            answer: "Yes. We use premium mobile proxies, human-like behavior patterns, and X/Twitter-compliant sending limits. Our proven safety protocols and gradual warming procedures have kept user accounts secure for years."
        },
        {
            question: "How many X/Twitter accounts can I connect/manage?",
            answer: "You can connect unlimited X/Twitter accounts. Each account requires a separate subscription ($49/month per account), but you can manage them all from one dashboard—perfect for agencies or multi-brand businesses."
        },
        {
            question: "Do I need any other tools or software?",
            answer: "No. GramFunnels is fully cloud-based and includes premium proxies, AI targeting, message templates, analytics, and account management. Just connect your X/Twitter account and you're ready to go."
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
        <div className="min-h-screen" style={{ backgroundColor: colors.hero }}>

            {/* Location Banner */}
            {userCountry && (
                <div
                    className="py-3 px-6 text-center backdrop-blur-sm border-b"
                    style={{
                        backgroundColor: 'rgba(30, 30, 30, 0.95)',
                        borderBottomColor: colors.borderGray
                    }}
                >
                    <div className="max-w-7xl mx-auto flex items-center justify-center gap-3">
                        <span
                            className="text-sm font-medium tracking-wide"
                            style={{ color: colors.secondaryText }}
                        >
                            Exclusive offer for
                        </span>
                        <span className="text-2xl">
                            {String.fromCodePoint(
                                ...userCountry.code
                                    .toUpperCase()
                                    .split('')
                                    .map(char => 127397 + char.charCodeAt(0))
                            )}
                        </span>
                        <span
                            className="text-sm font-medium"
                            style={{ color: colors.primaryText }}
                        >
                            {userCountry.name}
                        </span>
                    </div>
                </div>
            )}

            {/* Hero Section - Modern SaaS Design */}
            <section
                className="hero-bg relative px-6 pt-4 pb-0 overflow-hidden"
                style={{ backgroundColor: colors.hero }}
            >
                <div className="max-w-7xl mx-auto relative z-10">
                    {/* Hero Content */}
                    <div className="text-center mb-16">
                        {/* Hero Headline */}
                        <div className="mb-3 animate-fadeInUp">
                            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold leading-tight mb-1" style={{
                                color: colors.white,
                                maxWidth: '800px',
                                margin: '0 auto',
                                // letterSpacing: '-0.02em',
                                fontFamily: '"Anton SC", sans-serif',
                                fontWeight: 400
                            }}>
                                Generate 500+ Qualified Leads <span className="block" style={{ color: colors.deepBlue }}>Every Month</span> on Autopilot
                                {/*<span className="block" style={{ color: colors.deepBlue }}>#1 Lead Source</span>*/}
                                {/*<span className="block text-3xl md:text-4xl lg:text-5xl mt-4" style={{ color: colors.mutedGray }}>In 5 Minutes</span>*/}
                            </h1>
                        </div>

                        {/* Subtext */}
                        <p className="mb-5 max-w-4xl mx-auto leading-relaxed" style={{ color: colors.white, fontSize: '0.95rem', fontWeight: 300 }}>
                            While you sleep, GramFunnels sends 100s of personalized DMs to your perfect customers.
                            Wake up to qualified leads ready to buy.
                        </p>

                        {/* Video */}
                        <div className="mb-4 max-w-4xl mx-auto">
                            <div className="rounded-2xl overflow-hidden shadow-2xl video-wrapper" style={{
                                background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                padding: '3px'
                            }}>
                                <div style={{ borderRadius: '12px', overflow: 'hidden', backgroundColor: colors.hero }}>
                                    <video
                                        className="hero-video"
                                        controls
                                        autoPlay
                                        muted
                                        loop
                                        playsInline
                                        preload="auto"
                                        style={{
                                            width: '100%',
                                            height: 'auto',
                                            display: 'block',
                                            borderRadius: '12px'
                                        }}
                                    >
                                        <source src="/landing/limited.mp4" type="video/mp4" />
                                    </video>
                                </div>
                            </div>
                        </div>



                        {/* CTA Buttons */}
                        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
                            <button
                                onClick={handleStartFreeTrialClick}
                                className="px-10 py-5 rounded-lg font-bold text-lg uppercase tracking-wider transition-all duration-300 transform hover:scale-105 shadow-lg"
                                style={{
                                    backgroundColor: colors.deepBlue,
                                    color: colors.white,
                                    boxShadow: `0 8px 32px ${colors.blueGlow}`,
                                    fontFamily: '"Inter", sans-serif',
                                    fontWeight: 700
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
                                Start Free Trial
                            </button>

                            {/*<a*/}
                            {/*    href="#demo"*/}
                            {/*    rel="noopener noreferrer"*/}
                            {/*    className="inline-block px-8 py-5 rounded-lg font-semibold text-lg uppercase tracking-wider transition-all duration-300 hover:opacity-80"*/}
                            {/*    style={{*/}
                            {/*        border: `2px solid ${colors.border}`,*/}
                            {/*        color: colors.mutedGray,*/}
                            {/*        backgroundColor: 'transparent'*/}
                            {/*    }}*/}
                            {/*>*/}
                            {/*    See Demo →*/}
                            {/*</a>*/}
                        </div>

                        {/* Social Proof */}
                        <div className="flex flex-wrap justify-center gap-8 text-sm font-medium mb-16" style={{ color: colors.mutedGray }}>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>Premium Proxies Included</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>No Software Installation</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle size={20} style={{ color: colors.success }} />
                                <span>Qualified Leads Guaranteed</span>
                            </div>
                        </div>
                    </div>

                    {/* Hero Screenshot - Modern SaaS Style */}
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
                                        alt="GramFunnels Dashboard - X/Twitter Automation Platform"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: 'brightness(1.1) contrast(1.1)',
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Floating Stats Cards */}
                            <div className="absolute -top-6 -left-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '0.5s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.success }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>2,847</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>Messages Sent</div>
                                    </div>
                                </div>
                            </div>

                            <div className="absolute -top-6 -right-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '1s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.deepBlue }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>34%</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>Response Rate</div>
                                    </div>
                                </div>
                            </div>

                            <div className="absolute -bottom-6 -left-6 bg-opacity-90 backdrop-blur-sm rounded-xl p-4 shadow-xl animate-bounce-slow" style={{ backgroundColor: colors.alternateSection, animationDelay: '1.5s' }}>
                                <div className="flex items-center gap-3">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors.warning }}></div>
                                    <div>
                                        <div className="text-lg font-bold" style={{ color: colors.white }}>127</div>
                                        <div className="text-xs" style={{ color: colors.mutedGray }}>New Leads</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Add CSS animation */}
                <style>{`
                    @import url('https://fonts.googleapis.com/css2?family=Anton+SC&display=swap');
                    @import url('https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap');

                    /* Professional Video Styling */
                    .hero-video {
                        object-fit: cover;
                    }

                    .hero-video::-webkit-media-controls-panel {
                        background: linear-gradient(to top, rgba(0, 0, 0, 0.8) 0%, transparent 100%);
                    }

                    .hero-video::-webkit-media-controls-play-button,
                    .hero-video::-webkit-media-controls-mute-button,
                    .hero-video::-webkit-media-controls-fullscreen-button {
                        filter: brightness(1.2);
                    }

                    .hero-video::-webkit-media-controls-timeline {
                        background: rgba(255, 255, 255, 0.2);
                        border-radius: 4px;
                    }

                    .hero-video::-webkit-media-controls-current-time-display,
                    .hero-video::-webkit-media-controls-time-remaining-display {
                        color: ${colors.primaryText};
                        font-size: 12px;
                    }

                    .video-wrapper {
                        position: relative;
                    }

                    .video-wrapper::before {
                        content: '';
                        position: absolute;
                        inset: 0;
                        border-radius: 1rem;
                        padding: 3px;
                        background: linear-gradient(135deg, ${colors.deepBlue}, ${colors.deepBlueHover});
                        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
                        -webkit-mask-composite: xor;
                        mask-composite: exclude;
                        pointer-events: none;
                        opacity: 0.3;
                    }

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

                    /* Hide video duration for testimonials */
                    .testimonial-video video::-webkit-media-controls-current-time-display,
                    .testimonial-video video::-webkit-media-controls-time-remaining-display {
                        display: none;
                    }
                `}</style>
            </section>

            {/* Problem Section */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.alternateSection }}>
                <div className="max-w-6xl mx-auto">
                    <h2 className="text-3xl md:text-4xl font-bold text-center mb-4" style={{ color: colors.white }}>
                        Manual X/Twitter outreach <span style={{ color: colors.error }}>won't scale</span> your business if you...
                    </h2>

                    <div className="grid md:grid-cols-3 gap-8 mt-12">
                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <Clock size={32} style={{ color: colors.error }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                Waste hours daily on manual DMs and X/Twitter research
                            </h3>
                        </div>

                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <Target size={32} style={{ color: colors.error }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                Struggle with inconsistent outreach and poor targeting
                            </h3>
                        </div>

                        <div className="text-center p-8 rounded-xl feature-card" style={{ backgroundColor: colors.border }}>
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.hero }}>
                                <Users size={32} style={{ color: colors.error }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.white }}>
                                Send generic messages to unqualified prospects
                            </h3>
                        </div>
                    </div>

                    <div className="text-center mt-12">
                        <h2 className="text-3xl md:text-4xl font-bold mb-8">
                            <span style={{ color: colors.white }}>Discover</span>{' '}
                            <span style={{ color: colors.deepBlue }}>GramFunnels</span>
                        </h2>
                        <p className="text-xl" style={{ color: colors.mutedGray }}>
                            The only X/Twitter automation platform that intelligently scales your DM outreach and delivers results
                        </p>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section id="features" className="px-6 py-16" style={{ backgroundColor: colors.hero }}>
                <div className="max-w-6xl mx-auto">
                    {/* Account Management */}
                    <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
                        <div>
                            <div className="w-16 h-16 mb-6 rounded-full flex items-center justify-center icon-pulse" style={{ backgroundColor: colors.alternateSection }}>
                                <Users size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-2xl md:text-3xl font-bold mb-6" style={{ color: colors.white }}>
                                Manage multiple X/Twitter accounts from one dashboard
                            </h3>
                            <p className="text-lg mb-6" style={{ color: colors.mutedGray }}>
                                Connect and control unlimited X/Twitter accounts with enterprise-grade security and premium proxy protection.
                            </p>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3" style={{ color: colors.mutedGray }}>
                                    <CheckCircle size={20} style={{ color: colors.deepBlue }} />
                                    <span>One-click account integration</span>
                                </div>
                                <div className="flex items-center gap-3" style={{ color: colors.mutedGray }}>
                                    <CheckCircle size={20} style={{ color: colors.deepBlue }} />
                                    <span>Premium mobile proxies for every account</span>
                                </div>
                                <div className="flex items-center gap-3" style={{ color: colors.mutedGray }}>
                                    <CheckCircle size={20} style={{ color: colors.deepBlue }} />
                                    <span>Scale campaigns across multiple profiles instantly</span>
                                </div>
                            </div>
                        </div>

                        <div className="relative">
                            <div
                                className="rounded-2xl overflow-hidden shadow-xl transform hover:scale-105 transition-transform duration-700"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                    padding: '3px'
                                }}
                            >
                                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.hero }}>
                                    <img
                                        src="/landing/featureone.png"
                                        alt="GramFunnels Multi-Account Dashboard"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: 'brightness(1.1) contrast(1.1)',
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Smart Targeting */}
                    <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
                        <div className="md:order-2">
                            <h3 className="text-3xl font-bold mb-6" style={{ color: colors.primaryText }}>
                                Target your perfect customers with AI-powered filtering
                            </h3>
                            <p className="text-lg mb-6" style={{ color: colors.secondaryText }}>
                                Our intelligent algorithms analyze profiles, bio content, and engagement patterns to identify high-quality prospects.
                            </p>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>Smart bio and website link analysis</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>Follower count and engagement filtering</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>Custom keyword targeting</span>
                                </div>
                            </div>
                        </div>

                        <div className="md:order-1">
                            <div
                                className="rounded-2xl overflow-hidden shadow-xl transform hover:scale-105 transition-transform duration-700"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                    padding: '3px'
                                }}
                            >
                                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.hero }}>
                                    <img
                                        src="/landing/featuretwo.png"
                                        alt="GramFunnels Smart Targeting Interface"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: 'brightness(1.1) contrast(1.1)',
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Automation */}
                    <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
                        <div>
                            <h3 className="text-3xl font-bold mb-6" style={{ color: colors.primaryText }}>
                                Set up personalized message sequences that convert
                            </h3>
                            <p className="text-lg mb-6" style={{ color: colors.secondaryText }}>
                                Create dynamic message flows with AI-powered personalization and smart follow-up sequences that feel genuinely human.
                            </p>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>AI-generated personalized openers</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>Smart follow-up automation</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>Natural conversation flow templates</span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div
                                className="rounded-2xl overflow-hidden shadow-xl transform hover:scale-105 transition-transform duration-700"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                    padding: '3px'
                                }}
                            >
                                <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.hero }}>
                                    <img
                                        src="/landing/featurethree.png"
                                        alt="GramFunnels Message Automation Sequences"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: 'brightness(1.1) contrast(1.1)',
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Smart Scheduling */}
                    <div className="grid md:grid-cols-2 gap-12 items-center mb-20">
                        <div className="md:order-2">
                            <h3
                                className="text-3xl font-bold mb-6"
                                style={{ color: colors.primaryText }}
                            >
                                Message the right people at the right time
                            </h3>
                            <p
                                className="text-lg mb-6"
                                style={{ color: colors.secondaryText }}
                            >
                                Schedule campaigns in any timezone you prefer, so your outreach always
                                feels natural and timely.
                            </p>
                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>
          Select days and times to send messages
        </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success }} />
                                    <span style={{ color: colors.secondaryText }}>
          Incorporate random days off to enhance outreach safety
        </span>
                                </div>
                            </div>
                        </div>

                        <div className="md:order-1">
                            <div
                                className="rounded-2xl overflow-hidden shadow-xl transform hover:scale-105 transition-transform duration-700"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.alternateSection} 0%, ${colors.border} 100%)`,
                                    padding: "3px",
                                }}
                            >
                                <div
                                    className="rounded-2xl overflow-hidden"
                                    style={{ backgroundColor: colors.hero }}
                                >
                                    <img
                                        src="/landing/featurefour.png"
                                        alt="GramFunnels Smart Scheduling Interface"
                                        className="w-full h-auto block"
                                        style={{
                                            filter: "brightness(1.1) contrast(1.1)",
                                            boxShadow: `0 25px 50px -12px ${colors.blueGlow}`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>


                </div>
            </section>

            {/* Dashboard Preview */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundCard }}>
                <div className="max-w-6xl mx-auto text-center">
                    <h2 className="text-4xl font-bold mb-6" style={{ color: colors.primaryText }}>
                        Everything you need in one powerful dashboard
                    </h2>
                    <p className="text-xl mb-12 max-w-3xl mx-auto" style={{ color: colors.secondaryText }}>
                        Monitor campaigns, track performance, and optimize your outreach strategy with real-time analytics and insights.
                    </p>

                    <div className="rounded-2xl shadow-2xl p-8" style={{ backgroundColor: colors.backgroundDark, border: `3px solid ${colors.borderGray}` }}>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                            <div className="text-center p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                                <div className="text-3xl font-bold mb-2" style={{ color: colors.deepBlue }}>2,647</div>
                                <div className="text-sm font-medium" style={{ color: colors.secondaryText }}>Messages Sent</div>
                            </div>
                            <div className="text-center p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                                <div className="text-3xl font-bold mb-2" style={{ color: colors.success }}>34%</div>
                                <div className="text-sm font-medium" style={{ color: colors.secondaryText }}>Response Rate</div>
                            </div>
                            <div className="text-center p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                                <div className="text-3xl font-bold mb-2" style={{ color: colors.warning }}>127</div>
                                <div className="text-sm font-medium" style={{ color: colors.secondaryText }}>New Leads</div>
                            </div>
                        </div>

                        <div className="inline-block rounded-xl shadow-lg overflow-hidden border-2" style={{ borderColor: colors.borderGray }}>
                            <img
                                src="/screenshot.png"
                                alt="GramFunnels Dashboard"
                                className="block max-w-full h-auto"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Social Proof */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundDark }}>
                <div className="max-w-6xl mx-auto text-center">
                    <h2 className="text-4xl font-bold mb-4" style={{ color: colors.primaryText }}>
                        Is <span style={{ color: colors.deepBlue }}>GramFunnels</span> right for you?
                    </h2>

                    <div className="grid md:grid-cols-3 gap-8 mt-12">
                        <div className="text-center p-8">
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.deepBlue }}>
                                <Users size={32} style={{ color: colors.primaryText }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.primaryText }}>
                                Sales & Marketing Professionals
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Boost engagement and conversion rates with automated, personalized messaging that reaches the right audience consistently
                            </p>
                        </div>

                        <div className="text-center p-8">
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.deepBlue }}>
                                <Zap size={32} style={{ color: colors.primaryText }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.primaryText }}>
                                Entrepreneurs & Founders
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Focus on strategic growth while our AI handles the repetitive outreach, freeing you to build relationships that matter
                            </p>
                        </div>

                        <div className="text-center p-8">
                            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.deepBlue }}>
                                <Bot size={32} style={{ color: colors.primaryText }} />
                            </div>
                            <h3 className="text-xl font-semibold mb-4" style={{ color: colors.primaryText }}>
                                Agencies & Teams
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Scale client outreach operations efficiently and manage multiple accounts with ease, delivering consistent results
                            </p>
                        </div>
                    </div>

                    <div className="mt-16 p-8 rounded-2xl" style={{ backgroundColor: colors.backgroundCard, border: `2px solid ${colors.borderGray}` }}>
                        <h3 className="text-2xl font-bold mb-8" style={{ color: colors.primaryText }}>
                            Ready to scale your X/Twitter outreach?
                        </h3>

                        <div className="grid md:grid-cols-3 gap-8 mb-8">
                            <div className="text-center">
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.deepBlue }}>
                                    <Bot size={24} style={{ color: colors.primaryText }} />
                                </div>
                                <h4 className="font-semibold mb-2" style={{ color: colors.primaryText }}>Automate Your Outreach</h4>
                                <p className="text-sm" style={{ color: colors.secondaryText }}>
                                    Send targeted DMs daily and automate your X/Twitter lead generation to reach more potential clients
                                </p>
                            </div>

                            <div className="text-center">
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.success }}>
                                    <TrendingUp size={24} style={{ color: colors.primaryText }} />
                                </div>
                                <h4 className="font-semibold mb-2" style={{ color: colors.primaryText }}>Increase Conversions by 4x</h4>
                                <p className="text-sm" style={{ color: colors.secondaryText }}>
                                    See significant improvements in response rates with our AI-powered personalization and smart targeting
                                </p>
                            </div>

                            <div className="text-center">
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.warning }}>
                                    <Users size={24} style={{ color: colors.backgroundDark }} />
                                </div>
                                <h4 className="font-semibold mb-2" style={{ color: colors.primaryText }}>Scale Your Client Base</h4>
                                <p className="text-sm" style={{ color: colors.secondaryText }}>
                                    Expand your reach exponentially with intelligent automation and multi-account management
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Demo Video Section */}
            <section id="demo" className="px-6 py-16" style={{ backgroundColor: colors.hero }}>
                <div className="max-w-6xl mx-auto text-center">
                    <div className="mb-12">
                        <h2 className="text-3xl md:text-4xl font-bold mb-6" style={{ color: colors.white }}>
                            See <span style={{ color: colors.deepBlue }}>GramFunnels</span> in Action
                        </h2>
                        <p className="text-xl mb-8 max-w-3xl mx-auto" style={{ color: colors.mutedGray }}>
                            Watch our 2-minute demo to see exactly how GramFunnels automates your X/Twitter outreach and generates qualified leads on autopilot.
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
                                    500+ leads/day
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
                                className="px-8 py-4 rounded-lg font-bold text-lg uppercase tracking-wider transition-all duration-300 transform hover:scale-105 shadow-lg"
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
                                Start Free Trial
                            </button>

                            <a
                                href="https://cal.com/gramfunnels/15min"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block px-6 py-4 rounded-lg font-semibold text-lg uppercase tracking-wider transition-all duration-300 hover:opacity-80"
                                style={{
                                    border: `2px solid ${colors.border}`,
                                    color: colors.mutedGray,
                                    backgroundColor: 'transparent'
                                }}
                            >
                                Book Strategy Call →
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* Testimonials Section */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.alternateSection }}>
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-bold mb-4" style={{ color: colors.white }}>
                            See What Our Users Are Saying
                        </h2>
                        <p className="text-lg" style={{ color: colors.mutedGray }}>
                            Real results from real businesses using GramFunnels
                        </p>
                    </div>

                    {/* Testimonials Grid - Mobile Optimized */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                        {[1, 2, 3, 4].map((num) => (
                            <div
                                key={num}
                                className="relative rounded-xl overflow-hidden shadow-xl transform hover:scale-105 transition-transform duration-300 testimonial-video"
                                style={{
                                    background: `linear-gradient(135deg, ${colors.border} 0%, ${colors.hero} 100%)`,
                                    padding: '2px',
                                    aspectRatio: '9/16' // Portrait aspect ratio
                                }}
                            >
                                <div
                                    className="rounded-xl overflow-hidden h-full"
                                    style={{ backgroundColor: colors.hero }}
                                >
                                    <ReactPlayer
                                        src={`/landing/testimonial${num}.mp4`}
                                        controls
                                        playsInline
                                        width="100%"
                                        height="100%"
                                        style={{
                                            filter: 'brightness(1.05) contrast(1.05)'
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Pricing Section */}
            <section id="pricing" className="px-6 py-20" style={{ backgroundColor: colors.backgroundDark }}>
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl md:text-5xl font-bold mb-6" style={{ color: colors.primaryText, letterSpacing: '-0.02em' }}>
                            Choose Your Plan
                        </h2>
                        <p className="text-xl text-center max-w-2xl mx-auto" style={{ color: colors.secondaryText }}>
                            Scale your outreach with enterprise-grade automation
                        </p>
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

                            // Always show $98 offer for Enterprise column
                            if (plan.id === 'enterprise') {
                                return (
                                    <div
                                        key="special-offer"
                                        className="relative rounded-lg p-4 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
                                        style={{
                                            backgroundColor: colors.primaryText,
                                            border: `1px solid ${colors.deepBlue}`,
                                            color: colors.backgroundDark,
                                            boxShadow: `0 2px 6px rgba(0,0,0,0.4)`
                                        }}
                                        onMouseEnter={(e) => {
                                            (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 12px rgba(0,0,0,0.6), 0 0 0 1px ${colors.blueGlow}`;
                                        }}
                                        onMouseLeave={(e) => {
                                            (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
                                        }}
                                    >
                                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                                            <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}>
                                                Limited Offer
                                            </span>
                                        </div>

                                        <div className="text-center mb-4">
                                            <h3 className="text-lg font-medium mb-2" style={{ color: colors.backgroundDark }}>
                                                3 Month Bundle
                                            </h3>
                                        </div>

                                        <div className="text-center mb-4">
                                            <div className="mb-2">
                                                <div className="text-2xl font-bold mb-1" style={{ color: colors.backgroundDark }}>
                                                    $98
                                                </div>
                                                <div className="text-xs font-medium" style={{ color: colors.mutedText }}>
                                                    Total for 3 months • Best value
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2 mb-4">
                                            {[
                                                '3 months of full access',
                                                'All platform features included',
                                                'Priority customer support',
                                                'Advanced analytics dashboard',
                                                'Multi-account management'
                                            ].map((feature, index) => (
                                                <div key={index} className="flex items-start gap-2">
                                                    <div className="w-3 h-3 rounded-full flex items-center justify-center mt-0.5" style={{ backgroundColor: colors.deepBlue }}>
                                                        <div className="w-1 h-1 rounded-full" style={{ backgroundColor: colors.primaryText }}></div>
                                                    </div>
                                                    <span className="text-xs" style={{ color: colors.backgroundDark }}>
                                                        {feature}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>

                                        <button
                                            onClick={handleStartFreeTrialClick}
                                            className="w-full py-2 rounded-lg font-medium text-sm transition-all duration-200 mb-4"
                                            style={{
                                                backgroundColor: colors.backgroundDark,
                                                color: colors.primaryText,
                                                border: 'none'
                                            }}
                                        >
                                            Start Free Trial
                                        </button>

                                        <div className="text-center">
                                            <p className="text-xs mb-2 font-bold" style={{ color: colors.backgroundDark }}>
                                                🔥 3 Months of GramFunnels for Just $98 – One Month Free
                                            </p>
                                            <p className="text-xs mb-2 leading-relaxed" style={{ color: colors.backgroundDark }}>
                                                You've seen what GramFunnels delivers: campaigns that convert, results that stick, wins that wow.
                                            </p>
                                            <p className="text-xs mb-2 leading-relaxed" style={{ color: colors.backgroundDark }}>
                                                Now, instead of $98/month, lock in 3 full months for $98.
                                            </p>
                                            <p className="text-xs font-semibold" style={{ color: colors.backgroundDark }}>
                                                That's one month free—no strings.
                                            </p>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={plan.id}
                                    className="relative rounded-lg p-4 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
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

                                    <div className="text-center mb-4">
                                        <h3 className="text-lg font-medium mb-2" style={{ color: colors.primaryText }}>
                                            {plan.name}
                                        </h3>
                                    </div>

                                    <div className="text-center mb-4">
                                        <div className="mb-2">
                                            <div className="text-3xl font-bold mb-1" style={{ color: colors.primaryText }}>
                                                ${plan.price}
                                            </div>
                                            <div className="text-xs" style={{ color: colors.secondaryText }}>
                                                {plan.billing}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2 mb-4">
                                        {(expandedFeatures[plan.id] ? plan.allFeatures : plan.features).map((feature, index) => (
                                            <div key={index} className="flex items-start gap-2">
                                                <div className="w-3 h-3 rounded-full flex items-center justify-center mt-0.5" style={{ backgroundColor: colors.borderGray }}>
                                                    <div className="w-1 h-1 rounded-full" style={{ backgroundColor: colors.primaryText }}></div>
                                                </div>
                                                <span className="text-xs" style={{ color: colors.secondaryText }}>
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
                                                className="flex items-center gap-1 text-xs font-medium mt-2 transition-colors duration-150 hover:opacity-80"
                                                style={{ color: colors.deepBlue }}
                                            >
                                                {expandedFeatures[plan.id] ? (
                                                    <>
                                                        <Minus size={12} />
                                                        See fewer features
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus size={12} />
                                                        See more features
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => plan.id === 'enterprise' ? window.location.href = 'https://cal.com/gramfunnels/15min' : handleStartFreeTrialClick()}
                                        className="w-full py-2 rounded-lg font-medium text-sm transition-all duration-150"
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
                                        {plan.id === 'enterprise' ? 'Contact Sales' : 'Start Free Trial'}
                                    </button>
                                </div>
                            );
                        })}

                        {/* Growth Plan with Slider */}
                        <div
                            className="relative rounded-lg p-4 transition-all duration-150 hover:shadow-lg hover:-translate-y-1"
                            style={{
                                backgroundColor: colors.backgroundCard,
                                border: `2px solid ${colors.deepBlue}`,
                                boxShadow: `0 2px 6px rgba(0,0,0,0.4)`
                            }}
                            onMouseEnter={(e) => {
                                (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 12px rgba(0,0,0,0.6), 0 0 0 1px ${colors.blueGlow}`;
                            }}
                            onMouseLeave={(e) => {
                                (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 6px rgba(0,0,0,0.4)';
                            }}
                        >
                            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                                <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}>
                                    Most Popular
                                </span>
                            </div>

                            <div className="text-center mb-4">
                                <h3 className="text-lg font-medium mb-2" style={{ color: colors.primaryText }}>
                                    Growth Plan
                                </h3>
                            </div>

                            {/* Account Count Slider */}
                            <div className="mb-4">
                                <div className="flex justify-between items-center mb-4">
                                    <label className="text-sm font-medium" style={{ color: colors.primaryText }}>Accounts</label>
                                    <span className="text-sm font-medium px-2 py-1 rounded" style={{ backgroundColor: colors.backgroundDark, color: colors.primaryText }}>
                                        {accountCount}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min="1"
                                    max="50"
                                    value={accountCount}
                                    onChange={(e) => setAccountCount(parseInt(e.target.value))}
                                    className="w-full h-1 rounded-full appearance-none cursor-pointer"
                                    style={{
                                        background: `linear-gradient(to right, ${colors.deepBlue} 0%, ${colors.deepBlue} ${(accountCount / 50) * 100}%, ${colors.borderGray} ${(accountCount / 50) * 100}%, ${colors.borderGray} 100%)`
                                    }}
                                />
                                <div className="flex justify-between text-xs mt-2" style={{ color: colors.secondaryText }}>
                                    <span>1</span>
                                    <span>50+</span>
                                </div>
                            </div>

                            <div className="text-center mb-4">
                                {accountCount >= 50 ? (
                                    <div>
                                        <div className="mb-2">
                                            <div className="text-lg font-medium mb-1" style={{ color: colors.primaryText }}>
                                                Contact Sales
                                            </div>
                                            <div className="text-xs" style={{ color: colors.secondaryText }}>
                                                Custom enterprise pricing
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="mb-2">
                                            <div className="flex items-baseline justify-center gap-1 mb-1">
                                                <span className="text-2xl font-bold" style={{ color: colors.primaryText }}>
                                                    ${getGrowthPlanPricing(accountCount)}
                                                </span>
                                                <span className="text-xs" style={{ color: colors.secondaryText }}>
                                                    per account/month
                                                </span>
                                            </div>
                                            {billingPeriod === 'yearly' && (
                                                <div className="text-xs" style={{ color: colors.deepBlue }}>
                                                    ${Math.round(getGrowthPlanPricing(accountCount) * 0.8)}/account/month annually
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2 mb-4">
                                {(accountCount >= 50 ? [
                                    'Fully Automated Outreach',
                                    '100% Cloud-based (no software/computer needed)',
                                    'No Software or Computer needed',
                                    `Send up to ${accountCount * 450} DMs/day (${accountCount} accounts)`,
                                    'Premium Proxy included',
                                    'Consistent daily outreach',
                                    'Smart AI Lead Filtering & Advanced Targeting',
                                    'Scrape Unlimited Leads & Advanced Lead Scraping',
                                    'Private Community Access',
                                    'Priority Founder Support',
                                    'Add more Seats with one click',
                                    'Unlimited Message History',
                                    'Dedicated account manager'
                                ] : [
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
                                ]).map((feature, index) => (
                                    <div key={index} className="flex items-start gap-2">
                                        <div className="w-3 h-3 rounded-full flex items-center justify-center mt-0.5" style={{ backgroundColor: colors.deepBlue }}>
                                            <div className="w-1 h-1 rounded-full" style={{ backgroundColor: colors.primaryText }}></div>
                                        </div>
                                        <span className="text-xs" style={{ color: colors.secondaryText }}>
                                            {feature}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={() => accountCount >= 50 ? window.location.href = 'https://cal.com/gramfunnels/15min' : handleStartFreeTrialClick()}
                                className="w-full py-2 rounded-lg font-medium text-sm transition-all duration-150"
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
                                {accountCount >= 50 ? 'Contact Sales' : 'Start Free Trial'}
                            </button>
                        </div>
                    </div>

                </div>
            </section>

            {/* Problem/Solution Section */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundCard }}>
                <div className="max-w-6xl mx-auto">
                    <h2 className="text-4xl font-bold text-center mb-12" style={{ color: colors.primaryText }}>
                        Stop Wasting Time on Manual DMs
                    </h2>

                    <div className="grid md:grid-cols-2 gap-12 items-center">
                        <div>
                            <h3 className="text-2xl font-bold mb-6" style={{ color: colors.error }}>
                                ❌ The Old Way (What You're Doing Now)
                            </h3>
                            <ul className="space-y-4">
                                <li className="flex items-start gap-3">
                                    <X size={20} style={{ color: colors.error, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Spending 3-4 hours daily on manual X/Twitter outreach</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <X size={20} style={{ color: colors.error, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Sending generic copy-paste messages that get ignored</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <X size={20} style={{ color: colors.error, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Reaching only 20-30 prospects per day maximum</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <X size={20} style={{ color: colors.error, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Getting 2-5% response rates if you're lucky</span>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <h3 className="text-2xl font-bold mb-6" style={{ color: colors.success }}>
                                ✅ The GramFunnels Way
                            </h3>
                            <ul className="space-y-4">
                                <li className="flex items-start gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Set up once in 5 minutes, runs 24/7 automatically</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>AI writes personalized messages for each prospect</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Reach 500+ targeted prospects daily across accounts</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <CheckCircle size={20} style={{ color: colors.success, flexShrink: 0, marginTop: 2 }} />
                                    <span style={{ color: colors.secondaryText }}>Average 25-35% response rates with qualified leads</span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="text-center mt-12">
                        <button
                            onClick={handleStartFreeTrialClick}
                            className="inline-block px-8 py-4 rounded-lg font-bold text-lg transform hover:scale-105 transition"
                            style={{ backgroundColor: colors.deepBlue, color: colors.primaryText }}
                        >
                            Start Free Trial →
                        </button>
                    </div>
                </div>
            </section>

            {/* Features Grid */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundDark }}>
                <div className="max-w-6xl mx-auto">
                    <h2 className="text-4xl font-bold text-center mb-12" style={{ color: colors.primaryText }}>
                        Everything You Need to Scale
                    </h2>

                    <div className="grid md:grid-cols-3 gap-8">
                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <Bot size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                AI-Powered Personalization
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Our AI analyzes each profile and crafts unique messages that feel genuinely personal
                            </p>
                        </div>

                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <Target size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                Laser-Targeted Outreach
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Filter by keywords, follower count, engagement rate, and more to find perfect prospects
                            </p>
                        </div>

                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <Shield size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                100% Safe & Compliant
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Premium proxies and human-like behavior keep your accounts safe and growing
                            </p>
                        </div>

                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <Clock size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                24/7 Automation
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Works around the clock finding and messaging prospects while you focus on closing
                            </p>
                        </div>

                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <TrendingUp size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                Real-Time Analytics
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Track response rates, conversions, and ROI with comprehensive dashboard insights
                            </p>
                        </div>

                        <div className="text-center feature-card p-6 rounded-xl" style={{ backgroundColor: colors.backgroundCard }}>
                            <div
                                className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center icon-pulse"
                                style={{ backgroundColor: colors.backgroundDark }}
                            >
                                <Users size={32} style={{ color: colors.deepBlue }} />
                            </div>
                            <h3 className="text-xl font-bold mb-3" style={{ color: colors.primaryText }}>
                                Multi-Account Management
                            </h3>
                            <p style={{ color: colors.secondaryText }}>
                                Control multiple X/Twitter accounts from one dashboard for maximum reach
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ Section */}
            <section className="px-6 py-16" style={{ backgroundColor: colors.backgroundCard }}>
                <div className="max-w-4xl mx-auto">
                    <div className="grid md:grid-cols-2 gap-12">
                        <div>
                            <h2 className="text-3xl font-bold mb-8" style={{ color: colors.primaryText }}>
                                Frequently Asked Questions
                            </h2>

                            <div className="rounded-xl p-6 mb-6 shadow-lg" style={{ backgroundColor: colors.backgroundDark }}>
                                <h3 className="font-semibold mb-4" style={{ color: colors.deepBlue }}>
                                    Still have a question?
                                </h3>
                                <p className="mb-4" style={{ color: colors.secondaryText }}>
                                    Talk to our founder
                                </p>
                                <a
                                    href="https://cal.com/gramfunnels/15min"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block px-6 py-3 rounded-lg border-2 font-medium"
                                    style={{ borderColor: colors.deepBlue, color: colors.deepBlue }}
                                >
                                    Book a call →
                                </a>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {faqData.map((faq, index) => (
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
                    </div>
                </div>
            </section>



            {/* Footer */}
            <footer className="px-6 py-12" style={{ backgroundColor: '#121212', borderTop: '1px solid #2A2A2A' }}>
                <div className="max-w-6xl mx-auto">
                    {/* Main Footer Content */}
                    <div className="grid grid-cols-1 md:grid-cols-1 gap-8 mb-12">

                        {/* Logo & Description */}
                        <div className="md:col-span-1">
                            <div className="flex items-center mb-4">
                                <img src="/logo.png" alt="GramFunnels" className="w-8 h-8 mr-3" />
                                <span className="text-xl font-bold" style={{ color: '#F5F5F5' }}>
                GramFunnels
              </span>
                            </div>
                            <p className="text-sm leading-relaxed" style={{ color: '#B0B0B0' }}>
                                Automate your outreach and turn DMs into revenue with intelligent conversation flows.
                            </p>
                        </div>

                        {/* Product */}
                        {/*<div>*/}
                        {/*    <h3 className="text-sm font-semibold mb-4" style={{ color: '#F5F5F5' }}>*/}
                        {/*        Product*/}
                        {/*    </h3>*/}
                        {/*    <ul className="space-y-3">*/}
                        {/*        {['Features', 'Pricing', 'Integrations', 'API', 'Roadmap'].map((item) => (*/}
                        {/*            <li key={item}>*/}
                        {/*                <a*/}
                        {/*                    href="#"*/}
                        {/*                    className="text-sm transition-colors duration-150 hover:opacity-100"*/}
                        {/*                    style={{ color: '#B0B0B0' }}*/}
                        {/*                    onMouseEnter={(e) => e.target.style.color = '#1976D2'}*/}
                        {/*                    onMouseLeave={(e) => e.target.style.color = '#B0B0B0'}*/}
                        {/*                >*/}
                        {/*                    {item}*/}
                        {/*                </a>*/}
                        {/*            </li>*/}
                        {/*        ))}*/}
                        {/*    </ul>*/}
                        {/*</div>*/}

                        {/*/!* Resources *!/*/}
                        {/*<div>*/}
                        {/*    <h3 className="text-sm font-semibold mb-4" style={{ color: '#F5F5F5' }}>*/}
                        {/*        Resources*/}
                        {/*    </h3>*/}
                        {/*    <ul className="space-y-3">*/}
                        {/*        {['Documentation', 'Help Center', 'Blog', 'Case Studies', 'Templates'].map((item) => (*/}
                        {/*            <li key={item}>*/}
                        {/*                <a*/}
                        {/*                    href="#"*/}
                        {/*                    className="text-sm transition-colors duration-150"*/}
                        {/*                    style={{ color: '#B0B0B0' }}*/}
                        {/*                    onMouseEnter={(e) => e.target.style.color = '#1976D2'}*/}
                        {/*                    onMouseLeave={(e) => e.target.style.color = '#B0B0B0'}*/}
                        {/*                >*/}
                        {/*                    {item}*/}
                        {/*                </a>*/}
                        {/*            </li>*/}
                        {/*        ))}*/}
                        {/*    </ul>*/}
                        {/*</div>*/}

                        {/*/!* Company *!/*/}
                        {/*<div>*/}
                        {/*    <h3 className="text-sm font-semibold mb-4" style={{ color: '#F5F5F5' }}>*/}
                        {/*        Company*/}
                        {/*    </h3>*/}
                        {/*    <ul className="space-y-3">*/}
                        {/*        {['About', 'Privacy Policy', 'Terms of Service', 'Contact', 'Careers'].map((item) => (*/}
                        {/*            <li key={item}>*/}
                        {/*                <a*/}
                        {/*                    href="#"*/}
                        {/*                    className="text-sm transition-colors duration-150"*/}
                        {/*                    style={{ color: '#B0B0B0' }}*/}
                        {/*                    onMouseEnter={(e) => e.target.style.color = '#1976D2'}*/}
                        {/*                    onMouseLeave={(e) => e.target.style.color = '#B0B0B0'}*/}
                        {/*                >*/}
                        {/*                    {item}*/}
                        {/*                </a>*/}
                        {/*            </li>*/}
                        {/*        ))}*/}
                        {/*    </ul>*/}
                        {/*</div>*/}
                    </div>

                    {/* Divider */}
                    <div className="w-full h-px mb-8" style={{ backgroundColor: '#2A2A2A' }}></div>

                    {/* Tagline Section */}
                    <div className="text-center mb-8">
                        <p className="text-lg font-medium mb-2" style={{ color: '#F5F5F5' }}>
                            Built with late nights and too much coffee, so your outreach feels effortless.
                        </p>
                    </div>

                    {/* Founder Section & Copyright */}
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

        </div>
    );
};

export default GramFunnelsLanding;