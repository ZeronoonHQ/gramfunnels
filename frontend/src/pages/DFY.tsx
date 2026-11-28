import React, { useState, useEffect } from 'react';
import { X, Menu, ArrowRight, CheckCircle, AlertTriangle, Shield } from 'lucide-react';
import { authUtils } from '../utils/auth';

const DFY = () => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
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

    const handleBookCall = () => {
        window.open('https://cal.com/gramfunnels/done-for-you', '_blank');
    };

    return (
        <div style={{
            fontFamily: '"Courier New", "Courier", monospace',
            backgroundColor: '#FFFFFF',
            color: '#000000',
            minHeight: '100vh'
        }}>
            {/* Simple Navigation */}
            <nav style={{
                borderBottom: '2px solid #000000',
                padding: '20px 0'
            }}>
                <div style={{
                    maxWidth: '900px',
                    margin: '0 auto',
                    padding: '0 24px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                        GRAMFUNNELS
                    </div>
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        style={{
                            background: 'none',
                            border: '2px solid #000',
                            padding: '8px 16px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontFamily: 'inherit'
                        }}
                    >
                        {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
                    </button>
                </div>
                {isMenuOpen && (
                    <div style={{
                        maxWidth: '900px',
                        margin: '20px auto 0',
                        padding: '0 24px',
                        borderTop: '1px solid #000',
                        paddingTop: '20px'
                    }}>
                        {isAuthenticated ? (
                            <a href="/dashboard" style={{
                                display: 'inline-block',
                                border: '2px solid #000',
                                padding: '12px 24px',
                                textDecoration: 'none',
                                color: '#000',
                                fontSize: '14px'
                            }}>
                                → DASHBOARD
                            </a>
                        ) : (
                            <button onClick={handleBookCall} style={{
                                border: '2px solid #000',
                                padding: '12px 24px',
                                background: '#000',
                                color: '#FFF',
                                cursor: 'pointer',
                                fontSize: '14px',
                                fontFamily: 'inherit'
                            }}>
                                → REQUEST FEASIBILITY AUDIT
                            </button>
                        )}
                    </div>
                )}
            </nav>

            {/* Main Content */}
            <div style={{
                maxWidth: '900px',
                margin: '0 auto',
                padding: '60px 24px'
            }}>
                {/* SECTION 1: Header */}
                <header style={{ marginBottom: '80px' }}>
                    <h1 style={{
                        fontSize: '36px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        lineHeight: '1.2',
                        letterSpacing: '-0.5px'
                    }}>
                        Don't Build The Engine. Just Drive The Car.
                    </h1>
                    <p style={{
                        fontSize: '22px',
                        lineHeight: '1.4',
                        marginBottom: '32px',
                        maxWidth: '700px',
                        fontWeight: 'normal'
                    }}>
                        Skip the technical setup. We configure your Scout Fleet, warm up your accounts, and inject your first 1,000 leads. You just hit "Start."
                    </p>
                    <button
                        onClick={() => window.open('https://buy.stripe.com/14A00b0HH7xkh12awdfEk0c', '_blank')}
                        style={{
                            border: '3px solid #000',
                            padding: '16px 32px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            background: '#000',
                            color: '#FFF',
                            cursor: 'pointer',
                            fontFamily: 'inherit'
                        }}
                    >
                        SECURE MY LAUNCHPAD ($497)
                    </button>
                </header>

                {/* Video Demo */}
                <div style={{ marginBottom: '60px' }}>
                    <div style={{ position: 'relative', paddingBottom: '62.5%', height: 0 }}>
                        <iframe
                            src="https://www.loom.com/embed/838075749c564077b60b934614908646"
                            frameBorder="0"
                            webkitAllowFullScreen
                            mozAllowFullScreen
                            allowFullScreen
                            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                        />
                    </div>
                </div>

                {/* Divider */}
                <div style={{ borderTop: '2px solid #000', margin: '60px 0' }} />

                {/* SECTION 2: The VS Section */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        WHY DFY?
                    </h2>
                    {/*<p style={{*/}
                    {/*    fontSize: '16px',*/}
                    {/*    marginBottom: '32px',*/}
                    {/*    fontWeight: 'bold'*/}
                    {/*}}>*/}
                    {/*    A split screen comparison table.*/}
                    {/*</p>*/}
                    <table style={{
                        width: '100%',
                        border: '2px solid #000',
                        borderCollapse: 'collapse'
                    }}>
                        <thead>
                            <tr style={{ borderBottom: '2px solid #000', backgroundColor: '#F5F5F5' }}>
                                <th style={{
                                    padding: '16px',
                                    fontWeight: 'bold',
                                    width: '50%',
                                    borderRight: '1px solid #000',
                                    textAlign: 'left'
                                }}>
                                    The "DIY" Route (Hard Mode)
                                </th>
                                <th style={{
                                    padding: '16px',
                                    fontWeight: 'bold',
                                    width: '50%',
                                    textAlign: 'left'
                                }}>
                                    The "Launchpad" Route (God Mode)
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style={{ borderBottom: '1px solid #000' }}>
                                <td style={{
                                    padding: '16px',
                                    fontSize: '14px',
                                    borderRight: '1px solid #000'
                                }}>
                                    ❌ You find and buy aged Instagram accounts.
                                </td>
                                <td style={{ padding: '16px', fontSize: '14px' }}>
                                    ✅ We provide 3 Verified, Aged Scout Accounts (10+ Years).
                                </td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #000' }}>
                                <td style={{
                                    padding: '16px',
                                    fontSize: '14px',
                                    borderRight: '1px solid #000'
                                }}>
                                    ❌ You figure out how to configure mobile proxies.
                                </td>
                                <td style={{ padding: '16px', fontSize: '14px' }}>
                                    ✅ We configure the 4G Mobile Network for you.
                                </td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #000' }}>
                                <td style={{
                                    padding: '16px',
                                    fontSize: '14px',
                                    borderRight: '1px solid #000'
                                }}>
                                    ❌ You spend 2 weeks warming up the accounts manually.
                                </td>
                                <td style={{ padding: '16px', fontSize: '14px' }}>
                                    ✅ Your fleet comes Pre-Warmed and ready to send.
                                </td>
                            </tr>
                            <tr style={{ borderBottom: '1px solid #000' }}>
                                <td style={{
                                    padding: '16px',
                                    fontSize: '14px',
                                    borderRight: '1px solid #000'
                                }}>
                                    ❌ You scrape your own data from scratch.
                                </td>
                                <td style={{ padding: '16px', fontSize: '14px' }}>
                                    ✅ We pre-load 1,000 Competitor Leads into your dashboard.
                                </td>
                            </tr>
                            <tr>
                                <td style={{
                                    padding: '16px',
                                    fontSize: '14px',
                                    borderRight: '1px solid #000'
                                }}>
                                    ❌ If an account dies, you buy a new one.
                                </td>
                                <td style={{ padding: '16px', fontSize: '14px' }}>
                                    ✅ 30-Day Replacement Warranty. If it dies, we replace it.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </section>

                {/* SECTION 3: The Filter */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 1.0 — THE FILTER (WHO THIS IS FOR)
                    </h2>
                    <p style={{
                        fontSize: '16px',
                        marginBottom: '24px',
                        fontWeight: 'bold'
                    }}>
                        Do not buy this unless:
                    </p>
                    <div style={{
                        border: '2px solid #000',
                        padding: '32px',
                        marginBottom: '16px'
                    }}>
                        <div style={{ marginBottom: '24px' }}>
                            <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
                                ✓ You have High Customer Value
                            </div>
                            <div style={{ fontSize: '14px', paddingLeft: '24px' }}>
                                Whether you sell a $3k Service or a $49/mo SaaS, a single new customer must be worth at least $1,000 to you over their lifetime.
                            </div>
                        </div>
                        <div style={{ marginBottom: '24px' }}>
                            <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
                                ✓ You are tired of "Renting" Traffic
                            </div>
                            <div style={{ fontSize: '14px', paddingLeft: '24px' }}>
                                You are sick of paying agencies retainers or burning cash on ads just to get leads you could generate yourself.
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '8px' }}>
                                ✓ You want Asset Ownership
                            </div>
                            <div style={{ fontSize: '14px', paddingLeft: '24px' }}>
                                You want to build your own infrastructure, own your own data, and control your own volume.
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECTION 3: The Problem */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 2.0 — THE PROBLEM
                    </h2>
                    <p style={{
                        fontSize: '18px',
                        fontWeight: 'bold',
                        marginBottom: '24px'
                    }}>
                        Why standard "Outreach Tools" are dangerous
                    </p>
                    <p style={{
                        fontSize: '16px',
                        lineHeight: '1.6',
                        marginBottom: '32px'
                    }}>
                        If you buy a standard automation tool and plug in your main Instagram account, you are playing Russian Roulette.
                    </p>
                    <div style={{ marginLeft: '24px' }}>
                        <div style={{ marginBottom: '24px' }}>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>
                                Risk:
                            </div>
                            <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                Sending 100+ DMs from your main profile triggers Instagram's spam filters. One ban and your business is gone.
                            </div>
                        </div>
                        <div style={{ marginBottom: '24px' }}>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>
                                Complexity:
                            </div>
                            <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                To do it safely, you need proxies, anti-detect browsers, and warm-up protocols. Most founders get stuck here.
                            </div>
                        </div>
                        <div>
                            <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>
                                Cost:
                            </div>
                            <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
                                Competitors charge $97/mo just for the software. You end up renting the tool forever.
                            </div>
                        </div>
                    </div>
                </section>

                {/* SECTION 4: The Solution */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 3.0 — THE SOLUTION: "SATELLITE ARCHITECTURE"
                    </h2>
                    <div style={{
                        border: '3px solid #000',
                        padding: '32px',
                        marginBottom: '32px',
                        backgroundColor: '#F5F5F5'
                    }}>
                        <p style={{
                            fontSize: '20px',
                            fontWeight: 'bold',
                            marginBottom: '16px'
                        }}>
                            We don't use your main account. We use Scouts.
                        </p>
                        <p style={{
                            fontSize: '16px',
                            lineHeight: '1.6'
                        }}>
                            We build a "Safety Fleet" of verified Scout Accounts that act as your front-line soldiers.
                        </p>
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                        <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '16px' }}>
                            THE PROTOCOL:
                        </div>
                        <table style={{
                            width: '100%',
                            border: '2px solid #000',
                            borderCollapse: 'collapse'
                        }}>
                            <tbody>
                                <tr style={{ borderBottom: '1px solid #000' }}>
                                    <td style={{
                                        padding: '16px',
                                        fontWeight: 'bold',
                                        width: '200px',
                                        borderRight: '1px solid #000'
                                    }}>
                                        The Scout
                                    </td>
                                    <td style={{ padding: '16px', fontSize: '14px' }}>
                                        3 separate accounts scrape data and initiate conversations (150 daily touchpoints aggregate).
                                    </td>
                                </tr>
                                <tr style={{ borderBottom: '1px solid #000' }}>
                                    <td style={{
                                        padding: '16px',
                                        fontWeight: 'bold',
                                        borderRight: '1px solid #000'
                                    }}>
                                        The Bridge
                                    </td>
                                    <td style={{ padding: '16px', fontSize: '14px' }}>
                                        When a prospect replies, the Scout bridges them to your Main Profile.
                                    </td>
                                </tr>
                                <tr>
                                    <td style={{
                                        padding: '16px',
                                        fontWeight: 'bold',
                                        borderRight: '1px solid #000'
                                    }}>
                                        The Safety
                                    </td>
                                    <td style={{ padding: '16px', fontSize: '14px' }}>
                                        Your Main Profile never touches cold traffic. It only receives inbound messages from interested leads.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* SECTION 5: The Deliverables */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        THE DELIVERABLES (WHAT YOU GET)
                    </h2>

                    {/* Deliverable 1 */}
                    <div style={{ marginBottom: '48px' }}>
                        <div style={{
                            backgroundColor: '#000',
                            color: '#FFF',
                            padding: '12px 16px',
                            fontWeight: 'bold',
                            fontSize: '18px',
                            marginBottom: '16px'
                        }}>
                            1. The Hardware (The Fleet)
                        </div>
                        <div style={{ marginLeft: '24px' }}>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '8px' }}>
                                We hand you the keys to 3 Verified Scout Accounts. These aren't fresh bots created yesterday. These are aged, high-trust profiles (10+ years old) that Instagram treats like real humans.
                            </p>
                            <p style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                Value: $150
                            </p>
                        </div>
                    </div>

                    {/* Deliverable 2 */}
                    <div style={{ marginBottom: '48px' }}>
                        <div style={{
                            backgroundColor: '#000',
                            color: '#FFF',
                            padding: '12px 16px',
                            fontWeight: 'bold',
                            fontSize: '18px',
                            marginBottom: '16px'
                        }}>
                            2. The Network (The Proxies)
                        </div>
                        <div style={{ marginLeft: '24px' }}>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '8px' }}>
                                Instagram tracks IP addresses. If you run 3 accounts from your home WiFi, you get flagged. We set up a Dedicated 4G Mobile Proxy tunnel. To Instagram, your scouts look like they are on 3 different iPhones on a cellular network.
                            </p>
                            <p style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                Value: Technical Configuration Included
                            </p>
                        </div>
                    </div>

                    {/* Deliverable 3 */}
                    <div style={{ marginBottom: '48px' }}>
                        <div style={{
                            backgroundColor: '#000',
                            color: '#FFF',
                            padding: '12px 16px',
                            fontWeight: 'bold',
                            fontSize: '18px',
                            marginBottom: '16px'
                        }}>
                            3. The Fuel (The Data)
                        </div>
                        <div style={{ marginLeft: '24px' }}>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '8px' }}>
                                A gun is useless without bullets. We ask for your top 3 competitors. We scrape their active followers, filter for your ICP, and Pre-Inject 1,000 High-Intent Leads into your campaign queue.
                            </p>
                            <p style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                Value: Instant Momentum
                            </p>
                        </div>
                    </div>

                    {/* Deliverable 4 */}
                    <div>
                        <div style={{
                            backgroundColor: '#000',
                            color: '#FFF',
                            padding: '12px 16px',
                            fontWeight: 'bold',
                            fontSize: '18px',
                            marginBottom: '16px'
                        }}>
                            4. The License (The Software)
                        </div>
                        <div style={{ marginLeft: '24px' }}>
                            <p style={{ fontSize: '14px', lineHeight: '1.6', marginBottom: '8px' }}>
                                You get a 12-Month Full Access License to GramFunnels. No monthly fees for a year. You own the machine.
                            </p>
                            <p style={{ fontSize: '14px', fontWeight: 'bold' }}>
                                Value: $588/year
                            </p>
                        </div>
                    </div>
                </section>

                {/* SECTION 6: The Warranty */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        THE WARRANTY (THE NO-BRAINER)
                    </h2>
                    <div style={{
                        border: '3px solid #000',
                        padding: '32px',
                        backgroundColor: '#F5F5F5'
                    }}>
                        <div style={{
                            fontSize: '20px',
                            fontWeight: 'bold',
                            marginBottom: '16px'
                        }}>
                            The "Burner" Guarantee
                        </div>
                        <p style={{ fontSize: '16px', lineHeight: '1.6' }}>
                            Cold outreach has risks. We absorb them. If any of the Scout Accounts we provide get restricted, blocked, or banned within the first 30 Days, we will replace them instantly. Free of charge. We don't just sell you the car; we insure it.
                        </p>
                    </div>
                </section>

                {/* SECTION 7: Pricing */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        PRICING SECTION
                    </h2>

                    <div style={{
                        border: '3px solid #000',
                        padding: '32px',
                        marginBottom: '32px',
                        backgroundColor: '#F5F5F5'
                    }}>
                        <div style={{
                            fontSize: '22px',
                            fontWeight: 'bold',
                            marginBottom: '12px'
                        }}>
                            The Founder Package
                        </div>
                        <div style={{ fontSize: '16px', lineHeight: '1.6', marginBottom: '24px' }}>
                            Designed for founders who value their time at &gt;$100/hour.
                        </div>
                        <div style={{
                            fontSize: '20px',
                            fontWeight: 'bold',
                            marginBottom: '8px'
                        }}>
                            Total Value: ~$1,200+
                        </div>
                        <div style={{
                            fontSize: '28px',
                            fontWeight: 'bold',
                            color: '#000',
                            marginBottom: '8px'
                        }}>
                            Launchpad Price: $497 (One-Time)
                        </div>
                        <ul style={{
                            fontSize: '14px',
                            lineHeight: '1.8',
                            paddingLeft: '24px',
                            marginTop: '24px'
                        }}>
                            <li>Hardware Included.</li>
                            <li>Software Included.</li>
                            <li>Setup Included.</li>
                            <li>Warranty Included.</li>
                        </ul>
                    </div>

                    <button
                        onClick={() => window.open('https://buy.stripe.com/14A00b0HH7xkh12awdfEk0c', '_blank')}
                        style={{
                            border: '3px solid #000',
                            padding: '16px 32px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            background: '#000',
                            color: '#FFF',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            width: '100%',
                            marginBottom: '16px'
                        }}
                    >
                        GET INSTANT ACCESS
                    </button>

                    <p style={{
                        fontSize: '12px',
                        textAlign: 'center',
                        fontStyle: 'italic'
                    }}>
                        Only 7 Launchpad spots available this week due to setup time.
                    </p>
                </section>

                {/* SECTION 7: Why This Works */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 6.0 — WHY THIS WORKS
                    </h2>

                    <div style={{ marginBottom: '24px' }}>
                        <div style={{
                            fontSize: '16px',
                            fontWeight: 'bold',
                            marginBottom: '12px'
                        }}>
                            You Own It
                        </div>
                        <div style={{
                            fontSize: '14px',
                            lineHeight: '1.6',
                            paddingLeft: '24px',
                            borderLeft: '3px solid #000'
                        }}>
                            No "Agency Retainers." No "SaaS Subscriptions." You pay once, and the machine is yours for the year.
                        </div>
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <div style={{
                            fontSize: '16px',
                            fontWeight: 'bold',
                            marginBottom: '12px'
                        }}>
                            Instant ROI
                        </div>
                        <div style={{
                            fontSize: '14px',
                            lineHeight: '1.6',
                            paddingLeft: '24px',
                            borderLeft: '3px solid #000'
                        }}>
                            One closed deal ($3k+) pays for this system 6x over.
                        </div>
                    </div>

                    <div>
                        <div style={{
                            fontSize: '16px',
                            fontWeight: 'bold',
                            marginBottom: '12px'
                        }}>
                            Zero Tech Headache
                        </div>
                        <div style={{
                            fontSize: '14px',
                            lineHeight: '1.6',
                            paddingLeft: '24px',
                            borderLeft: '3px solid #000'
                        }}>
                            We handle the annoying part (proxies/accounts). You just write the scripts and close the deals.
                        </div>
                    </div>
                </section>

                {/* SECTION 8: Founder Note */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 7.0 — FOUNDER NOTE
                    </h2>
                    <div style={{
                        border: '2px solid #000',
                        padding: '32px',
                        fontStyle: 'italic'
                    }}>
                        <div style={{
                            fontSize: '18px',
                            fontWeight: 'bold',
                            marginBottom: '16px',
                            fontStyle: 'normal'
                        }}>
                            Why no monthly fee?
                        </div>
                        <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
                            I am a developer, not a marketer. I realized the biggest friction for founders wasn't the software—it was the setup.
                            <br /><br />
                            Most people buy a tool and never use it because they don't know how to configure proxies.
                            <br /><br />
                            So, I decided to do the "Heavy Lifting" upfront. I build it, I hand you the keys, and you drive it.
                            <br /><br />
                            <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid #000' }}>
                                <strong>— Fort Michael</strong><br />
                                Founder, GramFunnels
                            </div>
                        </div>
                    </div>
                </section>

                {/* Divider */}
                <div style={{ borderTop: '3px solid #000', margin: '60px 0' }} />

                {/* SECTION 9: CTA */}
                <section style={{ marginBottom: '80px' }}>
                    <h2 style={{
                        fontSize: '24px',
                        fontWeight: 'bold',
                        marginBottom: '24px',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                    }}>
                        § 8.0 — GET STARTED
                    </h2>

                    <p style={{
                        fontSize: '16px',
                        marginBottom: '40px',
                        fontWeight: 'bold'
                    }}>
                        We strictly limit onboarding to 10 partners per week.
                    </p>

                    {/* Option A: Fast Lane */}
                    <div style={{
                        border: '2px solid #000',
                        padding: '32px',
                        marginBottom: '32px'
                    }}>
                        <div style={{
                            fontSize: '18px',
                            fontWeight: 'bold',
                            marginBottom: '16px'
                        }}>
                            OPTION A: THE FAST LANE (Recommended)
                        </div>
                        <p style={{
                            fontSize: '14px',
                            lineHeight: '1.6',
                            marginBottom: '16px'
                        }}>
                            Ready to deploy? secure your spot immediately.
                        </p>
                        <ul style={{
                            fontSize: '14px',
                            lineHeight: '1.8',
                            paddingLeft: '24px',
                            marginBottom: '24px'
                        }}>
                            <li>Click the link below to pay the one-time $497 fee.</li>
                            <li>You will be instantly redirected to the "Onboarding Form" to submit your target competitor and niche.</li>
                            <li>We begin your infrastructure build within 24 hours.</li>
                        </ul>
                        <button
                            onClick={() => window.open('https://buy.stripe.com/14A00b0HH7xkh12awdfEk0c', '_blank')}
                            style={{
                                border: '3px solid #000',
                                padding: '16px 32px',
                                fontSize: '16px',
                                fontWeight: 'bold',
                                background: '#000',
                                color: '#FFF',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                width: '100%'
                            }}
                        >
                            [ SECURE MY LAUNCHPAD ($497) ]
                        </button>
                    </div>

                    {/* Option B: Feasibility Check */}
                    <div style={{
                        border: '2px solid #000',
                        padding: '32px'
                    }}>
                        <div style={{
                            fontSize: '18px',
                            fontWeight: 'bold',
                            marginBottom: '16px'
                        }}>
                            OPTION B: THE FEASIBILITY CHECK
                        </div>
                        <p style={{
                            fontSize: '14px',
                            lineHeight: '1.6',
                            marginBottom: '24px'
                        }}>
                            Unsure if your niche works for this?<br /><br />
                            If you have a specific question about your offer's compatibility, book a 15-minute audit with me directly.
                        </p>
                        <button
                            onClick={handleBookCall}
                            style={{
                                border: '2px solid #000',
                                padding: '16px 32px',
                                fontSize: '16px',
                                fontWeight: 'bold',
                                background: '#FFF',
                                color: '#000',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                width: '100%'
                            }}
                        >
                            [ BOOK 15-MIN AUDIT ]
                        </button>
                    </div>
                </section>

                {/* Footer */}
                <footer style={{
                    borderTop: '2px solid #000',
                    paddingTop: '32px',
                    fontSize: '12px',
                    textAlign: 'center'
                }}>
                    <div style={{ marginBottom: '8px' }}>
                        GRAMFUNNELS © {new Date().getFullYear()}
                    </div>
                    <div>
                        Distributed Infrastructure. Transparent Constraints. Performance-Aligned Pricing.
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default DFY;
