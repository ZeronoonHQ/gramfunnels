import React, { useEffect, useState } from 'react';

export interface TestimonialData {
  id: string;
  name: string;
  role?: string;
  company?: string;
  avatar?: string;
  text: string;
  rating: number; // 1-5
  duration?: number; // in ms, 0 for persistent
  videoUrl?: string;
  platform?: 'facebook' | 'twitter' | 'linkedin' | 'google';
  highlightedText?: string; // Text to highlight within the testimonial
}

interface TestimonialToastProps {
  testimonial: TestimonialData;
  onRemove: (id: string) => void;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

const StarIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 -10 187.673 179.503"
    fill="currentColor"
    style={{ color: '#fbbf24' }}
  >
    <path d="M187.183 57.47a9.955 9.955 0 00-8.587-6.86l-54.167-4.918-21.42-50.134a9.978 9.978 0 00-9.172-6.052 9.972 9.972 0 00-9.172 6.061l-21.42 50.125L9.07 50.611a9.973 9.973 0 00-8.578 6.858 9.964 9.964 0 002.917 10.596l40.944 35.908-12.073 53.184a9.97 9.97 0 003.878 10.298A9.953 9.953 0 0042 169.357a9.937 9.937 0 005.114-1.424l46.724-27.925 46.707 27.925a9.936 9.936 0 0010.964-.478 9.979 9.979 0 003.88-10.298l-12.074-53.184 40.944-35.9a9.98 9.98 0 002.925-10.604zm0 0"/>
  </svg>
);

const CloseIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    stroke="currentColor"
    fill="none"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
);

