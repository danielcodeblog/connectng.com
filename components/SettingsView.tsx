import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { playChatNotificationSound, unlockNotificationAudio } from '../services/soundService';
import {
  User,
  Lock,
  Check,
  CheckCheck,
  Eye,
  EyeOff,
  Camera,
  MapPin,
  BadgeCheck,
  Trash2,
  LogOut,
  KeyRound,
  UserMinus,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
  RefreshCw,
  X,
  ShieldAlert,
  CheckCircle2,
  Sun,
  Moon,
  ChevronRight,
  Scale,
  Briefcase,
  Volume2,
  ReceiptText,
  Mail,
  Search,
  Hash,
  ShieldCheck,
  Sparkles,
  Play,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SettingsTabs, SettingsTabItem } from './SettingsTabs';
import { LEGAL_DOCUMENTS } from './LegalView';
import { HelpModal } from './HelpModal';
import { ScammerBewareModal, ScammerBewareTab } from './ScammerBewareModal';
import { SCAM_GOLDEN_RULES } from '../lib/scamProtection';
import { StorageService } from '../services/storageService';
import { safeMediaUrl } from '../lib/urlSafety';
import gsap from 'gsap';
import { runPanelSwap, runStaggerEntrance } from '../lib/gsapMotion';

interface SettingsViewProps {
  userProfile: any;
  transactions: any[];
  billingCycle: 'monthly' | 'yearly' | 'free';
  setBillingCycle: (cycle: 'monthly' | 'yearly' | 'free') => void;
  onUpdateProfile: (data: any) => void;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBannerChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveBanner?: () => void;
  isUploadingBanner?: boolean;
  bannerError?: string | null;
  bannerSuccess?: string | null;
  onUpdatePassword: (e: React.FormEvent) => void;
  passwordState: {
    new: string;
    setNew: (v: string) => void;
    confirm: string;
    setConfirm: (v: string) => void;
    updating: boolean;
  };
  notificationState: {
    sounds: boolean;
    setSounds: (v: boolean) => void;
    readReceipts: boolean;
    setReadReceipts: (v: boolean) => void;
  };
  onLogout: () => void;
  onDeleteAccount?: () => void;
  onCancelSubscription?: () => void;
  paystackButton?: React.ReactNode;
  paystackMonthlyButton?: React.ReactNode;
  paystackYearlyButton?: React.ReactNode;
  isPro?: boolean;
  role?: 'founder' | 'investor' | 'FOUNDER' | 'INVESTOR' | 'ADMIN' | string;
  hasUsedTrial?: boolean;
  onStartFreeTrial?: () => void;
  initialTab?: string;
  isDeactivated?: boolean;
  onDeactivateAccount?: (reason?: string) => Promise<boolean> | void;
  onReactivateAccount?: () => Promise<boolean> | void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onSetTheme?: (t: 'light' | 'dark') => void;
}

const inputBaseClass =
  'w-full px-3.5 py-2.5 bg-white dark:bg-[#16161B] border border-zinc-200/90 dark:border-zinc-800 rounded-xl text-[13.5px] font-medium text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-[#EAB308] dark:focus:border-[#EAB308] focus:ring-2 focus:ring-amber-400/20 outline-none transition-all';

function computePasswordMetrics(pw: string, confirm: string) {
  const checks = {
    length: pw.length >= 8,
    mixedCase: /[A-Z]/.test(pw) && /[a-z]/.test(pw),
    number: /\d/.test(pw),
    specialOrLong: /[^A-Za-z0-9]/.test(pw) || pw.length >= 12,
    matches: Boolean(pw) && pw === confirm,
  };
  const score =
    (checks.length ? 1 : 0) +
    (checks.mixedCase ? 1 : 0) +
    (checks.number ? 1 : 0) +
    (checks.specialOrLong ? 1 : 0);

  if (!pw) {
    return {
      score: 0,
      percent: 0,
      label: 'Empty',
      barClass: 'bg-zinc-200 dark:bg-zinc-800',
      textClass: 'text-zinc-400 dark:text-zinc-500',
      strokeClass: 'text-zinc-300 dark:text-zinc-700',
      checks,
    };
  }
  if (score <= 1) {
    return {
      score: 1,
      percent: 25,
      label: 'Weak',
      barClass: 'bg-red-500',
      textClass: 'text-red-600 dark:text-red-400',
      strokeClass: 'text-red-500',
      checks,
    };
  }
  if (score === 2) {
    return {
      score: 2,
      percent: 50,
      label: 'Fair',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-600 dark:text-amber-400',
      strokeClass: 'text-amber-500',
      checks,
    };
  }
  if (score === 3) {
    return {
      score: 3,
      percent: 75,
      label: 'Good',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      strokeClass: 'text-emerald-500',
      checks,
    };
  }
  return {
    score: 4,
    percent: 100,
    label: 'Strong',
    barClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    strokeClass: 'text-emerald-500',
    checks,
  };
}

/** Compact circular SVG progress ring (uses strokeDashoffset transition) */
const ProgressRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  children?: React.ReactNode;
}> = ({ percent, size = 44, strokeWidth = 3.5, colorClass = 'text-[#EAB308]', children }) => {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.max(0, Math.min(100, percent)) / 100) * circ;
  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-zinc-200 dark:text-zinc-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className={`${colorClass} transition-[stroke-dashoffset] duration-500 ease-out`}
        />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  );
};

