import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, Mail, Send, X } from 'lucide-react';

export const SUPPORT_EMAIL = 'support@connectupp.com';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail?: string;
  userName?: string;
  onSent?: (email: string) => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  isOpen,
  onClose,
  userEmail,
  userName,
  onSent,
}) => {
  const [message, setMessage] = useState('');

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;

    const senderLine = userEmail
      ? `\n\nFrom: ${userName ? `${userName} (${userEmail})` : userEmail}`
      : '';
    const body = `${trimmed}${senderLine}`;
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Support Report')}&body=${encodeURIComponent(body)}`;

    window.location.href = mailtoUrl;
    setMessage('');
    onClose();
    onSent?.(SUPPORT_EMAIL);
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-md"
        onClick={onClose}
      />
      <div className="relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl animate-in zoom-in-95 duration-200 pointer-events-auto space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help dialog"
          className="absolute top-5 right-5 p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer rounded-full"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center border border-amber-200/80 dark:border-amber-900/40 shrink-0">
            <HelpCircle size={20} />
          </div>
          <div>
            <h3 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">
              Help &amp; Support
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Report an issue or send us a message.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what happened or how we can help..."
            className="w-full px-3.5 py-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 outline-none transition-all resize-none"
          />

          <button
            type="submit"
            className="w-full py-3 bg-zinc-900 hover:bg-black dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99]"
          >
            <Send size={14} />
            <span>Send Report</span>
          </button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
          <Mail size={13} className="text-zinc-400 shrink-0" />
          <span>Or email</span>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-zinc-900 dark:text-white hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
};
