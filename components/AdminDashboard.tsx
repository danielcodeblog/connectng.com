import React, { useState, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { glideIndicator, runCountUp, runPanelSwap, runStaggerEntrance } from '../lib/gsapMotion';
import { 
  Users, ShieldCheck, DollarSign, AlertTriangle, TrendingUp, Search, 
  Filter, Plus, CheckCircle, XCircle, MoreVertical, Download, RefreshCw, 
  Mail, Edit3, Trash2, ShieldAlert, FileText, Ban, Activity,
  BarChart3, PieChart, ArrowUpRight, ArrowDownRight, CreditCard, Lock,
  UserPlus, Check, Eye, ChevronRight, X, AlertCircle, Clock, Send, FileSpreadsheet,
  Settings, HelpCircle, Bell, LogOut, LayoutDashboard, Mic, Play, Copy, ExternalLink,
  ChevronDown, Sun, Moon, Database, Laptop, Layers, UserCog,
  CheckCircle2, Info, BellRing, Receipt, ReceiptText, Printer, Radio, MessageSquare, MessagesSquare,
  PauseCircle, PlayCircle, MapPin, Globe, Calendar, Flag, UserCheck, UserX, Briefcase, RotateCcw,
  UsersRound, BookOpenText, History, SlidersHorizontal, Upload, ImagePlus
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, AreaChart, Area, ComposedChart, ReferenceLine
} from 'recharts';
import { UserRole, TownHallBoard } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { VideoPlayer } from './VideoPlayer';
import { StorageService } from '../services/storageService';
import {
  TownHallQuestionRecord,
  fetchTownHallBoards,
  createTownHallBoard,
  updateTownHallBoard,
  deleteTownHallBoard,
  setActiveTownHallStage,
  subscribeToTownHallBoards,
  writeCachedTownHallBoards,
  fetchTownHallQuestions,
  deleteTownHallQuestion,
  subscribeToTownHallQuestions,
  readCachedTownHallQuestions,
  writeCachedTownHallQuestions,
} from '../services/townhallService';
import { supabase, isSupabaseConfigured, createEphemeralSupabaseClient } from '../services/supabaseClient';
import { AdminBlogManager } from './AdminBlogManager';
import { AdminStaffManager, AdminStaffRecord } from './AdminStaffManager';
import { ConnectUpIcon } from './ui/ConnectUpLogo';
import { safeHttpUrl } from '../lib/urlSafety';
import {
  AdminAccessState,
  AdminFeaturePermission,
  AdminTabId,
  FULL_ADMIN_ACCESS,
  canAccessAdminFeature,
  sanitizeAdminPermissions,
} from '../lib/adminPermissions';

interface AdminDashboardProps {
  userProfile?: any;
  adminAccess?: AdminAccessState;
  onNavigateHome?: () => void;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'FOUNDER' | 'INVESTOR' | 'ADMIN';
  plan: 'free' | 'pro';
  billingCycle?: 'monthly' | 'yearly' | 'trial' | null;
  subscriptionTier?: string | null;
  subscriptionStatus?: string | null;
  subscriptionEndDate?: string | null;
  status: 'active' | 'deactivated' | 'suspended' | 'flagged';
  isActive: boolean;
  deactivatedAt?: string | null;
  deactivationReason?: string | null;
  avatarUrl?: string;
  title?: string;
  bio?: string;
  website?: string;
  location?: string;
  age?: number;
  readReceiptsEnabled?: boolean;
  joinedDate: string;
  joinedAt?: string;
  updatedAt?: string;
  lastActive: string;
  lastSeenRaw?: string;
  assets?: string;
  followingCount?: number;
  followersCount?: number;
}

export interface AdminSubscription {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  plan: 'pro';
  billingCycle: 'monthly' | 'yearly' | 'trial';
  amount: number;
  currency: string;
  provider: 'Paystack' | 'Manual Grant';
  reference?: string;
  status: 'completed' | 'pending' | 'cancelled' | 'refunded';
  createdAt: string;
  createdAtRaw?: string;
}

export interface AdminReport {
  id: string;
  reporterName: string;
  reporterEmail: string;
  targetType: 'post' | 'user' | 'chat' | 'startup' | 'video';
  targetId: string;
  targetContent: string;
  videoUrl?: string | null;
  reason: 'spam' | 'harassment' | 'misleading' | 'inappropriate' | 'other';
  severity: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_review' | 'resolved' | 'dismissed';
  createdAt: string;
  notes?: string;
}

export interface AdminAuditLog {
  id: string;
  adminEmail: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface AdminToast {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
  timestamp: string;
  category: 'SYSTEM' | 'SECURITY' | 'BILLING' | 'USER' | 'AUDIT';
  actionLabel?: string;
  onAction?: () => void;
}

interface ActivityTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    dataKey?: string;
    payload?: { date?: string; activity?: number; growth?: number; volume?: number };
  }>;
  label?: string;
}

