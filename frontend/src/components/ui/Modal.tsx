import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { theme } from '../../config/theme';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  closeOnOverlayClick?: boolean;
  showCloseButton?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'lg',
  closeOnOverlayClick = true,
  showCloseButton = true,
}) => {
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeStyles = {
    sm: { maxWidth: '400px' },
    md: { maxWidth: '500px' },
    lg: { maxWidth: '600px' },
    xl: { maxWidth: '800px' },
    '2xl': { maxWidth: '1000px' },
  };

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: theme.spacing.lg,
    overflowY: 'auto',
  };

  const modalStyle: React.CSSProperties = {
    width: '100%',
    ...sizeStyles[size],
    background: theme.glass.background,
    backdropFilter: theme.glass.backdrop,
    border: `1px solid ${theme.glass.border}`,
    borderRadius: theme.borderRadius.xl,
    boxShadow: theme.shadows.xl,
    maxHeight: '90vh',
    overflowY: 'auto',
    animation: 'modalSlideIn 0.3s ease-out',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.lg,
    borderBottom: `1px solid ${theme.colors.dark.border}`,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xl,
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.dark.textPrimary,
    margin: 0,
  };

  const closeButtonStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: theme.colors.dark.textSecondary,
    cursor: 'pointer',
    padding: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
  };

  const contentStyle: React.CSSProperties = {
    padding: theme.spacing.lg,
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (closeOnOverlayClick && e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleCloseButtonHover = () => {
    if (closeButtonRef.current) {
      closeButtonRef.current.style.background = theme.colors.dark.surfaceElevated;
      closeButtonRef.current.style.color = theme.colors.dark.textPrimary;
    }
  };

  const handleCloseButtonLeave = () => {
    if (closeButtonRef.current) {
      closeButtonRef.current.style.background = 'transparent';
      closeButtonRef.current.style.color = theme.colors.dark.textSecondary;
    }
  };

  return (
    <>
      <style>{`
        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: translateY(-20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
      <div style={overlayStyle} onClick={handleOverlayClick}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          {(title || showCloseButton) && (
            <div style={headerStyle}>
              {title && <h2 style={titleStyle}>{title}</h2>}
              {showCloseButton && (
                <button
                  ref={closeButtonRef}
                  onClick={onClose}
                  style={closeButtonStyle}
                  onMouseEnter={handleCloseButtonHover}
                  onMouseLeave={handleCloseButtonLeave}
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              )}
            </div>
          )}
          <div style={contentStyle}>
            {children}
          </div>
        </div>
      </div>
    </>
  );
};