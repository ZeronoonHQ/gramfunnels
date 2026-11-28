import React from 'react';
import { Button } from './Button';
import { Card } from './Card';
import { useToast, useToastHelpers } from '../../hooks/useToast';
import { theme } from '../../config/theme';

export const ToastDemo: React.FC = () => {
  const toast = useToast();
  const helpers = useToastHelpers();

  const demoStyle: React.CSSProperties = {
    padding: theme.spacing.lg,
    maxWidth: '600px',
  };

  const buttonGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  };

  const sectionStyle: React.CSSProperties = {
    marginBottom: theme.spacing.lg,
  };

  const titleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.dark.textPrimary,
    marginBottom: theme.spacing.sm,
  };

  return (
    <div style={demoStyle}>
      <h1 style={{
        fontSize: theme.typography.fontSize['2xl'],
        fontWeight: theme.typography.fontWeight.bold,
        color: theme.colors.dark.textPrimary,
        marginBottom: theme.spacing.lg,
      }}>
        Toast Demo
      </h1>

      <Card variant="glass" padding="lg">
        <div style={sectionStyle}>
          <h2 style={titleStyle}>Basic Toasts</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="primary"
              onClick={() => helpers.showSuccess('Operation completed successfully!')}
            >
              Success Toast
            </Button>
            <Button
              variant="danger"
              onClick={() => helpers.showError('Something went wrong!')}
            >
              Error Toast
            </Button>
            <Button
              variant="secondary"
              onClick={() => helpers.showWarning('Please check your input')}
            >
              Warning Toast
            </Button>
            <Button
              variant="ghost"
              onClick={() => helpers.showInfo('Here\'s some helpful information')}
            >
              Info Toast
            </Button>
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={titleStyle}>Toasts with Titles</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="primary"
              onClick={() => toast.success('Your campaign has been created and is now active', { title: 'Campaign Created' })}
            >
              Success with Title
            </Button>
            <Button
              variant="danger"
              onClick={() => toast.error('Failed to connect to the API. Please check your internet connection.', { title: 'Connection Error' })}
            >
              Error with Title
            </Button>
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={titleStyle}>Interactive Toasts</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="secondary"
              onClick={() => toast.success('Data has been backed up successfully', {
                title: 'Backup Complete',
                action: {
                  label: 'View Details',
                  onClick: () => alert('Viewing backup details...')
                }
              })}
            >
              Toast with Action
            </Button>
            <Button
              variant="ghost"
              onClick={() => toast.info('A new version is available for download', {
                title: 'Update Available',
                duration: 0, // Persist until dismissed
                action: {
                  label: 'Download',
                  onClick: () => alert('Starting download...')
                }
              })}
            >
              Persistent Toast
            </Button>
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={titleStyle}>Helper Functions</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="primary"
              onClick={() => helpers.showSaved('Campaign settings')}
            >
              Show Saved
            </Button>
            <Button
              variant="secondary"
              onClick={() => helpers.showCopied('Campaign URL')}
            >
              Show Copied
            </Button>
            <Button
              variant="ghost"
              onClick={() => helpers.showDeleted('Lead list')}
            >
              Show Deleted
            </Button>
            <Button
              variant="danger"
              onClick={() => helpers.showApiError('create campaign', 'Insufficient permissions')}
            >
              API Error
            </Button>
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={titleStyle}>Promise Helper</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="primary"
              onClick={async () => {
                const mockPromise = new Promise((resolve) =>
                  setTimeout(() => resolve('Data loaded'), 2000)
                );

                await helpers.withLoading(mockPromise, {
                  loading: 'Loading campaign data...',
                  success: 'Campaign data loaded successfully',
                  error: 'Failed to load campaign data'
                });
              }}
            >
              Promise Success
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                const mockPromise = new Promise((_, reject) =>
                  setTimeout(() => reject(new Error('Network error')), 2000)
                );

                try {
                  await helpers.withLoading(mockPromise, {
                    loading: 'Saving changes...',
                    success: 'Changes saved successfully',
                    error: 'Failed to save changes'
                  });
                } catch (error) {
                  // Handle error if needed
                }
              }}
            >
              Promise Error
            </Button>
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={titleStyle}>Toast Management</h2>
          <div style={buttonGridStyle}>
            <Button
              variant="secondary"
              onClick={() => {
                // Add multiple toasts quickly
                for (let i = 1; i <= 3; i++) {
                  setTimeout(() => {
                    toast.info(`Toast #${i}`, { title: `Notification ${i}` });
                  }, i * 500);
                }
              }}
            >
              Add Multiple
            </Button>
            <Button
              variant="ghost"
              onClick={() => toast.clearAll()}
            >
              Clear All Toasts
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};