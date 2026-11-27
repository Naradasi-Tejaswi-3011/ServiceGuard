import React, { useState } from 'react';
import { MessageSquare, Smartphone, Mail, CheckCircle2, Send, ShieldAlert, Loader2 } from 'lucide-react';

const CHANNEL_TABS = [
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { id: 'sms', label: 'SMS', icon: Smartphone },
  { id: 'email', label: 'Email', icon: Mail },
];

export default function OutreachEditor({
  message = {},
  onEdit,
  onApprove,
  onSend,
  loading = false,
  activeChannel: controlledChannel,
  onChannelChange,
  customerName,
  consentStatus = true,
  status,
}) {
  const [internalChannel, setInternalChannel] = useState('whatsapp');
  const activeChannel = controlledChannel || internalChannel;

  const setChannel = (channel) => {
    setInternalChannel(channel);
    onChannelChange?.(channel);
  };

  const currentPayload = message?.[activeChannel];
  const isEmailObj =
    activeChannel === 'email' &&
    currentPayload &&
    typeof currentPayload === 'object' &&
    !Array.isArray(currentPayload);

  const emailSubject = isEmailObj
    ? currentPayload.subject || ''
    : message?.emailSubject || 'Service Reminder & Exclusive Loyalty Benefit';

  const bodyValue =
    typeof currentPayload === 'string'
      ? currentPayload
      : currentPayload?.body || currentPayload?.text || currentPayload?.message || '';

  const handleBodyChange = (nextText) => {
    if (!onEdit) return;
    if (isEmailObj) {
      onEdit(activeChannel, { ...currentPayload, body: nextText });
    } else {
      onEdit(activeChannel, nextText);
    }
  };

  const handleSubjectChange = (nextSubject) => {
    if (!onEdit) return;
    onEdit('email', {
      ...(isEmailObj ? currentPayload : { body: bodyValue }),
      subject: nextSubject,
    });
  };

  const handleApproveAndSend = async () => {
    if (onApprove && onSend) {
      await onApprove(activeChannel, message);
      await onSend(activeChannel, message);
    } else if (onSend) {
      await onSend(activeChannel, message);
    } else if (onApprove) {
      await onApprove(activeChannel, message);
    }
  };

  const isSuppressed = consentStatus === false || status === 'Suppressed';

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header & Channel tabs */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Outreach Message Preview{customerName ? ` — ${customerName}` : ''}
          </h4>
          <p className="text-xs text-slate-500">
            Review and personalize AI-drafted messaging before advisor approval.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-white border border-gray-200 p-0.5">
          {CHANNEL_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeChannel === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setChannel(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#0f172a] text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Consent warning if opted out */}
      {isSuppressed && (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 flex items-center gap-2 text-xs font-medium text-red-700">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            Customer has active suppression / opt-out status. Proactive outreach dispatch is blocked by consent policy.
          </span>
        </div>
      )}

      {/* Editor body */}
      <div className="p-4 space-y-3">
        {activeChannel === 'email' && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email Subject</label>
            <input
              type="text"
              value={emailSubject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              disabled={loading || isSuppressed}
              placeholder="Enter email subject..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent disabled:bg-gray-100"
            />
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {activeChannel} Content
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {bodyValue.length} chars{activeChannel === 'sms' ? ' (160 recommended)' : ''}
            </span>
          </div>
          <textarea
            rows={activeChannel === 'email' ? 6 : 5}
            value={bodyValue}
            onChange={(e) => handleBodyChange(e.target.value)}
            disabled={loading || isSuppressed}
            placeholder={`Compose ${activeChannel} retention outreach message...`}
            className="w-full px-3 py-2.5 text-sm text-slate-800 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:border-transparent disabled:bg-gray-100 leading-relaxed"
          />
        </div>

        {/* Governance disclaimer */}
        <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
          <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
          <span>
            Prototype simulation notice: Outreach dispatch is logged to the audit trail and simulated locally. Human advisor approval and customer consent verification are mandatory prior to any live send.
          </span>
        </div>
      </div>

      {/* Footer actions */}
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          Status:{' '}
          <span className="font-semibold text-slate-800">
            {status || (isSuppressed ? 'Suppressed' : 'Pending Review')}
          </span>
        </span>

        <div className="flex items-center gap-2">
          {onApprove && (
            <button
              type="button"
              onClick={() => onApprove(activeChannel, message)}
              disabled={loading || isSuppressed || !bodyValue.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
              <span>Approve Draft</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleApproveAndSend}
            disabled={loading || isSuppressed || !bodyValue.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#3b82f6] hover:bg-blue-700 disabled:opacity-50 shadow-sm transition-colors"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Approve & Send</span>
          </button>
        </div>
      </div>
    </div>
  );
}
