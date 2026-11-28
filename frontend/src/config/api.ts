// API Configuration
// Centralized configuration for API endpoints with environment support

interface ApiConfig {
    baseUrl: string;
    endpoints: {
        auth: string;
        accounts: string;
        socialAccounts: string;
        campaigns: string;
        leadLists: string;
        leadScraping: string;
        scrapingCampaigns: string;
        userCredits: string;
        stripe: string;
        multiPlatformCampaigns: string;
        calendar: string;
    };
}

// Get base URL from environment with fallback
const getBaseUrl = (): string => {
    // Check for explicit backend API URL first
    const backendUrl = import.meta.env.VITE_BACKEND_API_URL;
    if (backendUrl) {
        return backendUrl;
    }

    // Fallback to generic API URL
    const apiUrl = import.meta.env.VITE_API_URL;
    if (apiUrl) {
        return apiUrl;
    }

    // Local fallback (set VITE_BACKEND_API_URL in production)
    return 'http://localhost:3000/api';
};

export const apiConfig: ApiConfig = {
    baseUrl: getBaseUrl(),
    endpoints: {
        auth: '/auth',
        accounts: '/accounts',
        socialAccounts: '/social-accounts',
        campaigns: '/campaigns',
        leadLists: '/lead-lists',
        leadScraping: '/lead-scraping',
        scrapingCampaigns: '/scraping-campaigns',
        userCredits: '/user/credits',
        stripe: '/stripe',
        multiPlatformCampaigns: '/multi-platform-campaigns',
        calendar: '/calendar'
    }
};

// Helper function to build full API URLs
export const buildApiUrl = (endpoint: keyof typeof apiConfig.endpoints, path: string = ''): string => {
    return `${apiConfig.baseUrl}${apiConfig.endpoints[endpoint]}${path}`;
};

// Export the base URL for direct use
export const API_BASE_URL = apiConfig.baseUrl;

// Environment helpers
export const isProduction = () => !import.meta.env.DEV && import.meta.env.PROD;
export const isDevelopment = () => import.meta.env.DEV;

export default apiConfig;