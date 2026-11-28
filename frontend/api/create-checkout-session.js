import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import dotenv from "dotenv"

dotenv.config()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, planType, planName, billingPeriod, price, accountCount, source } = req.body;

    if (!userId || !planType || !planName || !price || !billingPeriod) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const finalAccountCount = accountCount || 1;

    // Determine checkout mode based on billing period
    const isOneTime = billingPeriod === 'one-time';
    const mode = isOneTime ? 'payment' : 'subscription';

    // Build product description
    const accountText = finalAccountCount > 1 ? `${finalAccountCount} Accounts` : '1 Account';
    const billingText = isOneTime
      ? 'One-time payment'
      : billingPeriod === 'yearly'
        ? 'Yearly billing'
        : 'Monthly billing';

    // Add trial info to description for subscriptions
    const trialText = !isOneTime ? ' • 3-Day Free Trial' : '';

    // Create dynamic price data
    const priceData = {
      currency: 'usd',
      product_data: {
        name: `${planName} - ${accountText}`,
        description: `${planName} plan with ${accountText} • ${billingText}${trialText}`,
      },
      unit_amount: Math.round(price * 100), // Stripe uses cents
    };

    // Add recurring data for subscriptions
    if (!isOneTime) {
      priceData.recurring = {
        interval: billingPeriod === 'yearly' ? 'year' : 'month',
      };
    }

    // Create checkout session with dynamic pricing
    const sessionConfig = {
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: priceData,
          quantity: 1,
        },
      ],
      mode,
      success_url: `${process.env.SITE_URL || 'http://localhost:5173'}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.SITE_URL || 'http://localhost:5173'}/billing`,
      payment_method_collection: 'always', // Always collect payment method (required for trials)
      metadata: {
        userId,
        planType,
        planName,
        billingPeriod,
        accountCount: finalAccountCount.toString(),
        traffic_source: source || 'unknown',
        has_trial: !isOneTime ? 'true' : 'false',
        trial_days: !isOneTime ? '3' : '0',
      },
    };

    // Add subscription metadata if it's a subscription
    if (!isOneTime) {
      sessionConfig.subscription_data = {
        trial_period_days: 3, // 3-day trial for all subscription plans
        trial_settings: {
          end_behavior: {
            missing_payment_method: 'cancel' // Cancel if no payment method at trial end
          }
        },
        metadata: {
          userId,
          planType,
          planName,
          accountCount: finalAccountCount.toString(),
          trial_days: '3',
          has_trial: 'true'
        }
      };

      // Add custom text to highlight the trial
      sessionConfig.custom_text = {
        submit: {
          message: 'Start your 3-day free trial now. You won\'t be charged until the trial ends.'
        }
      };
    }

    const session = await stripe.checkout.sessions.create(sessionConfig);

    // Store payment record in database
    const { error: dbError } = await supabase
      .from('payments')
      .insert([
        {
          user_id: userId,
          stripe_session_id: session.id,
          amount: Math.round(price * 100), // Store in cents for consistency
          currency: 'usd',
          status: 'pending',
          plan_type: planType,
          description: `${planName} - ${accountText}`,
          billing_period: billingPeriod,
          account_count: finalAccountCount,
          traffic_source: source || 'unknown',
          created_at: new Date().toISOString(),
        }
      ]);

    if (dbError) {
      console.error('Database error:', dbError);
      // Don't fail the request if DB insert fails
    }

    res.status(200).json({ 
      sessionId: session.id,
      url: session.url 
    });
  } catch (error) {
    console.error('Error creating checkout session:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
}