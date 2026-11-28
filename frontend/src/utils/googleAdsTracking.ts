declare global {
  interface Window {
    gtag: (command: string, ...args: any[]) => void;
    gtag_report_conversion: (url?: string, value?: number, currency?: string, transaction_id?: string) => boolean;
  }
}

interface PurchaseData {
  transactionId: string;
  value: number;
  currency?: string;
  planType?: string;
  billingPeriod?: string;
  accountCount?: number;
  trafficSource?: string;
}

// Enhanced gtag_report_conversion function with dynamic values
export const gtag_report_conversion = (
  url?: string,
  value?: number,
  currency?: string,
  transaction_id?: string
) => {
  if (typeof window !== 'undefined' && window.gtag) {
    const callback = function () {
      if (typeof(url) != 'undefined') {
        window.location.href = url;
      }
    };

    window.gtag('event', 'conversion', {
      'send_to': import.meta.env.VITE_GOOGLE_ADS_SEND_TO,
      'value': value || 1.0,
      'currency': currency || 'USD',
      'transaction_id': transaction_id || '',
      'event_callback': callback
    });
    return false;
  }
  return false;
};

export const trackPurchase = (purchaseData: PurchaseData) => {
  if (typeof window !== 'undefined' && window.gtag) {
    // Track Google Ads conversion using exact format from Google
    window.gtag('event', 'conversion', {
      'send_to': import.meta.env.VITE_GOOGLE_ADS_SEND_TO,
      'value': purchaseData.value,
      'currency': purchaseData.currency || 'USD',
      'transaction_id': purchaseData.transactionId
    });

    // Track general purchase event for Google Analytics
    window.gtag('event', 'purchase', {
      'transaction_id': purchaseData.transactionId,
      'value': purchaseData.value,
      'currency': purchaseData.currency || 'USD',
      'items': [{
        'item_id': purchaseData.planType,
        'item_name': `${purchaseData.planType} - ${purchaseData.billingPeriod}`,
        'item_category': 'subscription',
        'quantity': 1,
        'price': purchaseData.value
      }]
    });

    console.log('Google Ads purchase tracking sent:', purchaseData);
  } else {
    console.warn('Google Ads tracking not available - gtag not found');
  }
};

export const trackSignup = (userData: { userId: string; email?: string; trafficSource?: string }) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', 'sign_up', {
      'user_id': userData.userId,
      'custom_parameters': {
        'traffic_source': userData.trafficSource
      }
    });

    console.log('Google Ads signup tracking sent:', userData);
  }
};

export const trackSubscriptionStart = (subscriptionData: {
  subscriptionId: string;
  planType: string;
  value: number;
  currency?: string;
}) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', 'begin_checkout', {
      'value': subscriptionData.value,
      'currency': subscriptionData.currency || 'USD',
      'custom_parameters': {
        'subscription_id': subscriptionData.subscriptionId,
        'plan_type': subscriptionData.planType
      }
    });

    console.log('Google Ads subscription start tracking sent:', subscriptionData);
  }
};