import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'Try adjusting your filters or ask an administrator to check the data connection.',
  actionLabel,
  onAction,
  action,
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 border-dashed p-10 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        {React.isValidElement(Icon) ? Icon : <Icon className="w-6 h-6" />}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-xs text-slate-500 max-w-md">{description}</p>}

      {action ? (
        <div className="mt-4">{action}</div>
      ) : (
        actionLabel &&
        onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-4 inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#3b82f6] text-white hover:bg-blue-700 transition-colors shadow-sm"
          >
            {actionLabel}
          </button>
        )
      )}
    </div>
  );
}