/** Real subtle Web Audio chime for the notification preview button */
function playPreviewChime() {
  unlockNotificationAudio();
  playChatNotificationSound({ force: true });
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userProfile,
  transactions,
  billingCycle,
  setBillingCycle,
  onUpdateProfile,
  onAvatarChange,
  onBannerChange,
  onRemoveBanner,
  isUploadingBanner = false,
  bannerError = null,
  bannerSuccess = null,
  onUpdatePassword,
  passwordState,
  notificationState,
  onLogout,
  onDeleteAccount,
  onCancelSubscription,
  paystackButton,
  paystackMonthlyButton,
  paystackYearlyButton,
  isPro,
  role,
  hasUsedTrial,
  onStartFreeTrial,
  initialTab = 'profile',
  isDeactivated = false,
  onDeactivateAccount,
  onReactivateAccount,
  theme,
  onSetTheme,
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [localProfile, setLocalProfile] = useState(userProfile);
  const normalizedRole = String(userProfile?.role || role || '').trim().toUpperCase();
  const isInvestor = normalizedRole === 'INVESTOR';
  const isAdminRole = normalizedRole === 'ADMIN';
  const roleLabel = isInvestor ? 'Investor' : isAdminRole ? 'Admin' : 'Founder';
  const titleFieldLabel = 'Title';
  const titlePlaceholder = isInvestor
    ? 'Partner, Venture Fund'
    : isAdminRole
      ? 'Administrator'
      : 'Founder & CEO';
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [failedBannerSrc, setFailedBannerSrc] = useState<string | null>(null);
  const [activeThemeLocal, setActiveThemeLocal] = useState<'light' | 'dark'>(theme || 'light');
  const [isPlayingChime, setIsPlayingChime] = useState(false);

  useEffect(() => {
    if (theme) setActiveThemeLocal(theme);
  }, [theme]);

  // Account Lifecycle & Deactivation State
  const [isDeactivatedLocal, setIsDeactivatedLocal] = useState<boolean>(() => {
    return isDeactivated || userProfile?.isDeactivated || userProfile?.isActive === false || false;
  });
  const [isDeactivateModalOpen, setIsDeactivateModalOpen] = useState(false);
  const [deactivationReason, setDeactivationReason] = useState('Taking a temporary break');
  const [deactivationFeedback, setDeactivationFeedback] = useState('');
  const [isSubmittingDeactivation, setIsSubmittingDeactivation] = useState(false);
  const [isSubmittingReactivation, setIsSubmittingReactivation] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isScamModalOpen, setIsScamModalOpen] = useState(false);
  const [scamModalTab, setScamModalTab] = useState<ScammerBewareTab>('guide');
  const [blockedUsers, setBlockedUsers] = useState(() =>
    StorageService.getBlockedUsers(userProfile?.id || null)
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const contentPanelRef = useRef<HTMLElement>(null);
  const [activeLegalSectionId, setActiveLegalSectionId] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (activeTab === 'privacy' || activeTab === 'terms') {
      setActiveLegalSectionId(LEGAL_DOCUMENTS[activeTab].sections[0]?.id || '');
    }
    const panel = contentPanelRef.current;
    if (!panel) return;
    const ctx = gsap.context(() => {
      const inner = panel.querySelector<HTMLElement>('[data-settings-panel]');
      if (!inner) return;
      runPanelSwap(inner, { y: 10, duration: 0.28 });
      runStaggerEntrance(inner, '[data-settings-section]', {
        y: 16,
        duration: 0.42,
        stagger: 0.055,
      });
    }, panel);
    return () => ctx.revert();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'privacy' && activeTab !== 'terms') return;
    const doc = LEGAL_DOCUMENTS[activeTab];
    const anchorIds = doc.sections.flatMap((section) => [
      section.id,
      ...(section.subsections?.map((sub) => sub.id) || []),
    ]);

    const handleScroll = () => {
      let currentId = anchorIds[0] || '';
      for (const id of anchorIds) {
        const el = document.getElementById(`settings-${id}`);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) {
          currentId = id;
        }
      }
      if (currentId) {
        setActiveLegalSectionId(currentId);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  const scrollToLegalSection = (id: string) => {
    const el = document.getElementById(`settings-${id}`);
    if (!el) return;
    setActiveLegalSectionId(id);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    setLocalProfile(userProfile);
    if (userProfile?.isDeactivated !== undefined) {
      setIsDeactivatedLocal(userProfile.isDeactivated || userProfile.isActive === false);
    }
  }, [userProfile]);

  useEffect(() => {
    if (isDeactivated !== undefined) {
      setIsDeactivatedLocal(isDeactivated);
    }
  }, [isDeactivated]);

  const avatarSrc =
    localProfile?.avatarUrl ||
    localProfile?.avatar_url ||
    localProfile?.avatar ||
    userProfile?.avatarUrl ||
    '';

  const rawBannerCandidate =
    localProfile?.bannerUrl !== undefined
      ? localProfile.bannerUrl
      : localProfile?.banner_url !== undefined
        ? localProfile.banner_url
        : userProfile?.bannerUrl || '';
  const sanitizedBanner = safeMediaUrl(rawBannerCandidate);
  const bannerSrc =
    sanitizedBanner && !sanitizedBanner.toLowerCase().startsWith('blob:')
      ? sanitizedBanner
      : null;
  const hasVisibleBanner = Boolean(bannerSrc && failedBannerSrc !== bannerSrc);
  const bannerDidFail = Boolean(bannerSrc && failedBannerSrc === bannerSrc);

  const profileChecklist = useMemo(
    () => [
      { label: 'Photo', done: Boolean(avatarSrc) },
      { label: 'Full name', done: Boolean(localProfile?.name?.trim()) },
      { label: 'Title', done: Boolean(localProfile?.title?.trim()) },
      { label: 'Location', done: Boolean(localProfile?.location?.trim()) },
      {
        label: 'Age',
        done: localProfile?.age !== undefined && localProfile?.age !== null && localProfile?.age !== '',
      },
      { label: 'Email', done: Boolean(localProfile?.email?.trim()) },
    ],
    [
      avatarSrc,
      localProfile?.name,
      localProfile?.title,
      localProfile?.location,
      localProfile?.age,
      localProfile?.email,
    ]
  );

  const profileCompleteness = useMemo(() => {
    const completed = profileChecklist.filter((c) => c.done).length;
    return {
      completed,
      total: profileChecklist.length,
      percent: Math.round((completed / profileChecklist.length) * 100),
    };
  }, [profileChecklist]);

  const isProfileDirty = useMemo(() => {
    return (
      (localProfile?.name || '') !== (userProfile?.name || '') ||
      (localProfile?.title || '') !== (userProfile?.title || '') ||
      (localProfile?.location || '') !== (userProfile?.location || '') ||
      String(localProfile?.age ?? '') !== String(userProfile?.age ?? '') ||
      (localProfile?.email || '') !== (userProfile?.email || '')
    );
  }, [localProfile, userProfile]);

  const handleSaveProfile = () => {
    onUpdateProfile(localProfile);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 2500);
  };

  const handleResetProfile = () => {
    setLocalProfile(userProfile);
  };

  const handlePreviewChime = useCallback(() => {
    playPreviewChime();
    setIsPlayingChime(true);
    setTimeout(() => setIsPlayingChime(false), 550);
  }, []);

  const handleConfirmDeactivate = async () => {
    setIsSubmittingDeactivation(true);
    try {
      const fullReason =
        deactivationReason + (deactivationFeedback.trim() ? ` - ${deactivationFeedback.trim()}` : '');
      if (onDeactivateAccount) {
        await onDeactivateAccount(fullReason);
      }
      setIsDeactivatedLocal(true);
      setIsDeactivateModalOpen(false);
      setActionNotice({
        message: 'Your account has been deactivated. Your profile & pitches are now hidden from discovery.',
        type: 'success',
      });
      setTimeout(() => setActionNotice(null), 5000);
    } catch (e: any) {
      setActionNotice({
        message: e?.message || 'Could not deactivate account. Please try again.',
        type: 'error',
      });
      setTimeout(() => setActionNotice(null), 5000);
    } finally {
      setIsSubmittingDeactivation(false);
    }
  };

  const handleConfirmReactivate = async () => {
    setIsSubmittingReactivation(true);
    try {
      if (onReactivateAccount) {
        await onReactivateAccount();
      }
      setIsDeactivatedLocal(false);
      setActionNotice({
        message: 'Welcome back! Your account has been reactivated and is now visible to members.',
        type: 'success',
      });
      setTimeout(() => setActionNotice(null), 5000);
    } catch (e: any) {
      setActionNotice({
        message: e?.message || 'Could not reactivate account. Please try again.',
        type: 'error',
      });
      setTimeout(() => setActionNotice(null), 5000);
    } finally {
      setIsSubmittingReactivation(false);
    }
  };

  const currentPlanLabel =
    userProfile?.plan === 'pro'
      ? userProfile?.billingCycle === 'trial'
        ? 'Pro Trial'
        : userProfile?.billingCycle === 'yearly'
          ? 'Pro Annual'
          : 'Pro Monthly'
      : 'Free';

  const tabs: SettingsTabItem[] = [
    {
      id: 'profile',
      label: 'My Profile',
      group: 'Account',
      keywords: 'name avatar photo banner cover bio location age email identity card',
    },
    {
      id: 'password',
      label: 'Security',
      group: 'Account',
      keywords: 'password login protection strength access',
    },
    {
      id: 'safety',
      label: 'Scammer Beware',
      group: 'Account',
      keywords: 'scam fraud safety beware phishing upfront fee report block checker',
    },
    {
      id: 'account',
      label: 'Account Lifecycle',
      group: 'Account',
      keywords: 'deactivate pause hide delete danger visibility',
      badge: isDeactivatedLocal ? 'Paused' : undefined,
    },
    {
      id: 'appearance',
      label: 'Appearance',
      group: 'Workspace',
      keywords: 'theme light dark mode display colors motion',
      badge: activeThemeLocal === 'dark' ? 'Dark' : 'Light',
    },
    {
      id: 'notifications',
      label: 'Notifications',
      group: 'Workspace',
      keywords: 'sound chime audio alerts read receipts messages',
    },
    {
      id: 'subscription',
      label: 'Subscription',
      group: 'Workspace',
      keywords: 'billing plan pro trial monthly annual receipts invoices paystack',
      badge: isPro ? 'Pro' : undefined,
    },
    {
      id: 'terms',
      label: 'Terms of Service',
      group: 'Resources',
      keywords: 'rules legal agreement conduct',
    },
    {
      id: 'privacy',
      label: 'Privacy Policy',
      group: 'Resources',
      keywords: 'data gdpr rights security legal',
    },
    {
      id: 'help',
      label: 'Help & Support',
      group: 'Resources',
      keywords: 'bug report contact email support issue',
    },
  ];

  const passwordMetrics = useMemo(
    () => computePasswordMetrics(passwordState.new, passwordState.confirm),
    [passwordState.new, passwordState.confirm]
  );

  const renderSectionHeader = (
    eyebrow: string,
    title: string,
    description: string,
    rightSlot?: React.ReactNode
  ) => (
    <header
      data-settings-section
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80"
    >
      <div className="space-y-1">
        <span className="text-[11px] font-mono font-medium text-amber-600 dark:text-[#EAB308] tracking-wide">
          {eyebrow}
        </span>
        <h2 className="text-2xl sm:text-[28px] font-bold text-zinc-950 dark:text-white tracking-[-0.03em] leading-tight">
          {title}
        </h2>
        <p className="text-[13.5px] text-zinc-500 dark:text-zinc-400 max-w-xl leading-relaxed">
          {description}
        </p>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </header>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return (
          <div className="max-w-[1120px] space-y-8">
            {renderSectionHeader(
              'Account / Profile',
              'Public Profile',
              'Manage your personal details, profile banner, photo, and contact email.',
              <div className="flex items-center gap-3">
                <ProgressRing percent={profileCompleteness.percent} size={42} strokeWidth={3.5}>
                  <span className="text-[10px] font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                    {profileCompleteness.percent}
                  </span>
                </ProgressRing>
                <div className="text-xs leading-tight">
                  <div className="font-semibold text-zinc-950 dark:text-white">
                    {profileCompleteness.completed}/{profileCompleteness.total} filled
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Profile strength
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
              {/* Left 7 Columns: Studio Form */}
              <div className="xl:col-span-7 space-y-6 min-w-0">
                {/* Banner & Avatar Upload Studio Card */}
                <section
                  data-settings-section
                  className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] overflow-hidden"
                >
                  <input
                    type="file"
                    id="banner-upload"
                    className="hidden"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => {
                      setFailedBannerSrc(null);
                      onBannerChange?.(e);
                    }}
                  />
                  <div className="relative h-28 sm:h-36 w-full bg-gradient-to-r from-amber-500/20 via-zinc-900/10 to-amber-500/30 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800 border-b border-zinc-200/60 dark:border-zinc-800/70 overflow-hidden">
                    {hasVisibleBanner ? (
                      <>
                        <img
                          src={bannerSrc || undefined}
                          alt="Profile cover banner"
                          referrerPolicy="no-referrer"
                          decoding="async"
                          onLoad={() => setFailedBannerSrc(null)}
                          onError={() => {
                            if (bannerSrc) setFailedBannerSrc(bannerSrc);
                          }}
                          className="absolute inset-0 block w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/35 pointer-events-none" />
                      </>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-45 bg-[radial-gradient(#eab308_1px,transparent_1px)] [background-size:16px_16px]"
                      />
                    )}

                    {(bannerError || bannerDidFail) && (
                      <div className="sr-only" role="alert">
                        {bannerError || 'Banner failed to load. Please upload a new image.'}
                      </div>
                    )}

                    <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
                      {bannerSrc && onRemoveBanner && (
                        <button
                          type="button"
                          onClick={() => {
                            setFailedBannerSrc(null);
                            onRemoveBanner();
                          }}
                          disabled={isUploadingBanner}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => document.getElementById('banner-upload')?.click()}
                        disabled={isUploadingBanner}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-zinc-900/90 hover:bg-white dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200/80 dark:border-zinc-700 backdrop-blur-md text-[11px] font-semibold transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        {isUploadingBanner ? (
                          <Loader2 size={12} className="animate-spin text-[#EAB308]" />
                        ) : (
                          <ImageIcon size={12} className="text-[#EAB308]" />
                        )}
                        <span>{isUploadingBanner ? 'Saving...' : hasVisibleBanner ? 'Change banner' : 'Add banner'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="px-5 sm:px-6 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-9 relative z-10">
                    <div className="flex items-end gap-4 min-w-0">
                      <input
                        type="file"
                        id="avatar-upload"
                        className="hidden"
                        accept="image/*"
                        onChange={onAvatarChange}
                      />
                      <button
                        type="button"
                        onClick={() => document.getElementById('avatar-upload')?.click()}
                        className="group relative w-[76px] h-[76px] rounded-2xl overflow-hidden bg-zinc-950 dark:bg-zinc-100 ring-4 ring-[#FAFAFB] dark:ring-[#121216] border border-zinc-200/80 dark:border-zinc-700 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-amber-400"
                        aria-label="Upload profile photo"
                      >
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={localProfile?.name || 'User'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white dark:text-zinc-950 font-bold text-2xl">
                            {(localProfile?.name || localProfile?.email || 'U')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Camera size={18} className="text-[#EAB308]" />
                        </div>
                      </button>

                      <div className="pb-1 min-w-0">
                        <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                          Profile photo
                        </h3>
                        <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          Square PNG, JPG, or WEBP · max 5 MB
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => document.getElementById('avatar-upload')?.click()}
                      className="self-start sm:self-end inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-[#191920] border border-zinc-200/90 dark:border-zinc-700/80 hover:border-[#EAB308] dark:hover:border-[#EAB308] text-zinc-900 dark:text-zinc-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Camera size={13} className="text-[#EAB308]" />
                      <span>Upload photo</span>
                    </button>
                  </div>
                  {(bannerError || bannerDidFail || bannerSuccess) && (
                    <div
                      role={bannerError || bannerDidFail ? 'alert' : 'status'}
                      className={`mx-5 sm:mx-6 mb-5 px-3 py-2 rounded-xl border text-xs font-medium ${
                        bannerError || bannerDidFail
                          ? 'bg-red-50 dark:bg-red-950/30 border-red-200/80 dark:border-red-900/60 text-red-700 dark:text-red-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {bannerError || (bannerDidFail ? 'Banner failed to load from database. Please upload a new image.' : bannerSuccess)}
                    </div>
                  )}
                </section>

                {/* Grouped Identity Inputs Card */}
                <section
                  data-settings-section
                  className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-5 sm:p-6 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="settings-name" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        Full name
                      </label>
                      <div className="relative">
                        <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          id="settings-name"
                          type="text"
                          value={localProfile.name || ''}
                          onChange={(e) => setLocalProfile({ ...localProfile, name: e.target.value })}
                          placeholder="e.g. Alex Chen"
                          className={`${inputBaseClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="settings-title" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        {titleFieldLabel}
                      </label>
                      <div className="relative">
                        <Briefcase size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          id="settings-title"
                          type="text"
                          value={localProfile.title || ''}
                          onChange={(e) => setLocalProfile({ ...localProfile, title: e.target.value })}
                          placeholder={titlePlaceholder}
                          className={`${inputBaseClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="settings-location" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        Location
                      </label>
                      <div className="relative">
                        <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          id="settings-location"
                          type="text"
                          value={localProfile.location || ''}
                          onChange={(e) => setLocalProfile({ ...localProfile, location: e.target.value })}
                          placeholder="San Francisco, CA"
                          className={`${inputBaseClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="settings-age" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        Age
                      </label>
                      <div className="relative">
                        <Hash size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          id="settings-age"
                          type="number"
                          min={18}
                          max={120}
                          value={localProfile.age !== undefined && localProfile.age !== null ? localProfile.age : ''}
                          onChange={(e) =>
                            setLocalProfile({
                              ...localProfile,
                              age: e.target.value ? parseInt(e.target.value, 10) : '',
                            })
                          }
                          placeholder="28"
                          className={`${inputBaseClass} pl-9 font-mono tabular-nums`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="settings-email" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                        <input
                          id="settings-email"
                          type="email"
                          value={localProfile.email || ''}
                          onChange={(e) => setLocalProfile({ ...localProfile, email: e.target.value })}
                          placeholder="alex@startup.com"
                          className={`${inputBaseClass} pl-9`}
                        />
                      </div>
                      <p className="text-[11px] text-zinc-400 dark:text-zinc-500 pt-0.5">
                        Used for sign-in verification codes and billing receipts.
                      </p>
                    </div>
                  </div>

                  {/* Save Bar */}
                  <div className="pt-4 border-t border-zinc-200/75 dark:border-zinc-800/80 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {saveSuccess ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1.5">
                          <CheckCircle2 size={14} />
                          Saved to profile
                        </span>
                      ) : isProfileDirty ? (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          Unsaved changes ready
                        </span>
                      ) : (
                        'Everything up to date'
                      )}
                    </span>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      {isProfileDirty && (
                        <button
                          type="button"
                          onClick={handleResetProfile}
                          className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          Discard
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveProfile}
                        className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                          saveSuccess
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-[#EAB308] dark:hover:bg-amber-400 dark:text-zinc-950'
                        }`}
                      >
                        <Check size={15} />
                        <span>{saveSuccess ? 'Saved' : 'Save Changes'}</span>
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right 5 Columns: Profile Checklist */}
              <div data-settings-section className="xl:col-span-5 xl:sticky xl:top-8 space-y-4">

                {/* Compact Completeness Checklist */}
                <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-5 space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-950 dark:text-white">
                      Profile checklist
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {profileCompleteness.percent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full w-full bg-[#EAB308] origin-left transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${profileCompleteness.percent / 100})` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
                    {profileChecklist.map((item) => (
                      <div key={item.label} className="flex items-center gap-2 text-xs">
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            item.done
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600'
                          }`}
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                        <span
                          className={
                            item.done
                              ? 'text-zinc-800 dark:text-zinc-200 font-medium'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }
                        >
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'appearance':
        return (
          <div className="max-w-[1040px] space-y-8">
            {renderSectionHeader(
              'Workspace / Appearance',
              'Appearance',
              'Select your preferred canvas contrast. Theme changes apply instantaneously everywhere.'
            )}

            {/* Theme Studio Cards */}
            <section data-settings-section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Light Workspace Mockup */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveThemeLocal('light');
                  onSetTheme?.('light');
                }}
                className={`group text-left p-4 rounded-3xl border cursor-pointer transition-all duration-200 flex flex-col gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeThemeLocal === 'light'
                    ? 'border-[#EAB308] bg-white dark:bg-[#141418] ring-1 ring-[#EAB308]/40 shadow-[0_12px_32px_rgba(234,179,8,0.12)]'
                    : 'border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="w-full h-44 rounded-2xl border border-zinc-200/90 bg-[#F4F4F5] p-3.5 flex flex-col gap-2.5 overflow-hidden transition-transform duration-300 group-hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
                    </div>
                    <div className="h-2 w-16 rounded-full bg-zinc-200" />
                  </div>
                  <div className="flex-1 flex gap-2.5">
                    <div className="w-16 rounded-xl bg-white border border-zinc-200/80 p-2 flex flex-col gap-1.5">
                      <div className="h-2 w-8 rounded bg-zinc-900" />
                      <div className="h-4 w-full rounded-md bg-[#EAB308]/25 border border-[#EAB308]/50 mt-1" />
                      <div className="h-2 w-10 rounded bg-zinc-200" />
                      <div className="h-2 w-9 rounded bg-zinc-200" />
                      <div className="h-2 w-11 rounded bg-zinc-200 mt-auto" />
                    </div>
                    <div className="flex-1 rounded-xl bg-white border border-zinc-200/80 p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="h-2.5 w-20 rounded bg-zinc-900" />
                          <div className="h-1.5 w-14 rounded bg-zinc-200" />
                        </div>
                        <div className="h-5 w-12 rounded-md bg-[#EAB308]" />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="h-10 rounded-lg bg-zinc-100 border border-zinc-200/70" />
                        <div className="h-10 rounded-lg bg-zinc-100 border border-zinc-200/70" />
                        <div className="h-10 rounded-lg bg-zinc-100 border border-zinc-200/70" />
                      </div>
                      <div className="h-2 w-2/3 rounded bg-zinc-100" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-1 pb-0.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sun size={15} className={activeThemeLocal === 'light' ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-400'} />
                      <span className="text-[15px] font-semibold text-zinc-950 dark:text-white">Daylight</span>
                      {activeThemeLocal === 'light' && (
                        <>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">Active</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Crisp paper surfaces with high-clarity ink.
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                      activeThemeLocal === 'light'
                        ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {activeThemeLocal === 'light' && <Check size={13} strokeWidth={3} />}
                  </span>
                </div>
              </button>

              {/* Dark Workspace Mockup */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveThemeLocal('dark');
                  onSetTheme?.('dark');
                }}
                className={`group text-left p-4 rounded-3xl border cursor-pointer transition-all duration-200 flex flex-col gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeThemeLocal === 'dark'
                    ? 'border-[#EAB308] bg-white dark:bg-[#141418] ring-1 ring-[#EAB308]/40 shadow-[0_12px_32px_rgba(234,179,8,0.14)]'
                    : 'border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="w-full h-44 rounded-2xl border border-zinc-800 bg-[#09090B] p-3.5 flex flex-col gap-2.5 overflow-hidden transition-transform duration-300 group-hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                    </div>
                    <div className="h-2 w-16 rounded-full bg-zinc-800" />
                  </div>
                  <div className="flex-1 flex gap-2.5">
                    <div className="w-16 rounded-xl bg-[#121216] border border-zinc-800 p-2 flex flex-col gap-1.5">
                      <div className="h-2 w-8 rounded bg-zinc-200" />
                      <div className="h-4 w-full rounded-md bg-[#EAB308]/25 border border-[#EAB308]/50 mt-1" />
                      <div className="h-2 w-10 rounded bg-zinc-800" />
                      <div className="h-2 w-9 rounded bg-zinc-800" />
                      <div className="h-2 w-11 rounded bg-zinc-800 mt-auto" />
                    </div>
                    <div className="flex-1 rounded-xl bg-[#121216] border border-zinc-800 p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="h-2.5 w-20 rounded bg-zinc-100" />
                          <div className="h-1.5 w-14 rounded bg-zinc-700" />
                        </div>
                        <div className="h-5 w-12 rounded-md bg-[#EAB308]" />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="h-10 rounded-lg bg-zinc-900 border border-zinc-800" />
                        <div className="h-10 rounded-lg bg-zinc-900 border border-zinc-800" />
                        <div className="h-10 rounded-lg bg-zinc-900 border border-zinc-800" />
                      </div>
                      <div className="h-2 w-2/3 rounded bg-zinc-800" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-1 pb-0.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Moon size={15} className={activeThemeLocal === 'dark' ? 'text-amber-500 dark:text-[#EAB308]' : 'text-zinc-400'} />
                      <span className="text-[15px] font-semibold text-zinc-950 dark:text-white">Obsidian</span>
                      {activeThemeLocal === 'dark' && (
                        <>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">Active</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Low-glare charcoal built for deep focus.
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                      activeThemeLocal === 'dark'
                        ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}
                  >
                    {activeThemeLocal === 'dark' && <Check size={13} strokeWidth={3} />}
                  </span>
                </div>
              </button>
            </section>
          </div>
        );

      case 'subscription': {
        const isYearlySelected = billingCycle === 'yearly';
        const isCurrentMonthly = userProfile?.plan === 'pro' && userProfile?.billingCycle === 'monthly';
        const isCurrentYearly = userProfile?.plan === 'pro' && userProfile?.billingCycle === 'yearly';
        const isCurrentTrial = userProfile?.plan === 'pro' && userProfile?.billingCycle === 'trial';

        return (
          <div className="max-w-[1140px] space-y-8">
            {renderSectionHeader(
              'Workspace / Billing',
              'Subscription & Billing',
              'Choose Monthly, 1 Year Annual (Save 50%), or try Pro free for 7 days.',
              <div className="bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl inline-flex w-full sm:w-auto border border-zinc-200/80 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`flex-1 sm:flex-initial text-center px-4 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                    !isYearlySelected
                      ? 'bg-white dark:bg-[#1B1B22] text-zinc-950 dark:text-white shadow-xs font-semibold'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`flex-1 sm:flex-initial text-center px-4 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                    isYearlySelected
                      ? 'bg-white dark:bg-[#1B1B22] text-zinc-950 dark:text-white shadow-xs font-semibold'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  <span>1 Year</span>
                  <span className="text-[10px] font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                    Save 50%
                  </span>
                </button>
              </div>
            )}

            {/* Current Membership Status Banner */}
            <section
              data-settings-section
              className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  <span>Current membership</span>
                  {userProfile?.plan === 'pro' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Active</span>
                    </>
                  )}
                </div>
                <div className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-zinc-950 dark:text-white">
                  {userProfile?.plan === 'pro'
                    ? isCurrentTrial
                      ? 'Pro Connect · 7-Day Trial'
                      : isCurrentYearly
                        ? 'Pro Connect · 1 Year ($29/yr)'
                        : 'Pro Connect · Monthly ($5/mo)'
                    : 'Free Access'}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {userProfile?.plan === 'pro' && userProfile?.subscriptionEndDate ? (
                    <>
                      {isCurrentTrial ? 'Trial ends on ' : 'Renews on '}
                      <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200 font-medium">
                        {new Date(userProfile.subscriptionEndDate).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      . Switch cycles or cancel anytime.
                    </>
                  ) : (
                    'Upgrade to Pro Connect Monthly ($5/mo) or 1 Year ($29/yr) to unlock the Community feed, Town Hall boards, unlimited messaging, and up to 2 listings.'
                  )}
                </p>
              </div>

              {userProfile?.plan === 'pro' && (
                <button
                  type="button"
                  onClick={onCancelSubscription}
                  className="self-start sm:self-center px-4 py-2.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#191920] hover:border-red-400 dark:hover:border-red-500/70 hover:text-red-600 dark:hover:text-red-300 text-zinc-700 dark:text-zinc-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel Plan
                </button>
              )}
            </section>

            {/* 3-Plan Subscription Grid: Pro Monthly, Pro 1 Year, Pro Trial */}
            <section data-settings-section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              {/* Plan 1: Pro Connect Monthly */}
              <div
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-2xl p-5 sm:p-6 border flex flex-col justify-between transition-all cursor-pointer ${
                  isCurrentMonthly || !isYearlySelected
                    ? 'border-zinc-950 dark:border-zinc-200 bg-white dark:bg-[#151519] shadow-sm'
                    : 'border-zinc-200/80 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#121216] hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/80">
                    <div>
                      <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        {isCurrentMonthly ? 'Active on account' : 'Flexible billing'}
                      </p>
                      <h4 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                        Pro Monthly
                      </h4>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                        $5
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400 mt-1">per month</div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-4 leading-relaxed">
                    Full Pro access billed month-to-month with anytime cancellation.
                  </p>

                  <ul className="space-y-2.5 pt-4">
                    {[
                      'Up to 2 pitch or startup listings',
                      'Exclusive Pro Community Feed & Town Hall',
                      'Unlimited direct messaging & networking',
                      'Verified Pro badge (Founder / Investor)',
                      'Interactive strategy & pitch guides',
                    ].map((feature, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        <Check size={14} className="text-zinc-900 dark:text-zinc-200 shrink-0 mt-0.5" strokeWidth={2.5} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-6 border-t border-zinc-200/70 dark:border-zinc-800/80" onClick={(e) => e.stopPropagation()}>
                  {paystackMonthlyButton || paystackButton}
                </div>
              </div>

              {/* Plan 3: Pro Connect 1 Year (Highlighted Best Value) */}
              <div
                onClick={() => setBillingCycle('yearly')}
                className={`relative overflow-hidden rounded-2xl p-5 sm:p-6 border-2 flex flex-col justify-between transition-all cursor-pointer ${
                  isCurrentYearly || isYearlySelected
                    ? 'border-[#EAB308] bg-white dark:bg-[#151519] shadow-[0_12px_36px_rgba(234,179,8,0.16)]'
                    : 'border-[#EAB308]/75 bg-white dark:bg-[#151519] shadow-[0_8px_24px_rgba(234,179,8,0.09)] hover:border-[#EAB308]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/80">
                    <div>
                      <h4 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                        Pro Connect · 1 Year
                      </h4>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                        $29
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-4 leading-relaxed">
                    Full 12 months of Pro Connect membership at half the monthly cost ($2.42/mo).
                  </p>

                  <ul className="space-y-2.5 pt-4">
                    {[
                      'Full 1-year Pro Connect access (365 days)',
                      'Up to 2 pitch or startup listings',
                      'Exclusive Pro Community Feed & Town Hall',
                      'Unlimited direct messaging & networking',
                      'Verified Pro badge & pitch strategy guides',
                    ].map((feature, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 leading-relaxed">
                        <Check size={14} className="text-[#EAB308] shrink-0 mt-0.5" strokeWidth={2.5} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-6 border-t border-zinc-200/70 dark:border-zinc-800/80" onClick={(e) => e.stopPropagation()}>
                  {paystackYearlyButton || paystackButton}
                </div>
              </div>

              {/* Plan 4: Pro Trial */}
              <div
                className={`rounded-2xl p-5 sm:p-6 border flex flex-col justify-between transition-colors ${
                  isCurrentTrial
                    ? 'border-[#EAB308] bg-amber-50/40 dark:bg-[#141418]'
                    : 'border-zinc-200/80 dark:border-zinc-800 bg-[#FAFAFB] dark:bg-[#121216]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/80">
                    <div>
                      <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        {isCurrentTrial
                          ? 'Active trial'
                          : hasUsedTrial
                            ? 'Trial completed'
                            : '7-day preview'}
                      </p>
                      <h4 className="text-base font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                        Pro Trial
                      </h4>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                        $0
                      </div>
                      <div className="text-[11px] font-medium text-zinc-400 mt-1">7 days</div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-4 leading-relaxed">
                    Experience every Pro feature free for one full week.
                  </p>

                  <ul className="space-y-2.5 pt-4">
                    {[
                      'Full Pro Connect access for 7 days',
                      'Exclusive Pro Community Feed & Town Hall',
                      'Up to 2 pitch listings & direct chat',
                      'Verified Pro badge during trial',
                    ].map((feature, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        <Check size={14} className="text-amber-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-6 border-t border-zinc-200/70 dark:border-zinc-800/80">
                  {isCurrentTrial ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-amber-400/15 text-amber-700 dark:text-amber-300 text-center text-xs font-semibold">
                      Trial Currently Active
                    </div>
                  ) : hasUsedTrial ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400 text-center text-xs font-medium">
                      Trial Already Used
                    </div>
                  ) : isPro ? (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400 text-center text-xs font-medium">
                      Pro Plan Active
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartFreeTrial?.();
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 text-xs font-semibold transition-colors cursor-pointer active:scale-[0.99]"
                    >
                      Start 7-Day Free Trial
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Billing History Table */}
            <section
              data-settings-section
              className="pt-7 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-950 dark:text-white">
                    Billing History
                  </h4>
                  {((transactions && transactions.length > 0) || userProfile?.plan === 'pro') && (
                    <>
                      <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                      <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                        {transactions && transactions.length > 0 ? transactions.length : 1}{' '}
                        record{(transactions && transactions.length > 0 ? transactions.length : 1) > 1 ? 's' : ''}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Receipts and past subscription payments.
                </p>
              </div>

              {(() => {
                const displayTxs =
                  transactions && transactions.length > 0
                    ? transactions
                    : userProfile?.plan === 'pro'
                      ? [
                          {
                            id:
                              'INV-' +
                              (userProfile?.id ? String(userProfile.id).slice(0, 8).toUpperCase() : 'PRO-1'),
                            tier: 'pro',
                            billing_cycle: userProfile?.billingCycle || 'monthly',
                            amount:
                              userProfile?.billingCycle === 'yearly'
                                ? 29
                                : userProfile?.billingCycle === 'trial'
                                  ? 0
                                  : 5,
                            currency: 'USD',
                            status: userProfile?.billingCycle === 'trial' ? 'Trial Active' : 'Completed',
                            created_at: new Date().toISOString(),
                          },
                        ]
                      : [];

                if (displayTxs.length === 0) {
                  return (
                    <div className="p-8 rounded-2xl bg-[#FAFAFB] dark:bg-[#121216] border border-zinc-200/80 dark:border-zinc-800/80 text-center space-y-2">
                      <ReceiptText size={22} className="mx-auto text-zinc-400" />
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        No payment transactions yet
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                        When you upgrade to Pro Connect, your receipts and billing history will appear here automatically.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121216]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-zinc-50/90 dark:bg-[#17171D] text-zinc-500 dark:text-zinc-400 border-b border-zinc-200/80 dark:border-zinc-800/80">
                          <tr>
                            <th className="px-4 py-3 text-[11px] font-medium">Date</th>
                            <th className="px-4 py-3 text-[11px] font-medium">Plan &amp; Cycle</th>
                            <th className="px-4 py-3 text-[11px] font-medium text-right">Amount</th>
                            <th className="px-4 py-3 text-[11px] font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                          {displayTxs.map((tx, idx) => (
                            <tr
                              key={tx.id || idx}
                              className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                            >
                              <td className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-zinc-900 dark:text-zinc-100 font-medium">
                                {tx.created_at
                                  ? new Date(tx.created_at).toLocaleDateString(undefined, {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })
                                  : 'Recent'}
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="font-medium text-zinc-900 dark:text-white capitalize">
                                  {tx.tier === 'pro' ? 'Pro Connect' : tx.tier || 'Pro Plan'}
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {tx.billing_cycle === 'yearly'
                                    ? 'Annual Billing ($29/yr)'
                                    : tx.billing_cycle === 'trial'
                                      ? '7-Day Free Trial'
                                      : 'Monthly Billing ($5/mo)'}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono tabular-nums">
                                <span className="text-[13px] font-semibold text-zinc-950 dark:text-white">
                                  ${Number(tx.amount || 0).toFixed(2)}
                                </span>
                                <span className="text-[10px] font-medium text-zinc-400 ml-1">
                                  {tx.currency || 'USD'}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium text-[11px]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  {tx.status || 'Paid & Active'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </section>
          </div>
        );
      }

      case 'password':
        return (
          <div className="max-w-[1040px] space-y-8">
            {renderSectionHeader(
              'Account / Security',
              'Security',
              'Protect your account and direct messages with a strong, unique password.'
            )}

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
              {/* Left 7 Columns: Password Form */}
              <form
                data-settings-section
                onSubmit={onUpdatePassword}
                className="xl:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-5 sm:p-6 space-y-5"
              >
                <div className="space-y-1.5">
                  <label htmlFor="settings-new-password" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                    New password
                  </label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                    <input
                      id="settings-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      value={passwordState.new}
                      onChange={(e) => passwordState.setNew(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className={`${inputBaseClass} pl-9 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>

                  {/* 4-segment strength bar */}
                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex-1 grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div key={step} className="h-1.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full w-full origin-left transition-transform duration-300 ease-out ${
                              passwordMetrics.score >= step ? passwordMetrics.barClass : 'bg-transparent'
                            }`}
                            style={{ transform: `scaleX(${passwordMetrics.score >= step ? 1 : 0})` }}
                          />
                        </div>
                      ))}
                    </div>
                    <span className={`text-[11px] font-mono w-12 text-right font-semibold ${passwordMetrics.textClass}`}>
                      {passwordMetrics.label}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="settings-confirm-password" className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                    <input
                      id="settings-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={passwordState.confirm}
                      onChange={(e) => passwordState.setConfirm(e.target.value)}
                      placeholder="Re-enter your new password"
                      className={`${inputBaseClass} pl-9 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-200/75 dark:border-zinc-800/80 flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={
                      passwordState.updating || !passwordState.new || passwordState.new !== passwordState.confirm
                    }
                    className="w-full sm:w-auto px-5 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 rounded-xl font-semibold text-[13px] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
                  >
                    {passwordState.updating ? (
                      <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                    ) : (
                      <>
                        <KeyRound size={15} />
                        <span>Update Password</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Right 5 Columns: Live Password Posture Card */}
              <div
                data-settings-section
                className="xl:col-span-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-6 space-y-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-950 dark:text-white">
                      <ShieldCheck size={16} className={passwordMetrics.textClass} />
                      <span>Password strength</span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Live check as you type
                    </p>
                  </div>
                  <ProgressRing
                    percent={passwordMetrics.percent}
                    size={54}
                    strokeWidth={4}
                    colorClass={passwordMetrics.strokeClass}
                  >
                    <span className={`text-[11px] font-mono tabular-nums font-semibold ${passwordMetrics.textClass}`}>
                      {passwordMetrics.percent}%
                    </span>
                  </ProgressRing>
                </div>

                <ul className="space-y-2.5 pt-4 border-t border-zinc-200/75 dark:border-zinc-800/80 text-xs">
                  {[
                    { label: 'At least 8 characters', done: passwordMetrics.checks.length },
                    { label: 'Uppercase & lowercase letters', done: passwordMetrics.checks.mixedCase },
                    { label: 'Includes a number', done: passwordMetrics.checks.number },
                    { label: 'Special character or 12+ chars', done: passwordMetrics.checks.specialOrLong },
                    { label: 'Confirmation matches', done: passwordMetrics.checks.matches },
                  ].map((item) => (
                    <li key={item.label} className="flex items-center gap-2.5">
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          item.done
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-600'
                        }`}
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                      <span
                        className={
                          item.done
                            ? 'text-zinc-900 dark:text-zinc-100 font-medium'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }
                      >
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="max-w-[960px] space-y-8">
            {renderSectionHeader(
              'Workspace / Notifications',
              'Notifications',
              'Fine-tune conversation feedback with live sound and read-receipt previews.'
            )}

            <section data-settings-section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Audio Chime Card */}
              <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                        notificationState.sounds
                          ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                          : 'bg-white dark:bg-[#191920] border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Volume2 size={18} />
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notificationState.sounds}
                      aria-label="Audio sound effects"
                      onClick={() => notificationState.setSounds(!notificationState.sounds)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 relative shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
                        notificationState.sounds ? 'bg-[#EAB308]' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 bg-white dark:bg-zinc-950 rounded-full shadow-xs transition-transform duration-200 ${
                          notificationState.sounds ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                        Audio sound effects
                      </h3>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        {notificationState.sounds ? 'On' : 'Off'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      Play a subtle two-note chime when you receive a direct message or match.
                    </p>
                  </div>
                </div>

                {/* Live Chime Preview Surface */}
                <div className="pt-4 border-t border-zinc-200/75 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 h-5" aria-hidden="true">
                    {[0.45, 0.9, 0.65, 1, 0.55].map((h, i) => (
                      <span
                        key={i}
                        className={`w-1 rounded-full transition-all duration-300 ${
                          isPlayingChime
                            ? 'bg-[#EAB308]'
                            : notificationState.sounds
                              ? 'bg-zinc-400 dark:bg-zinc-600'
                              : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                        style={{
                          height: isPlayingChime ? `${Math.round(h * 18)}px` : `${Math.round(h * 10)}px`,
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handlePreviewChime}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#191920] border border-zinc-200/90 dark:border-zinc-700/80 hover:border-[#EAB308] dark:hover:border-[#EAB308] text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    <Play size={11} className="fill-current text-[#EAB308]" />
                    <span>Preview chime</span>
                  </button>
                </div>
              </div>

              {/* Read Receipts Card */}
              <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                        notificationState.readReceipts
                          ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                          : 'bg-white dark:bg-[#191920] border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <CheckCheck size={18} />
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notificationState.readReceipts}
                      aria-label="Read receipts"
                      onClick={() => notificationState.setReadReceipts(!notificationState.readReceipts)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 relative shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
                        notificationState.readReceipts ? 'bg-[#EAB308]' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 bg-white dark:bg-zinc-950 rounded-full shadow-xs transition-transform duration-200 ${
                          notificationState.readReceipts ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white">
                        Read receipts
                      </h3>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        {notificationState.readReceipts ? 'On' : 'Off'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      Let matched founders and investors see when you have opened their message.
                    </p>
                  </div>
                </div>

                {/* Live Message Bubble Preview */}
                <div className="pt-4 border-t border-zinc-200/75 dark:border-zinc-800/80 flex justify-end">
                  <div className="px-3 py-2 rounded-2xl rounded-br-sm bg-zinc-950 dark:bg-[#1E1E26] text-white text-[11.5px] inline-flex items-center gap-2 border border-zinc-800/70">
                    <span>Happy to chat tomorrow!</span>
                    <CheckCheck
                      size={13}
                      className={`shrink-0 transition-colors ${
                        notificationState.readReceipts ? 'text-[#EAB308]' : 'text-zinc-500'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        );

      case 'safety': {
        const currentUid = localProfile?.id || userProfile?.id || null;
        return (
          <div className="max-w-[780px] space-y-6">
            {renderSectionHeader(
              'Account / Trust & Safety',
              'Scammer Beware',
              'Simple rules to stay safe while fundraising and manage blocked accounts.',
              <button
                type="button"
                onClick={() => {
                  setScamModalTab('report');
                  setIsScamModalOpen(true);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Report Scam
              </button>
            )}

            <section
              data-settings-section
              className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#131317] divide-y divide-zinc-200/70 dark:divide-zinc-800/70 overflow-hidden"
            >
              {SCAM_GOLDEN_RULES.map((rule) => (
                <div key={rule.number} className="px-5 py-4 flex items-start gap-4">
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-600 dark:text-[#EAB308] pt-0.5 shrink-0">
                    {rule.number}.
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-[13.5px] font-semibold text-zinc-950 dark:text-white leading-snug">
                      {rule.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-[68ch]">
                      {rule.detail}
                    </p>
                  </div>
                </div>
              ))}
            </section>

            <section
              data-settings-section
              className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#131317] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-zinc-200/70 dark:border-zinc-800/70 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Blocked Accounts
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Members you block are hidden from your messages.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                  {blockedUsers.length}
                </span>
              </div>

              {blockedUsers.length === 0 ? (
                <p className="px-5 py-5 text-xs text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#101014]">
                  You have not blocked any accounts.
                </p>
              ) : (
                <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 bg-white dark:bg-[#101014]">
                  {blockedUsers.map((entry) => (
                    <div key={entry.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                          {entry.name}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-zinc-400">
                          {new Date(entry.blockedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await StorageService.unblockUser(entry.id, currentUid);
                          setBlockedUsers(updated);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      }

      case 'account':
        return (
          <div className="max-w-[820px] space-y-8">
            {renderSectionHeader(
              'Account / Lifecycle',
              'Account Lifecycle',
              'Pause your visibility whenever you need a break without losing chats, pitches, or connections.'
            )}

            <div className="space-y-5">
              <div className="space-y-5 min-w-0">
                <section
                  data-settings-section
                  className={`p-5 sm:p-6 rounded-2xl border transition-colors ${
                    isDeactivatedLocal
                      ? 'bg-amber-500/8 border-amber-500/30'
                      : 'bg-[#FAFAFB] dark:bg-[#121216] border-zinc-200/80 dark:border-zinc-800/80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isDeactivatedLocal
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isDeactivatedLocal ? <PauseCircle size={19} /> : <CheckCircle2 size={19} />}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <h4 className="font-semibold text-zinc-950 dark:text-white">
                            {isDeactivatedLocal ? 'Account paused' : 'Account active'}
                          </h4>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span
                            className={`text-xs font-medium ${
                              isDeactivatedLocal
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isDeactivatedLocal ? 'Hidden from discovery' : 'Visible to matches'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                          {isDeactivatedLocal
                            ? 'Your profile and pitches are paused. Reactivate anytime in one click.'
                            : 'Members can view your profile card, match with you, and start conversations.'}
                        </p>
                      </div>
                    </div>

                    {isDeactivatedLocal && (
                      <button
                        type="button"
                        onClick={handleConfirmReactivate}
                        disabled={isSubmittingReactivation}
                        className="self-start sm:self-center px-4 py-2 bg-[#EAB308] hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                      >
                        {isSubmittingReactivation ? <RefreshCw size={13} className="animate-spin" /> : <PlayCircle size={14} />}
                        <span>Reactivate</span>
                      </button>
                    )}
                  </div>
                </section>

                {!isDeactivatedLocal ? (
                  <section
                    data-settings-section
                    className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-[#121216] p-5 sm:p-6 space-y-4"
                  >
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        Take a temporary break
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Pause discovery visibility while keeping all messages and saved pitches intact.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <select
                        id="deactivation-reason"
                        value={deactivationReason}
                        onChange={(e) => setDeactivationReason(e.target.value)}
                        className={`${inputBaseClass} cursor-pointer`}
                      >
                        <option value="Taking a temporary break">Taking a temporary break from networking</option>
                        <option value="Already found co-founder / investor">Already closed round or found partner</option>
                        <option value="Focusing on product development">Focusing on product / stealth mode</option>
                        <option value="Privacy and security concerns">Privacy &amp; personal time</option>
                        <option value="Too many notifications or messages">Too many messages or notifications</option>
                        <option value="Other reason">Other reason</option>
                      </select>
                      <textarea
                        value={deactivationFeedback}
                        onChange={(e) => setDeactivationFeedback(e.target.value)}
                        placeholder="Anything we could improve? (optional)"
                        rows={3}
                        className={`${inputBaseClass} resize-none`}
                      />
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setIsDeactivateModalOpen(true)}
                          className="px-4 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
                        >
                          <PauseCircle size={15} />
                          <span>Deactivate My Account</span>
                        </button>
                      </div>
                    </div>
                  </section>
                ) : (
                  <section
                    data-settings-section
                    className="p-6 rounded-2xl bg-amber-500/8 border border-amber-500/25 flex flex-col sm:flex-row items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5 text-center sm:text-left">
                      <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        Ready to return to discovery?
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Your profile card will reappear immediately.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmReactivate}
                      disabled={isSubmittingReactivation}
                      className="px-5 py-2.5 bg-[#EAB308] hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isSubmittingReactivation ? <RefreshCw size={13} className="animate-spin" /> : <PlayCircle size={15} />}
                      <span>Reactivate Account</span>
                    </button>
                  </section>
                )}

                {onDeleteAccount && (
                  <section
                    data-settings-section
                    className="rounded-2xl bg-white dark:bg-[#121216] border border-red-200/80 dark:border-red-900/50 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400 text-xs font-semibold">
                        <ShieldAlert size={14} />
                        <span>Danger Zone</span>
                      </div>
                      <h5 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        Permanently Delete Account
                      </h5>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md leading-relaxed">
                        All data, messages, and uploaded files are removed permanently and cannot be recovered.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onDeleteAccount}
                      className="self-start sm:self-center px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Trash2 size={14} />
                      <span>Delete Account</span>
                    </button>
                  </section>
                )}
              </div>
            </div>
          </div>
        );

      case 'terms':
      case 'privacy': {
        const legalKey = activeTab === 'privacy' ? 'privacy' : 'terms';
        const doc = LEGAL_DOCUMENTS[legalKey];
        const isPrivacyDoc = legalKey === 'privacy';

        return (
          <div className="max-w-[960px] space-y-8">
            <header
              data-settings-section
              className="pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-mono font-medium text-amber-600 dark:text-[#EAB308]">
                    Resources / Legal
                  </span>
                  <h2 className="text-2xl sm:text-[28px] font-bold tracking-[-0.03em] text-zinc-950 dark:text-white">
                    {doc.title}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{doc.lastUpdated}</p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('terms')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      !isPrivacyDoc
                        ? 'bg-white dark:bg-[#1B1B22] text-zinc-950 dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
                    }`}
                  >
                    Terms
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('privacy')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      isPrivacyDoc
                        ? 'bg-white dark:bg-[#1B1B22] text-zinc-950 dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white font-medium'
                    }`}
                  >
                    Privacy
                  </button>
                </div>
              </div>

              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
                {doc.intro}
              </p>
            </header>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              <div className="xl:col-span-8 space-y-9 min-w-0">
                {doc.sections.map((section) => (
                  <section
                    key={section.id}
                    id={`settings-${section.id}`}
                    className="scroll-mt-6 space-y-4"
                  >
                    <h4 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
                      {section.title}
                    </h4>

                    {section.paragraphs?.map((p, idx) => (
                      <p key={idx} className="text-sm text-zinc-600 dark:text-zinc-300 leading-[1.75]">
                        {p}
                      </p>
                    ))}

                    {section.bullets && (
                      <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 leading-[1.7]">
                        {section.bullets.map((item, idx) => (
                          <li key={idx}>
                            <strong className="font-semibold text-zinc-900 dark:text-white">
                              {item.label}:
                            </strong>{' '}
                            {item.text}
                          </li>
                        ))}
                      </ul>
                    )}

                    {section.subsections && (
                      <div className="space-y-6 pt-1">
                        {section.subsections.map((sub) => (
                          <div key={sub.id} id={`settings-${sub.id}`} className="scroll-mt-6 space-y-3">
                            <h5 className="text-sm sm:text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                              {sub.title}
                            </h5>
                            {sub.paragraphs?.map((p, idx) => (
                              <p key={idx} className="text-sm text-zinc-600 dark:text-zinc-300 leading-[1.75]">
                                {p}
                              </p>
                            ))}
                            {sub.bullets && (
                              <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 leading-[1.7]">
                                {sub.bullets.map((item, idx) => (
                                  <li key={idx}>
                                    <strong className="font-semibold text-zinc-900 dark:text-white">
                                      {item.label}:
                                    </strong>{' '}
                                    {item.text}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ))}

                <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {isPrivacyDoc
                        ? 'Review platform rules & member conduct'
                        : 'Review how we safeguard member information'}
                    </p>
                    <p className="text-sm font-semibold text-zinc-950 dark:text-white mt-0.5">
                      {isPrivacyDoc ? 'Read our Terms of Service' : 'Read our Privacy Policy'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab(isPrivacyDoc ? 'terms' : 'privacy')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
                  >
                    <span>{isPrivacyDoc ? 'Terms of Service' : 'Privacy Policy'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <aside className="hidden xl:block xl:col-span-4 sticky top-6 space-y-5">
                <nav
                  aria-label="On this page"
                  className="p-5 rounded-2xl bg-[#FAFAFB] dark:bg-[#121216] border border-zinc-200/80 dark:border-zinc-800"
                >
                  <p className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-3">
                    On this page
                  </p>
                  <ul className="space-y-2 text-xs">
                    {doc.sections.map((section) => {
                      const isSectionActive = activeLegalSectionId === section.id;
                      return (
                        <li key={section.id} className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => scrollToLegalSection(section.id)}
                            className={`block text-left w-full leading-snug transition-colors cursor-pointer ${
                              isSectionActive
                                ? 'text-zinc-950 dark:text-white font-semibold'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                            }`}
                          >
                            {section.title}
                          </button>
                          {section.subsections && (
                            <ul className="space-y-1 pl-3">
                              {section.subsections.map((sub) => {
                                const isSubActive = activeLegalSectionId === sub.id;
                                return (
                                  <li key={sub.id}>
                                    <button
                                      type="button"
                                      onClick={() => scrollToLegalSection(sub.id)}
                                      className={`block text-left w-full leading-snug transition-colors cursor-pointer ${
                                        isSubActive
                                          ? 'text-zinc-950 dark:text-white font-semibold'
                                          : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'
                                      }`}
                                    >
                                      {sub.title}
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                <div className="p-4 rounded-2xl bg-[#FAFAFB] dark:bg-[#121216] border border-zinc-200/80 dark:border-zinc-800 space-y-2">
                  <p className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 px-1">
                    Related controls
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('password')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#191920] border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Password &amp; Security</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('account')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#191920] border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Scale className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Account Visibility</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                </div>
              </aside>
            </div>
          </div>
        );
      }

      default:
        return <div className="py-20 text-center text-zinc-400">Coming soon...</div>;
    }
  };

  return (
    <div className="w-full min-h-screen bg-white dark:bg-[#0B0B0E] flex flex-col lg:flex-row transition-colors duration-300">
      {/* Docked Sticky Studio Sidebar */}
      <aside className="w-full lg:w-[280px] xl:w-[296px] shrink-0 bg-[#F4F4F6] dark:bg-[#0F0F13] border-b lg:border-b-0 lg:border-r border-zinc-200/80 dark:border-zinc-800/80 flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="p-4 sm:p-5 flex flex-col gap-4 lg:flex-1 lg:overflow-y-auto no-scrollbar">
          {/* Header Row */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div>
              <h1 className="text-xl font-bold text-zinc-950 dark:text-white tracking-[-0.03em] leading-tight">
                Settings
              </h1>
              <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400 mt-0.5 hidden lg:block">
                Manage your ConnectUp workspace
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16161C] hover:border-red-300 dark:hover:border-red-900/70 hover:text-red-600 dark:hover:text-red-400 text-zinc-700 dark:text-zinc-300 rounded-lg font-medium text-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Identity Card with Mini Completeness Ring */}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white dark:bg-[#16161C] border border-zinc-200/80 dark:border-zinc-800/90 hover:border-[#EAB308]/60 dark:hover:border-[#EAB308]/50 transition-colors text-left cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={localProfile?.name || 'User'}
                className="w-9 h-9 rounded-xl object-cover border border-zinc-200/80 dark:border-zinc-700 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-sm flex items-center justify-center shrink-0">
                {(localProfile?.name || localProfile?.email || userProfile?.name || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1">
                <p className="font-semibold text-[13px] text-zinc-950 dark:text-white truncate">
                  {localProfile?.name || userProfile?.name || 'Founder'}
                </p>
                {(isPro || userProfile?.plan === 'pro') && (
                  <BadgeCheck size={13} className="text-[#EAB308] shrink-0" aria-label="Verified Pro" />
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5 font-mono">
                {isAdminRole ? currentPlanLabel : `${currentPlanLabel} · ${roleLabel}`}
              </p>
            </div>
          </button>

          {/* Quick Client-Side Filter */}
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchQuery('');
              }}
              placeholder="Filter settings..."
              aria-label="Filter settings"
              className="w-full pl-8 pr-7 py-2 rounded-xl bg-white/80 dark:bg-[#16161C] border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-[#EAB308] outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Grouped GSAP Navigation */}
          <SettingsTabs
            tabs={tabs}
            activeTab={activeTab}
            searchQuery={searchQuery}
            onTabChange={(id) => {
              if (id === 'help') {
                setIsHelpModalOpen(true);
                return;
              }
              setActiveTab(id);
            }}
          />
        </div>

        {/* Desktop Rail Footer */}
        <div className="hidden lg:flex items-center justify-between gap-2 px-5 py-4 border-t border-zinc-200/75 dark:border-zinc-800/80">
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate font-mono">
            {localProfile?.email || userProfile?.email || ''}
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            title="Sign Out"
          >
            <LogOut size={13} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main
        ref={contentPanelRef}
        className="flex-1 min-w-0 bg-white dark:bg-[#0B0B0E] px-5 py-7 sm:px-9 sm:py-9 lg:px-12 lg:py-11 pb-32 sm:pb-20 focus:outline-none"
        tabIndex={0}
        aria-label="Settings panel content"
      >
        <div key={activeTab} data-settings-panel>
          {renderTabContent()}
        </div>
      </main>

      {/* Global In-Settings Action Notification */}
      <AnimatePresence>
        {actionNotice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] max-w-md w-full px-4 pointer-events-none"
          >
            <div
              className={`p-4 rounded-2xl shadow-xl border backdrop-blur-md flex items-center gap-3 pointer-events-auto ${
                actionNotice.type === 'error'
                  ? 'bg-red-50/95 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                  : 'bg-zinc-900/95 dark:bg-zinc-800/95 border-zinc-800 dark:border-zinc-700 text-white'
              }`}
            >
              {actionNotice.type === 'error' ? (
                <AlertTriangle size={18} className="text-red-500 shrink-0" />
              ) : (
                <CheckCircle2 size={18} className="text-amber-400 shrink-0" />
              )}
              <p className="text-xs font-semibold flex-1 leading-snug">{actionNotice.message}</p>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Account Deactivation Modal */}
      {isDeactivateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div
            className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => !isSubmittingDeactivation && setIsDeactivateModalOpen(false)}
          />
          <div className="relative bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 w-full max-w-md rounded-2xl p-6 sm:p-7 shadow-xl animate-in zoom-in-95 duration-200 pointer-events-auto space-y-5">
            <button
              type="button"
              onClick={() => !isSubmittingDeactivation && setIsDeactivateModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer rounded-lg"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            <div className="w-11 h-11 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center mx-auto border border-amber-500/20">
              <UserMinus size={20} />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
                Deactivate Account?
              </h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Your profile &amp; startup pitches will immediately be hidden from swipe discovery and public listings. Your data remains completely safe.
              </p>
            </div>

            <div className="p-3.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200/70 dark:border-zinc-800 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-200 font-medium">
                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                <span>What happens next</span>
              </div>
              <ul className="text-zinc-500 dark:text-zinc-400 text-[12px] leading-relaxed pl-5 list-disc space-y-0.5">
                <li>Pitch cards paused &amp; removed from active feed</li>
                <li>Chats, contacts, and bookmarks preserved</li>
                <li>You can reactivate anytime in seconds</li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 block">
                Reason for leaving (optional)
              </label>
              <select
                value={deactivationReason}
                onChange={(e) => setDeactivationReason(e.target.value)}
                className={`${inputBaseClass} cursor-pointer`}
              >
                <option value="Taking a temporary break">Taking a temporary break</option>
                <option value="Already closed round / found partner">Already closed round / found partner</option>
                <option value="Stealth mode / product focus">Stealth mode / product focus</option>
                <option value="Privacy reasons">Privacy &amp; personal time</option>
                <option value="Other">Other reason</option>
              </select>
            </div>

            <div className="pt-1 flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => setIsDeactivateModalOpen(false)}
                disabled={isSubmittingDeactivation}
                className="flex-1 py-2.5 bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium rounded-xl text-[13px] transition-colors cursor-pointer whitespace-nowrap"
              >
                Keep Account Active
              </button>

              <button
                type="button"
                onClick={handleConfirmDeactivate}
                disabled={isSubmittingDeactivation}
                className="flex-1 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 font-semibold rounded-xl text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isSubmittingDeactivation ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Deactivating...</span>
                  </>
                ) : (
                  <>
                    <PauseCircle size={14} />
                    <span>Deactivate</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help & Support Report Modal */}
      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        userEmail={localProfile?.email || userProfile?.email}
        userName={localProfile?.name || userProfile?.name}
        onSent={(email) => {
          setActionNotice({
            message: `Opening your email client to send this report to ${email}.`,
            type: 'success',
          });
          setTimeout(() => setActionNotice(null), 5000);
        }}
      />

      <ScammerBewareModal
        isOpen={isScamModalOpen}
        onClose={() => {
          setIsScamModalOpen(false);
          setBlockedUsers(StorageService.getBlockedUsers(localProfile?.id || userProfile?.id || null));
        }}
        initialTab={scamModalTab}
        defaultRole={isInvestor ? 'investor' : 'founder'}
        currentUserId={localProfile?.id || userProfile?.id || null}
        onUserBlocked={() =>
          setBlockedUsers(StorageService.getBlockedUsers(localProfile?.id || userProfile?.id || null))
        }
        onUserUnblocked={() =>
          setBlockedUsers(StorageService.getBlockedUsers(localProfile?.id || userProfile?.id || null))
        }
      />
    </div>
  );
};
