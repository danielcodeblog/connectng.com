import React, { useState, useEffect } from 'react';
import { 
  User, Lock, CreditCard, Bell, Users, 
  Download, Plus, Check, ExternalLink, Shield, Eye, EyeOff, Camera,
  ArrowRight, Globe, MapPin, BadgeCheck, Trash2, LogOut,
  AlertCircle, Briefcase, KeyRound, Sparkles, UserMinus, Mail,
  PauseCircle, PlayCircle, AlertTriangle, RefreshCw, X, ShieldAlert, CheckCircle2,
  MessageCircle, Sun, Moon, CalendarDays, ChevronRight, Scale
} from 'lucide-react';
import { ContactPage } from './ContactPage';
import { motion, AnimatePresence } from 'motion/react';
import { SettingsTabs, SettingsTabItem } from './SettingsTabs';
import { Card } from './Card';
import { LEGAL_DOCUMENTS } from './LegalView';
import { HelpModal } from './HelpModal';
import gsap from 'gsap';
import { runPanelSwap, runStaggerEntrance } from '../lib/gsapMotion';

interface SettingsViewProps {
  userProfile: any;
  transactions: any[];
  billingCycle: 'monthly' | 'yearly' | 'free';
  setBillingCycle: (cycle: 'monthly' | 'yearly' | 'free') => void;
  onUpdateProfile: (data: any) => void;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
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
  isPro?: boolean;
  role?: 'founder' | 'investor';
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

export const SettingsView: React.FC<SettingsViewProps> = ({
  userProfile,
  transactions,
  billingCycle,
  setBillingCycle,
  onUpdateProfile,
  onAvatarChange,
  onUpdatePassword,
  passwordState,
  notificationState,
  onLogout,
  onDeleteAccount,
  onCancelSubscription,
  paystackButton,
  isPro,
  role,
  hasUsedTrial,
  onStartFreeTrial,
  initialTab = 'profile',
  isDeactivated = false,
  onDeactivateAccount,
  onReactivateAccount,
  theme,
  onToggleTheme,
  onSetTheme
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [localProfile, setLocalProfile] = useState(userProfile);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [activeThemeLocal, setActiveThemeLocal] = useState<'light' | 'dark'>(theme || 'light');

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
  const [confirmAgreement, setConfirmAgreement] = useState(false);
  const [isSubmittingDeactivation, setIsSubmittingDeactivation] = useState(false);
  const [isSubmittingReactivation, setIsSubmittingReactivation] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const contentPanelRef = React.useRef<HTMLDivElement>(null);
  const [activeLegalSectionId, setActiveLegalSectionId] = useState<string>('');

  useEffect(() => {
    contentPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    if (activeTab === 'privacy' || activeTab === 'terms') {
      setActiveLegalSectionId(LEGAL_DOCUMENTS[activeTab].sections[0]?.id || '');
    }
    const panel = contentPanelRef.current;
    if (!panel) return;
    const ctx = gsap.context(() => {
      const inner = panel.querySelector<HTMLElement>('[data-settings-panel]');
      if (!inner) return;
      runPanelSwap(inner, { y: 10, duration: 0.28 });
      runStaggerEntrance(inner, ':scope > section, :scope > div > section', {
        y: 12,
        duration: 0.38,
        stagger: 0.045,
      });
    }, panel);
    return () => ctx.revert();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'privacy' && activeTab !== 'terms') return;
    const container = contentPanelRef.current;
    if (!container) return;

    const doc = LEGAL_DOCUMENTS[activeTab];
    const anchorIds = doc.sections.flatMap((section) => [
      section.id,
      ...(section.subsections?.map((sub) => sub.id) || []),
    ]);

    const handleScroll = () => {
      const containerTop = container.getBoundingClientRect().top;
      let currentId = anchorIds[0] || '';
      for (const id of anchorIds) {
        const el = document.getElementById(`settings-${id}`);
        if (!el) continue;
        if (el.getBoundingClientRect().top - containerTop <= 120) {
          currentId = id;
        }
      }
      if (currentId) {
        setActiveLegalSectionId(currentId);
      }
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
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

  const handleSaveProfile = () => {
    onUpdateProfile(localProfile);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 2500);
  };

  const handleConfirmDeactivate = async () => {
    setIsSubmittingDeactivation(true);
    try {
      const fullReason = deactivationReason + (deactivationFeedback.trim() ? ` - ${deactivationFeedback.trim()}` : '');
      if (onDeactivateAccount) {
        await onDeactivateAccount(fullReason);
      }
      setIsDeactivatedLocal(true);
      setIsDeactivateModalOpen(false);
      setActionNotice({
        message: 'Your account has been deactivated. Your profile & pitches are now hidden from discovery.',
        type: 'success'
      });
      setTimeout(() => setActionNotice(null), 5000);
    } catch (e: any) {
      setActionNotice({
        message: e?.message || 'Could not deactivate account. Please try again.',
        type: 'error'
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
        message: '🎉 Welcome back! Your account has been reactivated and is now visible to members.',
        type: 'success'
      });
      setTimeout(() => setActionNotice(null), 5000);
    } catch (e: any) {
      setActionNotice({
        message: e?.message || 'Could not reactivate account. Please try again.',
        type: 'error'
      });
      setTimeout(() => setActionNotice(null), 5000);
    } finally {
      setIsSubmittingReactivation(false);
    }
  };

  const tabs: SettingsTabItem[] = [
    { id: 'profile', label: 'My Profile', description: 'Public identity & credentials' },
    { id: 'appearance', label: 'Appearance', description: 'Light & dark mode theme', badge: theme ? theme.toUpperCase() : undefined },
    { id: 'subscription', label: 'Subscription', description: 'Plans, billing & perks', badge: isPro ? 'PRO' : undefined },
    { id: 'password', label: 'Security', description: 'Password & account protection' },
    { id: 'notifications', label: 'Notifications', description: 'Alerts & message sounds' },
    { id: 'account', label: 'Account Lifecycle', description: 'Deactivation & visibility', badge: isDeactivatedLocal ? 'PAUSED' : undefined },
    { id: 'terms', label: 'Terms of Service', description: 'Platform guidelines & rules' },
    { id: 'privacy', label: 'Privacy Policy', description: 'Data handling & rights' },
    { id: 'help', label: 'Help & Support', description: 'Report an issue or message us' },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'appearance':
        return (
          <div className="space-y-8">
            <header className="border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-[-0.025em]">Appearance</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
                Choose how ConnectUp renders across your workspace.
              </p>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Light Mode Card with Live Mini Preview */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveThemeLocal('light');
                  onSetTheme?.('light');
                }}
                className={`group text-left p-4 rounded-2xl border cursor-pointer transition-all flex flex-col gap-4 ${
                  activeThemeLocal === 'light'
                    ? 'border-[#EAB308] bg-white dark:bg-zinc-900/90 ring-1 ring-[#EAB308]/30'
                    : 'border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-zinc-900/40 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="w-full h-28 rounded-xl border border-zinc-200/90 bg-[#F7F7F8] p-2.5 flex gap-2 overflow-hidden">
                  <div className="w-10 rounded-lg bg-white border border-zinc-200/80 p-1.5 flex flex-col gap-1.5">
                    <div className="h-1.5 w-5 rounded-full bg-zinc-300" />
                    <div className="h-1.5 w-full rounded-full bg-[#EAB308]/70" />
                    <div className="h-1.5 w-6 rounded-full bg-zinc-200" />
                    <div className="h-1.5 w-5 rounded-full bg-zinc-200" />
                  </div>
                  <div className="flex-1 rounded-lg bg-white border border-zinc-200/80 p-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="h-2 w-14 rounded-full bg-zinc-800/80" />
                      <div className="h-2 w-5 rounded-full bg-amber-400" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-1.5 w-full rounded-full bg-zinc-100" />
                      <div className="h-1.5 w-4/5 rounded-full bg-zinc-100" />
                      <div className="h-1.5 w-2/3 rounded-full bg-zinc-100" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-0.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Sun size={14} className={activeThemeLocal === 'light' ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-400'} />
                      <span className="text-sm font-semibold text-zinc-950 dark:text-white">Light</span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Bright neutral surfaces for daylight.</p>
                  </div>
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                    activeThemeLocal === 'light'
                      ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}>
                    {activeThemeLocal === 'light' && <Check size={12} strokeWidth={2.75} />}
                  </span>
                </div>
              </button>

              {/* Dark Mode Card with Live Mini Preview */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveThemeLocal('dark');
                  onSetTheme?.('dark');
                }}
                className={`group text-left p-4 rounded-2xl border cursor-pointer transition-all flex flex-col gap-4 ${
                  activeThemeLocal === 'dark'
                    ? 'border-[#EAB308] bg-white dark:bg-zinc-900/90 ring-1 ring-[#EAB308]/30'
                    : 'border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAFAFB] dark:bg-zinc-900/40 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="w-full h-28 rounded-xl border border-zinc-800 bg-[#09090B] p-2.5 flex gap-2 overflow-hidden">
                  <div className="w-10 rounded-lg bg-[#111114] border border-zinc-800/90 p-1.5 flex flex-col gap-1.5">
                    <div className="h-1.5 w-5 rounded-full bg-zinc-700" />
                    <div className="h-1.5 w-full rounded-full bg-[#EAB308]/80" />
                    <div className="h-1.5 w-6 rounded-full bg-zinc-800" />
                    <div className="h-1.5 w-5 rounded-full bg-zinc-800" />
                  </div>
                  <div className="flex-1 rounded-lg bg-[#111114] border border-zinc-800/90 p-2 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="h-2 w-14 rounded-full bg-zinc-200/85" />
                      <div className="h-2 w-5 rounded-full bg-amber-400" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-1.5 w-full rounded-full bg-zinc-800" />
                      <div className="h-1.5 w-4/5 rounded-full bg-zinc-800" />
                      <div className="h-1.5 w-2/3 rounded-full bg-zinc-800" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-0.5">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Moon size={14} className={activeThemeLocal === 'dark' ? 'text-amber-500 dark:text-[#EAB308]' : 'text-zinc-400'} />
                      <span className="text-sm font-semibold text-zinc-950 dark:text-white">Dark</span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Low-glare obsidian for focused sessions.</p>
                  </div>
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                    activeThemeLocal === 'dark'
                      ? 'bg-[#EAB308] border-[#EAB308] text-zinc-950'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}>
                    {activeThemeLocal === 'dark' && <Check size={12} strokeWidth={2.75} />}
                  </span>
                </div>
              </button>
            </div>
          </div>
        );
      case 'subscription':
        return (
          <div className="space-y-8">
            <section className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
                <div className="space-y-1">
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">Subscription & Billing</h3>
                  <p className="text-[13px] text-zinc-500 dark:text-zinc-400 max-w-md">Manage your plan tier, billing cycle, and payment receipts.</p>
                </div>
                <div className="bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl flex w-full sm:w-auto sm:inline-flex border border-zinc-200/80 dark:border-zinc-800">
                  <button 
                    onClick={() => setBillingCycle('free')} 
                    className={`flex-1 sm:flex-initial text-center px-3.5 sm:px-5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${billingCycle === 'free' ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                  >
                    Free
                  </button>
                  <button 
                    onClick={() => setBillingCycle('monthly')} 
                    className={`flex-1 sm:flex-initial text-center px-3.5 sm:px-5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${billingCycle === 'monthly' ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                  >
                    Monthly
                  </button>
                  <button 
                    onClick={() => setBillingCycle('yearly')} 
                    className={`flex-1 sm:flex-initial text-center px-3.5 sm:px-5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${billingCycle === 'yearly' ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'}`}
                  >
                    <span className="flex items-center justify-center gap-1.5">
                      <span>Annual</span>
                      <span className="text-[10px] font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                        −50%
                      </span>
                    </span>
                  </button>
                </div>
              </div>

              {/* Current active plan summary */}
              <div className="p-5 sm:p-6 rounded-2xl bg-[#FAFAFB] dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Current plan</span>
                    {userProfile?.plan === 'pro' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">Active</span>
                      </>
                    )}
                  </div>
                  <div className="mt-1">
                    <span className="text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">
                      {userProfile?.plan === 'pro' 
                        ? (userProfile?.billingCycle === 'trial' 
                            ? 'Pro Connect · 7-Day Trial' 
                            : userProfile?.billingCycle === 'yearly'
                              ? 'Pro Connect · Annual'
                              : 'Pro Connect · Monthly') 
                        : 'Free Access'}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                    {userProfile?.plan === 'pro' && userProfile?.subscriptionEndDate ? (
                      <p>
                        Renews on <span className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200 font-medium">{new Date(userProfile.subscriptionEndDate).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                      </p>
                    ) : (
                      <p>Standard networking tier. Upgrade to unlock unlimited messaging and 2 startup listings.</p>
                    )}
                  </div>
                </div>
                {userProfile?.plan === 'pro' && (
                  <button 
                    onClick={onCancelSubscription}
                    className="px-3.5 py-2 border border-red-200 dark:border-red-900/60 bg-white dark:bg-zinc-900 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel Plan
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {/* Free Plan */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setBillingCycle('free')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setBillingCycle('free');
                    }
                  }}
                  className={`group rounded-2xl p-6 border transition-all duration-200 cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    billingCycle === 'free'
                      ? 'border-zinc-950 dark:border-white bg-white dark:bg-zinc-900 shadow-sm ring-1 ring-zinc-950/10 dark:ring-white/15'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {userProfile?.plan !== 'pro' ? 'Current plan · Standard' : 'Standard tier'}
                        </p>
                        <h4 className="text-lg font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                          Free Access
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                          $0
                        </div>
                        <div className="text-[11px] font-medium text-zinc-400 mt-1">
                          Forever
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2.5 pt-5">
                      {[
                        '1 pitch or startup listing',
                        'Standard founder or investor profile',
                        'Core community feed access',
                        'Essential discovery matching',
                      ].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          <Check size={15} className="text-zinc-400 dark:text-zinc-500 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-6 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold">
                    <span className={billingCycle === 'free' ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'}>
                      {userProfile?.plan !== 'pro'
                        ? 'Active on account'
                        : billingCycle === 'free'
                          ? 'Selected to downgrade'
                          : 'Switch to Free'}
                    </span>
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                      billingCycle === 'free'
                        ? 'bg-zinc-950 dark:bg-white border-zinc-950 dark:border-white text-white dark:text-zinc-950'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}>
                      {billingCycle === 'free' && <Check size={10} strokeWidth={3} />}
                    </span>
                  </div>
                </div>

                {/* Pro Trial */}
                <div
                  className={`group rounded-2xl p-6 border transition-all duration-200 flex flex-col justify-between ${
                    userProfile?.billingCycle === 'trial'
                      ? 'border-amber-400 bg-amber-50/40 dark:bg-zinc-900 shadow-sm ring-1 ring-amber-400/25'
                      : !isPro && !hasUsedTrial
                        ? 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:border-amber-400/70'
                        : 'border-zinc-200/80 dark:border-zinc-800/70 bg-zinc-50/40 dark:bg-zinc-900/30 opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                          {userProfile?.billingCycle === 'trial'
                            ? 'Active trial'
                            : hasUsedTrial
                              ? 'Trial completed'
                              : '7-day preview'}
                        </p>
                        <h4 className="text-lg font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                          Pro Trial
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                          $0
                        </div>
                        <div className="text-[11px] font-medium text-zinc-400 mt-1">
                          7 days
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2.5 pt-5">
                      {[
                        'Full Pro access for 7 days',
                        'Up to 2 pitch listings',
                        'Verified Pro profile badge',
                        'Unlimited direct messaging',
                      ].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          <Check size={15} className="text-amber-500 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-6 border-t border-zinc-100 dark:border-zinc-800/80">
                    {userProfile?.billingCycle === 'trial' ? (
                      <div className="w-full py-2.5 px-4 rounded-xl bg-amber-400/20 text-amber-700 dark:text-amber-300 text-center text-xs font-bold">
                        Trial currently active
                      </div>
                    ) : hasUsedTrial ? (
                      <div className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400 text-center text-xs font-semibold">
                        Trial already used
                      </div>
                    ) : isPro ? (
                      <div className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400 text-center text-xs font-semibold">
                        Pro plan active
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartFreeTrial?.();
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold transition-colors cursor-pointer active:scale-[0.99]"
                      >
                        Start Free Trial
                      </button>
                    )}
                  </div>
                </div>

                {/* Monthly Plan */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setBillingCycle('monthly')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setBillingCycle('monthly');
                    }
                  }}
                  className={`group rounded-2xl p-6 border transition-all duration-200 cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    billingCycle === 'monthly'
                      ? 'border-amber-400 bg-amber-50/35 dark:bg-zinc-900 shadow-sm ring-1 ring-amber-400/25'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {userProfile?.plan === 'pro' && userProfile?.billingCycle === 'monthly'
                            ? 'Active plan · Monthly'
                            : 'Flexible billing'}
                        </p>
                        <h4 className="text-lg font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                          Pro Monthly
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                          $5.00
                        </div>
                        <div className="text-[11px] font-medium text-zinc-400 mt-1">
                          per month
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2.5 pt-5">
                      {[
                        'Up to 2 pitch or startup listings',
                        'Full community & town hall access',
                        'Unlimited direct messaging',
                        'Verified Pro badge & priority matching',
                      ].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          <Check size={15} className="text-amber-500 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-6 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold">
                    <span className={billingCycle === 'monthly' ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'}>
                      {userProfile?.plan === 'pro' && userProfile?.billingCycle === 'monthly'
                        ? 'Current active plan'
                        : billingCycle === 'monthly'
                          ? 'Selected for checkout'
                          : 'Select monthly'}
                    </span>
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                      billingCycle === 'monthly'
                        ? 'bg-amber-400 border-amber-400 text-zinc-950'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}>
                      {billingCycle === 'monthly' && <Check size={10} strokeWidth={3} />}
                    </span>
                  </div>
                </div>

                {/* Annual Plan */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setBillingCycle('yearly')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setBillingCycle('yearly');
                    }
                  }}
                  className={`group rounded-2xl p-6 border transition-all duration-200 cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    billingCycle === 'yearly'
                      ? 'border-amber-400 bg-amber-50/50 dark:bg-zinc-900 shadow-sm ring-1 ring-amber-400/35'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:border-amber-400/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                          {userProfile?.plan === 'pro' && userProfile?.billingCycle === 'yearly'
                            ? 'Active plan · Annual'
                            : 'Best value · Save 50%'}
                        </p>
                        <h4 className="text-lg font-bold text-zinc-950 dark:text-white mt-0.5 tracking-tight">
                          Pro Annual
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-2xl font-bold tabular-nums text-zinc-950 dark:text-white leading-none">
                          $29.00
                        </div>
                        <div className="text-[11px] font-medium text-zinc-400 mt-1">
                          per year · $2.42/mo
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2.5 pt-5">
                      {[
                        'Everything in Pro Monthly',
                        'Save $31 per year vs monthly billing',
                        'Priority founder & investor matching',
                        'Verified Pro badge for 12 full months',
                      ].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 leading-relaxed">
                          <Check size={15} className="text-amber-500 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-6 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold">
                    <span className={billingCycle === 'yearly' ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'}>
                      {userProfile?.plan === 'pro' && userProfile?.billingCycle === 'yearly'
                        ? 'Current active plan'
                        : billingCycle === 'yearly'
                          ? 'Selected for checkout'
                          : 'Select annual'}
                    </span>
                    <span className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                      billingCycle === 'yearly'
                        ? 'bg-amber-400 border-amber-400 text-zinc-950'
                        : 'border-zinc-300 dark:border-zinc-700'
                    }`}>
                      {billingCycle === 'yearly' && <Check size={10} strokeWidth={3} />}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button Section */}
              <div className="mt-6 flex flex-col items-center justify-center gap-3">
                {billingCycle === 'free' ? (
                  userProfile?.plan === 'pro' ? (
                    <button 
                      onClick={onCancelSubscription}
                      className="px-6 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-950 rounded-lg font-semibold text-[13px] active:scale-[0.98] transition-colors cursor-pointer"
                    >
                      Downgrade to Free
                    </button>
                  ) : (
                    <div className="py-2 px-4 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
                      You are currently on the Free Access Plan
                    </div>
                  )
                ) : (
                  <div className="w-full max-w-sm">
                    {paystackButton}
                  </div>
                )}
              </div>

              {/* Billing History & Transactions Table */}
              <div className="pt-6 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-950 dark:text-white">
                        Billing History
                      </h4>
                      {((transactions && transactions.length > 0) || userProfile?.plan === 'pro') && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                            {(transactions && transactions.length > 0 ? transactions.length : 1)} record{((transactions && transactions.length > 0 ? transactions.length : 1) > 1 ? 's' : '')}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Receipts and past subscription payments.</p>
                  </div>
                </div>

                {(() => {
                  const displayTxs = (transactions && transactions.length > 0) 
                    ? transactions 
                    : (userProfile?.plan === 'pro' 
                        ? [{
                            id: 'INV-' + (userProfile?.id ? String(userProfile.id).slice(0, 8).toUpperCase() : 'PRO-1'),
                            tier: 'pro',
                            billing_cycle: userProfile?.billingCycle || 'monthly',
                            amount: userProfile?.billingCycle === 'yearly' ? 29 : (userProfile?.billingCycle === 'trial' ? 0 : 5),
                            currency: 'USD',
                            status: userProfile?.billingCycle === 'trial' ? 'Trial Active' : 'Completed',
                            created_at: new Date().toISOString()
                          }]
                        : []);

                  if (displayTxs.length === 0) {
                    return (
                      <div className="p-8 rounded-xl bg-zinc-50/70 dark:bg-zinc-900/40 border border-zinc-200/80 dark:border-zinc-800/80 text-center space-y-2">
                        <CreditCard size={22} className="mx-auto text-zinc-400" />
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">No payment transactions yet</div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                          You are currently on the Free Access tier. When you upgrade to Pro Connect, your receipts and billing history will appear here.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="overflow-hidden rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#111114]">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-50/80 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200/80 dark:border-zinc-800/80">
                            <tr>
                              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-[0.06em]">Date</th>
                              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-[0.06em]">Plan & Cycle</th>
                              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-[0.06em] text-right">Amount</th>
                              <th className="px-4 py-3 text-[11px] font-medium uppercase tracking-[0.06em] text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                            {displayTxs.map((tx, idx) => (
                              <tr key={tx.id || idx} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 transition-colors">
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                  <div className="font-medium text-zinc-900 dark:text-zinc-100 font-mono tabular-nums">
                                    {tx.created_at ? new Date(tx.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent'}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="font-medium text-zinc-900 dark:text-white capitalize">
                                    {tx.tier === 'pro' ? 'Pro Connect' : (tx.tier || 'Pro Plan')}
                                  </div>
                                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize">
                                    {tx.billing_cycle === 'yearly' ? 'Annual Billing ($29/yr)' : tx.billing_cycle === 'trial' ? '7-Day Free Trial' : 'Monthly Billing ($5/mo)'}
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
              </div>
            </section>

          </div>
        );
      case 'terms':
      case 'privacy': {
        const legalKey = activeTab === 'privacy' ? 'privacy' : 'terms';
        const doc = LEGAL_DOCUMENTS[legalKey];
        const isPrivacyDoc = legalKey === 'privacy';

        return (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300">
            {/* Editorial Legal Header & Inline Switcher */}
            <header className="pb-6 border-b border-zinc-200/80 dark:border-zinc-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                    <span>Settings</span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Legal</span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-zinc-900 dark:text-zinc-200 font-semibold">{doc.title}</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{doc.lastUpdated}</p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('privacy')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isPrivacyDoc
                        ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    Privacy Policy
                  </button>
                </div>
              </div>

              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
                {doc.intro}
              </p>
            </header>

            {/* Two-Column Documentation Body + Sticky Outline */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Left 8 Columns: Structured Legal Sections */}
              <div className="xl:col-span-8 space-y-9 min-w-0">
                {doc.sections.map((section) => (
                  <section
                    key={section.id}
                    id={`settings-${section.id}`}
                    className="scroll-mt-6 space-y-4"
                  >
                    <h4 className="text-lg sm:text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                      {section.title}
                    </h4>

                    {section.paragraphs?.map((p, idx) => (
                      <p
                        key={idx}
                        className="text-sm text-zinc-600 dark:text-zinc-300 leading-[1.75]"
                      >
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
                          <div
                            key={sub.id}
                            id={`settings-${sub.id}`}
                            className="scroll-mt-6 space-y-3"
                          >
                            <h5 className="text-sm sm:text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                              {sub.title}
                            </h5>

                            {sub.paragraphs?.map((p, idx) => (
                              <p
                                key={idx}
                                className="text-sm text-zinc-600 dark:text-zinc-300 leading-[1.75]"
                              >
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

                {/* Bottom Document Cross-Link */}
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FACC15] hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
                  >
                    <span>{isPrivacyDoc ? 'Terms of Service' : 'Privacy Policy'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right 4 Columns: Sticky On-Page Outline & Quick Trust Controls */}
              <aside className="hidden xl:block xl:col-span-4 sticky top-0 space-y-6">
                <nav aria-label="On this page" className="p-5 rounded-2xl bg-zinc-50/80 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
                    On this page
                  </p>
                  <ul className="space-y-2 text-xs border-l border-zinc-200 dark:border-zinc-800 pl-3.5">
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

                <div className="p-5 rounded-2xl bg-zinc-50/80 dark:bg-zinc-950/50 border border-zinc-200/80 dark:border-zinc-800 space-y-2.5">
                  <p className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                    Related Controls
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('password')}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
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
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Scale className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Account Visibility &amp; Deletion</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>
                </div>
              </aside>
            </div>
          </div>
        );
      }
      case 'profile':
        return (
          <div className="space-y-8">
            <header className="border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-[-0.025em]">Public Profile</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
                Shown on your ConnectUp networking card, discovery deck, and community profile.
              </p>
            </header>

            {/* Profile Avatar Zone */}
            <div className="p-5 bg-[#FAFAFB] dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row items-center gap-5">
              <div className="relative group shrink-0">
                <input 
                  type="file" 
                  id="avatar-upload" 
                  className="hidden" 
                  accept="image/*" 
                  onChange={onAvatarChange}
                />
                <div 
                  onClick={() => document.getElementById('avatar-upload')?.click()}
                  className="w-20 h-20 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden border border-zinc-200 dark:border-zinc-700 cursor-pointer relative"
                >
                  {localProfile?.avatarUrl || localProfile?.avatar_url || localProfile?.avatar ? (
                    <img 
                      src={localProfile.avatarUrl || localProfile.avatar_url || localProfile.avatar} 
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" 
                      alt={localProfile.name || 'User'} 
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-2xl">
                      {(localProfile?.name || localProfile?.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Camera size={18} className="text-[#EAB308]" />
                  </div>
                </div>
              </div>

              <div className="space-y-1 text-center sm:text-left flex-1">
                <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">Profile Photo</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Square PNG, JPG, or WEBP under 5 MB.
                </p>
                <div className="pt-1.5">
                  <button
                    type="button"
                    onClick={() => document.getElementById('avatar-upload')?.click()}
                    className="px-3.5 py-1.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Upload photo
                  </button>
                </div>
              </div>
            </div>

            {/* Profile Input Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Full Name
                </label>
                <input 
                  type="text" 
                  value={localProfile.name || ''} 
                  onChange={(e) => setLocalProfile({...localProfile, name: e.target.value})}
                  placeholder="e.g. Alex Chen"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  {role === 'founder' ? 'Founder Title / Role' : 'Professional Title'}
                </label>
                <input 
                  type="text" 
                  value={localProfile.title || ''} 
                  onChange={(e) => setLocalProfile({...localProfile, title: e.target.value})}
                  placeholder={role === 'founder' ? 'e.g. Founder & CEO' : 'e.g. Partner, Venture Fund'}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Location
                </label>
                <input 
                  type="text" 
                  value={localProfile.location || ''} 
                  onChange={(e) => setLocalProfile({...localProfile, location: e.target.value})}
                  placeholder="e.g. San Francisco, CA"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Age
                </label>
                <input 
                  type="number" 
                  min={18}
                  max={120}
                  value={localProfile.age !== undefined && localProfile.age !== null ? localProfile.age : ''} 
                  onChange={(e) => setLocalProfile({...localProfile, age: e.target.value ? parseInt(e.target.value, 10) : ''})}
                  placeholder="e.g. 28"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium font-mono tabular-nums text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Email Address
                </label>
                <input 
                  type="email" 
                  value={localProfile.email || ''} 
                  onChange={(e) => setLocalProfile({...localProfile, email: e.target.value})}
                  placeholder="e.g. alex@startup.com"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                />
              </div>
            </div>

            {/* Actions Bar */}
            <div className="pt-2 pb-16 sm:pb-2 flex items-center gap-3">
              <button 
                onClick={handleSaveProfile}
                className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-[13px] font-semibold transition-colors active:scale-[0.98] cursor-pointer ${
                  saveSuccess 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-[#EAB308] dark:hover:bg-amber-400 dark:text-zinc-950'
                }`}
              >
                {saveSuccess ? (
                  <>
                    <Check size={15} />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Check size={15} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        );
      case 'password':
        return (
          <div className="max-w-lg space-y-8 animate-in fade-in slide-in-from-bottom-3 duration-300">
            {/* Header */}
            <header className="border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-[-0.025em]">Security</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
                Update your password to keep your account protected.
              </p>
            </header>

            <form onSubmit={onUpdatePassword} className="space-y-5 max-w-lg">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  New Password
                </label>
                <div className="relative">
                  <input 
                    type={showNewPassword ? 'text' : 'password'} 
                    value={passwordState.new}
                    onChange={(e) => passwordState.setNew(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                  Confirm Password
                </label>
                <div className="relative">
                  <input 
                    type={showConfirmPassword ? 'text' : 'password'} 
                    value={passwordState.confirm}
                    onChange={(e) => passwordState.setConfirm(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors" 
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Check size={13} className={passwordState.new.length >= 8 ? 'text-emerald-500' : 'text-zinc-300 dark:text-zinc-700'} />
                  <span>At least 8 characters</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check size={13} className={passwordState.new && passwordState.new === passwordState.confirm ? 'text-emerald-500' : 'text-zinc-300 dark:text-zinc-700'} />
                  <span>Passwords match</span>
                </span>
              </div>

              <button 
                type="submit"
                disabled={passwordState.updating || !passwordState.new || passwordState.new !== passwordState.confirm}
                className="w-full sm:w-auto px-5 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 rounded-lg font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98]"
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
            </form>
          </div>
        );
      case 'notifications':
        return (
          <div className="space-y-8">
            <header className="border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-[-0.025em]">Notifications</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
                Control sound alerts and read receipts across conversations.
              </p>
            </header>

            <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#111114] divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {[
                { 
                  label: 'Audio Sound Effects', 
                  sub: 'Play a subtle chime when receiving new direct messages or match alerts.', 
                  active: notificationState.sounds, 
                  onToggle: notificationState.setSounds,
                  icon: Bell
                },
                { 
                  label: 'Read Receipts', 
                  sub: 'Let matched founders and investors see when you have read their messages.', 
                  active: notificationState.readReceipts, 
                  onToggle: notificationState.setReadReceipts,
                  icon: Eye
                },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                      <item.icon size={16} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[13.5px] font-semibold text-zinc-950 dark:text-white block">{item.label}</span>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{item.sub}</p>
                    </div>
                  </div>
                  <button 
                    type="button"
                    role="switch"
                    aria-checked={item.active}
                    onClick={() => item.onToggle(!item.active)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 relative shrink-0 cursor-pointer ${
                      item.active ? 'bg-[#EAB308]' : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span className={`block w-5 h-5 bg-white dark:bg-zinc-950 rounded-full shadow-xs transition-transform duration-200 ${
                      item.active ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      case 'account':
        return (
          <div className="space-y-8">
            <header className="border-b border-zinc-200/70 dark:border-zinc-800/80 pb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-[-0.025em]">Account & Privacy</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1">
                Pause visibility without losing saved chats, pitches, or connections.
              </p>
            </header>

            {/* Current Status Box */}
            <div className={`p-5 rounded-2xl border transition-colors ${
              isDeactivatedLocal
                ? 'bg-amber-500/8 border-amber-500/25'
                : 'bg-[#FAFAFB] dark:bg-zinc-900/50 border-zinc-200/80 dark:border-zinc-800/80'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isDeactivatedLocal 
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' 
                      : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {isDeactivatedLocal ? <PauseCircle size={19} /> : <CheckCircle2 size={19} />}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <h4 className="font-semibold text-zinc-950 dark:text-white">
                        {isDeactivatedLocal ? 'Account paused' : 'Account active'}
                      </h4>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className={`text-xs font-medium ${
                        isDeactivatedLocal ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {isDeactivatedLocal ? 'Hidden from discovery' : 'Visible to matches'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xl leading-relaxed">
                      {isDeactivatedLocal 
                        ? 'Your profile and startup pitches are paused and hidden from discovery. You can reactivate anytime in one click.'
                        : 'Founders and investors can view your profile, match on discovery cards, and message you directly.'}
                    </p>
                  </div>
                </div>

                {isDeactivatedLocal && (
                  <button
                    type="button"
                    onClick={handleConfirmReactivate}
                    disabled={isSubmittingReactivation}
                    className="self-start sm:self-center px-4 py-2 bg-[#EAB308] hover:bg-amber-400 text-zinc-950 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                  >
                    {isSubmittingReactivation ? (
                      <RefreshCw size={13} className="animate-spin" />
                    ) : (
                      <PlayCircle size={14} />
                    )}
                    <span>Reactivate</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Deactivation Form */}
            {!isDeactivatedLocal ? (
              <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-5">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Take a temporary break
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Share a quick reason and pause your account whenever you need quiet time.
                  </p>
                </div>

                <div className="space-y-4 max-w-lg">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                      Reason for leaving
                    </label>
                    <select
                      value={deactivationReason}
                      onChange={(e) => setDeactivationReason(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors cursor-pointer"
                    >
                      <option value="Taking a temporary break">Taking a temporary break from networking</option>
                      <option value="Already found co-founder / investor">Already closed round or found partner</option>
                      <option value="Focusing on product development">Focusing on product / stealth mode</option>
                      <option value="Privacy and security concerns">Privacy & personal time</option>
                      <option value="Too many notifications or messages">Too many messages or notifications</option>
                      <option value="Other reason">Other reason</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                      Additional notes (optional)
                    </label>
                    <textarea
                      value={deactivationFeedback}
                      onChange={(e) => setDeactivationFeedback(e.target.value)}
                      placeholder="Anything we could improve..."
                      rows={3}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-950 dark:text-white focus:border-zinc-400 dark:focus:border-zinc-600 outline-none transition-colors resize-none"
                    />
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setIsDeactivateModalOpen(true)}
                      className="px-4 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer"
                    >
                      <PauseCircle size={15} />
                      <span>Deactivate My Account</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 sm:p-6 rounded-2xl bg-amber-500/8 border border-amber-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-0.5 text-center sm:text-left">
                  <h4 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Ready to resume connecting?
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Your profile and startup cards will reappear immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleConfirmReactivate}
                  disabled={isSubmittingReactivation}
                  className="px-5 py-2.5 bg-[#EAB308] hover:bg-amber-400 text-zinc-950 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isSubmittingReactivation ? <RefreshCw size={13} className="animate-spin" /> : <PlayCircle size={15} />}
                  <span>Reactivate Account</span>
                </button>
              </div>
            )}

            {/* Danger Zone: Permanent Deletion Section */}
            {onDeleteAccount && (
              <div className="pt-8 border-t border-zinc-200/80 dark:border-zinc-800 space-y-3">
                <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-xs font-semibold">
                  <ShieldAlert size={14} />
                  <span>Danger Zone</span>
                </div>
                <div className="p-5 rounded-xl bg-red-50/40 dark:bg-red-950/15 border border-red-200/70 dark:border-red-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h5 className="text-sm font-semibold text-red-900 dark:text-red-200">
                      Permanently Delete Account
                    </h5>
                    <p className="text-xs text-red-700/80 dark:text-red-300/70 max-w-md leading-relaxed">
                      Once deleted, all your data, messages, and uploaded files are removed permanently and cannot be recovered.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onDeleteAccount}
                    className="self-start sm:self-center px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Trash2 size={14} />
                    <span>Delete Account</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      default:
        return <div className="py-20 text-center text-zinc-400">Coming soon...</div>;
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F7F7F8] dark:bg-[#09090B] flex flex-col p-3 sm:p-5 lg:p-7 pb-28 md:pb-10 transition-colors duration-300 overflow-y-auto">
      <div className="max-w-[1360px] mx-auto w-full space-y-5">
        {/* Clean Workspace Header */}
        <header className="flex items-center justify-between gap-4 pt-1">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold text-zinc-950 dark:text-white tracking-[-0.03em] leading-tight">
              Settings
            </h1>
            <p className="text-xs sm:text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              Manage your profile, billing, security, and preferences.
            </p>
          </div>

          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-red-300 dark:hover:border-red-900/70 hover:text-red-600 dark:hover:text-red-400 text-zinc-700 dark:text-zinc-300 rounded-lg font-medium text-xs transition-colors active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
            title="Sign Out"
          >
            <LogOut size={14} className="shrink-0" />
            <span>Sign Out</span>
          </button>
        </header>

        {/* Single-Elevation Split Workspace */}
        <div className="bg-white dark:bg-[#111114] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 flex flex-col lg:flex-row min-h-fit lg:h-[calc(100vh-148px)] lg:min-h-[640px] lg:max-h-[960px] relative overflow-visible lg:overflow-hidden">
          {/* Left Navigation Rail */}
          <aside className="w-full lg:w-[272px] shrink-0 bg-[#FAFAFB] dark:bg-[#0D0D10] border-b lg:border-b-0 lg:border-r border-zinc-200/70 dark:border-zinc-800/80 flex flex-col lg:h-full lg:overflow-y-auto no-scrollbar">
            <div className="p-4 sm:p-5 space-y-5">
              {/* Quiet Identity Lockup */}
              <div className="flex items-center gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/80">
                {localProfile?.avatarUrl || localProfile?.avatar_url || localProfile?.avatar || userProfile?.avatarUrl ? (
                  <img
                    src={localProfile?.avatarUrl || localProfile?.avatar_url || localProfile?.avatar || userProfile?.avatarUrl}
                    alt={localProfile?.name || 'User'}
                    className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold text-sm flex items-center justify-center shrink-0">
                    {(localProfile?.name || localProfile?.email || userProfile?.name || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-[13px] text-zinc-950 dark:text-white truncate">
                      {localProfile?.name || userProfile?.name || 'Founder'}
                    </p>
                    <BadgeCheck size={14} className="text-[#EAB308] shrink-0" />
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5 font-mono">
                    {localProfile?.email || userProfile?.email || 'user@connectup.com'}
                  </p>
                </div>
              </div>

              {/* GSAP Gliding Settings Rail */}
              <SettingsTabs
                tabs={tabs}
                activeTab={activeTab}
                onTabChange={(id) => {
                  if (id === 'help') {
                    setIsHelpModalOpen(true);
                    return;
                  }
                  setActiveTab(id);
                }}
              />
            </div>
          </aside>

          {/* Right Content Panel */}
          <div
            ref={contentPanelRef}
            className="flex-1 p-5 sm:p-8 lg:p-10 pb-32 sm:pb-14 bg-white dark:bg-[#111114] overflow-y-auto overscroll-y-auto scroll-smooth lg:h-full focus:outline-none custom-scrollbar"
            style={{ WebkitOverflowScrolling: 'touch' }}
            tabIndex={0}
            aria-label="Settings panel content"
          >
            <div key={activeTab} data-settings-panel>
              {renderTabContent()}
            </div>
          </div>
        </div>
      </div>

      {/* Global In-Settings Action Notification */}
      <AnimatePresence>
        {actionNotice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] max-w-md w-full px-4 pointer-events-none"
          >
            <div className={`p-4 rounded-2xl shadow-xl border backdrop-blur-md flex items-center gap-3 pointer-events-auto ${
              actionNotice.type === 'error'
                ? 'bg-red-50/95 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                : 'bg-zinc-900/95 dark:bg-zinc-800/95 border-zinc-800 dark:border-zinc-700 text-white'
            }`}>
              {actionNotice.type === 'error' ? (
                <AlertTriangle size={18} className="text-red-500 shrink-0" />
              ) : (
                <CheckCircle2 size={18} className="text-amber-400 shrink-0" />
              )}
              <p className="text-xs font-bold flex-1 leading-snug">{actionNotice.message}</p>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="p-1 text-zinc-400 hover:text-white"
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
              onClick={() => !isSubmittingDeactivation && setIsDeactivateModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer rounded-lg"
            >
              <X size={16} />
            </button>

            <div className="w-11 h-11 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center mx-auto border border-amber-500/20">
              <UserMinus size={20} />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">Deactivate Account?</h3>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Your profile & startup pitches will immediately be hidden from swipe discovery and public listings. Your data remains completely safe.
              </p>
            </div>

            <div className="p-3.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200/70 dark:border-zinc-800 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-200 font-medium">
                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                <span>What happens next</span>
              </div>
              <ul className="text-zinc-500 dark:text-zinc-400 text-[12px] leading-relaxed pl-5 list-disc space-y-0.5">
                <li>Pitch cards paused & removed from active feed</li>
                <li>Chats, contacts, and bookmarks preserved</li>
                <li>You can reactivate anytime in seconds</li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 uppercase tracking-[0.06em] block">
                Reason for leaving (Optional)
              </label>
              <select
                value={deactivationReason}
                onChange={(e) => setDeactivationReason(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-[13px] font-medium text-zinc-900 dark:text-white outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer"
              >
                <option value="Taking a temporary break">Taking a temporary break</option>
                <option value="Already closed round / found partner">Already closed round / found partner</option>
                <option value="Stealth mode / product focus">Stealth mode / product focus</option>
                <option value="Privacy reasons">Privacy & personal time</option>
                <option value="Other">Other reason</option>
              </select>
            </div>

            <div className="pt-1 flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => setIsDeactivateModalOpen(false)}
                disabled={isSubmittingDeactivation}
                className="flex-1 py-2.5 bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-medium rounded-lg text-[13px] transition-colors cursor-pointer whitespace-nowrap"
              >
                Keep Account Active
              </button>

              <button
                type="button"
                onClick={handleConfirmDeactivate}
                disabled={isSubmittingDeactivation}
                className="flex-1 py-2.5 bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 font-semibold rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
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
            type: 'success'
          });
          setTimeout(() => setActionNotice(null), 5000);
        }}
      />
    </div>
  );
};
