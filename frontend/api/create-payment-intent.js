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
    const { amount, currency = 'usd', userId, planType, description } = req.body;

    if (!amount || !userId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount * 100, // Convert to cents
      currency,
      metadata: {
        userId,
        planType: planType || 'starter',
        description: description || 'GramFunnels Subscription'
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Store payment record in database
    const { error } = await supabase
      .from('payments')
      .insert({
        user_id: userId,
        stripe_payment_intent_id: paymentIntent.id,
        amount: amount * 100, // Store in cents
        currency,
        status: 'pending',
        payment_type: 'subscription',
        description: description || `GramFunnels ${planType} Plan`
      });

    if (error) {
      console.error('Database error:', error);
      return res.status(500).json({ error: 'Failed to save payment record' });
    }

    res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id
    });

  } catch (error) {
    console.error('Payment intent creation error:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
}