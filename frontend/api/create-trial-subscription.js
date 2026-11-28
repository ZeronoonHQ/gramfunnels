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
  // Allow all CORS origins
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight request
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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

    // Get or create user ID
    let userId = authData?.user?.id;

    // If user already exists, fetch their ID
    if (authError && authError.message?.includes('already registered')) {
      const { data: existingUsers } = await supabase.auth.admin.listUsers();
      const existingUser = existingUsers.users.find(u => u.email === email);
      userId = existingUser?.id;
      console.log('User already exists, updating subscription for user:', userId);
    } else if (authError) {
      console.error('Error creating Supabase user:', authError);
      throw authError;
    }

    // Insert/update subscription record in subscriptions table
    const { error: subError } = await supabase
      .from('subscriptions')
      .upsert({
        user_id: userId,
        stripe_subscription_id: subscription.id,
        stripe_customer_id: customer.id,
        plan_type: 'growth_1_account',
        status: subscription.status,
        trial_start: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
        trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
        current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        cancel_at_period_end: subscription.cancel_at_period_end,
        accounts_purchased: 1,
        billing_period: 'monthly',
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'stripe_subscription_id'
      });

    if (subError) {
      console.error('Error creating subscription record:', subError);
      throw new Error('Failed to create subscription record');
    }

    // Generate temporary password for auto-login
    const tempPassword = Math.random().toString(36).slice(-12) + Math.random().toString(36).slice(-12).toUpperCase() + '!9';

    // Update user password (for new users or reset for existing)
    const { error: passwordError } = await supabase.auth.admin.updateUserById(userId, {
      password: tempPassword
    });

    if (passwordError) {
      console.error('Error setting temporary password:', passwordError);
      // Don't fail the request, user can still log in manually
    }

    // Return success with credentials for auto-login
    res.status(200).json({
      success: true,
      customerId: customer.id,
      subscriptionId: subscription.id,
      userId: userId,
      email: email,
      tempPassword: tempPassword,
      message: 'Trial subscription created successfully'
    });

  } catch (error) {
    console.error('Error creating trial subscription:', error);

    // Handle Stripe card errors with user-friendly messages
    if (error.type === 'StripeCardError') {
      let userMessage = 'Your card was declined.';

      // Provide specific messages based on decline code
      switch (error.decline_code) {
        case 'insufficient_funds':
          userMessage = 'Your card has insufficient funds.';
          break;
        case 'lost_card':
        case 'stolen_card':
          userMessage = 'This card has been reported as lost or stolen.';
          break;
        case 'expired_card':
          userMessage = 'Your card has expired.';
          break;
        case 'incorrect_cvc':
          userMessage = 'The security code (CVC) you entered is incorrect.';
          break;
        case 'processing_error':
        case 'try_again_later':
          userMessage = 'Unable to process your card. Please try again or use a different card.';
          break;
        case 'card_not_supported':
          userMessage = 'This card type is not supported. Please use a different card.';
          break;
        default:
          userMessage = error.message || 'Your card was declined. Please try a different card.';
      }

      return res.status(402).json({
        error: userMessage,
        type: 'card_error',
        decline_code: error.decline_code
      });
    }

    // Handle other Stripe errors
    if (error.type && error.type.includes('Stripe')) {
      return res.status(error.statusCode || 500).json({
        error: error.message || 'Payment processing failed. Please try again.',
        type: error.type
      });
    }

    // Handle authentication/user creation errors
    if (error.message && error.message.includes('already registered')) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please log in instead.',
        type: 'user_exists'
      });
    }

    // Generic error
    res.status(500).json({
      error: 'Unable to complete signup. Please try again or contact support.',
      details: error.message
    });
  }
}
