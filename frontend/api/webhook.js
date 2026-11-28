import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import dotenv from "dotenv"

dotenv.config()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sig = req.headers['stripe-signature'];
  let event;

  // Read the raw body
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);

  try {
    event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }

  try {
    // Handle the event
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object;
        await handleCheckoutSuccess(session);
        break;
        
      case 'invoice.payment_succeeded':
        const invoice = event.data.object;
        // Handle successful subscription payments (including trials)
        if (invoice.subscription) {
          await handleSubscriptionPayment(invoice);
        }
        break;

      case 'customer.subscription.created':
        const createdSubscription = event.data.object;
        await handleSubscriptionCreated(createdSubscription);
        break;

      case 'customer.subscription.updated':
        const updatedSubscription = event.data.object;
        await handleSubscriptionUpdated(updatedSubscription);
        break;

      case 'customer.subscription.deleted':
        const deletedSubscription = event.data.object;
        await handleSubscriptionDeleted(deletedSubscription);
        break;
        
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        await handlePaymentSuccess(paymentIntent);
        break;
      
      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        await handlePaymentFailed(failedPayment);
        break;
      
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
}

async function handleCheckoutSuccess(session) {
  const { metadata } = session;
  const offerType = metadata.offer_type;
  const userId = metadata.userId;
  const trafficSource = metadata.traffic_source;
  const planType = metadata.planType;
  const accountCount = parseInt(metadata.accountCount) || 1;

  // Handle Money Offer US purchases
  if (offerType === 'money_offer_us') {
    await handleMoneyOfferPurchase(session);
    return;
  }

  // Update payment status
  const { error: paymentError } = await supabase
    .from('payments')
    .update({
      status: 'succeeded',
      traffic_source: trafficSource || 'unknown'
    })
    .eq('stripe_session_id', session.id);

  if (paymentError) {
    console.error('Failed to update payment status:', paymentError);
    return;
  }

  // Update subscription status (NOT onboarding_completed — user still needs to finish onboarding steps)
  if (userId) {
    const { error: profileError } = await supabase
      .from('user_profiles')
      .update({
        subscription_status: session.subscription ? 'trialing' : 'active',
        subscription_plan: planType || 'growth',
        acquisition_source: trafficSource || 'unknown'
      })
      .eq('id', userId);

    if (profileError) {
      console.error('Failed to update user profile:', profileError);
    }
  }

  // Allocate lead credits based on plan type
  if (planType && userId) {
    await allocateLeadCredits(userId, planType, accountCount);
  }

  // Track Google Ads conversion for purchases from google-ads traffic source
  console.log('Conversion tracking check:', { trafficSource, amount_total: session.amount_total, mode: session.mode });
  if (trafficSource === 'google-ads') {
    console.log('Triggering Google Ads conversion tracking...');
    try {
      await trackGoogleAdsConversion({
        transactionId: session.id,
        value: session.amount_total ? session.amount_total / 100 : 1.0, // Use 1.0 for trials
        currency: 'USD',
        metadata: metadata
      });
    } catch (error) {
      console.error('Failed to track Google Ads conversion:', error);
    }
  } else {
    console.log('Conversion tracking skipped - not from google-ads traffic');
  }

  // If this is a subscription checkout, create the subscription record
  if (session.subscription && session.mode === 'subscription') {
    try {
      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      // Pass checkout metadata which includes billingPeriod
      await upsertSubscription(subscription, {
        userId: metadata.userId,
        planType: metadata.planType,
        accountCount: metadata.accountCount,
        billingPeriod: metadata.billingPeriod
      });
      console.log(`Subscription created from checkout: ${session.subscription}`);
    } catch (error) {
      console.error('Failed to create subscription from checkout:', error);
    }
  }

  console.log(`Checkout completed for user ${userId} from source: ${trafficSource}`);
}

