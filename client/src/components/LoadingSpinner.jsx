import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ message = 'Loading data...', fullHeight = false, size = 'md' }) {
  const sizeClass =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-10 h-10' : 'w-7 h-7';

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-center ${
        fullHeight ? 'min-h-[60vh]' : 'py-12'
      }`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className={`${sizeClass} text-[#3b82f6] animate-spin`} />
      {message && <p className="text-sm font-medium text-slate-600">{message}</p>}
    </div>
  );
}
