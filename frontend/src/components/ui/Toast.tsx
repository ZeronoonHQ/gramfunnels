import React, { useEffect, useState } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { theme } from '../../config/theme';
import type { ToastData, ToastType } from './toast-types';

// Re-export types for convenience
export type { ToastData, ToastType } from './toast-types';

interface ToastProps {
  toast: ToastData;
  onRemove: (id: string) => void;
}

const toastIcons = {
  success: CheckCircle,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const toastStyles = {
  success: {
    iconColor: theme.colors.successGreen,
    borderColor: theme.colors.successGreen,
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
  },
  error: {
    iconColor: theme.colors.errorRed,
    borderColor: theme.colors.errorRed,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
  },
  warning: {
    iconColor: theme.colors.warningYellow,
    borderColor: theme.colors.warningYellow,
    backgroundColor: 'rgba(250, 204, 21, 0.1)',
  },
  info: {
    iconColor: theme.colors.twitterBlue,
    borderColor: theme.colors.twitterBlue,
    backgroundColor: 'rgba(29, 155, 240, 0.1)',
  },
};

export const Toast: React.FC<ToastProps> = ({ toast, onRemove }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const Icon = toastIcons[toast.type];
  const styles = toastStyles[toast.type];

  useEffect(() => {
    // Animate in
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (toast.duration && toast.duration > 0) {
      const timer = setTimeout(() => {
        handleRemove();
      }, toast.duration);
      return () => clearTimeout(timer);
    }
  }, [toast.duration]);

  const handleRemove = () => {
    setIsExiting(true);
    setTimeout(() => {
      onRemove(toast.id);
    }, 300);
  };

  const toastStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '16px',
    marginBottom: '8px',
    background: '#1A1A1A',
    border: `1px solid #333333`,
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
    color: '#FFFFFF',
    minWidth: '320px',
    maxWidth: '480px',
    position: 'relative',
    overflow: 'hidden',
    transform: isVisible && !isExiting ? 'translateX(0) scale(1)' : 'translateX(100%) scale(0.95)',
    opacity: isVisible && !isExiting ? 1 : 0,
    transition: 'all 250ms cubic-bezier(0.34, 1.56, 0.64, 1)',
  };

  const progressBarStyle: React.CSSProperties = toast.duration ? {
    position: 'absolute',
    bottom: 0,
    left: 0,
    height: '2px',
    background: styles.iconColor,
    width: '100%',
    animation: `toast-progress ${toast.duration}ms linear`,
  } : {};

  return (
    <div style={toastStyle}>
      <div style={{ color: styles.iconColor, marginTop: '2px' }}>
        <Icon size={20} />
      </div>

      <div style={{ flex: 1 }}>
        {toast.title && (
          <div style={{
            fontSize: '14px',
            fontWeight: 600,
            marginBottom: '4px',
            color: '#FFFFFF',
          }}>
            {toast.title}
          </div>
        )}

        <div style={{
          fontSize: '12px',
          color: '#CCCCCC',
          lineHeight: 1.4,
        }}>
          {toast.message}
        </div>

        {toast.action && (
          <button
            onClick={toast.action.onClick}
            style={{
              marginTop: theme.spacing.xs,
              padding: `4px ${theme.spacing.xs}`,
              background: 'transparent',
              border: `1px solid ${styles.iconColor}`,
              borderRadius: theme.borderRadius.sm,
              color: styles.iconColor,
              fontSize: theme.typography.fontSize.xs,
              fontWeight: theme.typography.fontWeight.medium,
              cursor: 'pointer',
              transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = styles.iconColor;
              e.currentTarget.style.color = theme.colors.dark.background;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = styles.iconColor;
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>

      <button
        onClick={handleRemove}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#808080',
          cursor: 'pointer',
          padding: '4px',
          borderRadius: '4px',
          transition: 'all 150ms ease-in-out',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = '#FFFFFF';
          e.currentTarget.style.background = '#2A2A2A';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = '#808080';
          e.currentTarget.style.background = 'transparent';
        }}
      >
        <X size={14} />
      </button>

      {toast.duration && <div style={progressBarStyle} />}

      <style>
        {`
          @keyframes toast-progress {
            from { width: 100%; }
            to { width: 0%; }
          }
        `}
      </style>
    </div>
  );
};

interface ToastContainerProps {
  children: React.ReactNode;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ children }) => {
  const containerStyle: React.CSSProperties = {
    position: 'fixed',
    bottom: '64px',
    right: '32px',
    zIndex: 9999,
    maxHeight: '80vh',
    overflow: 'hidden',
    pointerEvents: 'none',
  };

  const toastsStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    pointerEvents: 'auto',
  };

  return (
    <div style={containerStyle}>
      <div style={toastsStyle}>
        {children}
      </div>
    </div>
  );
};