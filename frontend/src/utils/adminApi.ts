import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';

// Helper function to make authenticated API requests to admin endpoints
export const makeAuthenticatedRequest = async (endpoint: string, options: RequestInit = {}) => {
  // Get the current session and access token from Supabase
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session?.access_token) {
    throw new Error('Authentication required - please login again');
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  // Build headers - don't set Content-Type for FormData (browser sets it with boundary)
  const headers: HeadersInit = {
    'Authorization': `Bearer ${session.access_token}`,
  };

  // Only add Content-Type if body is not FormData and not already set
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  // Merge with any custom headers (they will override defaults)
  const finalHeaders = {
    ...headers,
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers: finalHeaders,
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Authentication failed - please login again');
    }
    if (response.status === 403) {
      throw new Error('Access denied - admin privileges required');
    }
    
    let errorMessage = 'Request failed';
    try {
      const errorData = await response.json();
      errorMessage = errorData.error || errorData.message || errorMessage;
    } catch {
      errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    }
    
    throw new Error(errorMessage);
  }

  return response;
};

// Convenience methods for common HTTP verbs
export const adminApi = {
  async get(endpoint: string) {
    const response = await makeAuthenticatedRequest(endpoint);
    return response.json();
  },

  async post(endpoint: string, data?: any, options?: RequestInit) {
    const response = await makeAuthenticatedRequest(endpoint, {
      method: 'POST',
      // Don't stringify FormData - send it as-is
      body: data instanceof FormData ? data : (data ? JSON.stringify(data) : undefined),
      ...options,
    });
    return response.json();
  },

  async put(endpoint: string, data?: any) {
    const response = await makeAuthenticatedRequest(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
    return response.json();
  },

  async patch(endpoint: string, data?: any) {
    const response = await makeAuthenticatedRequest(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
    return response.json();
  },

  async delete(endpoint: string) {
    const response = await makeAuthenticatedRequest(endpoint, {
      method: 'DELETE',
    });
    return response.json();
  },
};