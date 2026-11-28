/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Brand Core Colors (Grayscale + Deep Blue Theme)
        'deep-blue': '#0D47A1',
        'deep-blue-hover': '#1976D2',
        
        // Grayscale Foundation
        'background-dark': '#121212',
        'background-card': '#1E1E1E',
        'border-gray': '#2A2A2A',
        
        // Text Hierarchy
        'primary-text': '#F5F5F5',
        'secondary-text': '#B0B0B0',
        'muted-text': '#808080',
        
        // Status Colors
        'success': '#00C853',
        'warning': '#FFB300',
        'error': '#D32F2F',
      },
      typography: {
        DEFAULT: {
          css: {
            color: '#B0B0B0',
            maxWidth: 'none',
            h1: {
              color: '#F5F5F5',
            },
            h2: {
              color: '#F5F5F5',
            },
            h3: {
              color: '#F5F5F5',
            },
            h4: {
              color: '#F5F5F5',
            },
            strong: {
              color: '#F5F5F5',
            },
            a: {
              color: '#0D47A1',
              '&:hover': {
                color: '#1976D2',
              },
            },
            code: {
              color: '#F5F5F5',
              backgroundColor: '#1E1E1E',
            },
            pre: {
              backgroundColor: '#1E1E1E',
              code: {
                color: '#F5F5F5',
              },
            },
            blockquote: {
              color: '#B0B0B0',
              borderLeftColor: '#2A2A2A',
            },
            hr: {
              borderColor: '#2A2A2A',
            },
            'th, td': {
              borderColor: '#2A2A2A',
            },
            ul: {
              color: '#B0B0B0',
            },
            ol: {
              color: '#B0B0B0',
            },
            li: {
              color: '#B0B0B0',
            },
          },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}