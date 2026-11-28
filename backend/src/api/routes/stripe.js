import express from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import * as creditsService from '../../services/creditsService.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const router = express.Router();

// Initialize Supabase client
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Stripe price IDs mapping for new pricing structure
const PRICE_IDS = {
    monthly: process.env.STRIPE_PRICE_MONTHLY, // $39/month for 1 account
    yearly: process.env.STRIPE_PRICE_YEARLY, // $197/year for 5 accounts
    lifetime: process.env.STRIPE_PRICE_LIFETIME // $349 one-time for 5 accounts
};

// Create checkout session
router.post('/create-checkout-session', async (req, res) => {
    try {
        const { billingCycle, accounts, customerEmail, customerName } = req.body;

        // Validate required fields
        if (!billingCycle || !customerEmail || !customerName) {
            return res.status(400).json({
                error: 'Missing required fields: billingCycle, customerEmail, customerName'
            });
        }

        // Validate billing cycle
        if (!PRICE_IDS[billingCycle]) {
            return res.status(400).json({
                error: 'Invalid billing cycle. Must be one of: monthly, yearly, lifetime'
            });
        }

        // Create or retrieve customer
        let customer;
        const existingCustomers = await stripe.customers.list({
            email: customerEmail,
            limit: 1
        });

        if (existingCustomers.data.length > 0) {
            customer = existingCustomers.data[0];
        } else {
            customer = await stripe.customers.create({
                email: customerEmail,
                name: customerName,
                metadata: {
                    source: 'gramfunnels_landing',
                    signup_date: new Date().toISOString()
                }
            });
        }

        // Determine mode based on billing cycle
        const mode = billingCycle === 'lifetime' ? 'payment' : 'subscription';

        // Create line items based on billing cycle
        const lineItems = [{
            price: PRICE_IDS[billingCycle],
            quantity: 1, // Price already includes account quantity
        }];

        // Create checkout session configuration
        const sessionConfig = {
            customer: customer.id,
            payment_method_types: ['card'],
            line_items: lineItems,
            mode: mode,
            success_url: `${process.env.FRONTEND_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/cancel`,
            metadata: {
                billing_cycle: billingCycle,
                accounts: accounts.toString(),
                customer_name: customerName,
                customer_email: customerEmail,
                plan_type: billingCycle
            },
            allow_promotion_codes: true,
            billing_address_collection: 'required'
        };

        // Add subscription data for recurring plans
        if (mode === 'subscription') {
            sessionConfig.subscription_data = {
                metadata: {
                    billing_cycle: billingCycle,
                    accounts: accounts.toString(),
                    customer_name: customerName,
                    plan_type: billingCycle
                }
            };
        }

        // Add invoice creation for lifetime plan
        if (billingCycle === 'lifetime') {
            sessionConfig.invoice_creation = {
                enabled: true
            };
        }

        // Create the session
        const session = await stripe.checkout.sessions.create(sessionConfig);

        res.json({
            sessionId: session.id,
            url: session.url
        });

    } catch (error) {
        console.error('Error creating checkout session:', error);
        res.status(500).json({
            error: 'Failed to create checkout session',
            details: error.message
        });
    }
});

// Get checkout session details
router.get('/checkout-session/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;

        const session = await stripe.checkout.sessions.retrieve(sessionId, {
            expand: ['subscription', 'customer', 'payment_intent']
        });

        res.json(session);
    } catch (error) {
        console.error('Error retrieving checkout session:', error);
        res.status(500).json({
            error: 'Failed to retrieve checkout session',
            details: error.message
        });
    }
});