async function handlePaymentSuccess(paymentIntent) {
  const { metadata } = paymentIntent;
  const userId = metadata.userId;
  
  // Update payment status
  const { error: paymentError } = await supabase
    .from('payments')
    .update({ status: 'succeeded' })
    .eq('stripe_payment_intent_id', paymentIntent.id);

  if (paymentError) {
    console.error('Failed to update payment status:', paymentError);
    return;
  }

  // Update subscription status (NOT onboarding_completed — user still needs to finish onboarding steps)
  if (userId) {
    const { error: profileError } = await supabase
      .from('user_profiles')
      .update({ subscription_status: 'active' })
      .eq('id', userId);

    if (profileError) {
      console.error('Failed to update user profile:', profileError);
    }
  }

  console.log(`Payment succeeded for user ${userId}`);
}

async function handleSubscriptionPayment(invoice) {
  // Get the subscription to find the user metadata
  try {
    const subscription = await stripe.subscriptions.retrieve(invoice.subscription);

    // Extract metadata from subscription or invoice line items
    let userId = subscription.metadata.userId;
    let planType = subscription.metadata.planType;
    let accountCount = subscription.metadata.accountCount;

    // If not found in subscription metadata, check invoice line items
    if (!userId && invoice.lines && invoice.lines.data && invoice.lines.data.length > 0) {
      const lineItem = invoice.lines.data[0];
      if (lineItem.metadata) {
        userId = lineItem.metadata.userId;
        planType = lineItem.metadata.planType;
        accountCount = lineItem.metadata.accountCount;
      }
    }

    // Also check subscription_details metadata from invoice
    if (!userId && invoice.subscription_details && invoice.subscription_details.metadata) {
      userId = invoice.subscription_details.metadata.userId;
      planType = invoice.subscription_details.metadata.planType;
      accountCount = invoice.subscription_details.metadata.accountCount;
    }

    if (!userId) {
      console.log('No userId found in subscription or invoice metadata');
      return;
    }

    // Update subscription status (NOT onboarding_completed — user still needs to finish onboarding steps)
    const { error: profileError } = await supabase
      .from('user_profiles')
      .update({ subscription_status: 'active' })
      .eq('id', userId);

    if (profileError) {
      console.error('Failed to update user profile:', profileError);
    }

    // Update or insert subscription record with extracted metadata
    await upsertSubscription(subscription, { userId, planType, accountCount });

    // Allocate lead credits for recurring subscription payments (monthly/yearly renewals)
    if (planType && userId) {
      const parsedAccountCount = parseInt(accountCount) || 1;
      await allocateLeadCredits(userId, planType, parsedAccountCount);
    }

    console.log(`Subscription payment succeeded for user ${userId}`);
  } catch (error) {
    console.error('Error handling subscription payment:', error);
  }
}

async function handlePaymentFailed(paymentIntent) {
  // Update payment status to failed
  const { error } = await supabase
    .from('payments')
    .update({ status: 'failed' })
    .eq('stripe_payment_intent_id', paymentIntent.id);

  if (error) {
    console.error('Failed to update payment status:', error);
  }

  console.log(`Payment failed for payment intent ${paymentIntent.id}`);
}

async function handleSubscriptionCreated(subscription) {
  await upsertSubscription(subscription);
  console.log(`Subscription created: ${subscription.id}`);
}

async function handleSubscriptionUpdated(subscription) {
  await upsertSubscription(subscription);
  console.log(`Subscription updated: ${subscription.id}`);
}

async function handleSubscriptionDeleted(subscription) {
  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'canceled',
      canceled_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('stripe_subscription_id', subscription.id);

  if (error) {
    console.error('Failed to update subscription status:', error);
  }

  console.log(`Subscription deleted: ${subscription.id}`);
}

