import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { 
  X, FileText, RefreshCcw, RotateCcw, Check, MessageCircle, User, Flag, Volume2, VolumeX, AlertTriangle,
  Globe, ExternalLink, Award
} from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useTransform, useSpring, animate, MotionValue } from 'motion/react';
import { StorageService } from '../services/storageService';
import { Startup } from '../types';
import { VideoPlayer } from './VideoPlayer';
import { CircleLoader } from './CircleLoader';
import CommunityFeed from './communityfeed';
import UserProfileView from './UserProfileView';
import { getCompanyLogo } from './CompanyLogos';
import { ConnectUpIcon } from './ui/ConnectUpLogo';
import { safeHttpUrl } from '../lib/urlSafety';
import { SCAM_REPORT_CATEGORIES, ScamReportCategory } from '../lib/scamProtection';

interface SwipeDeckProps {
  onMatch?: (startup: Startup) => void;
  userProfile?: { name?: string, avatarUrl?: string, title?: string, email?: string, plan?: string };
  onNavigateToSubscription?: () => void;
}

let swipeDeckCache: { userKey: string; cards: Startup[]; loaded: boolean } | null = null;
export const clearSwipeDeckCache = () => {
  swipeDeckCache = null;
};

// Main discovery swipe interface for investors
const SwipeDeck: React.FC<SwipeDeckProps> = React.memo(({ onMatch, userProfile, onNavigateToSubscription }) => {
  const userKey = (userProfile?.email || '').trim().toLowerCase() || '__default__';
  const hasCachedDeck = Boolean(swipeDeckCache && swipeDeckCache.loaded && (swipeDeckCache.userKey === userKey || userKey === '__default__'));
  const [activeTab, setActiveTab] = useState<'discover' | 'community'>('discover');
  const [cards, setCards] = useState<Startup[]>(() => (hasCachedDeck && swipeDeckCache ? swipeDeckCache.cards : []));
  const [currentInfoOpen, setCurrentInfoOpen] = useState(false);
  const [memoCard, setMemoCard] = useState<Startup | null>(null); 
  const [reportCard, setReportCard] = useState<Startup | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportCategory, setReportCategory] = useState<ScamReportCategory>('fake_traction_or_metrics');
  const [reportNotice, setReportNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMode, setRefreshMode] = useState<'check' | 'replay' | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<{ type: 'empty' | 'error'; text: string } | null>(null);
  const [sessionStats, setSessionStats] = useState<{ reviewed: number; connected: number }>({ reviewed: 0, connected: 0 });
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(hasCachedDeck);
  const [matchedStartup, setMatchedStartup] = useState<Startup | null>(null);
  const [isSwiping, setIsSwiping] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const topCardX = useMotionValue(0);
  const topCardY = useMotionValue(0);
  const topCardId = cards[cards.length - 1]?.id;
  const deckStageRef = useRef<HTMLDivElement>(null);
  const swipeTriggerRef = useRef<((dir: 'left' | 'right', vx?: number) => void) | null>(null);
  const refreshDataRef = useRef<((resetSwipes?: boolean, isUserAction?: boolean) => Promise<void>) | null>(null);
  const wheelAccumXRef = useRef(0);
  const wheelResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelCooldownRef = useRef<{ active: boolean; committedAt: number; lastEventAt: number; lastAbsDelta: number }>({
    active: false,
    committedAt: 0,
    lastEventAt: 0,
    lastAbsDelta: 0
  });

  useLayoutEffect(() => {
    topCardX.jump(0);
    topCardY.jump(0);
    wheelAccumXRef.current = 0;
    if (wheelResetTimerRef.current) {
      clearTimeout(wheelResetTimerRef.current);
      wheelResetTimerRef.current = null;
    }
  }, [topCardId, topCardX, topCardY]);

  const hasActiveOverlay = Boolean(
    matchedStartup || currentInfoOpen || reportCard || selectedProfileId || activeTab !== 'discover' || isRefreshing
  );

  // Laptop keyboard shortcuts (Left = Pass, Right = Connect, R = Check for new when empty)
  useEffect(() => {
    if (hasActiveOverlay) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (cards.length === 0) {
        if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          void refreshDataRef.current?.(false, true);
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        swipeTriggerRef.current?.('left', -3000);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        swipeTriggerRef.current?.('right', 3000);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasActiveOverlay, cards.length]);

  // Laptop two-finger trackpad horizontal swipe
  useEffect(() => {
    const stageEl = deckStageRef.current;
    if (!stageEl || hasActiveOverlay || cards.length === 0) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.1 || Math.abs(e.deltaX) < 1) {
        return;
      }
      e.preventDefault();

      const now = performance.now();
      const absDelta = Math.abs(e.deltaX);
      const cooldown = wheelCooldownRef.current;

      if (cooldown.active) {
        const gapSinceLast = now - cooldown.lastEventAt;
        const elapsedSinceCommit = now - cooldown.committedAt;
        const isFreshStrongGesture =
          elapsedSinceCommit > 240 && absDelta > cooldown.lastAbsDelta * 1.85 + 8;

        if (gapSinceLast > 115 || elapsedSinceCommit > 750 || isFreshStrongGesture) {
          cooldown.active = false;
        } else {
          cooldown.lastEventAt = now;
          cooldown.lastAbsDelta = absDelta;
          return;
        }
      }

      if (wheelResetTimerRef.current) {
        clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }

      topCardX.stop();
      topCardY.stop();
      const nextX = Math.max(-460, Math.min(460, wheelAccumXRef.current - e.deltaX * 1.35));
      wheelAccumXRef.current = nextX;
      topCardX.set(nextX);
      topCardY.set(Math.min(Math.abs(nextX) * 0.06, 18));

      const shouldCommit =
        Math.abs(nextX) >= 72 || (absDelta >= 28 && Math.abs(nextX) >= 22);

      if (shouldCommit) {
        const dir: 'left' | 'right' = nextX > 0 ? 'right' : 'left';
        wheelAccumXRef.current = 0;
        cooldown.active = true;
        cooldown.committedAt = now;
        cooldown.lastEventAt = now;
        cooldown.lastAbsDelta = absDelta;
        swipeTriggerRef.current?.(dir, dir === 'right' ? 3200 : -3200);
        return;
      }

      wheelResetTimerRef.current = setTimeout(() => {
        wheelAccumXRef.current = 0;
        animate(topCardX, 0, { type: 'spring', stiffness: 620, damping: 34, mass: 0.55 });
        animate(topCardY, 0, { type: 'spring', stiffness: 620, damping: 34, mass: 0.55 });
      }, 110);
    };

    stageEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      stageEl.removeEventListener('wheel', handleWheel);
      if (wheelResetTimerRef.current) {
        clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
    };
  }, [hasActiveOverlay, cards.length, topCardX, topCardY]);

  // Initial Load (skip re-fetching and showing Curating/Matching when deck is already cached for this user)
  useEffect(() => {
    if (swipeDeckCache?.loaded && (swipeDeckCache.userKey === userKey || userKey === '__default__')) {
      if (userKey !== '__default__' && swipeDeckCache.userKey === '__default__') {
        swipeDeckCache.userKey = userKey;
      }
      setCards(swipeDeckCache.cards);
      setHasLoadedOnce(true);
      return;
    }
    if (swipeDeckCache?.loaded && swipeDeckCache.userKey === '__default__' && userKey !== '__default__') {
      swipeDeckCache.userKey = userKey;
      setCards(swipeDeckCache.cards);
      setHasLoadedOnce(true);
      return;
    }
    refreshData(false);
  }, [userKey]);

  const refreshData = useCallback(async (resetSwipes = false, isUserAction = false) => {
    const startedAt = Date.now();
    setIsRefreshing(true);
    setRefreshMode(resetSwipes ? 'replay' : 'check');
    setRefreshNotice(null);

    try {
      if (resetSwipes) {
        await StorageService.resetSwipes();
      }
      const data = await StorageService.getStartups();

      if (isUserAction) {
        const elapsed = Date.now() - startedAt;
        const minSpinMs = 360;
        if (elapsed < minSpinMs) {
          await new Promise((resolve) => setTimeout(resolve, minSpinMs - elapsed));
        }
      }

      swipeDeckCache = { userKey, cards: data, loaded: true };
      topCardX.jump(0);
      topCardY.jump(0);
      setCards(data);
      setHasLoadedOnce(true);

      if (resetSwipes) {
        setSessionStats({ reviewed: 0, connected: 0 });
      }

      if (isUserAction && data.length === 0) {
        const timeLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        setRefreshNotice({
          type: 'empty',
          text: resetSwipes
            ? `No startups available yet · Checked ${timeLabel}`
            : `No new startups yet · Checked ${timeLabel}`,
        });
      }
    } catch {
      setRefreshNotice({
        type: 'error',
        text: 'Could not refresh right now. Check your connection and try again.',
      });
    } finally {
      setIsRefreshing(false);
      setRefreshMode(null);
    }
  }, [userKey, topCardX, topCardY]);

  refreshDataRef.current = refreshData;

  const handleSwipe = useCallback((direction: 'left' | 'right', startup: Startup) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(direction === 'right' ? 20 : 10);
    }

    StorageService.processSwipe(startup.id, direction);

    setSessionStats((prev) => ({
      reviewed: prev.reviewed + 1,
      connected: prev.connected + (direction === 'right' ? 1 : 0),
    }));
    setRefreshNotice(null);
    
    if (direction === 'right') {
      // Automatically register the connection in the background
      StorageService.ensureConnection(startup.id).catch(() => {});
      setMatchedStartup(startup);
    }

    setIsSwiping(false);
    setCards(prev => {
      const next = prev.filter(c => c.id !== startup.id);
      if (swipeDeckCache) {
        swipeDeckCache = { ...swipeDeckCache, cards: next };
      }
      return next;
    });
    setIsMuted(true);
  }, []);

  const handleOpenMemo = (card: Startup) => {
    setMemoCard(card);
    setCurrentInfoOpen(true);
  };

  const handleCloseMemo = () => {
    setCurrentInfoOpen(false);
    setTimeout(() => setMemoCard(null), 300);
  };

  const handleSendMessage = () => {
    if (matchedStartup && onMatch) onMatch(matchedStartup);
    setMatchedStartup(null);
  };

  const handleOpenReport = (card: Startup) => {
    setReportCard(card);
    setReportReason('');
    setReportCategory('fake_traction_or_metrics');
    setReportNotice(null);
  };

  const handleCancelReport = () => {
    setReportCard(null);
    setReportReason('');
    setReportNotice(null);
  };

  const handleSubmitReport = async () => {
    if (!reportCard || !reportReason.trim()) return;
    setIsSubmittingReport(true);
    setReportNotice(null);
    const res = await StorageService.submitScamReport({
      category: reportCategory,
      targetType: 'startup',
      targetUserId: reportCard.id,
      targetId: reportCard.id,
      targetLabel: reportCard.name,
      details: reportReason.trim(),
      alsoBlock: false,
    });
    setIsSubmittingReport(false);
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== reportCard.id));
      setReportCard(null);
      setReportReason('');
      setReportNotice({ type: 'success', text: 'Report sent to Trust & Safety.' });
      setTimeout(() => setReportNotice(null), 4000);
    } else {
      setReportNotice({ type: 'error', text: res.error || 'Failed to submit report. Please try again.' });
    }
  };

  return (
    <div className="h-full w-full bg-white dark:bg-[#0D0D0F] flex flex-col font-sans relative overflow-hidden overscroll-none">

      {activeTab === 'community' ? (
        <div className="flex-1 overflow-hidden pt-24 pb-32 bg-transparent overscroll-none">
          <div className="max-w-4xl mx-auto h-full">
            <CommunityFeed 
              userProfile={userProfile} 
              onMessage={(authorId) => {
                StorageService.ensureConnection(authorId).then(chatId => {
                  if (chatId && onMatch) {
                    onMatch({ id: authorId, name: 'User' } as any); 
                  }
                });
              }} 
              onViewProfile={setSelectedProfileId}
              onUpgradeToPro={onNavigateToSubscription}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 relative w-full h-full bg-transparent md:bg-zinc-950 overflow-hidden md:p-3 md:pb-24 lg:p-4">
          {isRefreshing && !hasLoadedOnce && (
            <div className="absolute inset-0 flex flex-col items-center justify-center z-50 p-8 text-center bg-white dark:bg-[#0D0D0F]">
              <CircleLoader size="lg" />
              <p className="text-sm font-semibold text-zinc-900 mt-4 font-display">Curating startups...</p>
              <p className="text-xs text-zinc-500 mt-1">Finding matching investment opportunities</p>
            </div>
          )}

          {cards.length === 0 && hasLoadedOnce && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 flex flex-col items-center justify-center z-10 px-6 text-center"
            >
              <div className="w-full max-w-sm flex flex-col items-center">
                {/* Tactile miniature deck silhouette echoing the swipe stack */}
                <div className="relative w-28 h-32 mb-7 flex items-center justify-center" aria-hidden="true">
                  <div
                    className={`absolute inset-x-3 inset-y-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 md:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 md:bg-zinc-900/70 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isRefreshing ? '-rotate-12 -translate-x-2 opacity-60' : '-rotate-8 -translate-x-1.5'
                    }`}
                  />
                  <div
                    className={`absolute inset-x-3 inset-y-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 md:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/90 md:bg-zinc-900/90 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isRefreshing ? 'rotate-12 translate-x-2 opacity-60' : 'rotate-7 translate-x-1.5'
                    }`}
                  />
                  <div className="relative w-22 h-28 rounded-2xl border border-zinc-200 dark:border-zinc-700/80 md:border-zinc-700/80 bg-white dark:bg-zinc-900 md:bg-zinc-900 shadow-[0_12px_32px_rgba(0,0,0,0.08)] md:shadow-[0_16px_40px_rgba(0,0,0,0.45)] flex items-center justify-center">
                    {isRefreshing ? (
                      <RefreshCcw className="w-6 h-6 text-brand-primary animate-spin" />
                    ) : (
                      <Check className="w-7 h-7 text-brand-primary stroke-[2.5]" />
                    )}
                  </div>
                </div>

                <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-[-0.025em] text-zinc-900 dark:text-white md:text-white leading-tight [text-wrap:balance]">
                  All caught up
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400 md:text-zinc-400 max-w-xs">
                  You&apos;ve reviewed every active startup in your deck. Check for newly listed pitches or replay past cards.
                </p>

                {sessionStats.reviewed > 0 && (
                  <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 md:text-zinc-400 tabular-nums">
                    {sessionStats.reviewed} reviewed this session
                    {sessionStats.connected > 0 && (
                      <>
                        <span aria-hidden="true" className="mx-2 text-zinc-300 dark:text-zinc-700 md:text-zinc-700">·</span>
                        <span>{sessionStats.connected} connected</span>
                      </>
                    )}
                  </p>
                )}

                {/* Dual refresh actions */}
                <div className="mt-7 w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={() => void refreshData(false, true)}
                    className="min-h-[44px] px-5 rounded-xl bg-brand-primary hover:bg-amber-400 text-zinc-950 text-sm font-semibold transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0D0D0F] md:focus-visible:ring-offset-zinc-950"
                  >
                    <RefreshCcw className={`w-4 h-4 ${refreshMode === 'check' ? 'animate-spin' : ''}`} />
                    <span>{refreshMode === 'check' ? 'Checking…' : 'Check for new'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRefreshing}
                    onClick={() => void refreshData(true, true)}
                    className="min-h-[44px] px-5 rounded-xl border border-zinc-200 dark:border-zinc-700/90 md:border-zinc-700/90 bg-white dark:bg-zinc-900 md:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 md:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-100 md:text-zinc-100 text-sm font-medium transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
                  >
                    <RotateCcw className={`w-4 h-4 ${refreshMode === 'replay' ? 'animate-spin' : ''}`} />
                    <span>{refreshMode === 'replay' ? 'Resetting…' : 'Replay deck'}</span>
                  </button>
                </div>

                {/* Live refresh feedback */}
                <div className="min-h-[24px] mt-4 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    {refreshNotice ? (
                      <motion.p
                        key={refreshNotice.text}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        role="status"
                        aria-live="polite"
                        className={`text-xs tabular-nums ${
                          refreshNotice.type === 'error'
                            ? 'text-red-600 dark:text-red-400 md:text-red-400'
                            : 'text-zinc-500 dark:text-zinc-400 md:text-zinc-400'
                        }`}
                      >
                        {refreshNotice.text}
                      </motion.p>
                    ) : (
                      <p className="hidden md:block text-xs text-zinc-500 select-none">
                        Press R to check for new startups
                      </p>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={deckStageRef} className="relative w-full h-full">
            <AnimatePresence>
              {cards.map((card, index) => {
                const isTop = index === cards.length - 1;
                const isSecond = index === cards.length - 2;
                if (!isTop && !isSecond) return null;
                
                return (
                  <SwipeCard 
                    key={card.id} 
                    card={card} 
                    isTop={isTop} 
                    isSecond={isSecond}
                    topCardX={topCardX}
                    topCardY={topCardY}
                    swipeTriggerRef={swipeTriggerRef}
                    isOverlayOpen={hasActiveOverlay}
                    isSwipingNext={isSwiping}
                    onSwiping={setIsSwiping}
                    isMuted={isMuted}
                    onToggleMute={() => setIsMuted(prev => !prev)}
                    onSwipe={(dir) => handleSwipe(dir, card)}
                    onOpenMemo={() => handleOpenMemo(card)}
                    onReport={() => handleOpenReport(card)}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* MATCH OVERLAY */}
      <AnimatePresence>
        {matchedStartup && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] bg-white flex flex-col items-center justify-center overflow-hidden"
          >
            <div className="absolute inset-0 opacity-40 blur-2xl scale-110">
              {matchedStartup.imageUrl && <img src={matchedStartup.imageUrl} className="w-full h-full object-cover" alt="" />}
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-white/95 via-zinc-50/80 to-zinc-50" />
            
            <div className="relative z-10 flex flex-col items-center w-full max-w-xl px-6 text-center">
              <motion.h2 
                initial={{ scale: 0.8, rotate: -10, opacity: 0 }}
                animate={{ scale: 1, rotate: -2, opacity: 1 }}
                className="text-6xl font-display font-black text-transparent bg-clip-text bg-gradient-to-br from-brand-primary via-zinc-800 to-brand-primary italic mb-12 drop-shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
              >
                IT'S A MATCH!
              </motion.h2>

              <div className="flex items-center justify-center mb-12 gap-4">
                <div className="w-24 h-24 rounded-full border-4 border-white shadow-2xl overflow-hidden bg-zinc-200">
                  {userProfile?.avatarUrl ? <img src={userProfile.avatarUrl} className="w-full h-full object-cover" /> : <User size={30} className="m-auto text-zinc-900" />}
                </div>
                <div className="w-12 h-12 bg-zinc-900 rounded-full flex items-center justify-center shadow-xl border-4 border-white">
                  <ConnectUpIcon size={26} />
                </div>
                <div className="w-24 h-24 rounded-full border-4 border-brand-primary shadow-2xl overflow-hidden bg-zinc-200">
                  {matchedStartup.founder?.avatarUrl ? (
                    <img src={matchedStartup.founder.avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <User size={30} className="m-auto text-zinc-900" />
                  )}
                </div>
              </div>

              <div className="mb-12">
                <h3 className="text-4xl font-display font-black text-zinc-900 mb-2 drop-shadow-md">{matchedStartup.name}</h3>
                <p className="text-zinc-600 font-medium text-sm tracking-wide">{matchedStartup.industry} • {matchedStartup.fundingStage}</p>
              </div>

              <div className="w-full space-y-3">
                <button onClick={handleSendMessage} className="w-full py-3 bg-zinc-900 text-white font-bold rounded-2xl flex items-center justify-center gap-2 hover:bg-zinc-800 transition-colors">
                   <MessageCircle size={20} /> Send Message
                </button>
                <button onClick={() => setMatchedStartup(null)} className="w-full py-3 bg-zinc-100 text-zinc-600 hover:bg-zinc-200 border border-zinc-200 font-bold rounded-2xl transition-colors">
                  Keep Swiping
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MEMO OVERLAY */}
      <AnimatePresence>
        {currentInfoOpen && memoCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseMemo}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 md:p-6"
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xl lg:max-w-2xl bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[85vh] md:max-h-[76vh]"
            >
              <div className="absolute top-4 right-4 z-[90]">
                <button onClick={handleCloseMemo} className="w-10 h-10 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-900 flex items-center justify-center transition-colors">
                  <X size={20} />
                </button>
              </div>

            <div className="flex-1 overflow-y-auto no-scrollbar">
              <div className="p-6 max-w-2xl mx-auto space-y-6">
                {/* Header & Bio */}
                <div className="bg-white border border-zinc-200 rounded-3xl p-6 text-zinc-900 shadow-xl">
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className="px-2.5 py-1 bg-zinc-100 text-zinc-700 rounded-lg text-xs font-bold uppercase">{memoCard.industry}</span>
                    <span className="px-2.5 py-1 bg-amber-400/20 text-amber-700 rounded-lg text-xs font-extrabold uppercase">{memoCard.fundingStage}</span>
                  </div>
                  <h2 className="text-3xl font-display font-extrabold mb-2 text-zinc-900">{memoCard.name}</h2>
                  <p className="text-amber-600 font-bold text-sm leading-relaxed mb-4">{memoCard.oneLiner}</p>
                  <p className="text-zinc-600 text-sm leading-relaxed whitespace-pre-wrap font-normal">{memoCard.description}</p>
                  
                  {/* Tags */}
                  {memoCard.tags && memoCard.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-zinc-100">
                      {memoCard.tags.map((tag, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-zinc-50 border border-zinc-200 text-zinc-600 rounded-md text-[11px] font-semibold">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Links (Website & Social) */}
                  {(safeHttpUrl(memoCard.websiteUrl) || safeHttpUrl(memoCard.socialMediaUrl || memoCard.social_media_url)) && (
                    <div className="mt-4 pt-4 border-t border-zinc-100 flex flex-wrap items-center gap-3">
                      {safeHttpUrl(memoCard.websiteUrl) && (
                        <a 
                          href={safeHttpUrl(memoCard.websiteUrl) || '#'} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold text-xs transition-colors"
                        >
                          <Globe size={13} className="text-amber-500" />
                          <span>Visit Website</span>
                          <ExternalLink size={11} className="opacity-60" />
                        </a>
                      )}
                      {safeHttpUrl(memoCard.socialMediaUrl || memoCard.social_media_url) && (
                        <a 
                          href={safeHttpUrl(memoCard.socialMediaUrl || memoCard.social_media_url) || '#'} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs transition-colors border border-amber-200/60"
                        >
                          <span>🌐 Social / Deck Link</span>
                          <ExternalLink size={11} className="opacity-60" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Key Financials & Valuation Traction Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
                    <div className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">Target Ask</div>
                    <div className="text-xl font-display font-black text-zinc-900">${memoCard.askAmount?.toLocaleString()}</div>
                  </div>
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
                    <div className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">Valuation Cap</div>
                    <div className="text-xl font-display font-black text-amber-600">
                      {memoCard.valuationCap ? `$${memoCard.valuationCap.toLocaleString()}` : 'Uncapped / Open'}
                    </div>
                  </div>
                  {memoCard.metrics?.mrr ? (
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
                      <div className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">Monthly Revenue</div>
                      <div className="text-xl font-display font-black text-emerald-600">${memoCard.metrics.mrr.toLocaleString()}/mo</div>
                    </div>
                  ) : null}
                  {memoCard.metrics?.users ? (
                    <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
                      <div className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider mb-1">Active Users</div>
                      <div className="text-xl font-display font-black text-blue-600">{memoCard.metrics.users.toLocaleString()}</div>
                    </div>
                  ) : null}
                </div>

                {/* Wins & Traction Milestones */}
                {memoCard.wins && memoCard.wins.length > 0 && (
                  <div className="bg-white border border-zinc-200 rounded-3xl p-6 shadow-xl">
                    <div className="flex items-center gap-2 text-xs font-black text-zinc-900 uppercase tracking-wider mb-3">
                      <Award size={15} className="text-amber-500" />
                      <span>Key Wins & Milestones</span>
                    </div>
                    <div className="space-y-2.5">
                      {memoCard.wins.map((win, idx) => (
                        <div key={idx} className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50/50 border border-amber-200/50 text-xs font-semibold text-zinc-800">
                          <span className="w-2 h-2 rounded-full bg-amber-500 mt-1 shrink-0" />
                          <span className="leading-relaxed">{win}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Funding History */}
                {memoCard.fundingHistory && memoCard.fundingHistory.length > 0 && (
                  <div className="bg-white border border-zinc-200 rounded-3xl p-6 shadow-xl">
                    <div className="text-xs font-black text-zinc-400 uppercase tracking-wider mb-4">Funding & Cap Table History</div>
                    <div className="space-y-3">
                      {memoCard.fundingHistory.map((round, idx) => (
                        <div key={idx} className="flex justify-between items-center border-b border-zinc-100 last:border-0 pb-3 last:pb-0">
                          <div>
                            <div className="font-extrabold text-zinc-900 text-sm">{round.round}</div>
                            <div className="text-xs text-zinc-500 font-medium">{round.investor}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-extrabold text-amber-600">{round.amount}</div>
                            <div className="text-[11px] text-zinc-400 font-medium">{round.date}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Team & Founder Directory Details */}
                <div className="space-y-3">
                  <h4 className="font-extrabold text-zinc-900 px-1 text-sm uppercase tracking-wider text-zinc-400">Directory Founder & Key Team</h4>
                  <div className="flex items-center gap-4 bg-white p-4 rounded-3xl border border-zinc-200 shadow-xl">
                    <img src={memoCard.founder.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80'} className="w-14 h-14 rounded-2xl object-cover border border-zinc-100 shadow-xs" />
                    <div>
                      <div className="font-extrabold text-zinc-900 text-base">{memoCard.founder.name}</div>
                      <div className="text-xs text-zinc-500 font-medium">{memoCard.founder.role} • {memoCard.founder.location || 'San Francisco, CA'}</div>
                    </div>
                  </div>

                  {memoCard.team && memoCard.team.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      {memoCard.team.map((member) => (
                        <div key={member.id} className="flex items-center gap-3 bg-zinc-50 p-3 rounded-2xl border border-zinc-200/80">
                          <img src={member.avatarUrl} className="w-10 h-10 rounded-xl object-cover" />
                          <div className="min-w-0">
                            <div className="font-bold text-zinc-900 text-xs truncate">{member.name}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{member.role}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REPORT MODAL */}
      <AnimatePresence>
        {reportCard && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[110] bg-zinc-950 flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="bg-white border border-zinc-200 rounded-[2.5rem] w-full max-w-sm p-8 flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.1)] relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-500 via-orange-500 to-red-500 opacity-90" />
              
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-500">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-display font-black tracking-tight text-zinc-900 leading-none">Scammer Beware</h3>
                  <p className="text-[11px] font-medium text-zinc-500 mt-1">Report suspicious startup or scam</p>
                </div>
              </div>
              
              <p className="text-[13px] font-medium text-zinc-500 leading-relaxed mb-4">
                Select what looks suspicious about <span className="text-zinc-900 font-bold">{reportCard.name}</span>. Confirmed fraud accounts are suspended.
              </p>

              <div className="grid grid-cols-2 gap-1.5 mb-4">
                {SCAM_REPORT_CATEGORIES.slice(0, 4).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setReportCategory(cat.id)}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold text-left border transition-colors cursor-pointer ${
                      reportCategory === cat.id
                        ? 'bg-red-50 border-red-300 text-red-700'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe details here (e.g. asks for upfront payment, fake metrics, phishing link)..."
                rows={3}
                className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-4 focus:ring-red-500/10 focus:border-red-500/30 transition-all min-h-[100px] mb-4 resize-none"
              />

              {reportNotice?.type === 'error' && (
                <p className="text-xs font-medium text-red-600 mb-3">{reportNotice.text}</p>
              )}

              <div className="flex items-center gap-3 w-full">
                <button 
                  onClick={handleCancelReport}
                  className="flex-1 h-12 rounded-2xl font-black text-xs uppercase tracking-widest pl-[0.1em] text-zinc-500 border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900 hover:bg-zinc-50 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSubmitReport}
                  disabled={!reportReason.trim() || isSubmittingReport}
                  className="flex-1 h-12 bg-red-500 text-white hover:bg-red-400 disabled:bg-zinc-200 disabled:text-zinc-400 rounded-2xl font-black text-xs uppercase tracking-widest pl-[0.1em] shadow-[0_8px_20px_rgba(239,68,68,0.15)] hover:shadow-[0_12px_28px_rgba(239,68,68,0.25)] disabled:shadow-none active:scale-[0.98] transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSubmittingReport ? (
                    <div className="flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  ) : 'Submit'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reportNotice?.type === 'success' && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-xl bg-zinc-950 text-white text-xs font-semibold shadow-lg border border-zinc-800 whitespace-nowrap"
          >
            {reportNotice.text}
          </motion.div>
        )}
      </AnimatePresence>

      {selectedProfileId && (
        <UserProfileView userId={selectedProfileId} onClose={() => setSelectedProfileId(null)} />
      )}
    </div>
  );
});

const SwipeCard = ({ 
  card, 
  isTop, 
  isSecond,
  topCardX,
  topCardY,
  swipeTriggerRef,
  isOverlayOpen = false,
  isSwipingNext,
  onSwiping,
  isMuted, 
  onToggleMute, 
  onSwipe, 
  onOpenMemo, 
  onReport 
}: { 
  card: Startup, 
  isTop: boolean, 
  isSecond?: boolean,
  topCardX: MotionValue<number>,
  topCardY: MotionValue<number>,
  swipeTriggerRef?: React.MutableRefObject<((dir: 'left' | 'right', vx?: number) => void) | null>,
  isOverlayOpen?: boolean,
  isSwipingNext?: boolean,
  onSwiping?: (swiping: boolean) => void,
  isMuted: boolean, 
  onToggleMute: () => void, 
  onSwipe: (dir: 'left' | 'right') => void, 
  onOpenMemo: () => void, 
  onReport: (card: Startup) => void 
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isPaused, setIsPaused] = useState(!isTop);
  const [hasSwiped, setHasSwiped] = useState(false);
  const [flashIcon, setFlashIcon] = useState<'play' | 'pause' | null>(null);
  const flashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardWidthRef = useRef(420);
  const hasSwipedRef = useRef(false);
  const crossedThresholdRef = useRef(false);
  const isDraggingMotion = useMotionValue(1);
  const dragScale = useSpring(isDraggingMotion, { stiffness: 640, damping: 34, mass: 0.4 });
  const grabTorque = useMotionValue(1);

  const activePointerRef = useRef<{
    id: number;
    type: string;
    startX: number;
    startY: number;
    startTime: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    torque: number;
    isHorizontalDrag: boolean;
  } | null>(null);

  const isTopRef = useRef(isTop);
  const isOverlayOpenRef = useRef(isOverlayOpen);
  const onSwipingRef = useRef(onSwiping);
  isTopRef.current = isTop;
  isOverlayOpenRef.current = isOverlayOpen;
  onSwipingRef.current = onSwiping;

  useEffect(() => {
    setIsPaused(!isTop);
    if (isTop) {
      hasSwipedRef.current = false;
      crossedThresholdRef.current = false;
      setHasSwiped(false);
      isDraggingMotion.set(1);
      grabTorque.set(1);
    }
  }, [isTop, isDraggingMotion, grabTorque]);

  const stopCardVideoImmediately = useCallback(() => {
    hasSwipedRef.current = true;
    setHasSwiped(true);
    setIsPaused(true);
    cardRef.current?.querySelectorAll('video').forEach((video) => {
      try {
        video.pause();
        video.muted = true;
      } catch {
        // Ignore
      }
    });
  }, []);

  const triggerFlash = (type: 'play' | 'pause') => {
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    setFlashIcon(type);
    flashTimeoutRef.current = setTimeout(() => setFlashIcon(null), 500);
  };

  // Organic tilt modulated subtly by vertical grab point
  const rotate = useTransform([topCardX, grabTorque], ([x, t]: number[]) => {
    const clamped = Math.max(-440, Math.min(440, x));
    return (clamped / 440) * 11.5 * t;
  });
  const topOpacity = useTransform(topCardX, [-780, -280, 0, 280, 780], [0, 1, 1, 1, 0]);
  
  const likeOpacity = useTransform(topCardX, [20, 95], [0, 1]);
  const likeScale = useTransform(topCardX, [20, 95], [0.82, 1.06]);
  const nopeOpacity = useTransform(topCardX, [-95, -20], [1, 0]);
  const nopeScale = useTransform(topCardX, [-95, -20], [1.06, 0.82]);

  const rightWashOpacity = useTransform(topCardX, [16, 130], [0, 0.14]);
  const leftWashOpacity = useTransform(topCardX, [-130, -16], [0.14, 0]);

  const dragDistance = useTransform([topCardX, topCardY], ([x, y]: number[]) => Math.hypot(x, y));
  const secondScale = useTransform(dragDistance, [0, 220], [0.95, 1]);
  const secondY = useTransform(dragDistance, [0, 220], [8, 0]);
  const secondOpacity = useTransform(dragDistance, [0, 220], [0.7, 1]);

  const getSwipeThreshold = useCallback((pointerType?: string) => {
    const width = cardWidthRef.current || cardRef.current?.offsetWidth || 420;
    if (pointerType === 'mouse') {
      return Math.min(Math.max(width * 0.11, 52), 78);
    }
    return Math.min(Math.max(width * 0.18, 56), 104);
  }, []);

  const commitCardSwipe = useCallback((direction: 'left' | 'right', velocityX = 0, velocityY = 0) => {
    if (hasSwipedRef.current || !isTopRef.current || isOverlayOpenRef.current) return;
    stopCardVideoImmediately();
    isDraggingMotion.set(1);
    onSwipingRef.current?.(false);

    const width = cardWidthRef.current || cardRef.current?.offsetWidth || 420;
    const currentX = topCardX.get();
    const currentY = topCardY.get();
    const exitDistance = Math.min(Math.max(width * 0.9 + 120, 560), 1080);
    const targetX = direction === 'right' ? exitDistance : -exitDistance;
    const remainingDist = Math.abs(targetX - currentX);
    const launchSpeed = Math.max(Math.abs(velocityX), 2800);
    const duration = Math.min(Math.max(remainingDist / launchSpeed, 0.12), 0.18);

    const projectedVy = Math.max(-120, Math.min(120, velocityY * 0.1));
    const targetY = currentY + projectedVy + 28;

    const animX = animate(topCardX, targetX, {
      type: 'tween',
      duration,
      ease: [0.16, 1, 0.3, 1],
      onComplete: () => {
        onSwipe(direction);
      }
    });
    const animY = animate(topCardY, targetY, {
      type: 'tween',
      duration,
      ease: [0.16, 1, 0.3, 1]
    });

    return () => {
      animX.stop();
      animY.stop();
    };
  }, [isDraggingMotion, onSwipe, stopCardVideoImmediately, topCardX, topCardY]);

  const commitCardSwipeRef = useRef(commitCardSwipe);
  commitCardSwipeRef.current = commitCardSwipe;

  useLayoutEffect(() => {
    if (!swipeTriggerRef) return;
    if (isTop) {
      const triggerFn = (dir: 'left' | 'right', vx = dir === 'right' ? 3000 : -3000) => {
        commitCardSwipeRef.current(dir, vx, 0);
      };
      swipeTriggerRef.current = triggerFn;
      return () => {
        if (swipeTriggerRef.current === triggerFn) {
          swipeTriggerRef.current = null;
        }
      };
    }
  }, [isTop, swipeTriggerRef]);

  const detachWindowListenersRef = useRef<(() => void) | null>(null);

  const finishPointerGesture = useCallback((ev?: PointerEvent, cancelled = false) => {
    const ptr = activePointerRef.current;
    if (!ptr) return;
    activePointerRef.current = null;

    detachWindowListenersRef.current?.();
    detachWindowListenersRef.current = null;

    try {
      if (cardRef.current?.hasPointerCapture(ptr.id)) {
        cardRef.current.releasePointerCapture(ptr.id);
      }
    } catch {
      // Ignore release errors
    }

    isDraggingMotion.set(1);
    onSwipingRef.current?.(false);

    if (hasSwipedRef.current) return;

    if (!ptr.isHorizontalDrag) {
      topCardX.jump(0);
      topCardY.jump(0);
      if (!cancelled && ev && isTopRef.current && !isOverlayOpenRef.current) {
        const elapsed = performance.now() - ptr.startTime;
        const dx = Math.abs(ev.clientX - ptr.startX);
        const dy = Math.abs(ev.clientY - ptr.startY);
        if (elapsed < 260 && dx < 8 && dy < 8) {
          setIsPaused(prev => {
            const next = !prev;
            triggerFlash(next ? 'pause' : 'play');
            return next;
          });
        }
      }
      return;
    }

    const offsetX = ev ? ev.clientX - ptr.startX : topCardX.get();
    const idleSinceLastMove = performance.now() - ptr.lastTime;
    const decayFactor = idleSinceLastMove > 85 ? Math.max(0, 1 - (idleSinceLastMove - 85) / 110) : 1;
    const velocityX = ptr.vx * decayFactor;
    const velocityY = ptr.vy * decayFactor;

    if (!cancelled && isTopRef.current && !isOverlayOpenRef.current) {
      const isMouse = ptr.type === 'mouse';
      const threshold = getSwipeThreshold(ptr.type);
      const flickSpeed = isMouse ? 170 : 260;
      const flickMinDist = isMouse ? 10 : 16;
      const whipSpeed = isMouse ? 340 : 520;
      const whipMinDist = isMouse ? 4 : 8;

      const isRightFlick = velocityX > flickSpeed && offsetX > flickMinDist;
      const isLeftFlick = velocityX < -flickSpeed && offsetX < -flickMinDist;
      const isFastWhipRight = velocityX > whipSpeed && offsetX > whipMinDist;
      const isFastWhipLeft = velocityX < -whipSpeed && offsetX < -whipMinDist;

      if (offsetX > threshold || isRightFlick || isFastWhipRight) {
        commitCardSwipeRef.current('right', velocityX, velocityY);
        return;
      }
      if (offsetX < -threshold || isLeftFlick || isFastWhipLeft) {
        commitCardSwipeRef.current('left', velocityX, velocityY);
        return;
      }
    }

    animate(topCardX, 0, {
      type: 'spring',
      stiffness: 620,
      damping: 34,
      mass: 0.55,
      velocity: cancelled ? 0 : velocityX
    });
    animate(topCardY, 0, {
      type: 'spring',
      stiffness: 620,
      damping: 34,
      mass: 0.55,
      velocity: cancelled ? 0 : velocityY * 0.35
    });
  }, [getSwipeThreshold, isDraggingMotion, topCardX, topCardY]);

  // Cancel any active drag cleanly if overlay opens or card stops being top
  useEffect(() => {
    if (!isTop || isOverlayOpen) {
      if (activePointerRef.current) {
        finishPointerGesture(undefined, true);
      }
      if (isOverlayOpen && !hasSwipedRef.current) {
        topCardX.jump(0);
        topCardY.jump(0);
      }
    }
  }, [isTop, isOverlayOpen, finishPointerGesture, topCardX, topCardY]);

  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    return () => {
      detachWindowListenersRef.current?.();
      detachWindowListenersRef.current = null;
      activePointerRef.current = null;
      if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
      cardEl?.querySelectorAll('video').forEach((video) => {
        try {
          video.pause();
          video.muted = true;
        } catch {
          // Ignore
        }
        queueMicrotask(() => {
          if (!video.isConnected) {
            try {
              video.pause();
              video.muted = true;
              video.removeAttribute('src');
              video.load();
            } catch {
              // Ignore
            }
          }
        });
      });
    };
  }, []);

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTop || hasSwipedRef.current || isOverlayOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select, [data-no-drag="true"]')) {
      return;
    }

    // Ignore secondary touches during an active single-finger swipe
    if (activePointerRef.current) {
      return;
    }

    topCardX.stop();
    topCardY.stop();

    // Subtle grab-point torque modulation (0.85 near center, up to 1.18 near top/bottom edges)
    const rect = cardRef.current?.getBoundingClientRect();
    cardWidthRef.current = rect?.width || cardRef.current?.offsetWidth || 420;
    let torque = 1;
    if (rect && rect.height > 0) {
      const normalizedY = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1 top .. +1 bottom
      torque = 1 - normalizedY * 0.16;
    }
    grabTorque.set(torque);

    const now = performance.now();
    activePointerRef.current = {
      id: e.pointerId,
      type: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      startTime: now,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: now,
      vx: 0,
      vy: 0,
      torque,
      isHorizontalDrag: false
    };

    const handleWindowMove = (ev: PointerEvent) => {
      const ptr = activePointerRef.current;
      if (!ptr || ev.pointerId !== ptr.id) return;

      if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
        finishPointerGesture(ev, true);
        return;
      }

      if (!isTopRef.current || hasSwipedRef.current || isOverlayOpenRef.current) {
        finishPointerGesture(ev, true);
        return;
      }

      const dx = ev.clientX - ptr.startX;
      const dy = ev.clientY - ptr.startY;
      const nowTime = performance.now();
      const dt = nowTime - ptr.lastTime;

      if (dt >= 4) {
        const instVx = ((ev.clientX - ptr.lastX) / dt) * 1000;
        const instVy = ((ev.clientY - ptr.lastY) / dt) * 1000;
        // EMA smoothing avoids 1-frame spikes while staying ultra-responsive to fast flicks
        ptr.vx = ptr.vx === 0 ? instVx : ptr.vx * 0.35 + instVx * 0.65;
        ptr.vy = ptr.vy === 0 ? instVy : ptr.vy * 0.35 + instVy * 0.65;
        ptr.lastX = ev.clientX;
        ptr.lastY = ev.clientY;
        ptr.lastTime = nowTime;
      }

      if (!ptr.isHorizontalDrag) {
        const activationPx = ptr.type === 'mouse' ? 2 : 5;
        if (Math.hypot(dx, dy) >= activationPx) {
          ptr.isHorizontalDrag = true;
          crossedThresholdRef.current = false;
          isDraggingMotion.set(1.015);
          onSwipingRef.current?.(true);
          try {
            cardRef.current?.setPointerCapture(ptr.id);
          } catch {
            // Ignore capture errors
          }
        } else {
          return;
        }
      }

      if (ptr.isHorizontalDrag) {
        const width = cardWidthRef.current || 420;
        const maxDrag = Math.max(width * 1.1, 460);
        const clampedX = Math.max(-maxDrag, Math.min(maxDrag, dx));
        const clampedY = Math.max(-96, Math.min(96, dy * 0.32));
        topCardX.set(clampedX);
        topCardY.set(clampedY);

        const threshold = getSwipeThreshold(ptr.type);
        const isPastThreshold = Math.abs(dx) >= threshold;
        if (isPastThreshold && !crossedThresholdRef.current) {
          crossedThresholdRef.current = true;
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(6);
          }
        } else if (!isPastThreshold && crossedThresholdRef.current) {
          crossedThresholdRef.current = false;
        }
      }
    };

    const handleWindowUp = (ev: PointerEvent) => {
      if (activePointerRef.current?.id === ev.pointerId) {
        finishPointerGesture(ev, false);
      }
    };

    const handleWindowCancel = (ev: PointerEvent) => {
      if (activePointerRef.current?.id === ev.pointerId) {
        finishPointerGesture(ev, true);
      }
    };

    const handleWindowBlur = () => {
      finishPointerGesture(undefined, true);
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('pointerup', handleWindowUp, { passive: true });
    window.addEventListener('pointercancel', handleWindowCancel, { passive: true });
    window.addEventListener('blur', handleWindowBlur);

    detachWindowListenersRef.current = () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('pointercancel', handleWindowCancel);
      window.removeEventListener('blur', handleWindowBlur);
    };
  };

  const isVideo = !!card.videoUrl && isTop;
  const shouldPlayVideo = isTop && !isPaused && !hasSwiped && !isOverlayOpen;

  return (
    <motion.div
      ref={cardRef}
      style={{ 
        x: isTop ? topCardX : 0, 
        y: isTop ? topCardY : secondY,
        rotate: isTop ? rotate : 0, 
        opacity: isTop ? topOpacity : secondOpacity,
        scale: isTop ? dragScale : secondScale,
        willChange: 'transform, opacity'
      }}
      onPointerDown={isTop && !isOverlayOpen ? handleCardPointerDown : undefined}
      className={`absolute inset-0 w-full h-full bg-zinc-950 overflow-hidden select-none [&_img]:[-webkit-user-drag:none] [&_img]:select-none shadow-lg md:rounded-[1.75rem] md:border md:border-white/10 md:shadow-2xl transform-gpu ${
        isTop && !isOverlayOpen ? 'cursor-grab active:cursor-grabbing touch-none z-20' : isTop ? 'pointer-events-none z-20' : 'pointer-events-none z-10'
      }`}
    >
      <div className="absolute inset-0 w-full h-full bg-zinc-950 overflow-hidden">
        {/* Wide TikTok Theater Ambient Backdrop (desktop/laptop wings) */}
        <div className="hidden md:block absolute inset-0 pointer-events-none overflow-hidden transform-gpu">
          {card.imageUrl ? (
            <img
              src={card.imageUrl}
              draggable={false}
              className="w-full h-full object-cover scale-110 blur-xl opacity-35 select-none transform-gpu"
              alt=""
            />
          ) : (
            <div className="w-full h-full bg-[radial-gradient(circle_at_center,rgba(39,39,42,0.7)_0%,rgba(9,9,11,0.98)_75%)]" />
          )}
          <div className="absolute inset-0 bg-black/45" />
        </div>

        {/* Centered 9:16 Portrait Video/Media Stage inside Wide Card */}
        <div className="relative z-10 w-full h-full md:[container-type:size] md:flex md:items-center md:justify-center">
          <div className="relative w-full h-full md:aspect-[9/16] md:w-[min(100cqw,calc(100cqh*9/16))] md:h-[min(100cqh,calc(100cqw*16/9))] md:bg-zinc-900 md:shadow-2xl overflow-hidden">
            {isVideo ? (
              <VideoPlayer 
                key={card.id} 
                src={card.videoUrl} 
                className="w-full h-full object-cover" 
                autoPlay={false} 
                playing={shouldPlayVideo}
                muted={isMuted} 
                loop 
                controls={true} 
                disableIntersectionObserver={true}
                preload="metadata"
                onPlayingChange={(isPlayingNow) => {
                  if (!hasSwiped && !isOverlayOpen) {
                    setIsPaused(!isPlayingNow);
                  }
                }}
              />
            ) : card.imageUrl ? (
              <img src={card.imageUrl} draggable={false} className="w-full h-full object-cover pointer-events-none select-none" alt="" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-zinc-950 to-black flex flex-col items-center justify-center p-8">
                <div className="w-24 h-24 rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center shadow-2xl p-4">
                  {getCompanyLogo(card.name, "w-14 h-14")}
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* Overlays */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-black/60 to-transparent pointer-events-none z-10" />
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-black via-black/45 to-transparent pointer-events-none z-10" />

        {/* Live Swipe Edge Tints */}
        {isTop && (
          <>
            <motion.div style={{ opacity: rightWashOpacity }} className="absolute inset-0 bg-brand-primary pointer-events-none z-20" />
            <motion.div style={{ opacity: leftWashOpacity }} className="absolute inset-0 bg-red-500 pointer-events-none z-20" />
          </>
        )}

        {/* Swipe Feedback */}
        {isTop && (
          <>
            <motion.div style={{ opacity: likeOpacity, scale: likeScale }} className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
               <div className="p-6 rounded-full bg-brand-primary text-black shadow-2xl border-4 border-black"><Check size={48} strokeWidth={4} /></div>
            </motion.div>
            <motion.div style={{ opacity: nopeOpacity, scale: nopeScale }} className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
               <div className="p-6 rounded-full bg-white text-black shadow-2xl border-4 border-black"><X size={48} strokeWidth={4} /></div>
            </motion.div>
          </>
        )}
      </div>

      <div className="absolute inset-0 z-30 flex flex-col justify-end p-6 pb-6 md:px-8 md:pb-8 pointer-events-none">
        {/* Bottom Info and Actions Container */}
        <div className="flex items-end justify-between w-full pointer-events-auto">
          <div className="flex flex-col gap-2 flex-1 pr-4 max-w-xl">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2 py-0.5 bg-brand-primary/90 text-zinc-900 rounded text-[10px] font-bold uppercase">{card.industry}</span>
              <span className="px-2 py-0.5 bg-white/20 backdrop-blur-md text-white rounded text-[10px] font-bold uppercase">{card.fundingStage}</span>
            </div>
            <h2 className="text-3xl font-display font-black text-white drop-shadow-md leading-tight">{card.name}</h2>
            <p className="text-white/90 text-sm font-medium line-clamp-2 drop-shadow-sm">{card.oneLiner}</p>
          </div>
          <div className="flex flex-col gap-4 shrink-0" data-no-drag="true">
            <button 
              type="button"
              data-no-drag="true"
              onClick={(e) => { e.stopPropagation(); isTop && onToggleMute(); }}
              onPointerDown={(e) => e.stopPropagation()} 
              onPointerUp={(e) => e.stopPropagation()}
              className="flex flex-col items-center group cursor-pointer text-white hover:text-white/85 transition-colors"
              title={isMuted ? "Unmute" : "Mute"}
            >
              <div className="flex items-center justify-center text-white drop-shadow-lg group-active:scale-90 transition-transform pointer-events-auto h-10 w-10 bg-black/35 backdrop-blur-md rounded-full border border-white/10 hover:bg-black/50 hover:border-white/20">
                {isMuted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
              </div>
            </button>

            <button 
              type="button"
              data-no-drag="true"
              onClick={(e) => { e.stopPropagation(); isTop && onOpenMemo(); }}
              onPointerDown={(e) => e.stopPropagation()} 
              onPointerUp={(e) => e.stopPropagation()}
              className="flex flex-col items-center group cursor-pointer text-white hover:text-white/85 transition-colors"
              title="Memo"
            >
              <div className="flex items-center justify-center text-white drop-shadow-lg group-active:scale-90 transition-transform pointer-events-auto h-10 w-10 bg-black/35 backdrop-blur-md rounded-full border border-white/10 hover:bg-black/50 hover:border-white/20">
                <FileText size={18} strokeWidth={2} />
              </div>
            </button>

            <button 
              type="button"
              data-no-drag="true"
              onClick={(e) => { e.stopPropagation(); isTop && onReport(card); }}
              onPointerDown={(e) => e.stopPropagation()} 
              onPointerUp={(e) => e.stopPropagation()}
              className="flex flex-col items-center group cursor-pointer text-white hover:text-white/85 transition-colors"
              title="Report Profile"
            >
              <div className="flex items-center justify-center text-white drop-shadow-lg group-active:scale-90 transition-transform pointer-events-auto h-10 w-10 bg-black/35 backdrop-blur-md rounded-full border border-white/10 hover:bg-black/50 hover:border-white/20">
                <Flag size={18} strokeWidth={2} className="text-red-400 group-hover:text-red-300" />
              </div>
            </button>
          </div>
        </div>
      </div>
      <ImagePreloader imageUrl={card.imageUrl} isTop={isTop} />
    </motion.div>
  );
};

export default SwipeDeck;


// --- Helper component to preload images ---
const ImagePreloader = ({ imageUrl, isTop }: { imageUrl?: string, isTop: boolean }) => {
  useEffect(() => {
    if (!isTop && imageUrl) {
      const img = new Image();
      img.src = imageUrl;
    }
  }, [isTop, imageUrl]);

  return null;
};