// Webhook to handle Stripe events
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } catch (err) {
        console.error('Webhook signature verification failed:', err.message);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    switch (event.type) {
        case 'checkout.session.completed':
            const session = event.data.object;
            console.log('Payment successful:', session);

            const offerType = session.metadata.offer_type;
            const customerEmail = session.customer_details?.email || session.metadata.customer_email;
            const customerName = session.customer_details?.name || session.metadata.customer_name;

            // Check if this is a Money Offer purchase
            if (offerType === 'money_offer_us') {
                console.log('New Money Offer US purchase:', {
                    email: customerEmail,
                    name: customerName,
                    metadata: session.metadata
                });

                // TODO: Create Supabase user account
                // TODO: Grant access to automation software
                // TODO: Grant access to course content
                // TODO: Send welcome email with credentials
                console.log('Sending Money Offer welcome email with course access...');

            } else {
                // Regular subscription or lifetime payment
                const billingCycle = session.metadata.billing_cycle;
                const accounts = session.metadata.accounts;

                console.log(`New ${billingCycle} customer:`, {
                    email: customerEmail,
                    name: customerName,
                    accounts: accounts,
                    plan: billingCycle
                });

                // Send different welcome emails based on plan
                if (billingCycle === 'lifetime') {
                    // Send lifetime access welcome email
                    console.log('Sending lifetime access welcome email...');
                } else if (billingCycle === 'yearly') {
                    // Send yearly plan welcome email
                    console.log('Sending yearly plan welcome email...');
                } else {
                    // Send monthly plan welcome email
                    console.log('Sending monthly plan welcome email...');
                }
            }

            break;

        case 'invoice.payment_succeeded':
            const invoice = event.data.object;
            console.log('Subscription payment succeeded:', invoice);

            // Renewal successful - renew credits
            if (invoice.subscription) {
                try {
                    const subscriptionId = invoice.subscription;
                    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
                    const planType = subscription.metadata?.plan_type || 'monthly';

                    await creditsService.renewSubscriptionCredits(subscriptionId, planType);
                    console.log(`Credits renewed for subscription ${subscriptionId}, plan: ${planType}`);
                } catch (error) {
                    console.error('Error renewing credits:', error);
                }
            }
            break;

        case 'invoice.payment_failed':
            const failedInvoice = event.data.object;
            console.log('Subscription payment failed:', failedInvoice);

            // Handle failed payment
            // 1. Send payment failure email
            // 2. Give 3-day grace period
            // 3. Pause service after grace period

            break;

        case 'customer.subscription.deleted':
            const deletedSubscription = event.data.object;
            console.log('Subscription cancelled:', deletedSubscription);

            // Handle subscription cancellation
            // 1. Revoke access
            // 2. Send cancellation confirmation
            // 3. Send win-back email sequence

            break;

        case 'customer.subscription.created':
            const newSubscription = event.data.object;
            console.log('New subscription created:', newSubscription);

            // Allocate initial credits for new subscription
            try {
                const { data: subscription } = await supabase
                    .from('subscriptions')
                    .select('id, plan_type')
                    .eq('stripe_subscription_id', newSubscription.id)
                    .single();

                if (subscription) {
                    // Extract plan type from Stripe metadata first, fallback to database value
                    const planType = newSubscription.metadata?.plan_type || subscription.plan_type || 'growth_1_account';

                    await creditsService.allocateInitialCredits(subscription.id, planType);
                    console.log(`Initial credits allocated for subscription ${subscription.id}, plan: ${planType}`);
                }
            } catch (error) {
                console.error('Error allocating initial credits:', error);
            }

            break;

        case 'customer.subscription.updated':
            const updatedSubscription = event.data.object;
            console.log('Subscription updated:', updatedSubscription);

            // Handle plan changes (upgrades/downgrades) - reallocate credits
            try {
                const { data: subscription } = await supabase
                    .from('subscriptions')
                    .select('id, plan_type')
                    .eq('stripe_subscription_id', updatedSubscription.id)
                    .single();

                if (subscription) {
                    // Get updated plan type from Stripe metadata
                    const newPlanType = updatedSubscription.metadata?.plan_type || subscription.plan_type;

                    // Renew credits with new plan allocation
                    await creditsService.renewSubscriptionCredits(updatedSubscription.id, newPlanType);
                    console.log(`Credits updated for subscription ${subscription.id}, new plan: ${newPlanType}`);
                }
            } catch (error) {
                console.error('Error updating subscription credits:', error);
            }

            break;


        case 'invoice.upcoming':
            const upcomingInvoice = event.data.object;
            console.log('Upcoming invoice:', upcomingInvoice);

            // Send reminder about upcoming payment

            break;

        default:
            console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
});

// Cancel subscription endpoint
router.post('/cancel-subscription', async (req, res) => {
    try {
        const { subscriptionId } = req.body;

        if (!subscriptionId) {
            return res.status(400).json({
                error: 'Missing subscriptionId'
            });
        }

        const deletedSubscription = await stripe.subscriptions.cancel(subscriptionId);

        res.json({
            success: true,
            subscription: deletedSubscription
        });

    } catch (error) {
        console.error('Error cancelling subscription:', error);
        res.status(500).json({
            error: 'Failed to cancel subscription',
            details: error.message
        });
    }
});

// Update subscription (upgrade/downgrade)
router.post('/update-subscription', async (req, res) => {
    try {
        const { subscriptionId, newPriceId } = req.body;

        if (!subscriptionId || !newPriceId) {
            return res.status(400).json({
                error: 'Missing required fields: subscriptionId, newPriceId'
            });
        }

        const subscription = await stripe.subscriptions.retrieve(subscriptionId);

        const updatedSubscription = await stripe.subscriptions.update(subscriptionId, {
            items: [{
                id: subscription.items.data[0].id,
                price: newPriceId,
            }],
            proration_behavior: 'create_prorations'
        });

        res.json({
            success: true,
            subscription: updatedSubscription
        });

    } catch (error) {
        console.error('Error updating subscription:', error);
        res.status(500).json({
            error: 'Failed to update subscription',
            details: error.message
        });
    }
});

