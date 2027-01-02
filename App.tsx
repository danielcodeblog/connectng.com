/// <reference types="vite/client" />
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  LayoutDashboard, Users, MessageCircle, Settings, ChevronRight, 
  Lock, Bell, Languages, ChevronLeft, User, KeyRound, Shield,  MapPin, Mail, Loader2, Check, Building2, Receipt, Download, Banknote, ArrowRight, Calendar, Clock, X, UserMinus, AlertTriangle, AlertCircle, Compass, Inbox, ScrollText, Home, Search, Plus, Power, Award, BellRing, Eye, EyeOff, LifeBuoy, BadgeCheck, Sun, Moon
} from 'lucide-react';
import { UserRole, AppState, Startup } from './types';
import { AdminAccessState, EMPTY_ADMIN_ACCESS, FULL_ADMIN_ACCESS } from './lib/adminPermissions';
import { DEFAULT_SITE_URL, getRouteSeoMeta } from './lib/seoConfig';
import { motion, AnimatePresence } from 'motion/react';
import { SplashScreen } from './components/SplashScreen';
import { Button } from './components/Button';
import { StorageService } from './services/storageService';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { installAudioUnlockListeners, playChatNotificationSound, unlockNotificationAudio } from './services/soundService';
import LandingSite from './components/LandingSite';
import FounderDashboard, { clearFounderDashboardCache } from './components/founderdashboard';
import SwipeDeck, { clearSwipeDeckCache } from './components/swipedeck';
import ChatInterface from './components/ChatInterface';
import CommunityFeed from './components/communityfeed';
import AuthScreen from './components/AuthScreen';
import { AdminAuthScreen } from './components/AdminAuthScreen';
import UserProfileView from './components/UserProfileView';
import { CreatePostModal } from './components/CreatePostModal';
import { LimelightNav } from './components/LimelightNav';
import { LegalView } from './components/LegalView';
import { SideNav } from './components/SideNav';
import { SettingsView } from './components/SettingsView';
import { ProCommunityGate } from './components/ProCommunityGate';
import { ContactPage } from './components/ContactPage';
import { BlogPage } from './components/BlogPage';
import AdminDashboard from './components/AdminDashboard';
// @ts-ignore
import { PaystackButton } from 'react-paystack';
import authImage from './src/assets/images/com.png';
import comImage from './src/assets/images/kio.jpg';



