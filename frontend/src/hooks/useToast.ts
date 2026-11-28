import { useToast as useToastContext } from '../contexts/ToastContext';

// Re-export the useToast hook from context for easier imports
export { useToast } from '../contexts/ToastContext';

// Additional utility hook for common toast patterns
export const useToastHelpers = () => {
  const toast = useToastContext();

  const showSuccess = (message: string, title?: string) => {
    return toast.success(message, { title });
  };

  const showError = (message: string, title?: string) => {
    return toast.error(message, { title });
  };

  const showWarning = (message: string, title?: string) => {
    return toast.warning(message, { title });
  };

  const showInfo = (message: string, title?: string) => {
    return toast.info(message, { title });
  };

  // For API responses
  const showApiSuccess = (action: string) => {
    return toast.success(`${action} completed successfully`);
  };

  const showApiError = (action: string, error?: string) => {
    const message = error || `Failed to ${action.toLowerCase()}. Please try again.`;
    return toast.error(message, { title: `${action} Failed` });
  };

  // For save operations
  const showSaved = (item: string = 'Changes') => {
    return toast.success(`${item} saved successfully`);
  };

  const showSaveError = (item: string = 'changes') => {
    return toast.error(`Failed to save ${item}. Please try again.`);
  };

  // For copy operations
  const showCopied = (item: string = 'Text') => {
    return toast.success(`${item} copied to clipboard`);
  };

  // For delete operations
  const showDeleted = (item: string) => {
    return toast.success(`${item} deleted successfully`);
  };

  const showDeleteError = (item: string) => {
    return toast.error(`Failed to delete ${item}. Please try again.`);
  };

  // For loading states with promises
  const withLoading = async <T>(
    promise: Promise<T>,
    messages: {
      loading?: string;
      success?: string;
      error?: string;
    } = {}
  ): Promise<T> => {
    const loadingToastId = messages.loading
      ? toast.info(messages.loading, { duration: 0 })
      : null;

    try {
      const result = await promise;

      if (loadingToastId) {
        toast.removeToast(loadingToastId);
      }

      if (messages.success) {
        toast.success(messages.success);
      }

      return result;
    } catch (error) {
      if (loadingToastId) {
        toast.removeToast(loadingToastId);
      }

      const errorMessage = messages.error || 'An error occurred';
      toast.error(errorMessage);

      throw error;
    }
  };

  return {
    ...toast,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showApiSuccess,
    showApiError,
    showSaved,
    showSaveError,
    showCopied,
    showDeleted,
    showDeleteError,
    withLoading,
  };
};