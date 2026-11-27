import React, { createContext, useCallback, useContext, useMemo } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Info } from 'lucide-react';

export const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const showSuccess = useCallback((message, options = {}) => {
    return toast.success(message, {
      duration: 3500,
      ...options,
    });
  }, []);

  const showError = useCallback((message, options = {}) => {
    return toast.error(message, {
      duration: 4500,
      ...options,
    });
  }, []);

  const showInfo = useCallback((message, options = {}) => {
    return toast(message, {
      duration: 3500,
      icon: <Info className="w-4 h-4 text-blue-600 shrink-0" />,
      style: {
        borderLeft: '4px solid #3b82f6',
      },
      ...options,
    });
  }, []);

  const showWarning = useCallback((message, options = {}) => {
    return toast(message, {
      duration: 4000,
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
      style: {
        borderLeft: '4px solid #f59e0b',
      },
      ...options,
    });
  }, []);

  const value = useMemo(
    () => ({
      showSuccess,
      showError,
      showInfo,
      showWarning,
    }),
    [showSuccess, showError, showInfo, showWarning]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

export default ToastContext;
