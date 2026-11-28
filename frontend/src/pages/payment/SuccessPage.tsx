import React, { useState, useEffect } from 'react';
import { CheckCircle, ArrowRight, Mail, Calendar, Users } from 'lucide-react';
import { API_BASE_URL } from '../../config/api';
import { trackPurchase } from '../../utils/googleAdsTracking';

const colors = {
    background: '#121212',
    cardBackground: '#1E1E1E',
    border: '#2A2A2A',
    primaryText: '#F5F5F5',
    secondaryText: '#B0B0B0',
    mutedText: '#808080',
    brightBlue: '#0D47A1',
    brightBlueHover: '#1976D2',
    success: '#00C853',
    warning: '#FF9800',
    error: '#D32F2F',
    white: '#FFFFFF',
};

const SuccessPage = () => {
    const [sessionData, setSessionData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchSessionData = async () => {
            try {
                const urlParams = new URLSearchParams(window.location.search);
                const sessionId = urlParams.get('session_id');

                if (!sessionId) {
                    setError('No session ID found');
                    setLoading(false);
                    return;
                }

                const response = await fetch(`/api/checkout-session/${sessionId}`);

                if (!response.ok) {
                    throw new Error('Failed to fetch session data');
                }

                const data = await response.json();
                setSessionData(data);

                // Track purchase conversion for Google Ads
                if (data && data.amount_total) {
                    // Call existing trackPurchase function
                    trackPurchase({
                        transactionId: sessionId,
                        value: data.amount_total / 100, // Convert from cents to dollars
                        currency: 'USD',
                        planType: data.metadata?.planType || 'unknown',
                        billingPeriod: data.metadata?.billing_cycle || 'monthly',
                        accountCount: parseInt(data.metadata?.accounts || '1'),
                        trafficSource: data.metadata?.traffic_source || 'unknown'
                    });

                    // Add direct pageload conversion as backup
                    if (typeof window !== 'undefined' && window.gtag) {
                        window.gtag('event', 'conversion', {
                            'send_to': import.meta.env.VITE_GOOGLE_ADS_SEND_TO,
                            'value': data.amount_total / 100,
                            'currency': 'USD',
                            'transaction_id': sessionId
                        });
                    }
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchSessionData();
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: colors.background }}>
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-4 mx-auto mb-4" style={{ borderColor: colors.border, borderTopColor: colors.brightBlue }}></div>
                    <p className="text-lg" style={{ color: colors.secondaryText }}>Loading your subscription details...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: colors.background }}>
                <div className="max-w-md mx-auto text-center p-8 rounded-2xl shadow-lg border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.error + '20' }}>
                        <span className="text-2xl">❌</span>
                    </div>
                    <h1 className="text-2xl font-bold mb-4" style={{ color: colors.error }}>
                        Error Loading Payment Details
                    </h1>
                    <p className="mb-6" style={{ color: colors.secondaryText }}>
                        {error}
                    </p>
                    <button
                        onClick={() => window.location.href = '/'}
                        className="px-6 py-3 rounded-lg font-semibold"
                        style={{ backgroundColor: colors.brightBlue, color: colors.white }}
                    >
                        Return to Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen" style={{ backgroundColor: colors.background }}>
            {/* Success Header */}
            <div className="px-6 py-16">
                <div className="max-w-4xl mx-auto text-center">
                    <div className="w-20 h-20 mx-auto mb-6 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.success }}>
                        <CheckCircle size={40} style={{ color: colors.white }} />
                    </div>

                    <h1 className="text-5xl font-bold mb-6" style={{ color: colors.primaryText }}>
                        Welcome to <span style={{ color: colors.brightBlue }}>GramFunnels</span>!
                    </h1>

                    <p className="text-xl mb-8 max-w-2xl mx-auto" style={{ color: colors.secondaryText }}>
                        Your payment was successful! We're excited to help you scale your outreach and generate more qualified leads.
                    </p>

                    {/* Success Animation */}
                    <div className="mb-8">
                        <div className="animate-pulse">
                            <span className="text-6xl">🚀</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Subscription Details */}
            {sessionData && (
                <div className="px-6 py-8">
                    <div className="max-w-4xl mx-auto">
                        <div className="rounded-2xl shadow-xl p-8 border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>
                            <h2 className="text-2xl font-bold mb-6 text-center" style={{ color: colors.primaryText }}>
                                Your Subscription Details
                            </h2>

                            <div className="grid md:grid-cols-2 gap-8">
                                <div>
                                    <h3 className="font-semibold mb-4" style={{ color: colors.brightBlue }}>Account Information</h3>
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3">
                                            <Mail size={20} style={{ color: colors.gray }} />
                                            <div>
                                                <div className="text-sm" style={{ color: colors.mutedText }}>Email</div>
                                                <div className="font-medium" style={{ color: colors.primaryText }}>{sessionData.customer?.email}</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <Users size={20} style={{ color: colors.gray }} />
                                            <div>
                                                <div className="text-sm" style={{ color: colors.mutedText }}>Instagram Accounts</div>
                                                <div className="font-medium" style={{ color: colors.primaryText }}>{sessionData.metadata?.accounts || 1} account(s)</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <Calendar size={20} style={{ color: colors.gray }} />
                                            <div>
                                                <div className="text-sm" style={{ color: colors.mutedText }}>Billing Cycle</div>
                                                <div className="font-medium capitalize" style={{ color: colors.primaryText }}>{sessionData.metadata?.billing_cycle || 'monthly'}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="font-semibold mb-4" style={{ color: colors.brightBlue }}>Payment Summary</h3>
                                    <div className="space-y-3">
                                        <div className="flex justify-between">
                                            <span style={{ color: colors.secondaryText }}>Subscription Status:</span>
                                            <span className="font-medium px-3 py-1 rounded-full text-sm" style={{ backgroundColor: colors.success, color: colors.white }}>
                                                Active
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span style={{ color: colors.secondaryText }}>Amount Paid:</span>
                                            <span className="font-medium" style={{ color: colors.primaryText }}>${(sessionData.amount_total / 100).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span style={{ color: colors.secondaryText }}>Payment Method:</span>
                                            <span className="font-medium" style={{ color: colors.primaryText }}>Card</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Next Steps */}
            {/*<div className="px-6 py-16">*/}
            {/*    <div className="max-w-4xl mx-auto">*/}
            {/*        <h2 className="text-3xl font-bold text-center mb-12" style={{ color: colors.primaryText }}>*/}
            {/*            What happens next?*/}
            {/*        </h2>*/}

            {/*        <div className="grid md:grid-cols-3 gap-8">*/}
            {/*            <div className="text-center p-6 rounded-xl shadow-lg border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>*/}
            {/*                <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>*/}
            {/*                    <span className="text-2xl">📧</span>*/}
            {/*                </div>*/}
            {/*                <h3 className="text-lg font-semibold mb-3" style={{ color: colors.primaryText }}>*/}
            {/*                    Check Your Email*/}
            {/*                </h3>*/}
            {/*                <p className="text-sm" style={{ color: colors.secondaryText }}>*/}
            {/*                    We've sent you a welcome email with login instructions and setup guides.*/}
            {/*                </p>*/}
            {/*            </div>*/}

            {/*            <div className="text-center p-6 rounded-xl shadow-lg border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>*/}
            {/*                <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>*/}
            {/*                    <span className="text-2xl">🔗</span>*/}
            {/*                </div>*/}
            {/*                <h3 className="text-lg font-semibold mb-3" style={{ color: colors.primaryText }}>*/}
            {/*                    Connect Instagram*/}
            {/*                </h3>*/}
            {/*                <p className="text-sm" style={{ color: colors.secondaryText }}>*/}
            {/*                    Follow our simple guide to securely connect your Instagram accounts.*/}
            {/*                </p>*/}
            {/*            </div>*/}

            {/*            <div className="text-center p-6 rounded-xl shadow-lg border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>*/}
            {/*                <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>*/}
            {/*                    <span className="text-2xl">🚀</span>*/}
            {/*                </div>*/}
            {/*                <h3 className="text-lg font-semibold mb-3" style={{ color: colors.primaryText }}>*/}
            {/*                    Start Generating Leads*/}
            {/*                </h3>*/}
            {/*                <p className="text-sm" style={{ color: colors.secondaryText }}>*/}
            {/*                    Set up your first campaign and watch qualified leads start flowing in!*/}
            {/*                </p>*/}
            {/*            </div>*/}
            {/*        </div>*/}
            {/*    </div>*/}
            {/*</div>*/}

            {/* CTA Section */}
            <div className="px-6 py-16" style={{ backgroundColor: colors.cardBackground }}>
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-2xl font-bold mb-6" style={{ color: colors.primaryText }}>
                        Ready to get started?
                    </h2>
                    <p className="text-lg mb-8" style={{ color: colors.secondaryText }}>
                        Access your dashboard and begin setting up your first automated Instagram campaign.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <button
                            onClick={() => window.location.href = '/dashboard'}
                            className="px-8 py-4 rounded-lg font-semibold text-lg flex items-center justify-center gap-2"
                            style={{ backgroundColor: colors.brightBlue, color: colors.white }}
                        >
                            Access Dashboard <ArrowRight size={20} />
                        </button>
                        {/*<button*/}
                        {/*    onClick={() => window.open('https://help.gramfunnels.com', '_blank')}*/}
                        {/*    className="px-8 py-4 rounded-lg font-semibold text-lg border-2"*/}
                        {/*    style={{ borderColor: colors.brightBlue, color: colors.brightBlue }}*/}
                        {/*>*/}
                        {/*    View Setup Guide*/}
                        {/*</button>*/}
                    </div>
                </div>
            </div>

            {/* Footer */}
            <footer className="px-6 py-8 text-center" style={{ backgroundColor: colors.background, color: colors.secondaryText }}>
                <div className="max-w-4xl mx-auto">
                    <p className="mb-4">
                        Need help getting started? <a href="mailto:team@gramfunnels.com" className="underline" style={{ color: colors.brightBlue }}>Contact our support team</a>
                    </p>
                    <p className="text-sm">
                        &copy; 2025 GramFunnels. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
};


export default SuccessPage;