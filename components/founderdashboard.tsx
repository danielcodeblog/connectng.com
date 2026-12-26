import React, { useState, useRef, useEffect, useMemo } from 'react';
import gsap from 'gsap';
import { StorageService } from '../services/storageService';
import { Startup, Meeting, ChatSession } from '../types';
import { glideIndicator, prefersReducedMotion, runPanelSwap, runStaggerEntrance } from '../lib/gsapMotion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import UserProfileView from './UserProfileView';
import { PitchEditor } from './PitchEditor';
import { PitchSimulator } from './PitchSimulator';
import { getCompanyLogo } from './CompanyLogos';
import { safeHttpUrl } from '../lib/urlSafety';
import {
  FounderKpiStrip,
  FounderReadinessCard,
  FounderTasksCard,
  FounderRaiseCalculator,
  ReadinessItem,
} from './FounderWorkspacePanels';

interface FounderDashboardProps {
  userProfile?: {
    name: string;
    title: string;
    email?: string;
    location?: string;
    avatarUrl?: string;
    plan?: string;
  };
  onConnect?: (userId: string) => void;
  onEditStateChange?: (isEditing: boolean) => void;
  onPostCreationStateChange?: (isCreating: boolean) => void;
  onMeetingModalStateChange?: (isMeetingModalOpen: boolean) => void;
  isEditingDeck?: boolean;
  onNavigateHome?: () => void;
  onNavigateToMessages?: () => void;
  onNavigateToSubscription?: () => void;
}

