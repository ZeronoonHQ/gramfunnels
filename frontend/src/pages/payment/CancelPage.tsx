import React from 'react';
import { ArrowLeft, RefreshCw, MessageCircle, ArrowRight } from 'lucide-react';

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

const CancelPage = () => {
    const handleRetryPayment = () => {
        // Redirect back to the main page with the pricing section in focus
        window.location.href = '/#pricing';
    };

    const handleContactSupport = () => {
        window.open('mailto:team@gramfunnels.com?subject=Payment%20Issue%20-%20Need%20Help', '_blank');
    };

    return (
        <div className="min-h-screen" style={{ backgroundColor: colors.background }}>
            {/* Header */}
            <div className="px-6 py-16">
                <div className="max-w-4xl mx-auto text-center">
                    <div className="w-20 h-20 mx-auto mb-6 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.warning + '30' }}>
                        <span className="text-4xl">💳</span>
                    </div>

                    <h1 className="text-4xl font-bold mb-6" style={{ color: colors.primaryText }}>
                        Payment Cancelled
                    </h1>

                    <p className="text-xl mb-8 max-w-2xl mx-auto" style={{ color: colors.secondaryText }}>
                        No worries! Your payment was cancelled and no charges were made.
                        You can try again whenever you're ready.
                    </p>
                </div>
            </div>

            {/* Main Content */}
            <div className="px-6 py-8">
                <div className="max-w-4xl mx-auto">
                    <div className="rounded-2xl shadow-xl p-8 border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>
                        <h2 className="text-2xl font-bold mb-6 text-center" style={{ color: colors.primaryText }}>
                            What would you like to do?
                        </h2>

                        <div className="grid md:grid-cols-2 gap-6">
                            {/* Retry Payment */}
                            <div className="p-6 rounded-xl border-2 hover:shadow-lg transition-shadow cursor-pointer"
                                 style={{ borderColor: colors.brightBlue }}
                                 onClick={handleRetryPayment}>
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>
                                    <RefreshCw size={24} style={{ color: colors.brightBlue }} />
                                </div>
                                <h3 className="text-lg font-semibold mb-3 text-center" style={{ color: colors.primaryText }}>
                                    Try Payment Again
                                </h3>
                                <p className="text-sm text-center mb-4" style={{ color: colors.secondaryText }}>
                                    Ready to get started with GramFunnels? Click here to return to our pricing page.
                                </p>
                                <div className="text-center">
                                    <span className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: colors.brightBlue }}>
                                        Return to Pricing <ArrowRight size={16} />
                                    </span>
                                </div>
                            </div>

                            {/* Contact Support */}
                            <div className="p-6 rounded-xl border-2 hover:shadow-lg transition-shadow cursor-pointer"
                                 style={{ borderColor: colors.gray }}
                                 onClick={handleContactSupport}>
                                <div className="w-12 h-12 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.mutedText + '30' }}>
                                    <MessageCircle size={24} style={{ color: colors.mutedText }} />
                                </div>
                                <h3 className="text-lg font-semibold mb-3 text-center" style={{ color: colors.primaryText }}>
                                    Contact Support
                                </h3>
                                <p className="text-sm text-center mb-4" style={{ color: colors.secondaryText }}>
                                    Had issues with the payment process? Our team is here to help you get started.
                                </p>
                                <div className="text-center">
                                    <span className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: colors.mutedText }}>
                                        Get Help <ArrowRight size={16} />
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Why Choose GramFunnels Reminder */}
            <div className="px-6 py-16" style={{ backgroundColor: colors.cardBackground }}>
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-2xl font-bold text-center mb-8" style={{ color: colors.primaryText }}>
                        Why thousands choose <span style={{ color: colors.brightBlue }}>GramFunnels</span>
                    </h2>

                    <div className="grid md:grid-cols-3 gap-6">
                        <div className="text-center p-4">
                            <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>
                                <span className="text-xl">🎯</span>
                            </div>
                            <h3 className="font-semibold mb-2" style={{ color: colors.primaryText }}>Smart AI Targeting</h3>
                            <p className="text-sm" style={{ color: colors.secondaryText }}>
                                Find your perfect customers with intelligent filtering and analysis
                            </p>
                        </div>

                        <div className="text-center p-4">
                            <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>
                                <span className="text-xl">⚡</span>
                            </div>
                            <h3 className="font-semibold mb-2" style={{ color: colors.primaryText }}>24/7 Automation</h3>
                            <p className="text-sm" style={{ color: colors.secondaryText }}>
                                Works around the clock to generate leads while you focus on closing deals
                            </p>
                        </div>

                        <div className="text-center p-4">
                            <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center" style={{ backgroundColor: colors.brightBlue + '30' }}>
                                <span className="text-xl">🔒</span>
                            </div>
                            <h3 className="font-semibold mb-2" style={{ color: colors.primaryText }}>100% Safe & Secure</h3>
                            <p className="text-sm" style={{ color: colors.secondaryText }}>
                                Premium proxies and compliance ensure your accounts stay protected
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* CTA Section */}
            <div className="px-6 py-12" style={{ backgroundColor: colors.background }}>
                <div className="max-w-4xl mx-auto text-center">
                    <div className="rounded-2xl p-8 shadow-lg border" style={{ backgroundColor: colors.cardBackground, borderColor: colors.border }}>
                        <h3 className="text-xl font-bold mb-4" style={{ color: colors.primaryText }}>
                            Ready to scale your outreach?
                        </h3>
                        <p className="mb-6" style={{ color: colors.secondaryText }}>
                            Join hundreds of businesses already generating qualified leads with GramFunnels
                        </p>

                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <button
                                onClick={handleRetryPayment}
                                className="px-6 py-3 rounded-lg font-semibold flex items-center justify-center gap-2"
                                style={{ backgroundColor: colors.brightBlue, color: colors.white }}
                            >
                                Get Started Now <ArrowRight size={20} />
                            </button>
                            <button
                                onClick={() => window.location.href = '/'}
                                className="px-6 py-3 rounded-lg font-semibold border-2 flex items-center justify-center gap-2"
                                style={{ borderColor: colors.brightBlue, color: colors.brightBlue }}
                            >
                                <ArrowLeft size={20} /> Back to Home
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <footer className="px-6 py-8 text-center" style={{ backgroundColor: colors.background, color: colors.secondaryText }}>
                <div className="max-w-4xl mx-auto">
                    <p className="mb-4">
                        Questions? <a href="mailto:team@gramfunnels.com" className="underline" style={{ color: colors.brightBlue }}>Contact our support team</a> or
                        <a href="https://cal.com/gramfunnels/15min" target="_blank" rel="noopener noreferrer" className="underline ml-1" style={{ color: colors.brightBlue }}>book a call</a>
                    </p>
                    <p className="text-sm">
                        &copy; 2025 GramFunnels. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
};

export default CancelPage;