export const TestimonialToast: React.FC<TestimonialToastProps> = ({
  testimonial,
  onRemove,
  position = 'bottom-left'
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    // Animate in immediately
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (testimonial.duration && testimonial.duration > 0) {
      const timer = setTimeout(() => {
        handleRemove();
      }, testimonial.duration);
      return () => clearTimeout(timer);
    }
  }, [testimonial.duration]);

  const handleRemove = () => {
    setIsExiting(true);
    setTimeout(() => {
      onRemove(testimonial.id);
    }, 300); // Faster exit animation
  };

  const getPlatformIcon = () => {
    switch (testimonial.platform) {
      case 'facebook':
        return 'https://ik.imagekit.io/senja/tr:w-24,f-png/Logos/facebook_bFffK2WVJ.png?updatedAt=1683237837525';
      case 'twitter':
        return 'https://ik.imagekit.io/senja/tr:w-24,f-png/Logos/twitter_xHJYy8C2L.png?updatedAt=1683237837517';
      case 'linkedin':
        return 'https://ik.imagekit.io/senja/tr:w-24,f-png/Logos/linkedin_2a0BLnEOt.png?updatedAt=1683237837520';
      case 'google':
        return 'https://ik.imagekit.io/senja/tr:w-24,f-png/Logos/google_jj8VzQzJV.png?updatedAt=1683237837522';
      default:
        return null;
    }
  };

  const renderTextWithHighlight = () => {
    const text = testimonial.text;
    const highlight = testimonial.highlightedText;

    if (!highlight || !text.includes(highlight)) {
      return text;
    }

    const parts = text.split(highlight);
    return (
      <>
        {parts[0]}
        <mark style={{
          backgroundColor: '#fef3c7',
          padding: '0 2px',
        }}>
          {highlight}
        </mark>
        {parts[1]}
      </>
    );
  };

  const toastCardStyle: React.CSSProperties = {
    width: '420px',
    maxWidth: 'calc(100vw - 64px)',
    height: '144px',
    background: 'white',
    borderRadius: '16px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    display: 'flex',
    overflow: 'hidden',
    cursor: 'pointer',
    position: 'relative',
    transform: isVisible && !isExiting
      ? isHovered ? 'scale(1.02)' : 'scale(1)'
      : isExiting
        ? 'translateY(20px) scale(0.95)'
        : 'translateY(30px) scale(0.9)',
    opacity: isVisible && !isExiting ? 1 : 0,
    transition: isExiting
      ? 'all 0.3s cubic-bezier(0.4, 0, 0.6, 1)' // Faster exit
      : 'all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)', // Bouncy entrance
  };

  const toastImageStyle: React.CSSProperties = {
    width: '110px',
    flexShrink: 0,
    background: '#f3f4f6',
  };

  const imageStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  };

  const toastContentStyle: React.CSSProperties = {
    flex: 1,
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: '8px',
    borderTop: '1px solid #e5e7eb',
    borderRight: '1px solid #e5e7eb',
    borderBottom: '1px solid #e5e7eb',
    borderRadius: '0 16px 16px 0',
  };

  const starsStyle: React.CSSProperties = {
    display: 'flex',
    gap: '2px',
  };

  const testimonialTextStyle: React.CSSProperties = {
    fontSize: '14px',
    lineHeight: 1.4,
    color: '#1f2937',
    display: '-webkit-box',
    WebkitLineClamp: 3,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  };

  const authorInfoStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '12px',
    color: '#6b7280',
  };

  const authorNameStyle: React.CSSProperties = {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };

  const platformIconStyle: React.CSSProperties = {
    width: '12px',
    height: '12px',
    background: 'white',
    borderRadius: '50%',
    padding: '2px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  const closeButtonStyle: React.CSSProperties = {
    position: 'absolute',
    top: '-8px',
    right: '8px',
    width: '28px',
    height: '28px',
    background: 'white',
    border: '1px solid #e5e7eb',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    opacity: isHovered ? 1 : 0,
    transition: 'opacity 0.1s ease',
    color: '#6b7280',
  };

  const renderStars = () => {
    return Array.from({ length: 5 }).map((_, index) => (
      <StarIcon key={index} />
    ));
  };

  return (
    <div
      style={toastCardStyle}
      role="button"
      aria-label="See testimonial"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {testimonial.avatar && (
        <div style={toastImageStyle}>
          <img
            src={testimonial.avatar}
            alt={testimonial.name}
            style={imageStyle}
          />
        </div>
      )}

      <div style={toastContentStyle}>
        <div style={starsStyle}>
          {renderStars()}
        </div>

        <div style={testimonialTextStyle}>
          {renderTextWithHighlight()}
        </div>

        <div style={authorInfoStyle}>
          <span style={authorNameStyle}>{testimonial.name}</span>
          {testimonial.platform && (
            <div style={platformIconStyle}>
              <img
                src={getPlatformIcon() || ''}
                alt={testimonial.platform}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          )}
        </div>
      </div>

      <button
        style={closeButtonStyle}
        onClick={(e) => {
          e.stopPropagation();
          handleRemove();
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = '#f9fafb';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = 'white';
        }}
        aria-label="Close"
      >
        <CloseIcon />
      </button>
    </div>
  );
};

interface TestimonialToastContainerProps {
  children: React.ReactNode;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export const TestimonialToastContainer: React.FC<TestimonialToastContainerProps> = ({
  children,
  position = 'bottom-left'
}) => {
  const getPositionStyles = (): React.CSSProperties => {
    const baseStyles: React.CSSProperties = {
      position: 'fixed',
      zIndex: 9998, // Below regular toasts
      maxHeight: '80vh',
      overflow: 'hidden',
      pointerEvents: 'none',
    };

    switch (position) {
      case 'top-left':
        return { ...baseStyles, top: '32px', left: '32px' };
      case 'top-right':
        return { ...baseStyles, top: '32px', right: '32px' };
      case 'bottom-left':
        return { ...baseStyles, bottom: '32px', left: '32px' };
      case 'bottom-right':
        return { ...baseStyles, bottom: '32px', right: '32px' };
      default:
        return { ...baseStyles, bottom: '32px', left: '32px' };
    }
  };

  const toastsStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    pointerEvents: 'auto',
  };

  return (
    <div style={getPositionStyles()}>
      <div style={toastsStyle}>
        {children}
      </div>
    </div>
  );
};

// Explicit exports for better module resolution
export type { TestimonialData };
