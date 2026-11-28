import React, { useState } from 'react';
import { X, CreditCard, Lock, ExternalLink } from 'lucide-react';
import { trackSubscriptionStart } from '../utils/googleAdsTracking';

const colors = {
  deepBlue: '#0D47A1',
  deepBlueHover: '#1976D2',
  backgroundDark: '#121212',
  backgroundCard: '#1E1E1E',
  borderGray: '#2A2A2A',
  primaryText: '#F5F5F5',
  secondaryText: '#B0B0B0',
  mutedText: '#808080',
  success: '#00C853',
  error: '#D32F2F',
  blueGlow: 'rgba(13, 71, 161, 0.4)'
};

interface StripeCheckoutProps {
  planData: {
    id?: string;
    name: string;
    price: number;
    billing: string;
    description?: string;
  };
  userId: string;
  isOpen: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export default function StripeCheckout({ planData, userId, isOpen, onSuccess, onClose }: StripeCheckoutProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Get traffic source from storage or URL parameters
      const trafficSource = sessionStorage.getItem('traffic_source') || 
                           localStorage.getItem('conversion_source') || 
                           new URLSearchParams(window.location.search).get('source') || 
                           'unknown';

      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          planType: planData.id || planData.name.toLowerCase().replace(' ', '_'),
          amount: planData.price,
          planName: planData.name,
          billing: planData.billing,
          source: trafficSource,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      // Track subscription start for Google Ads
      trackSubscriptionStart({
        subscriptionId: data.sessionId,
        planType: planData.id || planData.name.toLowerCase().replace(' ', '_'),
        value: planData.price,
        currency: 'USD'
      });

      // Redirect to Stripe Checkout
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL received');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div 
        className="w-full max-w-md rounded-xl shadow-2xl"
        style={{ backgroundColor: colors.backgroundDark }}
      >
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b" style={{ borderBottomColor: colors.borderGray }}>
          <h2 className="text-xl font-bold" style={{ color: colors.primaryText }}>
            Complete Your Purchase
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-opacity-80 transition"
            style={{ backgroundColor: colors.backgroundCard }}
            disabled={isLoading}
          >
            <X size={20} style={{ color: colors.secondaryText }} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Plan Summary */}
          <div className="p-4 rounded-lg border" style={{ backgroundColor: colors.backgroundCard, borderColor: colors.borderGray }}>
            <div className="flex justify-between items-center mb-2">
              <span className="font-semibold" style={{ color: colors.primaryText }}>
                {planData.name}
              </span>
              <span className="text-2xl font-bold" style={{ color: colors.deepBlue }}>
                ${planData.price}
              </span>
            </div>
            <p className="text-sm" style={{ color: colors.secondaryText }}>
              {planData.billing}
            </p>
          </div>

          {/* Security Notice */}
          <div className="flex items-center gap-2 text-sm" style={{ color: colors.secondaryText }}>
            <Lock size={16} style={{ color: colors.success }} />
            <span>Secure checkout powered by Stripe</span>
          </div>

          {error && (
            <div className="p-3 rounded-lg border-l-4" style={{ 
              backgroundColor: `${colors.error}10`, 
              borderLeftColor: colors.error,
              color: colors.error 
            }}>
              {error}
            </div>
          )}

          {/* Checkout Button */}
          <button
            onClick={handleCheckout}
            disabled={isLoading}
            className="w-full py-3 px-4 rounded-lg font-medium text-lg transition-all duration-200 flex items-center justify-center gap-2"
            style={{
              backgroundColor: colors.deepBlue,
              color: colors.primaryText,
              opacity: isLoading ? 0.7 : 1
            }}
            onMouseEnter={(e) => {
              if (!isLoading) {
                (e.target as HTMLElement).style.backgroundColor = colors.deepBlueHover;
              }
            }}
            onMouseLeave={(e) => {
              (e.target as HTMLElement).style.backgroundColor = colors.deepBlue;
            }}
          >
            {isLoading ? (
              'Redirecting to Stripe...'
            ) : (
              <>
                <CreditCard size={20} />
                Proceed to Checkout
                <ExternalLink size={16} />
              </>
            )}
          </button>

          {/* Terms */}
          <p className="text-xs text-center" style={{ color: colors.mutedText }}>
            By proceeding, you agree to our Terms of Service and Privacy Policy.
            7-day free trial included. Cancel anytime.
          </p>
        </div>
      </div>
    </div>
  );
}