// Create trial subscription (Facebook landing page flow)
router.post('/create-trial-subscription', async (req, res) => {
    try {
        const { firstName, email, paymentMethodId } = req.body;

        // Validate required fields
        if (!firstName || !email || !paymentMethodId) {
            return res.status(400).json({
                error: 'Missing required fields: firstName, email, paymentMethodId'
            });
        }

        // Trial price ID for $1 for 3 days, then $49/month
        const TRIAL_PRICE_ID = process.env.STRIPE_TRIAL_PRICE_ID;

        // Create or retrieve Stripe customer
        let customer;
        const existingCustomers = await stripe.customers.list({
            email: email,
            limit: 1
        });

        if (existingCustomers.data.length > 0) {
            customer = existingCustomers.data[0];
        } else {
            customer = await stripe.customers.create({
                email: email,
                name: firstName,
                metadata: {
                    source: 'fb_trial_landing',
                    signup_date: new Date().toISOString()
                }
            });
        }

        // Attach payment method to customer
        await stripe.paymentMethods.attach(paymentMethodId, {
            customer: customer.id,
        });

        // Set as default payment method
        await stripe.customers.update(customer.id, {
            invoice_settings: {
                default_payment_method: paymentMethodId,
            },
        });

        // Create subscription with trial
        const subscription = await stripe.subscriptions.create({
            customer: customer.id,
            items: [{ price: TRIAL_PRICE_ID }],
            trial_period_days: 3,
            metadata: {
                source: 'fb_trial_landing',
                customer_name: firstName,
                plan_type: 'growth_1_account'
            },
            expand: ['latest_invoice.payment_intent'],
        });

        // Create Supabase user account
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: email,
            email_confirm: true,
            user_metadata: {
                full_name: firstName,
                stripe_customer_id: customer.id,
                stripe_subscription_id: subscription.id,
                subscription_status: subscription.status,
                trial_end: new Date(subscription.trial_end * 1000).toISOString(),
                plan_type: 'growth_1_account',
                source: 'fb_trial_landing'
            }
        });

        if (authError) {
            console.error('Error creating Supabase user:', authError);
            // Don't fail the request if user already exists
            if (authError.message && !authError.message.includes('already registered')) {
                throw authError;
            }
        }

        // Return success with session token
        res.json({
            success: true,
            customerId: customer.id,
            subscriptionId: subscription.id,
            userId: authData?.user?.id,
            message: 'Trial subscription created successfully'
        });

    } catch (error) {
        console.error('Error creating trial subscription:', error);
        res.status(500).json({
            error: 'Failed to create trial subscription',
            details: error.message
        });
    }
});

// Create checkout session for Money Offer package ($29 one-time payment)
router.post('/create-money-offer-checkout', async (req, res) => {
    try {
        const { email, name, metadata } = req.body;

        // Validate required fields
        if (!email || !name) {
            return res.status(400).json({
                error: 'Missing required fields: email, name'
            });
        }

        // Price for Money Offer: $29 one-time payment
        const MONEY_OFFER_AMOUNT = 2900; // $29 in cents

        // Create or retrieve customer
        let customer;
        const existingCustomers = await stripe.customers.list({
            email: email,
            limit: 1
        });

        if (existingCustomers.data.length > 0) {
            customer = existingCustomers.data[0];
        } else {
            customer = await stripe.customers.create({
                email: email,
                name: name,
                metadata: {
                    source: 'money_offer_us_landing',
                    signup_date: new Date().toISOString()
                }
            });
        }

        // Create checkout session configuration
        const sessionConfig = {
            customer: customer.id,
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'usd',
                    product_data: {
                        name: 'Twitter DM Automation - Complete Package',
                        description: 'Automation Software + $1,350 Strategy Training + Unlimited 1-on-1 Mentorship + All Bonuses',
                    },
                    unit_amount: MONEY_OFFER_AMOUNT,
                },
                quantity: 1,
            }],
            mode: 'payment',
            success_url: `${process.env.FRONTEND_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/money-offer-us`,
            metadata: {
                offer_type: 'money_offer_us',
                customer_name: name,
                customer_email: email,
                plan_type: 'money_offer_package',
                ...metadata
            },
            allow_promotion_codes: true,
            billing_address_collection: 'auto'
        };

        // Create the session
        const session = await stripe.checkout.sessions.create(sessionConfig);

        res.json({
            success: true,
            sessionId: session.id,
            url: session.url
        });

    } catch (error) {
        console.error('Error creating money offer checkout session:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to create checkout session',
            details: error.message
        });
    }
});

// Health check endpoint
router.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        pricing: {
            monthly: '$39 (1 account)',
            yearly: '$197 (5 accounts)',
            lifetime: '$349 (5 accounts, one-time)',
            money_offer: '$29 (complete package, one-time)'
        }
    });
});

export default router;