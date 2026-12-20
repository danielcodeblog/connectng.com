import React from 'react';
import { Lock, ArrowRight, Users, MessageSquare, Radio, Sparkles, Loader2, ArrowLeft } from 'lucide-react';

interface ProCommunityGateProps {
  onUpgradeToPro?: () => void;
  onStartFreeTrial?: () => void;
  hasUsedTrial?: boolean;
  isProcessing?: boolean;
  onBackToDashboard?: () => void;
}

export const ProCommunityGate: React.FC<ProCommunityGateProps> = ({
  onUpgradeToPro,
  onStartFreeTrial,
  hasUsedTrial = false,
  isProcessing = false,
  onBackToDashboard,
}) => {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-white dark:bg-[#0B0B0E] flex items-center justify-center px-5 py-12 sm:py-16">
      <div className="w-full max-w-[780px] rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-[#FAFAFB] dark:bg-[#121216] p-6 sm:p-10 space-y-8 shadow-[0_12px_40px_rgba(0,0,0,0.04)] dark:shadow-[0_16px_48px_rgba(0,0,0,0.35)]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-medium text-amber-600 dark:text-[#EAB308]">
              <Lock size={14} className="shrink-0" />
              <span>Pro Membership Required</span>
            </div>

            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft size={14} />
                <span>Dashboard</span>
              </button>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-zinc-950 dark:text-white leading-tight">
            ConnectUp Community is exclusive to Pro members
          </h1>

          <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
            Upgrade to Pro Connect to read and publish dispatches, join live Town Hall boards, and connect directly with verified founders and investors across the ecosystem.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#17171D] p-5 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-[#EAB308] flex items-center justify-center">
              <MessageSquare size={17} />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Founder &amp; Investor Posts
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Share traction updates, ask tactical questions, and reply to member dispatches.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#17171D] p-5 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-[#EAB308] flex items-center justify-center">
              <Radio size={17} />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Town Hall Boards
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Join structured Q&amp;A boards and topic channels hosted for active members.
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#17171D] p-5 space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-[#EAB308] flex items-center justify-center">
              <Users size={17} />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Direct Member Intros
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Follow peers, bookmark discussions, and start direct threads from any post.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {onUpgradeToPro && (
            <button
              type="button"
              onClick={onUpgradeToPro}
              disabled={isProcessing}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#EAB308] hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 active:scale-[0.99]"
            >
              <span>Upgrade to Pro ($5/mo or $29/yr)</span>
              <ArrowRight size={15} />
            </button>
          )}

          {!hasUsedTrial && onStartFreeTrial && (
            <button
              type="button"
              onClick={onStartFreeTrial}
              disabled={isProcessing}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#18181F] hover:border-[#EAB308] text-zinc-950 dark:text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 active:scale-[0.99]"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Activating Trial...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} className="text-[#EAB308]" />
                  <span>Start 7-Day Free Trial</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
