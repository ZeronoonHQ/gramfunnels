import React, { useState, useEffect } from 'react';
import { User, LogOut, ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import { theme } from '../../config/theme';

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<any>;
  onClick?: () => void;
}

interface NavigationProps {
  items: NavigationItem[];
  activeItem: string;
  onItemClick: (itemId: string) => void;
  user?: {
    email?: string;
    name?: string;
  };
  onSignOut?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  onWidthChange?: (width: number) => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  items,
  activeItem,
  onItemClick,
  user,
  onSignOut,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
  onWidthChange,
}) => {
  const [isMobile, setIsMobile] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const isCollapsed = !isMobile && collapsed && !isHovered;
  const shouldShowLabels = !isCollapsed || isHovered || isMobile;
  const sidebarVisible = !isMobile || mobileOpen;
  const currentWidth = isMobile ? 280 : (isCollapsed ? 80 : 280);

  // Notify parent of width changes
  useEffect(() => {
    if (onWidthChange && !isMobile) {
      onWidthChange(currentWidth);
    }
  }, [currentWidth, onWidthChange, isMobile]);
  const sidebarStyle: React.CSSProperties = {
    width: isMobile ? '280px' : (isCollapsed ? '80px' : '280px'),
    minHeight: '100vh',
    height: '100vh',
    background: `linear-gradient(180deg, ${theme.colors.charcoalBlack} 0%, ${theme.colors.dark.surface} 100%)`,
    padding: (!isMobile && isCollapsed) ? `${theme.spacing.md} ${theme.spacing.sm}` : theme.spacing.md,
    display: sidebarVisible ? 'flex' : 'none',
    flexDirection: 'column',
    position: 'fixed' as const,
    left: isMobile ? (mobileOpen ? 0 : '-280px') : 0,
    top: 0,
    zIndex: 1000,
    transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeOut}`,
    borderRight: `1px solid ${theme.colors.dark.border}`,
    backdropFilter: 'blur(20px)',
    boxShadow: (isMobile || !isCollapsed) ? `8px 0 32px rgba(0, 0, 0, 0.2)` : 'none',
    overflow: 'hidden',
  };

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    zIndex: 999,
    display: isMobile && mobileOpen ? 'block' : 'none',
    transition: `opacity ${theme.animation.duration.normal} ease`,
  };

  const headerStyle: React.CSSProperties = {
    marginBottom: theme.spacing.lg,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const logoContainerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flex: 1,
  };

  const logoIconStyle: React.CSSProperties = {
    width: '40px',
    height: '40px',
    background: theme.colors.gradients.primary,
    borderRadius: theme.borderRadius.md,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
    fontWeight: theme.typography.fontWeight.bold,
    fontSize: theme.typography.fontSize.lg,
    boxShadow: theme.shadows.glow,
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize['2xl'],
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.dark.textPrimary,
    marginBottom: '4px',
    opacity: shouldShowLabels ? 1 : 0,
    transform: shouldShowLabels ? 'translateX(0)' : 'translateX(-20px)',
    transition: `all ${theme.animation.duration.normal} ease`,
    whiteSpace: 'nowrap',
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.dark.textMuted,
    opacity: shouldShowLabels ? 1 : 0,
    transform: shouldShowLabels ? 'translateX(0)' : 'translateX(-20px)',
    transition: `all ${theme.animation.duration.normal} ease`,
    whiteSpace: 'nowrap',
  };

  const toggleButtonStyle: React.CSSProperties = {
    position: 'absolute',
    right: '-30px',
    top: '50%',
    marginTop: '-16px',
    width: '24px',
    height: '32px',
    background: theme.colors.dark.surfaceElevated,
    border: `1px solid ${theme.colors.dark.border}`,
    borderRadius: '0 6px 6px 0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: theme.colors.dark.textSecondary,
    transition: `all ${theme.animation.duration.normal} ease`,
    zIndex: 10,
    boxShadow: '2px 0 8px rgba(0, 0, 0, 0.1)',
  };

  const navStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing.xs,
    flex: 1,
  };

  const navItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    padding: isCollapsed ? `${theme.spacing.sm}` : `${theme.spacing.sm} ${theme.spacing.md}`,
    borderRadius: theme.borderRadius.md,
    color: theme.colors.dark.textSecondary,
    textDecoration: 'none',
    transition: `all ${theme.animation.duration.normal} ${theme.animation.easing.easeOut}`,
    gap: theme.spacing.sm,
    fontWeight: theme.typography.fontWeight.medium,
    cursor: 'pointer',
    border: 'none',
    background: 'transparent',
    width: '100%',
    textAlign: 'left',
    justifyContent: isCollapsed ? 'center' : 'flex-start',
    position: 'relative',
    overflow: 'hidden',
  };

  const activeNavItemStyle: React.CSSProperties = {
    ...navItemStyle,
    background: theme.colors.gradients.primary,
    color: 'white',
    boxShadow: `0 4px 20px ${theme.colors.twitterBlue}30`,
    transform: 'translateX(4px)',
  };

  const navItemLabelStyle: React.CSSProperties = {
    opacity: shouldShowLabels ? 1 : 0,
    transform: shouldShowLabels ? 'translateX(0)' : 'translateX(-10px)',
    transition: `all ${theme.animation.duration.normal} ease`,
    whiteSpace: 'nowrap',
    fontSize: theme.typography.fontSize.sm,
  };

  const tooltipStyle: React.CSSProperties = {
    position: 'absolute',
    left: '100%',
    top: '50%',
    transform: 'translateY(-50%)',
    background: theme.colors.dark.surfaceElevated,
    color: theme.colors.dark.textPrimary,
    padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
    borderRadius: theme.borderRadius.sm,
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    boxShadow: theme.shadows.lg,
    border: `1px solid ${theme.colors.dark.border}`,
    zIndex: 1000,
    marginLeft: theme.spacing.xs,
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  };

  const userSectionStyle: React.CSSProperties = {
    marginTop: 'auto',
    paddingTop: theme.spacing.lg,
    borderTop: `1px solid ${theme.colors.dark.border}`,
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const userInfoStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: shouldShowLabels ? theme.spacing.sm : 0,
    justifyContent: isCollapsed ? 'center' : 'flex-start',
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const avatarStyle: React.CSSProperties = {
    width: '40px',
    height: '40px',
    borderRadius: theme.borderRadius.full,
    background: theme.colors.gradients.primary,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: theme.shadows.md,
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const userDetailsStyle: React.CSSProperties = {
    flex: 1,
    opacity: shouldShowLabels ? 1 : 0,
    transform: shouldShowLabels ? 'translateX(0)' : 'translateX(-20px)',
    transition: `all ${theme.animation.duration.normal} ease`,
  };

  const userNameStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.dark.textPrimary,
    marginBottom: '2px',
  };

  const signOutButtonStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.dark.textMuted,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 0',
    textAlign: 'left',
    display: 'flex',
    alignItems: 'center',
    transition: `color ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    borderRadius: theme.borderRadius.sm,
    width: '100%',
  };

  const NavItem: React.FC<{ item: NavigationItem; isActive: boolean }> = ({ item, isActive }) => {
    const [isItemHovered, setIsItemHovered] = React.useState(false);
    const [showTooltip, setShowTooltip] = React.useState(false);
    const Icon = item.icon;

    const itemStyle = isActive 
      ? activeNavItemStyle 
      : {
          ...navItemStyle,
          ...(isItemHovered && !isActive ? {
            background: `linear-gradient(135deg, rgba(29, 155, 240, 0.1) 0%, rgba(74, 222, 128, 0.1) 100%)`,
            color: theme.colors.dark.textPrimary,
            transform: 'translateX(2px)',
            boxShadow: `0 2px 12px rgba(29, 155, 240, 0.1)`,
          } : {}),
        };

    const handleClick = () => {
      onItemClick(item.id);
      if (isMobile && onMobileClose) {
        onMobileClose();
      }
    };

    return (
      <button
        style={itemStyle}
        onClick={handleClick}
        onMouseEnter={() => {
          setIsItemHovered(true);
          if (!isMobile && isCollapsed && !isHovered) {
            setShowTooltip(true);
          }
        }}
        onMouseLeave={() => {
          setIsItemHovered(false);
          setShowTooltip(false);
        }}
      >
        <Icon size={20} style={{ minWidth: '20px' }} />
        <span style={navItemLabelStyle}>{item.label}</span>
        {showTooltip && !isMobile && isCollapsed && (
          <div style={tooltipStyle}>
            {item.label}
          </div>
        )}
      </button>
    );
  };

  return (
    <>
      {isMobile && mobileOpen && (
        <div 
          style={overlayStyle}
          onClick={onMobileClose}
        />
      )}
      <div 
        style={sidebarStyle}
        onMouseEnter={() => !isMobile && setIsHovered(true)}
        onMouseLeave={() => !isMobile && setIsHovered(false)}
      >
      <div style={headerStyle}>
        <div style={logoContainerStyle}>
          <img style={logoIconStyle} src="/logo.png" />
          <div style={{ opacity: shouldShowLabels ? 1 : 0, transition: `all ${theme.animation.duration.normal} ease` }}>
            <h1 style={titleStyle}>GramFunnels</h1>
            <p style={subtitleStyle}>Multi-Platform Automation</p>
          </div>
        </div>
        {onToggleCollapse && !isMobile && (
          <button
            style={toggleButtonStyle}
            onClick={onToggleCollapse}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = theme.colors.twitterBlue;
              e.currentTarget.style.color = 'white';
              e.currentTarget.style.boxShadow = '2px 0 12px rgba(29, 155, 240, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = theme.colors.dark.surfaceElevated;
              e.currentTarget.style.color = theme.colors.dark.textSecondary;
              e.currentTarget.style.boxShadow = '2px 0 8px rgba(0, 0, 0, 0.1)';
            }}
          >
            {isCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
          </button>
        )}
      </div>

      <nav style={navStyle}>
        {items.map((item) => (
          <NavItem
            key={item.id}
            item={item}
            isActive={activeItem === item.id}
          />
        ))}
      </nav>

      {user && (
        <div style={userSectionStyle}>
          <div style={userInfoStyle}>
            <div style={avatarStyle}>
              <User size={8} color="white" />
            </div>
            {shouldShowLabels && (
              <div style={userDetailsStyle}>
                <p style={userNameStyle}>
                  {user.name || user.email || 'User'}
                </p>
                {onSignOut && (
                  <button
                    style={signOutButtonStyle}
                    onClick={onSignOut}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = theme.colors.dark.textPrimary;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = theme.colors.dark.textMuted;
                    }}
                  >
                    <LogOut size={12} style={{ marginRight: '6px' }} />
                    Sign Out
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </>
  );
};

interface TopBarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ title, subtitle, actions }) => {
  const topBarStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  };

  const titleSectionStyle: React.CSSProperties = {
    flex: 1,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize['2xl'],
    fontWeight: theme.typography.fontWeight.bold,
    color: theme.colors.dark.textPrimary,
    marginBottom: subtitle ? '4px' : 0,
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.dark.textSecondary,
  };

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing.sm,
  };

  return (
    <div style={topBarStyle}>
      <div style={titleSectionStyle}>
        <h1 style={titleStyle}>{title}</h1>
        {subtitle && <p style={subtitleStyle}>{subtitle}</p>}
      </div>
      {actions && <div style={actionsStyle}>{actions}</div>}
    </div>
  );
};