const formatCurrency = (val?: number) => {
  if (!val || isNaN(val)) return 'Undisclosed';
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(val % 1_000 === 0 ? 0 : 0)}K`;
  return `$${val.toLocaleString()}`;
};

let founderDashboardCache: {
  userKey: string;
  pitches: Startup[];
  meetings: Meeting[];
  chats: ChatSession[];
  followerCount: number;
  loaded: boolean;
} | null = null;

export const clearFounderDashboardCache = () => {
  founderDashboardCache = null;
};

type FounderTab = 'overview' | 'schedule' | 'tools';

const FounderDashboard: React.FC<FounderDashboardProps> = React.memo(({
  userProfile,
  onConnect,
  onEditStateChange,
  onMeetingModalStateChange,
  isEditingDeck,
  onNavigateHome,
  onNavigateToMessages,
  onNavigateToSubscription,
}) => {
  const userKey = (userProfile?.email || '').trim().toLowerCase() || '__default__';
  const hasCachedDashboard = Boolean(
    founderDashboardCache &&
      founderDashboardCache.loaded &&
      (founderDashboardCache.userKey === userKey || userKey === '__default__')
  );

  const [activeTab, setActiveTab] = useState<FounderTab>('overview');
  const [pitches, setPitches] = useState<Startup[]>(() =>
    hasCachedDashboard && founderDashboardCache ? founderDashboardCache.pitches : []
  );
  const [chats, setChats] = useState<ChatSession[]>(() =>
    hasCachedDashboard && founderDashboardCache ? founderDashboardCache.chats : []
  );
  const [followerCount, setFollowerCount] = useState<number>(() =>
    hasCachedDashboard && founderDashboardCache ? founderDashboardCache.followerCount : 0
  );
  const [meetings, setMeetings] = useState<Meeting[]>(() =>
    hasCachedDashboard && founderDashboardCache ? founderDashboardCache.meetings : []
  );

  const [activePitchIndex, setActivePitchIndex] = useState<number>(0);
  const [editingPitchIndex, setEditingPitchIndex] = useState<number | null>(null);
  const [pitchIndexToDelete, setPitchIndexToDelete] = useState<number | null>(null);
  const [isDeletingPitch, setIsDeletingPitch] = useState<boolean>(false);
  const [showProUpgradeModal, setShowProUpgradeModal] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pitchViewMode, setPitchViewMode] = useState<'video' | 'details'>('video');
  const [dashboardNotice, setDashboardNotice] = useState<{
    type: 'success' | 'info' | 'warning';
    text: string;
  } | null>(null);

  // Raise calculator state
  const [calcRaise, setCalcRaise] = useState<string>('500000');
  const [calcPreMoney, setCalcPreMoney] = useState<string>('4500000');
  const [calcMonthlyBurn, setCalcMonthlyBurn] = useState<string>('35000');

  // Schedule state
  const [scheduleMode, setScheduleMode] = useState<'upcoming' | 'day'>('upcoming');
  const [calendarView, setCalendarView] = useState<'Weekly' | 'Monthly'>('Weekly');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [now, setNow] = useState<Date>(() => new Date());
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [isConfirmingDeleteMeeting, setIsConfirmingDeleteMeeting] = useState(false);
  const [isSavingMeeting, setIsSavingMeeting] = useState(false);
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [meetingNotice, setMeetingNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const [meetingForm, setMeetingForm] = useState<Partial<Meeting>>({});
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Pull to refresh
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dashboardRootRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabIndicatorRef = useRef<HTMLSpanElement>(null);
  const tabBtnRefs = useRef<Partial<Record<FounderTab, HTMLButtonElement | null>>>({});
  const tabInitializedRef = useRef(false);
  const panelContainerRef = useRef<HTMLDivElement>(null);
  const pitchBodyRef = useRef<HTMLDivElement>(null);
  const scheduleListRef = useRef<HTMLDivElement>(null);
  const dashboardNoticeRef = useRef<HTMLDivElement>(null);
  const meetingNoticeRef = useRef<HTMLDivElement>(null);
  const meetingModalRef = useRef<HTMLDivElement>(null);
  const deleteMeetingModalRef = useRef<HTMLDivElement>(null);
  const deletePitchModalRef = useRef<HTMLDivElement>(null);
  const proModalRef = useRef<HTMLDivElement>(null);
  const startTouchY = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);
  const PULL_THRESHOLD = 80;

  const myStartup = pitches[activePitchIndex] || null;

  const showNotice = (type: 'success' | 'info' | 'warning', text: string) => {
    setDashboardNotice({ type, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setDashboardNotice(null), 4000);
  };

  useEffect(() => {
    if (myStartup?.askAmount && myStartup.askAmount > 0) {
      setCalcRaise(String(Math.round(myStartup.askAmount)));
    }
    if (myStartup?.valuationCap && myStartup.valuationCap > 0) {
      setCalcPreMoney(String(Math.round(myStartup.valuationCap)));
    }
  }, [myStartup?.id]);

  useEffect(() => {
    const syncClock = () => setNow(new Date());
    const interval = setInterval(syncClock, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (onMeetingModalStateChange) onMeetingModalStateChange(isMeetingModalOpen);
  }, [isMeetingModalOpen, onMeetingModalStateChange]);

  const setIsEditingDeck = (isEditing: boolean) => {
    if (onEditStateChange) onEditStateChange(isEditing);
  };

  useEffect(() => {
    if (
      founderDashboardCache?.loaded &&
      (founderDashboardCache.userKey === userKey ||
        founderDashboardCache.userKey === '__default__' ||
        userKey === '__default__')
    ) {
      if (userKey !== '__default__' && founderDashboardCache.userKey === '__default__') {
        founderDashboardCache.userKey = userKey;
      }
      setPitches(founderDashboardCache.pitches);
      setMeetings(founderDashboardCache.meetings);
      setChats(founderDashboardCache.chats);
      setFollowerCount(founderDashboardCache.followerCount);
      return;
    }
    refreshData();
  }, [userKey]);

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const [list, msgs, chatList, uid] = await Promise.all([
        StorageService.getMyPitches(),
        StorageService.getMeetings(),
        StorageService.getChats().catch(() => [] as ChatSession[]),
        StorageService.getCurrentUserId().catch(() => null),
      ]);
      const followers = uid ? await StorageService.getFollowers(uid).catch(() => []) : [];
      const fCount = followers.length;
      founderDashboardCache = {
        userKey,
        pitches: list,
        meetings: msgs,
        chats: chatList,
        followerCount: fCount,
        loaded: true,
      };
      setPitches(list);
      setMeetings(msgs);
      setChats(chatList);
      setFollowerCount(fCount);
      if (activePitchIndex >= list.length && list.length > 0) {
        setActivePitchIndex(list.length - 1);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const loadMeetings = async () => {
    const msgs = await StorageService.getMeetings();
    setMeetings(msgs);
    if (founderDashboardCache) {
      founderDashboardCache = { ...founderDashboardCache, userKey, meetings: msgs, loaded: true };
    } else {
      founderDashboardCache = { userKey, pitches, meetings: msgs, chats, followerCount, loaded: true };
    }
  };

  const handleAddPitchClick = () => {
    const isPro = userProfile?.plan === 'pro';
    const maxAllowed = isPro ? 2 : 1;
    if (pitches.length >= maxAllowed) {
      if (!isPro) {
        setShowProUpgradeModal(true);
      } else {
        showNotice('info', 'You can maintain up to 2 active pitches on the Pro plan.');
      }
      return;
    }
    setEditingPitchIndex(pitches.length);
    setIsEditingDeck(true);
  };

  const confirmDeletePitch = async () => {
    if (pitchIndexToDelete === null) return;
    setIsDeletingPitch(true);
    try {
      const updatedList = await StorageService.deletePitch(pitchIndexToDelete);
      setPitches(updatedList);
      if (founderDashboardCache) {
        founderDashboardCache = { ...founderDashboardCache, userKey, pitches: updatedList, loaded: true };
      }
      setActivePitchIndex(0);
      setPitchIndexToDelete(null);
      showNotice('success', 'Pitch deleted.');
    } catch {
      showNotice('warning', 'Could not delete pitch. Please try again.');
    } finally {
      setIsDeletingPitch(false);
    }
  };

  const handleSharePitch = async () => {
    if (!myStartup) {
      setEditingPitchIndex(0);
      setIsEditingDeck(true);
      return;
    }
    const lines = [
      `${myStartup.name} · ${myStartup.fundingStage || 'Early Stage'} · ${myStartup.industry || 'Startup'}`,
      myStartup.oneLiner || '',
      `Raising: ${formatCurrency(myStartup.askAmount)}${
        myStartup.valuationCap ? ` · Valuation Cap: ${formatCurrency(myStartup.valuationCap)}` : ''
      }`,
      safeHttpUrl(myStartup.websiteUrl) ? `Website: ${safeHttpUrl(myStartup.websiteUrl)}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showNotice('success', 'Pitch summary copied to clipboard.');
    } catch {
      showNotice('info', 'Clipboard unavailable. Switch to Details to copy manually.');
    }
  };

  // --- Calendar & Meeting helpers ---
  const isSameCalendarDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();

  const isSelectedToday = isSameCalendarDay(selectedDate, now);

  const hasEventOnDay = (day: number, month: number, year: number) =>
    meetings.some((m) => {
      const d = new Date(m.date);
      return !Number.isNaN(d.getTime()) && d.getDate() === day && d.getMonth() === month && d.getFullYear() === year;
    });

  const formatShortTime = (date: Date) =>
    date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const formatTimeUntil = (targetMs: number, currentMs: number) => {
    const diffMins = Math.max(1, Math.round((targetMs - currentMs) / 60000));
    if (diffMins < 60) return `in ${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return mins > 0 ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  };

  const filteredMeetings = useMemo(() => {
    return meetings
      .filter((m) => {
        const mDate = new Date(m.date);
        return !Number.isNaN(mDate.getTime()) && isSameCalendarDay(mDate, selectedDate);
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [meetings, selectedDate]);

  const upcomingMeetingsList = useMemo(() => {
    const nowMs = now.getTime();
    return meetings
      .filter((m) => {
        if (m.status === 'completed') return false;
        const start = new Date(m.date).getTime();
        if (Number.isNaN(start)) return false;
        const dur = Number(m.duration) > 0 ? Number(m.duration) : 30;
        return start + dur * 60000 > nowMs;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [meetings, now]);

  const calendarDates = useMemo(() => {
    const dates = [];
    const start = new Date(selectedDate);
    start.setDate(selectedDate.getDate() - selectedDate.getDay());
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const eventCount = meetings.filter((m) => {
        const mDate = new Date(m.date);
        return !Number.isNaN(mDate.getTime()) && isSameCalendarDay(mDate, d);
      }).length;
      dates.push({
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        date: d.getDate(),
        fullDate: d,
        active: isSameCalendarDay(d, selectedDate),
        isToday: isSameCalendarDay(d, now),
        eventCount,
      });
    }
    return dates;
  }, [selectedDate, meetings, now]);

  const monthData = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return {
      year,
      month,
      emptySlots: Array.from({ length: firstDay }),
      days: Array.from({ length: daysInMonth }, (_, i) => i + 1),
    };
  }, [selectedDate]);

  const handleOpenAddMeeting = () => {
    const currentNow = new Date();
    const defaultTime = new Date(selectedDate);
    if (isSameCalendarDay(selectedDate, currentNow)) {
      const nextHalfHour = new Date(currentNow);
      nextHalfHour.setMinutes(currentNow.getMinutes() < 30 ? 30 : 60, 0, 0);
      if (!isSameCalendarDay(nextHalfHour, currentNow)) {
        defaultTime.setHours(23, 30, 0, 0);
      } else {
        defaultTime.setHours(nextHalfHour.getHours(), nextHalfHour.getMinutes(), 0, 0);
      }
    } else {
      defaultTime.setHours(9, 0, 0, 0);
    }
    setMeetingError(null);
    setMeetingForm({
      title: '',
      guestName: '',
      guestEmail: '',
      date: defaultTime.toISOString(),
      duration: 30,
      type: 'Video',
      status: 'confirmed',
      meetingLink: '',
    });
    setIsMeetingModalOpen(true);
  };

  const handleOpenEditMeeting = (m: Meeting) => {
    setMeetingError(null);
    const parsed = new Date(m.date);
    setMeetingForm({
      ...m,
      date: Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString(),
    });
    setIsMeetingModalOpen(true);
  };

  const handleSaveMeeting = async () => {
    if (!meetingForm.title?.trim() || !meetingForm.date) {
      setMeetingError('Please enter a subject and valid date/time.');
      return;
    }
    const savedDate = new Date(meetingForm.date);
    if (Number.isNaN(savedDate.getTime())) {
      setMeetingError('Please choose a valid date and time.');
      return;
    }
    if (meetingForm.meetingLink?.trim() && !safeHttpUrl(meetingForm.meetingLink)) {
      setMeetingError('Call Room URL must be a valid http(s) link.');
      return;
    }
    setMeetingError(null);
    setIsSavingMeeting(true);
    try {
      const payload = {
        ...meetingForm,
        title: meetingForm.title.trim(),
        guestName: meetingForm.guestName?.trim() || 'Guest',
      };
      const result = meetingForm.id
        ? await StorageService.updateMeeting(meetingForm.id, payload)
        : await StorageService.createMeeting(payload);
      await loadMeetings();
      setSelectedDate(savedDate);
      setIsMeetingModalOpen(false);
      if (result?.emailWarning) {
        setMeetingNotice({
          type: 'warning',
          text: `Call saved, but email invite could not be sent: ${result.emailWarning}`,
        });
      } else {
        setMeetingNotice({
          type: 'success',
          text: meetingForm.id ? 'Call updated.' : 'Call scheduled.',
        });
      }
      setTimeout(() => setMeetingNotice(null), 5000);
    } catch (e: any) {
      setMeetingError(e?.message || 'Could not save meeting. Please try again.');
    } finally {
      setIsSavingMeeting(false);
    }
  };

  const confirmDeleteMeeting = async () => {
    if (!meetingForm.id) return;
    setMeetingError(null);
    setIsSavingMeeting(true);
    try {
      await StorageService.deleteMeeting(meetingForm.id);
      await loadMeetings();
      setIsMeetingModalOpen(false);
      setIsConfirmingDeleteMeeting(false);
      setMeetingNotice({ type: 'success', text: 'Call cancelled.' });
      setTimeout(() => setMeetingNotice(null), 4000);
    } catch (e: any) {
      setIsConfirmingDeleteMeeting(false);
      setMeetingError(e?.message || 'Could not delete meeting. Please try again.');
    } finally {
      setIsSavingMeeting(false);
    }
  };

  // Pull-to-refresh handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (scrollContainerRef.current?.scrollTop === 0) {
      startTouchY.current = e.touches[0].pageY;
      setIsPulling(true);
    }
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (isPulling && !isRefreshing) {
      const diff = e.touches[0].pageY - startTouchY.current;
      if (diff > 0) setPullDistance(Math.min(diff * 0.4, 150));
    }
  };
  const handleTouchEnd = () => {
    if (pullDistance >= PULL_THRESHOLD) refreshData();
    setPullDistance(0);
    setIsPulling(false);
  };

  // Derived metrics
  const greetingHour = now.getHours();
  const greetingLabel = greetingHour < 12 ? 'Good morning' : greetingHour < 18 ? 'Good afternoon' : 'Good evening';
  const founderFirstName = userProfile?.name?.trim().split(/\s+/)[0] || '';
  const unreadMessagesTotal = chats.reduce((sum, c) => sum + (c.unread || 0), 0);
  const maxAllowedPitches = userProfile?.plan === 'pro' ? 2 : 1;
  const nextMeeting = upcomingMeetingsList[0] || null;

  const readinessItems: ReadinessItem[] = useMemo(
    () => [
      {
        id: 'identity',
        label: 'Venture name & one-line hook',
        hint: 'Give investors an instant summary of what you build.',
        done: Boolean(myStartup?.name?.trim() && myStartup?.oneLiner?.trim()),
      },
      {
        id: 'video',
        label: '60-second pitch video',
        hint: 'Founders with video get significantly more intro requests.',
        done: Boolean(myStartup?.videoUrl?.trim()),
      },
      {
        id: 'summary',
        label: 'Executive summary',
        hint: 'Explain problem, product, and traction in 2–3 short paragraphs.',
        done: Boolean(myStartup?.description && myStartup.description.trim().length >= 40),
      },
      {
        id: 'terms',
        label: 'Target raise & valuation cap',
        hint: 'Clarify how much you are raising and on what terms.',
        done: Boolean(myStartup?.askAmount && myStartup.askAmount > 0 && myStartup?.valuationCap && myStartup.valuationCap > 0),
      },
      {
        id: 'links',
        label: 'Website or pitch link',
        hint: 'Link your live product, deck, or social profile.',
        done: Boolean(
          safeHttpUrl(myStartup?.websiteUrl) ||
            safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url)
        ),
      },
      {
        id: 'wins',
        label: 'Traction milestones',
        hint: 'Add revenue, customer, or growth proof points.',
        done: Boolean(myStartup?.wins && myStartup.wins.length > 0),
      },
    ],
    [myStartup]
  );

  const readinessCompleted = readinessItems.filter((i) => i.done).length;

  const openPitchEditor = (index?: number) => {
    setEditingPitchIndex(index !== undefined ? index : pitches.length > 0 ? activePitchIndex : 0);
    setIsEditingDeck(true);
  };

  // --- GSAP Motion Choreography ---
  // 1. Header & tab bar entrance on mount
  useEffect(() => {
    const ctx = gsap.context(() => {
      runStaggerEntrance(dashboardRootRef.current, '.founder-hero-item', {
        y: 12,
        duration: 0.42,
        stagger: 0.05,
      });
    }, dashboardRootRef);
    return () => ctx.revert();
  }, []);

  // 2. Gliding active tab underline (stays locked on resize & dynamic label widths)
  useEffect(() => {
    const syncIndicator = (instant = false) => {
      glideIndicator(
        tabIndicatorRef.current,
        tabBtnRefs.current[activeTab] ?? null,
        'x',
        instant
      );
    };
    const instant = !tabInitializedRef.current;
    tabInitializedRef.current = true;
    const raf = requestAnimationFrame(() => syncIndicator(instant));

    const handleResize = () => syncIndicator(true);
    window.addEventListener('resize', handleResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && tabBarRef.current) {
      ro = new ResizeObserver(() => syncIndicator(true));
      ro.observe(tabBarRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
    };
  }, [activeTab, upcomingMeetingsList.length]);

  // 3. Smooth panel swap + section stagger when switching tabs
  useEffect(() => {
    const ctx = gsap.context(() => {
      runPanelSwap(panelContainerRef.current, { y: 10, duration: 0.28 });
      runStaggerEntrance(panelContainerRef.current, '.founder-stagger', {
        y: 14,
        duration: 0.42,
        stagger: 0.055,
      });
    }, panelContainerRef);
    return () => ctx.revert();
  }, [activeTab]);

  // 4. Pitch showcase / full brief & multi-pitch swap
  const hasMountedPitchViewRef = useRef(false);
  useEffect(() => {
    if (!hasMountedPitchViewRef.current) {
      hasMountedPitchViewRef.current = true;
      return;
    }
    if (activeTab !== 'overview') return;
    const ctx = gsap.context(() => {
      runPanelSwap(pitchBodyRef.current, { y: 8, duration: 0.26 });
    }, pitchBodyRef);
    return () => ctx.revert();
  }, [pitchViewMode, activePitchIndex, activeTab]);

  // 5. Schedule list stagger when switching mode / calendar view / date
  useEffect(() => {
    if (activeTab !== 'schedule') return;
    const ctx = gsap.context(() => {
      runStaggerEntrance(scheduleListRef.current, '.founder-call-row', {
        y: 10,
        duration: 0.32,
        stagger: 0.03,
      });
    }, scheduleListRef);
    return () => ctx.revert();
  }, [activeTab, scheduleMode, calendarView, selectedDate]);

  // 6. Inline notice entrance
  useEffect(() => {
    if (!dashboardNotice || !dashboardNoticeRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      dashboardNoticeRef.current,
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }, [dashboardNotice]);

  useEffect(() => {
    if (!meetingNotice || !meetingNoticeRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      meetingNoticeRef.current,
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }, [meetingNotice]);

  // 7. Crisp modal open motion
  const animateModalIn = (wrapper: HTMLDivElement | null) => {
    if (!wrapper || prefersReducedMotion()) return;
    const dialog = wrapper.querySelector('[data-modal-card]');
    gsap.fromTo(
      wrapper,
      { opacity: 0 },
      { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' }
    );
    if (dialog) {
      gsap.fromTo(
        dialog,
        { opacity: 0, scale: 0.96, y: 12 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.28,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }
  };

  useEffect(() => {
    if (isMeetingModalOpen) animateModalIn(meetingModalRef.current);
  }, [isMeetingModalOpen]);

  useEffect(() => {
    if (isConfirmingDeleteMeeting) animateModalIn(deleteMeetingModalRef.current);
  }, [isConfirmingDeleteMeeting]);

  useEffect(() => {
    if (pitchIndexToDelete !== null) animateModalIn(deletePitchModalRef.current);
  }, [pitchIndexToDelete]);

  useEffect(() => {
    if (showProUpgradeModal) animateModalIn(proModalRef.current);
  }, [showProUpgradeModal]);

  return (
    <div ref={dashboardRootRef} className="founder-console flex flex-col h-[100dvh] w-full relative text-zinc-900 dark:text-zinc-100 overflow-hidden bg-[#F6F6F7] dark:bg-[#09090B] transition-colors duration-200">
      {/* Pull to refresh indicator */}
      <div
        className={`fixed inset-x-0 top-16 flex items-center justify-center pointer-events-none z-50 transition-opacity duration-200 ${
          isRefreshing || isPulling ? 'opacity-100' : 'opacity-0'
        }`}
        style={isPulling && !isRefreshing ? { transform: `translateY(${Math.min(pullDistance * 0.3, 28)}px)` } : undefined}
      >
        <div className="w-8 h-8 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-center">
          <Loader2 size={15} className={`text-zinc-700 dark:text-zinc-200 ${isRefreshing ? 'animate-spin' : ''}`} />
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={
          isPulling && pullDistance > 0
            ? { transform: `translateY(${pullDistance}px)`, transition: 'none' }
            : undefined
        }
        className="w-full flex-1 overflow-y-auto overscroll-y-contain custom-scrollbar pb-28 lg:pb-12 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-[1200px] mx-auto pt-6 sm:pt-8 space-y-6">
          {/* Greeting Header & Primary Actions */}
          <div className="founder-hero-item flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white leading-tight truncate">
                {greetingLabel}
                {founderFirstName ? `, ${founderFirstName}` : ''}
              </h1>
              <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-1 admin-num">
                {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                {pitches.length > 0 && ` · ${pitches.length} ${pitches.length === 1 ? 'pitch' : 'pitches'} live`}
                {upcomingMeetingsList.length > 0 &&
                  ` · ${upcomingMeetingsList.length} upcoming ${upcomingMeetingsList.length === 1 ? 'call' : 'calls'}`}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {myStartup && (
                <button
                  type="button"
                  onClick={handleSharePitch}
                  className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Share2 size={13} />
                  <span>Share Brief</span>
                </button>
              )}
              {onNavigateToMessages && (
                <button
                  type="button"
                  onClick={onNavigateToMessages}
                  className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100/80 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageSquare size={13} />
                  <span>Inbox</span>
                  {unreadMessagesTotal > 0 && (
                    <span className="admin-num font-semibold text-amber-600 dark:text-amber-400">
                      {unreadMessagesTotal}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenAddMeeting}
                className="h-9 px-3.5 rounded-xl bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus size={14} />
                <span>Schedule Call</span>
              </button>
            </div>
          </div>

          {/* Inline Notification */}
          {dashboardNotice && (
            <div
              ref={dashboardNoticeRef}
              className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                dashboardNotice.type === 'warning'
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200'
                  : dashboardNotice.type === 'info'
                    ? 'bg-white dark:bg-[#101013] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span>{dashboardNotice.text}</span>
              <button
                type="button"
                onClick={() => setDashboardNotice(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="Dismiss"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* Calm Underline Navigation Tabs */}
          <div
            ref={tabBarRef}
            className="founder-hero-item relative border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center gap-6 overflow-x-auto no-scrollbar"
          >
            {([
              { id: 'overview', label: 'Overview' },
              {
                id: 'schedule',
                label: upcomingMeetingsList.length > 0 ? `Schedule (${upcomingMeetingsList.length})` : 'Schedule',
              },
              { id: 'tools', label: 'Raise Tools' },
            ] as const).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabBtnRefs.current[tab.id] = el;
                  }}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-3 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 admin-num ${
                    isActive
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <span
              ref={tabIndicatorRef}
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-[2px] bg-zinc-950 dark:bg-[#EAB308] rounded-full opacity-0 pointer-events-none"
            />
          </div>

          <div ref={panelContainerRef}>
          {/* =========================================================
              TAB 1: OVERVIEW
              ========================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <FounderKpiStrip
                pitchCount={pitches.length}
                maxAllowedPitches={maxAllowedPitches}
                planLabel={userProfile?.plan === 'pro' ? 'Pro plan' : 'Free plan'}
                readinessCompleted={readinessCompleted}
                readinessTotal={readinessItems.length}
                askAmount={myStartup?.askAmount}
                valuationCap={myStartup?.valuationCap}
                chatCount={chats.length}
                unreadTotal={unreadMessagesTotal}
                followerCount={followerCount}
                upcomingCallsCount={upcomingMeetingsList.length}
                nextMeeting={nextMeeting}
                onOpenSchedule={() => setActiveTab('schedule')}
                onOpenMessages={onNavigateToMessages}
              />

              {nextMeeting && (
                <div className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Calendar size={16} className="text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-zinc-950 dark:text-white truncate">
                        Next call: {nextMeeting.title}
                        <span className="text-zinc-400 dark:text-zinc-500 font-normal">
                          {nextMeeting.guestName ? ` · with ${nextMeeting.guestName}` : ''}
                        </span>
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 admin-num">
                        {new Date(nextMeeting.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · {formatShortTime(new Date(nextMeeting.date))} · {formatTimeUntil(new Date(nextMeeting.date).getTime(), now.getTime())}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {safeHttpUrl(nextMeeting.meetingLink) && (
                      <a
                        href={safeHttpUrl(nextMeeting.meetingLink) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-lg bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <span>Join</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('schedule')}
                      className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View schedule
                    </button>
                  </div>
                </div>
              )}

              {/* Active Pitch Card */}
              <div className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 overflow-hidden flex flex-col">
                {/* Pitch Header */}
                <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                    {pitches.length > 0 ? (
                      pitches.map((pitch, idx) => (
                        <button
                          key={pitch.id || idx}
                          type="button"
                          onClick={() => setActivePitchIndex(idx)}
                          className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            activePitchIndex === idx
                              ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                          }`}
                        >
                          {getCompanyLogo(pitch.name || '', 'w-3.5 h-3.5')}
                          <span>{pitch.name || `Pitch ${idx + 1}`}</span>
                        </button>
                      ))
                    ) : (
                      <span className="text-[14px] font-semibold text-zinc-950 dark:text-white">
                        Your Pitch
                      </span>
                    )}

                    {pitches.length < 2 && (
                      <button
                        type="button"
                        onClick={handleAddPitchClick}
                        className="h-8 px-2.5 rounded-lg text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/70 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus size={13} />
                        <span>{pitches.length === 0 ? 'Add pitch' : userProfile?.plan === 'pro' ? 'Add 2nd pitch' : '2nd pitch (Pro)'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {pitches.length > 0 && (
                      <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setPitchViewMode('video')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            pitchViewMode === 'video'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                          }`}
                        >
                          Showcase
                        </button>
                        <button
                          type="button"
                          onClick={() => setPitchViewMode('details')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            pitchViewMode === 'details'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                          }`}
                        >
                          Full Brief
                        </button>
                      </div>
                    )}
                    {pitches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPitchIndexToDelete(activePitchIndex)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/25 transition-colors cursor-pointer"
                        title="Delete pitch"
                        aria-label="Delete pitch"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openPitchEditor()}
                      className="h-8 px-3 rounded-lg bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil size={12} />
                      <span>{pitches.length > 0 ? 'Edit' : 'Create'}</span>
                    </button>
                  </div>
                </div>

                {/* Pitch Body */}
                <div ref={pitchBodyRef}>
                {pitchViewMode === 'video' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    {/* Left: Theater Video Stage */}
                    <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-zinc-950 flex items-center justify-center overflow-hidden">
                      {myStartup?.videoUrl ? (
                        <video
                          src={myStartup.videoUrl}
                          className="w-full h-full max-h-[420px] object-cover"
                          controls
                          playsInline
                        />
                      ) : (
                        <div className="relative flex flex-col items-center justify-center text-center px-6 py-12 max-w-sm">
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.12),transparent_65%)] pointer-events-none" />
                          <div className="relative w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-[#EAB308] mb-4">
                            <Video size={21} />
                          </div>
                          <h4 className="relative text-[15px] font-semibold text-white">
                            {myStartup ? `Add a pitch video for ${myStartup.name}` : 'Record or upload your pitch'}
                          </h4>
                          <p className="relative text-xs text-zinc-400 leading-relaxed mt-1.5 mb-5">
                            A focused 60-second video introduces your team and product right inside the investor feed.
                          </p>
                          <button
                            type="button"
                            onClick={() => openPitchEditor()}
                            className="relative h-9 px-4 rounded-xl bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            {myStartup ? 'Upload Pitch Video' : 'Create First Pitch'}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Right: Live Venture Snapshot */}
                    <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l border-zinc-100 dark:border-zinc-800/80">
                      <div className="space-y-4">
                        <div>
                          <p className="text-xs text-zinc-400 dark:text-zinc-500">
                            {myStartup?.industry || 'Technology'} · {myStartup?.fundingStage || 'Early Stage'}
                          </p>
                          <h3 className="text-xl font-semibold text-zinc-950 dark:text-white mt-1 truncate">
                            {myStartup?.name || 'Untitled Venture'}
                          </h3>
                          <p className="text-[13.5px] text-zinc-600 dark:text-zinc-300 leading-relaxed mt-1.5 line-clamp-3">
                            {myStartup?.oneLiner || 'Add a sharp one-line hook describing who you serve and what problem you solve.'}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4 py-3.5 border-y border-zinc-100 dark:border-zinc-800/80">
                          <div>
                            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">Target Raise</p>
                            <p className="admin-num text-base font-semibold text-zinc-950 dark:text-white mt-0.5">
                              {formatCurrency(myStartup?.askAmount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">Valuation Cap</p>
                            <p className="admin-num text-base font-semibold text-zinc-950 dark:text-white mt-0.5">
                              {myStartup?.valuationCap ? formatCurrency(myStartup.valuationCap) : 'Not set'}
                            </p>
                          </div>
                        </div>

                        <p className="text-[13px] text-zinc-500 dark:text-zinc-400 leading-relaxed line-clamp-4">
                          {myStartup?.description || 'Open Edit to add your executive summary, key traction wins, and product links.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                        <div className="flex items-center gap-3 min-w-0">
                          {safeHttpUrl(myStartup?.websiteUrl) && (
                            <a
                              href={safeHttpUrl(myStartup?.websiteUrl) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors truncate"
                            >
                              <Globe size={13} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{myStartup!.websiteUrl!.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                            </a>
                          )}
                        </div>
                        {pitches.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPitchViewMode('details')}
                            className="text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>Full brief</span>
                            <ChevronRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                    <div className="p-5 sm:p-6 space-y-5 flex-1">
                      <div>
                        <p className="text-xs text-zinc-400 dark:text-zinc-500">
                          {myStartup?.industry || 'Technology'} · {myStartup?.fundingStage || 'Early Stage'}
                        </p>
                        <h3 className="text-xl font-semibold text-zinc-950 dark:text-white mt-1">
                          {myStartup?.name || 'Untitled Venture'}
                        </h3>
                        <p className="text-[13.5px] text-zinc-600 dark:text-zinc-300 leading-relaxed mt-1.5">
                          {myStartup?.oneLiner || 'Add a crisp one-line summary in the deck editor.'}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-zinc-100 dark:divide-zinc-800/80 py-3.5 border-y border-zinc-100 dark:border-zinc-800/80">
                        <div className="pr-3">
                          <p className="text-[11px] text-zinc-400">Target Raise</p>
                          <p className="admin-num text-sm font-semibold text-zinc-950 dark:text-white mt-0.5">
                            {formatCurrency(myStartup?.askAmount)}
                          </p>
                        </div>
                        <div className="px-3">
                          <p className="text-[11px] text-zinc-400">Valuation Cap</p>
                          <p className="admin-num text-sm font-semibold text-zinc-950 dark:text-white mt-0.5">
                            {myStartup?.valuationCap ? formatCurrency(myStartup.valuationCap) : 'Not set'}
                          </p>
                        </div>
                        <div className="pl-3 min-w-0">
                          <p className="text-[11px] text-zinc-400">Founder</p>
                          <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate mt-0.5">
                            {userProfile?.name || 'Founder'}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">Executive Summary</p>
                        <p className="text-[13px] text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                          {myStartup?.description || 'Describe the problem, solution, and traction milestones in the deck editor.'}
                        </p>
                      </div>

                      {(safeHttpUrl(myStartup?.websiteUrl) ||
                        safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url)) && (
                        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                          {safeHttpUrl(myStartup?.websiteUrl) && (
                            <a
                              href={safeHttpUrl(myStartup?.websiteUrl) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors"
                            >
                              <Globe size={13} className="text-zinc-400" />
                              <span>{myStartup!.websiteUrl!.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                              <ExternalLink size={11} className="opacity-60" />
                            </a>
                          )}
                          {safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url) && (
                            <a
                              href={safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors"
                            >
                              <span>Pitch / Social link</span>
                              <ExternalLink size={11} className="opacity-60" />
                            </a>
                          )}
                        </div>
                      )}

                      {myStartup?.wins && myStartup.wins.length > 0 && (
                        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Traction Milestones</p>
                          <ul className="space-y-1.5 text-[13px] text-zinc-700 dark:text-zinc-300">
                            {myStartup.wins.map((win, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-[#EAB308] leading-5">•</span>
                                <span className="leading-snug">{win}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Secondary 2-Column Split: Readiness & Follow-ups */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                <FounderReadinessCard
                  items={readinessItems}
                  hasPitch={Boolean(myStartup)}
                  onEditPitch={() => openPitchEditor()}
                />
                <FounderTasksCard storageKey={userKey} />
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 2: SCHEDULE
              ========================================================= */}
          {activeTab === 'schedule' && (
            <div className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
                <div>
                  <h2 className="text-[16px] font-semibold text-zinc-950 dark:text-white leading-tight">
                    Investor Schedule
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 admin-num">
                    {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setScheduleMode('upcoming')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap admin-num ${
                        scheduleMode === 'upcoming'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Upcoming{upcomingMeetingsList.length > 0 ? ` (${upcomingMeetingsList.length})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleMode('day')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        scheduleMode === 'day'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                      }`}
                    >
                      Calendar
                    </button>
                  </div>

                  {scheduleMode === 'day' && (
                    <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg">
                      {(['Weekly', 'Monthly'] as const).map((view) => (
                        <button
                          key={view}
                          type="button"
                          onClick={() => setCalendarView(view)}
                          className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            calendarView === view
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                              : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                          }`}
                        >
                          {view}
                        </button>
                      ))}
                    </div>
                  )}

                  {scheduleMode === 'day' && !isSelectedToday && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(new Date())}
                      className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                </div>
              </div>

              {meetingNotice && (
                <div
                  ref={meetingNoticeRef}
                  className={`mt-4 px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                    meetingNotice.type === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <span>{meetingNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setMeetingNotice(null)}
                    className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {scheduleMode === 'day' && (
                <div className="py-5 border-b border-zinc-100 dark:border-zinc-800/80">
                  {calendarView === 'Weekly' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous week"
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() - 7);
                          setSelectedDate(d);
                        }}
                        className="w-9 h-14 flex items-center justify-center rounded-xl border border-zinc-200/80 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <div className="grid grid-cols-7 gap-1.5 flex-1 min-w-0">
                        {calendarDates.map((d, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setSelectedDate(d.fullDate)}
                            className={`flex flex-col items-center justify-center h-14 rounded-xl border transition-colors cursor-pointer ${
                              d.active
                                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white'
                                : d.isToday
                                  ? 'border-amber-400/70 bg-amber-50/50 dark:bg-amber-950/20 text-zinc-950 dark:text-white'
                                  : 'border-zinc-200/60 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                            }`}
                          >
                            <span className={`text-[10px] font-medium ${d.active ? 'opacity-70' : 'text-zinc-400'}`}>
                              {d.day}
                            </span>
                            <span className="admin-num text-sm font-semibold mt-0.5">{d.date}</span>
                            {d.eventCount > 0 && (
                              <span className={`w-1 h-1 rounded-full mt-0.5 ${d.active ? 'bg-[#EAB308]' : 'bg-amber-500'}`} />
                            )}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        aria-label="Next week"
                        onClick={() => {
                          const d = new Date(selectedDate);
                          d.setDate(d.getDate() + 7);
                          setSelectedDate(d);
                        }}
                        className="w-9 h-14 flex items-center justify-center rounded-xl border border-zinc-200/80 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-3 px-1">
                        <h4 className="text-xs font-semibold text-zinc-900 dark:text-white">
                          {selectedDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                        </h4>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(selectedDate);
                              d.setDate(1);
                              d.setMonth(d.getMonth() - 1);
                              setSelectedDate(d);
                            }}
                            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(selectedDate);
                              d.setDate(1);
                              d.setMonth(d.getMonth() + 1);
                              setSelectedDate(d);
                            }}
                            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-7 gap-y-1.5 text-center">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                          <span key={`${d}-${i}`} className="text-[11px] font-medium text-zinc-400 mb-1">
                            {d}
                          </span>
                        ))}
                        {monthData.emptySlots.map((_, i) => (
                          <div key={`empty-${i}`} className="h-8" />
                        ))}
                        {monthData.days.map((day) => {
                          const isSelected =
                            day === selectedDate.getDate() &&
                            monthData.month === selectedDate.getMonth() &&
                            monthData.year === selectedDate.getFullYear();
                          const isDayToday =
                            day === now.getDate() &&
                            monthData.month === now.getMonth() &&
                            monthData.year === now.getFullYear();
                          const hasEvent = hasEventOnDay(day, monthData.month, monthData.year);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setSelectedDate(new Date(monthData.year, monthData.month, day))}
                              className="flex flex-col items-center justify-center h-8 cursor-pointer"
                            >
                              <span
                                className={`admin-num w-7 h-7 flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                                  isSelected
                                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                    : isDayToday
                                      ? 'border border-amber-400/70 text-amber-700 dark:text-amber-300'
                                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {day}
                              </span>
                              {hasEvent && <span className="w-1 h-1 rounded-full bg-amber-500 mt-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Calls List */}
              <div className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {scheduleMode === 'upcoming'
                      ? 'All upcoming investor calls'
                      : `Calls on ${selectedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddMeeting}
                    className="text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>New call</span>
                  </button>
                </div>

                {(scheduleMode === 'upcoming' ? upcomingMeetingsList : filteredMeetings).length > 0 ? (
                  <div ref={scheduleListRef} className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                    {(scheduleMode === 'upcoming' ? upcomingMeetingsList : filteredMeetings).map((m) => {
                      const start = new Date(m.date);
                      const durationMins = Number(m.duration) > 0 ? Number(m.duration) : 30;
                      const startMs = start.getTime();
                      const nowMs = now.getTime();
                      const isLive = nowMs >= startMs && nowMs < startMs + durationMins * 60000 && m.status !== 'completed';
                      const isPast = nowMs >= startMs + durationMins * 60000 || m.status === 'completed';

                      return (
                        <div
                          key={m.id}
                          onClick={() => handleOpenEditMeeting(m)}
                          className={`founder-call-row py-3.5 flex items-center justify-between gap-4 cursor-pointer hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 -mx-2 px-2 rounded-xl transition-colors ${
                            isPast ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="min-w-[84px] shrink-0 admin-num">
                              <p className="text-[13px] font-semibold text-zinc-950 dark:text-white leading-tight">
                                {scheduleMode === 'upcoming'
                                  ? start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                                  : formatShortTime(start)}
                              </p>
                              <p className="text-[11px] text-zinc-400 mt-0.5">
                                {scheduleMode === 'upcoming' ? formatShortTime(start) : `${durationMins} min`}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 min-w-0">
                                <p className={`text-[13.5px] font-medium truncate ${isPast ? 'line-through text-zinc-500' : 'text-zinc-950 dark:text-white'}`}>
                                  {m.title}
                                </p>
                                {isLive && (
                                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                                    Live
                                  </span>
                                )}
                                {!isLive && !isPast && scheduleMode === 'upcoming' && (
                                  <span className="text-[11px] text-zinc-400 admin-num shrink-0">
                                    {formatTimeUntil(startMs, nowMs)}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                {m.guestName || 'Investor'} · {m.type || 'Video'} · {durationMins}m · {m.status}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {safeHttpUrl(m.meetingLink) && !isPast && (
                              <a
                                href={safeHttpUrl(m.meetingLink) || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="h-8 px-3 rounded-lg bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                              >
                                <span>Join</span>
                                <ExternalLink size={12} />
                              </a>
                            )}
                            <ChevronRight size={14} className="text-zinc-400" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-12 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
                    <Calendar size={22} className="text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      {scheduleMode === 'upcoming' ? 'No upcoming calls' : 'No calls on this date'}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      Schedule an investor intro or diligence session anytime.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 3: RAISE TOOLS
              ========================================================= */}
          {activeTab === 'tools' && (
            <div className="space-y-6">
              <FounderRaiseCalculator
                calcRaise={calcRaise}
                calcPreMoney={calcPreMoney}
                calcMonthlyBurn={calcMonthlyBurn}
                onChangeRaise={setCalcRaise}
                onChangePreMoney={setCalcPreMoney}
                onChangeBurn={setCalcMonthlyBurn}
              />
              <div className="founder-stagger">
                <PitchSimulator />
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* User Profile Modal */}
      {selectedProfileId && (
        <UserProfileView userId={selectedProfileId} onClose={() => setSelectedProfileId(null)} />
      )}

      {/* Schedule / Edit Meeting Modal */}
      {isMeetingModalOpen && (
        <div ref={meetingModalRef} className="fixed inset-0 z-[100] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-modal-card className="relative w-full max-w-lg bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
              <div>
                <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                  {meetingForm.id ? 'Edit Investor Call' : 'Schedule Investor Call'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Manage partner intros and diligence sessions
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isSavingMeeting && setIsMeetingModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-4 space-y-4 overflow-y-auto custom-scrollbar">
              {meetingError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
                  {meetingError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Subject</label>
                <input
                  type="text"
                  value={meetingForm.title || ''}
                  onChange={(e) => setMeetingForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Seed Diligence Call"
                  className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Guest Name</label>
                  <input
                    type="text"
                    value={meetingForm.guestName || ''}
                    onChange={(e) => setMeetingForm((prev) => ({ ...prev, guestName: e.target.value }))}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Guest Email</label>
                  <input
                    type="email"
                    value={meetingForm.guestEmail || ''}
                    onChange={(e) => setMeetingForm((prev) => ({ ...prev, guestEmail: e.target.value }))}
                    placeholder="sarah@firm.com"
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Date</label>
                  <input
                    type="date"
                    value={(() => {
                      if (!meetingForm.date) return '';
                      const d = new Date(meetingForm.date);
                      if (isNaN(d.getTime())) return '';
                      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    })()}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const parsed = meetingForm.date ? new Date(meetingForm.date) : new Date();
                      const cur = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
                      const [yr, mn, dy] = e.target.value.split('-').map(Number);
                      setMeetingForm((prev) => ({
                        ...prev,
                        date: new Date(yr, mn - 1, dy, cur.getHours(), cur.getMinutes()).toISOString(),
                      }));
                    }}
                    className="admin-num w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Time</label>
                  <input
                    type="time"
                    value={(() => {
                      if (!meetingForm.date) return '';
                      const d = new Date(meetingForm.date);
                      if (isNaN(d.getTime())) return '';
                      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                    })()}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const parsed = meetingForm.date ? new Date(meetingForm.date) : new Date();
                      const cur = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
                      const [hh, mm] = e.target.value.split(':').map(Number);
                      setMeetingForm((prev) => ({
                        ...prev,
                        date: new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), hh, mm).toISOString(),
                      }));
                    }}
                    className="admin-num w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Duration</label>
                  <select
                    value={meetingForm.duration || 30}
                    onChange={(e) => setMeetingForm((prev) => ({ ...prev, duration: Number(e.target.value) }))}
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white focus:outline-none"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>60 min</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Format</label>
                  <select
                    value={meetingForm.type || 'Video'}
                    onChange={(e) => setMeetingForm((prev) => ({ ...prev, type: e.target.value as Meeting['type'] }))}
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white focus:outline-none"
                  >
                    <option value="Video">Video</option>
                    <option value="Phone">Phone</option>
                    <option value="In-Person">In-Person</option>
                  </select>
                </div>
                {meetingForm.id && (
                  <div className="space-y-1.5 col-span-2 sm:col-span-1">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Status</label>
                    <select
                      value={meetingForm.status || 'confirmed'}
                      onChange={(e) => setMeetingForm((prev) => ({ ...prev, status: e.target.value as Meeting['status'] }))}
                      className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white focus:outline-none"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Meeting Link</label>
                <input
                  type="text"
                  value={meetingForm.meetingLink || ''}
                  onChange={(e) => setMeetingForm((prev) => ({ ...prev, meetingLink: e.target.value }))}
                  placeholder="https://meet.google.com/..."
                  className="w-full h-10 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl px-3 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 flex gap-2.5">
              {meetingForm.id && (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDeleteMeeting(true)}
                  className="w-10 h-10 rounded-xl border border-red-200 dark:border-red-900/40 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/25 flex items-center justify-center cursor-pointer shrink-0"
                  title="Delete call"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveMeeting}
                disabled={isSavingMeeting || !meetingForm.title || !meetingForm.date}
                className="flex-1 h-10 bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 rounded-xl text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                {isSavingMeeting ? <Loader2 size={15} className="animate-spin" /> : <span>{meetingForm.id ? 'Save Changes' : 'Schedule Call'}</span>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Meeting */}
      {isConfirmingDeleteMeeting && (
        <div ref={deleteMeetingModalRef} className="fixed inset-0 z-[110] bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-modal-card className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-sm rounded-2xl p-6 shadow-2xl text-center">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">Cancel this call?</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 mb-5">
              This scheduled investor call will be removed permanently.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={confirmDeleteMeeting}
                disabled={isSavingMeeting}
                className="w-full h-10 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-xl cursor-pointer disabled:opacity-60"
              >
                {isSavingMeeting ? 'Cancelling...' : 'Yes, Cancel Call'}
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingDeleteMeeting(false)}
                disabled={isSavingMeeting}
                className="w-full h-10 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Keep Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Pitch */}
      {pitchIndexToDelete !== null && (
        <div ref={deletePitchModalRef} className="fixed inset-0 z-[110] bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-modal-card className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-sm rounded-2xl p-6 shadow-2xl text-center">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-white">Delete pitch?</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 mb-5">
              {pitches[pitchIndexToDelete]?.name ? `"${pitches[pitchIndexToDelete].name}"` : 'This pitch'} and its attached video will be removed permanently.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={confirmDeletePitch}
                disabled={isDeletingPitch}
                className="w-full h-10 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-xl cursor-pointer disabled:opacity-60"
              >
                {isDeletingPitch ? 'Deleting...' : 'Yes, Delete Pitch'}
              </button>
              <button
                type="button"
                onClick={() => setPitchIndexToDelete(null)}
                disabled={isDeletingPitch}
                className="w-full h-10 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pro Upgrade Modal */}
      {showProUpgradeModal && (
        <div ref={proModalRef} className="fixed inset-0 z-[120] bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div data-modal-card className="bg-white dark:bg-[#101013] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-md rounded-2xl p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowProUpgradeModal(false)}
              className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-2">Pro plan</p>
            <h3 className="text-lg font-semibold text-zinc-950 dark:text-white">
              Unlock a second pitch
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mt-2 mb-5">
              Free accounts include 1 active pitch. Upgrade to Pro to showcase up to 2 distinct ventures in the investor feed with dedicated videos and decks.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowProUpgradeModal(false);
                  if (onNavigateToSubscription) onNavigateToSubscription();
                  else if (onNavigateHome) onNavigateHome();
                }}
                className="flex-1 h-10 bg-[#EAB308] hover:bg-amber-400 text-zinc-950 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Upgrade to Pro
              </button>
              <button
                type="button"
                onClick={() => setShowProUpgradeModal(false)}
                className="h-10 px-4 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pitch Deck Editor Overlay */}
      {isEditingDeck && (
        <PitchEditor
          key={
            editingPitchIndex !== null
              ? pitches[editingPitchIndex]?.id || `pitch-${editingPitchIndex}`
              : myStartup?.id || `active-${activePitchIndex}`
          }
          startup={
            editingPitchIndex !== null
              ? editingPitchIndex < pitches.length
                ? pitches[editingPitchIndex]
                : null
              : pitches[activePitchIndex] || null
          }
          onSave={async (updated) => {
            const targetIdx = editingPitchIndex !== null ? editingPitchIndex : activePitchIndex;
            const updatedList = await StorageService.savePitch(updated, targetIdx);
            setPitches(updatedList);
            if (founderDashboardCache) {
              founderDashboardCache = { ...founderDashboardCache, userKey, pitches: updatedList, loaded: true };
            }
            setActivePitchIndex(targetIdx < updatedList.length ? targetIdx : 0);
            setIsEditingDeck(false);
            setEditingPitchIndex(null);
            showNotice('success', 'Pitch saved.');
          }}
          onCancel={() => {
            setIsEditingDeck(false);
            setEditingPitchIndex(null);
          }}
        />
      )}
    </div>
  );
});

export default FounderDashboard;