// Server-side Google Ads conversion tracking
async function trackGoogleAdsConversion(conversionData) {
  const { transactionId, value, currency, metadata } = conversionData;

  try {
    // Using Google Ads API Measurement Protocol for server-side tracking
    // This requires the Enhanced Conversions setup which uses customer emails/data
    const requestBody = {
      measurement_id: process.env.GOOGLE_ADS_ID, // Your Google Ads ID
      client_id: transactionId, // Using transaction ID as client ID
      events: [{
        name: 'conversion',
        params: {
          send_to: process.env.GOOGLE_ADS_SEND_TO,
          value: value,
          currency: currency,
          transaction_id: transactionId
        }
      }]
    };

    // Log the conversion tracking attempt
    console.log('Google Ads server-side conversion tracking:', {
      transactionId,
      value,
      currency,
      planType: metadata?.planType,
      userId: metadata?.userId
    });

    // Note: For full server-side tracking, you would need to implement
    // Google Ads API calls or Measurement Protocol. For now, we're logging
    // the conversion data which can be used for verification.

  } catch (error) {
    console.error('Google Ads conversion tracking failed:', error);
  }
}

async function upsertSubscription(subscription, additionalMetadata = {}) {
  // Use provided metadata or fall back to subscription metadata
  const userId = additionalMetadata.userId || subscription.metadata.userId;
  const planType = additionalMetadata.planType || subscription.metadata.planType;
  const accountCount = additionalMetadata.accountCount || subscription.metadata.accountCount;
  const billingPeriod = additionalMetadata.billingPeriod || subscription.metadata.billingPeriod;

  if (!userId) {
    console.log('No userId found in subscription metadata');
    return;
  }

  const subscriptionData = {
    user_id: userId,
    stripe_subscription_id: subscription.id,
    stripe_customer_id: subscription.customer,
    plan_type: planType || 'starter',
    status: subscription.status,
    trial_start: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
    trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
    current_period_start: subscription.current_period_start ? new Date(subscription.current_period_start * 1000).toISOString() : null,
    current_period_end: subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
    canceled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
    accounts_purchased: accountCount ? parseInt(accountCount) : 1,
    linkedin_intent_campaign_limit: planType === 'ai_sdr_starter' ? 2 : null,
    updated_at: new Date().toISOString()
  };

  if (billingPeriod) {
    subscriptionData.billing_period = billingPeriod;
  }

  // Try to update first, if no rows affected then insert
  const { data: updateData, error: updateError } = await supabase
    .from('subscriptions')
    .update(subscriptionData)
    .eq('stripe_subscription_id', subscription.id)
    .select();

  if (updateError) {
    console.error('Failed to update subscription:', updateError);
    return;
  }

  // If no rows were updated, insert a new record
  if (!updateData || updateData.length === 0) {
    const { error: insertError } = await supabase
      .from('subscriptions')
      .insert({
        ...subscriptionData,
        created_at: new Date().toISOString()
      });

    if (insertError) {
      console.error('Failed to insert subscription:', insertError);
    } else {
      console.log(`Subscription inserted: ${subscription.id}`);
    }
  } else {
    console.log(`Subscription updated: ${subscription.id}`);
  }
}

