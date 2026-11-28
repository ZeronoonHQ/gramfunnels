import Stripe from 'stripe';
import dotenv from "dotenv"

dotenv.config()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, trafficSource } = req.body || {};
    const siteUrl = process.env.SITE_URL || process.env.VITE_APP_URL || 'https://www.gramfunnels.com';

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: 'AI SDR Starter',
              description: 'AI SDR Starter plan - 2 LinkedIn accounts, 1 AI SDR, AI-personalized outreach',
            },
            unit_amount: 9900,
            recurring: { interval: 'month' },
          },
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: 7,
        trial_settings: {
          end_behavior: {
            missing_payment_method: 'cancel',
          },
        },
        metadata: {
          planType: 'ai_sdr_starter',
          source: 'outbound_landing',
          userId: userId || '',
          traffic_source: trafficSource || 'onboarding',
        },
      },
      payment_method_collection: 'always',
      custom_text: {
        submit: {
          message: 'Start your 7-day free trial. You won\'t be charged until the trial ends.',
        },
      },
      success_url: `${siteUrl}/dashboard?checkout=success`,
      cancel_url: `${siteUrl}/dashboard`,
      metadata: {
        planType: 'ai_sdr_starter',
        source: 'outbound_landing',
        userId: userId || '',
        traffic_source: trafficSource || 'onboarding',
      },
    });

    res.status(200).json({ url: session.url });
  } catch (error) {
    console.error('Error creating starter checkout:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
}
