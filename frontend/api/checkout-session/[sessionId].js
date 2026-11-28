import Stripe from 'stripe';
import dotenv from "dotenv"

dotenv.config()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { sessionId } = req.query;

    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required' });
    }

    // Retrieve the checkout session from Stripe
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['customer', 'subscription']
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Return the session data
    res.status(200).json(session);
  } catch (error) {
    console.error('Error retrieving checkout session:', error);

    if (error.type === 'StripeInvalidRequestError') {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.status(500).json({ error: 'Failed to retrieve checkout session' });
  }
}