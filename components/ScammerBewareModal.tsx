import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  X,
  UserX,
  Send,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BlockedUserEntry,
  ROLE_SCAM_SIGNS,
  SCAM_GOLDEN_RULES,
  SCAM_REPORT_CATEGORIES,
  ScamReportCategory,
} from '../lib/scamProtection';
import { StorageService } from '../services/storageService';

export type ScammerBewareTab = 'guide' | 'report';

export interface ScammerBewareTarget {
  userId?: string | null;
  targetId?: string | null;
  targetType?: 'user' | 'chat' | 'startup' | 'post';
  name?: string;
  evidenceSnippet?: string;
}

interface ScammerBewareWorkspaceProps {
  initialTab?: ScammerBewareTab;
  initialTarget?: ScammerBewareTarget | null;
  defaultRole?: 'founder' | 'investor';
  currentUserId?: string | null;
  onUserBlocked?: (targetId: string) => void;
  onUserUnblocked?: (targetId: string) => void;
  compact?: boolean;
}

export const ScammerBewareWorkspace: React.FC<ScammerBewareWorkspaceProps> = ({
  initialTab = 'guide',
  initialTarget = null,
  defaultRole = 'founder',
  currentUserId = null,
  onUserBlocked,
  onUserUnblocked,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<ScammerBewareTab>(initialTab);
  const [rolePerspective, setRolePerspective] = useState<'founder' | 'investor'>(defaultRole);

  // Report state
  const [reportCategory, setReportCategory] = useState<ScamReportCategory>('advance_fee_scam');
  const [targetName, setTargetName] = useState<string>(initialTarget?.name || '');
  const [reportDetails, setReportDetails] = useState<string>('');
  const [evidenceSnippet, setEvidenceSnippet] = useState<string>(initialTarget?.evidenceSnippet || '');
  const [alsoBlockTarget, setAlsoBlockTarget] = useState<boolean>(Boolean(initialTarget?.userId));
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitStatus, setSubmitStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [blockedUsers, setBlockedUsers] = useState<BlockedUserEntry[]>(() =>
    StorageService.getBlockedUsers(currentUserId)
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialTarget) {
      setTargetName(initialTarget.name || '');
      setEvidenceSnippet(initialTarget.evidenceSnippet || '');
      setAlsoBlockTarget(Boolean(initialTarget.userId));
    } else {
      setTargetName('');
      setEvidenceSnippet('');
      setAlsoBlockTarget(false);
    }
    setSubmitStatus(null);
  }, [initialTarget]);

  const refreshBlocked = () => {
    setBlockedUsers(StorageService.getBlockedUsers(currentUserId));
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDetails.trim()) return;

    setIsSubmitting(true);
    setSubmitStatus(null);
    const res = await StorageService.submitScamReport({
      category: reportCategory,
      targetType: initialTarget?.targetType || 'user',
      targetUserId: initialTarget?.userId || null,
      targetId: initialTarget?.targetId || initialTarget?.userId || null,
      targetLabel: targetName.trim() || initialTarget?.name || undefined,
      details: reportDetails.trim(),
      evidenceSnippet: evidenceSnippet.trim() || undefined,
      alsoBlock: alsoBlockTarget && Boolean(initialTarget?.userId),
    });

    setIsSubmitting(false);

    if (res.ok) {
      if (alsoBlockTarget && initialTarget?.userId) {
        refreshBlocked();
        onUserBlocked?.(initialTarget.userId);
      }
      setReportDetails('');
      setEvidenceSnippet('');
      setSubmitStatus({
        type: 'success',
        text: alsoBlockTarget && initialTarget?.userId
          ? 'Scam report filed with Trust & Safety and account blocked.'
          : 'Scam report filed with Trust & Safety for immediate review.',
      });
    } else {
      setSubmitStatus({
        type: 'error',
        text: res.error || 'Could not submit safety report. Please try again.',
      });
    }
  };

  const handleUnblock = async (id: string) => {
    const updated = await StorageService.unblockUser(id, currentUserId);
    setBlockedUsers(updated);
    onUserUnblocked?.(id);
  };

  const roleSigns = rolePerspective === 'founder' ? ROLE_SCAM_SIGNS.founders : ROLE_SCAM_SIGNS.investors;

  return (
    <div className={compact ? 'space-y-6' : 'space-y-8'}>
      {/* Segmented Navigation Tabs */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#16161B] border border-zinc-200/80 dark:border-zinc-800/80 w-full sm:w-fit"
        role="tablist"
        aria-label="Scammer Beware sections"
      >
        {(
          [
            { id: 'guide', label: 'Safety Playbook' },
            { id: 'report', label: 'Report & Blocked' },
          ] as { id: ScammerBewareTab; label: string }[]
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308] ${
                isActive
                  ? 'bg-white dark:bg-[#22222A] text-zinc-950 dark:text-white font-semibold shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
              }`}
            >
              {tab.label}
              {tab.id === 'report' && blockedUsers.length > 0 && (
                <span className="ml-1.5 font-mono tabular-nums text-[11px] text-zinc-400 dark:text-zinc-500">
                  {blockedUsers.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SAFETY PLAYBOOK */}
      {activeTab === 'guide' && (
        <div className="space-y-6">
          {/* 4 Golden Rules */}
          <section className="rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#131317] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Four Non-Negotiable Rules
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Apply these checks before sharing documents, credentials, or funds.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-[#EAB308] font-medium shrink-0">
                4 rules
              </span>
            </div>

            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {SCAM_GOLDEN_RULES.map((rule) => (
                <div key={rule.number} className="px-5 py-4 flex items-start gap-4">
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-600 dark:text-[#EAB308] pt-0.5 shrink-0">
                    {rule.number}.
                  </span>
                  <div className="space-y-1 min-w-0">
                    <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-white leading-snug">
                      {rule.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-[68ch]">
                      {rule.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Role-Specific Red Flags */}
          <section className="rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#131317] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Common Impersonation &amp; Fraud Tactics
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Inspect typical scam approaches targeting each side of the table.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 self-start shrink-0">
                <button
                  type="button"
                  onClick={() => setRolePerspective('founder')}
                  className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rolePerspective === 'founder'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white font-semibold shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  For Founders
                </button>
                <button
                  type="button"
                  onClick={() => setRolePerspective('investor')}
                  className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    rolePerspective === 'investor'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white font-semibold shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  For Investors
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-zinc-200/70 dark:divide-zinc-800/70 bg-white dark:bg-[#101014]">
              {roleSigns.map((item, idx) => (
                <div key={item.title} className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 font-medium">
                    <span className="font-mono tabular-nums">0{idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>Red flag</span>
                  </div>
                  <h4 className="text-[13.5px] font-semibold text-zinc-950 dark:text-white leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.sign}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: REPORT SCAM & BLOCKED ACCOUNTS */}
      {activeTab === 'report' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitReport}
            className="lg:col-span-7 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#131317] p-5 space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                Report Suspicious Activity
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Scam reports are marked high priority and routed directly to Connect Up Trust &amp; Safety.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                Scam category
              </label>
              <select
                value={reportCategory}
                onChange={(e) => setReportCategory(e.target.value as ScamReportCategory)}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#18181E] border border-zinc-200 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-zinc-100 focus:border-[#EAB308] outline-none cursor-pointer"
              >
                {SCAM_REPORT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                Account or startup name
              </label>
              <input
                type="text"
                value={targetName}
                onChange={(e) => setTargetName(e.target.value)}
                placeholder="Name, firm, or profile handle"
                maxLength={140}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#18181E] border border-zinc-200 dark:border-zinc-800 rounded-lg text-[13px] text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-[#EAB308] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                What happened?
              </label>
              <textarea
                required
                rows={3}
                maxLength={1200}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what they asked for (e.g., upfront due-diligence fee, Telegram transfer, fake fund domain)..."
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#18181E] border border-zinc-200 dark:border-zinc-800 rounded-lg text-[13px] text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-[#EAB308] outline-none resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                Suspicious message or link snippet (optional)
              </label>
              <input
                type="text"
                maxLength={480}
                value={evidenceSnippet}
                onChange={(e) => setEvidenceSnippet(e.target.value)}
                placeholder="Paste URL, Telegram handle, or quote"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-[#18181E] border border-zinc-200 dark:border-zinc-800 rounded-lg text-[13px] text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-[#EAB308] outline-none"
              />
            </div>

            {initialTarget?.userId && (
              <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={alsoBlockTarget}
                  onChange={(e) => setAlsoBlockTarget(e.target.checked)}
                  className="w-4 h-4 rounded accent-red-600 cursor-pointer"
                />
                <span>Also block {targetName || 'this user'} from messaging or appearing in my feed</span>
              </label>
            )}

            {submitStatus && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                  submitStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
                }`}
              >
                {submitStatus.type === 'success' ? (
                  <CheckCircle2 size={15} className="shrink-0" />
                ) : (
                  <AlertTriangle size={15} className="shrink-0" />
                )}
                <span>{submitStatus.text}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSubmitting || !reportDetails.trim()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Submit Scam Report</span>
              </button>
            </div>
          </form>

          {/* Blocked Accounts Panel */}
          <div className="lg:col-span-5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#131317] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Blocked Accounts
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Blocked threads stay hidden from your inbox.
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                {blockedUsers.length}
              </span>
            </div>

            {blockedUsers.length === 0 ? (
              <div className="py-12 px-5 text-center bg-white dark:bg-[#101014] space-y-2">
                <UserX size={20} className="mx-auto text-zinc-400" />
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  No blocked accounts
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-[30ch] mx-auto">
                  Block suspicious accounts inside Messages or Profiles to stop contact immediately.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 bg-white dark:bg-[#101014]">
                {blockedUsers.map((entry) => (
                  <div key={entry.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums truncate">
                        {new Date(entry.blockedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(entry.id)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface ScammerBewareModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: ScammerBewareTab;
  initialTarget?: ScammerBewareTarget | null;
  defaultRole?: 'founder' | 'investor';
  currentUserId?: string | null;
  onUserBlocked?: (targetId: string) => void;
  onUserUnblocked?: (targetId: string) => void;
}

export const ScammerBewareModal: React.FC<ScammerBewareModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'guide',
  initialTarget = null,
  defaultRole = 'founder',
  currentUserId = null,
  onUserBlocked,
  onUserUnblocked,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-5">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-950/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="scammer-beware-modal-title"
            className="relative z-10 w-full max-w-4xl max-h-[90dvh] bg-white dark:bg-[#0E0E11] border border-zinc-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 sm:px-6 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-4 shrink-0 bg-[#FAFAFB] dark:bg-[#131317]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-500/12 text-amber-600 dark:text-[#EAB308] border border-amber-500/20 flex items-center justify-center shrink-0">
                  <ShieldAlert size={18} />
                </div>
                <div className="min-w-0">
                  <h2
                    id="scammer-beware-modal-title"
                    className="text-base sm:text-lg font-bold tracking-[-0.02em] text-zinc-950 dark:text-white truncate"
                  >
                    Scammer Beware
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    Verify counterparties and report suspicious activity immediately.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Scammer Beware"
                className="w-10 h-10 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <ScammerBewareWorkspace
                initialTab={initialTab}
                initialTarget={initialTarget}
                defaultRole={defaultRole}
                currentUserId={currentUserId}
                onUserBlocked={onUserBlocked}
                onUserUnblocked={onUserUnblocked}
                compact
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
