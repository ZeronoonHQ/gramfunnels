// Premium Theme Configuration for X Cold DM Tool
export const theme = {
  // Brand Identity
  brand: {
    tone: 'confident, efficient, approachable',
    keywords: ['Precision', 'Trust', 'Speed', 'Premium'],
    personality: 'Clean minimalism with micro-interactions, slight futurism'
  },

  // Color Palette
  colors: {
    // Primary Palette
    charcoalBlack: '#0F1419',
    twitterBlue: '#1D9BF0',
    offWhite: '#F5F8FA',
    slateGray: '#111827',

    // Secondary Palette
    successGreen: '#4ADE80',
    warningYellow: '#FACC15',
    errorRed: '#F43F5E',
    neutralGray: '#64748B',

    // Dark Mode Colors
    dark: {
      background: '#0F1419',
      surface: '#1D2329',
      surfaceElevated: '#252D35',
      border: '#374151',
      textPrimary: '#F9FAFB',
      textSecondary: '#D1D5DB',
      textMuted: '#9CA3AF'
    },

    // Light Mode Colors
    light: {
      background: '#F5F8FA',
      surface: '#FFFFFF',
      surfaceElevated: '#FFFFFF',
      border: '#E5E7EB',
      textPrimary: '#111827',
      textSecondary: '#374151',
      textMuted: '#6B7280'
    },

    // Gradients
    gradients: {
      primary: 'linear-gradient(135deg, #1D9BF0 0%, #4ADE80 100%)',
      primaryHover: 'linear-gradient(135deg, #1991E0 0%, #3BCF70 100%)',
      glass: 'linear-gradient(135deg, rgba(29, 155, 240, 0.1) 0%, rgba(74, 222, 128, 0.1) 100%)'
    }
  },

  // Typography
  typography: {
    fontFamily: {
      primary: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      heading: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    },
    fontSize: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '32px'
    },
    fontWeight: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
      extrabold: 800
    },
    lineHeight: {
      tight: 1.2,
      snug: 1.3,
      normal: 1.4,
      relaxed: 1.6
    }
  },

  // Spacing (8px system)
  spacing: {
    xs: '8px',
    sm: '16px',
    md: '24px',
    lg: '32px',
    xl: '48px',
    '2xl': '64px'
  },

  // Border Radius
  borderRadius: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '20px',
    full: '9999px'
  },

  // Shadows
  shadows: {
    sm: '0 2px 4px rgba(0, 0, 0, 0.05)',
    md: '0 4px 12px rgba(0, 0, 0, 0.08)',
    lg: '0 8px 32px rgba(29, 155, 240, 0.07)',
    xl: '0 16px 48px rgba(29, 155, 240, 0.5)',
    glow: '0 0 20px rgba(29, 155, 240, 0.3)'
  },

  // Glass Morphism
  glass: {
    background: 'rgba(29, 35, 41, 0.8)',
    backgroundLight: 'rgba(255, 255, 255, 0.9)',
    border: 'rgba(29, 155, 240, 0.2)',
    borderLight: 'rgba(29, 155, 240, 0.1)',
    backdrop: 'blur(20px)'
  },

  // Animation
  animation: {
    duration: {
      fast: '150ms',
      normal: '250ms',
      slow: '350ms'
    },
    easing: {
      easeInOut: 'ease-in-out',
      easeOut: 'ease-out',
      spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
    }
  },

  // Breakpoints
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px'
  }
};

// Utility functions
export const getStatusColor = (status: string) => {
  switch (status) {
    case 'success':
    case 'active':
    case 'running':
    case 'completed':
      return theme.colors.successGreen;
    case 'warning':
    case 'paused':
      return theme.colors.warningYellow;
    case 'error':
    case 'failed':
    case 'inactive':
      return theme.colors.errorRed;
    default:
      return theme.colors.neutralGray;
  }
};

export const getPlatformColor = (platform: string) => {
  switch (platform) {
    case 'twitter':
      return theme.colors.twitterBlue;
    case 'instagram':
      return '#E4405F';
    default:
      return theme.colors.neutralGray;
  }
};

export type Theme = typeof theme;