import React, { useState, useEffect } from 'react';
import {
    DollarSign,
    Download,
    FileText,
    Calendar,
    ArrowLeft,
    ArrowRight,
    Check,
    X,
    Crown,
    Zap,
    Users,
    MessageSquare,
    Star,
    CheckCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { getTrialDMStatus, type TrialDMStatus } from '../utils/accountLimits';

const BillingPage = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('subscription');
    const [loading, setLoading] = useState(false);
    const [subscription, setSubscription] = useState(null);
    const [payments, setPayments] = useState([]);
    const [trialStatus, setTrialStatus] = useState<TrialDMStatus | null>(null);
    const [expandedPlanFeatures, setExpandedPlanFeatures] = useState<Record<string, boolean>>({});
    const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

    // AI SDR Starter features ($99/mo)
    const starterFeatures = [
        '2 LinkedIn accounts included',
        '1 AI SDR account - fully automated prospecting',
        'AI-personalized outreach messaging',
        '100% brand safety - external infrastructure'
    ];

    // Done-For-You Full Intent Engine features ($500/mo)
    const doneForYouFeatures = [
        'Demand Surface mapping (300+ live intent signals)',
        'Full-scale automated intent interception',
        'Inbox management & warm handoffs',
        'Calls booked directly to your calendar',
        'Weekly intelligence reports & optimization',
        'Full setup refund if we don\'t deliver 20 calls'
    ];

    // Pricing for the 2 tiers
    const starterPrice = 99;
    const doneForYouPrice = 500;

    useEffect(() => {
        loadBillingData();
    }, []);

    const loadBillingData = async () => {
        try {
            setLoading(true);

            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                // Load subscription data
                const { data: subscriptionData } = await supabase
                    .from('subscriptions')
                    .select('*')
                    .eq('user_id', user.id)
                    .single();

                if (subscriptionData) {
                    setSubscription(subscriptionData);
                }

                // Load payment history
                const { data: paymentsData } = await supabase
                    .from('payments')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false });

                if (paymentsData) {
                    setPayments(paymentsData);
                }

                // Load trial DM status
                const trialData = await getTrialDMStatus();
                if (trialData) {
                    setTrialStatus(trialData);
                }
            }
        } catch (error) {
            console.error('Error loading billing data:', error);
        } finally {
            setLoading(false);
        }
    };

    const tabs = [
        { id: 'subscription', name: 'Subscription', icon: Crown },
        { id: 'overview', name: 'Overview', icon: DollarSign },
        { id: 'payments', name: 'Payment History', icon: FileText }
    ];

    const StatusBadge = ({ status }) => {
        const styles = {
            'active': 'bg-[#00C853] text-white',
            'past_due': 'bg-[#FF9800] text-white',
            'canceled': 'bg-[#808080] text-white',
            'trialing': 'bg-[#0D47A1] text-white',
            'succeeded': 'bg-[#00C853] text-white',
            'failed': 'bg-[#D32F2F] text-white',
            'pending': 'bg-[#FF9800] text-white'
        };

        return (
            <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${styles[status] || 'bg-[#2A2A2A] text-[#B0B0B0]'}`}>
                {status?.charAt(0).toUpperCase() + status?.slice(1).replace('_', ' ') || 'Unknown'}
            </span>
        );
    };

    const handlePlanUpgrade = async (planId: string, planName: string, price: number, accountCount: number, platform: string) => {
        if (!planId) return;

        // Check if this is the current plan configuration
        const isCurrentPlan = subscription?.plan_type === planId &&
                             subscription?.accounts_purchased === accountCount &&
                             subscription?.platform === platform;

        if (isCurrentPlan) return;

        setCheckoutLoading(planId);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                throw new Error('Not authenticated');
            }

            // Get traffic source
            const trafficSource = sessionStorage.getItem('traffic_source') ||
                                 localStorage.getItem('conversion_source') ||
                                 new URLSearchParams(window.location.search).get('source') ||
                                 'billing_page';

            const response = await fetch('/api/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    userId: user.id,
                    planType: planId,
                    planName,
                    billingPeriod: 'one-time',
                    price,
                    accountCount,
                    platform,
                    source: trafficSource,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create checkout session');
            }

            // Redirect to Stripe Checkout
            if (data.url) {
                window.location.href = data.url;
            } else {
                throw new Error('No checkout URL received');
            }
        } catch (error) {
            console.error('Checkout error:', error);
            alert('Failed to start checkout. Please try again.');
            setCheckoutLoading(null);
        }
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'overview':
                return (
                    <div className="space-y-6">
                        {/* Trial DM Status Card - Show for trial users */}
                        {trialStatus && trialStatus.isTrialUser && (
                            <div className={`rounded-xl p-6 border-2 ${
                                trialStatus.trialDmsRemaining > 20
                                    ? 'bg-[#0D47A1]/10 border-[#0D47A1]'
                                    : trialStatus.trialDmsRemaining > 0
                                        ? 'bg-[#FF9800]/10 border-[#FF9800]'
                                        : 'bg-[#D32F2F]/10 border-[#D32F2F]'
                            }`}>
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center space-x-3">
                                        <MessageSquare className={`w-6 h-6 ${
                                            trialStatus.trialDmsRemaining > 20
                                                ? 'text-[#0D47A1]'
                                                : trialStatus.trialDmsRemaining > 0
                                                    ? 'text-[#FF9800]'
                                                    : 'text-[#D32F2F]'
                                        }`} />
                                        <div>
                                            <h3 className="text-lg font-semibold text-[#F5F5F5]">Free Trial DMs</h3>
                                            <p className="text-sm text-[#B0B0B0]">No credit card required</p>
                                        </div>
                                    </div>
                                    {trialStatus.trialDmsRemaining === 0 && (
                                        <button
                                            onClick={() => setActiveTab('subscription')}
                                            className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                                        >
                                            Upgrade Now
                                        </button>
                                    )}
                                </div>

                                {/* Progress Bar */}
                                <div className="mb-3">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-2xl font-bold text-[#F5F5F5]">
                                            {trialStatus.trialDmsRemaining} / 100
                                        </span>
                                        <span className="text-sm text-[#808080]">
                                            {trialStatus.trialDmsUsed} used
                                        </span>
                                    </div>
                                    <div className="w-full bg-[#2A2A2A] rounded-full h-3 overflow-hidden">
                                        <div
                                            className={`h-full transition-all duration-500 ${
                                                trialStatus.trialDmsRemaining > 20
                                                    ? 'bg-[#0D47A1]'
                                                    : trialStatus.trialDmsRemaining > 0
                                                        ? 'bg-[#FF9800]'
                                                        : 'bg-[#D32F2F]'
                                            }`}
                                            style={{ width: `${(trialStatus.trialDmsRemaining / 100) * 100}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="text-sm text-[#B0B0B0]">
                                    {trialStatus.trialDmsRemaining > 0
                                        ? `Send ${trialStatus.trialDmsRemaining} more DMs to test our platform for free!`
                                        : 'Your free trial has ended. Upgrade to continue sending messages.'
                                    }
                                </div>
                            </div>
                        )}

                        {/* Upgrade CTA - Show if no active subscription */}
                        {(!subscription || subscription?.status !== 'active') && (
                            <div className="bg-gradient-to-r from-[#0D47A1]/20 to-[#1976D2]/10 rounded-xl p-6 border-2 border-[#0D47A1]">
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <div className="flex items-center space-x-2 mb-2">
                                            <Zap className="w-5 h-5 text-[#0D47A1]" />
                                            <h3 className="text-lg font-semibold text-[#F5F5F5]">Unlock Full Access</h3>
                                        </div>
                                        <p className="text-[#B0B0B0] mb-4">
                                            {trialStatus?.isTrialUser
                                                ? `You have ${trialStatus.trialDmsRemaining} trial DMs remaining. Upgrade now to unlock unlimited messaging, advanced features, and priority support.`
                                                : 'Upgrade to a paid plan to unlock unlimited messaging, advanced features, and priority support.'
                                            }
                                        </p>
                                        <button
                                            onClick={() => setActiveTab('subscription')}
                                            className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center space-x-2"
                                        >
                                            <span>View Plans & Upgrade</span>
                                            <ArrowRight size={18} />
                                        </button>
                                    </div>
                                    <div className="hidden md:block">
                                        <Crown className="w-16 h-16 text-[#0D47A1] opacity-20" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Billing Overview Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="bg-[#1A1A1A] rounded-xl p-4 border border-[#2A2A2A]">
                                <div className="flex items-center justify-between mb-3">
                                    <Crown className="w-5 h-5 text-[#FFB300]" />
                                    <div className="text-xs text-[#808080]">Current Plan</div>
                                </div>
                                <div className="text-2xl font-semibold text-[#F5F5F5] mb-1">
                                    {subscription ? subscription.plan_type.charAt(0).toUpperCase() + subscription.plan_type.slice(1) : 'Free Trial'}
                                </div>
                                <div className="text-[#B0B0B0] text-sm">
                                    {subscription?.status === 'active' ? 'Active subscription' : trialStatus?.isTrialUser ? `${trialStatus.trialDmsRemaining} DMs remaining` : 'No active subscription'}
                                </div>
                            </div>

                            <div className="bg-[#1A1A1A] rounded-xl p-4 border border-[#2A2A2A]">
                                <div className="flex items-center justify-between mb-3">
                                    <Calendar className="w-5 h-5 text-[#00C853]" />
                                    <div className="text-xs text-[#808080]">Next Billing</div>
                                </div>
                                <div className="text-2xl font-semibold text-[#F5F5F5] mb-1">
                                    {subscription?.current_period_end
                                        ? new Date(subscription.current_period_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                                        : '—'
                                    }
                                </div>
                                <div className="text-[#B0B0B0] text-sm">
                                    {subscription?.current_period_end
                                        ? new Date(subscription.current_period_end).toLocaleDateString()
                                        : 'No billing date'
                                    }
                                </div>
                            </div>
                        </div>

                        {/* Recent Activity */}
                        <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                            <h3 className="text-lg font-medium text-[#F5F5F5] mb-4">Recent Activity</h3>
                            {payments.length > 0 ? (
                                <div className="space-y-3">
                                    {payments.slice(0, 5).map((payment) => (
                                        <div key={payment.id} className="flex items-center justify-between py-2 border-b border-[#2A2A2A] last:border-b-0">
                                            <div className="flex items-center space-x-3">
                                                <div className="p-2 bg-[#2A2A2A] rounded-lg">
                                                    {payment.status === 'succeeded' ? 
                                                        <Check className="w-4 h-4 text-[#00C853]" /> : 
                                                        <X className="w-4 h-4 text-[#D32F2F]" />
                                                    }
                                                </div>
                                                <div>
                                                    <p className="text-[#F5F5F5] text-sm font-medium">
                                                        {payment.description || `${payment.payment_type} payment`}
                                                    </p>
                                                    <p className="text-[#808080] text-xs">
                                                        {new Date(payment.created_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[#F5F5F5] text-sm font-medium">
                                                    ${(payment.amount / 100).toFixed(2)}
                                                </p>
                                                <StatusBadge status={payment.status} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <FileText className="w-12 h-12 text-[#808080] mx-auto mb-3" />
                                    <p className="text-[#808080]">No payment activity yet</p>
                                </div>
                            )}
                        </div>
                    </div>
                );

            case 'subscription':
                return (
                    <div className="space-y-6">
                        {subscription ? (
                            <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <h3 className="text-lg font-medium text-[#F5F5F5] mb-2">Current Subscription</h3>
                                        <p className="text-[#808080] text-sm">Manage your subscription and billing preferences</p>
                                    </div>
                                    <StatusBadge status={subscription.status} />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <h4 className="text-sm font-medium text-[#B0B0B0] mb-2">Plan Details</h4>
                                        <div className="space-y-2">
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Plan Type</span>
                                                <span className="text-[#F5F5F5] capitalize">{subscription.plan_type}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-[#808080]">Status</span>
                                                <StatusBadge status={subscription.status} />
                                            </div>
                                            {subscription.cancel_at_period_end && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Cancels at</span>
                                                    <span className="text-[#F5F5F5]">
                                                        {new Date(subscription.current_period_end).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-medium text-[#B0B0B0] mb-2">Billing Information</h4>
                                        <div className="space-y-2">
                                            {subscription.current_period_start && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Current Period</span>
                                                    <span className="text-[#F5F5F5]">
                                                        {new Date(subscription.current_period_start).toLocaleDateString()} - {new Date(subscription.current_period_end).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            )}
                                            {subscription.current_period_end && (
                                                <div className="flex justify-between">
                                                    <span className="text-[#808080]">Next Billing</span>
                                                    <span className="text-[#F5F5F5]">
                                                        {new Date(subscription.current_period_end).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center space-x-3 mt-6 pt-4 border-t border-[#2A2A2A]">
                                    <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                                        Manage Subscription
                                    </button>
                                    {!subscription.cancel_at_period_end ? (
                                        <button className="bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                                            Cancel Subscription
                                        </button>
                                    ) : (
                                        <button className="bg-[#00C853] hover:bg-[#00B050] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                                            Resume Subscription
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-8 text-center">
                                <Crown className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                                <h3 className="text-xl font-medium text-[#F5F5F5] mb-2">No Active Subscription</h3>
                                <p className="text-[#808080] mb-6">Upgrade to a paid plan to unlock all features and increase your limits.</p>
                                <button className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-6 py-3 rounded-lg font-medium transition-colors">
                                    View Plans
                                </button>
                            </div>
                        )}

                        {/* Available Plans */}
                        <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-8">
                            <h3 className="text-2xl font-semibold text-[#F5F5F5] mb-2 text-center">Validate First. Scale Second.</h3>
                            <p className="text-[#B0B0B0] mb-8 text-center">Know your market wants what you're selling before you invest in infrastructure.</p>

                            <div className="grid gap-6 lg:grid-cols-2 items-stretch">
                                {/* AI SDR Starter */}
                                <article className="relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(25,118,210,0.12) 0%, rgba(25,118,210,0.02) 55%, rgba(18,18,18,0.6) 100%)',
                                        borderColor: 'rgba(25,118,210,0.3)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                                    }}>
                                    <div className="relative flex h-full flex-col p-8">
                                        <span className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{
                                                backgroundColor: 'rgba(25,118,210,0.15)',
                                                color: '#0D47A1',
                                                border: '1px solid #0D47A1'
                                            }}>
                                            Starter
                                        </span>

                                        <h3 className="mt-6 text-2xl font-bold text-[#F5F5F5]">
                                            AI SDR Starter
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed text-[#B0B0B0]">
                                            Automated outreach with AI-powered SDR infrastructure
                                        </p>

                                        {/* Pricing Display */}
                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-5xl font-bold text-[#F5F5F5]">
                                                    $99
                                                </span>
                                                <span className="text-sm text-[#B0B0B0]">
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#0D47A1]">
                                                Always-On Outreach Engine
                                            </p>
                                        </div>

                                        {/* Features */}
                                        <ul className="mt-8 flex-1 space-y-3">
                                            {starterFeatures.map((feature, index) => (
                                                <li key={index} className="flex items-start gap-3">
                                                    <CheckCircle size={18} style={{ color: '#0D47A1', flexShrink: 0, marginTop: 1 }} />
                                                    <span className="text-sm text-[#F5F5F5]">{feature}</span>
                                                </li>
                                            ))}
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={async () => {
                                                    setCheckoutLoading('starter');
                                                    try {
                                                        const response = await fetch('/api/create-starter-checkout', {
                                                            method: 'POST',
                                                            headers: { 'Content-Type': 'application/json' },
                                                        });
                                                        const data = await response.json();
                                                        if (data.url) window.location.href = data.url;
                                                    } catch (error) {
                                                        console.error('Checkout error:', error);
                                                    } finally {
                                                        setCheckoutLoading(null);
                                                    }
                                                }}
                                                disabled={checkoutLoading === 'starter'}
                                                className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed"
                                                style={{
                                                    background: '#0D47A1',
                                                    color: '#F5F5F5',
                                                    boxShadow: '0 18px 45px rgba(13, 71, 161, 0.45)'
                                                }}
                                            >
                                                {checkoutLoading === 'starter' ? 'Loading...' : 'Try GramFunnels for Free'}
                                            </button>
                                        </div>
                                    </div>
                                </article>

                                {/* Done-For-You Full Intent Engine */}
                                <article className="relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1"
                                    style={{
                                        background: 'linear-gradient(150deg, rgba(0,200,83,0.08) 0%, rgba(0,200,83,0.01) 55%, rgba(18,18,18,0.5) 100%)',
                                        borderColor: 'rgba(0,200,83,0.3)',
                                        boxShadow: '0 25px 60px rgba(0,0,0,0.3)'
                                    }}>
                                    <div className="relative flex h-full flex-col p-8">
                                        <span className="self-start rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em]"
                                            style={{
                                                backgroundColor: 'rgba(0,200,83,0.15)',
                                                color: '#00C853',
                                                border: '1px solid #00C853'
                                            }}>
                                            Done-For-You
                                        </span>

                                        <h3 className="mt-6 text-2xl font-bold text-[#F5F5F5]">
                                            Full Intent Engine
                                        </h3>
                                        <p className="mt-2 text-sm leading-relaxed text-[#B0B0B0]">
                                            We handle everything - validation, outreach, and booked calls
                                        </p>

                                        {/* Pricing Display */}
                                        <div className="mt-8">
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-5xl font-bold text-[#F5F5F5]">
                                                    $500
                                                </span>
                                                <span className="text-sm text-[#B0B0B0]">
                                                    /month
                                                </span>
                                            </div>
                                            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#00C853]">
                                                20 Booked Calls in 60 Days Guaranteed
                                            </p>
                                        </div>

                                        {/* Features */}
                                        <ul className="mt-8 flex-1 space-y-3">
                                            {doneForYouFeatures.map((feature, index) => (
                                                <li key={index} className="flex items-start gap-3">
                                                    <CheckCircle size={18} style={{ color: '#00C853', flexShrink: 0, marginTop: 1 }} />
                                                    <span className={`text-sm ${feature.includes('Full setup refund') ? 'font-semibold text-[#00C853]' : 'text-[#F5F5F5]'}`}>{feature}</span>
                                                </li>
                                            ))}
                                        </ul>

                                        <div className="mt-10">
                                            <button
                                                onClick={() => window.location.href = 'https://cal.com/gramfunnels/10-min-signal-calibration'}
                                                className="w-full rounded-xl py-4 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                                style={{
                                                    backgroundColor: '#00C853',
                                                    color: '#121212',
                                                    boxShadow: '0 12px 30px rgba(0,200,83,0.4)'
                                                }}
                                            >
                                                Book a Strategy Session
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            </div>

                            {/* Enterprise / Done For You Plan */}
                            <article className="relative mt-8 overflow-hidden rounded-3xl border p-8 transition-transform duration-300 hover:-translate-y-1"
                                style={{
                                    background: 'linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(18,18,18,0.8) 70%)',
                                    borderColor: '#2A2A2A'
                                }}>
                                <div className="flex flex-col gap-6 text-left md:flex-row md:items-center md:justify-between">
                                    <div className="flex-1">
                                        <h3 className="text-2xl font-semibold text-[#F5F5F5]">
                                            Questions?
                                        </h3>
                                        <p className="mt-3 text-sm leading-relaxed text-[#B0B0B0]">
                                            Book a quick call to learn how we can help you generate qualified sales calls.
                                        </p>
                                    </div>
                                    <div className="shrink-0">
                                        <button
                                            onClick={() => window.location.href = 'https://cal.com/gramfunnels/10-min-signal-calibration'}
                                            className="w-full md:w-auto rounded-full px-8 py-3 text-sm font-semibold uppercase tracking-[0.22em] transition-transform duration-300 hover:-translate-y-0.5"
                                            style={{
                                                backgroundColor: '#F5F5F5',
                                                color: '#121212',
                                                boxShadow: '0 12px 30px rgba(245,245,245,0.25)'
                                            }}
                                        >
                                            Book a Call
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </div>
                );

            case 'payments':
                return (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-medium text-[#F5F5F5]">Payment History</h3>
                            <button className="bg-[#2A2A2A] hover:bg-[#3A3A3A] text-[#F5F5F5] px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center">
                                <Download className="w-4 h-4 mr-2" />
                                Export
                            </button>
                        </div>

                        <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] overflow-hidden">
                            {payments.length > 0 ? (
                                <>
                                    {/* Header */}
                                    <div className="flex items-center py-4 px-6 border-b border-[#2A2A2A] bg-[#2A2A2A]">
                                        <div className="flex-1 text-[#B0B0B0] text-sm font-medium">Date</div>
                                        <div className="w-40 text-[#B0B0B0] text-sm font-medium">Description</div>
                                        <div className="w-24 text-[#B0B0B0] text-sm font-medium">Amount</div>
                                        <div className="w-24 text-[#B0B0B0] text-sm font-medium">Status</div>
                                        <div className="w-20 text-[#B0B0B0] text-sm font-medium">Invoice</div>
                                    </div>

                                    {/* Rows */}
                                    {payments.map((payment) => (
                                        <div key={payment.id} className="flex items-center py-3 px-6 border-b border-[#2A2A2A] hover:bg-[#2A2A2A] transition-colors">
                                            <div className="flex-1 text-[#F5F5F5] text-sm">
                                                {new Date(payment.created_at).toLocaleDateString()}
                                            </div>
                                            <div className="w-40 text-[#F5F5F5] text-sm">
                                                {payment.description || `${payment.payment_type} payment`}
                                            </div>
                                            <div className="w-24 text-[#F5F5F5] text-sm font-medium">
                                                ${(payment.amount / 100).toFixed(2)}
                                            </div>
                                            <div className="w-24">
                                                <StatusBadge status={payment.status} />
                                            </div>
                                            <div className="w-20">
                                                {payment.stripe_invoice_id && (
                                                    <button className="p-1.5 hover:bg-[#3A3A3A] rounded transition-colors">
                                                        <Download className="w-4 h-4 text-[#808080]" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </>
                            ) : (
                                <div className="text-center py-12">
                                    <FileText className="w-16 h-16 text-[#808080] mx-auto mb-4" />
                                    <h3 className="text-lg font-medium text-[#F5F5F5] mb-2">No payment history</h3>
                                    <p className="text-[#808080]">Your payment history will appear here once you make your first payment.</p>
                                </div>
                            )}
                        </div>
                    </div>
                );


            default:
                return null;
        }
    };

    return (
        <>
            <div className="h-screen bg-[#121212] flex fixed inset-0">
                {/* Main Content Container - Floating Panel */}
                <div className="w-full flex flex-col">
                    <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col m-6">
                    {/* Header */}
                    <header className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <button
                                    onClick={() => navigate('/dashboard')}
                                    className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors duration-150"
                                >
                                    <ArrowLeft className="w-5 h-5 text-[#808080]" />
                                </button>
                                <div>
                                    <h1 className="text-xl font-semibold text-[#F5F5F5]">Billing & Subscription</h1>
                                    <p className="text-xs text-[#808080]">Manage your subscription and payment methods</p>
                                </div>
                            </div>
                        </div>
                    </header>

                    {/* Tab Navigation */}
                    <div className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center space-x-6">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex items-center space-x-2 text-sm font-medium pb-2 border-b-2 transition-colors duration-150 ${
                                            activeTab === tab.id
                                                ? 'text-[#F5F5F5] border-[#0D47A1]'
                                                : 'text-[#B0B0B0] border-transparent hover:text-[#F5F5F5]'
                                        }`}
                                    >
                                        <Icon className="w-4 h-4" />
                                        <span>{tab.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="px-6 py-6 flex-1 overflow-auto">
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0D47A1]"></div>
                                <p className="ml-3 text-[#B0B0B0]">Loading billing information...</p>
                            </div>
                        ) : (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                                {renderTabContent()}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            </div>
        </>
    );
};

export default BillingPage;