const ActivityChartTooltip: React.FC<ActivityTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const rowData = payload[0]?.payload;
  const actionsVal = rowData?.activity ?? 0;
  const growthVal = rowData?.growth ?? 0;
  const volumeVal = rowData?.volume ?? 0;
  const ratio = growthVal > 0 ? (actionsVal / growthVal).toFixed(1) : null;

  return (
    <div className="bg-white/95 dark:bg-[#141418]/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg px-3.5 py-2.5 min-w-[180px] text-zinc-900 dark:text-zinc-100">
      <div className="flex items-center justify-between gap-4 pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800/80">
        <span className="text-[11px] font-semibold tracking-tight text-zinc-950 dark:text-white">{label}</span>
        {ratio && (
          <span className="text-[10px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
            {ratio}x / user
          </span>
        )}
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
            <span className="w-2 h-0.5 rounded-full bg-amber-500" />
            <span>Actions</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">{actionsVal}</span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
            <span className="w-2 h-0.5 rounded-full bg-[#4A7298]" />
            <span>New Users</span>
          </span>
          <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-white">{growthVal}</span>
        </div>
      </div>

      {volumeVal > 0 && (
        <div className="mt-2 pt-1.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px]">
          <span className="text-zinc-500 dark:text-zinc-400">Revenue</span>
          <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
            ${volumeVal.toLocaleString()}
          </span>
        </div>
      )}
    </div>
  );
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ userProfile, adminAccess, onNavigateHome }) => {
  const effectiveAccess: AdminAccessState = adminAccess || FULL_ADMIN_ACCESS;
  const isFullAdmin = effectiveAccess.isAdmin;
  const [activeTab, setActiveTab] = useState<AdminTabId>(() => {
    const order: AdminTabId[] = ['dashboards', 'users', 'subscriptions', 'reports', 'townhall', 'blogs', 'staff', 'logs', 'settings'];
    return order.find((t) => canAccessAdminFeature(effectiveAccess, t)) || 'dashboards';
  });
  const [staffRecords, setStaffRecords] = useState<AdminStaffRecord[]>([]);
  const [isFetchingStaff, setIsFetchingStaff] = useState(false);
  const [staffSchemaMissing, setStaffSchemaMissing] = useState(false);
  const mainViewportRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const kpiUsersRef = useRef<HTMLDivElement>(null);
  const kpiMrrRef = useRef<HTMLDivElement>(null);
  const mobileTabIndicatorRef = useRef<HTMLSpanElement>(null);
  const mobileTabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mobileTabMountedRef = useRef(false);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (searchInputRef.current) {
          e.preventDefault();
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Town Hall Boards state (Admin Exclusive Management)
  const [townhallBoards, setTownhallBoards] = useState<TownHallBoard[]>(() => {
    try {
      const saved = localStorage.getItem('connectup_townhall_boards');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [townhallQuestions, setTownhallQuestions] = useState<TownHallQuestionRecord[]>(() =>
    readCachedTownHallQuestions()
  );

  const [showCreateBoardModal, setShowCreateBoardModal] = useState(false);
  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [deleteBoardCandidate, setDeleteBoardCandidate] = useState<TownHallBoard | null>(null);
  const [isDeletingBoard, setIsDeletingBoard] = useState(false);
  const [deleteBoardError, setDeleteBoardError] = useState<string | null>(null);
  const [boardSearch, setBoardSearch] = useState('');
  const [boardStatusFilter, setBoardStatusFilter] = useState<'all' | 'upcoming' | 'live' | 'completed'>('all');

  // Form states for Board creation/editing
  const [boardTitle, setBoardTitle] = useState('');
  const [boardEpisodeTag, setBoardEpisodeTag] = useState('');
  const [boardDescription, setBoardDescription] = useState('');
  const [boardDate, setBoardDate] = useState('');
  const [boardTime, setBoardTime] = useState('');
  const [boardSpeakers, setBoardSpeakers] = useState('');
  const [boardMeetingLink, setBoardMeetingLink] = useState('');
  const [boardImageUrl, setBoardImageUrl] = useState('');
  const [isUploadingBoardImage, setIsUploadingBoardImage] = useState(false);
  const [boardImageUploadError, setBoardImageUploadError] = useState<string | null>(null);
  const boardImageInputRef = useRef<HTMLInputElement | null>(null);
  const [boardStatus, setBoardStatus] = useState<'upcoming' | 'live' | 'completed'>('upcoming');
  const [boardIsActiveStage, setBoardIsActiveStage] = useState(true);

  useEffect(() => {
    writeCachedTownHallBoards(townhallBoards, true);
  }, [townhallBoards]);

  useEffect(() => {
    let active = true;
    const loadBoards = async () => {
      const { boards } = await fetchTownHallBoards();
      if (active) setTownhallBoards(boards);
    };
    loadBoards();
    const unsubscribe = subscribeToTownHallBoards(() => {
      loadBoards();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    writeCachedTownHallQuestions(townhallQuestions, true);
  }, [townhallQuestions]);

  useEffect(() => {
    let active = true;
    const loadQuestions = async () => {
      const { questions } = await fetchTownHallQuestions();
      if (active) setTownhallQuestions(questions);
    };
    loadQuestions();
    const unsubscribe = subscribeToTownHallQuestions(() => {
      loadQuestions();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Live database counts
  const [startupsCount, setStartupsCount] = useState(0);
  const [swipesCount, setSwipesCount] = useState(0);
  const [postsCount, setPostsCount] = useState(0);
  const [pitchesCount, setPitchesCount] = useState(0);

  // Search & Filter state
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'FOUNDER' | 'INVESTOR' | 'ADMIN'>('all');
  const [planFilter, setPlanFilter] = useState<'all' | 'pro' | 'free'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deactivated'>('all');
  const [reportSearch, setReportSearch] = useState('');
  const [subscriptionSearch, setSubscriptionSearch] = useState('');
  const [subscriptionFilter, setSubscriptionFilter] = useState<'all' | 'completed' | 'cancelled' | 'refunded' | 'trial'>('all');
  const [isFetchingSubscriptions, setIsFetchingSubscriptions] = useState(false);
  const [isFetchingLogs, setIsFetchingLogs] = useState(false);
  const [auditLogSearch, setAuditLogSearch] = useState('');
  const [auditLogTypeFilter, setAuditLogTypeFilter] = useState<string>('all');
  const [reportSeverityFilter, setReportSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | 'pending' | 'resolved' | 'in_review'>('all');

  // Chart configuration
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [chartRange, setChartRange] = useState<'months' | 'days'>('months');
  const [selectedChartYear, setSelectedChartYear] = useState<number | 'all'>('all');
  const [visibleSeries, setVisibleSeries] = useState<{ activity: boolean; growth: boolean }>({
    activity: true,
    growth: true,
  });
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [activeToast, setActiveToast] = useState<AdminToast | null>(null);
  const [isToastPaused, setIsToastPaused] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notificationsFilter, setNotificationsFilter] = useState<'all' | 'security' | 'billing'>('all');
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('connectup_admin_read_notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('connectup_admin_read_notifications', JSON.stringify(readNotificationIds));
    } catch {}
  }, [readNotificationIds]);

  // Modals state
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);
  const [isGrantSubModalOpen, setIsGrantSubModalOpen] = useState(false);
  const [selectedUserProfile, setSelectedUserProfile] = useState<AdminUser | null>(null);
  const [selectedUserStartup, setSelectedUserStartup] = useState<any>(null);
  const [selectedUserPitches, setSelectedUserPitches] = useState<any[]>([]);
  const [selectedUserTransactions, setSelectedUserTransactions] = useState<any[]>([]);
  const [selectedUserReports, setSelectedUserReports] = useState<any[]>([]);
  const [selectedUserStats, setSelectedUserStats] = useState<{
    followers: number;
    following: number;
    posts: number;
    comments: number;
    pitches: number;
    meetings: number;
    swipes: number;
    reportsAgainst: number;
    reportsFiled: number;
    totalSpent: number;
  }>({
    followers: 0,
    following: 0,
    posts: 0,
    comments: 0,
    pitches: 0,
    meetings: 0,
    swipes: 0,
    reportsAgainst: 0,
    reportsFiled: 0,
    totalSpent: 0,
  });
  const [isFetchingProfileDetails, setIsFetchingProfileDetails] = useState(false);
  const [copiedUserField, setCopiedUserField] = useState<string | null>(null);
  const [statusActionUser, setStatusActionUser] = useState<AdminUser | null>(null);
  const [statusActionMode, setStatusActionMode] = useState<'deactivate' | 'reactivate'>('deactivate');
  const [statusReasonPreset, setStatusReasonPreset] = useState('Policy violation');
  const [statusReasonNote, setStatusReasonNote] = useState('');
  const [isUpdatingUserStatus, setIsUpdatingUserStatus] = useState(false);
  const [selectedReport, setSelectedReport] = useState<AdminReport | null>(null);
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState<AdminSubscription | null>(null);
  const [refundCandidate, setRefundCandidate] = useState<AdminSubscription | null>(null);
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [restoreCandidate, setRestoreCandidate] = useState<AdminSubscription | null>(null);
  const [isRestoringRefund, setIsRestoringRefund] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Dashboard Overview Transaction Ledger state
  const [dashboardTxFilter, setDashboardTxFilter] = useState<'all' | 'completed' | 'refunded' | 'trial'>('all');
  const [dashboardTxSearch, setDashboardTxSearch] = useState('');
  const [dashboardTxLimit, setDashboardTxLimit] = useState<number>(5);
  const [copiedTxId, setCopiedTxId] = useState<string | null>(null);
  // Dashboard density is permanently compact
  const isCompact = true;

  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    return document.documentElement.classList.contains('dark') || localStorage.getItem('connectup_theme') === 'dark';
  });

  const toggleAdminTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('connectup_theme', 'light');
      setIsDarkTheme(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('connectup_theme', 'dark');
      setIsDarkTheme(true);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('connectup_admin_compact', 'true');
    } catch {}
  }, []);

  // Admin profile state
  const [adminProfileState, setAdminProfileState] = useState({
    fullName: userProfile?.name || userProfile?.full_name || '',
    avatarUrl: userProfile?.avatarUrl || userProfile?.avatar_url || '',
    title: userProfile?.title || 'System Administrator',
    bio: userProfile?.bio || '',
    location: userProfile?.location || '',
    email: userProfile?.email || ''
  });

  const [requireEmailVerification, setRequireEmailVerification] = useState<boolean>(() => {
    const saved = localStorage.getItem('connectup_admin_email_verification');
    return saved === null ? true : saved === 'true';
  });

  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>(() => {
    const saved = localStorage.getItem('connectup_admin_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('connectup_admin_email_verification', requireEmailVerification.toString());
  }, [requireEmailVerification]);

  useEffect(() => {
    localStorage.setItem('connectup_admin_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    if (userProfile) {
      setAdminProfileState({
        fullName: userProfile.name || userProfile.full_name || '',
        avatarUrl: userProfile.avatarUrl || userProfile.avatar_url || '',
        title: userProfile.title || 'System Administrator',
        bio: userProfile.bio || '',
        location: userProfile.location || '',
        email: userProfile.email || ''
      });
    }
  }, [userProfile]);

  const showToast = (
    msg: string, 
    type: 'success' | 'warning' | 'error' | 'info' = 'success', 
    title?: string,
    options?: { category?: 'SYSTEM' | 'SECURITY' | 'BILLING' | 'USER' | 'AUDIT'; actionLabel?: string; onAction?: () => void }
  ) => {
    let determinedCategory: 'SYSTEM' | 'SECURITY' | 'BILLING' | 'USER' | 'AUDIT' = options?.category || 'SYSTEM';
    let determinedType = type;
    const lower = msg.toLowerCase();
    
    // Only infer error/warning if type wasn't explicitly provided as success/info
    if (type !== 'success' && type !== 'info') {
      if (lower.includes('fail') || lower.includes('error') || lower.includes('denied') || lower.includes('could not')) {
        determinedType = 'error';
      } else if (lower.includes('warn') || lower.includes('flag') || lower.includes('purge') || lower.includes('remove') || lower.includes('deleted')) {
        determinedType = 'warning';
      }
    }

    if (lower.includes('user') || lower.includes('profile') || lower.includes('account')) {
      determinedCategory = 'USER';
    } else if (lower.includes('subscription') || lower.includes('pro') || lower.includes('revenue') || lower.includes('mrr') || lower.includes('payment')) {
      determinedCategory = 'BILLING';
    } else if (lower.includes('report') || lower.includes('security') || lower.includes('case') || lower.includes('audit')) {
      determinedCategory = 'SECURITY';
    }

    const defaultTitle =
      determinedType === 'error' || determinedType === 'warning' || determinedType === 'info'
        ? 'Notice'
        : 'Done';

    const newToast: AdminToast = {
      id: `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: title || defaultTitle,
      message: msg,
      type: determinedType,
      category: determinedCategory,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      actionLabel: options?.actionLabel,
      onAction: options?.onAction
    };

    setActiveToast(newToast);
    setIsToastPaused(false);
  };

  useEffect(() => {
    if (!activeToast || isToastPaused) return;
    const timer = setTimeout(() => {
      setActiveToast(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeToast, isToastPaused]);

  const runAdminRpc = async <T = any>(fnName: string, params: Record<string, any> = {}): Promise<T> => {
    const { data, error } = await supabase.rpc(fnName, params);
    if (error) {
      const msg = String(error.message || '');
      const code = String((error as any).code || '');
      if (
        code === '42883' ||
        code === 'PGRST202' ||
        msg.toLowerCase().includes('could not find the function') ||
        msg.toLowerCase().includes('does not exist')
      ) {
        throw new Error(`Database function ${fnName} is missing. Please run admin_user_lifecycle.sql in the Supabase SQL Editor.`);
      }
      throw error;
    }
    return data as T;
  };

  const handleConfirmRefund = async () => {
    if (!refundCandidate || isProcessingRefund) return;
    const tx = refundCandidate;
    setIsProcessingRefund(true);
    setRefundError(null);
    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(String(tx.id || '').trim())) {
        throw new Error('This transaction does not have a valid database ID and cannot be refunded.');
      }

      await runAdminRpc('admin_refund_subscription', {
        target_transaction_id: tx.id,
        target_user_id: tx.userId && uuidRegex.test(String(tx.userId)) ? tx.userId : null,
      });

      setSubscriptions(prev =>
        prev.map(item => (item.id === tx.id ? { ...item, status: 'refunded' } : item))
      );
      setSelectedTransactionDetail(prev =>
        prev && prev.id === tx.id ? { ...prev, status: 'refunded' } : prev
      );
      await recordLog(
        'SUBSCRIPTION_REFUND',
        `Refunded transaction ${String(tx.id).substring(0, 10)} for ${tx.userName} (${tx.userEmail})`
      );
      showToast('Transaction refunded and seat adjusted', 'success', 'Refund Processed', {
        category: 'BILLING',
        actionLabel: 'Undo',
        onAction: () => {
          setRestoreError(null);
          setRestoreCandidate({ ...tx, status: 'refunded' });
        },
      });
      setRefundCandidate(null);
      fetchSubscriptions();
      fetchUsers();
    } catch (e: any) {
      const msg = e?.message || 'Server error';
      setRefundError(msg);
      showToast(`Failed to process refund: ${msg}`, 'error', 'Refund Failed');
    } finally {
      setIsProcessingRefund(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreCandidate || isRestoringRefund) return;
    const tx = restoreCandidate;
    setIsRestoringRefund(true);
    setRestoreError(null);
    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(String(tx.id || '').trim())) {
        throw new Error('This transaction does not have a valid database ID and cannot be restored.');
      }

      const result = await runAdminRpc<{ plan?: string }>('admin_restore_refunded_subscription', {
        target_transaction_id: tx.id,
        target_user_id: tx.userId && uuidRegex.test(String(tx.userId)) ? tx.userId : null,
      });

      setSubscriptions(prev =>
        prev.map(item => (item.id === tx.id ? { ...item, status: 'completed' } : item))
      );
      setSelectedTransactionDetail(prev =>
        prev && prev.id === tx.id ? { ...prev, status: 'completed' } : prev
      );
      const restoredPlanLabel = String(result?.plan || tx.plan || 'pro').toUpperCase();
      await recordLog(
        'SUBSCRIPTION_RESTORED',
        `Restored refunded transaction ${String(tx.id).substring(0, 10)} for ${tx.userName} (${tx.userEmail}) — plan ${restoredPlanLabel}`
      );
      showToast('Transaction restored and seat reinstated', 'success', 'Refund Undone');
      setRestoreCandidate(null);
      fetchSubscriptions();
      fetchUsers();
    } catch (e: any) {
      const msg = e?.message || 'Server error';
      setRestoreError(msg);
      showToast(`Failed to restore transaction: ${msg}`, 'error', 'Restore Failed');
    } finally {
      setIsRestoringRefund(false);
    }
  };

  const fetchUsers = async (): Promise<AdminUser[]> => {
    try {
      let data: any[] | null = null;
      const { data: dbProfiles, error: profilesErr } = await supabase
        .from('profiles')
        .select('*');

      if (!profilesErr && Array.isArray(dbProfiles)) {
        data = [...dbProfiles].sort((a: any, b: any) =>
          new Date(b.created_at || b.updated_at || b.last_seen || 0).getTime() -
          new Date(a.created_at || a.updated_at || a.last_seen || 0).getTime()
        );
      } else if (profilesErr) {
        console.error("Direct profiles query error:", profilesErr.message);
      }

      if (data && Array.isArray(data)) {
        const mappedUsers: AdminUser[] = data.map((u: any) => {
          const isActive = !(u.is_active === false || u.deactivated === true);
          return {
            id: u.id,
            name: u.full_name || u.name || u.email?.split('@')[0] || 'User',
            email: u.email || '',
            role: (u.role || 'FOUNDER').toUpperCase() as any,
            plan: u.plan === 'pro' ? 'pro' : 'free',
            billingCycle: u.billing_cycle || null,
            subscriptionTier: u.subscription_tier || (u.plan === 'pro' ? 'pro' : 'free'),
            subscriptionStatus: u.subscription_status || (u.plan === 'pro' ? 'active' : 'inactive'),
            subscriptionEndDate: u.subscription_end_date || null,
            status: isActive ? 'active' : 'deactivated',
            isActive,
            deactivatedAt: u.deactivated_at || null,
            deactivationReason: u.deactivation_reason || null,
            avatarUrl: u.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(u.full_name || u.email || 'User')}&backgroundColor=18181b,27272a&textColor=f4f4f5`,
            title: u.title || '',
            bio: u.bio || '',
            website: u.website || '',
            location: u.location || 'Not set',
            age: u.age !== undefined && u.age !== null && u.age !== '' ? Number(u.age) : undefined,
            readReceiptsEnabled: u.read_receipts_enabled !== false,
            joinedDate: (u.created_at || u.updated_at) ? new Date(u.created_at || u.updated_at).toLocaleDateString() : 'Recently',
            joinedAt: u.created_at || u.updated_at || undefined,
            updatedAt: u.updated_at || undefined,
            lastActive: u.last_seen ? new Date(u.last_seen).toLocaleDateString() : 'Unknown',
            lastSeenRaw: u.last_seen || undefined
          };
        });
        setUsers(mappedUsers);
        return mappedUsers;
      }
    } catch (err) {
      console.error("fetchUsers error", err);
    }
    return [];
  };

  const fetchSubscriptions = async (usersList?: AdminUser[]) => {
    setIsFetchingSubscriptions(true);
    try {
      let data: any[] | null = null;
      const { data: dbSubs } = await supabase
        .from('subscription_transactions')
        .select('*')
        .order('created_at', { ascending: false });
      if (dbSubs && dbSubs.length > 0) {
        data = dbSubs;
      }

      let activeUsers = usersList && usersList.length > 0 ? usersList : users;

      // If activeUsers is still empty, load profiles directly as backup
      if (activeUsers.length === 0) {
        try {
          const { data: dbProfiles } = await supabase.from('profiles').select('*');
          if (dbProfiles && Array.isArray(dbProfiles)) {
            activeUsers = dbProfiles.map((u: any) => ({
              id: u.id,
              name: u.full_name || u.name || u.email?.split('@')[0] || 'User',
              email: u.email || '',
              role: (u.role || 'FOUNDER').toUpperCase() as any,
              plan: u.plan === 'pro' ? 'pro' : 'free',
              billingCycle: u.billing_cycle || null,
              status: u.is_active === false || u.deactivated === true ? 'deactivated' : 'active',
              isActive: !(u.is_active === false || u.deactivated === true),
              joinedDate: u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Recently',
              joinedAt: u.created_at || undefined,
              lastActive: u.last_seen ? new Date(u.last_seen).toLocaleDateString() : 'Just now'
            }));
          }
        } catch (err) {
          console.warn("Could not load backup profiles for subscriptions:", err);
        }
      }

      let mappedSubs: AdminSubscription[] = [];

      if (data && Array.isArray(data) && data.length > 0) {
        mappedSubs = data.map((s: any) => {
          const matchingUser = activeUsers.find(u => u.id === s.user_id || u.id === s.userId);
          const userName = s.user_name || s.userName || matchingUser?.name || matchingUser?.email?.split('@')[0] || (s.user_email || s.userEmail || '').split('@')[0] || 'Subscriber';
          const userEmail = s.user_email || s.userEmail || matchingUser?.email || '';
          const userAvatar = s.user_avatar || matchingUser?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(userName)}&backgroundColor=18181b,27272a&textColor=f4f4f5`;
          const rawCycle = (s.billing_cycle || s.billingCycle || 'monthly').toLowerCase();
          const billingCycle = rawCycle === 'trial' ? 'trial' : rawCycle === 'yearly' ? 'yearly' : 'monthly';

          let formattedDate = 'Recently';
          if (s.created_at) {
            try {
              formattedDate = new Date(s.created_at).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });
            } catch {
              formattedDate = String(s.created_at);
            }
          } else if (s.createdAt) {
            formattedDate = s.createdAt;
          }

          const rawCurrency = (s.currency || 'USD').toUpperCase();
          const rawAmount = Number(s.amount) || 0;
          const usdAmount = rawCurrency === 'NGN' && rawAmount >= 1000
            ? Math.round((rawAmount / 1400) * 100) / 100
            : rawAmount;

          return {
            id: s.id || `tx_${Math.random().toString(36).substring(2, 7)}`,
            reference: s.reference || s.id,
            userId: s.user_id || s.userId || matchingUser?.id || '',
            userName,
            userEmail,
            userAvatar,
            plan: 'pro',
            billingCycle: billingCycle as any,
            amount: usdAmount,
            currency: 'USD',
            provider: s.provider || 'Paystack',
            status: (s.status || 'completed') as any,
            createdAt: formattedDate,
            createdAtRaw: s.created_at || undefined
          };
        });
      }

      setSubscriptions(mappedSubs);
    } catch (err) {
      console.error("fetchSubscriptions error", err);
    } finally {
      setIsFetchingSubscriptions(false);
    }
  };

  const formatCurrency = (amount: number | string, _currency: string = 'USD') => {
    const num = Number(amount) || 0;
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const fetchLogs = async () => {
    setIsFetchingLogs(true);
    try {
      let data: any[] | null = null;
      const { data: dbLogs } = await supabase
        .from('audit_logs')
        .select('*')
        .order('timestamp', { ascending: false });
      if (dbLogs && dbLogs.length > 0) {
        data = dbLogs;
      }

      if (data && Array.isArray(data) && data.length > 0) {
        const mappedLogs: AdminAuditLog[] = data.map((l: any) => ({
          id: l.id || `log_${Math.random().toString(36).substring(2, 7)}`,
          adminEmail: l.adminEmail || l.admin_email || 'admin@connectup.com',
          action: l.action || 'ADMIN_ACTION',
          details: l.details || '',
          timestamp: l.timestamp || l.created_at || new Date().toISOString()
        }));
        setAuditLogs(mappedLogs);
        try {
          localStorage.setItem('connectup_admin_logs', JSON.stringify(mappedLogs));
        } catch {}
      } else {
        const saved = localStorage.getItem('connectup_admin_logs');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              setAuditLogs(parsed);
            }
          } catch {}
        }
      }
    } catch (err) {
      console.error("fetchLogs error", err);
    } finally {
      setIsFetchingLogs(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    setAuditLogs(prev => {
      const updated = prev.filter(l => l.id !== logId);
      try {
        localStorage.setItem('connectup_admin_logs', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await supabase.from('audit_logs').delete().eq('id', logId);
    } catch {}
    showToast("Audit log entry removed");
  };

  const handleClearAllLogs = async () => {
    if (!confirm("Are you sure you want to clear all audit logs?")) return;
    setAuditLogs([]);
    try {
      localStorage.removeItem('connectup_admin_logs');
      await supabase.from('audit_logs').delete().not('id', 'is', null);
    } catch {}
    showToast("All audit logs cleared");
  };

  const recordLog = async (action: string, details: string) => {
    const adminEmail = userProfile?.email || 'admin@connectup.com';
    const newLogItem: AdminAuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      adminEmail,
      action,
      details,
      timestamp: new Date().toISOString()
    };
    
    setAuditLogs(prev => [newLogItem, ...prev]);

    try {
      await supabase.from('audit_logs').insert({
        id: newLogItem.id,
        admin_email: adminEmail,
        action,
        details,
        timestamp: newLogItem.timestamp
      });
    } catch {}
  };

  // Town Hall Boards Handlers
  const openCreateBoardModal = (boardToEdit?: TownHallBoard) => {
    if (boardToEdit) {
      setEditingBoardId(boardToEdit.id);
      setBoardTitle(boardToEdit.title);
      setBoardEpisodeTag(boardToEdit.episodeTag);
      setBoardDescription(boardToEdit.description);
      setBoardDate(boardToEdit.date);
      setBoardTime(boardToEdit.time);
      setBoardSpeakers(boardToEdit.speakers || '');
      setBoardMeetingLink(boardToEdit.meetingLink || '');
      setBoardImageUrl(boardToEdit.imageUrl || '');
      setBoardImageUploadError(null);
      setBoardStatus(boardToEdit.status);
      setBoardIsActiveStage(!!boardToEdit.isActiveStage);
    } else {
      setEditingBoardId(null);
      setBoardTitle('');
      setBoardEpisodeTag(`Weekly Session · Episode ${townhallBoards.length + 1}`);
      setBoardDescription('');
      setBoardDate('Thursday, Oct 15, 2026');
      setBoardTime('5:00 PM UTC (45 mins)');
      setBoardSpeakers('');
      setBoardMeetingLink('');
      setBoardImageUrl('');
      setBoardImageUploadError(null);
      setBoardStatus('upcoming');
      setBoardIsActiveStage(townhallBoards.length === 0);
    }
    setShowCreateBoardModal(true);
  };

  const handleBoardImageUpload = async (file?: File | null) => {
    if (!file) return;
    setBoardImageUploadError(null);

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/webp', 'image/gif'];
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const allowedExts = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif'];
    if (file.type === 'image/svg+xml' || ext === 'svg' || ext === 'svgz') {
      setBoardImageUploadError('SVG files are not allowed. Please upload a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      setBoardImageUploadError('Unsupported format. Please upload a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setBoardImageUploadError('Image must be 10MB or smaller.');
      return;
    }

    setIsUploadingBoardImage(true);
    try {
      const uploadedUrl = await StorageService.uploadFile(file, 'images');
      if (!uploadedUrl) {
        throw new Error('Could not upload image. Please check your connection and try again.');
      }
      setBoardImageUrl(uploadedUrl);
      showToast('Stage cover image uploaded', 'success', 'Image Uploaded');
    } catch (err: any) {
      const msg = err?.message || 'Image upload failed.';
      setBoardImageUploadError(msg);
      showToast(msg, 'error', 'Upload Failed');
    } finally {
      setIsUploadingBoardImage(false);
      if (boardImageInputRef.current) {
        boardImageInputRef.current.value = '';
      }
    }
  };

  const handleSaveBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingBoardImage) return;
    if (!boardTitle.trim() || !boardDescription.trim()) {
      showToast("Please enter a title and description for the session", "error", "Validation Error");
      return;
    }

    const payload = {
      title: boardTitle.trim(),
      episodeTag: boardEpisodeTag.trim() || (editingBoardId ? 'Town Hall Session' : `Town Hall Session · Episode ${townhallBoards.length + 1}`),
      description: boardDescription.trim(),
      date: boardDate.trim() || 'TBD',
      time: boardTime.trim() || '5:00 PM UTC',
      speakers: boardSpeakers.trim(),
      meetingLink: boardMeetingLink.trim(),
      imageUrl: boardImageUrl.trim() || undefined,
      status: boardStatus,
      isActiveStage: boardIsActiveStage,
    };

    if (editingBoardId) {
      const { board, error } = await updateTownHallBoard(editingBoardId, payload);
      if (error || !board) {
        showToast(error || "Failed to update Town Hall session", "error", "Save Failed");
        return;
      }
      setTownhallBoards(prev => prev.map(b => {
        if (b.id === board.id) return board;
        if (board.isActiveStage) return { ...b, isActiveStage: false };
        return b;
      }));
      recordLog("Updated Town Hall Board", `Modified session: ${board.title}`);
      showToast("Town Hall session updated for all users", "success", "Session Saved");
    } else {
      const { board, error } = await createTownHallBoard(payload);
      if (error || !board) {
        showToast(error || "Failed to publish Town Hall session", "error", "Publish Failed");
        return;
      }
      setTownhallBoards(prev => {
        const others = board.isActiveStage ? prev.map(b => ({ ...b, isActiveStage: false })) : prev;
        return [board, ...others];
      });
      recordLog("Created Town Hall Board", `Scheduled new live session: ${board.title}`);
      showToast("New Town Hall session published to all users", "success", "Session Created");
    }

    setShowCreateBoardModal(false);
  };

  const handleConfirmDeleteBoard = async () => {
    if (!deleteBoardCandidate || isDeletingBoard) return;
    const board = deleteBoardCandidate;
    setIsDeletingBoard(true);
    setDeleteBoardError(null);
    try {
      const { ok, error } = await deleteTownHallBoard(board.id);
      if (!ok) {
        const msg = error || 'Failed to delete Town Hall session';
        setDeleteBoardError(msg);
        showToast(msg, 'error', 'Delete Failed');
        return;
      }
      setTownhallBoards(prev => prev.filter(b => b.id !== board.id));
      recordLog('Deleted Town Hall Board', `Removed session: ${board.title}`);
      showToast('Town Hall session deleted', 'info', 'Session Removed');
      setDeleteBoardCandidate(null);
    } catch (e: any) {
      const msg = e?.message || 'Failed to delete Town Hall session';
      setDeleteBoardError(msg);
      showToast(msg, 'error', 'Delete Failed');
    } finally {
      setIsDeletingBoard(false);
    }
  };

  const handleToggleBoardActiveStage = async (boardId: string) => {
    const { ok, error } = await setActiveTownHallStage(boardId);
    if (!ok) {
      showToast(error || "Failed to promote active stage", "error", "Update Failed");
      return;
    }
    setTownhallBoards(prev => prev.map(b => ({
      ...b,
      isActiveStage: b.id === boardId
    })));
    recordLog("Set Active Town Hall Stage", `Activated board ${boardId} on community stage`);
    showToast("Active stage session updated for all users", "success", "Stage Live");
  };

  const handleToggleBoardStatus = async (boardId: string, newStatus: 'upcoming' | 'live' | 'completed') => {
    const { board, error } = await updateTownHallBoard(boardId, { status: newStatus });
    if (error || !board) {
      showToast(error || "Failed to update session status", "error", "Update Failed");
      return;
    }
    setTownhallBoards(prev => prev.map(b => (b.id === boardId ? board : b)));
    recordLog("Changed Board Status", `Set board ${boardId} status to ${newStatus}`);
    showToast(`Session marked as ${newStatus}`, "info");
  };

  const handleDeleteTownHallQuestion = async (questionId: string) => {
    const { ok, error } = await deleteTownHallQuestion(questionId);
    if (!ok) {
      showToast(error || "Failed to remove question", "error", "Delete Failed");
      return;
    }
    setTownhallQuestions(prev => prev.filter(q => q.id !== questionId));
    recordLog("Removed Town Hall Question", `Moderated question ${questionId}`);
    showToast("Question removed from queue", "info");
  };

  const fetchReports = async () => {
    try {
      let data: any[] | null = null;
      const { data: dbReports } = await supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });
      if (dbReports && dbReports.length > 0) {
        data = dbReports;
      }

      if (data && Array.isArray(data) && data.length > 0) {
        const profileIds = Array.from(new Set([
          ...data.map((r: any) => r.reporter_id),
          ...data.map((r: any) => r.reported_profile_id)
        ].filter(Boolean)));

        let profilesMap = new Map();
        if (profileIds.length > 0) {
          const { data: dbProfs } = await supabase.from('profiles').select('*').in('id', profileIds);
          if (dbProfs) dbProfs.forEach((p: any) => profilesMap.set(p.id, p));
        }

        const mappedReports: AdminReport[] = data.map((r: any) => {
          const reporter = profilesMap.get(r.reporter_id);
          const reported = profilesMap.get(r.reported_profile_id);
          
          let targetContent = r.target_content;
          let videoUrl = null;
          let reason = r.reason || 'other';
          
          if (reason.includes('[VIDEO:')) {
            const match = reason.match(/\[VIDEO:(.*?)\]/);
            if (match && match[1]) {
              videoUrl = match[1];
              reason = reason.replace(/\[VIDEO:.*?\]/, '').trim();
            }
          }

          if (targetContent && (targetContent.startsWith('{') || targetContent.startsWith('['))) {
            try {
              const parsed = JSON.parse(targetContent);
              targetContent = parsed.text || parsed.content || targetContent;
              if (!videoUrl) videoUrl = parsed.videoUrl || null;
            } catch (e) {}
          }

          if (!targetContent) {
            if (r.reported_profile_id) {
              targetContent = `Reported Account: ${reported?.full_name || reported?.email || 'Target User'}`;
            } else {
              targetContent = `Infraction reason: ${reason}`;
            }
          }

          return {
            id: r.id,
            reporterName: reporter?.full_name || reporter?.email?.split('@')[0] || 'Reporter',
            reporterEmail: reporter?.email || '',
            targetType: (r.target_type || 'user') as any,
            targetId: r.target_id || r.reported_profile_id || '',
            targetContent: targetContent,
            videoUrl: videoUrl,
            reason: reason as any,
            severity: (r.severity || 'medium') as any,
            status: (r.status || 'pending') as any,
            createdAt: r.created_at || new Date().toISOString()
          };
        });
        setReports(mappedReports);
      } else {
        setReports([]);
      }
    } catch (err) {
      console.error("fetchReports error", err);
    }
  };

  const fetchDashboardCounts = async () => {
    try {
      const [startupsRes, swipesRes, postsRes, pitchesRes] = await Promise.all([
        supabase.from('startups').select('id', { count: 'exact', head: true }),
        supabase.from('swipes').select('id', { count: 'exact', head: true }),
        supabase.from('community_posts').select('id', { count: 'exact', head: true }),
        supabase.from('pitches').select('id', { count: 'exact', head: true })
      ]);
      setStartupsCount(startupsRes.count ?? 0);
      setSwipesCount(swipesRes.count ?? 0);
      setPostsCount(postsRes.count ?? 0);
      setPitchesCount(pitchesRes.count ?? 0);
    } catch (err) {
      setStartupsCount(0);
      setSwipesCount(0);
      setPostsCount(0);
      setPitchesCount(0);
    }
  };

  const fetchStaff = async (): Promise<AdminStaffRecord[]> => {
    if (!isFullAdmin) {
      setStaffRecords([]);
      return [];
    }
    setIsFetchingStaff(true);
    try {
      const { data, error } = await supabase
        .from('admin_staff')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) {
        const msg = String(error.message || '').toLowerCase();
        const code = String((error as any).code || '');
        if (code === '42P01' || code === 'PGRST205' || msg.includes('admin_staff')) {
          setStaffSchemaMissing(true);
        }
        return [];
      }
      setStaffSchemaMissing(false);
      const mapped: AdminStaffRecord[] = (data || []).map((row: any) => ({
        userId: row.user_id,
        title: row.title || 'Staff Member',
        permissions: sanitizeAdminPermissions(row.permissions),
        isActive: row.is_active !== false,
        notes: row.notes || null,
        assignedBy: row.assigned_by || null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
      setStaffRecords(mapped);
      return mapped;
    } catch (err) {
      console.warn('fetchStaff error:', err);
      return [];
    } finally {
      setIsFetchingStaff(false);
    }
  };

  const handleSaveStaff = async (payload: {
    userId: string;
    title: string;
    permissions: AdminFeaturePermission[];
    notes: string;
    isActive: boolean;
  }) => {
    await runAdminRpc('admin_upsert_staff', {
      target_user_id: payload.userId,
      staff_title: payload.title,
      staff_permissions: payload.permissions,
      staff_notes: payload.notes || null,
      staff_active: payload.isActive,
    });
    const targetUser = users.find((u) => u.id === payload.userId);
    await recordLog(
      'STAFF_ACCESS_UPDATED',
      `Set ${targetUser?.email || payload.userId} as "${payload.title}" (${payload.isActive ? 'active' : 'suspended'}) with access to: ${payload.permissions.join(', ')}`
    );
    showToast(
      `Saved ${payload.title} permissions for ${targetUser?.name || 'staff member'}.`,
      'success',
      'Staff Access Saved'
    );
    await fetchStaff();
  };

  const handleToggleStaffActive = async (userId: string, setActive: boolean) => {
    try {
      await runAdminRpc('admin_set_staff_active', {
        target_user_id: userId,
        set_active: setActive,
      });
      const targetUser = users.find((u) => u.id === userId);
      await recordLog(
        setActive ? 'STAFF_REACTIVATED' : 'STAFF_SUSPENDED',
        `${setActive ? 'Restored' : 'Suspended'} admin console access for ${targetUser?.email || userId}`
      );
      showToast(
        `${targetUser?.name || 'Staff member'} access ${setActive ? 'restored' : 'suspended'}.`,
        'success',
        setActive ? 'Access Restored' : 'Access Suspended'
      );
      await fetchStaff();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update staff status.', 'error', 'Update Failed');
    }
  };

  const handleRemoveStaff = async (userId: string) => {
    try {
      await runAdminRpc('admin_remove_staff', {
        target_user_id: userId,
      });
      const targetUser = users.find((u) => u.id === userId);
      await recordLog(
        'STAFF_REMOVED',
        `Revoked all admin console access for ${targetUser?.email || userId}`
      );
      showToast(
        `Removed staff access for ${targetUser?.name || 'member'}.`,
        'success',
        'Staff Removed'
      );
      await fetchStaff();
    } catch (err: any) {
      showToast(err?.message || 'Failed to remove staff member.', 'error', 'Remove Failed');
    }
  };

  const refreshAllData = async () => {
    setIsRefreshing(true);
    try {
      const fetchedUsers = await fetchUsers();
      await Promise.allSettled([
        fetchSubscriptions(fetchedUsers),
        fetchReports(),
        fetchDashboardCounts(),
        fetchLogs(),
        fetchStaff()
      ]);
      showToast("Dashboard refreshed", "success", "Updated");
    } catch {
      showToast("Dashboard updated", "info", "Updated");
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const initData = async () => {
      setIsLoading(true);
      try {
        const fetchedUsers = await fetchUsers();
        await Promise.all([
          fetchSubscriptions(fetchedUsers),
          fetchReports(),
          fetchDashboardCounts(),
          fetchLogs(),
          fetchStaff()
        ]);
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    initData();
  }, []);

  useEffect(() => {
    if (!canAccessAdminFeature(effectiveAccess, activeTab)) {
      const order: AdminTabId[] = ['dashboards', 'users', 'subscriptions', 'reports', 'townhall', 'blogs', 'staff', 'logs', 'settings'];
      const fallback = order.find((t) => canAccessAdminFeature(effectiveAccess, t));
      if (fallback) setActiveTab(fallback);
      return;
    }
    if (activeTab === 'logs') {
      fetchLogs();
    } else if (activeTab === 'subscriptions') {
      fetchSubscriptions();
    } else if (activeTab === 'staff' && isFullAdmin) {
      fetchStaff();
    }
  }, [activeTab, effectiveAccess, isFullAdmin]);

  const copyUserField = (key: string, value: string) => {
    try {
      navigator.clipboard.writeText(value);
      setCopiedUserField(key);
      setTimeout(() => setCopiedUserField(null), 1800);
    } catch {}
  };

  const openStatusActionModal = (u: AdminUser, mode: 'deactivate' | 'reactivate') => {
    if (mode === 'deactivate' && userProfile?.id && u.id === userProfile.id) {
      showToast('You cannot deactivate your own administrator account.', 'warning', 'Action Blocked');
      return;
    }
    setStatusActionUser(u);
    setStatusActionMode(mode);
    setStatusReasonPreset('Policy violation');
    setStatusReasonNote('');
  };

  const handleConfirmUserStatusChange = async () => {
    if (!statusActionUser) return;
    const target = statusActionUser;
    const shouldActivate = statusActionMode === 'reactivate';
    const finalReason = shouldActivate
      ? null
      : `${statusReasonPreset}${statusReasonNote.trim() ? ` — ${statusReasonNote.trim()}` : ''}`;

    setIsUpdatingUserStatus(true);
    try {
      const nowIso = new Date().toISOString();
      let updated = false;

      // Primary path: atomic admin-authorized Postgres RPC (checks caller role = ADMIN)
      const { error: rpcError } = await supabase.rpc('admin_set_user_active', {
        target_user_id: target.id,
        set_active: shouldActivate,
        reason: finalReason,
      });

      if (!rpcError) {
        updated = true;
      } else {
        const rpcCode = (rpcError as any)?.code || '';
        const rpcMissing =
          rpcCode === '42883' ||
          rpcCode === 'PGRST202' ||
          String(rpcError.message || '').toLowerCase().includes('could not find the function');

        if (!rpcMissing) {
          throw new Error(rpcError.message || 'Failed to update account status');
        }

        // Fallback if RPC migration hasn't been executed yet: direct RLS-protected update
        const { data: updatedRows, error: profileErr } = await supabase
          .from('profiles')
          .update({
            is_active: shouldActivate,
            deactivated_at: shouldActivate ? null : nowIso,
            deactivation_reason: finalReason,
          })
          .eq('id', target.id)
          .select('id, is_active');

        if (profileErr) {
          throw new Error(
            'Database permission required. Run admin_user_lifecycle.sql in the Supabase SQL Editor to enable admin deactivation.'
          );
        }
        if (!updatedRows || updatedRows.length === 0) {
          throw new Error(
            'No profile row was updated. Run admin_user_lifecycle.sql in the Supabase SQL Editor to grant admin update access.'
          );
        }

        await supabase
          .from('pitches')
          .update({ is_active: shouldActivate })
          .eq('user_id', target.id);

        updated = true;
      }

      if (updated) {
        const patch: Partial<AdminUser> = {
          isActive: shouldActivate,
          status: shouldActivate ? 'active' : 'deactivated',
          deactivatedAt: shouldActivate ? null : nowIso,
          deactivationReason: finalReason,
        };
        setUsers(prev => prev.map(item => (item.id === target.id ? { ...item, ...patch } : item)));
        setSelectedUserProfile(prev => (prev && prev.id === target.id ? { ...prev, ...patch } : prev));
        if (selectedUserProfile && selectedUserProfile.id === target.id) {
          setSelectedUserPitches(prev => prev.map(p => ({ ...p, is_active: shouldActivate })));
        }

        await recordLog(
          shouldActivate ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
          shouldActivate
            ? `Reactivated ${target.name} (${target.email})`
            : `Deactivated ${target.name} (${target.email}) — ${finalReason}`
        );

        showToast(
          shouldActivate
            ? `${target.name} is now active and visible again.`
            : `${target.name} has been deactivated and hidden from discovery.`,
          shouldActivate ? 'success' : 'warning',
          shouldActivate ? 'Account Reactivated' : 'Account Deactivated'
        );
        setStatusActionUser(null);
      }
    } catch (err: any) {
      showToast(err?.message || `Could not update status for ${target.name}`, 'error', 'Action Failed');
    } finally {
      setIsUpdatingUserStatus(false);
    }
  };

  const handleViewProfile = async (u: AdminUser) => {
    setSelectedUserProfile(u);
    setSelectedUserStartup(null);
    setSelectedUserPitches([]);
    setSelectedUserTransactions([]);
    setSelectedUserReports([]);
    setSelectedUserStats({
      followers: 0,
      following: 0,
      posts: 0,
      comments: 0,
      pitches: 0,
      meetings: 0,
      swipes: 0,
      reportsAgainst: 0,
      reportsFiled: 0,
      totalSpent: 0,
    });
    setIsFetchingProfileDetails(true);

    try {
      const [
        profileRes,
        txRes,
        startupRes,
        pitchesRes,
        followersRes,
        followingRes,
        postsRes,
        commentsRes,
        swipesRes,
        meetingsRes,
        reportsAgainstRes,
        reportsFiledRes,
      ] = await Promise.allSettled([
        supabase.from('profiles').select('*').eq('id', u.id).maybeSingle(),
        supabase.from('subscription_transactions').select('*').eq('user_id', u.id).order('created_at', { ascending: false }),
        supabase.from('startups').select('*').eq('id', u.id).maybeSingle(),
        supabase.from('pitches').select('*').eq('user_id', u.id).order('created_at', { ascending: false }),
        supabase.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', u.id),
        supabase.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', u.id),
        supabase.from('community_posts').select('id', { count: 'exact', head: true }).eq('author_id', u.id),
        supabase.from('community_comments').select('id', { count: 'exact', head: true }).eq('user_id', u.id),
        supabase.from('swipes').select('id', { count: 'exact', head: true }).eq('user_id', u.id),
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(u.id)
          ? supabase.from('meetings').select('id', { count: 'exact', head: true }).or(`user_id.eq.${u.id},startup_id.eq.${u.id},investor_id.eq.${u.id}`)
          : Promise.resolve({ count: 0, error: null }),
        supabase.from('reports').select('*').eq('reported_profile_id', u.id).order('created_at', { ascending: false }),
        supabase.from('reports').select('id', { count: 'exact', head: true }).eq('reporter_id', u.id),
      ]);

      // Merge fresh profile record so deactivation status & fields are always up to date
      if (profileRes.status === 'fulfilled' && profileRes.value.data) {
        const fresh = profileRes.value.data as any;
        const freshActive = !(fresh.is_active === false || fresh.deactivated === true);
        const merged: AdminUser = {
          ...u,
          name: fresh.full_name || fresh.name || u.name,
          email: fresh.email || u.email,
          role: (fresh.role || u.role).toUpperCase() as any,
          plan: fresh.plan === 'pro' ? 'pro' : 'free',
          billingCycle: fresh.billing_cycle || null,
          subscriptionTier: fresh.subscription_tier || (fresh.plan === 'pro' ? 'pro' : 'free'),
          subscriptionStatus: fresh.subscription_status || (fresh.plan === 'pro' ? 'active' : 'inactive'),
          subscriptionEndDate: fresh.subscription_end_date || null,
          status: freshActive ? 'active' : 'deactivated',
          isActive: freshActive,
          deactivatedAt: fresh.deactivated_at || null,
          deactivationReason: fresh.deactivation_reason || null,
          title: fresh.title || '',
          bio: fresh.bio || '',
          website: fresh.website || '',
          location: fresh.location || u.location,
          age: fresh.age !== undefined && fresh.age !== null && fresh.age !== '' ? Number(fresh.age) : undefined,
          readReceiptsEnabled: fresh.read_receipts_enabled !== false,
          joinedDate: (fresh.created_at || fresh.updated_at) ? new Date(fresh.created_at || fresh.updated_at).toLocaleDateString() : u.joinedDate,
          joinedAt: fresh.created_at || u.joinedAt,
          updatedAt: fresh.updated_at || u.updatedAt,
          lastActive: fresh.last_seen ? new Date(fresh.last_seen).toLocaleDateString() : u.lastActive,
          lastSeenRaw: fresh.last_seen || u.lastSeenRaw,
          avatarUrl: fresh.avatar_url || u.avatarUrl,
        };
        setSelectedUserProfile(merged);
        setUsers(prev => prev.map(item => (item.id === u.id ? merged : item)));
      }

      let transData: any[] = [];
      if (txRes.status === 'fulfilled' && Array.isArray(txRes.value.data) && txRes.value.data.length > 0) {
        transData = txRes.value.data;
      } else {
        transData = subscriptions
          .filter(s => s.userId === u.id)
          .map(s => ({
            id: s.id,
            amount: s.amount,
            billing_cycle: s.billingCycle,
            status: s.status,
            created_at: s.createdAtRaw || s.createdAt,
          }));
      }
      setSelectedUserTransactions(transData);

      const totalSpent = transData
        .filter((tx: any) => !['refunded', 'cancelled', 'failed'].includes(String(tx.status || '').toLowerCase()))
        .reduce((sum: number, tx: any) => sum + (Number(tx.amount) || 0), 0);

      if (startupRes.status === 'fulfilled' && startupRes.value.data) {
        setSelectedUserStartup(startupRes.value.data);
      }

      const pitchesData =
        pitchesRes.status === 'fulfilled' && Array.isArray(pitchesRes.value.data)
          ? pitchesRes.value.data
          : [];
      setSelectedUserPitches(pitchesData);

      const reportsAgainstData =
        reportsAgainstRes.status === 'fulfilled' && Array.isArray(reportsAgainstRes.value.data)
          ? reportsAgainstRes.value.data
          : [];
      setSelectedUserReports(reportsAgainstData);

      setSelectedUserStats({
        followers: followersRes.status === 'fulfilled' ? followersRes.value.count || 0 : 0,
        following: followingRes.status === 'fulfilled' ? followingRes.value.count || 0 : 0,
        posts: postsRes.status === 'fulfilled' ? postsRes.value.count || 0 : 0,
        comments: commentsRes.status === 'fulfilled' ? commentsRes.value.count || 0 : 0,
        pitches: pitchesData.length,
        meetings: meetingsRes.status === 'fulfilled' ? meetingsRes.value.count || 0 : 0,
        swipes: swipesRes.status === 'fulfilled' ? swipesRes.value.count || 0 : 0,
        reportsAgainst: reportsAgainstData.length,
        reportsFiled: reportsFiledRes.status === 'fulfilled' ? reportsFiledRes.value.count || 0 : 0,
        totalSpent: Math.round(totalSpent * 100) / 100,
      });
    } catch (err) {
      console.error("Error fetching dossier:", err);
    } finally {
      setIsFetchingProfileDetails(false);
    }
  };

  // Metrics computations
  const foundersCount = useMemo(() => users.filter(u => u.role === 'FOUNDER').length, [users]);
  const investorsCount = useMemo(() => users.filter(u => u.role === 'INVESTOR').length, [users]);
  const adminsCount = useMemo(() => users.filter(u => u.role === 'ADMIN').length, [users]);
  const activeUsersCount = useMemo(() => users.filter(u => u.isActive).length, [users]);
  const newUsers30dCount = useMemo(() => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return users.filter(u => {
      const ts = u.joinedAt ? new Date(u.joinedAt).getTime() : NaN;
      return Number.isFinite(ts) && ts >= cutoff;
    }).length;
  }, [users]);
  const activeStaffCount = useMemo(() => staffRecords.filter(s => s.isActive).length, [staffRecords]);
  const deactivatedUsersCount = useMemo(() => users.filter(u => !u.isActive).length, [users]);
  const proSubscribersCount = useMemo(() => users.filter(u => u.plan === 'pro').length, [users]);

  const subMetrics = useMemo(() => {
    let mrr = 0;
    let totalRevenue = 0;
    const primaryCurrency = 'USD';

    subscriptions.forEach(s => {
      const status = (s.status || 'completed').toLowerCase();
      if (status !== 'refunded' && status !== 'cancelled' && status !== 'failed') {
        const amt = Number(s.amount) || 0;
        totalRevenue += amt;
        if (s.billingCycle === 'monthly') {
          mrr += amt;
        } else if (s.billingCycle === 'yearly') {
          mrr += amt / 12;
        }
      }
    });

    return {
      mrr: Math.round(mrr * 100) / 100,
      arr: Math.round(mrr * 12 * 100) / 100,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      primaryCurrency,
      activeSubsCount: proSubscribersCount,
      totalTransactionsCount: subscriptions.length
    };
  }, [subscriptions, proSubscribersCount]);

  const parseRecordDate = (raw?: string, fallback?: string): Date | null => {
    for (const candidate of [raw, fallback]) {
      if (!candidate || candidate === 'Recently' || candidate === 'Just now') continue;
      const parsed = new Date(candidate);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return null;
  };

  const availableChartYears = useMemo(() => {
    const years = new Set<number>();
    users.forEach((u) => {
      const d = parseRecordDate(u.joinedAt, u.joinedDate);
      if (d) years.add(d.getFullYear());
    });
    subscriptions.forEach((s) => {
      const d = parseRecordDate(s.createdAtRaw, s.createdAt);
      if (d) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [users, subscriptions]);

  const activityStats = useMemo(() => {
    if (chartRange === 'months') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthly = monthNames.map((label) => ({
        date: label,
        growth: 0,
        volume: 0,
        activity: 0,
      }));

      users.forEach((u) => {
        const d = parseRecordDate(u.joinedAt, u.joinedDate);
        if (!d) return;
        if (selectedChartYear !== 'all' && d.getFullYear() !== selectedChartYear) return;
        const m = d.getMonth();
        monthly[m].growth += 1;
        monthly[m].activity += 2;
      });

      subscriptions.forEach((s) => {
        const d = parseRecordDate(s.createdAtRaw, s.createdAt);
        if (!d) return;
        if (selectedChartYear !== 'all' && d.getFullYear() !== selectedChartYear) return;
        const m = d.getMonth();
        monthly[m].volume += s.amount;
        monthly[m].activity += 3;
      });

      return monthly;
    }

    const series: Record<string, { date: string; ts: number; growth: number; volume: number; activity: number }> = {};

    users.forEach((u) => {
      const d = parseRecordDate(u.joinedAt, u.joinedDate);
      const dateStr = d
        ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : u.joinedDate;
      if (!dateStr || dateStr === 'Recently') return;
      if (!series[dateStr]) {
        series[dateStr] = { date: dateStr, ts: d ? d.getTime() : 0, growth: 0, volume: 0, activity: 0 };
      }
      series[dateStr].growth += 1;
      series[dateStr].activity += 2;
    });

    subscriptions.forEach((s) => {
      const d = parseRecordDate(s.createdAtRaw, s.createdAt);
      const dateStr = d
        ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : s.createdAt;
      if (!dateStr || dateStr === 'Recently') return;
      if (!series[dateStr]) {
        series[dateStr] = { date: dateStr, ts: d ? d.getTime() : 0, growth: 0, volume: 0, activity: 0 };
      }
      series[dateStr].volume += s.amount;
      series[dateStr].activity += 3;
    });

    const values = Object.values(series).sort((a, b) => a.ts - b.ts);
    if (values.length === 0) {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const last7Days = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = days[d.getDay()];
        const isToday = i === 0;
        last7Days.push({
          date: dayName,
          growth: isToday ? users.length : 0,
          volume: isToday ? subMetrics.totalRevenue : 0,
          activity: isToday ? (users.length + subscriptions.length) : 0,
        });
      }
      return last7Days;
    }
    return values.slice(-14).map(({ date, growth, volume, activity }) => ({ date, growth, volume, activity }));
  }, [users, subscriptions, subMetrics, chartRange, selectedChartYear]);

  const activitySummary = useMemo(() => {
    const totalActions = activityStats.reduce((sum, d) => sum + d.activity, 0);
    const totalNewUsers = activityStats.reduce((sum, d) => sum + d.growth, 0);
    const avgActions = activityStats.length > 0 ? Math.round(totalActions / activityStats.length) : 0;
    const peakPoint = activityStats.reduce(
      (best, cur) => (cur.activity > best.activity ? cur : best),
      activityStats[0] || { date: '—', activity: 0, growth: 0, volume: 0 }
    );
    return { totalActions, totalNewUsers, avgActions, peakPoint };
  }, [activityStats]);

  const locationStats = useMemo(() => {
    const counts: Record<string, number> = {};
    users.forEach(u => {
      const loc = u.location && u.location !== 'Remote' ? u.location : 'Global / Remote';
      counts[loc] = (counts[loc] || 0) + 1;
    });
    
    return Object.entries(counts)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / (users.length || 1)) * 100)
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [users]);

  // Filtering
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter(u => {
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.location || '').toLowerCase().includes(q) ||
        (u.title || '').toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q);
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesPlan = planFilter === 'all' || u.plan === planFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? u.isActive : !u.isActive);
      return matchesSearch && matchesRole && matchesPlan && matchesStatus;
    });
  }, [users, userSearch, roleFilter, planFilter, statusFilter]);

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter(s => {
      const status = (s.status || 'completed').toLowerCase();
      const matchesFilter = subscriptionFilter === 'all' 
        || (subscriptionFilter === 'completed' && status === 'completed')
        || (subscriptionFilter === 'refunded' && status === 'refunded')
        || (subscriptionFilter === 'trial' && s.billingCycle === 'trial')
        || (subscriptionFilter === 'cancelled' && status === 'cancelled');
      const q = subscriptionSearch.trim().toLowerCase();
      const matchesSearch = !q || 
        (s.userName || '').toLowerCase().includes(q) || 
        (s.userEmail || '').toLowerCase().includes(q) || 
        (s.id || '').toLowerCase().includes(q) ||
        (s.reference || '').toLowerCase().includes(q) ||
        (s.billingCycle || '').toLowerCase().includes(q) ||
        (s.currency || '').toLowerCase().includes(q) ||
        (s.provider || '').toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [subscriptions, subscriptionFilter, subscriptionSearch]);

  const dashboardTransactions = useMemo(() => {
    return subscriptions.filter(s => {
      const status = (s.status || 'completed').toLowerCase();
      const matchesFilter = dashboardTxFilter === 'all' 
        || (dashboardTxFilter === 'completed' && status === 'completed')
        || (dashboardTxFilter === 'refunded' && status === 'refunded')
        || (dashboardTxFilter === 'trial' && s.billingCycle === 'trial');
      const q = dashboardTxSearch.trim().toLowerCase();
      const matchesSearch = !q || 
        (s.userName || '').toLowerCase().includes(q) || 
        (s.userEmail || '').toLowerCase().includes(q) || 
        (s.id || '').toLowerCase().includes(q) ||
        (s.reference || '').toLowerCase().includes(q) ||
        (s.billingCycle || '').toLowerCase().includes(q) ||
        (s.currency || '').toLowerCase().includes(q) ||
        (s.provider || '').toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [subscriptions, dashboardTxFilter, dashboardTxSearch]);

  const displayedDashboardTx = useMemo(() => {
    if (dashboardTxLimit === 0) return dashboardTransactions;
    return dashboardTransactions.slice(0, dashboardTxLimit);
  }, [dashboardTransactions, dashboardTxLimit]);

  const handleCopyText = (text: string, label: string = 'ID') => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedTxId(text);
      setTimeout(() => setCopiedTxId(null), 2000);
      showToast(`Copied ${label} to clipboard`, 'info');
    }
  };

  const exportTransactionsCSV = (dataToExport: AdminSubscription[], filenamePrefix = 'connectup_transactions') => {
    if (!dataToExport || dataToExport.length === 0) {
      showToast("No transaction records available to export", "info");
      return;
    }
    const headers = [
      'Transaction ID',
      'Customer Name',
      'Customer Email',
      'User ID',
      'Plan Tier',
      'Billing Cycle',
      'Amount (USD)',
      'Currency',
      'Provider',
      'Status',
      'Date Created'
    ];
    const rows = dataToExport.map(s => [
      `"${s.id}"`,
      `"${(s.userName || '').replace(/"/g, '""')}"`,
      `"${(s.userEmail || '').replace(/"/g, '""')}"`,
      `"${s.userId || ''}"`,
      `"${s.plan || 'pro'}"`,
      `"${s.billingCycle || 'monthly'}"`,
      `"${(Number(s.amount) || 0).toFixed(2)}"`,
      `"${s.currency || 'USD'}"`,
      `"${s.provider || 'Paystack'}"`,
      `"${s.status || 'completed'}"`,
      `"${s.createdAt || ''}"`
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${dataToExport.length} transactions as CSV`);
  };

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const matchesSearch = !reportSearch || 
        r.targetContent.toLowerCase().includes(reportSearch.toLowerCase()) || 
        r.reporterName.toLowerCase().includes(reportSearch.toLowerCase());
      const matchesSeverity = reportSeverityFilter === 'all' || (r.severity || '').toLowerCase() === reportSeverityFilter.toLowerCase();
      const matchesStatus = reportStatusFilter === 'all' || (r.status || 'pending').toLowerCase() === reportStatusFilter.toLowerCase();
      return matchesSearch && matchesSeverity && matchesStatus;
    });
  }, [reports, reportSearch, reportSeverityFilter, reportStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter(log => {
      const matchesSearch = !auditLogSearch || 
        log.details.toLowerCase().includes(auditLogSearch.toLowerCase()) ||
        log.adminEmail.toLowerCase().includes(auditLogSearch.toLowerCase()) ||
        log.action.toLowerCase().includes(auditLogSearch.toLowerCase());
      const matchesType = auditLogTypeFilter === 'all' || log.action === auditLogTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [auditLogs, auditLogSearch, auditLogTypeFilter]);

  const liveAdminNotifications = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      message: string;
      category: 'security' | 'billing' | 'system';
      time: string;
      severity: 'high' | 'medium' | 'info';
      actionTab?: 'dashboards' | 'users' | 'subscriptions' | 'reports' | 'logs' | 'settings';
      actionLabel?: string;
    }> = [];

    // 1. Pending moderation reports
    const pendingReports = reports.filter(r => r.status === 'pending');
    if (pendingReports.length > 0) {
      list.push({
        id: 'notif_reports',
        title: `${pendingReports.length} New ${pendingReports.length === 1 ? 'Report' : 'Reports'}`,
        message: `${pendingReports[0].reporterName} reported content for ${pendingReports[0].reason}.`,
        category: 'security',
        time: 'Needs review',
        severity: 'high',
        actionTab: 'reports',
        actionLabel: 'View Reports'
      });
    }

    // 2. Pro subscription events
    if (proSubscribersCount > 0) {
      list.push({
        id: 'notif_subs',
        title: `Pro Subscriptions (${proSubscribersCount})`,
        message: `Current MRR is $${subMetrics.mrr.toLocaleString()} across active pro users.`,
        category: 'billing',
        time: 'Active',
        severity: 'info',
        actionTab: 'subscriptions',
        actionLabel: 'View Billing'
      });
    }

    // 3. Security Audit Chronicle Event
    if (auditLogs.length > 0) {
      const latest = auditLogs[0];
      list.push({
        id: `notif_audit_${latest.id}`,
        title: `Log: ${latest.action}`,
        message: latest.details,
        category: 'security',
        time: new Date(latest.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        severity: latest.action.includes('DELETION') || latest.action.includes('PURGE') ? 'high' : 'info',
        actionTab: 'logs',
        actionLabel: 'View Logs'
      });
    }

    // 4. System Governance Alert
    list.push({
      id: 'notif_security_policy',
      title: requireEmailVerification ? 'Email verification is on' : 'Email verification is off',
      message: requireEmailVerification 
        ? 'New users must confirm their email before signing in.'
        : 'New users can sign in without email confirmation.',
      category: 'system',
      time: 'Status',
      severity: requireEmailVerification ? 'info' : 'medium',
      actionTab: 'settings',
      actionLabel: 'Settings'
    });

    return list;
  }, [reports, proSubscribersCount, subMetrics.mrr, auditLogs, requireEmailVerification]);

  const filteredNotifications = useMemo(() => {
    return liveAdminNotifications.filter(n => {
      if (readNotificationIds.includes(n.id)) return false;
      if (notificationsFilter === 'all') return true;
      return n.category === notificationsFilter;
    });
  }, [liveAdminNotifications, notificationsFilter, readNotificationIds]);

  const unreadCount = useMemo(() => {
    return liveAdminNotifications.filter(n => !readNotificationIds.includes(n.id)).length;
  }, [liveAdminNotifications, readNotificationIds]);

  const markAllNotificationsAsRead = () => {
    setReadNotificationIds(prev => Array.from(new Set([...prev, ...liveAdminNotifications.map(n => n.id)])));
    showToast('All notifications marked as read', 'info', 'Notifications');
  };

  const markNotificationAsRead = (id: string) => {
    if (!readNotificationIds.includes(id)) {
      setReadNotificationIds(prev => [...prev, id]);
    }
  };

  useEffect(() => {
    const mobileBtn = mobileTabBtnRefs.current[activeTab];
    glideIndicator(mobileTabIndicatorRef.current, mobileBtn, 'x', !mobileTabMountedRef.current);
    mobileTabMountedRef.current = true;

    const viewport = mainViewportRef.current;
    if (!viewport) return;
    const ctx = gsap.context(() => {
      runPanelSwap(viewport, { y: 8, duration: 0.26 });
      if (activeTab === 'dashboards') {
        runStaggerEntrance(viewport, '[data-admin-kpi], [data-admin-bento]', {
          y: 12,
          duration: 0.36,
          stagger: 0.045,
        });
      } else {
        runStaggerEntrance(viewport, 'tbody tr, [data-admin-row]', {
          y: 6,
          duration: 0.24,
          stagger: 0.018,
        });
      }
    }, viewport);
    return () => ctx.revert();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'dashboards') return;
    const ctx = gsap.context(() => {
      if (kpiUsersRef.current) {
        runCountUp(kpiUsersRef.current, users.length, (v) => Math.round(v).toLocaleString(), 0.55);
      }
      if (kpiMrrRef.current) {
        runCountUp(kpiMrrRef.current, subMetrics.mrr, (v) => `$${Math.round(v).toLocaleString()}`, 0.65);
      }
    }, mainViewportRef);
    return () => ctx.revert();
  }, [activeTab, users.length, subMetrics.mrr]);

  return (
    <div className="admin-console h-[100dvh] w-full bg-[#F6F6F7] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 flex flex-col transition-colors duration-200 overflow-hidden">
      
      {/* Floating Toast Notification */}
      <AnimatePresence>
        {activeToast && (
          <motion.div 
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setIsToastPaused(true)}
            onMouseLeave={() => setIsToastPaused(false)}
            className="fixed top-3 inset-x-3 sm:inset-x-auto sm:top-5 sm:right-5 z-[9999] sm:w-[372px] rounded-xl bg-white/95 dark:bg-[#131317]/95 backdrop-blur-xl border border-zinc-200/90 dark:border-zinc-800/90 shadow-[0_16px_44px_-16px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_50px_-16px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-auto select-none"
          >
            <div className="px-4 py-3.5">
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 shrink-0 ${
                  activeToast.type === 'error'
                    ? 'text-rose-500'
                    : activeToast.type === 'warning'
                    ? 'text-amber-500'
                    : activeToast.type === 'info'
                    ? 'text-sky-500'
                    : 'text-[#4A7298] dark:text-[#7FA4C8]'
                }`}>
                  {activeToast.type === 'error' ? (
                    <AlertCircle size={16} />
                  ) : activeToast.type === 'warning' ? (
                    <AlertTriangle size={16} />
                  ) : activeToast.type === 'info' ? (
                    <Info size={16} />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold text-zinc-950 dark:text-white leading-tight">
                      {activeToast.title}
                    </h4>
                    <button
                      onClick={() => setActiveToast(null)}
                      className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 -mr-1 -mt-0.5 p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                      title="Dismiss notification"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-snug mt-0.5 break-words">
                    {activeToast.message}
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
                      {activeToast.category.charAt(0) + activeToast.category.slice(1).toLowerCase()} · {activeToast.timestamp}
                    </span>
                    {activeToast.actionLabel && activeToast.onAction && (
                      <button
                        onClick={() => {
                          activeToast.onAction!();
                          setActiveToast(null);
                        }}
                        className="text-[11px] font-semibold text-amber-600 dark:text-[#EAB308] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <span>{activeToast.actionLabel}</span>
                        <ChevronRight size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <motion.div 
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 4.5, ease: "linear" }}
              style={{ originX: 0 }}
              className={`h-[2px] w-full ${
                activeToast.type === 'error'
                  ? 'bg-rose-500/80'
                  : activeToast.type === 'warning'
                  ? 'bg-amber-500/80'
                  : activeToast.type === 'info'
                  ? 'bg-sky-500/80'
                  : 'bg-[#4A7298]'
              }`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex overflow-hidden">
        
        {/* MODERN WORKSPACE SIDEBAR */}
        <aside className="w-[240px] bg-white dark:bg-[#0B0B0E] border-r border-zinc-200/75 dark:border-zinc-800/75 hidden md:flex flex-col justify-between shrink-0 select-none transition-colors duration-200 relative z-20">
          
          <div className="flex flex-col">
            {/* Brand Zone */}
            <div className="h-14 px-5 flex items-center justify-between border-b border-zinc-200/60 dark:border-zinc-800/60">
              <div className="flex items-center gap-2 select-none">
                <ConnectUpIcon className="w-5 h-5" />
                <span className="font-bold text-[16px] tracking-[-0.03em] text-zinc-950 dark:text-white">
                  connect<span className="text-[#EAB308]">up</span>
                </span>
              </div>
              <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                {isFullAdmin ? 'Admin' : 'Staff'}
              </span>
            </div>

            {/* Navigation Groups */}
            <div className="px-3 py-4 space-y-6">
              <div>
                <div className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                  Management
                </div>
                <nav className="space-y-0.5">
                  {([
                    { id: 'dashboards' as AdminTabId, label: 'Overview', icon: LayoutDashboard, count: null },
                    { id: 'users' as AdminTabId, label: 'Users', icon: UsersRound, count: users.length },
                    { id: 'subscriptions' as AdminTabId, label: 'Transaction History', icon: ReceiptText, count: subscriptions.length },
                    { id: 'reports' as AdminTabId, label: 'Reports', icon: Flag, count: reports.filter(r => r.status === 'pending').length },
                    { id: 'townhall' as AdminTabId, label: 'Town Hall Boards', icon: MessagesSquare, count: townhallBoards.length },
                    { id: 'blogs' as AdminTabId, label: 'Blog & Editorial', icon: BookOpenText, count: null }
                  ]).filter(tab => canAccessAdminFeature(effectiveAccess, tab.id)).map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                          isActive 
                            ? 'bg-zinc-900/6 dark:bg-white/8 text-zinc-950 dark:text-white font-semibold' 
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon size={15} className={`shrink-0 ${isActive ? 'text-amber-600 dark:text-[#EAB308]' : 'text-zinc-400 dark:text-zinc-500'}`} strokeWidth={isActive ? 2 : 1.6} />
                          <span className="truncate">{tab.label}</span>
                        </div>
                        {tab.count !== null && tab.count > 0 && (
                          <span className={`text-[11px] font-mono tabular-nums ${
                            isActive
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}>
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {(['staff', 'logs', 'settings'] as AdminTabId[]).some(t => canAccessAdminFeature(effectiveAccess, t)) && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                    System
                  </div>
                  <nav className="space-y-0.5">
                    {([
                      { id: 'staff' as AdminTabId, label: 'Staff & Access', icon: UserCog, count: isFullAdmin ? staffRecords.length : null },
                      { id: 'logs' as AdminTabId, label: 'Audit Logs', icon: History, count: null },
                      { id: 'settings' as AdminTabId, label: 'Settings', icon: SlidersHorizontal, count: null }
                    ]).filter(tab => canAccessAdminFeature(effectiveAccess, tab.id)).map(tab => {
                      const Icon = tab.icon;
                      const isActive = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id)}
                          className={`relative w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                            isActive 
                              ? 'bg-zinc-900/6 dark:bg-white/8 text-zinc-950 dark:text-white font-semibold' 
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon size={15} className={`shrink-0 ${isActive ? 'text-amber-600 dark:text-[#EAB308]' : 'text-zinc-400 dark:text-zinc-500'}`} strokeWidth={isActive ? 2 : 1.6} />
                            <span className="truncate">{tab.label}</span>
                          </div>
                          {tab.count !== null && tab.count > 0 && (
                            <span className={`text-[11px] font-mono tabular-nums ${
                              isActive
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-zinc-400 dark:text-zinc-500'
                            }`}>
                              {tab.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Footer */}
          <div className="p-3 border-t border-zinc-200/60 dark:border-zinc-800/60 space-y-2">
            <div className="flex items-center gap-2.5 px-2 py-1.5 min-w-0">
              <img 
                src={adminProfileState.avatarUrl || userProfile?.avatarUrl || "https://api.dicebear.com/7.x/initials/svg?seed=Admin"} 
                alt="Admin" 
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover bg-zinc-200 dark:bg-zinc-800 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate leading-tight">
                  {adminProfileState.fullName || userProfile?.name || (isFullAdmin ? 'Admin' : 'Staff')}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate leading-tight mt-0.5">
                  {isFullAdmin ? (adminProfileState.email || userProfile?.email || 'Administrator') : (effectiveAccess.staffTitle || 'Staff Member')}
                </div>
              </div>
            </div>
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="w-full h-8 px-2.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/70 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut size={14} strokeWidth={1.8} />
                <span>Return to ConnectUp</span>
              </button>
            )}
          </div>
        </aside>

        {/* MAIN CANVASES */}
        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto overflow-x-hidden custom-scrollbar scroll-smooth overscroll-contain">
          
          {/* MODERN TOP BAR */}
          <header className="sticky top-0 z-30 bg-[#F6F6F7]/90 dark:bg-[#09090B]/90 backdrop-blur-xl border-b border-zinc-200/75 dark:border-zinc-800/75 w-full shrink-0">
            <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            
            {/* Zone 1: Contextual Breadcrumb */}
            <div className="flex items-center gap-2 text-[13px] min-w-0 shrink-0">
              <span className="text-zinc-400 dark:text-zinc-500 font-medium hidden sm:inline">
                {isFullAdmin ? 'Admin' : 'Staff'}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700 hidden sm:inline">/</span>
              <h1 className="text-zinc-950 dark:text-zinc-100 font-semibold text-sm tracking-[-0.015em] truncate">
                {activeTab === 'dashboards' ? 'Overview' :
                 activeTab === 'subscriptions' ? 'Transactions' :
                 activeTab === 'users' ? 'Users' :
                 activeTab === 'reports' ? 'Safety' :
                 activeTab === 'townhall' ? 'Town Hall' :
                 activeTab === 'blogs' ? 'Editorial' :
                 activeTab === 'staff' ? 'Staff & Access' :
                 activeTab === 'logs' ? 'Audit Logs' : 'Settings'}
              </h1>
            </div>

            {/* Zone 2: Global Search (Cmd+K wired) */}
            {canAccessAdminFeature(effectiveAccess, 'users') && (
              <div className="flex-1 max-w-md hidden sm:block">
                <div className="relative flex items-center">
                  <Search size={14} className="absolute left-3 text-zinc-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search users, emails, locations..."
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      if (activeTab !== 'users' && e.target.value) setActiveTab('users');
                    }}
                    className="w-full h-9 pl-9 pr-14 text-xs bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
                  />
                  {userSearch ? (
                    <button 
                      onClick={() => setUserSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-0.5 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  ) : (
                    <kbd className="absolute right-2.5 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/70 dark:border-zinc-700/70 rounded pointer-events-none">
                      ⌘K
                    </kbd>
                  )}
                </div>
              </div>
            )}

            {/* Zone 3: Calm Utility Controls + Single Primary Action */}
            <div className="flex items-center gap-1 sm:gap-1.5 relative shrink-0">
              <button
                onClick={toggleAdminTheme}
                title={isDarkTheme ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="w-8 h-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {isDarkTheme ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
              </button>

              <button
                onClick={refreshAllData}
                disabled={isRefreshing}
                title="Refresh dashboard data"
                className="w-8 h-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              </button>

              {/* Notification Center */}
              <div className="relative">
                <button
                  onClick={() => setIsNotificationsOpen(prev => !prev)}
                  title="Notifications"
                  className={`relative w-8 h-8 rounded-lg transition-colors flex items-center justify-center cursor-pointer shrink-0 ${
                    isNotificationsOpen 
                      ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-950 dark:text-white' 
                      : 'hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <Bell size={15} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-zinc-950 dark:bg-[#EAB308] text-[9px] font-semibold font-mono tabular-nums text-white dark:text-zinc-950 ring-2 ring-[#F6F6F7] dark:ring-[#09090B]">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {isNotificationsOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsNotificationsOpen(false)} 
                      />

                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="fixed inset-x-3 top-14 sm:inset-x-auto sm:absolute sm:right-0 sm:top-10 sm:mt-1.5 z-50 sm:w-96 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.22)] overflow-hidden font-sans"
                      >
                        <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-zinc-950 dark:text-white">Notifications</span>
                            {unreadCount > 0 && (
                              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                                {unreadCount} unread
                              </span>
                            )}
                          </div>

                          {unreadCount > 0 && (
                            <button
                              onClick={markAllNotificationsAsRead}
                              className="text-[11px] font-medium text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                            >
                              Mark all read
                            </button>
                          )}
                        </div>

                        <div className="px-3 py-2 flex items-center gap-1 border-b border-zinc-100 dark:border-zinc-800/60 text-[11px]">
                          {(['all', 'security', 'billing'] as const).map(tab => (
                            <button
                              key={tab}
                              onClick={() => setNotificationsFilter(tab)}
                              className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors cursor-pointer ${
                                notificationsFilter === tab
                                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white'
                                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                              }`}
                            >
                              {tab}
                            </button>
                          ))}
                        </div>

                        <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/60 custom-scrollbar">
                          {filteredNotifications.map(n => {
                            const isUnread = !readNotificationIds.includes(n.id);
                            return (
                              <div
                                key={n.id}
                                onClick={() => markNotificationAsRead(n.id)}
                                className={`px-4 py-3 flex items-start gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer ${
                                  isUnread ? 'bg-amber-500/[0.025]' : ''
                                }`}
                              >
                                <div className={`mt-0.5 shrink-0 ${
                                  n.category === 'security'
                                    ? 'text-rose-500'
                                    : n.category === 'billing'
                                    ? 'text-[#3B6288] dark:text-[#7FA4C8]'
                                    : 'text-amber-500'
                                }`}>
                                  {n.category === 'security' ? <ShieldAlert size={14} /> : n.category === 'billing' ? <CreditCard size={14} /> : <Activity size={14} />}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2 mb-0.5">
                                    <h5 className={`text-xs leading-snug truncate ${isUnread ? 'font-semibold text-zinc-950 dark:text-white' : 'font-medium text-zinc-700 dark:text-zinc-300'}`}>
                                      {n.title}
                                    </h5>
                                    <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                                      {n.time}
                                    </span>
                                  </div>

                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                                    {n.message}
                                  </p>

                                  {n.actionTab && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        markNotificationAsRead(n.id);
                                        setActiveTab(n.actionTab!);
                                        setIsNotificationsOpen(false);
                                      }}
                                      className="mt-1.5 text-[11px] font-medium text-amber-600 dark:text-[#EAB308] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <span>{n.actionLabel || 'Open'}</span>
                                      <ChevronRight size={10} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {filteredNotifications.length === 0 && (
                            <div className="p-8 text-center text-xs text-zinc-400 flex flex-col items-center justify-center gap-1.5">
                              <ShieldCheck size={20} className="text-zinc-300 dark:text-zinc-700" />
                              <p className="font-medium text-zinc-600 dark:text-zinc-300">All caught up</p>
                              <span className="text-[11px]">No unread notifications.</span>
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800/80 text-center">
                          <button
                            onClick={() => {
                              setActiveTab('logs');
                              setIsNotificationsOpen(false);
                            }}
                            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            View audit logs →
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {onNavigateHome && (
                <button
                  onClick={onNavigateHome}
                  title="Return to ConnectUp"
                  className="md:hidden w-8 h-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 text-zinc-600 dark:text-zinc-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <LogOut size={15} />
                </button>
              )}

              {isFullAdmin && (
                <button
                  onClick={() => {
                    setAddUserError(null);
                    setIsAddUserModalOpen(true);
                  }}
                  title="Add User"
                  className="ml-1 h-8 w-8 sm:w-auto sm:px-3.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus size={14} strokeWidth={2.25} />
                  <span className="hidden sm:inline">Add User</span>
                </button>
              )}
            </div>
            </div>
          </header>

          {/* MOBILE TABS NAVIGATION BAR (md:hidden) */}
          <div className="md:hidden relative flex items-center gap-1 overflow-x-auto px-3 sm:px-4 bg-white dark:bg-[#0B0B0E] border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0 no-scrollbar select-none scroll-px-3">
            {([
              { id: 'dashboards' as AdminTabId, label: 'Overview', icon: LayoutDashboard, count: null },
              { id: 'users' as AdminTabId, label: 'Users', icon: UsersRound, count: users.length },
              { id: 'subscriptions' as AdminTabId, label: 'Transactions', icon: ReceiptText, count: subscriptions.length },
              { id: 'reports' as AdminTabId, label: 'Safety', icon: Flag, count: reports.filter(r => r.status === 'pending').length },
              { id: 'townhall' as AdminTabId, label: 'Town Hall', icon: MessagesSquare, count: townhallBoards.length },
              { id: 'blogs' as AdminTabId, label: 'Editorial', icon: BookOpenText, count: null },
              { id: 'staff' as AdminTabId, label: 'Staff', icon: UserCog, count: isFullAdmin ? staffRecords.length : null },
              { id: 'logs' as AdminTabId, label: 'Audit', icon: History, count: null },
              { id: 'settings' as AdminTabId, label: 'Settings', icon: SlidersHorizontal, count: null },
            ]).filter(tab => canAccessAdminFeature(effectiveAccess, tab.id)).map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => { mobileTabBtnRefs.current[tab.id] = el; }}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`relative z-10 flex items-center gap-1.5 px-2.5 h-10 text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 border-b-2 ${
                    isActive
                      ? 'border-[#EAB308] text-zinc-950 dark:text-white font-semibold'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  <Icon size={13} strokeWidth={isActive ? 2 : 1.6} className={isActive ? 'text-amber-600 dark:text-[#EAB308]' : ''} />
                  <span>{tab.label}</span>
                  {tab.count !== null && tab.count > 0 && (
                    <span className="text-[10px] font-mono tabular-nums text-zinc-400">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
            <span ref={mobileTabIndicatorRef} aria-hidden="true" className="hidden" />
          </div>

          {/* TAB CONTENT VIEWPORT */}
          <main ref={mainViewportRef} className="flex-1 p-4 sm:p-6 lg:px-8 pb-24 sm:pb-20 space-y-6 max-w-[1360px] w-full mx-auto transition-colors duration-200">
            
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'dashboards' && canAccessAdminFeature(effectiveAccess, 'dashboards') && (
              <div className="space-y-6">
                
                {/* Overview Context Header & Quick Actions */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white leading-tight">
                      Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}
                      {(adminProfileState.fullName || userProfile?.name)
                        ? `, ${(adminProfileState.fullName || userProfile?.name).split(' ')[0]}`
                        : ''}
                    </h2>
                    <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                      {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                      <span aria-hidden="true" className="mx-1.5 text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="admin-num text-zinc-700 dark:text-zinc-300 font-medium">{activeUsersCount.toLocaleString()}</span> active members
                      {reports.filter(r => r.status === 'pending').length > 0 && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="admin-num text-amber-600 dark:text-amber-400 font-medium">
                            {reports.filter(r => r.status === 'pending').length} pending report{reports.filter(r => r.status === 'pending').length === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canAccessAdminFeature(effectiveAccess, 'staff') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('staff')}
                        className="h-8 px-3 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#111114] hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <UserCog size={13} strokeWidth={1.65} className="text-zinc-400" />
                        <span>Manage Staff</span>
                      </button>
                    )}
                    {canAccessAdminFeature(effectiveAccess, 'reports') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('reports')}
                        className="h-8 px-3 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#111114] hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Flag size={13} strokeWidth={1.65} className="text-zinc-400" />
                        <span>Safety Queue</span>
                      </button>
                    )}
                    {canAccessAdminFeature(effectiveAccess, 'subscriptions') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('subscriptions')}
                        className="h-8 px-3 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#111114] hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ReceiptText size={13} strokeWidth={1.65} className="text-zinc-400" />
                        <span>Ledger</span>
                      </button>
                    )}
                    {canAccessAdminFeature(effectiveAccess, 'blogs') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('blogs')}
                        className="h-8 px-3 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#111114] hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <BookOpenText size={13} strokeWidth={1.65} className="text-zinc-400" />
                        <span>Editorial</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Unified Single-Elevation KPI Strip */}
                <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-zinc-200/75 dark:divide-zinc-800/75">
                  
                  {/* Metric 1: Total Users */}
                  <button
                    type="button"
                    data-admin-kpi
                    onClick={() => canAccessAdminFeature(effectiveAccess, 'users') && setActiveTab('users')}
                    className={`group p-5 sm:p-6 text-left transition-colors sm:border-b lg:border-b-0 sm:border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75 ${
                      canAccessAdminFeature(effectiveAccess, 'users') ? 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      <span className="font-medium">Total Users</span>
                      {canAccessAdminFeature(effectiveAccess, 'users') && (
                        <ArrowUpRight size={14} className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                      )}
                    </div>
                    <div ref={kpiUsersRef} className="admin-num text-[30px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none">
                      {users.length.toLocaleString()}
                    </div>
                    <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <span className="admin-num text-zinc-700 dark:text-zinc-300 font-medium">{activeUsersCount.toLocaleString()} active</span>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="admin-num">{newUsers30dCount.toLocaleString()} new (30d)</span>
                    </div>
                  </button>

                  {/* Metric 2: Monthly Revenue */}
                  <button
                    type="button"
                    data-admin-kpi
                    onClick={() => canAccessAdminFeature(effectiveAccess, 'subscriptions') && setActiveTab('subscriptions')}
                    className={`group p-5 sm:p-6 text-left transition-colors sm:border-b lg:border-b-0 border-zinc-200/75 dark:border-zinc-800/75 ${
                      canAccessAdminFeature(effectiveAccess, 'subscriptions') ? 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      <span className="font-medium">Monthly Revenue</span>
                      {canAccessAdminFeature(effectiveAccess, 'subscriptions') && (
                        <ArrowUpRight size={14} className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                      )}
                    </div>
                    <div ref={kpiMrrRef} className="admin-num text-[30px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none truncate">
                      ${subMetrics.mrr.toLocaleString()}
                    </div>
                    <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="admin-num text-zinc-700 dark:text-zinc-300 font-medium">~${subMetrics.arr.toLocaleString()} ARR</span>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="admin-num text-amber-600 dark:text-amber-400 font-medium">{proSubscribersCount} Pro</span>
                    </div>
                  </button>

                  {/* Metric 3: Pending Reports */}
                  <button
                    type="button"
                    data-admin-kpi
                    onClick={() => canAccessAdminFeature(effectiveAccess, 'reports') && setActiveTab('reports')}
                    className={`group p-5 sm:p-6 text-left transition-colors sm:border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75 ${
                      canAccessAdminFeature(effectiveAccess, 'reports') ? 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      <span className="font-medium">Pending Reports</span>
                      {canAccessAdminFeature(effectiveAccess, 'reports') && (
                        <ArrowUpRight size={14} className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                      )}
                    </div>
                    <div className="admin-num text-[30px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none truncate">
                      {reports.filter(r => r.status === 'pending').length === 0
                        ? '0'
                        : reports.filter(r => r.status === 'pending').length.toLocaleString()}
                    </div>
                    <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <span className={reports.filter(r => r.status === 'pending').length === 0 ? 'text-zinc-600 dark:text-zinc-300 font-medium' : 'text-amber-600 dark:text-amber-400 font-medium'}>
                        {reports.filter(r => r.status === 'pending').length === 0 ? 'All clear' : 'Needs review'}
                      </span>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="admin-num truncate">{reports.length} logged</span>
                    </div>
                  </button>

                  {/* Metric 4: Team & Staff */}
                  <button
                    type="button"
                    data-admin-kpi
                    onClick={() => canAccessAdminFeature(effectiveAccess, 'staff') && setActiveTab('staff')}
                    className={`group p-5 sm:p-6 text-left transition-colors ${
                      canAccessAdminFeature(effectiveAccess, 'staff') ? 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-3">
                      <span className="font-medium">Team &amp; Staff</span>
                      {canAccessAdminFeature(effectiveAccess, 'staff') && (
                        <ArrowUpRight size={14} className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                      )}
                    </div>
                    <div className="admin-num text-[30px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none truncate">
                      {(adminsCount + activeStaffCount).toLocaleString()}
                    </div>
                    <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <span className="admin-num text-zinc-700 dark:text-zinc-300 font-medium">{adminsCount} admin</span>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="admin-num text-amber-600 dark:text-amber-400 font-medium">{activeStaffCount} staff</span>
                    </div>
                  </button>

                </div>

                {/* Primary Activity Chart & Audience Distribution */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
                  
                  {/* Chart Card (2 cols) */}
                  <div data-admin-bento className="p-5 sm:p-6 bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl lg:col-span-2 flex flex-col justify-between">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white leading-tight">
                          Platform Activity
                        </h2>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {chartRange === 'months'
                            ? 'Member velocity and actions across 12 months'
                            : 'Member velocity and actions across recent days'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {chartRange === 'months' && availableChartYears.length > 1 && (
                          <select
                            value={selectedChartYear}
                            onChange={(e) => setSelectedChartYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                            className="h-8 px-2.5 text-xs font-medium bg-zinc-100/90 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border border-zinc-200/70 dark:border-zinc-800 rounded-lg focus:outline-none cursor-pointer"
                            aria-label="Filter months by year"
                          >
                            <option value="all">All Years</option>
                            {availableChartYears.map((yr) => (
                              <option key={yr} value={yr}>{yr}</option>
                            ))}
                          </select>
                        )}

                        <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200/60 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => setChartRange('months')}
                            className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                              chartRange === 'months'
                                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs font-medium'
                                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                            }`}
                          >
                            12M
                          </button>
                          <button
                            type="button"
                            onClick={() => setChartRange('days')}
                            className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                              chartRange === 'days'
                                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs font-medium'
                                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                            }`}
                          >
                            Daily
                          </button>
                        </div>

                        <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-900 rounded-lg border border-zinc-200/60 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => setChartType('area')}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                              chartType === 'area'
                                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs font-medium'
                                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                            }`}
                          >
                            <TrendingUp size={13} strokeWidth={1.75} className={chartType === 'area' ? 'text-amber-600 dark:text-[#EAB308]' : 'text-zinc-400'} />
                            <span>Area</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setChartType('bar')}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                              chartType === 'bar'
                                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs font-medium'
                                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                            }`}
                          >
                            <BarChart3 size={13} strokeWidth={1.75} className={chartType === 'bar' ? 'text-[#3B6288] dark:text-[#7FA4C8]' : 'text-zinc-400'} />
                            <span>Bar</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Clean Unboxed Summary Row */}
                    <div className="flex flex-wrap items-center gap-x-8 gap-y-3 py-4 mt-3 mb-2 border-t border-zinc-100 dark:border-zinc-800/70">
                      <div>
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Total Actions</p>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="admin-num text-xl font-semibold text-zinc-950 dark:text-white leading-none">
                            {activitySummary.totalActions.toLocaleString()}
                          </span>
                          <span className="admin-num text-[11px] text-zinc-400">
                            avg {activitySummary.avgActions}
                          </span>
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">New Signups</p>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="admin-num text-xl font-semibold text-zinc-950 dark:text-white leading-none">
                            {activitySummary.totalNewUsers.toLocaleString()}
                          </span>
                          <span className="admin-num text-[11px] text-[#3B6288] dark:text-[#8FB0CF] font-medium">
                            {chartRange === 'months' ? '12 months' : `${activityStats.length} days`}
                          </span>
                        </div>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Peak Period</p>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="admin-num text-xl font-semibold text-zinc-950 dark:text-white leading-none">
                            {activitySummary.peakPoint.activity.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {activitySummary.peakPoint.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="h-60 sm:h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        {chartType === 'area' ? (
                          <AreaChart data={activityStats} margin={{ top: 10, right: 10, left: -18, bottom: 2 }}>
                            <defs>
                              <linearGradient id="cuAreaActionsGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#EAB308" stopOpacity={0.22} />
                                <stop offset="100%" stopColor="#EAB308" stopOpacity={0.0} />
                              </linearGradient>
                              <linearGradient id="cuAreaGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#4A7298" stopOpacity={0.22} />
                                <stop offset="100%" stopColor="#4A7298" stopOpacity={0.0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="currentColor" className="text-zinc-200/75 dark:text-zinc-800/75" />
                            <XAxis
                              dataKey="date"
                              axisLine={false}
                              tickLine={false}
                              interval={chartRange === 'months' ? 0 : 'preserveEnd'}
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'DM Sans, sans-serif' }}
                              dy={8}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              allowDecimals={false}
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                              dx={-4}
                            />
                            <Tooltip
                              cursor={{ stroke: '#a1a1aa', strokeWidth: 1, strokeDasharray: '3 3', strokeOpacity: 0.6 }}
                              content={<ActivityChartTooltip />}
                            />
                            {visibleSeries.activity && activitySummary.avgActions > 0 && (
                              <ReferenceLine
                                y={activitySummary.avgActions}
                                stroke="#a1a1aa"
                                strokeDasharray="3 4"
                                strokeOpacity={0.45}
                              />
                            )}
                            {visibleSeries.activity && (
                              <Area
                                type="monotone"
                                dataKey="activity"
                                name="Actions"
                                stroke="#EAB308"
                                strokeWidth={2}
                                fillOpacity={1}
                                fill="url(#cuAreaActionsGrad)"
                                activeDot={{ r: 4.5, fill: '#EAB308', stroke: isDarkTheme ? '#101013' : '#ffffff', strokeWidth: 2 }}
                              />
                            )}
                            {visibleSeries.growth && (
                              <Area
                                type="monotone"
                                dataKey="growth"
                                name="New Users"
                                stroke="#4A7298"
                                strokeWidth={1.75}
                                fillOpacity={1}
                                fill="url(#cuAreaGrowthGrad)"
                                activeDot={{ r: 4, fill: '#4A7298', stroke: isDarkTheme ? '#101013' : '#ffffff', strokeWidth: 2 }}
                              />
                            )}
                          </AreaChart>
                        ) : (
                          <BarChart
                            data={activityStats}
                            margin={{ top: 10, right: 10, left: -18, bottom: 2 }}
                            barGap={5}
                            barCategoryGap="26%"
                            onMouseLeave={() => setHoveredBarIndex(null)}
                          >
                            <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="currentColor" className="text-zinc-200/75 dark:text-zinc-800/75" />
                            <XAxis
                              dataKey="date"
                              axisLine={false}
                              tickLine={false}
                              interval={chartRange === 'months' ? 0 : 'preserveEnd'}
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'DM Sans, sans-serif' }}
                              dy={8}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              allowDecimals={false}
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                              dx={-4}
                            />
                            <Tooltip
                              cursor={{ fill: isDarkTheme ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.03)', radius: 6 }}
                              content={<ActivityChartTooltip />}
                            />
                            {visibleSeries.activity && (
                              <Bar
                                dataKey="activity"
                                name="Actions"
                                fill="#EAB308"
                                radius={[5, 5, 0, 0]}
                                maxBarSize={24}
                                onMouseEnter={(_, index) => setHoveredBarIndex(index)}
                              >
                                {activityStats.map((_, idx) => (
                                  <Cell
                                    key={`act-cell-${idx}`}
                                    fill="#EAB308"
                                    fillOpacity={hoveredBarIndex === null || hoveredBarIndex === idx ? 0.95 : 0.35}
                                  />
                                ))}
                              </Bar>
                            )}
                            {visibleSeries.growth && (
                              <Bar
                                dataKey="growth"
                                name="New Users"
                                fill="#4A7298"
                                radius={[5, 5, 0, 0]}
                                maxBarSize={24}
                                onMouseEnter={(_, index) => setHoveredBarIndex(index)}
                              >
                                {activityStats.map((_, idx) => (
                                  <Cell
                                    key={`gro-cell-${idx}`}
                                    fill="#4A7298"
                                    fillOpacity={hoveredBarIndex === null || hoveredBarIndex === idx ? 0.9 : 0.35}
                                  />
                                ))}
                              </Bar>
                            )}
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>

                    {/* Interactive Series Legend */}
                    <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/70 text-xs">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() =>
                            setVisibleSeries((prev) =>
                              prev.activity && !prev.growth ? prev : { ...prev, activity: !prev.activity }
                            )
                          }
                          className={`inline-flex items-center gap-2 transition-opacity cursor-pointer ${
                            visibleSeries.activity ? 'opacity-100' : 'opacity-40 hover:opacity-75'
                          }`}
                        >
                          <span className="w-2.5 h-0.5 rounded-full bg-amber-500 shrink-0" />
                          <span className="text-zinc-600 dark:text-zinc-300 font-medium">Actions</span>
                          <span className="admin-num font-semibold text-zinc-950 dark:text-white">
                            {activitySummary.totalActions.toLocaleString()}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVisibleSeries((prev) =>
                              prev.growth && !prev.activity ? prev : { ...prev, growth: !prev.growth }
                            )
                          }
                          className={`inline-flex items-center gap-2 transition-opacity cursor-pointer ${
                            visibleSeries.growth ? 'opacity-100' : 'opacity-40 hover:opacity-75'
                          }`}
                        >
                          <span className="w-2.5 h-0.5 rounded-full bg-[#4A7298] shrink-0" />
                          <span className="text-zinc-600 dark:text-zinc-300 font-medium">New Users</span>
                          <span className="admin-num font-semibold text-zinc-950 dark:text-white">
                            {activitySummary.totalNewUsers.toLocaleString()}
                          </span>
                        </button>
                      </div>
                      <span className="text-[11px] text-zinc-400">
                        Click legend to toggle
                      </span>
                    </div>
                  </div>

                  {/* Audience & Geography Breakdown */}
                  <div data-admin-bento className="p-5 sm:p-6 bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl flex flex-col justify-between gap-6">
                    <div>
                      <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">
                        Audience Breakdown
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 mb-4">
                        Distribution by member role
                      </p>

                      {/* Proportional Segmented Bar */}
                      {(() => {
                        const total = Math.max(users.length, 1);
                        const fPct = Math.round((foundersCount / total) * 100);
                        const iPct = Math.round((investorsCount / total) * 100);
                        const aPct = Math.max(0, 100 - fPct - iPct);
                        return (
                          <div className="space-y-4">
                            <div className="flex h-2 w-full rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 gap-0.5">
                              {foundersCount > 0 && (
                                <div className="bg-amber-400 transition-all" style={{ width: `${(foundersCount / total) * 100}%` }} />
                              )}
                              {investorsCount > 0 && (
                                <div className="bg-[#4A7298] transition-all" style={{ width: `${(investorsCount / total) * 100}%` }} />
                              )}
                              {adminsCount > 0 && (
                                <div className="bg-zinc-900 dark:bg-zinc-300 transition-all" style={{ width: `${(adminsCount / total) * 100}%` }} />
                              )}
                            </div>

                            <div className="space-y-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300 font-medium">
                                  <span className="w-2 h-2 rounded-xs bg-amber-400 shrink-0" />
                                  <span>Founders</span>
                                </span>
                                <span className="admin-num flex items-center gap-2">
                                  <span className="text-zinc-400 text-[11px]">{fPct}%</span>
                                  <span className="font-semibold text-zinc-950 dark:text-white w-8 text-right">{foundersCount.toLocaleString()}</span>
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300 font-medium">
                                  <span className="w-2 h-2 rounded-xs bg-[#4A7298] shrink-0" />
                                  <span>Investors &amp; VCs</span>
                                </span>
                                <span className="admin-num flex items-center gap-2">
                                  <span className="text-zinc-400 text-[11px]">{iPct}%</span>
                                  <span className="font-semibold text-zinc-950 dark:text-white w-8 text-right">{investorsCount.toLocaleString()}</span>
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300 font-medium">
                                  <span className="w-2 h-2 rounded-xs bg-zinc-900 dark:bg-zinc-300 shrink-0" />
                                  <span>Admins</span>
                                </span>
                                <span className="admin-num flex items-center gap-2">
                                  <span className="text-zinc-400 text-[11px]">{aPct}%</span>
                                  <span className="font-semibold text-zinc-950 dark:text-white w-8 text-right">{adminsCount.toLocaleString()}</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/70">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-zinc-950 dark:text-white">Top Locations</span>
                        <span className="text-[11px] text-zinc-400">Members</span>
                      </div>
                      <div className="space-y-2.5">
                        {(() => {
                          const maxLoc = Math.max(...locationStats.map(l => l.count), 1);
                          return locationStats.slice(0, 5).map((loc, idx) => (
                            <div key={idx} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="text-zinc-700 dark:text-zinc-300 truncate">{loc.name}</span>
                                <span className="admin-num text-zinc-950 dark:text-white font-semibold shrink-0">{loc.count.toLocaleString()}</span>
                              </div>
                              <div className="h-1 w-full rounded-full bg-zinc-100 dark:bg-zinc-800/80 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-zinc-400/70 dark:bg-zinc-500/80 transition-all"
                                  style={{ width: `${Math.max(6, (loc.count / maxLoc) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  </div>

                </div>

                {/* DUAL FEEDS: RECENT TRANSACTIONS & RECENT ACTIVITY */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  
                  {/* Recent Transactions */}
                  <div data-admin-bento className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/70 flex items-center justify-between">
                      <div>
                        <h3 className="text-[14px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">
                          Recent Transactions
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 admin-num">
                          {formatCurrency(subMetrics.totalRevenue, subMetrics.primaryCurrency)} total · {formatCurrency(subMetrics.mrr, subMetrics.primaryCurrency)} MRR · {proSubscribersCount} Pro
                        </p>
                      </div>
                      {canAccessAdminFeature(effectiveAccess, 'subscriptions') && (
                        <button
                          onClick={() => setActiveTab('subscriptions')}
                          className="text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white inline-flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                        >
                          <span>View all</span>
                          <ChevronRight size={13} />
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 max-h-[280px] overflow-y-auto custom-scrollbar">
                      {subscriptions.length === 0 ? (
                        <div className="p-8 text-center text-zinc-400 text-xs">
                          No transactions recorded yet
                        </div>
                      ) : (
                        subscriptions.slice(0, 6).map(s => (
                          <div
                            key={s.id}
                            onClick={() => setSelectedTransactionDetail(s)}
                            className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors cursor-pointer text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-semibold text-[11px] uppercase text-zinc-700 dark:text-zinc-300 shrink-0">
                                {s.userName ? s.userName.charAt(0) : 'U'}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-zinc-950 dark:text-white truncate leading-tight">
                                  {s.userName}
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                  <span className="capitalize">{s.plan}</span> · <span className="capitalize">{s.billingCycle}</span> · {s.createdAt}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="admin-num font-semibold text-[13px] text-zinc-950 dark:text-white leading-tight">
                                {formatCurrency(s.amount, s.currency)}
                              </div>
                              <div className="flex items-center justify-end gap-2 mt-0.5">
                                <span className={`text-[11px] capitalize font-medium ${
                                  s.status === 'completed' ? 'text-zinc-700 dark:text-zinc-300' :
                                  s.status === 'refunded' ? 'text-amber-600 dark:text-amber-400' :
                                  'text-zinc-400'
                                }`}>
                                  {s.status || 'completed'}
                                </span>
                                {String(s.status || '').toLowerCase() === 'refunded' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setRestoreError(null);
                                      setRestoreCandidate(s);
                                    }}
                                    className="px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer inline-flex items-center gap-0.5"
                                  >
                                    <RotateCcw size={10} />
                                    <span>Undo</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Recent System Activity */}
                  <div data-admin-bento className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800/70 flex items-center justify-between">
                      <div>
                        <h3 className="text-[14px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">
                          Recent Activity
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 admin-num">
                          {auditLogs.length} logged event{auditLogs.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      {canAccessAdminFeature(effectiveAccess, 'logs') && (
                        <button
                          onClick={() => setActiveTab('logs')}
                          className="text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white inline-flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                        >
                          <span>All logs</span>
                          <ChevronRight size={13} />
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 max-h-[280px] overflow-y-auto custom-scrollbar">
                      {auditLogs.length === 0 ? (
                        <div className="p-8 text-center text-zinc-400 text-xs">
                          No recent activity logged
                        </div>
                      ) : (
                        auditLogs.slice(0, 6).map(log => (
                          <div key={log.id} className="px-5 py-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors text-xs">
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span className={`text-[11px] font-semibold ${
                                log.action.includes('DELETE') || log.action.includes('REMOVE')
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : log.action.includes('SUBSCRIPTION')
                                  ? 'text-[#3B6288] dark:text-[#8FB0CF]'
                                  : log.action.includes('STAFF')
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-zinc-800 dark:text-zinc-200'
                              }`}>
                                {log.action.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase())}
                              </span>
                              <span className="text-[11px] text-zinc-400 admin-num shrink-0">
                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-zinc-500 dark:text-zinc-400 text-xs line-clamp-1 leading-snug">
                              {log.details}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* TAB 2: USER DIRECTORY */}
            {activeTab === 'users' && canAccessAdminFeature(effectiveAccess, 'users') && (
              <div className="space-y-5">
                {/* Unified Directory Metric Strip */}
                <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 dark:divide-zinc-800/75">
                  {[
                    { label: 'Total Accounts', value: users.length, accent: 'text-zinc-950 dark:text-white' },
                    { label: 'Active', value: activeUsersCount, accent: 'text-[#3B6288] dark:text-[#8FB0CF]' },
                    { label: 'Deactivated', value: deactivatedUsersCount, accent: deactivatedUsersCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400' },
                    { label: 'Pro Members', value: proSubscribersCount, accent: 'text-zinc-950 dark:text-white' },
                  ].map((stat, idx) => (
                    <div
                      key={stat.label}
                      className={`px-5 py-4 ${idx % 2 === 0 ? 'border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75' : ''}`}
                    >
                      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{stat.label}</div>
                      <div className={`admin-num text-2xl font-semibold mt-1 leading-none ${stat.accent}`}>
                        {stat.value.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Control bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#111114] p-3 sm:p-4 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl">
                  {/* Mobile Search Input */}
                  <div className="relative sm:hidden">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search name, email, location, ID..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full h-9 pl-9 pr-8 text-xs bg-zinc-100/90 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-amber-400"
                    />
                    {userSearch && (
                      <button
                        onClick={() => setUserSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-1 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
                    {/* Role Filter Tabs */}
                    <div className="flex items-center p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg overflow-x-auto no-scrollbar">
                      {(['all', 'FOUNDER', 'INVESTOR', 'ADMIN'] as const).map(r => (
                        <button
                          key={r}
                          onClick={() => setRoleFilter(r)}
                          className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            roleFilter === r
                              ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs font-semibold'
                              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                          }`}
                        >
                          {r === 'all' ? 'All Roles' : r === 'FOUNDER' ? 'Founders' : r === 'INVESTOR' ? 'Investors' : 'Admins'}
                        </button>
                      ))}
                    </div>

                    {/* Status Filter */}
                    <div className="flex items-center p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg overflow-x-auto no-scrollbar">
                      {(['all', 'active', 'deactivated'] as const).map(st => (
                        <button
                          key={st}
                          onClick={() => setStatusFilter(st)}
                          className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            statusFilter === st
                              ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs font-semibold'
                              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                          }`}
                        >
                          {st === 'all' ? 'All Status' : st === 'active' ? 'Active' : `Deactivated${deactivatedUsersCount > 0 ? ` (${deactivatedUsersCount})` : ''}`}
                        </button>
                      ))}
                    </div>

                    {/* Plan Filter */}
                    <div className="flex items-center p-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-lg overflow-x-auto no-scrollbar">
                      {(['all', 'pro', 'free'] as const).map(p => (
                        <button
                          key={p}
                          onClick={() => setPlanFilter(p)}
                          className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize whitespace-nowrap shrink-0 ${
                            planFilter === p
                              ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-xs font-semibold'
                              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                          }`}
                        >
                          {p === 'all' ? 'All Plans' : p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums whitespace-nowrap">
                      {filteredUsers.length} / {users.length}
                    </span>
                    <button
                      onClick={() => {
                        setAddUserError(null);
                        setIsAddUserModalOpen(true);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#EAB308] hover:bg-amber-400 active:scale-95 text-zinc-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0"
                    >
                      <UserPlus size={13} strokeWidth={2.5} />
                      <span>Add User</span>
                    </button>
                  </div>
                </div>

                {/* Mobile User Cards (md:hidden) */}
                <div className="md:hidden bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl overflow-hidden shadow-xs divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {filteredUsers.map(u => (
                    <div key={u.id} className={`p-3.5 space-y-2.5 ${!u.isActive ? 'bg-amber-500/[0.03]' : ''}`}>
                      <div className="flex items-start justify-between gap-2.5">
                        <div
                          onClick={() => handleViewProfile(u)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                        >
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            className={`w-9 h-9 rounded-full object-cover bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0 ${!u.isActive ? 'opacity-60 grayscale' : ''}`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-zinc-950 dark:text-white flex items-center gap-1.5 leading-tight">
                              <span className="truncate">{u.name}</span>
                              {u.plan === 'pro' && (
                                <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold shrink-0">PRO</span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-zinc-400 truncate mt-0.5">{u.email}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => handleViewProfile(u)}
                            title="Inspect User"
                            className="p-2 rounded-lg bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            onClick={() => openStatusActionModal(u, u.isActive ? 'deactivate' : 'reactivate')}
                            title={u.isActive ? 'Deactivate Account' : 'Reactivate Account'}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${
                              u.isActive
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                : 'bg-zinc-900/8 dark:bg-white/10 text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {u.isActive ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm(`Are you sure you want to delete ${u.name} (${u.email})?`)) return;
                              try {
                                await runAdminRpc('admin_delete_user', { target_user_id: u.id });
                                setUsers(prev => prev.filter(item => item.id !== u.id));
                                await recordLog('USER_DELETION', `Deleted user account ${u.name} (${u.email})`);
                                showToast(`Deleted user ${u.name}`, 'success', 'User Deleted');
                                fetchLogs();
                              } catch (err: any) {
                                showToast(err?.message || `Failed to delete user ${u.name}`, 'error', 'Action Failed');
                              }
                            }}
                            title="Delete User"
                            className="p-2 rounded-lg bg-rose-500/10 text-rose-500 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span className={`font-mono font-semibold ${u.isActive ? 'text-zinc-700 dark:text-zinc-300' : 'text-amber-600 dark:text-amber-400'}`}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-zinc-700 dark:text-zinc-300">{u.role}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{u.plan}{u.billingCycle ? ` (${u.billingCycle})` : ''}</span>
                        <span aria-hidden="true">·</span>
                        <span>{u.location}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Joined {u.joinedDate}</span>
                      </div>
                    </div>
                  ))}

                  {filteredUsers.length === 0 && (
                    <div className="py-10 text-center text-xs text-zinc-400 font-medium">
                      No users match the current filters.
                    </div>
                  )}
                </div>

                {/* Desktop Users Table (hidden md:block) */}
                <div className="hidden md:block bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto max-h-[540px] overflow-y-auto custom-scrollbar scroll-smooth overscroll-contain">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="sticky top-0 z-20 bg-[#FAFAFB] dark:bg-[#0D0D10] border-b border-zinc-200/80 dark:border-zinc-800/80">
                        <tr className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          <th className="py-3 px-4 font-medium">User</th>
                          <th className="py-3 px-3.5 font-medium">Status</th>
                          <th className="py-3 px-3.5 font-medium">Role</th>
                          <th className="py-3 px-3.5 font-medium">Plan</th>
                          <th className="py-3 px-3.5 font-medium">Location / Age</th>
                          <th className="py-3 px-3.5 font-medium">Last Active</th>
                          <th className="py-3 px-3.5 font-medium">Joined</th>
                          <th className="py-3 px-4 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-medium">
                        {filteredUsers.map(u => (
                          <tr
                            key={u.id}
                            className={`hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition-colors ${!u.isActive ? 'bg-amber-500/[0.025]' : ''}`}
                          >
                            <td className="py-2.5 px-4">
                              <button
                                type="button"
                                onClick={() => handleViewProfile(u)}
                                className="flex items-center gap-2.5 text-left cursor-pointer group"
                              >
                                <img
                                  src={u.avatarUrl}
                                  alt={u.name}
                                  className={`w-8 h-8 rounded-lg object-cover bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0 ${!u.isActive ? 'opacity-60 grayscale' : ''}`}
                                />
                                <div>
                                  <div className="font-semibold text-zinc-950 dark:text-white flex items-center gap-1.5 leading-tight group-hover:text-amber-600 dark:group-hover:text-[#EAB308] transition-colors">
                                    <span>{u.name}</span>
                                    {u.plan === 'pro' && (
                                      <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold">PRO</span>
                                    )}
                                  </div>
                                  <div className="font-mono text-[11px] text-zinc-400 leading-tight mt-0.5">
                                    {u.email}
                                    {u.title ? ` · ${u.title}` : ''}
                                  </div>
                                </div>
                              </button>
                            </td>

                            <td className="py-2.5 px-3.5" title={!u.isActive && u.deactivationReason ? `Reason: ${u.deactivationReason}` : undefined}>
                              <span className={`text-[11px] font-medium ${u.isActive ? 'text-zinc-700 dark:text-zinc-300' : 'text-amber-700 dark:text-amber-400'}`}>
                                {u.isActive ? 'Active' : 'Deactivated'}
                              </span>
                            </td>

                            <td className="py-2.5 px-3.5">
                              <span className={`text-[11px] font-mono ${
                                u.role === 'FOUNDER' ? 'text-amber-700 dark:text-amber-400' :
                                u.role === 'INVESTOR' ? 'text-[#3B6288] dark:text-[#8FB0CF]' :
                                'text-zinc-600 dark:text-zinc-400'
                              }`}>
                                {u.role}
                              </span>
                            </td>

                            <td className="py-2.5 px-3.5">
                              <div className="flex items-center gap-1.5">
                                <span className={`w-1.5 h-1.5 rounded-full ${u.plan === 'pro' ? 'bg-amber-400' : 'bg-zinc-400'}`} />
                                <span className="capitalize">{u.plan}</span>
                                {u.billingCycle && (
                                  <span className="text-[10px] font-mono text-zinc-400">({u.billingCycle})</span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3.5 text-zinc-500 dark:text-zinc-400">
                              <span>{u.location}</span>
                              {u.age ? (
                                <>
                                  <span aria-hidden="true" className="mx-1 text-zinc-300 dark:text-zinc-700">·</span>
                                  <span className="admin-num text-xs">{u.age}</span>
                                </>
                              ) : null}
                            </td>

                            <td className="py-2.5 px-3.5 admin-num text-zinc-500 dark:text-zinc-400 text-xs">
                              {u.lastActive}
                            </td>

                            <td className="py-2.5 px-3.5 admin-num text-zinc-500 dark:text-zinc-400 text-xs">
                              {u.joinedDate}
                            </td>

                            <td className="py-2.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleViewProfile(u)}
                                  title="Inspect User Dossier"
                                  className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                  <Eye size={14} />
                                </button>
                                <button
                                  onClick={() => openStatusActionModal(u, u.isActive ? 'deactivate' : 'reactivate')}
                                  title={u.isActive ? 'Deactivate Account' : 'Reactivate Account'}
                                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    u.isActive
                                      ? 'text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/10'
                                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                  }`}
                                >
                                  {u.isActive ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                                </button>
                                <button
                                  onClick={async () => {
                                    if (!confirm(`Are you sure you want to delete ${u.name} (${u.email})?`)) return;
                                    try {
                                      await runAdminRpc('admin_delete_user', { target_user_id: u.id });
                                      setUsers(prev => prev.filter(item => item.id !== u.id));
                                      await recordLog('USER_DELETION', `Deleted user account ${u.name} (${u.email})`);
                                      showToast(`Deleted user ${u.name}`, 'success', 'User Deleted');
                                      fetchLogs();
                                    } catch (err: any) {
                                      showToast(err?.message || `Failed to delete user ${u.name}`, 'error', 'Action Failed');
                                    }
                                  }}
                                  title="Delete User"
                                  className="p-1.5 rounded-lg hover:bg-rose-500/10 text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                        {filteredUsers.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-12 text-center text-zinc-400 font-medium">
                              No users match the current filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: BILLING & SUBSCRIPTIONS */}
            {activeTab === 'subscriptions' && canAccessAdminFeature(effectiveAccess, 'subscriptions') && (
              <div className="space-y-4 sm:space-y-6">
                
                {/* Header with Grant Premium Trigger */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">Transaction History &amp; Subscriptions</h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Complete settlement audit trail, customer payment receipts, and revenue ledger</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => fetchSubscriptions()}
                      disabled={isFetchingSubscriptions}
                      title="Refresh transaction records"
                      className="h-8 w-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={isFetchingSubscriptions ? 'animate-spin text-amber-500' : ''} />
                    </button>
                    <button
                      onClick={() => exportTransactionsCSV(filteredSubscriptions, 'connectup_transaction_history')}
                      title="Export transactions as CSV spreadsheet"
                      className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export CSV</span>
                    </button>
                    <button
                      onClick={() => setIsGrantSubModalOpen(true)}
                      className="h-8 px-3 rounded-lg bg-zinc-950 dark:bg-amber-400 text-white dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-xs w-fit"
                    >
                      <Plus size={14} strokeWidth={2.5} />
                      <span>Grant Pro Access</span>
                    </button>
                  </div>
                </div>

                {/* Unified Revenue Metric Strip */}
                <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/75 dark:divide-zinc-800/75">
                  <div className="px-5 py-4 border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">Total Settled</span>
                    <span className="admin-num text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white truncate block mt-1 leading-none">{formatCurrency(subMetrics.totalRevenue, subMetrics.primaryCurrency)}</span>
                  </div>
                  <div className="px-5 py-4">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">Monthly Recurring</span>
                    <span className="admin-num text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white truncate block mt-1 leading-none">{formatCurrency(subMetrics.mrr, subMetrics.primaryCurrency)}</span>
                  </div>
                  <div className="px-5 py-4 border-r lg:border-r-0 border-zinc-200/75 dark:border-zinc-800/75">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">Transactions</span>
                    <span className="admin-num text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white block mt-1 leading-none">{subscriptions.length.toLocaleString()}</span>
                  </div>
                  <div className="px-5 py-4">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">Active Pro</span>
                    <span className="admin-num text-xl sm:text-2xl font-semibold text-amber-600 dark:text-[#EAB308] block mt-1 leading-none">{proSubscribersCount.toLocaleString()}</span>
                  </div>
                </div>

                {/* Search & Filter Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search size={13} className="absolute left-3 top-2.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Search transactions by user, email, ID, provider..."
                      value={subscriptionSearch}
                      onChange={(e) => setSubscriptionSearch(e.target.value)}
                      className="w-full h-9 sm:h-8 pl-8 pr-3 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
                    {(['all', 'completed', 'refunded', 'trial', 'cancelled'] as const).map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setSubscriptionFilter(filter)}
                        className={`h-8 px-3 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          subscriptionFilter === filter
                            ? 'bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold'
                            : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {filter === 'trial' ? 'Trials' : filter}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile Transaction Cards (md:hidden) */}
                <div className="md:hidden bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl overflow-hidden shadow-xs divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {isFetchingSubscriptions && filteredSubscriptions.length === 0 ? (
                    <div className="py-10 text-center text-zinc-400 text-xs flex items-center justify-center gap-2">
                      <RefreshCw size={15} className="animate-spin text-amber-500" />
                      <span>Loading transaction history...</span>
                    </div>
                  ) : filteredSubscriptions.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-400 font-medium">
                      No subscription records found.
                    </div>
                  ) : (
                    filteredSubscriptions.map(s => (
                      <div key={s.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2.5">
                          <div
                            onClick={() => {
                              const u = users.find(user => user.id === s.userId);
                              if (u) {
                                handleViewProfile(u);
                              } else {
                                handleViewProfile({
                                  id: s.userId,
                                  name: s.userName,
                                  email: s.userEmail,
                                  role: 'FOUNDER',
                                  plan: s.plan,
                                  billingCycle: s.billingCycle,
                                  status: 'active',
                                  isActive: true,
                                  avatarUrl: s.userAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(s.userName)}`,
                                  location: 'Remote',
                                  joinedDate: s.createdAt,
                                  lastActive: 'Recently'
                                });
                              }
                            }}
                            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-bold text-xs uppercase text-zinc-700 dark:text-zinc-300 shrink-0 border border-zinc-200/60 dark:border-zinc-700/60">
                              {s.userName ? s.userName.charAt(0) : 'U'}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-zinc-950 dark:text-white truncate leading-tight">{s.userName}</div>
                              <div className="font-mono text-[10px] text-zinc-400 truncate mt-0.5">{s.userEmail}</div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono tabular-nums font-bold text-sm text-zinc-950 dark:text-white">
                              {formatCurrency(s.amount, s.currency)} <span className="text-[10px] font-normal text-zinc-400 font-sans">{s.currency || 'USD'}</span>
                            </div>
                            <span className={`text-[10px] font-semibold capitalize ${
                              s.status === 'completed' ? 'text-zinc-700 dark:text-zinc-300' :
                              s.status === 'refunded' ? 'text-amber-600 dark:text-amber-400' :
                              'text-zinc-500'
                            }`}>
                              {s.status || 'completed'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-amber-500 uppercase text-[10px] font-mono">{s.plan}</span>
                            <span>·</span>
                            <span className="capitalize">{s.billingCycle}</span>
                            <span>·</span>
                            <span className="font-mono">{s.provider || 'Paystack'}</span>
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400">{s.createdAt}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
                          <button
                            onClick={() => handleCopyText(s.id, 'Transaction ID')}
                            className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                          >
                            <span>ID: {s.id.length > 14 ? `${s.id.substring(0, 12)}...` : s.id}</span>
                            {copiedTxId === s.id ? <Check size={11} className="text-[#3B6288] dark:text-[#8FB0CF]" /> : <Copy size={11} />}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setSelectedTransactionDetail(s)}
                              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Receipt size={12} />
                              <span>Receipt</span>
                            </button>
                            {String(s.status || '').toLowerCase() === 'completed' && (
                              <button
                                onClick={() => {
                                  setRefundError(null);
                                  setRefundCandidate(s);
                                }}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg border border-amber-500/30 transition-colors cursor-pointer"
                              >
                                Refund
                              </button>
                            )}
                            {String(s.status || '').toLowerCase() === 'refunded' && (
                              <button
                                onClick={() => {
                                  setRestoreError(null);
                                  setRestoreCandidate(s);
                                }}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <RotateCcw size={11} />
                                <span>Undo Refund</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Subscriptions Table (hidden md:block) */}
                <div className="hidden md:block bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto max-h-[500px] overflow-y-auto custom-scrollbar scroll-smooth overscroll-contain">
                    <table className="w-full text-left text-xs whitespace-nowrap">
                      <thead className="sticky top-0 z-20 bg-[#FAFAFB] dark:bg-[#0D0D10] border-b border-zinc-200/80 dark:border-zinc-800/80">
                        <tr className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          <th className="py-3 px-4 font-medium">Transaction ID</th>
                          <th className="py-3 px-4 font-medium">Customer</th>
                          <th className="py-3 px-4 font-medium">Plan & Interval</th>
                          <th className="py-3 px-4 font-medium">Amount</th>
                          <th className="py-3 px-4 font-medium">Gateway</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium">Settled At</th>
                          <th className="py-3 px-4 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-medium">
                        {isFetchingSubscriptions && filteredSubscriptions.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-12 text-center text-zinc-400 font-medium">
                              <div className="flex items-center justify-center gap-2">
                                <RefreshCw size={15} className="animate-spin text-amber-500" />
                                <span>Loading transaction history...</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredSubscriptions.map(s => (
                            <tr key={s.id} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                              <td className="py-2 px-3.5 font-mono text-[11px] text-zinc-400">
                                <div className="flex items-center gap-1.5">
                                  <span>{s.id.length > 14 ? `${s.id.substring(0, 12)}...` : s.id}</span>
                                  <button
                                    onClick={() => handleCopyText(s.id, 'Transaction ID')}
                                    title="Copy Transaction ID"
                                    className="p-1 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    {copiedTxId === s.id ? <Check size={11} className="text-[#3B6288] dark:text-[#8FB0CF]" /> : <Copy size={11} />}
                                  </button>
                                </div>
                              </td>
                              <td className="py-2 px-3.5">
                                <div 
                                  onClick={() => {
                                    const u = users.find(user => user.id === s.userId);
                                    if (u) {
                                      handleViewProfile(u);
                                    } else {
                                      handleViewProfile({
                                        id: s.userId,
                                        name: s.userName,
                                        email: s.userEmail,
                                        role: 'FOUNDER',
                                        plan: s.plan,
                                        billingCycle: s.billingCycle,
                                        status: 'active',
                                        isActive: true,
                                        avatarUrl: s.userAvatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(s.userName)}`,
                                        location: 'Remote',
                                        joinedDate: s.createdAt,
                                        lastActive: 'Recently'
                                      });
                                    }
                                  }}
                                  className="flex items-center gap-2 cursor-pointer group"
                                  title="View Customer Dossier"
                                >
                                  <div className="w-6 h-6 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-bold text-[11px] uppercase text-zinc-700 dark:text-zinc-300 overflow-hidden shrink-0 border border-zinc-200/60 dark:border-zinc-700/60">
                                    {s.userName ? s.userName.charAt(0) : 'U'}
                                  </div>
                                  <div>
                                    <div className="font-semibold text-zinc-950 dark:text-white group-hover:text-amber-500 transition-colors leading-tight">{s.userName}</div>
                                    <div className="font-mono text-[10px] text-zinc-400 leading-tight">{s.userEmail}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3.5">
                                <div className="text-xs text-zinc-800 dark:text-zinc-200">
                                  <span className="font-bold text-amber-500 uppercase text-[10px] tracking-wide mr-1.5 font-mono">{s.plan}</span>
                                  <span className="capitalize text-zinc-500 dark:text-zinc-400 text-[11px]">{s.billingCycle}</span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3.5 admin-num font-semibold text-zinc-950 dark:text-white text-[13px]">
                                {formatCurrency(s.amount, s.currency)} <span className="text-[11px] font-normal text-zinc-400">{s.currency || 'USD'}</span>
                              </td>
                              <td className="py-2.5 px-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                {s.provider || 'Paystack'}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <span className={`capitalize font-medium text-xs ${
                                  s.status === 'completed' ? 'text-zinc-700 dark:text-zinc-300' :
                                  s.status === 'refunded' ? 'text-amber-600 dark:text-amber-400' :
                                  'text-zinc-500'
                                }`}>
                                  {s.status || 'completed'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3.5 admin-num text-zinc-500 dark:text-zinc-400 text-xs">
                                {s.createdAt}
                              </td>
                              <td className="py-2 px-3.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => setSelectedTransactionDetail(s)}
                                    title="View Full Transaction Receipt & Dossier"
                                    className="p-1 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Receipt size={14} />
                                  </button>
                                  {String(s.status || '').toLowerCase() === 'completed' && (
                                    <button
                                      onClick={() => {
                                        setRefundError(null);
                                        setRefundCandidate(s);
                                      }}
                                      className="px-2 py-1 text-[11px] font-medium text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded border border-amber-500/30 transition-colors cursor-pointer"
                                    >
                                      Refund
                                    </button>
                                  )}
                                  {String(s.status || '').toLowerCase() === 'refunded' && (
                                    <button
                                      onClick={() => {
                                        setRestoreError(null);
                                        setRestoreCandidate(s);
                                      }}
                                      className="px-2 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded border border-zinc-300 dark:border-zinc-700 transition-colors cursor-pointer flex items-center gap-1"
                                    >
                                      <RotateCcw size={11} />
                                      <span>Undo Refund</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}

                        {!isFetchingSubscriptions && filteredSubscriptions.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-12 text-center text-zinc-400 font-medium">
                              No subscription records found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 4: TRUST & SAFETY REPORTS */}
            {activeTab === 'reports' && canAccessAdminFeature(effectiveAccess, 'reports') && (
              <div className="space-y-4 sm:space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">User Reports</h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Review reported users, pitches, and content</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-400 tabular-nums">
                      {reports.filter(r => r.status === 'pending').length} pending
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredReports.map(r => (
                    <div 
                      key={r.id}
                      className="p-4 bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                    >
                      <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                        {r.videoUrl ? (
                          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-zinc-900 shrink-0 relative overflow-hidden flex items-center justify-center border border-zinc-800">
                            <Play size={16} className="text-white" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800/60 shrink-0 flex items-center justify-center text-zinc-500">
                            <ShieldAlert size={18} />
                          </div>
                        )}

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className={`font-semibold capitalize ${
                              r.severity === 'high' ? 'text-rose-600 dark:text-rose-400' :
                              r.severity === 'medium' ? 'text-amber-600 dark:text-amber-400' :
                              'text-zinc-600 dark:text-zinc-400'
                            }`}>
                              {r.severity} priority
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="text-zinc-500 dark:text-zinc-400 capitalize">
                              {String(r.reason || 'other').replace(/^scam:/, 'Scam · ').replace(/_/g, ' ')}
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="text-zinc-500 dark:text-zinc-400">Reported by {r.reporterName}</span>
                          </div>

                          <p className="text-[13px] font-medium text-zinc-950 dark:text-zinc-100 line-clamp-2 sm:truncate max-w-xl break-words">
                            {r.targetContent}
                          </p>

                          <div className="admin-num text-[11px] text-zinc-400">
                            {new Date(r.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 shrink-0 w-full md:w-auto pt-2.5 md:pt-0 border-t md:border-t-0 border-zinc-100 dark:border-zinc-800/60">
                        <button
                          onClick={() => setSelectedReport(r)}
                          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        >
                          View Report
                        </button>
                        
                        {r.status !== 'resolved' && (
                          <button
                            onClick={async () => {
                              try {
                                await runAdminRpc('admin_resolve_report', { target_report_id: r.id });
                                setReports(prev => prev.filter(item => item.id !== r.id));
                                showToast("Report resolved", "success", "Case Resolved");
                              } catch (e: any) {
                                showToast(e?.message || "Failed to resolve report", "error", "Action Failed");
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {filteredReports.length === 0 && (
                    <div className="p-12 text-center text-xs text-zinc-400 bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl">
                      No pending reports.
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* TAB: TOWN HALL BOARDS MANAGEMENT (ADMIN EXCLUSIVE) */}
            {activeTab === 'townhall' && canAccessAdminFeature(effectiveAccess, 'townhall') && (
              <div className="space-y-4 sm:space-y-6">
                
                {/* Header & Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div>
                    <h2 className="text-lg font-semibold tracking-[-0.02em] text-zinc-950 dark:text-white">Town Hall Stage &amp; Session Boards</h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Schedule live sessions, activate community stage broadcasts, and moderate Town Hall question queues.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openCreateBoardModal()}
                      className="h-8 px-3.5 rounded-lg bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                    >
                      <Plus size={14} strokeWidth={2.5} />
                      <span>Schedule New Board</span>
                    </button>
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Search boards by title, episode, or speaker..."
                      value={boardSearch}
                      onChange={(e) => setBoardSearch(e.target.value)}
                      className="w-full h-9 sm:h-8 pl-8 pr-3 text-xs bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none transition-all"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(['all', 'upcoming', 'live', 'completed'] as const).map(status => (
                      <button
                        key={status}
                        onClick={() => setBoardStatusFilter(status)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                          boardStatusFilter === status
                            ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 font-bold'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {status === 'all' ? `All Boards (${townhallBoards.length})` : status}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grid of Town Hall Boards */}
                <div className="space-y-3.5 sm:space-y-4">
                  {townhallBoards
                    .filter(b => {
                      if (boardStatusFilter !== 'all' && b.status !== boardStatusFilter) return false;
                      if (boardSearch.trim()) {
                        const q = boardSearch.toLowerCase();
                        return (
                          b.title.toLowerCase().includes(q) ||
                          b.episodeTag.toLowerCase().includes(q) ||
                          (b.speakers && b.speakers.toLowerCase().includes(q)) ||
                          b.description.toLowerCase().includes(q)
                        );
                      }
                      return true;
                    })
                    .map(board => (
                      <div
                        key={board.id}
                        className={`p-3.5 sm:p-5 rounded-2xl bg-white dark:bg-[#111114] border transition-all shadow-xs ${
                          board.isActiveStage
                            ? 'border-amber-400/80 ring-2 ring-amber-400/20'
                            : 'border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
                          <div className="space-y-2 max-w-2xl min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              {board.isActiveStage && (
                                <>
                                  <span className="font-semibold text-amber-600 dark:text-[#EAB308]">
                                    Active stage
                                  </span>
                                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                                </>
                              )}
                              <span className={`font-medium capitalize ${
                                board.status === 'live'
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : board.status === 'completed'
                                    ? 'text-zinc-400'
                                    : 'text-[#3B6288] dark:text-[#8FB0CF]'
                              }`}>
                                {board.status === 'live' ? 'Broadcasting live' : board.status}
                              </span>
                              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                              <span className="text-zinc-500 dark:text-zinc-400">
                                {board.episodeTag}
                              </span>
                            </div>

                            <h3 className="text-base font-bold text-zinc-950 dark:text-white leading-snug">
                              {board.title}
                            </h3>

                            <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2 leading-relaxed font-sans">
                              {board.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 font-mono pt-1">
                              <span className="flex items-center gap-1.5">
                                <Clock size={12} className="text-amber-500" />
                                {board.date} · {board.time}
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Users size={12} className="text-zinc-400" />
                                {board.rsvpCount || 0} RSVPs
                              </span>
                              {board.speakers && (
                                <span>
                                  <strong className="text-zinc-700 dark:text-zinc-300">Guests:</strong> {board.speakers}
                                </span>
                              )}
                              {safeHttpUrl(board.meetingLink) && (
                                <a
                                  href={safeHttpUrl(board.meetingLink) || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                                >
                                  <ExternalLink size={11} />
                                  <span>Meeting URL</span>
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Board Actions */}
                          <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-zinc-100 dark:border-zinc-800 w-full lg:w-auto">
                            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto justify-end">
                              {!board.isActiveStage && (
                                <button
                                  onClick={() => handleToggleBoardActiveStage(board.id)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-zinc-950 transition-colors cursor-pointer shadow-xs"
                                >
                                  Set as Active Stage
                                </button>
                              )}

                              <select
                                value={board.status}
                                onChange={(e) => handleToggleBoardStatus(board.id, e.target.value as any)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 cursor-pointer"
                              >
                                <option value="upcoming">Upcoming</option>
                                <option value="live">Live</option>
                                <option value="completed">Completed</option>
                              </select>

                              <button
                                onClick={() => openCreateBoardModal(board)}
                                title="Edit Board"
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              >
                                <Edit3 size={15} />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteBoardError(null);
                                  setDeleteBoardCandidate(board);
                                }}
                                title="Delete Session"
                                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                  {townhallBoards.length === 0 && (
                    <div className="py-16 text-center space-y-3 bg-white dark:bg-[#111114] border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
                      <Radio className="w-10 h-10 text-zinc-400 mx-auto" />
                      <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">No Town Hall Boards Configured</h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                        Schedule your first session or keynote breakdown. As administrator, only you can add sessions that display on the community Town Hall stage.
                      </p>
                      <button
                        onClick={() => openCreateBoardModal()}
                        className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs rounded-xl shadow-xs cursor-pointer transition-all active:scale-95"
                      >
                        Schedule First Board
                      </button>
                    </div>
                  )}
                </div>

                {/* Town Hall Question Queue Moderation */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#111114] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                        <MessageSquare size={16} className="text-amber-500" />
                        <span>Submitted Questions Moderation Queue</span>
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Review questions submitted by founders &amp; investors. Delete spam or irrelevant queries.
                      </p>
                    </div>
                    <span className="text-xs font-mono text-zinc-400">
                      {townhallQuestions.length} Questions
                    </span>
                  </div>

                  {townhallQuestions.length > 0 ? (
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {townhallQuestions.map((q) => (
                        <div key={q.id} className="py-3 flex items-start justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs text-zinc-900 dark:text-zinc-100 font-medium">
                              {q.question}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 font-mono">
                              <span className="font-bold text-zinc-600 dark:text-zinc-300">{q.author}</span>
                              {q.topic && (
                                <>
                                  <span>·</span>
                                  <span>{q.topic}</span>
                                </>
                              )}
                              <span>·</span>
                              <span>{q.votes || 0} Votes</span>
                            </div>
                          </div>
                          <button
                            onClick={() => void handleDeleteTownHallQuestion(q.id)}
                            title="Remove Question"
                            className="p-1.5 text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-xs text-zinc-400 font-mono">
                      No user questions currently in the moderation queue.
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* TAB: BLOG MANAGEMENT (ADMIN EXCLUSIVE) */}
            {activeTab === 'blogs' && canAccessAdminFeature(effectiveAccess, 'blogs') && (
              <AdminBlogManager 
                onNavigateToPublicBlog={() => {
                  try {
                    window.history.pushState({}, '', '/blog');
                  } catch {
                    window.location.hash = '#blog';
                  }
                  window.location.reload();
                }}
                showToast={(title, message, type) => {
                  showToast(message || title, type || 'info', title);
                }}
              />
            )}

            {/* TAB: STAFF & DELEGATED FEATURE ACCESS (FULL ADMIN ONLY) */}
            {activeTab === 'staff' && isFullAdmin && (
              <AdminStaffManager
                staffRecords={staffRecords}
                users={users}
                isLoading={isFetchingStaff}
                schemaMissing={staffSchemaMissing}
                isFullAdmin={isFullAdmin}
                onRefresh={() => {
                  fetchStaff();
                }}
                onSaveStaff={handleSaveStaff}
                onToggleStaffActive={handleToggleStaffActive}
                onRemoveStaff={handleRemoveStaff}
                onOpenCreateUser={() => {
                  setAddUserError(null);
                  setIsAddUserModalOpen(true);
                }}
              />
            )}

            {/* TAB 5: AUDIT LOGS */}
            {activeTab === 'logs' && canAccessAdminFeature(effectiveAccess, 'logs') && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">Audit Logs</h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Recent admin actions and security events</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => fetchLogs()}
                      disabled={isFetchingLogs}
                      title="Fetch latest audit logs"
                      className="h-8 w-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={isFetchingLogs ? 'animate-spin text-amber-500' : ''} />
                    </button>
                    <button
                      onClick={() => {
                        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(auditLogs, null, 2));
                        const a = document.createElement('a');
                        a.href = dataStr;
                        a.download = `connectup_audit_${Date.now()}.json`;
                        a.click();
                        showToast("Audit logs exported");
                      }}
                      className="px-3 h-8 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export JSON</span>
                    </button>
                    {auditLogs.length > 0 && (
                      <button
                        onClick={handleClearAllLogs}
                        title="Clear all audit logs"
                        className="px-3 h-8 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Clear All</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="relative flex-1 sm:max-w-sm">
                    <Search size={13} className="absolute left-3 top-2.5 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Search logs by action, admin, or detail..."
                      value={auditLogSearch}
                      onChange={(e) => setAuditLogSearch(e.target.value)}
                      className="w-full h-9 sm:h-8 pl-8 pr-3 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={auditLogTypeFilter}
                      onChange={(e) => setAuditLogTypeFilter(e.target.value)}
                      className="w-full sm:w-auto h-9 sm:h-8 px-2.5 text-xs bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-amber-400 font-mono"
                    >
                      <option value="all">All Actions ({auditLogs.length})</option>
                      <option value="SYSTEM_BOOT">SYSTEM_BOOT</option>
                      <option value="USER_CREATE">USER_CREATE</option>
                      <option value="USER_UPDATE">USER_UPDATE</option>
                      <option value="USER_DELETION">USER_DELETION</option>
                      <option value="SUBSCRIPTION_GRANT">SUBSCRIPTION_GRANT</option>
                      <option value="SUBSCRIPTION_REFUND">SUBSCRIPTION_REFUND</option>
                      <option value="SUBSCRIPTION_RESTORED">SUBSCRIPTION_RESTORED</option>
                      <option value="POLICY_ENFORCE">POLICY_ENFORCE</option>
                      <option value="AUTH_VERIFY">AUTH_VERIFY</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800/60 text-xs max-h-[520px] overflow-y-auto custom-scrollbar scroll-smooth overscroll-contain">
                  {isFetchingLogs && filteredAuditLogs.length === 0 ? (
                    <div className="p-8 text-center text-zinc-400 flex items-center justify-center gap-2">
                      <RefreshCw size={15} className="animate-spin text-amber-500" />
                      <span>Fetching audit logs...</span>
                    </div>
                  ) : (
                    filteredAuditLogs.map(log => (
                      <div key={log.id} className="py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 transition-colors">
                        <div className="flex flex-wrap sm:flex-nowrap items-start sm:items-center gap-2 min-w-0">
                          <span className={`text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                            log.action.includes('DELETE') || log.action.includes('REMOVE') ? 'text-rose-600 dark:text-rose-400' :
                            log.action.includes('STAFF') ? 'text-amber-600 dark:text-amber-400' :
                            log.action.includes('SUBSCRIPTION') ? 'text-[#3B6288] dark:text-[#8FB0CF]' :
                            log.action.includes('POLICY') ? 'text-amber-600 dark:text-amber-400' :
                            'text-zinc-700 dark:text-zinc-300'
                          }`}>
                            {log.action.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase())}
                          </span>
                          <span aria-hidden="true" className="hidden sm:inline text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="text-xs text-zinc-600 dark:text-zinc-400 break-words">{log.details}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 text-[11px] text-zinc-400 w-full sm:w-auto shrink-0">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-zinc-500 dark:text-zinc-400 truncate max-w-[150px]">{log.adminEmail}</span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="admin-num whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</span>
                          </div>
                          <button
                            onClick={() => handleDeleteLog(log.id)}
                            title="Remove log entry"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}

                  {!isFetchingLogs && filteredAuditLogs.length === 0 && (
                    <div className="p-8 text-center text-zinc-400 font-sans">
                      No audit logs found.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: SETTINGS */}
            {activeTab === 'settings' && canAccessAdminFeature(effectiveAccess, 'settings') && (
              <div className="space-y-4 sm:space-y-6 max-w-5xl">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white">Settings</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Manage authentication and system preferences</p>
                </div>

                <div className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-5 sm:p-6 space-y-6">
                  
                  {/* General Configuration */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">Authentication</h3>
                    
                    <div className="flex items-center justify-between gap-4 py-2 border-b border-zinc-150 dark:border-zinc-800/60">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-950 dark:text-white">Require Email Verification</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">Require users to verify their email address before accessing the platform</div>
                      </div>
                      <button
                        onClick={() => {
                          setRequireEmailVerification(prev => !prev);
                          showToast("Email verification setting updated");
                        }}
                        className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                          requireEmailVerification ? 'bg-amber-400' : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white dark:bg-zinc-950 absolute top-1 transition-transform ${
                          requireEmailVerification ? 'right-1' : 'left-1'
                        }`} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-4 py-2 border-b border-zinc-150 dark:border-zinc-800/60">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-950 dark:text-white">Clear Cache</div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">Clear stored local data to refresh latest content</div>
                      </div>
                      <button
                        onClick={() => {
                          localStorage.removeItem('connectup_startups_cache');
                          showToast("Cache cleared");
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Clear Cache
                      </button>
                    </div>
                  </div>

                  {/* Admin Profile */}
                  <div className="space-y-4 pt-2">
                    <h3 className="text-xs font-semibold text-zinc-950 dark:text-white">Admin Profile</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">Display Name</label>
                        <input
                          type="text"
                          value={adminProfileState.fullName}
                          onChange={(e) => setAdminProfileState(prev => ({ ...prev, fullName: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">Executive Title</label>
                        <input
                          type="text"
                          value={adminProfileState.title}
                          onChange={(e) => setAdminProfileState(prev => ({ ...prev, title: e.target.value }))}
                          className="w-full h-9 px-3 text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          const targetProfileId = userProfile?.id || (await supabase.auth.getUser()).data?.user?.id;
                          if (isSupabaseConfigured && !StorageService.isMockMode() && targetProfileId) {
                            const { error: profileErr } = await supabase
                              .from('profiles')
                              .update({
                                full_name: adminProfileState.fullName,
                                title: adminProfileState.title,
                                updated_at: new Date().toISOString()
                              })
                              .eq('id', targetProfileId);
                            if (profileErr) throw profileErr;
                          }
                          await recordLog('ADMIN_PROFILE_UPDATE', `Updated admin profile: ${adminProfileState.fullName} (${adminProfileState.title})`);
                          showToast("Admin profile saved successfully");
                        } catch (e: any) {
                          showToast(`Could not save profile: ${e.message || 'Server error'}`);
                        }
                      }}
                      className="px-4 py-2 bg-zinc-950 dark:bg-amber-400 text-white dark:text-zinc-950 font-semibold text-xs rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Save Profile
                    </button>
                  </div>

                </div>
              </div>
            )}

          </main>
        </div>

      </div>

      {/* MODAL 1: ADD USER */}
      <AnimatePresence>
        {isAddUserModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => {
                if (!isAddingUser) {
                  setAddUserError(null);
                  setIsAddUserModalOpen(false);
                }
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-150 dark:border-zinc-800">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">Add New User</h3>
                <button
                  type="button"
                  disabled={isAddingUser}
                  onClick={() => {
                    setAddUserError(null);
                    setIsAddUserModalOpen(false);
                  }}
                  className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                if (isAddingUser) return;

                const form = e.currentTarget;
                const name = (form.elements.namedItem('name') as HTMLInputElement).value.trim();
                const email = (form.elements.namedItem('email') as HTMLInputElement).value.trim().toLowerCase();
                const role = ((form.elements.namedItem('role') as HTMLSelectElement).value || 'FOUNDER').toUpperCase() as AdminUser['role'];
                const plan = ((form.elements.namedItem('plan') as HTMLSelectElement).value || 'free') as AdminUser['plan'];
                const password = (form.elements.namedItem('password') as HTMLInputElement).value;

                if (!name) {
                  setAddUserError('Full name is required.');
                  return;
                }
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                  setAddUserError('Please enter a valid email address.');
                  return;
                }
                if (!password || password.length < 6) {
                  setAddUserError('Password must be at least 6 characters.');
                  return;
                }

                setAddUserError(null);
                setIsAddingUser(true);

                try {
                  if (!isSupabaseConfigured || StorageService.isMockMode()) {
                    const mockId = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
                      ? crypto.randomUUID()
                      : `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

                    const newMockUser: AdminUser = {
                      id: mockId,
                      name,
                      email,
                      role,
                      plan,
                      billingCycle: plan === 'pro' ? 'yearly' : null,
                      status: 'active',
                      isActive: true,
                      avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || email)}&backgroundColor=18181b,27272a&textColor=f4f4f5`,
                      location: 'Remote',
                      joinedDate: new Date().toLocaleDateString(),
                      joinedAt: new Date().toISOString(),
                      lastActive: 'Just now'
                    };

                    setUsers(prev => [newMockUser, ...prev]);
                    form.reset();
                    setIsAddUserModalOpen(false);
                    showToast(`User ${name} created`, 'success', 'User Created');
                    await recordLog('USER_CREATE', `Created user account: ${name} (${email}) with role ${role}`);
                    return;
                  }

                  const ephemeralClient = createEphemeralSupabaseClient();
                  const { data: signUpData, error: signUpErr } = await ephemeralClient.auth.signUp({
                    email,
                    password,
                    options: {
                      data: {
                        full_name: name,
                        role: role === 'INVESTOR' ? 'INVESTOR' : 'FOUNDER'
                      }
                    }
                  });

                  if (signUpErr) {
                    throw new Error(signUpErr.message || 'Could not create user account.');
                  }

                  const createdId = signUpData?.user?.id;
                  if (createdId) {
                    const profilePayload = {
                      id: createdId,
                      full_name: name,
                      email,
                      role: role === 'INVESTOR' ? 'INVESTOR' : 'FOUNDER',
                      updated_at: new Date().toISOString()
                    };
                    await supabase.from('profiles').upsert(profilePayload, { onConflict: 'id' });

                    if (role === 'ADMIN') {
                      await runAdminRpc('admin_set_user_role', {
                        target_user_id: createdId,
                        target_role: 'ADMIN'
                      }).catch(() => {});
                    }
                    if (plan === 'pro') {
                      await runAdminRpc('admin_set_user_plan', {
                        target_user_id: createdId,
                        target_plan: 'pro',
                        target_billing_cycle: 'yearly',
                        record_transaction: true
                      }).catch(() => {});
                    }
                  }

                  const res = { requiresConfirmation: !signUpData?.session };
                  const createdAdminUser: AdminUser | null = createdId ? {
                    id: createdId,
                    name,
                    email,
                    role,
                    plan,
                    billingCycle: plan === 'pro' ? 'yearly' : null,
                    status: 'active',
                    isActive: true,
                    avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || email)}&backgroundColor=18181b,27272a&textColor=f4f4f5`,
                    location: 'Remote',
                    joinedDate: new Date().toLocaleDateString(),
                    joinedAt: new Date().toISOString(),
                    lastActive: 'Just now'
                  } : null;

                  if (createdAdminUser) {
                    setUsers(prev => [createdAdminUser, ...prev.filter(u => u.id !== createdAdminUser.id)]);
                  }

                  form.reset();
                  setIsAddUserModalOpen(false);
                  showToast(
                    res?.requiresConfirmation
                      ? `User ${name} created. A confirmation email was sent to ${email}.`
                      : `User ${name} created`,
                    'success',
                    'User Created'
                  );

                  await recordLog('USER_CREATE', `Created user account: ${name} (${email}) with role ${role}`);
                  const latestUsers = await fetchUsers();
                  if (createdAdminUser && !latestUsers.some(u => u.id === createdAdminUser.id)) {
                    setUsers(prev => [createdAdminUser, ...prev.filter(u => u.id !== createdAdminUser.id)]);
                  }
                  fetchLogs();
                } catch (err: any) {
                  const message = err?.message || 'Operation failed';
                  setAddUserError(message);
                  showToast(`Could not create user: ${message}`, 'error', 'User Creation Failed');
                } finally {
                  setIsAddingUser(false);
                }
              }} className="space-y-3 text-xs">
                {addUserError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{addUserError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Full Name</label>
                  <input
                    name="name"
                    required
                    disabled={isAddingUser}
                    onChange={() => addUserError && setAddUserError(null)}
                    placeholder="Jane Doe"
                    className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Email</label>
                  <input
                    name="email"
                    type="email"
                    required
                    disabled={isAddingUser}
                    onChange={() => addUserError && setAddUserError(null)}
                    placeholder="jane@example.com"
                    className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Role</label>
                    <select
                      name="role"
                      disabled={isAddingUser}
                      defaultValue="FOUNDER"
                      className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                    >
                      <option value="FOUNDER">Founder</option>
                      <option value="INVESTOR">Investor</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Plan</label>
                    <select
                      name="plan"
                      disabled={isAddingUser}
                      defaultValue="free"
                      className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Password</label>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    disabled={isAddingUser}
                    onChange={() => addUserError && setAddUserError(null)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">Minimum 6 characters required.</p>
                </div>

                <div className="pt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={isAddingUser}
                    onClick={() => {
                      setAddUserError(null);
                      setIsAddUserModalOpen(false);
                    }}
                    className="flex-1 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingUser}
                    className="flex-1 h-9 rounded-lg bg-zinc-950 dark:bg-amber-400 text-white dark:text-zinc-950 font-semibold cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    {isAddingUser ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Creating...</span>
                      </>
                    ) : (
                      <span>Add User</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: GRANT PRO SUBSCRIPTION */}
      <AnimatePresence>
        {isGrantSubModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setIsGrantSubModalOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-150 dark:border-zinc-800">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">Grant Pro Access</h3>
                <button onClick={() => setIsGrantSubModalOpen(false)} className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const email = (form.elements.namedItem('email') as HTMLInputElement).value;
                const userObj = users.find(u => u.email === email);
                if (!userObj) {
                  showToast("User not found");
                  return;
                }
                
                try {
                  const { data: rpcData, error: rpcError } = await supabase.rpc('admin_set_user_plan', {
                    target_user_id: userObj.id,
                    target_plan: 'pro',
                    target_billing_cycle: 'yearly',
                    record_transaction: true
                  });

                  if (rpcError) {
                    const msg = String(rpcError.message || '');
                    const code = String((rpcError as any).code || '');
                    if (
                      code === '42883' ||
                      code === 'PGRST202' ||
                      msg.toLowerCase().includes('could not find the function') ||
                      msg.toLowerCase().includes('does not exist')
                    ) {
                      throw new Error('Database function admin_set_user_plan is missing. Please run admin_user_lifecycle.sql in the Supabase SQL Editor.');
                    }
                    throw rpcError;
                  }

                  const result = rpcData as {
                    billing_cycle?: string | null;
                    subscription_status?: string | null;
                    subscription_end_date?: string | null;
                  } | null;

                  setUsers(prev => prev.map(u => u.id === userObj.id ? {
                    ...u,
                    plan: 'pro',
                    subscriptionTier: 'pro',
                    subscriptionStatus: result?.subscription_status || 'active',
                    billingCycle: (result?.billing_cycle as AdminUser['billingCycle']) ?? 'yearly',
                    subscriptionEndDate: result?.subscription_end_date ?? u.subscriptionEndDate
                  } : u));
                  await recordLog('SUBSCRIPTION_GRANT', `Granted Pro tier access (yearly) to ${userObj.name} (${email})`);

                  setIsGrantSubModalOpen(false);
                  showToast(`Pro access granted to ${email}`, 'success', 'Subscription Granted');
                  fetchUsers();
                  fetchSubscriptions();
                  fetchLogs();
                } catch (err: any) {
                  showToast(err?.message || `Failed to grant Pro access to ${email}`, 'error', 'Action Failed');
                }
              }} className="space-y-4 text-xs">
                <div>
                  <label className="block text-zinc-600 dark:text-zinc-400 mb-1 font-medium">Select User</label>
                  <select name="email" required className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-400 font-medium">
                    {users.map(u => (
                      <option key={u.id} value={u.email}>{u.name} · {u.email}</option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 flex gap-2">
                  <button type="button" onClick={() => setIsGrantSubModalOpen(false)} className="flex-1 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 h-9 rounded-lg bg-zinc-950 dark:bg-amber-400 text-white dark:text-zinc-950 font-semibold cursor-pointer">
                    Grant Pro
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: USER DOSSIER */}
      <AnimatePresence>
        {selectedUserProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setSelectedUserProfile(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative w-full max-w-3xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-7 shadow-xl z-10 max-h-[90dvh] overflow-y-auto space-y-5 custom-scrollbar"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-zinc-200/80 dark:border-zinc-800">
                <div className="flex items-start gap-3.5 min-w-0">
                  <img
                    src={selectedUserProfile.avatarUrl}
                    alt={selectedUserProfile.name}
                    className={`w-14 h-14 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0 ${!selectedUserProfile.isActive ? 'opacity-65 grayscale' : ''}`}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white tracking-tight truncate">
                        {selectedUserProfile.name}
                      </h3>
                      <span className={`text-[11px] font-medium ${selectedUserProfile.isActive ? 'text-zinc-700 dark:text-zinc-300' : 'text-amber-600 dark:text-amber-400'}`}>
                        {selectedUserProfile.isActive ? 'Active' : 'Deactivated'}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                        {selectedUserProfile.role}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                      <button
                        type="button"
                        onClick={() => copyUserField('email', selectedUserProfile.email)}
                        className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                        title="Copy email"
                      >
                        <span className="truncate">{selectedUserProfile.email}</span>
                        {copiedUserField === 'email' ? <Check size={11} className="text-[#3B6288] dark:text-[#8FB0CF]" /> : <Copy size={11} />}
                      </button>
                      <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                      <button
                        type="button"
                        onClick={() => copyUserField('id', selectedUserProfile.id)}
                        className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white cursor-pointer text-[11px]"
                        title="Copy user ID"
                      >
                        <span>ID {selectedUserProfile.id.slice(0, 8)}</span>
                        {copiedUserField === 'id' ? <Check size={11} className="text-[#3B6288] dark:text-[#8FB0CF]" /> : <Copy size={11} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() =>
                      openStatusActionModal(
                        selectedUserProfile,
                        selectedUserProfile.isActive ? 'deactivate' : 'reactivate'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedUserProfile.isActive
                        ? 'bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/25'
                        : 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {selectedUserProfile.isActive ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    <span>{selectedUserProfile.isActive ? 'Deactivate' : 'Reactivate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedUserProfile(null)}
                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    aria-label="Close dossier"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Deactivation Notice Banner */}
              {!selectedUserProfile.isActive && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-amber-800 dark:text-amber-300">
                      Account is currently deactivated and hidden from discovery
                    </div>
                    <div className="text-amber-700/80 dark:text-amber-400/80">
                      {selectedUserProfile.deactivationReason || 'No reason recorded'}
                      {selectedUserProfile.deactivatedAt
                        ? ` · ${new Date(selectedUserProfile.deactivatedAt).toLocaleString()}`
                        : ''}
                    </div>
                  </div>
                </div>
              )}

              {/* Activity & Network Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Followers', value: selectedUserStats.followers },
                  { label: 'Following', value: selectedUserStats.following },
                  { label: 'Posts', value: selectedUserStats.posts },
                  { label: 'Comments', value: selectedUserStats.comments },
                  { label: 'Pitches', value: selectedUserStats.pitches },
                  { label: 'Meetings', value: selectedUserStats.meetings },
                  { label: 'Reports', value: selectedUserStats.reportsAgainst, warn: selectedUserStats.reportsAgainst > 0 },
                  { label: 'Total Paid', value: `$${selectedUserStats.totalSpent.toFixed(2)}` },
                ].map((metric) => (
                  <div key={metric.label} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80">
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{metric.label}</div>
                    <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${metric.warn ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-950 dark:text-white'}`}>
                      {isFetchingProfileDetails ? '—' : metric.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Full Profile Information Grid */}
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 space-y-3 text-xs">
                <div className="text-[11px] font-medium text-zinc-400">Profile Details</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1"><Briefcase size={11} /> Title</span>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">{selectedUserProfile.title || 'Not provided'}</div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1"><MapPin size={11} /> Location</span>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">{selectedUserProfile.location || 'Not set'}</div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1"><Globe size={11} /> Website</span>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {safeHttpUrl(selectedUserProfile.website) ? (
                        <a
                          href={safeHttpUrl(selectedUserProfile.website)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-amber-600 dark:text-[#EAB308] hover:underline inline-flex items-center gap-1"
                        >
                          <span className="truncate">{selectedUserProfile.website}</span>
                          <ExternalLink size={11} className="shrink-0" />
                        </a>
                      ) : (
                        'Not provided'
                      )}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1"><Calendar size={11} /> Joined / Last Active</span>
                    <div className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {selectedUserProfile.joinedDate} · {selectedUserProfile.lastActive}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400">Subscription</span>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100 capitalize">
                      {selectedUserProfile.plan}
                      {selectedUserProfile.billingCycle ? ` (${selectedUserProfile.billingCycle})` : ''}
                      {selectedUserProfile.subscriptionEndDate
                        ? ` · Ends ${new Date(selectedUserProfile.subscriptionEndDate).toLocaleDateString()}`
                        : ''}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[11px] text-zinc-400">Read Receipts / Swipes</span>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100 font-mono tabular-nums">
                      {selectedUserProfile.readReceiptsEnabled === false ? 'Off' : 'On'} · {selectedUserStats.swipes} swipes
                    </div>
                  </div>
                  {selectedUserProfile.bio && (
                    <div className="sm:col-span-2 space-y-0.5 pt-1 border-t border-zinc-200/60 dark:border-zinc-800/80">
                      <span className="text-[11px] text-zinc-400">Bio</span>
                      <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">{selectedUserProfile.bio}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Account Controls */}
              <div className="p-4 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 rounded-xl space-y-3">
                <div className="text-[11px] font-medium text-zinc-400">Account Settings</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-zinc-500 mb-1">Role</label>
                    <select
                      value={selectedUserProfile.role}
                      onChange={async (e) => {
                        const newRole = e.target.value as any;
                        try {
                          await runAdminRpc('admin_set_user_role', {
                            target_user_id: selectedUserProfile.id,
                            target_role: newRole
                          });
                          setSelectedUserProfile(prev => prev ? { ...prev, role: newRole } : null);
                          setUsers(prev => prev.map(u => u.id === selectedUserProfile.id ? { ...u, role: newRole } : u));
                          await recordLog('USER_UPDATE', `Updated role to ${newRole} for ${selectedUserProfile.name} (${selectedUserProfile.email})`);
                          showToast(`Role updated to ${newRole}`, 'success', 'Role Updated');
                        } catch (err: any) {
                          showToast(err?.message || `Failed to update role`, 'error', 'Action Failed');
                        }
                      }}
                      className="w-full h-9 px-3 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="FOUNDER">FOUNDER</option>
                      <option value="INVESTOR">INVESTOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-500 mb-1">Set Subscription Plan</label>
                    <select
                      value={selectedUserProfile.plan}
                      onChange={async (e) => {
                        const newPlan = e.target.value as any;
                        try {
                          const { data: rpcData, error: rpcError } = await supabase.rpc('admin_set_user_plan', {
                            target_user_id: selectedUserProfile.id,
                            target_plan: newPlan,
                            target_billing_cycle: newPlan === 'pro' ? 'yearly' : null,
                            record_transaction: false
                          });

                          if (rpcError) {
                            const msg = String(rpcError.message || '');
                            const code = String((rpcError as any).code || '');
                            if (
                              code === '42883' ||
                              code === 'PGRST202' ||
                              msg.toLowerCase().includes('could not find the function') ||
                              msg.toLowerCase().includes('does not exist')
                            ) {
                              throw new Error('Database function admin_set_user_plan is missing. Please run admin_user_lifecycle.sql in the Supabase SQL Editor.');
                            }
                            throw rpcError;
                          }

                          const result = rpcData as {
                            billing_cycle?: string | null;
                            subscription_status?: string | null;
                            subscription_end_date?: string | null;
                          } | null;

                          const updatedPatch = {
                            plan: newPlan,
                            subscriptionTier: newPlan,
                            subscriptionStatus: result?.subscription_status ?? (newPlan === 'pro' ? 'active' : 'inactive'),
                            billingCycle: (result?.billing_cycle as AdminUser['billingCycle']) ?? (newPlan === 'pro' ? 'yearly' : null),
                            subscriptionEndDate: newPlan === 'pro' ? (result?.subscription_end_date ?? null) : null
                          };

                          setSelectedUserProfile(prev => prev ? { ...prev, ...updatedPatch } : null);
                          setUsers(prev => prev.map(u => u.id === selectedUserProfile.id ? { ...u, ...updatedPatch } : u));
                          await recordLog('USER_UPDATE', `Updated subscription plan to ${newPlan} for ${selectedUserProfile.name} (${selectedUserProfile.email})`);
                          showToast(`Plan updated to ${newPlan}`, 'success', 'Plan Updated');
                          fetchSubscriptions();
                        } catch (err: any) {
                          showToast(err?.message || `Failed to update plan`, 'error', 'Action Failed');
                        }
                      }}
                      className="w-full h-9 px-3 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="free">Free Tier</option>
                      <option value="pro">Pro Member</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-500 mb-1">Age (Years)</label>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      value={selectedUserProfile.age !== undefined && selectedUserProfile.age !== null ? selectedUserProfile.age : ''}
                      onChange={async (e) => {
                        const val = e.target.value ? parseInt(e.target.value, 10) : undefined;
                        try {
                          const { error: ageErr } = await supabase
                            .from('profiles')
                            .update({ age: val ?? null, updated_at: new Date().toISOString() })
                            .eq('id', selectedUserProfile.id);
                          if (ageErr) throw ageErr;
                          setSelectedUserProfile(prev => prev ? { ...prev, age: val } : null);
                          setUsers(prev => prev.map(u => u.id === selectedUserProfile.id ? { ...u, age: val } : u));
                          await recordLog('USER_UPDATE', `Updated age to ${val ?? 'N/A'} for ${selectedUserProfile.name} (${selectedUserProfile.email})`);
                          showToast(`Age updated to ${val ?? 'N/A'}`, 'success', 'Age Updated');
                        } catch (err: any) {
                          showToast(err?.message || `Failed to update age`, 'error', 'Action Failed');
                        }
                      }}
                      placeholder="e.g. 28"
                      className="w-full h-9 px-3 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-zinc-100 font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Startup Venture & Pitches */}
              {(selectedUserStartup || selectedUserPitches.length > 0) && (
                <div className="p-4 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 rounded-xl space-y-3 text-xs">
                  <div className="text-[11px] font-medium text-zinc-400">Startup &amp; Pitches</div>
                  {selectedUserStartup && (
                    <div className="space-y-1 pb-2 border-b border-zinc-200/70 dark:border-zinc-800">
                      <div className="font-bold text-sm text-zinc-950 dark:text-white">{selectedUserStartup.name}</div>
                      <p className="text-zinc-600 dark:text-zinc-300">{selectedUserStartup.one_liner || selectedUserStartup.description}</p>
                      <div className="flex flex-wrap gap-3 font-mono text-[11px] text-zinc-500">
                        <span>Ask: ${selectedUserStartup.ask_amount?.toLocaleString() || 'N/A'}</span>
                        <span>·</span>
                        <span>Stage: {selectedUserStartup.funding_stage || 'Early'}</span>
                      </div>
                    </div>
                  )}
                  {selectedUserPitches.length > 0 && (
                    <div className="space-y-1.5">
                      {selectedUserPitches.map((p: any) => (
                        <div key={p.id} className="p-2.5 rounded-lg bg-white dark:bg-zinc-800/70 border border-zinc-200/60 dark:border-zinc-700/60 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-900 dark:text-white truncate">{p.name}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{p.industry || 'General'} · {p.funding_stage || 'Early'}</div>
                          </div>
                          <span className={`text-[10px] font-mono shrink-0 ${p.is_active === false ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-600 dark:text-zinc-300'}`}>
                            {p.is_active === false ? 'Paused' : 'Live'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Reports Filed Against User */}
              {selectedUserReports.length > 0 && (
                <div className="p-4 bg-rose-50/40 dark:bg-rose-950/15 border border-rose-200/70 dark:border-rose-900/40 rounded-xl space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
                      <Flag size={13} />
                      <span>Moderation Reports Against User</span>
                    </div>
                    <span className="font-mono text-[11px] text-rose-600 dark:text-rose-400">{selectedUserReports.length}</span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {selectedUserReports.map((r: any) => (
                      <div key={r.id} className="p-2.5 rounded-lg bg-white dark:bg-[#111114] border border-rose-200/60 dark:border-rose-900/30 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate capitalize">{r.reason || 'Report'}</div>
                          <div className="text-[11px] font-mono text-zinc-400">
                            {r.severity || 'medium'} · {r.status || 'pending'} · {r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Recent'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Billing History & Transactions */}
              <div className="p-4 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200/80 dark:border-zinc-800 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                    <DollarSign size={13} className="text-[#4A7298]" />
                    <span>Billing History &amp; Transactions</span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {selectedUserTransactions.length} {selectedUserTransactions.length === 1 ? 'record' : 'records'}
                  </span>
                </div>

                {isFetchingProfileDetails ? (
                  <div className="py-4 text-center text-zinc-400 flex items-center justify-center gap-2">
                    <RefreshCw size={13} className="animate-spin text-amber-500" />
                    <span>Fetching user records...</span>
                  </div>
                ) : selectedUserTransactions.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {selectedUserTransactions.map((tx: any) => (
                      <div key={tx.id} className="p-2.5 rounded-lg bg-white dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 flex items-center justify-between text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-zinc-950 dark:text-white flex items-center gap-2 font-mono tabular-nums">
                            <span>${(Number(tx.amount) || 0).toFixed(2)}</span>
                            <span className="text-[10px] uppercase text-zinc-500">
                              {tx.billing_cycle || tx.billingCycle || 'monthly'}
                            </span>
                          </div>
                          <div className="font-mono text-[10px] text-zinc-400">
                            {String(tx.id).substring(0, 14)}... · {tx.created_at ? new Date(tx.created_at).toLocaleDateString() : 'Recent'}
                          </div>
                        </div>
                        <span className={`text-[11px] font-mono capitalize font-semibold ${
                          tx.status === 'completed' ? 'text-zinc-700 dark:text-zinc-300' :
                          tx.status === 'refunded' ? 'text-amber-600 dark:text-amber-400' :
                          'text-zinc-500'
                        }`}>
                          {tx.status || 'completed'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-3 text-center text-zinc-400 font-sans text-xs">
                    {selectedUserProfile.plan === 'pro'
                      ? 'Active Pro member (Granted via administrative override / trial).'
                      : 'No billing records found for this account (Free Tier).'}
                  </div>
                )}
              </div>

              {/* Close Button */}
              <div className="flex justify-end">
                <button
                  onClick={() => setSelectedUserProfile(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-950 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Close Dossier
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: DEACTIVATE / REACTIVATE USER CONFIRMATION */}
      <AnimatePresence>
        {statusActionUser && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !isUpdatingUserStatus && setStatusActionUser(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    statusActionMode === 'deactivate'
                      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                  }`}>
                    {statusActionMode === 'deactivate' ? <PauseCircle size={20} /> : <PlayCircle size={20} />}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                      {statusActionMode === 'deactivate' ? 'Deactivate Account?' : 'Reactivate Account?'}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono truncate max-w-[260px]">
                      {statusActionUser.name} · {statusActionUser.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isUpdatingUserStatus}
                  onClick={() => setStatusActionUser(null)}
                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {statusActionMode === 'deactivate'
                  ? 'This immediately hides the user profile and pauses all of their startup pitches from discovery. Chats and account data stay preserved and you can reactivate anytime.'
                  : 'This restores the user profile and resumes visibility for their startup pitches across discovery.'}
              </p>

              {statusActionMode === 'deactivate' && (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                      Reason
                    </label>
                    <select
                      value={statusReasonPreset}
                      onChange={(e) => setStatusReasonPreset(e.target.value)}
                      className="w-full h-9 px-3 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#EAB308] cursor-pointer"
                    >
                      <option value="Policy violation">Policy violation</option>
                      <option value="Spam or fake profile">Spam or fake profile</option>
                      <option value="Suspicious activity">Suspicious activity</option>
                      <option value="User requested deactivation">User requested deactivation</option>
                      <option value="Billing or chargeback issue">Billing or chargeback issue</option>
                      <option value="Other administrative reason">Other administrative reason</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                      Admin note (optional)
                    </label>
                    <textarea
                      value={statusReasonNote}
                      onChange={(e) => setStatusReasonNote(e.target.value)}
                      rows={2}
                      placeholder="Add internal context..."
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#EAB308] resize-none"
                    />
                  </div>
                </div>
              )}

              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  disabled={isUpdatingUserStatus}
                  onClick={() => setStatusActionUser(null)}
                  className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isUpdatingUserStatus}
                  onClick={handleConfirmUserStatusChange}
                  className={`flex-1 h-9 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
                    statusActionMode === 'deactivate'
                      ? 'bg-zinc-950 hover:bg-zinc-800 dark:bg-[#EAB308] dark:hover:bg-amber-400 text-white dark:text-zinc-950'
                      : 'bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950'
                  }`}
                >
                  {isUpdatingUserStatus ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : statusActionMode === 'deactivate' ? (
                    <PauseCircle size={14} />
                  ) : (
                    <PlayCircle size={14} />
                  )}
                  <span>{statusActionMode === 'deactivate' ? 'Deactivate' : 'Reactivate'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4: REPORT EVIDENCE REVIEW */}
      <AnimatePresence>
        {selectedReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setSelectedReport(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-150 dark:border-zinc-800">
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">Moderation Case Evidence</h3>
                <button onClick={() => setSelectedReport(null)} className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1">
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {selectedReport.videoUrl && (
                  <div className="w-full aspect-video rounded-xl bg-zinc-950 overflow-hidden">
                    <VideoPlayer src={selectedReport.videoUrl} controls={true} autoPlay={false} />
                  </div>
                )}

                <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 mb-1">Target Statement / Payload</div>
                  <p className="text-zinc-900 dark:text-zinc-100 leading-relaxed break-words">{selectedReport.targetContent}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-500 font-mono text-[11px]">
                  <span>Reporter: {selectedReport.reporterName}</span>
                  <span>Severity: {selectedReport.severity}</span>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  onClick={() => setSelectedReport(null)}
                  className="flex-1 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer text-xs"
                >
                  Dismiss Modal
                </button>
                <button
                  onClick={async () => {
                    try {
                      await runAdminRpc('admin_resolve_report', { target_report_id: selectedReport.id });
                      setReports(prev => prev.filter(item => item.id !== selectedReport.id));
                      setSelectedReport(null);
                      showToast("Case resolved and closed", "success", "Case Closed");
                    } catch (e: any) {
                      showToast(e?.message || "Failed to resolve case", "error", "Action Failed");
                    }
                  }}
                  className="flex-1 h-9 rounded-lg bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-semibold cursor-pointer text-xs"
                >
                  Resolve Infraction
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: TRANSACTION RECEIPT & AUDIT DOSSIER */}
      <AnimatePresence>
        {selectedTransactionDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div 
              className="absolute inset-0 bg-black/60 backdrop-blur-xs" 
              onClick={() => setSelectedTransactionDetail(null)} 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl z-10 space-y-5"
            >
              {/* Header */}
              <div className="flex items-start justify-between pb-4 border-b border-zinc-150 dark:border-zinc-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                    <Receipt size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Transaction Receipt</h3>
                    <p className="font-mono text-[11px] text-zinc-400 truncate">Ref: {selectedTransactionDetail.id.substring(0, 16)}...</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTransactionDetail(null)} 
                  className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Amount Banner */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block mb-0.5">Amount Settled</span>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-white">
                    {formatCurrency(selectedTransactionDetail.amount, selectedTransactionDetail.currency)}
                    <span className="text-xs font-normal text-zinc-400 ml-1.5 font-sans">{selectedTransactionDetail.currency || 'USD'}</span>
                  </div>
                </div>
                <span className={`text-xs font-semibold capitalize ${
                  selectedTransactionDetail.status === 'completed'
                    ? 'text-zinc-700 dark:text-zinc-300'
                    : selectedTransactionDetail.status === 'refunded'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500'
                }`}>
                  {selectedTransactionDetail.status || 'completed'}
                </span>
              </div>

              {/* Transaction Metadata Grid */}
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Customer</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate text-right">{selectedTransactionDetail.userName}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Email</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate text-right">{selectedTransactionDetail.userEmail}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Plan &amp; Cadence</span>
                  <span className="font-semibold text-amber-500 uppercase font-mono text-[11px] text-right">
                    {selectedTransactionDetail.plan} · {selectedTransactionDetail.billingCycle}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/60">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Payment Gateway</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 text-right">{selectedTransactionDetail.provider || 'Paystack'}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400 shrink-0">Settled Timestamp</span>
                  <span className="font-mono text-[11px] text-zinc-700 dark:text-zinc-300 text-right">{selectedTransactionDetail.createdAt}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex gap-2">
                {String(selectedTransactionDetail.status || '').toLowerCase() === 'completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setRefundError(null);
                      setRefundCandidate(selectedTransactionDetail);
                    }}
                    className="flex-1 h-9 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer text-xs flex items-center justify-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors"
                  >
                    <span>Refund</span>
                  </button>
                )}
                {String(selectedTransactionDetail.status || '').toLowerCase() === 'refunded' && (
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreError(null);
                      setRestoreCandidate(selectedTransactionDetail);
                    }}
                    className="flex-1 h-9 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-semibold cursor-pointer text-xs flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <RotateCcw size={13} />
                    <span>Undo Refund</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyText(selectedTransactionDetail.id, 'Transaction ID')}
                  className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer text-xs flex items-center justify-center gap-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                >
                  <Copy size={13} />
                  <span>Copy ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTransactionDetail(null)}
                  className="flex-1 h-9 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold cursor-pointer text-xs hover:opacity-90 transition-opacity"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4B: CONFIRM REFUND */}
      <AnimatePresence>
        {refundCandidate && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !isProcessingRefund && setRefundCandidate(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">Confirm Refund</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Mark this transaction as refunded and downgrade <span className="font-semibold text-zinc-800 dark:text-zinc-200">{refundCandidate.userName}</span> to the Free plan.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isProcessingRefund}
                  onClick={() => setRefundCandidate(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Amount</span>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-white">
                    ${Number(refundCandidate.amount || 0).toFixed(2)} {refundCandidate.currency || 'USD'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Email</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{refundCandidate.userEmail || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Transaction ID</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{refundCandidate.id}</span>
                </div>
              </div>

              {refundError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
                  {refundError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isProcessingRefund}
                  onClick={() => setRefundCandidate(null)}
                  className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-xs hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingRefund}
                  onClick={handleConfirmRefund}
                  className="flex-1 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 font-bold text-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {isProcessingRefund ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Refunding...</span>
                    </>
                  ) : (
                    <span>Confirm Refund</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4C: CONFIRM RESTORE (UNDO REFUND) */}
      <AnimatePresence>
        {restoreCandidate && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !isRestoringRefund && setRestoreCandidate(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">Undo Refund</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Mark this refunded transaction as completed again and reinstate <span className="font-semibold text-zinc-800 dark:text-zinc-200">{restoreCandidate.userName}</span>&apos;s subscription seat.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRestoringRefund}
                  onClick={() => setRestoreCandidate(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Amount</span>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-white">
                    ${Number(restoreCandidate.amount || 0).toFixed(2)} {restoreCandidate.currency || 'USD'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Email</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{restoreCandidate.userEmail || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Transaction ID</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{restoreCandidate.id}</span>
                </div>
              </div>

              {restoreError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
                  {restoreError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isRestoringRefund}
                  onClick={() => setRestoreCandidate(null)}
                  className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-xs hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRestoringRefund}
                  onClick={handleConfirmRestore}
                  className="flex-1 h-9 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-bold text-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {isRestoringRefund ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Undoing...</span>
                    </>
                  ) : (
                    <span>Undo Refund</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 5: CREATE / EDIT TOWN HALL BOARD */}
      <AnimatePresence>
        {showCreateBoardModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setShowCreateBoardModal(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-6 shadow-xl z-10 space-y-4 max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-150 dark:border-zinc-800">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {editingBoardId ? 'Edit Town Hall Session' : 'Schedule New Town Hall Session'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    This session will display on the community Town Hall stage.
                  </p>
                </div>
                <button 
                  onClick={() => setShowCreateBoardModal(false)} 
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveBoard} className="space-y-4 text-xs">
                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                    Session Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={boardTitle}
                    onChange={(e) => setBoardTitle(e.target.value)}
                    placeholder="e.g. Pitch Teardowns & Go-To-Market War Stories"
                    className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                      Episode / Category Tag *
                    </label>
                    <input
                      type="text"
                      required
                      value={boardEpisodeTag}
                      onChange={(e) => setBoardEpisodeTag(e.target.value)}
                      placeholder="e.g. Weekly Roundtable · Episode 49"
                      className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                      Status
                    </label>
                    <select
                      value={boardStatus}
                      onChange={(e) => setBoardStatus(e.target.value as any)}
                      className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white cursor-pointer"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="live">Broadcasting Live Now</option>
                      <option value="completed">Completed / Archived</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                    Agenda &amp; Discussion Brief *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={boardDescription}
                    onChange={(e) => setBoardDescription(e.target.value)}
                    placeholder="Briefly describe the key discussion themes, teardown formats, and founder takeaways..."
                    className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                      Scheduled Date
                    </label>
                    <input
                      type="text"
                      value={boardDate}
                      onChange={(e) => setBoardDate(e.target.value)}
                      placeholder="e.g. Thursday, Oct 15, 2026"
                      className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                      Scheduled Time
                    </label>
                    <input
                      type="text"
                      value={boardTime}
                      onChange={(e) => setBoardTime(e.target.value)}
                      placeholder="e.g. 5:00 PM UTC (45 mins)"
                      className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                    Guest Speakers &amp; Partners
                  </label>
                  <input
                    type="text"
                    value={boardSpeakers}
                    onChange={(e) => setBoardSpeakers(e.target.value)}
                    placeholder="e.g. Guest Partner from Index Ventures & 2 Scale CTOs"
                    className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                    Live Stream / Video Meeting Link
                  </label>
                  <input
                    type="url"
                    value={boardMeetingLink}
                    onChange={(e) => setBoardMeetingLink(e.target.value)}
                    placeholder="e.g. https://meet.google.com/xyz-abcd-efg or Zoom link"
                    className="w-full p-2.5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-amber-400 font-medium text-zinc-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-zinc-700 dark:text-zinc-300 font-bold mb-1">
                    Stage Cover Image (Optional)
                  </label>
                  <input
                    ref={boardImageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleBoardImageUpload(e.target.files?.[0])}
                    className="hidden"
                  />

                  {boardImageUrl ? (
                    <div className="relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                      <img
                        src={boardImageUrl}
                        alt="Session cover preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 via-black/40 to-transparent flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={isUploadingBoardImage}
                          onClick={() => boardImageInputRef.current?.click()}
                          className="h-7 px-2.5 rounded-lg bg-white/95 hover:bg-white text-zinc-900 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <Upload size={11} />
                          <span>Replace</span>
                        </button>
                        <button
                          type="button"
                          disabled={isUploadingBoardImage}
                          onClick={() => {
                            setBoardImageUrl('');
                            setBoardImageUploadError(null);
                          }}
                          className="h-7 px-2.5 rounded-lg bg-zinc-900/85 hover:bg-rose-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-60"
                        >
                          <Trash2 size={11} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isUploadingBoardImage}
                      onClick={() => boardImageInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (!isUploadingBoardImage) {
                          handleBoardImageUpload(e.dataTransfer.files?.[0]);
                        }
                      }}
                      className="w-full py-5 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/60 hover:border-amber-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-900 transition-colors flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer disabled:opacity-60"
                    >
                      {isUploadingBoardImage ? (
                        <>
                          <RefreshCw size={18} className="text-zinc-500 animate-spin" />
                          <span className="font-semibold text-zinc-700 dark:text-zinc-300">Uploading cover image...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus size={18} className="text-zinc-400" />
                          <span className="font-semibold text-zinc-800 dark:text-zinc-200">Click to upload or drag and drop</span>
                          <span className="text-[11px] text-zinc-400">PNG, JPG, WEBP, or GIF up to 10MB</span>
                        </>
                      )}
                    </button>
                  )}

                  {boardImageUploadError && (
                    <p className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      {boardImageUploadError}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <input
                    type="checkbox"
                    id="isActiveStageCheck"
                    checked={boardIsActiveStage}
                    onChange={(e) => setBoardIsActiveStage(e.target.checked)}
                    className="w-4 h-4 text-amber-500 rounded focus:ring-amber-400 cursor-pointer"
                  />
                  <label htmlFor="isActiveStageCheck" className="text-zinc-800 dark:text-zinc-200 font-bold cursor-pointer">
                    Set as Primary Active Stage on Community Town Hall
                  </label>
                </div>

                <div className="pt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={isUploadingBoardImage}
                    onClick={() => setShowCreateBoardModal(false)}
                    className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer text-xs disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploadingBoardImage}
                    className="flex-1 h-9 rounded-xl bg-[#EAB308] hover:bg-amber-400 text-zinc-950 font-bold cursor-pointer text-xs shadow-xs disabled:opacity-60"
                  >
                    {isUploadingBoardImage ? 'Uploading Image...' : editingBoardId ? 'Save Changes' : 'Publish Session'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 6: CONFIRM DELETE TOWN HALL SESSION */}
      <AnimatePresence>
        {deleteBoardCandidate && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => !isDeletingBoard && setDeleteBoardCandidate(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xl z-10 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">Delete Town Hall Session</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Remove <span className="font-semibold text-zinc-800 dark:text-zinc-200">{deleteBoardCandidate.title}</span>? This cannot be undone.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isDeletingBoard}
                  onClick={() => setDeleteBoardCandidate(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Schedule</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">{deleteBoardCandidate.date} · {deleteBoardCandidate.time}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-500">Tag</span>
                  <span className="text-zinc-700 dark:text-zinc-300 truncate">{deleteBoardCandidate.episodeTag}</span>
                </div>
              </div>

              {deleteBoardError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
                  {deleteBoardError}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isDeletingBoard}
                  onClick={() => setDeleteBoardCandidate(null)}
                  className="flex-1 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold text-xs hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingBoard}
                  onClick={handleConfirmDeleteBoard}
                  className="flex-1 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {isDeletingBoard ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Delete Session</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default AdminDashboard;