// Handle Money Offer US purchases - create user account and grant access
async function handleMoneyOfferPurchase(session) {
  const { metadata, customer_details } = session;
  const customerEmail = customer_details?.email || metadata.customer_email;
  const customerName = customer_details?.name || metadata.customer_name;

  console.log('Processing Money Offer US purchase:', {
    email: customerEmail,
    name: customerName,
    sessionId: session.id
  });

  try {
    // Generate a secure temporary password
    const tempPassword = generateSecurePassword();

    // Create Supabase user account
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: customerEmail,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: customerName,
        stripe_customer_id: session.customer,
        stripe_session_id: session.id,
        payment_status: 'paid',
        plan_type: 'growth',
        source: 'money_offer_us_landing',
        purchase_date: new Date().toISOString(),
        // Include form metadata
        needProductCreation: metadata.needProductCreation === 'true',
        wantAffiliateOffers: metadata.wantAffiliateOffers === 'true',
        needHelpChoosing: metadata.needHelpChoosing === 'true',
        targetAudience: metadata.targetAudience,
        hasProductToSell: metadata.hasProductToSell
      }
    });

    if (authError) {
      console.error('Error creating Supabase user:', authError);

      // Check if user already exists
      if (authError.message && authError.message.includes('already registered')) {
        console.log('User already exists, updating profile instead');

        // Get existing user
        const { data: existingUser } = await supabase.auth.admin.listUsers();
        const user = existingUser?.users?.find(u => u.email === customerEmail);

        if (user) {
          // Update user profile
          await supabase
            .from('user_profiles')
            .update({
              subscription_status: 'active',
              subscription_plan: 'growth',
              stripe_customer_id: session.customer
            })
            .eq('id', user.id);

          console.log('Updated existing user profile');
        }
      } else {
        throw authError;
      }
    } else {
      console.log('Created new user:', authData.user.id);

      // Create/update user profile
      const { error: profileError } = await supabase
        .from('user_profiles')
        .upsert({
          id: authData.user.id,
          email: customerEmail,
          full_name: customerName,
          subscription_status: 'active',
          subscription_plan: 'growth',
          stripe_customer_id: session.customer,
          onboarding_completed: false,
          created_at: new Date().toISOString()
        });

      if (profileError) {
        console.error('Error creating user profile:', profileError);
      } else {
        console.log('Created user profile');
      }

      // TODO: Send welcome email with credentials
      console.log('TODO: Send welcome email to:', customerEmail);
      console.log('Temporary password:', tempPassword);

      // TODO: Grant course access
      // TODO: Grant software access
    }

    console.log('Money Offer purchase processed successfully');
  } catch (error) {
    console.error('Failed to process Money Offer purchase:', error);
    // TODO: Send notification to admin about failed user creation
  }
}

// Allocate lead credits based on plan type and account count
async function allocateLeadCredits(userId, planType, accountCount = 1) {
  // Define credits per account for each plan type
  const creditsPerAccount = {
    ai_sdr_starter: 500, // $99 plan: 500 credits per account
    growth: 1000,        // $49 plan: 1000 credits per account
    lifetime: 10000,     // Lifetime plan: 10000 credits per account
    agency: 10000        // Agency plan: 10000 credits per account
  };

  const creditsPerAcct = creditsPerAccount[planType];

  if (!creditsPerAcct) {
    console.log(`Unknown plan type for credits allocation: ${planType}`);
    return;
  }

  const totalCredits = creditsPerAcct * accountCount;

  console.log(`Allocating ${totalCredits} lead credits to user ${userId} (${planType} plan, ${accountCount} account${accountCount > 1 ? 's' : ''})`);

  try {
    // Get the user's subscription
    const { data: subscription, error: fetchError } = await supabase
      .from('subscriptions')
      .select('lead_credits, credits_used')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      // PGRST116 = no rows returned, which is fine for new subscriptions
      console.error('Failed to fetch subscription for credits:', fetchError);
      return;
    }

    const currentCredits = subscription?.lead_credits || 0;
    const newCredits = currentCredits + totalCredits;

    // Update credits in subscriptions table
    const { error: updateError } = await supabase
      .from('subscriptions')
      .update({
        lead_credits: newCredits,
        credits_renewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1);

    if (updateError) {
      console.error('Failed to update lead credits:', updateError);
      return;
    }

    console.log(`Successfully allocated ${totalCredits} credits. User subscription now has ${newCredits} total lead credits.`);

  } catch (error) {
    console.error('Error allocating lead credits:', error);
  }
}

// Generate a secure random password
function generateSecurePassword(length = 16) {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  const crypto = require('crypto');
  const values = crypto.randomBytes(length);

  for (let i = 0; i < length; i++) {
    password += charset[values[i] % charset.length];
  }

  return password;
}

// For Vercel, we need to export the config to handle raw body
export const config = {
  api: {
    bodyParser: false,
  },
};