// Notification Toast Component
const NotificationToast = React.memo(({ 
    notification, 
    onClick, 
    onDismiss 
}: { 
    notification: { sender: string, avatar?: string, message: string, userId: string, type?: 'error' | 'message' | 'system' } | null, 
    onClick: () => void, 
    onDismiss: () => void 
}) => {
    if (!notification) return null;

    const isError = notification.type === 'error';
    const isSystem = notification.type === 'system';
    const isMessage = notification.type === 'message';
    const title = notification.sender || (isError ? 'Error' : isSystem ? 'Update' : 'Notification');

    return (
        <motion.div 
            key="notification-toast"
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            initial={{ y: -24, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -16, opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.6, bottom: 0.08 }}
            onDragEnd={(_, info) => {
                if (info.offset.y < -36) {
                    onDismiss();
                }
            }}
            className="fixed top-4 left-4 right-4 sm:top-5 sm:right-5 sm:left-auto z-[70] flex justify-center sm:justify-end pointer-events-none"
        >
            <div 
                className={`pointer-events-auto w-full max-w-[360px] rounded-2xl p-3.5 pr-3 flex items-start gap-3 backdrop-blur-xl bg-white/95 dark:bg-[#141418]/95 border shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)] cursor-pointer transition-colors hover:bg-white dark:hover:bg-[#19191F] ${
                    isError
                        ? 'border-red-200/90 dark:border-red-900/60'
                        : 'border-zinc-200/85 dark:border-zinc-800/90'
                }`}
                onClick={(e) => {
                    if (e.defaultPrevented) return;
                    onClick();
                }}
            >
                {notification.avatar ? (
                    <img
                        src={notification.avatar}
                        alt={title}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-xl object-cover border border-zinc-200/80 dark:border-zinc-700 shrink-0 mt-0.5"
                        loading="lazy"
                    />
                ) : isError ? (
                    <div className="w-8 h-8 rounded-xl bg-red-500/10 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertCircle size={16} />
                    </div>
                ) : isSystem ? (
                    <div className="w-8 h-8 rounded-xl bg-zinc-950 dark:bg-[#EAB308] text-white dark:text-zinc-950 flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={15} strokeWidth={2.5} />
                    </div>
                ) : (
                    <div className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 mt-0.5">
                        <Bell size={15} />
                    </div>
                )}

                <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-[13px] font-semibold tracking-tight truncate ${
                            isError ? 'text-red-700 dark:text-red-400' : 'text-zinc-950 dark:text-zinc-50'
                        }`}>
                            {title}
                        </h4>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-zinc-500 shrink-0">
                            {isMessage ? 'Now' : ''}
                        </span>
                    </div>
                    <p className={`text-xs leading-relaxed mt-0.5 line-clamp-2 ${
                        isError ? 'text-red-600/90 dark:text-red-300/90' : 'text-zinc-600 dark:text-zinc-400'
                    }`}>
                        {notification.message}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDismiss();
                    }}
                    aria-label="Dismiss notification"
                    className="p-1.5 -mt-0.5 -mr-0.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
                >
                    <X size={14} />
                </button>
            </div>
        </motion.div>
    );
});

NotificationToast.displayName = 'NotificationToast';

const hasAuthCallbackParams = () => {
  const search = window.location.search.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    search.includes('code=') ||
    search.includes('token_hash=') ||
    search.includes('type=recovery') ||
    hash.includes('type=recovery') ||
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    hash.includes('error=') ||
    hash.includes('error_description=')
  );
};

const clearAuthCallbackParamsFromUrl = () => {
  try {
    const cleanPath = window.location.pathname || '/';
    window.history.replaceState({}, '', cleanPath);
  } catch {}
};

const hasStoredSupabaseSession = (): boolean => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const token = parsed?.access_token || parsed?.currentSession?.access_token;
        const refresh = parsed?.refresh_token || parsed?.currentSession?.refresh_token;
        if (token || refresh) return true;
      }
    }
  } catch {}
  return false;
};

const App = () => {
  const initialPathnameRef = useRef<string>(window.location.pathname.toLowerCase());
  const [appState, setAppState] = useState<AppState>(() => {
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    const rawLoggedInFlag = localStorage.getItem('connectup_logged_in') === 'true';
    const hasRealSession = isSupabaseConfigured ? hasStoredSupabaseSession() : rawLoggedInFlag;
    if (rawLoggedInFlag && isSupabaseConfigured && !hasRealSession) {
      localStorage.removeItem('connectup_logged_in');
    }
    const isLoggedIn = rawLoggedInFlag && hasRealSession;
    const isAdminRequested = pathname === '/admin' || pathname.startsWith('/admin') || hash === '#admin' || search.includes('admin=true');
    const isAuthRequested =
      pathname === '/signin' ||
      pathname === '/signup' ||
      pathname === '/auth' ||
      hash === '#signin' ||
      hash === '#signup' ||
      hash === '#auth';
    if (isAdminRequested) {
      if (isLoggedIn) {
        return 'MAIN_APP';
      }
      return 'ADMIN_AUTH' as any;
    }
    if (pathname === '/blog' || pathname.startsWith('/blog/') || hash === '#blog') {
      return 'BLOG';
    }
    if (pathname === '/contact' || hash === '#contact') {
      if (!isLoggedIn) {
        return 'CONTACT';
      }
    }
    if (isAuthRequested) {
      if (isLoggedIn) {
        return 'MAIN_APP';
      }
      return 'AUTH';
    }
    if (isLoggedIn) {
      return 'MAIN_APP';
    }
    return 'INITIALIZING';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('connectup_theme') as 'light' | 'dark') || 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('connectup_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  }, []);

  const handleSetTheme = useCallback((newTheme: 'light' | 'dark') => {
    setTheme(newTheme);
  }, []);

  const [role, setRole] = useState<UserRole>(() => {
    const pathname = window.location.pathname.toLowerCase();
    if (pathname === '/founders' || pathname === '/founder') return UserRole.FOUNDER;
    if (pathname === '/investor' || pathname === '/investors') return UserRole.INVESTOR;
    const cachedRole = localStorage.getItem('connectup_cached_role') as UserRole;
    if (cachedRole === UserRole.FOUNDER || cachedRole === UserRole.INVESTOR) return cachedRole;
    return UserRole.INVESTOR;
  });
  const [isRoleResolved, setIsRoleResolved] = useState<boolean>(() => {
    const pathname = window.location.pathname.toLowerCase();
    if (pathname === '/founders' || pathname === '/founder' || pathname === '/investor' || pathname === '/investors') return true;
    const cachedRole = localStorage.getItem('connectup_cached_role') as UserRole;
    return cachedRole === UserRole.FOUNDER || cachedRole === UserRole.INVESTOR;
  });
  const [verifiedAdmin, setVerifiedAdmin] = useState<boolean>(false);
  const [adminAccess, setAdminAccess] = useState<AdminAccessState>(EMPTY_ADMIN_ACCESS);
  const pendingAdminRouteRef = useRef<boolean>((() => {
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return pathname === '/admin' || pathname.startsWith('/admin') || hash === '#admin' || search.includes('admin=true');
  })());
  const [currentView, setCurrentView] = useState<string>(() => {
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    const isAdminRequested = pathname === '/admin' || pathname.startsWith('/admin') || hash === '#admin' || search.includes('admin=true');
    if (isAdminRequested) {
      return 'home';
    }
    if (pathname === '/chat' || pathname === '/messages') return 'messages';
    if (pathname === '/community') return 'community';
    if (pathname === '/bookmarks') return 'bookmarks';
    if (pathname === '/profile') return 'profile';
    if (pathname === '/settings') return 'settings';
    if (pathname === '/contact') return 'contact';
    if (pathname === '/founders' || pathname === '/founder' || pathname === '/investor' || pathname === '/investors' || pathname === '/home' || pathname === '/') return 'home';

    const savedView = localStorage.getItem('connectup_current_view');
    return savedView && savedView !== 'admin' ? savedView : 'home';
  });
  const [activeStartupIdForChat, setActiveStartupIdForChat] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [globalLegalView, setGlobalLegalView] = useState<'privacy' | 'terms' | null>(() => {
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    if (pathname === '/privacy' || hash === '#privacy') return 'privacy';
    if (pathname === '/terms' || hash === '#terms') return 'terms';
    return null;
  });
  const [isEditingDeck, setIsEditingDeck] = useState(false);
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [postToQuote, setPostToQuote] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly' | 'free'>('monthly');
  const [settingsTab, setSettingsTab] = useState<string>('profile');
  const [hasUsedTrial, setHasUsedTrial] = useState(false);
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [isCommunityModalOpen, setIsCommunityModalOpen] = useState(false);
  const [communityRefreshTrigger, setCommunityRefreshTrigger] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [authInitialMode, setAuthInitialMode] = useState<'user' | 'admin'>('user');
  const [authInitialIsSignUp, setAuthInitialIsSignUp] = useState<boolean>(() => {
    const pathname = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    return pathname === '/signup' || hash === '#signup';
  });
  const [authInitialView, setAuthInitialView] = useState<'auth' | 'forgotPassword'>('auth');
  const [isAccountDeactivated, setIsAccountDeactivated] = useState<boolean>(false);
  const [isPasswordRecoveryOpen, setIsPasswordRecoveryOpen] = useState<boolean>(() => {
    const combined = `${window.location.search}&${window.location.hash}`.toLowerCase();
    return combined.includes('type=recovery');
  });
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryLinkInvalid, setRecoveryLinkInvalid] = useState(false);
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [showRecoveryConfirmPassword, setShowRecoveryConfirmPassword] = useState(false);
  const [isUpdatingRecoveryPassword, setIsUpdatingRecoveryPassword] = useState(false);

  const handleLoginClick = useCallback(() => {
    setAuthInitialView('auth');
    setAuthInitialIsSignUp(false);
    setAppState('AUTH');
  }, []);

  const handleSignUpClick = useCallback(() => {
    setAuthInitialView('auth');
    setAuthInitialIsSignUp(true);
    setAppState('AUTH');
  }, []);

  const handleRequestFreshResetLink = useCallback(() => {
    clearAuthCallbackParamsFromUrl();
    setRecoveryPassword('');
    setRecoveryConfirmPassword('');
    setRecoveryError(null);
    setRecoveryLinkInvalid(false);
    setIsPasswordRecoveryOpen(false);
    setAuthInitialIsSignUp(false);
    setAuthInitialView('forgotPassword');
    setAppState('AUTH');
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryLinkInvalid(false);
        setRecoveryError(null);
        setIsPasswordRecoveryOpen(true);
      }
    });

    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);

    const urlError = searchParams.get('error') || hashParams.get('error');
    const urlErrorCode = (searchParams.get('error_code') || hashParams.get('error_code') || '').toLowerCase();
    const urlErrorDesc = searchParams.get('error_description') || hashParams.get('error_description');
    const urlType = (searchParams.get('type') || hashParams.get('type') || '').toLowerCase();
    const tokenHash = searchParams.get('token_hash') || hashParams.get('token_hash');

    if (urlError || urlErrorCode || urlErrorDesc) {
      const isRecoveryRelated =
        urlType === 'recovery' ||
        urlErrorCode === 'otp_expired' ||
        /otp|token|expired|recovery|reset/i.test(`${urlError || ''} ${urlErrorDesc || ''}`);
      if (isRecoveryRelated) {
        const readableDesc = urlErrorDesc
          ? decodeURIComponent(urlErrorDesc.replace(/\+/g, ' '))
          : 'This password reset link has expired or is invalid.';
        setRecoveryError(
          urlErrorCode === 'otp_expired'
            ? 'This password reset link has expired. Please request a new one below.'
            : readableDesc
        );
        setRecoveryLinkInvalid(true);
        setIsPasswordRecoveryOpen(true);
        clearAuthCallbackParamsFromUrl();
      }
    } else if (tokenHash && urlType === 'recovery') {
      (async () => {
        try {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (error) throw error;
          setRecoveryLinkInvalid(false);
          setRecoveryError(null);
          setIsPasswordRecoveryOpen(true);
        } catch (err: any) {
          setRecoveryError(err?.message || 'This password reset link has expired or is invalid. Please request a new one.');
          setRecoveryLinkInvalid(true);
          setIsPasswordRecoveryOpen(true);
        } finally {
          clearAuthCallbackParamsFromUrl();
        }
      })();
    }

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Persist view state to localStorage
  useEffect(() => {
    localStorage.setItem('connectup_current_view', currentView);
  }, [currentView]);

  // Helper to resolve canonical URL path for state, view & role
  const getCanonicalPath = useCallback((state: AppState | string, view: string, userRole: UserRole) => {
    if (state === 'LANDING') return '/';
    if (state === 'BLOG') return '/blog';
    if (state === 'CONTACT') return '/contact';
    if (state === 'AUTH') return authInitialIsSignUp ? '/signup' : '/signin';
    if (state === 'ADMIN_AUTH') return '/admin';
    if (state === 'MAIN_APP') {
      if (view === 'admin') return '/admin';
      if (view === 'messages') return '/chat';
      if (view === 'community') return '/community';
      if (view === 'bookmarks') return '/bookmarks';
      if (view === 'profile') return '/profile';
      if (view === 'settings') return '/settings';
      if (view === 'contact') return '/contact';
      if (view === 'home') {
        if (userRole === UserRole.FOUNDER) return '/founders';
        if (userRole === UserRole.INVESTOR) return '/investor';
        return '/';
      }
    }
    return '/';
  }, [authInitialIsSignUp]);

  const handleCloseLegalView = useCallback(() => {
    setGlobalLegalView(null);
    const currentPath = window.location.pathname.toLowerCase();
    if (currentPath === '/privacy' || currentPath === '/terms') {
      try {
        window.history.pushState({}, '', getCanonicalPath(appState, currentView, role));
      } catch {}
    }
  }, [appState, currentView, role, getCanonicalPath]);

  // Sync document title, meta description, canonical link, and OpenGraph/Twitter tags per route
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    // BlogPage owns metadata & Article JSON-LD when rendering /blog and /blog/:slug
    if (appState === 'BLOG') return;

    const currentPath = window.location.pathname.toLowerCase();
    let seoPath = '/';
    if (globalLegalView === 'privacy') {
      seoPath = '/privacy';
    } else if (globalLegalView === 'terms') {
      seoPath = '/terms';
    } else if (appState === 'CONTACT' || (appState === 'MAIN_APP' && currentView === 'contact')) {
      seoPath = '/contact';
    } else if (appState === 'AUTH') {
      seoPath = authInitialIsSignUp ? '/signup' : '/signin';
    } else if (currentPath === '/faq') {
      seoPath = '/faq';
    } else if (currentPath === '/founders' || currentPath === '/founder') {
      seoPath = '/founders';
    } else if (currentPath === '/investor' || currentPath === '/investors') {
      seoPath = '/investor';
    }

    const origin =
      window.location.hostname === 'connectupp.com' || window.location.hostname.endsWith('.connectupp.com')
        ? window.location.origin
        : DEFAULT_SITE_URL;
    const meta = getRouteSeoMeta(seoPath, origin);

    document.title = meta.title;
    const setMetaContent = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.content = content;
    };
    setMetaContent('meta[name="description"]', meta.description);
    setMetaContent('meta[name="robots"]', meta.robots);
    setMetaContent('meta[property="og:title"]', meta.title);
    setMetaContent('meta[property="og:description"]', meta.description);
    setMetaContent('meta[property="og:url"]', meta.canonicalUrl);
    setMetaContent('meta[property="og:type"]', meta.ogType);
    setMetaContent('meta[property="og:image"]', meta.imageUrl);
    setMetaContent('meta[name="twitter:title"]', meta.title);
    setMetaContent('meta[name="twitter:description"]', meta.description);
    setMetaContent('meta[name="twitter:url"]', meta.canonicalUrl);
    setMetaContent('meta[name="twitter:image"]', meta.imageUrl);

    const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.href = meta.canonicalUrl;
  }, [appState, currentView, globalLegalView, role, authInitialIsSignUp]);

  // Sync browser URL location state with appState, currentView, and user role
  useEffect(() => {
    if (appState === 'INITIALIZING' || appState === 'SPLASH') return;
    // Do not overwrite an explicit /admin URL before the DB role check completes
    if (pendingAdminRouteRef.current) return;
    // Wait until session verification confirms currentUserId before pushing MAIN_APP routes
    if (appState === 'MAIN_APP' && !currentUserId) return;
    // Preserve auth/password-recovery query or hash params so Supabase can finish parsing/exchanging them
    if (isPasswordRecoveryOpen || hasAuthCallbackParams()) return;

    const targetPath = getCanonicalPath(appState, currentView, role);
    const currentPath = window.location.pathname.toLowerCase();

    // Preserve deep-linked article URLs (/blog/<slug>) when already inside the Blog view
    if (appState === 'BLOG' && currentPath.startsWith('/blog/')) {
      return;
    }

    // Preserve role/FAQ landing paths (/founders, /investor, /faq) and /privacy, /terms while viewing
    if (
      (appState === 'LANDING' && (currentPath === '/founders' || currentPath === '/investor' || currentPath === '/faq')) ||
      (globalLegalView && (currentPath === '/privacy' || currentPath === '/terms'))
    ) {
      return;
    }

    const normalizedCurrent = currentPath === '' ? '/' : currentPath;
    if (normalizedCurrent !== targetPath && normalizedCurrent !== `${targetPath === '/' ? '' : targetPath}/`) {
      try {
        if (normalizedCurrent === '/home' && targetPath === '/') {
          window.history.replaceState({ appState, currentView, role }, '', targetPath);
        } else {
          window.history.pushState({ appState, currentView, role }, '', targetPath);
        }
      } catch (e) {
        console.warn('History pushState error:', e);
      }
    }
  }, [appState, currentView, role, currentUserId, getCanonicalPath, isPasswordRecoveryOpen, globalLegalView]);

  // Listen for browser navigation events (Back/Forward & hash changes)
  useEffect(() => {
    const handleUrlRouteSync = () => {
      const pathname = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();
      const isLoggedIn = localStorage.getItem('connectup_logged_in') === 'true';

      const isAdminRequested = pathname === '/admin' || pathname.startsWith('/admin') || hash === '#admin' || search.includes('admin=true');

      if (isAdminRequested) {
        const hasStaffConsoleAccess = adminAccess.isStaff && adminAccess.permissions.length > 0;
        if (isLoggedIn && ((verifiedAdmin && role === UserRole.ADMIN) || hasStaffConsoleAccess)) {
          setAppState('MAIN_APP');
          setCurrentView('admin');
        } else if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('home');
          try {
            window.history.pushState({}, '', '/home');
          } catch {}
        } else {
          setAppState('ADMIN_AUTH' as any);
        }
        return;
      }

      if (
        pathname === '/signin' ||
        pathname === '/signup' ||
        pathname === '/auth' ||
        hash === '#signin' ||
        hash === '#signup' ||
        hash === '#auth'
      ) {
        if (!isLoggedIn) {
          setAuthInitialView('auth');
          setAuthInitialIsSignUp(pathname === '/signup' || hash === '#signup');
          setAppState('AUTH');
        } else {
          setAppState('MAIN_APP');
        }
        return;
      }

      if (pathname === '/founders' || pathname === '/founder') {
        setRole(UserRole.FOUNDER);
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('home');
        } else {
          setRole(UserRole.FOUNDER);
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/investor' || pathname === '/investors') {
        setRole(UserRole.INVESTOR);
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('home');
        } else {
          setRole(UserRole.INVESTOR);
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/chat' || pathname === '/messages') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('messages');
        } else {
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/settings') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('settings');
        } else {
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/terms' || hash === '#terms') {
        setGlobalLegalView('terms');
        return;
      }

      if (pathname === '/privacy' || hash === '#privacy') {
        setGlobalLegalView('privacy');
        return;
      }

      if (pathname === '/blog' || pathname.startsWith('/blog/') || hash === '#blog') {
        setAppState('BLOG');
        return;
      }

      if (pathname === '/faq' || hash === '#faq') {
        setAppState('LANDING');
        setTimeout(() => {
          const el = document.getElementById('faq');
          if (el) {
            const offsetPosition = el.getBoundingClientRect().top + window.pageYOffset - 80;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
          }
        }, 120);
        return;
      }

      if (pathname === '/contact' || hash === '#contact') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('contact');
        } else {
          setAppState('CONTACT');
        }
        return;
      }

      if (pathname === '/community') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('community');
        } else {
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/bookmarks') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('bookmarks');
        } else {
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/profile') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('profile');
        } else {
          setAppState('AUTH');
        }
        return;
      }

      if (pathname === '/home' || pathname === '/') {
        if (isLoggedIn) {
          setAppState('MAIN_APP');
          setCurrentView('home');
        } else {
          setAppState('LANDING');
        }
        return;
      }
    };

    window.addEventListener('popstate', handleUrlRouteSync);
    window.addEventListener('hashchange', handleUrlRouteSync);

    return () => {
      window.removeEventListener('popstate', handleUrlRouteSync);
      window.removeEventListener('hashchange', handleUrlRouteSync);
    };
  }, [verifiedAdmin, role, adminAccess]);

  // Presence Update Interval - ONLY during MAIN_APP while tab is visible
  useEffect(() => {
    if (appState !== 'MAIN_APP' || !currentUserId) return;

    const updateIfVisible = () => {
      if (document.visibilityState === 'visible') {
        StorageService.updatePresence();
      }
    };

    updateIfVisible();
    const interval = setInterval(updateIfVisible, 60000); // 1 minute
    document.addEventListener('visibilitychange', updateIfVisible);
    window.addEventListener('focus', updateIfVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', updateIfVisible);
      window.removeEventListener('focus', updateIfVisible);
    };
  }, [appState, currentUserId]);

  const [selectedCommunityProfileId, setSelectedCommunityProfileId] = useState<string | null>(null);

  // Notifications State
  const [notification, setNotification] = useState<{ sender: string, avatar?: string, message: string, userId: string, type?: 'error' | 'message' | 'system' } | null>(null);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const notificationTimeoutRef = useRef<any>(null);

  // Auto-cleanup notification timer on unmount
  useEffect(() => {
    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
    };
  }, []);

  // Settings State
  const [settingsPath, setSettingsPath] = useState<'root' | 'profile' | 'security' | 'password' | 'chat-prefs' | 'terms' | 'privacy' | 'subscription' | 'support'>('root');
  const [chatSounds, setChatSoundsState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('connectup_chat_sounds');
      return saved !== null ? saved === 'true' : true;
    } catch { return true; }
  });
  const setChatSounds = useCallback((enabled: boolean) => {
    setChatSoundsState(enabled);
    try {
      localStorage.setItem('connectup_chat_sounds', String(enabled));
    } catch {}
    if (enabled) {
      unlockNotificationAudio();
    }
  }, []);

  useEffect(() => {
    return installAudioUnlockListeners();
  }, []);
  const [readReceipts, setReadReceiptsState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('connectup_read_receipts');
      return saved !== null ? saved === 'true' : true;
    } catch { return true; }
  });
  const setReadReceipts = useCallback((enabled: boolean) => {
    setReadReceiptsState(enabled);
    try {
      localStorage.setItem('connectup_read_receipts', String(enabled));
    } catch {}
    StorageService.updateUserProfile({ readReceiptsEnabled: enabled }).catch(() => {});
  }, []);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  
  // User Profile State
  const [userProfile, setUserProfile] = useState<{
    name: string;
    title: string;
    email: string;
    location: string;
    age?: number | string | null;
    avatarUrl: string;
    bannerUrl?: string;
    plan?: string;
    role?: UserRole | string;
    billingCycle?: string | null;
    subscriptionEndDate?: string | null;
  }>(() => {
    try {
      const cached = localStorage.getItem('connectup_cached_profile');
      if (cached) {
        const parsed = JSON.parse(cached);
        // Never hydrate bannerUrl from localStorage; always load from database
        if (parsed && typeof parsed === 'object') {
          parsed.bannerUrl = '';
        }
        return parsed;
      }
    } catch (e) {}
    return {
      name: '',
      title: '',
      email: '',
      location: '',
      age: null,
      avatarUrl: '',
      bannerUrl: '',
      plan: 'free',
      billingCycle: null,
      subscriptionEndDate: null,
    };
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize non-privileged role to localStorage (never cache ADMIN privilege)
  useEffect(() => {
    if (role !== UserRole.ADMIN) {
      localStorage.setItem('connectup_cached_role', role);
    } else {
      localStorage.removeItem('connectup_cached_role');
    }
  }, [role]);

  // Synchronize userProfile to localStorage (exclude bannerUrl so banner is strictly DB-backed)
  useEffect(() => {
    if (userProfile && (userProfile.name || userProfile.email)) {
      try {
        const { bannerUrl: _omitBanner, ...cacheableProfile } = userProfile;
        localStorage.setItem('connectup_cached_profile', JSON.stringify(cacheableProfile));
      } catch {}
    }
  }, [userProfile]);

  // Background Session & Role Verification (when bypassing INITIALIZING to MAIN_APP optimistically)
  useEffect(() => {
    const verifySession = async () => {
      if (appState === 'MAIN_APP' && !currentUserId) {
        try {
          await StorageService.init();
          if (StorageService.isMockMode()) {
            pendingAdminRouteRef.current = false;
            setCurrentUserId('mock-user-123');
            return;
          }
          const { data: sessionData } = await supabase.auth.getSession();
          if (!sessionData?.session) {
            pendingAdminRouteRef.current = false;
            console.warn("Session invalid during optimistic load background check. Logging out...");
            const isLandingEntry = initialPathnameRef.current === '/' || initialPathnameRef.current === '/home';
            await clearSessionToState(isLandingEntry ? 'LANDING' : 'AUTH');
            return;
          }
          setCurrentUserId(sessionData.session.user.id);
          let dbRole = await StorageService.checkUserRole(sessionData.session.user.id);
          if (!dbRole) {
            const meta = sessionData.session.user.user_metadata || {};
            const metaRole = String(meta.role || '').toUpperCase();
            const safeFallbackRole = metaRole === 'FOUNDER' ? UserRole.FOUNDER : UserRole.INVESTOR;
            await StorageService.completeUserProfile(
              sessionData.session.user.id,
              sessionData.session.user.email || '',
              safeFallbackRole,
              {
                name: meta.full_name || sessionData.session.user.email?.split('@')[0] || 'Member',
                title: meta.title || '',
                location: meta.location || '',
                age: typeof meta.age === 'number' ? meta.age : undefined,
              }
            );
            dbRole = safeFallbackRole;
          }
          const isAdmin = dbRole === UserRole.ADMIN;
          const dbAccess = isAdmin
            ? FULL_ADMIN_ACCESS
            : await StorageService.getAdminAccess(sessionData.session.user.id);
          const hasConsoleAccess = isAdmin || (dbAccess.isStaff && dbAccess.permissions.length > 0);
          setVerifiedAdmin(isAdmin);
          setAdminAccess(dbAccess);
          const pathname = window.location.pathname.toLowerCase();
          const hash = window.location.hash.toLowerCase();
          const search = window.location.search.toLowerCase();
          const isAdminRequested =
            pendingAdminRouteRef.current ||
            pathname === '/admin' ||
            pathname.startsWith('/admin') ||
            hash === '#admin' ||
            search.includes('admin=true');
          pendingAdminRouteRef.current = false;
          if (hasConsoleAccess && isAdminRequested) {
            if (isAdmin) {
              setRole(UserRole.ADMIN);
            } else if (dbRole) {
              setRole(dbRole);
            }
            setCurrentView('admin');
          } else {
            if (isAdminRequested && !hasConsoleAccess) {
              setCurrentView('home');
              try {
                window.history.pushState({}, '', '/home');
              } catch {}
            }
            if (dbRole) {
              setRole(dbRole);
            }
          }
          setIsRoleResolved(true);
        } catch (e) {
          console.error("Background session check exception:", e);
          pendingAdminRouteRef.current = false;
          setIsRoleResolved(true);
        }
      }
    };
    verifySession();
  }, [appState, currentUserId]);

  // Wrapped create post callback to enforce Pro membership
  const handleOpenCreatePost = useCallback((quotePost: any = null) => {
    const hasProCommunityAccess = userProfile?.plan === 'pro' || (role === UserRole.ADMIN && verifiedAdmin);
    if (hasProCommunityAccess) {
      if (quotePost) {
        setPostToQuote(quotePost);
      } else {
        setPostToQuote(null);
      }
      setIsCreatingPost(true);
    } else {
      setNotification({
        sender: "Pro Community",
        message: "Community posts are exclusive to Pro members.",
        userId: "sys",
        type: 'system'
      });
      setSettingsTab('subscription');
      setCurrentView('settings');
    }
  }, [userProfile, role, verifiedAdmin, setNotification]);

  // Initialize Storage and Check Connection
  useEffect(() => {
    const init = async () => {
       try {
           const status = await StorageService.init();
           
           if (!status.success && !status.isMock) {
               setNotification({
                   sender: "Database Error",
                   message: "Failed to connect to Supabase. Check credentials.",
                   userId: "sys",
                   type: 'error'
               });
           } else if (status.missingTables && status.missingTables.length > 0) {
               setNotification({
                   sender: "Schema Error",
                   message: `Missing tables: ${status.missingTables.join(', ')}.`,
                   userId: "sys",
                   type: 'error'
               });
           }
       } catch (e: any) {
           console.error("Storage initialization failed", e);
           setNotification({
               sender: "Network Error",
               message: e.message || "Failed to reach the database.",
               userId: "sys",
               type: 'error'
           });
       }
    };
    init();
  }, []);

  // Fetch real profile data based on Role
  useEffect(() => {
    const loadProfile = async () => {
      if (appState !== 'MAIN_APP') return;
      
      let uid = currentUserId;
      let email = userProfile.email;

      // In Mock Mode, handle session manually if not set
      if (StorageService.isMockMode() && !uid) {
         uid = 'mock-user-123'; 
         setCurrentUserId(uid);
         email = 'demo@connectup.com';
      } else if (!uid) {
          try {
             const { data, error } = await supabase.auth.getSession();
             if (error) {
                if (error.message?.includes('Refresh Token Not Found')) {
                    const isLandingEntry = initialPathnameRef.current === '/' || initialPathnameRef.current === '/home';
                    await clearSessionToState(isLandingEntry ? 'LANDING' : 'AUTH');
                    return;
                }
                throw error;
             }
             if (!data.session) {
               console.warn("Session expired or invalid during profile load");
               const isLandingEntry = initialPathnameRef.current === '/' || initialPathnameRef.current === '/home';
               await clearSessionToState(isLandingEntry ? 'LANDING' : 'AUTH');
               return;
             }
             uid = data.session.user.id;
             email = data.session.user.email || '';
             setCurrentUserId(uid);
          } catch(e) {
             // Handle network errors during profile load if somehow we aren't in mock mode
             console.error("Profile load error", e);
          }
      }
      
      if (!uid) return;
      
      // Enforce transaction-based plan verification
      const verifiedPlan = await StorageService.performDataCheck();
      const profile = await StorageService.getUserProfile(uid);
      
      if (profile) {
        let currentProfile = profile;
        if (verifiedPlan) currentProfile.plan = verifiedPlan;

        if (currentProfile.role && currentProfile.role !== role) {
           setRole(currentProfile.role);
        }
        setIsRoleResolved(true);

        if (currentProfile.isDeactivated !== undefined || currentProfile.isActive !== undefined) {
           setIsAccountDeactivated(currentProfile.isDeactivated || currentProfile.isActive === false || false);
        } else {
           setIsAccountDeactivated(StorageService.isAccountDeactivated(uid));
        }

        if (currentProfile.readReceiptsEnabled !== undefined) {
           setReadReceiptsState(currentProfile.readReceiptsEnabled);
           try {
             localStorage.setItem('connectup_read_receipts', String(currentProfile.readReceiptsEnabled));
           } catch {}
        }

        setUserProfile(prev => {
           const nextProfile = {
             ...prev,
             name: currentProfile.name || prev.name || '',
             title: currentProfile.title || prev.title || '',
             avatarUrl: currentProfile.avatarUrl || prev.avatarUrl || '',
             bannerUrl: currentProfile.bannerUrl !== undefined ? currentProfile.bannerUrl : (prev.bannerUrl || ''),
             location: currentProfile.location || prev.location || '',
             age: currentProfile.age !== undefined ? currentProfile.age : (prev.age ?? null),
             email: email || currentProfile.email || prev.email,
             plan: currentProfile.plan || prev.plan,
             role: currentProfile.role || prev.role,
             billingCycle: currentProfile.billingCycle !== undefined ? currentProfile.billingCycle : prev.billingCycle,
             subscriptionEndDate: currentProfile.subscriptionEndDate !== undefined ? currentProfile.subscriptionEndDate : prev.subscriptionEndDate,
             isDeactivated: currentProfile.isDeactivated,
             isActive: currentProfile.isActive
           };
           try {
             const { bannerUrl: _omitBanner, ...cacheableProfile } = nextProfile;
             localStorage.setItem('connectup_cached_profile', JSON.stringify(cacheableProfile));
           } catch {}
           return nextProfile;
        });

        try {
          const txs = await StorageService.getTransactions();
          setTransactions(txs);
          const hasTrialTx = txs.some(tx => tx.billing_cycle === 'trial');
          const identifier = uid || email || 'guest';
          const hasLocalStorageTrial = localStorage.getItem(`trial_used_${identifier}`) === 'true';
          setHasUsedTrial(hasTrialTx || hasLocalStorageTrial);
        } catch (err) {
          console.error("Error loading trial status:", err);
        }
      } else if (email) {
          // Fallback if profile row is missing but user is authenticated
          setUserProfile(prev => ({
              ...prev,
              name: prev.name || email.split('@')[0],
              email: email
          }));
      }
    };
    loadProfile();
  }, [appState, role, currentUserId]);

  // Global Message Subscription
  useEffect(() => {
      if (appState !== 'MAIN_APP' || !currentUserId) return;

      const sub = StorageService.subscribeToGlobalMessages(async (msg) => {
          if (msg._table === 'chats' || (msg._eventType && msg._eventType !== 'INSERT')) return;
          if (!msg.sender_id || msg.sender_id === currentUserId) return;

          // Acknowledge delivery in real time since this user's client received the event online
          if (msg.id) {
              StorageService.markMessageAsDelivered(msg.id).catch(() => {});
          }

          if (currentView !== 'messages') {
              setHasUnreadMessages(true);
              if (chatSounds) {
                  playChatNotificationSound();
              }
              
              const profile = await StorageService.getUserProfile(msg.sender_id);
              if (profile) {
                  const content = msg.content || (msg.type === 'image' ? 'Sent an image' : 'Sent a message');
                  
                  setNotification({
                      sender: profile.name,
                      avatar: profile.avatarUrl,
                      message: content,
                      userId: msg.sender_id,
                      type: 'message' 
                  });

                  if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
                  notificationTimeoutRef.current = setTimeout(() => {
                      setNotification(null);
                  }, 3000);
              }
          }
      });

      return () => {
          sub.unsubscribe();
      };
  }, [appState, currentUserId, currentView, chatSounds]);

  // Refresh transactions whenever user navigates to settings view
  useEffect(() => {
    if (appState === 'MAIN_APP' && currentView === 'settings') {
      StorageService.getTransactions().then((txs) => {
        if (txs) setTransactions(txs);
      }).catch(() => {});
    }
  }, [appState, currentView]);

  // Initializing Auth
  useEffect(() => {
    const initialize = async () => {
      try {
        const pathname = window.location.pathname.toLowerCase();
        const hash = window.location.hash.toLowerCase();
        const search = window.location.search.toLowerCase();
        const isAdminRequested = pathname === '/admin' || pathname.startsWith('/admin') || hash === '#admin' || search.includes('admin=true');

        await StorageService.init();
        
        if (StorageService.isMockMode()) {
          const isMockLoggedIn = localStorage.getItem('connectup_logged_in') === 'true';
          if (isMockLoggedIn) {
            setCurrentUserId('mock-user-123');
            setAppState('MAIN_APP');
            if (isAdminRequested) {
              if (role === UserRole.ADMIN) {
                setCurrentView('admin');
              } else {
                setCurrentView('home');
                setNotification({
                  sender: 'System',
                  message: 'Access Denied: Regular accounts cannot access the Admin Portal.',
                  userId: 'system',
                  type: 'error'
                });
              }
            }
            return;
          }
          if (isAdminRequested) {
            setAppState('ADMIN_AUTH' as any);
            return;
          }
          setAppState('LANDING');
          return;
        }
        
        const { data: sessionData } = await supabase.auth.getSession();
        
        if (!sessionData?.session) {
          localStorage.removeItem('connectup_logged_in');
          if (isAdminRequested) {
            setAppState('ADMIN_AUTH' as any);
            return;
          }
          if (appState === 'INITIALIZING') {
            setAppState('LANDING');
          }
          return;
        }

        // Strictly query database for user role, hydrating from confirmed user_metadata if profile row wasn't created yet
        let userRole = await StorageService.checkUserRole(sessionData.session.user.id);
        if (!userRole) {
          const meta = sessionData.session.user.user_metadata || {};
          const metaRole = String(meta.role || '').toUpperCase();
          const safeFallbackRole = metaRole === 'FOUNDER' ? UserRole.FOUNDER : UserRole.INVESTOR;
          await StorageService.completeUserProfile(
            sessionData.session.user.id,
            sessionData.session.user.email || '',
            safeFallbackRole,
            {
              name: meta.full_name || sessionData.session.user.email?.split('@')[0] || 'Member',
              title: meta.title || '',
              location: meta.location || '',
              age: typeof meta.age === 'number' ? meta.age : undefined,
            }
          );
          userRole = (await StorageService.checkUserRole(sessionData.session.user.id)) || safeFallbackRole;
        }
        const isAdmin = userRole === UserRole.ADMIN;
        const dbAccess = isAdmin
          ? FULL_ADMIN_ACCESS
          : await StorageService.getAdminAccess(sessionData.session.user.id);
        const hasConsoleAccess = isAdmin || (dbAccess.isStaff && dbAccess.permissions.length > 0);
        setVerifiedAdmin(isAdmin);
        setAdminAccess(dbAccess);

        if (userRole) {
          setRole(userRole);
          setIsRoleResolved(true);
          if (sessionData.session.user.email) {
            setUserProfile(prev => ({ ...prev, email: sessionData.session.user.email, role: userRole }));
          }
          setCurrentUserId(sessionData.session.user.id);
          localStorage.setItem('connectup_logged_in', 'true');
          setAppState('MAIN_APP');

          if (isAdminRequested) {
            if (hasConsoleAccess) {
              setCurrentView('admin');
            } else {
              setCurrentView('home');
              try { window.history.pushState({}, '', '/'); } catch {}
              setNotification({
                sender: 'System',
                message: 'Access Denied: Your account does not have administrator privileges in the database.',
                userId: 'system',
                type: 'error'
              });
            }
          }
        } else {
          setAppState('AUTH');
        }
      } catch (e) {
        console.error("Initialization error:", e);
        localStorage.removeItem('connectup_logged_in');
        if (appState === 'INITIALIZING') {
          setAppState('LANDING');
        }
      }
    };
    
    if (appState === 'INITIALIZING') {
      initialize();
    }
  }, [appState]);

  const handleNavigateToSubscription = useCallback(() => {
    setSettingsTab('subscription');
    setCurrentView('settings');
  }, []);

  const handleSplashFinish = useCallback(async () => {
    setAppState('MAIN_APP');
    // Respect persisted view
    const savedView = localStorage.getItem('connectup_current_view');
    if (savedView) {
      setCurrentView(savedView);
    }
  }, []);

  const handleAuthComplete = useCallback(async (selectedRole: UserRole, email?: string, accessOverride?: AdminAccessState) => {
    setRole(selectedRole);
    setIsRoleResolved(true);
    const isAdminUser = selectedRole === UserRole.ADMIN;
    setVerifiedAdmin(isAdminUser);
    const resolvedAccess = accessOverride
      ? accessOverride
      : isAdminUser
        ? FULL_ADMIN_ACCESS
        : EMPTY_ADMIN_ACCESS;
    setAdminAccess(resolvedAccess);
    if (email) {
      setUserProfile(prev => ({ ...prev, email, role: selectedRole }));
    } else {
      setUserProfile(prev => ({ ...prev, role: selectedRole }));
    }
    
    if (StorageService.isMockMode()) {
      setCurrentUserId('mock-user-123');
    } else {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        setCurrentUserId(sessionData.session.user.id);
      }
    }

    localStorage.setItem('connectup_logged_in', 'true');
    setAppState('MAIN_APP');
    const canOpenAdmin = isAdminUser || (resolvedAccess.isStaff && resolvedAccess.permissions.length > 0);
    const targetView = canOpenAdmin ? 'admin' : 'home';
    setCurrentView(targetView);
    localStorage.setItem('connectup_current_view', targetView === 'admin' ? 'home' : targetView);
  }, []);

  const clearSessionToState = useCallback(async (targetState: AppState) => {
    try {
      if (!StorageService.isMockMode()) {
        await supabase.auth.signOut();
      }
    } catch (e) {
      console.warn("Sign out warning:", e);
    }
    // RESET STATE & CREDENTIALS TO PREVENT SESSION/PROFILE RESIDUE
    clearFounderDashboardCache();
    clearSwipeDeckCache();
    setCurrentUserId(null);
    setVerifiedAdmin(false);
    setAdminAccess(EMPTY_ADMIN_ACCESS);
    setIsRoleResolved(false);
    localStorage.removeItem('connectup_logged_in');
    localStorage.removeItem('connectup_cached_profile');
    localStorage.removeItem('connectup_cached_role');
    localStorage.removeItem('connectup_admin_session_token');
    localStorage.removeItem('sb-token');
    setUserProfile({
      name: '',
      title: '',
      email: '',
      location: '',
      age: null,
      avatarUrl: '',
      bannerUrl: '',
    });
    setAppState(targetState);
    setSettingsPath('root');
    setActiveStartupIdForChat(null);
    setIsCreatingPost(false);
    setHasUnreadMessages(false);
    setNotification(null);
  }, []);

  const handleLogout = useCallback(async () => {
    await clearSessionToState('AUTH');
  }, [clearSessionToState]);

  const handleDeleteAccount = useCallback(async () => {
      setIsDeletingAccount(true);
      try {
          const success = await StorageService.deleteAccount();
          if (success) {
              // RESET STATE
              clearFounderDashboardCache();
              clearSwipeDeckCache();
              setCurrentUserId(null);
              setVerifiedAdmin(false);
              setIsRoleResolved(false);
              localStorage.removeItem('connectup_logged_in');
              localStorage.removeItem('connectup_cached_profile');
              localStorage.removeItem('connectup_cached_role');
              localStorage.removeItem('connectup_admin_session_token');
              localStorage.removeItem('sb-token');
              setUserProfile({
                  name: '',
                  title: '',
                  email: '',
                  location: '',
                  age: null,
                  avatarUrl: '',
                  bannerUrl: '',
              });
              
              setAppState('AUTH');
              setSettingsPath('root');
              setIsConfirmingDelete(false);
          } else {
              setNotification({
                sender: "Account",
                message: "Could not delete account. Please try again later.",
                userId: "sys",
                type: 'error'
              });
          }
      } catch (e) {
          console.error(e);
      } finally {
          setIsDeletingAccount(false);
      }
  }, []);

  const handleDeactivateAccount = useCallback(async (reason?: string) => {
    try {
      const success = await StorageService.deactivateAccount(reason);
      if (success) {
        setIsAccountDeactivated(true);
        setUserProfile(prev => ({ ...prev, isDeactivated: true, isActive: false }));
        setNotification({
          sender: "Account Status",
          message: "Account deactivated. Profile and startups are now hidden from discovery.",
          userId: "system",
          type: 'system'
        });
      }
      return success;
    } catch (e: any) {
      setNotification({
        sender: "Error",
        message: e?.message || "Failed to deactivate account",
        userId: "system",
        type: 'error'
      });
      return false;
    }
  }, []);

  const handleReactivateAccount = useCallback(async () => {
    try {
      const success = await StorageService.reactivateAccount();
      if (success) {
        setIsAccountDeactivated(false);
        setUserProfile(prev => ({ ...prev, isDeactivated: false, isActive: true }));
        setNotification({
          sender: "Welcome Back",
          message: "🎉 Your account is now active and discoverable.",
          userId: "system",
          type: 'system'
        });
      }
      return success;
    } catch (e: any) {
      setNotification({
        sender: "Error",
        message: e?.message || "Failed to reactivate account",
        userId: "system",
        type: 'error'
      });
      return false;
    }
  }, []);

  const handleUpdatePassword = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
        setNotification({
             sender: "Error",
             message: "Password must be at least 6 characters long.",
             userId: "sys",
             type: 'error'
        });
        return;
    }
    if (newPassword !== confirmPassword) {
        setNotification({
             sender: "Error",
             message: "Passwords do not match.",
             userId: "sys",
             type: 'error'
        });
        return;
    }
    setPasswordUpdating(true);
    try {
        if (StorageService.isMockMode()) {
            setNotification({
                 sender: "Password",
                 message: "Password updated successfully (Mock Mode).",
                 userId: "sys",
                 type: 'system'
            });
            setSettingsPath('root');
            setNewPassword('');
            setConfirmPassword('');
            return;
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
        setNotification({
             sender: "Password",
             message: "Password updated successfully.",
             userId: "sys",
             type: 'system'
        });
        setSettingsPath('root');
        setNewPassword('');
        setConfirmPassword('');
    } catch (e: any) {
        console.error(e);
        setNotification({
             sender: "Error",
             message: e.message || "Failed to update password.",
             userId: "sys",
             type: 'error'
        });
    } finally {
        setPasswordUpdating(false);
    }
  }, [newPassword, confirmPassword]);

  const handleSaveProfile = useCallback(async (updatedProfile?: any) => {
    setIsSaving(true);
    try {
      const profileToSave = updatedProfile || userProfile;
      const normalizedAge = profileToSave.age !== undefined && profileToSave.age !== null && profileToSave.age !== ''
        ? Number(profileToSave.age)
        : null;
      await StorageService.updateUserProfile({
        name: profileToSave.name,
        title: profileToSave.title,
        avatarUrl: profileToSave.avatarUrl,
        location: profileToSave.location,
        email: profileToSave.email,
        age: normalizedAge
      });
      if (updatedProfile) {
        const nextProfile = { ...updatedProfile, bannerUrl: userProfile.bannerUrl || '', age: normalizedAge };
        setUserProfile(nextProfile);
        try {
          const { bannerUrl: _omitBanner, ...cacheableProfile } = nextProfile;
          localStorage.setItem('connectup_cached_profile', JSON.stringify(cacheableProfile));
        } catch {}
      }
      setIsSaving(false);
    } catch (error) {
      setIsSaving(false);
    }
  }, [userProfile]);

  const handleAvatarChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        setIsUploadingAvatar(true);
        const file = e.target.files[0];
        const url = await StorageService.uploadProfilePicture(file);
        if (url) {
            setUserProfile(prev => ({ ...prev, avatarUrl: url }));
            await StorageService.updateUserProfile({ avatarUrl: url });
        }
        setIsUploadingAvatar(false);
    }
  }, []);

  const handleBannerChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerError(null);
    setBannerSuccess(null);
    if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) {
      setBannerError('SVG files are not supported. Please choose a PNG, JPG, WEBP, or GIF image.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBannerError('Banner image must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }
    setIsUploadingBanner(true);
    try {
      const result = await StorageService.saveProfileBanner(file);
      if (result.ok && result.bannerUrl) {
        setUserProfile(prev => ({ ...prev, bannerUrl: result.bannerUrl || '' }));
        setBannerSuccess('Banner updated.');
        setTimeout(() => setBannerSuccess(null), 3500);
      } else {
        setBannerError(result.error || 'Could not save banner. Please try again.');
      }
    } catch (err: any) {
      setBannerError(err?.message || 'Failed to save banner. Please try again.');
    } finally {
      setIsUploadingBanner(false);
      e.target.value = '';
    }
  }, []);

  const handleRemoveBanner = useCallback(async () => {
    setBannerError(null);
    setBannerSuccess(null);
    setIsUploadingBanner(true);
    try {
      const result = await StorageService.removeProfileBanner();
      if (result.ok) {
        setUserProfile(prev => ({ ...prev, bannerUrl: '' }));
        setBannerSuccess('Banner removed.');
        setTimeout(() => setBannerSuccess(null), 3000);
      } else {
        setBannerError(result.error || 'Could not remove banner. Please try again.');
      }
    } catch (err: any) {
      setBannerError(err?.message || 'Failed to remove banner. Please try again.');
    } finally {
      setIsUploadingBanner(false);
    }
  }, []);

  const handleMatch = useCallback((startup: Startup) => {
    setActiveStartupIdForChat(startup.id);
    setCurrentView('messages');
    setIsCreatingPost(false); // Reset
  }, []);

  const handleNavClick = useCallback((view: string) => {
    setCurrentView(view);
    setIsCreatingPost(false); // Reset
    if (view === 'messages') {
        setHasUnreadMessages(false);
    }
    if (view !== 'messages') {
      setActiveStartupIdForChat(null);
      setIsChatOpen(false);
    }
  }, []);

  const handleNotificationClick = useCallback(() => {
      if (notification && notification.type === 'message') {
          setActiveStartupIdForChat(notification.userId); 
          setCurrentView('messages');
          setNotification(null);
          setHasUnreadMessages(false);
          setIsCreatingPost(false); // Reset
      } else {
          setNotification(null); // Just dismiss for error/system clicks
      }
  }, [notification]);

  const viewIndex = useMemo(() => {
    if (currentView === 'home') return 0;
    if (currentView === 'community' || currentView === 'bookmarks') return 1;
    if (currentView === 'messages') return 2;
    if (currentView === 'settings') return 3;
    return 0;
  }, [currentView]);

  const handleConnect = useCallback((targetId: string) => {
      if (targetId === currentUserId) return;
      setActiveStartupIdForChat(targetId);
      setCurrentView('messages');
  }, [currentUserId]);

  const handleCommunityMessage = useCallback((uid: string) => {
      if (uid === currentUserId) return;
      setSelectedCommunityProfileId(null);
      setActiveStartupIdForChat(uid);
      setCurrentView('messages');
  }, [currentUserId]);

  const handleStartFreeTrial = useCallback(async () => {
    if (!userProfile) return;
    if (hasUsedTrial) {
      setNotification({
        sender: "Subscription",
        message: "You have already used your 1-week free trial. Please select a plan to continue.",
        userId: "sys",
        type: 'error'
      });
      return;
    }
    setIsProcessing(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Authentication required');

      const res = await fetch('/api/user/start-trial', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result?.success) {
        throw new Error(result?.error || 'Failed to start free trial.');
      }

      const identifier = currentUserId || userProfile.email || 'guest';
      localStorage.setItem(`trial_used_${identifier}`, 'true');
      setHasUsedTrial(true);

      setUserProfile(prev => prev ? ({
        ...prev,
        plan: 'pro',
        billingCycle: result.billingCycle || 'trial',
        subscriptionEndDate: result.subscriptionEndDate
      }) : null);

      try {
        const txs = await StorageService.getTransactions();
        setTransactions(txs);
      } catch {}

      setNotification({
        sender: "Subscription",
        message: "Your 1-week free trial has started!",
        userId: "sys",
        type: 'system'
      });
      setSettingsPath('root');
    } catch (e: any) {
      console.error('Free trial start error:', e);
      setNotification({
        sender: "Error",
        message: e?.message || "Failed to start free trial. Please try again later.",
        userId: "sys",
        type: 'error'
      });
    } finally {
      setIsProcessing(false);
    }
  }, [userProfile, hasUsedTrial, currentUserId, setNotification, setHasUsedTrial]);

  const handlePaystackSuccess = useCallback(async (reference: any, cycleOverride?: 'monthly' | 'yearly') => {
    if (!userProfile) return;
    setIsProcessing(true);
    const checkoutCycle: 'monthly' | 'yearly' = cycleOverride || (billingCycle === 'yearly' ? 'yearly' : 'monthly');
    const amount = checkoutCycle === 'yearly' ? 29 : 5;

    const endDate = new Date();
    if (checkoutCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else {
      endDate.setMonth(endDate.getMonth() + 1);
    }

    const refString = typeof reference === 'string'
      ? reference
      : (reference?.reference || reference?.trxref || reference?.transaction || '');

    if (!refString) {
      setIsProcessing(false);
      setNotification({
        sender: "Payment Error",
        message: "Missing payment reference. Please contact support if you were charged.",
        userId: "sys",
        type: 'error'
      });
      return;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      // Verify payment strictly on server before updating subscription state
      const verifyRes = await fetch('/api/verify-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reference: refString, billingCycle: checkoutCycle, amount, plan: 'pro' }),
      });

      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || (!verifyData.success && !verifyData.status)) {
        throw new Error(verifyData.error || `Payment verification failed (${verifyRes.status})`);
      }

      const finalEndDate = verifyData.data?.subscriptionEndDate || endDate.toISOString();
      const finalCycle = verifyData.data?.billingCycle || checkoutCycle;

      const verifiedProfile = {
        ...userProfile,
        plan: 'pro',
        billingCycle: finalCycle,
        subscriptionEndDate: finalEndDate
      };

      setUserProfile(verifiedProfile);
      try {
        localStorage.setItem('connectup_cached_profile', JSON.stringify(verifiedProfile));
      } catch (e) {}

      try {
        const txs = await StorageService.getTransactions();
        setTransactions(txs);
      } catch (e) {}

      setNotification({
        sender: "Subscription Active",
        message: `You are now on Pro Connect (${finalCycle === 'yearly' ? '1 Year Annual' : 'Monthly'})! Enjoy premium features.`,
        userId: "sys",
        type: 'system'
      });

      setSettingsTab('subscription');
    } catch (e: any) {
      console.error('Subscription verification error:', e);
      setNotification({
        sender: "Verification Failed",
        message: e?.message || "Could not verify payment with our server. Please contact support.",
        userId: "sys",
        type: 'error'
      });
    } finally {
      setIsProcessing(false);
    }
  }, [billingCycle, userProfile, setNotification]);

  const handleSubscribe = useCallback(() => {
    setNotification({
        sender: "Payment",
        message: "Redirecting to secure gateway...",
        userId: "sys",
        type: 'system'
    });
  }, [setNotification]);

  const handleCancelSubscription = useCallback(async () => {
    setIsCancelModalOpen(false);
    setIsProcessing(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Authentication required');

      const res = await fetch('/api/user/cancel-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result?.success) {
        throw new Error(result?.error || 'Failed to cancel subscription');
      }

      setUserProfile(prev => ({
        ...prev,
        plan: 'free',
        billingCycle: null,
        subscriptionEndDate: null
      }));
      setNotification({
        sender: "Subscription",
        message: "Your subscription has been cancelled.",
        userId: "sys",
        type: 'system'
      });
    } catch (e: any) {
      console.error('Subscription cancellation error:', e);
      setNotification({
        sender: "Error",
        message: e?.message || "Failed to cancel subscription. Please contact support.",
        userId: "sys",
        type: 'error'
      });
    } finally {
      setIsProcessing(false);
    }
  }, [setIsProcessing, setUserProfile]);

  useEffect(() => {
    const fetchTransactions = async () => {
      if (currentView === 'settings' && (settingsPath === 'subscription' || settingsTab === 'subscription')) {
        const txs = await StorageService.getTransactions();
        setTransactions(txs);
        
        const hasTrialTx = txs.some(tx => tx.billing_cycle === 'trial');
        const identifier = currentUserId || userProfile?.email || 'guest';
        const hasLocalStorageTrial = localStorage.getItem(`trial_used_${identifier}`) === 'true';
        setHasUsedTrial(hasTrialTx || hasLocalStorageTrial);
      }
    };
    fetchTransactions();
  }, [currentView, settingsPath, settingsTab, currentUserId, userProfile?.email]);

  const isVerifiedAdmin = role === UserRole.ADMIN && verifiedAdmin;
  const isProCommunityMember = userProfile?.plan === 'pro' || isVerifiedAdmin;

  const mainContent = useMemo(() => {
    if (currentView === 'contact') {
        return <ContactPage />;
    }

    if (currentView === 'community' || currentView === 'bookmarks') {
      if (!isProCommunityMember) {
        return (
          <ProCommunityGate
            onUpgradeToPro={handleNavigateToSubscription}
            onStartFreeTrial={handleStartFreeTrial}
            hasUsedTrial={hasUsedTrial}
            isProcessing={isProcessing}
            onBackToDashboard={() => handleNavClick('home')}
          />
        );
      }
      return (
          <CommunityFeed 
              userProfile={userProfile} 
              initialTab={currentView === 'bookmarks' ? 'bookmarks' : 'for-you'}
              onMessage={handleCommunityMessage} 
              onViewProfile={setSelectedCommunityProfileId} 
              refreshTrigger={communityRefreshTrigger}
              onAddPost={() => handleOpenCreatePost()}
              onQuotePost={(post) => handleOpenCreatePost(post)}
              onModalStateChange={setIsCommunityModalOpen}
              onUpgradeToPro={handleNavigateToSubscription}
              onStartFreeTrial={handleStartFreeTrial}
              hasUsedTrial={hasUsedTrial}
              isProcessing={isProcessing}
          />
      );
    }

    if (currentView === 'profile') {
      return (
        <div className="min-h-screen w-full bg-[#fefce8] dark:bg-zinc-950 flex justify-center items-center py-6 px-4">
          <UserProfileView 
            userId={(userProfile as any)?.id || currentUserId || 'me'} 
            onClose={() => setCurrentView(isProCommunityMember ? 'community' : 'home')} 
            onMessage={handleCommunityMessage}
          />
        </div>
      );
    }

    if (currentView === 'messages') {
      return (
          <ChatInterface 
          role={role} 
          activeStartupId={activeStartupIdForChat} 
          soundEnabled={chatSounds}
          readReceiptsEnabled={readReceipts}
          onChatStateChange={setIsChatOpen}
          onViewProfile={setSelectedCommunityProfileId}
          onClose={() => handleNavClick('home')}
          />
      );
    }
    
    if (currentView === 'home') {
        if (!isRoleResolved) {
            return <div className="h-screen w-full bg-zinc-50/70 dark:bg-zinc-950" />;
        }
        return role === UserRole.INVESTOR ? (
            <SwipeDeck onMatch={handleMatch} userProfile={userProfile} onNavigateToSubscription={handleNavigateToSubscription} /> 
        ) : ( 
            <FounderDashboard 
                userProfile={userProfile} 
                onConnect={handleConnect} 
                isEditingDeck={isEditingDeck}
                onEditStateChange={setIsEditingDeck}
                onPostCreationStateChange={setIsCreatingPost}
                onMeetingModalStateChange={setIsMeetingModalOpen}
                onNavigateHome={() => setCurrentView('home')}
                onNavigateToSubscription={handleNavigateToSubscription}
            /> 
        );
    }
    
    if (currentView === 'admin') {
      const userEmail = userProfile?.email?.toLowerCase() || '';
      const isAdmin = role === UserRole.ADMIN && verifiedAdmin;
      const isStaffAllowed = adminAccess.isStaff && adminAccess.permissions.length > 0;

      if (!isAdmin && !isStaffAllowed) {
        return (
          <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-white dark:bg-zinc-950 text-center font-sans">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-950/50 text-red-600 rounded-full flex items-center justify-center mb-4 border border-red-200 dark:border-red-900/50 shadow-inner">
              <Shield size={32} />
            </div>
            <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 tracking-tight">Access Restricted</h2>
            <p className="text-zinc-500 dark:text-zinc-400 max-w-md mb-6 text-sm font-medium leading-relaxed">
              Account <strong>{userEmail || 'Your account'}</strong> does not have administrator or staff privileges in the database.
            </p>
            <button 
              onClick={() => setCurrentView('home')} 
              className="bg-zinc-900 text-white dark:bg-amber-400 dark:text-zinc-950 px-8 py-3.5 rounded-full font-extrabold text-sm transition-all shadow-md hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              Return to Main Dashboard
            </button>
          </div>
        );
      }

      const effectiveAccess: AdminAccessState = isAdmin ? FULL_ADMIN_ACCESS : adminAccess;

      return (
        <AdminDashboard 
          userProfile={userProfile} 
          adminAccess={effectiveAccess}
          onNavigateHome={() => setCurrentView('home')} 
        />
      );
    }

    if (currentView === 'settings') {
      return (
        <SettingsView
          initialTab={settingsTab}
          userProfile={userProfile}
          transactions={transactions}
          billingCycle={billingCycle}
          setBillingCycle={setBillingCycle}
          onUpdateProfile={handleSaveProfile}
          onAvatarChange={handleAvatarChange}
          onBannerChange={handleBannerChange}
          onRemoveBanner={handleRemoveBanner}
          isUploadingBanner={isUploadingBanner}
          bannerError={bannerError}
          bannerSuccess={bannerSuccess}
          onUpdatePassword={handleUpdatePassword}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSetTheme={handleSetTheme}
          passwordState={{
            new: newPassword,
            setNew: setNewPassword,
            confirm: confirmPassword,
            setConfirm: setConfirmPassword,
            updating: passwordUpdating
          }}
          notificationState={{
            sounds: chatSounds,
            setSounds: setChatSounds,
            readReceipts: readReceipts,
            setReadReceipts: setReadReceipts
          }}
          onLogout={handleLogout}
          onDeleteAccount={() => setIsConfirmingDelete(true)}
          isPro={userProfile?.plan === 'pro'}
          role={role as any}
          onCancelSubscription={handleCancelSubscription}
          hasUsedTrial={hasUsedTrial}
          onStartFreeTrial={handleStartFreeTrial}
          isDeactivated={isAccountDeactivated}
          onDeactivateAccount={handleDeactivateAccount}
          onReactivateAccount={handleReactivateAccount}
          paystackButton={(() => {
            const checkoutCycle: 'monthly' | 'yearly' = billingCycle === 'yearly' ? 'yearly' : 'monthly';
            const isCurrentCycleActive = userProfile?.plan === 'pro' && userProfile?.billingCycle === checkoutCycle;
            const publicKey = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_PAYSTACK_PUBLIC_KEY) || (typeof process !== 'undefined' && (process as any).env && ((process as any).env.VITE_PAYSTACK_PUBLIC_KEY || (process as any).env.PAYSTACK_PUBLIC_KEY)) || '';
            return (
              <PaystackButton
                key={`paystack-${checkoutCycle}`}
                {...{
                  email: userProfile?.email || 'user@connectup.com',
                  amount: (checkoutCycle === 'yearly' ? 2900 : 500) * 1400,
                  metadata: { custom_fields: [], userId: currentUserId || '', billingCycle: checkoutCycle } as any,
                  publicKey,
                  text: isProcessing 
                    ? 'Processing...' 
                    : isCurrentCycleActive
                      ? 'Current Plan Active'
                      : `Pay with Paystack (${checkoutCycle === 'yearly' ? '$29 / year' : '$5 / month'})`,
                  onSuccess: (reference: any) => handlePaystackSuccess(reference, checkoutCycle),
                  onClose: () => setIsProcessing(false),
                  className: `w-full py-3 rounded-xl font-semibold text-xs sm:text-[13px] transition-all border ${
                    isCurrentCycleActive
                      ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 border-transparent cursor-not-allowed'
                      : 'bg-[#EAB308] hover:bg-amber-400 text-zinc-950 border-[#EAB308] active:scale-[0.98] cursor-pointer shadow-xs flex items-center justify-center gap-2'
                  }`
                }}
                disabled={isProcessing || isCurrentCycleActive}
              />
            );
          })()}
          paystackMonthlyButton={(() => {
            const isCurrentMonthlyActive = userProfile?.plan === 'pro' && userProfile?.billingCycle === 'monthly';
            const publicKey = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_PAYSTACK_PUBLIC_KEY) || (typeof process !== 'undefined' && (process as any).env && ((process as any).env.VITE_PAYSTACK_PUBLIC_KEY || (process as any).env.PAYSTACK_PUBLIC_KEY)) || '';
            return (
              <PaystackButton
                key="paystack-monthly"
                {...{
                  email: userProfile?.email || 'user@connectup.com',
                  amount: 500 * 1400,
                  metadata: { custom_fields: [], userId: currentUserId || '', billingCycle: 'monthly' } as any,
                  publicKey,
                  text: isProcessing
                    ? 'Processing...'
                    : isCurrentMonthlyActive
                      ? 'Current Plan Active'
                      : 'Subscribe Monthly ($5/mo)',
                  onSuccess: (reference: any) => handlePaystackSuccess(reference, 'monthly'),
                  onClose: () => setIsProcessing(false),
                  className: `w-full py-2.5 px-4 rounded-xl font-semibold text-xs transition-all border whitespace-nowrap ${
                    isCurrentMonthlyActive
                      ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 border-transparent cursor-not-allowed'
                      : 'bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 active:scale-[0.98] cursor-pointer shadow-xs flex items-center justify-center gap-2'
                  }`
                }}
                disabled={isProcessing || isCurrentMonthlyActive}
              />
            );
          })()}
          paystackYearlyButton={(() => {
            const isCurrentYearlyActive = userProfile?.plan === 'pro' && userProfile?.billingCycle === 'yearly';
            const publicKey = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_PAYSTACK_PUBLIC_KEY) || (typeof process !== 'undefined' && (process as any).env && ((process as any).env.VITE_PAYSTACK_PUBLIC_KEY || (process as any).env.PAYSTACK_PUBLIC_KEY)) || '';
            return (
              <PaystackButton
                key="paystack-yearly"
                {...{
                  email: userProfile?.email || 'user@connectup.com',
                  amount: 2900 * 1400,
                  metadata: { custom_fields: [], userId: currentUserId || '', billingCycle: 'yearly' } as any,
                  publicKey,
                  text: isProcessing
                    ? 'Processing...'
                    : isCurrentYearlyActive
                      ? 'Current Plan Active'
                      : 'Subscribe for 1 Year ($29/yr)',
                  onSuccess: (reference: any) => handlePaystackSuccess(reference, 'yearly'),
                  onClose: () => setIsProcessing(false),
                  className: `w-full py-2.5 px-4 rounded-xl font-semibold text-xs transition-all border whitespace-nowrap ${
                    isCurrentYearlyActive
                      ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-500 border-transparent cursor-not-allowed'
                      : 'bg-[#EAB308] hover:bg-amber-400 text-zinc-950 border-[#EAB308] active:scale-[0.98] cursor-pointer shadow-xs flex items-center justify-center gap-2'
                  }`
                }}
                disabled={isProcessing || isCurrentYearlyActive}
              />
            );
          })()}
        />
      );
    }

    if (!isRoleResolved) {
        return <div className="h-screen w-full bg-zinc-50/70 dark:bg-zinc-950" />;
    }

    return role === UserRole.INVESTOR ? (
        <SwipeDeck onMatch={handleMatch} userProfile={userProfile} onNavigateToSubscription={handleNavigateToSubscription} /> 
    ) : ( 
        <FounderDashboard 
            userProfile={userProfile} 
            onConnect={handleConnect} 
            isEditingDeck={isEditingDeck}
            onEditStateChange={setIsEditingDeck}
            onPostCreationStateChange={setIsCreatingPost}
            onMeetingModalStateChange={setIsMeetingModalOpen}
            onNavigateHome={() => setCurrentView('home')}
            onNavigateToMessages={() => setCurrentView('messages')}
            onNavigateToSubscription={handleNavigateToSubscription}
        /> 
    );
  }, [
      currentView, 
      role, 
      isRoleResolved,
      isProCommunityMember,
      userProfile, 
      activeStartupIdForChat, 
      chatSounds, 
      readReceipts, 
      settingsPath, 
      settingsTab,
      handleNavigateToSubscription,
      handleStartFreeTrial,
      hasUsedTrial,
      isProcessing,
      isEditingDeck, 
      isCreatingPost, 
      handleSaveProfile, 
      handleAvatarChange, 
      handleBannerChange,
      handleRemoveBanner,
      isUploadingBanner,
      handleLogout, 
      isConfirmingDelete, 
      isDeletingAccount, 
      handleDeleteAccount, 
      handleMatch, 
      handleConnect, 
      isUploadingAvatar,
      isSaving,
      billingCycle,
      transactions,
      currentUserId,
      handlePaystackSuccess,
      handleCancelSubscription,
      handleUpdatePassword,
      newPassword,
      setNewPassword,
      passwordUpdating
  ]);


  const handleNavigateFromStandalone = (page: 'home' | 'about' | 'why' | 'founders' | 'pricing' | 'faq' | 'blog' | 'contact') => {
    if (page === 'blog') {
      try {
        window.history.pushState({}, '', '/blog');
      } catch {
        window.location.hash = '#blog';
      }
      setAppState('BLOG');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (page === 'contact') {
      try {
        window.history.pushState({}, '', '/contact');
      } catch {
        window.location.hash = '#contact';
      }
      setAppState('CONTACT');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    try {
      window.history.pushState({}, '', page === 'home' ? '/' : page === 'faq' ? '/faq' : `/#${page}`);
    } catch {
      window.location.hash = `#${page}`;
    }
    setAppState('LANDING');
    setTimeout(() => {
      const el = document.getElementById(page);
      if (el) {
        if (page === 'home') {
          window.scrollTo({ top: 0, behavior: 'instant' });
        } else {
          const offset = 80;
          const elementPosition = el.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - offset;
          window.scrollTo({ top: offsetPosition, behavior: 'instant' });
        }
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }, 100);
  };

  const isLockedView =
    appState === 'MAIN_APP' &&
    (currentView === 'home' ||
      currentView === 'messages' ||
      ((currentView === 'community' || currentView === 'bookmarks') && !isProCommunityMember));

  return (
    <div className={`bg-white dark:bg-[#0D0D0F] flex selection:bg-zinc-900 selection:text-white dark:selection:bg-zinc-100 dark:selection:text-zinc-900 ${appState === 'LANDING' || appState === 'INITIALIZING' || appState === 'ADMIN_AUTH' || appState === 'BLOG' || appState === 'CONTACT' ? 'min-h-screen' : isLockedView ? 'h-[100dvh] w-full overflow-hidden overscroll-none' : 'min-h-screen w-full relative'} relative transition-colors duration-200 font-sans`}>
      {appState === 'MAIN_APP' && currentView !== 'admin' && (
        <>
          <SideNav 
            currentView={currentView} 
            onViewChange={setCurrentView} 
            userProfile={userProfile}
            onPostClick={() => handleOpenCreatePost()}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        </>
      )}
      <div className={`w-full bg-transparent relative flex flex-col font-sans ${
        appState === 'LANDING' || appState === 'INITIALIZING' || appState === 'ADMIN_AUTH' || appState === 'BLOG' || appState === 'CONTACT'
          ? 'min-h-screen' 
          : isLockedView ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}>
        {(appState === 'LANDING' || appState === 'INITIALIZING') ? (
          <>
            <LandingSite 
              onLoginClick={handleLoginClick} 
              onSignUpClick={handleSignUpClick}
              onAdminLoginClick={() => {
                try {
                  window.history.pushState({}, '', '/admin');
                } catch {
                  window.location.hash = '#admin';
                }
                setAppState('ADMIN_AUTH' as any);
              }}
              onLegalView={setGlobalLegalView} 
              onNavigateToBlog={() => {
                try {
                  window.history.pushState({}, '', '/blog');
                } catch {
                  window.location.hash = '#blog';
                }
                setAppState('BLOG');
              }}
              onNavigateToContact={() => {
                try {
                  window.history.pushState({}, '', '/contact');
                } catch {
                  window.location.hash = '#contact';
                }
                setAppState('CONTACT');
              }}
            />
            {globalLegalView && (
              <LegalView type={globalLegalView} onBack={handleCloseLegalView} />
            )}
          </>
        ) : appState === 'BLOG' ? (
          <>
            <BlogPage 
              onBackHome={() => handleNavigateFromStandalone('home')}
              onLoginClick={handleLoginClick}
              onNavigateToContact={() => handleNavigateFromStandalone('contact')}
              onNavigateToSection={handleNavigateFromStandalone}
              onLegalView={setGlobalLegalView}
            />
            {globalLegalView && (
              <LegalView type={globalLegalView} onBack={handleCloseLegalView} />
            )}
          </>
        ) : appState === 'CONTACT' ? (
          <>
            <ContactPage 
              onBackHome={() => handleNavigateFromStandalone('home')}
              onLoginClick={handleLoginClick}
              onNavigateToBlog={() => handleNavigateFromStandalone('blog')}
              onNavigateToSection={handleNavigateFromStandalone}
              onLegalView={setGlobalLegalView}
            />
            {globalLegalView && (
              <LegalView type={globalLegalView} onBack={handleCloseLegalView} />
            )}
          </>
        ) : appState === 'SPLASH' ? (
          <SplashScreen onFinish={handleSplashFinish} />
        ) : appState === 'ADMIN_AUTH' ? (
          <AdminAuthScreen 
            onComplete={handleAuthComplete}
            onBackHome={() => {
              try {
                window.history.pushState({}, '', '/');
              } catch {
                window.location.hash = '';
              }
              setAppState('LANDING');
            }}
          />
        ) : appState === 'AUTH' ? (
          <>
            <AuthScreen 
              initialMode={authInitialMode}
              initialIsSignUp={authInitialIsSignUp}
              initialView={authInitialView}
              onInitialViewConsumed={() => setAuthInitialView('auth')}
              onAuthModeChange={(isSignUp) => setAuthInitialIsSignUp(isSignUp)}
              onComplete={handleAuthComplete} 
              onViewLegal={setGlobalLegalView} 
              onBackHome={() => setAppState('LANDING')} 
            />
            {globalLegalView && (
              <LegalView type={globalLegalView} onBack={handleCloseLegalView} />
            )}
          </>
        ) : (
          <>
            {/* Deactivated Account Sticky Alert */}
            {isAccountDeactivated && currentView !== 'settings' && currentView !== 'admin' && (
              <div className="bg-amber-500 dark:bg-amber-400 text-zinc-950 px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 z-40 sticky top-0 shadow-md">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0 text-zinc-950" />
                  <span>Account Deactivated: Your profile and pitches are hidden from discovery.</span>
                </div>
                <button
                  type="button"
                  onClick={handleReactivateAccount}
                  className="px-3 py-1 bg-zinc-950 text-white hover:bg-zinc-850 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                >
                  Reactivate
                </button>
              </div>
            )}

            <main className={`flex-1 min-h-0 flex flex-col pt-0 ${currentView === 'admin' ? 'p-0 max-w-none' : isLockedView ? 'h-full overflow-hidden pb-[72px] lg:pb-0 max-w-[1920px]' : 'pb-20 lg:pb-0 max-w-[1920px]'} bg-transparent relative z-10 w-full mx-auto`}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentView}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full min-h-0 flex flex-col flex-1"
                >
                  {mainContent}
                </motion.div>
              </AnimatePresence>
            </main>

            {/* Global Notification Toast */}
            <AnimatePresence>
              {notification && (
                <NotificationToast 
                    notification={notification} 
                    onClick={handleNotificationClick} 
                    onDismiss={() => setNotification(null)} 
                />
              )}
            </AnimatePresence>

           {/* Delete Account Confirmation Modal */}
           {isConfirmingDelete && (
               <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isDeletingAccount && setIsConfirmingDelete(false)}></div>
                   <div className="relative bg-white border border-zinc-200 w-full max-w-sm rounded-[40px] p-8 shadow-2xl animate-in zoom-in duration-300 pointer-events-auto">
                     <button 
                        onClick={() => !isDeletingAccount && setIsConfirmingDelete(false)}
                        className="absolute top-6 right-6 p-2 text-zinc-400 hover:text-zinc-900 transition-colors"
                     >
                        <X size={20} />
                     </button>
                     <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mb-6 mx-auto border border-red-100">
                        <AlertTriangle size={32} />
                     </div>
                     <h2 className="text-2xl font-display font-bold text-zinc-900 text-center mb-3">Delete Account?</h2>
                     <p className="text-zinc-500 text-sm text-center mb-8 leading-relaxed">
                        This action is permanent. All your data, startups, and conversations will be lost forever.
                     </p>
                     <div className="space-y-3">
                        <button 
                           onClick={handleDeleteAccount}
                           disabled={isDeletingAccount}
                           className="w-full h-14 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 hover:shadow-red-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl border border-red-700 disabled:opacity-50"
                        >
                           {isDeletingAccount ? <Loader2 className="animate-spin" /> : 'Yes, Delete Everything'}
                        </button>
                        <button 
                           onClick={() => setIsConfirmingDelete(false)}
                           disabled={isDeletingAccount}
                           className="w-full h-14 bg-zinc-100 text-zinc-600 font-bold rounded-2xl hover:bg-zinc-200 active:scale-[0.98] transition-all"
                        >
                           Cancel
                        </button>
                     </div>
                  </div>
               </div>
           )}

            {isCreatingPost && (
              <CreatePostModal 
                userProfile={userProfile} 
                onClose={() => {
                  setIsCreatingPost(false);
                  setPostToQuote(null);
                }} 
                quotedPost={postToQuote}
                onPostCreated={() => {
                  setCommunityRefreshTrigger(prev => prev + 1);
                  setPostToQuote(null);
                  if (currentView !== 'community') {
                    setCurrentView('community');
                  }
                }}
              />
            )}

            {selectedCommunityProfileId && (
                <UserProfileView 
                  userId={selectedCommunityProfileId} 
                  onClose={() => setSelectedCommunityProfileId(null)} 
                  onMessage={handleCommunityMessage}
                />
            )}

            {/* Limelight Navigation Bar */}
            {appState === 'MAIN_APP' && currentView !== 'admin' && (
              <div className={`fixed bottom-2 md:bottom-2 left-0 right-0 z-50 pointer-events-auto transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] w-full md:w-fit md:mx-auto flex justify-center pb-safe md:pb-0 px-4 lg:hidden ${
                currentView === 'messages'
                  ? `${isChatOpen ? 'translate-y-32 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`
                  : (isChatOpen || isEditingDeck || isCreatingPost || isMeetingModalOpen || isConfirmingDelete || selectedCommunityProfileId || isCommunityModalOpen
                      ? 'translate-y-32 md:translate-y-32 md:opacity-0 md:pointer-events-none' 
                      : 'translate-y-0 opacity-100')
              }`}>
                    <LimelightNav 
                      activeIndex={viewIndex}
                      items={[
                        { id: 'home', icon: <Home />, label: 'Home', onClick: () => handleNavClick('home') },
                        { id: 'community', icon: <Users />, label: 'Community', onClick: () => handleNavClick('community') },
                        { 
                          id: 'messages', 
                          icon: <MessageCircle />, 
                          label: 'Chat', 
                          onClick: () => handleNavClick('messages'),
                          badge: hasUnreadMessages
                        },
                        { id: 'settings', icon: <Settings />, label: 'Settings', onClick: () => handleNavClick('settings') },
                      ]}
                      className="bg-white/20 dark:bg-black/20 backdrop-blur-2xl border border-white/30 dark:border-white/10 shadow-[0_12px_40px_0_rgba(0,0,0,0.06)] dark:shadow-[0_12px_40px_0_rgba(0,0,0,0.4)] rounded-full h-12 sm:h-20 w-[95%] max-w-lg md:max-w-3xl md:min-w-[500px]"
                    />
              </div>
            )}
          </>
        )}

        {/* Password Recovery Modal (triggered via Forgot Password email link) */}
        {isPasswordRecoveryOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => {
                if (isUpdatingRecoveryPassword) return;
                clearAuthCallbackParamsFromUrl();
                setRecoveryLinkInvalid(false);
                setRecoveryError(null);
                setIsPasswordRecoveryOpen(false);
              }}
            />
            <div className="relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full max-w-sm rounded-3xl p-8 shadow-2xl pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  if (isUpdatingRecoveryPassword) return;
                  clearAuthCallbackParamsFromUrl();
                  setRecoveryLinkInvalid(false);
                  setRecoveryError(null);
                  setIsPasswordRecoveryOpen(false);
                }}
                className="absolute top-6 right-6 p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                aria-label="Close"
              >
                <X size={20} />
              </button>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 border ${
                recoveryLinkInvalid
                  ? 'bg-red-50 dark:bg-red-500/10 text-red-500 border-red-200/70 dark:border-red-500/20'
                  : 'bg-amber-50 dark:bg-amber-500/10 text-amber-500 border-amber-200/70 dark:border-amber-500/20'
              }`}>
                {recoveryLinkInvalid ? <AlertCircle size={22} /> : <KeyRound size={22} />}
              </div>
              <h2 className="text-2xl font-display font-bold text-zinc-900 dark:text-white mb-2">
                {recoveryLinkInvalid ? 'Reset Link Expired' : 'Set New Password'}
              </h2>
              <p className="text-zinc-500 dark:text-zinc-400 text-xs mb-6 leading-relaxed">
                {recoveryLinkInvalid
                  ? 'For security, password reset links expire after a short time and can only be used once.'
                  : 'Enter a new password for your ConnectUp account below.'}
              </p>

              {recoveryError && (
                <div role="alert" className="p-3 bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-2 border border-red-200/50 dark:border-red-800/30 mb-4 rounded-xl">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{recoveryError}</span>
                </div>
              )}

              {recoveryLinkInvalid ? (
                <div className="space-y-3">
                  <Button
                    type="button"
                    onClick={handleRequestFreshResetLink}
                    variant="primary"
                    size="lg"
                    fullWidth={true}
                  >
                    Request New Reset Link
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthCallbackParamsFromUrl();
                      setRecoveryLinkInvalid(false);
                      setRecoveryError(null);
                      setIsPasswordRecoveryOpen(false);
                      setAuthInitialView('auth');
                      setAuthInitialIsSignUp(false);
                      setAppState('AUTH');
                    }}
                    className="w-full py-2.5 text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setRecoveryError(null);
                    if (!recoveryPassword || recoveryPassword.length < 6) {
                      setRecoveryError('Password must be at least 6 characters long.');
                      return;
                    }
                    if (recoveryPassword !== recoveryConfirmPassword) {
                      setRecoveryError('Passwords do not match.');
                      return;
                    }
                    setIsUpdatingRecoveryPassword(true);
                    try {
                      // Ensure Supabase finished exchanging any recovery URL code/hash before updating
                      let { data: { session } } = await supabase.auth.getSession();
                      if (!session) {
                        await new Promise((resolve) => window.setTimeout(resolve, 750));
                        ({ data: { session } } = await supabase.auth.getSession());
                      }
                      if (!session) {
                        setRecoveryLinkInvalid(true);
                        setRecoveryError('Your password reset session is missing or expired. Please request a fresh reset link.');
                        return;
                      }

                      const { error } = await supabase.auth.updateUser({ password: recoveryPassword });
                      if (error) throw error;

                      clearAuthCallbackParamsFromUrl();
                      setRecoveryPassword('');
                      setRecoveryConfirmPassword('');
                      setShowRecoveryPassword(false);
                      setShowRecoveryConfirmPassword(false);
                      setRecoveryLinkInvalid(false);
                      setIsPasswordRecoveryOpen(false);
                      setNotification({
                        sender: 'Security',
                        message: 'Your password has been updated.',
                        userId: 'system',
                        type: 'system',
                      });
                    } catch (err: any) {
                      const errMsg = String(err?.message || '');
                      if (/session|expired|invalid|token/i.test(errMsg)) {
                        setRecoveryLinkInvalid(true);
                      }
                      setRecoveryError(errMsg || 'Unable to update password. Please request a fresh reset link.');
                    } finally {
                      setIsUpdatingRecoveryPassword(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showRecoveryPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={recoveryPassword}
                        onChange={(e) => setRecoveryPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full h-12 pl-4 pr-11 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRecoveryPassword((prev) => !prev)}
                        aria-label={showRecoveryPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        {showRecoveryPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showRecoveryConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={recoveryConfirmPassword}
                        onChange={(e) => setRecoveryConfirmPassword(e.target.value)}
                        placeholder="Repeat new password"
                        className="w-full h-12 pl-4 pr-11 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRecoveryConfirmPassword((prev) => !prev)}
                        aria-label={showRecoveryConfirmPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        {showRecoveryConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={isUpdatingRecoveryPassword}
                    variant="primary"
                    size="lg"
                    fullWidth={true}
                  >
                    {isUpdatingRecoveryPassword ? <Loader2 className="animate-spin size-4" /> : 'Update Password'}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;