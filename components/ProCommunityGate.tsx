import React, { useEffect, useState } from 'react';
import {
  Lock,
  Unlock,
  ArrowRight,
  Loader2,
  ArrowLeft,
  Hash,
  Compass,
  Radio,
  Heart,
  MessageCircle,
  Bookmark,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

interface ProCommunityGateProps {
  onUpgradeToPro?: () => void;
  onStartFreeTrial?: () => void;
  hasUsedTrial?: boolean;
  isProcessing?: boolean;
  onBackToDashboard?: () => void;
}

const PREVIEW_TOPICS = [
  { name: 'Fundraising', count: 48 },
  { name: 'ProductLaunch', count: 31 },
  { name: 'WarmIntros', count: 24 },
  { name: 'EnterpriseAI', count: 19 },
  { name: 'UnitEconomics', count: 15 },
];

const PREVIEW_POSTS = [
  {
    id: 'p1',
    initials: 'MK',
    author: 'Maya K.',
    role: 'Founder · Seed',
    time: '2h',
    tag: '#Fundraising',
    lines: [
      'Closed our first institutional lead check after simplifying our metrics slide down to net dollar retention and payback window.',
      'Happy to share the 9-slide teardown with anyone preparing for Q1 partner meetings.',
    ],
    likes: 42,
    comments: 14,
    hasImage: true,
  },
  {
    id: 'p2',
    initials: 'DR',
    author: 'Devon R.',
    role: 'Angel Investor',
    time: '5h',
    tag: '#WarmIntros',
    lines: [
      'Reviewing B2B workflow automation and fintech infrastructure decks this week. Looking for technical founding teams with early design partners.',
    ],
    likes: 31,
    comments: 19,
    hasImage: false,
  },
  {
    id: 'p3',
    initials: 'SL',
    author: 'Sora L.',
    role: 'Founder · Series A',
    time: '9h',
    tag: '#UnitEconomics',
    lines: [
      'Moved enterprise onboarding from 3 weeks down to 4 days by automating workspace provisioning directly after contract signature.',
    ],
    likes: 27,
    comments: 8,
    hasImage: false,
  },
];

export const ProCommunityGate: React.FC<ProCommunityGateProps> = ({
  onUpgradeToPro,
  onStartFreeTrial,
  hasUsedTrial = false,
  isProcessing = false,
  onBackToDashboard,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isUnlockedPreview, setIsUnlockedPreview] = useState(false);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const interval = setInterval(() => {
      setIsUnlockedPreview((prev) => !prev);
    }, 2600);
    return () => clearInterval(interval);
  }, [shouldReduceMotion]);

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden bg-[#F7F7F8] dark:bg-[#09090B]">
      {/* Blurred Community Layout Backdrop */}
      <motion.div
        aria-hidden="true"
        initial={shouldReduceMotion ? false : { opacity: 0.4, scale: 1.04 }}
        animate={{ opacity: 0.85, scale: 1.015 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none select-none blur-[7px] sm:blur-[8px] dark:opacity-75"
      >
        <div className="flex justify-center items-start w-full max-w-full min-h-screen gap-x-6 lg:gap-x-8 px-0 sm:px-4">
          {/* Left Sidebar Mirror: The Collective & Topics */}
          <aside className="hidden lg:flex flex-col w-[264px] xl:w-[280px] shrink-0 pt-5 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-[0.06em] font-medium text-zinc-500 dark:text-zinc-400">
                  The Collective
                </span>
                <ShieldCheck className="w-3.5 h-3.5 text-[#EAB308]" />
              </div>
              <h3 className="font-semibold text-[16px] text-zinc-950 dark:text-white leading-snug">
                ConnectUp Fellowship
              </h3>
              <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                A high-conviction alliance of founders, angels, and operators building together.
              </p>
              <div className="w-full py-2 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 text-xs font-medium text-center">
                Founder Covenant
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
              <div className="flex items-center gap-1.5 px-1">
                <Hash className="w-3.5 h-3.5 text-zinc-400" />
                <h4 className="font-semibold text-xs uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                  Topics
                </h4>
              </div>
              <div className="space-y-1">
                <div className="w-full px-2.5 py-2 rounded-lg text-[13px] bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 font-medium flex items-center justify-between">
                  <span>All Topics</span>
                  <span className="text-[11px] font-mono tabular-nums opacity-70">137</span>
                </div>
                {PREVIEW_TOPICS.map((topic) => (
                  <div
                    key={topic.name}
                    className="w-full px-2.5 py-1.5 rounded-lg text-[13px] text-zinc-600 dark:text-zinc-400 flex items-center justify-between"
                  >
                    <span>#{topic.name}</span>
                    <span className="text-[11px] font-mono tabular-nums opacity-60">{topic.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Center Feed Mirror */}
          <div className="w-full max-w-[700px] xl:max-w-[740px] flex flex-col bg-white dark:bg-[#111114] min-h-screen border-x border-zinc-200/80 dark:border-zinc-800/80">
            {/* Top Header */}
            <div className="border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="px-5 py-3 flex items-center justify-between">
                <div className="text-[19px] font-bold tracking-[-0.025em] text-zinc-950 dark:text-white">
                  Community
                </div>
              </div>
              <div className="px-5 py-2 border-t border-zinc-200/60 dark:border-zinc-800/60 flex items-center justify-between gap-3">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                  <div className="px-3 py-1 rounded-md text-xs font-medium bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5" />
                    <span>Posts</span>
                  </div>
                  <div className="px-3 py-1 rounded-md text-xs font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" />
                    <span>Town Hall Boards</span>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <span className="text-zinc-950 dark:text-white">All</span>
                  <span>Following</span>
                  <span>Saved</span>
                </div>
              </div>
            </div>

            {/* Quick Composer Mirror */}
            <div className="p-5 border-b border-zinc-200/70 dark:border-zinc-800/80 bg-[#FAFAFB]/70 dark:bg-[#0D0D10]/60">
              <div className="flex gap-3">
                <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                <div className="flex-1 space-y-3">
                  <div className="h-10 rounded-lg bg-zinc-100/80 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800/70" />
                  <div className="flex justify-end">
                    <div className="h-8 w-24 rounded-lg bg-[#EAB308]/80" />
                  </div>
                </div>
              </div>
            </div>

            {/* Blurred Community Feed Cards */}
            <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {PREVIEW_POSTS.map((post) => (
                <article key={post.id} className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-700 dark:text-zinc-200">
                        {post.initials}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-zinc-950 dark:text-white">{post.author}</span>
                          <span className="text-zinc-400">·</span>
                          <span className="text-zinc-500 dark:text-zinc-400">{post.role}</span>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {post.time} · {post.tag}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-[14px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    {post.lines.map((line, idx) => (
                      <p key={idx}>{line}</p>
                    ))}
                  </div>

                  {post.hasImage && (
                    <div className="h-44 rounded-xl bg-gradient-to-br from-zinc-200/90 via-amber-100/60 to-zinc-300/80 dark:from-zinc-800 dark:via-zinc-800/80 dark:to-amber-950/30 border border-zinc-200/80 dark:border-zinc-800" />
                  )}

                  <div className="flex items-center gap-6 pt-1 text-xs text-zinc-400 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5" />
                      {post.likes}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      {post.comments}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right Sidebar Mirror: Community Spotlight */}
          <aside className="hidden lg:flex flex-col w-[320px] xl:w-[360px] shrink-0 pt-5 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-[0.06em] font-medium text-zinc-500 dark:text-zinc-400">
                  Community Spotlight
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-[#EAB308]" />
              </div>
              <div className="space-y-3">
                <div className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Daily Founder Provocation
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  What single customer insight changed your product roadmap this quarter?
                </p>
                <div className="h-20 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800" />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                Active Fellows Online
              </div>
              <div className="space-y-2.5">
                {['Amina T. · Fintech', 'Lucas V. · Climate', 'Nadia P. · SaaS'].map((member) => (
                  <div key={member} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                    <div className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">{member}</div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </motion.div>

      {/* Subtle Frost Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-white/40 dark:bg-[#09090B]/55 backdrop-blur-[2px]"
      />

      {/* Centered Pro Unlock Prompt Overlay */}
      <div className="relative z-10 min-h-[calc(100vh-4rem)] w-full flex items-center justify-center px-5 py-12">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[540px] rounded-2xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white/95 dark:bg-[#121216]/95 backdrop-blur-xl p-6 sm:p-8 space-y-6 shadow-[0_24px_64px_rgba(0,0,0,0.14)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {/* Animated Lock-to-Pro Unlock Emblem */}
                <div className="relative w-9 h-9 rounded-xl bg-amber-500/12 border border-[#EAB308]/30 flex items-center justify-center text-amber-700 dark:text-[#EAB308] shrink-0 overflow-hidden">
                  {!shouldReduceMotion && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [0.95, 1.35, 0.95], opacity: [0.45, 0, 0.45] }}
                      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-0 rounded-xl border border-[#EAB308]"
                    />
                  )}
                  <AnimatePresence mode="wait">
                    {isUnlockedPreview ? (
                      <motion.span
                        key="unlock"
                        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.75, rotate: -12 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.75, rotate: 12 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <Unlock size={16} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="lock"
                        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.75 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.75 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <Lock size={16} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>

                <div className="text-xs font-mono font-medium text-amber-700 dark:text-[#EAB308]">
                  Pro Members Only
                </div>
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

            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-zinc-950 dark:text-white leading-snug [text-wrap:balance]">
                Unlock the ConnectUp Community
              </h1>

              <p className="text-[13.5px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Read and publish founder dispatches, join live Town Hall boards, and message verified members directly with Pro Connect.
              </p>
            </div>

            {/* Interactive Blur-to-Unlocked Upgrade Preview Strip */}
            <div className="border-y border-zinc-200/80 dark:border-zinc-800/80 py-3.5 space-y-2.5 overflow-hidden">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-zinc-500 dark:text-zinc-400">
                  Community access preview
                </span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={isUnlockedPreview ? 'pro-state' : 'free-state'}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isUnlockedPreview
                        ? 'text-amber-700 dark:text-[#EAB308]'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {isUnlockedPreview ? (
                      <>
                        <Sparkles size={11} />
                        <span>Pro Connect Unlocked</span>
                      </>
                    ) : (
                      <>
                        <Lock size={11} />
                        <span>Blurred on Free</span>
                      </>
                    )}
                  </motion.span>
                </AnimatePresence>
              </div>

              <div className="relative flex items-center justify-between gap-3 py-1">
                <motion.div
                  animate={{
                    filter: isUnlockedPreview || shouldReduceMotion ? 'blur(0px)' : 'blur(4px)',
                    opacity: isUnlockedPreview || shouldReduceMotion ? 1 : 0.65,
                  }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <div className="w-7 h-7 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center text-[10px] font-bold shrink-0">
                    MK
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                      9-slide Seed teardown &amp; investor warm intros
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                      Posts · Town Hall · Unlimited Chat
                    </div>
                  </div>
                </motion.div>

                <motion.span
                  animate={{
                    scale: isUnlockedPreview ? 1 : 0.9,
                    opacity: isUnlockedPreview ? 1 : 0.35,
                  }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="w-6 h-6 rounded-full bg-[#EAB308]/15 text-amber-700 dark:text-[#EAB308] flex items-center justify-center shrink-0"
                >
                  <Check size={13} strokeWidth={2.5} />
                </motion.span>
              </div>

              {/* GPU-only Progress Sweep Bar */}
              <div className="h-[2px] w-full bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                <motion.div
                  animate={{
                    scaleX: isUnlockedPreview || shouldReduceMotion ? 1 : 0.28,
                    opacity: isUnlockedPreview || shouldReduceMotion ? 1 : 0.55,
                  }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full w-full origin-left bg-[#EAB308]"
                />
              </div>
            </div>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {onUpgradeToPro && (
              <motion.button
                type="button"
                onClick={onUpgradeToPro}
                disabled={isProcessing}
                whileHover={shouldReduceMotion ? undefined : { y: -1 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                className="group relative overflow-hidden flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#EAB308] hover:bg-amber-400 text-zinc-950 font-semibold text-xs sm:text-[13px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {!shouldReduceMotion && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ x: ['-130%', '240%'] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      repeatDelay: 1.4,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent skew-x-[-18deg]"
                  />
                )}
                <span className="relative z-10">Upgrade to Pro ($5/mo or $29/yr)</span>
                <motion.span
                  aria-hidden="true"
                  animate={shouldReduceMotion ? undefined : { x: [0, 3, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="relative z-10 inline-flex"
                >
                  <ArrowRight size={14} />
                </motion.span>
              </motion.button>
            )}

            {!hasUsedTrial && onStartFreeTrial && (
              <button
                type="button"
                onClick={onStartFreeTrial}
                disabled={isProcessing}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#191920] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-950 dark:text-white font-semibold text-xs sm:text-[13px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 active:scale-[0.99]"
              >
                {isProcessing ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Activating...</span>
                  </>
                ) : (
                  <span>Start 7-Day Free Trial</span>
                )}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
