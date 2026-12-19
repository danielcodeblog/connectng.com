import React, { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { StorageService } from '../services/storageService';
import { Startup, Meeting } from '../types';
import { IconWrapper } from './IconWrapper';
import gsap from 'gsap';
import { 
  UserGroup02Icon, Cancel01Icon, PencilEdit02Icon, Loading03Icon, 
  ArrowRight01Icon, PlusSignIcon, ArrowLeft01Icon, Delete02Icon, Video01Icon, 
  Calendar01Icon, Clock01Icon, UserIcon, Mail01Icon, Link01Icon, LinkSquare01Icon,
} from 'hugeicons-react';
import { 
  Check, ExternalLink, Target, Sparkles, TrendingUp, 
  DollarSign, Layers, Play, Video, FileText, CalendarCheck, ShieldCheck,
  Globe, Award
} from 'lucide-react';
import UserProfileView from './UserProfileView';
import { PitchEditor } from './PitchEditor';
import { PitchSimulator } from './PitchSimulator';
import { getCompanyLogo } from './CompanyLogos';
import { safeHttpUrl } from '../lib/urlSafety';
import {
  addDaysToDayKey,
  formatClockWithZone,
  formatDayKeyHeader,
  formatShortTimeInZone,
  getDayKeyInTimeZone,
  getSavedTimeZone,
  getTimeZoneOptions,
  getWeekdayOfDayKey,
  getZonedDateParts,
  parseDayKey,
  saveTimeZone,
  zonedWallTimeToDate,
} from '../lib/timezone';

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
  loaded: boolean;
} | null = null;

export const clearFounderDashboardCache = () => {
  founderDashboardCache = null;
};

const FounderDashboard: React.FC<FounderDashboardProps> = React.memo(({ 
  userProfile, 
  onConnect, 
  onEditStateChange, 
  onPostCreationStateChange, 
  onMeetingModalStateChange, 
  isEditingDeck, 
  onNavigateHome, 
  onNavigateToSubscription 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (containerRef.current) {
        gsap.fromTo(containerRef.current.children, 
            { opacity: 0, y: 30 },
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power3.out" }
        );
    }
  }, []);
  const userKey = (userProfile?.email || '').trim().toLowerCase() || '__default__';
  const hasCachedDashboard = Boolean(
    founderDashboardCache &&
    founderDashboardCache.loaded &&
    (founderDashboardCache.userKey === userKey || userKey === '__default__')
  );

  // Real Data State - Multi-pitch support
  const [pitches, setPitches] = useState<Startup[]>(() => (hasCachedDashboard && founderDashboardCache ? founderDashboardCache.pitches : []));
  const [activePitchIndex, setActivePitchIndex] = useState<number>(0);
  const [editingPitchIndex, setEditingPitchIndex] = useState<number | null>(null);
  const [showProUpgradeModal, setShowProUpgradeModal] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pitchViewMode, setPitchViewMode] = useState<'video' | 'details'>('video');
  
  const myStartup = pitches[activePitchIndex] || null;
  
  // Pull to Refresh State
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const startTouchY = useRef(0);
  const PULL_THRESHOLD = 80;

  // Calendar State
  const [meetings, setMeetings] = useState<Meeting[]>(() => (hasCachedDashboard && founderDashboardCache ? founderDashboardCache.meetings : []));
  const [calendarView, setCalendarView] = useState<'Weekly' | 'Monthly'>('Weekly');
  const [timeZone, setTimeZone] = useState<string>(() => getSavedTimeZone());
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => getDayKeyInTimeZone(new Date(), getSavedTimeZone()));

  const timeZoneOptions = useMemo(() => getTimeZoneOptions(timeZone, now), [timeZone, now]);

  const handleTimeZoneChange = (nextTz: string) => {
    setTimeZone(nextTz);
    saveTimeZone(nextTz);
  };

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
    };
  }, []);
  
  // Modal States
  const [isMeetingModalOpen, setIsMeetingModalOpen] = useState(false);
  const [isConfirmingDeleteMeeting, setIsConfirmingDeleteMeeting] = useState(false);
  const [isSavingMeeting, setIsSavingMeeting] = useState(false);
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [meetingNotice, setMeetingNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    if (onMeetingModalStateChange) onMeetingModalStateChange(isMeetingModalOpen);
  }, [isMeetingModalOpen, onMeetingModalStateChange]);
  
  const [meetingForm, setMeetingForm] = useState<Partial<Meeting>>({});
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  const setIsEditingDeck = (isEditing: boolean) => {
    if (onEditStateChange) onEditStateChange(isEditing);
  };

  useEffect(() => {
    if (
      founderDashboardCache?.loaded &&
      (founderDashboardCache.userKey === userKey || founderDashboardCache.userKey === '__default__' || userKey === '__default__')
    ) {
      if (userKey !== '__default__' && founderDashboardCache.userKey === '__default__') {
        founderDashboardCache.userKey = userKey;
      }
      setPitches(founderDashboardCache.pitches);
      setMeetings(founderDashboardCache.meetings);
      return;
    }
    refreshData();
  }, [userKey]);

  const refreshData = async () => {
    setIsRefreshing(true);
    const [list, msgs] = await Promise.all([
      StorageService.getMyPitches(),
      StorageService.getMeetings()
    ]);
    founderDashboardCache = { userKey, pitches: list, meetings: msgs, loaded: true };
    setPitches(list);
    setMeetings(msgs);
    if (activePitchIndex >= list.length && list.length > 0) {
      setActivePitchIndex(list.length - 1);
    }
    setIsRefreshing(false);
  };

  const loadStartupData = async () => {
    const list = await StorageService.getMyPitches();
    setPitches(list);
    if (founderDashboardCache) {
      founderDashboardCache = { ...founderDashboardCache, userKey, pitches: list, loaded: true };
    } else {
      founderDashboardCache = { userKey, pitches: list, meetings, loaded: true };
    }
    if (activePitchIndex >= list.length && list.length > 0) {
      setActivePitchIndex(list.length - 1);
    }
  };

  const handleAddPitchClick = () => {
    const isPro = userProfile?.plan === 'pro';
    const maxAllowed = isPro ? 2 : 1;

    if (pitches.length >= maxAllowed) {
      if (!isPro) {
        setShowProUpgradeModal(true);
      } else {
        alert("Maximum 2 pitches allowed on Pro plan.");
      }
      return;
    }

    setEditingPitchIndex(pitches.length);
    setIsEditingDeck(true);
  };

  const handleDeletePitchClick = async (idxToDelete: number) => {
    const updatedList = await StorageService.deletePitch(idxToDelete);
    setPitches(updatedList);
    if (founderDashboardCache) {
      founderDashboardCache = { ...founderDashboardCache, userKey, pitches: updatedList, loaded: true };
    }
    setActivePitchIndex(0);
  };

  const loadMeetings = async () => {
    const msgs = await StorageService.getMeetings();
    setMeetings(msgs);
    if (founderDashboardCache) {
      founderDashboardCache = { ...founderDashboardCache, userKey, meetings: msgs, loaded: true };
    } else {
      founderDashboardCache = { userKey, pitches, meetings: msgs, loaded: true };
    }
  };

  // --- Calendar Logic ---
  const todayDayKey = useMemo(() => getDayKeyInTimeZone(now, timeZone), [now, timeZone]);
  const isSelectedToday = selectedDayKey === todayDayKey;
  const selectedDayParts = useMemo(() => parseDayKey(selectedDayKey), [selectedDayKey]);

  const makeDayKey = (year: number, month: number, day: number) =>
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const hasEventOnDay = (day: number, monthIndex0: number, year: number) => {
    const targetKey = makeDayKey(year, monthIndex0 + 1, day);
    return meetings.some(m => {
      const d = new Date(m.date);
      return !Number.isNaN(d.getTime()) && getDayKeyInTimeZone(d, timeZone) === targetKey;
    });
  };

  const formatShortTime = (date: Date) => formatShortTimeInZone(date, timeZone);

  const formatTimeUntil = (targetMs: number, currentMs: number) => {
    const diffMins = Math.max(1, Math.round((targetMs - currentMs) / 60000));
    if (diffMins < 60) return `in ${diffMins}m`;
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return mins > 0 ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  };

  const filteredMeetings = useMemo(() => {
    return meetings
      .filter(m => {
        const mDate = new Date(m.date);
        return !Number.isNaN(mDate.getTime()) && getDayKeyInTimeZone(mDate, timeZone) === selectedDayKey;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [meetings, selectedDayKey, timeZone]);

  const calendarDates = useMemo(() => {
    const dates = [];
    const weekday = getWeekdayOfDayKey(selectedDayKey);
    const weekStartKey = addDaysToDayKey(selectedDayKey, -weekday);
    for (let i = 0; i < 7; i++) {
      const dayKey = addDaysToDayKey(weekStartKey, i);
      const { year, month, day } = parseDayKey(dayKey);
      const eventCount = meetings.filter(m => {
        const md = new Date(m.date);
        return !Number.isNaN(md.getTime()) && getDayKeyInTimeZone(md, timeZone) === dayKey;
      }).length;

      dates.push({
        day: formatDayKeyHeader(dayKey, { weekday: 'short' }),
        date: day,
        dayKey,
        ariaLabelDate: formatDayKeyHeader(dayKey, { weekday: 'long', month: 'short', day: 'numeric' }),
        eventCount,
        isToday: dayKey === todayDayKey,
        active: dayKey === selectedDayKey,
        year,
        month,
      });
    }
    return dates;
  }, [selectedDayKey, meetings, todayDayKey, timeZone]);

  const monthData = useMemo(() => {
    const year = selectedDayParts.year;
    const month = selectedDayParts.month - 1;
    const firstDayOfMonth = new Date(Date.UTC(year, month, 1, 12, 0, 0)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0, 12, 0, 0)).getUTCDate();
    
    const emptySlots = Array(firstDayOfMonth).fill(null);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    
    return { year, month, emptySlots, days };
  }, [selectedDayParts]);

  // --- Modal Handlers ---
  const handleOpenAddMeeting = () => {
    const currentNow = new Date();
    const nowParts = getZonedDateParts(currentNow, timeZone);
    const { year, month, day } = selectedDayParts;
    let defaultDate: Date;

    if (selectedDayKey === getDayKeyInTimeZone(currentNow, timeZone)) {
      let targetHour = nowParts.hour;
      let targetMinute = nowParts.minute < 30 ? 30 : 0;
      if (nowParts.minute >= 30) {
        targetHour += 1;
      }
      if (targetHour >= 24) {
        targetHour = 23;
        targetMinute = 30;
      }
      defaultDate = zonedWallTimeToDate(year, month, day, targetHour, targetMinute, timeZone);
    } else {
      defaultDate = zonedWallTimeToDate(year, month, day, 9, 0, timeZone);
    }

    setMeetingError(null);
    setMeetingForm({
      title: '',
      guestName: '',
      guestEmail: '',
      date: defaultDate.toISOString(),
      duration: 30,
      type: 'Video',
      status: 'confirmed',
      meetingLink: ''
    });
    setIsMeetingModalOpen(true);
  };

  const handleOpenEditMeeting = (m: Meeting) => {
    setMeetingError(null);
    const parsed = new Date(m.date);
    setMeetingForm({
      ...m,
      date: Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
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
        timeZone
      };
      const result = meetingForm.id
        ? await StorageService.updateMeeting(meetingForm.id, payload)
        : await StorageService.createMeeting(payload);
      await loadMeetings();
      setSelectedDayKey(getDayKeyInTimeZone(savedDate, timeZone));
      setIsMeetingModalOpen(false);
      if (result?.emailWarning) {
        setMeetingNotice({
          type: 'warning',
          text: `Call saved, but email invite could not be sent: ${result.emailWarning}`
        });
      } else {
        setMeetingNotice({
          type: 'success',
          text: meetingForm.id ? 'Call updated.' : 'Call scheduled.'
        });
      }
      setTimeout(() => setMeetingNotice(null), 6000);
    } catch (e: any) {
      console.error(e);
      setMeetingError(e?.message || 'Could not save meeting. Please check your connection and try again.');
    } finally {
      setIsSavingMeeting(false);
    }
  };

  const handleDeleteMeeting = async () => {
    if (!meetingForm.id) return;
    setMeetingError(null);
    setIsConfirmingDeleteMeeting(true);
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
      console.error(e);
      setIsConfirmingDeleteMeeting(false);
      setMeetingError(e?.message || 'Could not delete meeting. Please try again.');
    } finally {
      setIsSavingMeeting(false);
    }
  };

  // --- Pull to Refresh ---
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

  return (
    <div ref={containerRef} className="flex flex-col h-screen w-full relative font-sans text-zinc-900 dark:text-zinc-100 overflow-hidden bg-zinc-50/70 dark:bg-zinc-950">
      {/* Refined Ambient Glow Background */}
      <div className="absolute inset-0 pointer-events-none fixed overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[340px] bg-gradient-to-b from-amber-400/10 via-amber-400/5 to-transparent blur-3xl opacity-80" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-zinc-200/40 dark:bg-zinc-800/20 rounded-full blur-3xl pointer-events-none" />
      </div>

      <div className="relative z-10 flex flex-col h-full overflow-hidden">
        {/* Pull to refresh spinner */}
        <div className={`fixed inset-x-0 top-20 flex items-center justify-center pointer-events-none z-50 transition-all duration-200 ${isRefreshing || isPulling ? 'opacity-100' : 'opacity-0'}`} style={{ transform: isRefreshing ? 'none' : `translateY(${Math.min(pullDistance * 0.3, 30)}px)` }}>
          <div className="w-9 h-9 rounded-full bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl shadow-md border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center">
            <IconWrapper icon={Loading03Icon} size={16} className={`text-zinc-900 dark:text-white ${isRefreshing ? 'animate-spin-fast' : ''}`} />
          </div>
        </div>

        <div 
          ref={scrollContainerRef} 
          className="w-full flex-1 relative z-10 pb-36 px-4 sm:px-6 overflow-y-auto overscroll-behavior-y-contain custom-scrollbar"
          style={{ 
            transform: isPulling ? `translateY(${pullDistance}px)` : 'none', 
            transition: isPulling ? 'none' : 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)',
          }} 
          onTouchStart={handleTouchStart} 
          onTouchMove={handleTouchMove} 
          onTouchEnd={handleTouchEnd}
        >
          <div className="py-6 w-full space-y-6 sm:space-y-8 max-w-6xl mx-auto">
            {/* Pitch Showcase Card (With Multi-Pitch Tabs and Video/Details Toggle) */}
            <div className="w-full space-y-4">
              <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-xs border border-zinc-200/80 dark:border-zinc-800 overflow-hidden flex flex-col">
                {/* Pitch Card Top Controls */}
                <div className="p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/60 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50">
                  {/* Pitch Switcher Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0 pr-2">
                    {pitches.map((pitch, idx) => (
                      <button
                        key={pitch.id || idx}
                        onClick={() => setActivePitchIndex(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border shrink-0 ${
                          activePitchIndex === idx
                            ? "bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-xs"
                            : "bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/50"
                        }`}
                      >
                        {getCompanyLogo(pitch.name || '', "w-3.5 h-3.5")}
                        <span>{pitch.name || `Pitch #${idx + 1}`}</span>
                        {activePitchIndex === idx && (
                          <span className="ml-1 text-[9px] bg-amber-400 text-zinc-950 px-1 py-0.2 rounded font-extrabold uppercase">Live</span>
                        )}
                      </button>
                    ))}

                    {/* Add Pitch Button */}
                    {pitches.length < 2 && (
                      <button
                        onClick={handleAddPitchClick}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer shadow-xs active:scale-95 shrink-0"
                      >
                        <IconWrapper icon={PlusSignIcon} size={13} />
                        <span>Add Pitch</span>
                        {userProfile?.plan !== 'pro' && pitches.length >= 1 && (
                          <span className="ml-0.5 px-1 py-0.2 bg-zinc-950 text-white text-[8px] font-black rounded uppercase">PRO</span>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Right Actions: Edit Button */}
                  <div className="flex items-center gap-2 shrink-0">

                    {pitches.length > 0 && (
                      <button
                        onClick={() => handleDeletePitchClick(activePitchIndex)}
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-red-200 dark:hover:border-red-900/30"
                        title="Delete pitch"
                      >
                        <IconWrapper icon={Delete02Icon} size={15} />
                      </button>
                    )}

                    <button 
                      disabled={isRefreshing && pitches.length === 0}
                      onClick={() => {
                        setEditingPitchIndex(activePitchIndex);
                        setIsEditingDeck(true);
                      }}
                      className={`px-3.5 py-1.5 bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shadow-xs active:scale-95 ${isRefreshing && pitches.length === 0 ? 'opacity-50 pointer-events-none' : ''}`}
                      title={pitches.length > 0 ? "Edit Pitch Deck" : "Create Pitch Deck"}
                    >
                      <IconWrapper icon={PencilEdit02Icon} size={13} />
                      <span>{pitches.length > 0 ? 'Edit Deck' : 'Create Pitch'}</span>
                    </button>
                  </div>
                </div>

                {/* Pitch Body View */}
                {pitchViewMode === 'video' ? (
                  <div className="relative w-full h-80 sm:h-[520px] lg:h-[560px] bg-zinc-950 flex items-center justify-center overflow-hidden">
                    {myStartup && myStartup.videoUrl ? (
                      <div className="relative w-full h-full">
                        <video 
                          src={myStartup.videoUrl} 
                          className="w-full h-full object-cover" 
                          controls 
                          playsInline
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full py-16 text-center px-6 max-w-md mx-auto">
                        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400 mb-3 shadow-inner">
                          <Video className="w-6 h-6" />
                        </div>
                        <h4 className="text-base font-bold text-white mb-1">
                          {myStartup ? `No video attached for ${myStartup.name}` : "Create your first venture deck"}
                        </h4>
                        <p className="text-xs text-zinc-400 leading-relaxed mb-5">
                          Founders with a 60-second video receive 4x higher partner response rates. Upload a clip or refine your slide deck.
                        </p>
                        <button 
                          onClick={() => {
                            setEditingPitchIndex(activePitchIndex);
                            setIsEditingDeck(true);
                          }}
                          className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-2"
                        >
                          <PencilEdit02Icon size={14} />
                          <span>{myStartup ? "Add Video in Deck Editor" : "Create First Pitch"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Deck Details & Overview Mode */
                  <div className="p-6 sm:p-8 space-y-6 bg-white dark:bg-zinc-900">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <span>{myStartup?.industry || 'Technology'}</span>
                        <span>·</span>
                        <span>{myStartup?.fundingStage || 'Early Stage'}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white">
                        {myStartup?.name || 'Untitled Venture'}
                      </h3>
                      <p className="text-sm font-medium text-amber-600 dark:text-amber-400 leading-relaxed">
                        {myStartup?.oneLiner || 'No one-liner provided yet. Add a crisp hook in Deck Editor.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800">
                        <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Target Raise</span>
                        <span className="text-base font-bold text-zinc-950 dark:text-white">
                          {formatCurrency(myStartup?.askAmount)}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800">
                        <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Valuation Cap</span>
                        <span className="text-base font-bold text-zinc-950 dark:text-white">
                          {myStartup?.valuationCap ? formatCurrency(myStartup.valuationCap) : 'Not specified'}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800">
                        <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">Founder</span>
                        <span className="text-base font-bold text-zinc-950 dark:text-white truncate block">
                          {userProfile?.name || 'Founder'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Executive Summary</h5>
                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                        {myStartup?.description || 'No detailed description added. Open Edit Deck to describe the problem, solution, and traction milestones.'}
                      </p>
                    </div>

                    {/* Links Section */}
                    {(safeHttpUrl(myStartup?.websiteUrl) || safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url)) && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                        <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">Web & Links</h5>
                        <div className="flex flex-wrap gap-2">
                          {safeHttpUrl(myStartup?.websiteUrl) && (
                            <a
                              href={safeHttpUrl(myStartup?.websiteUrl) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 text-xs font-bold transition-colors"
                            >
                              <Globe size={13} className="text-amber-500" />
                              <span>{myStartup!.websiteUrl!.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
                              <ExternalLink size={11} className="opacity-60" />
                            </a>
                          )}
                          {safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url) && (
                            <a
                              href={safeHttpUrl(myStartup?.socialMediaUrl || myStartup?.social_media_url) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40 text-xs font-bold transition-colors"
                            >
                              <span>🌐 Pitch / Social Link</span>
                              <ExternalLink size={11} className="opacity-60" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Traction Wins Section */}
                    {myStartup?.wins && myStartup.wins.length > 0 && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                          <Award size={14} className="text-amber-500" />
                          <span>Traction Wins & Milestones</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {myStartup.wins.map((win, idx) => (
                            <div 
                              key={idx}
                              className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/40 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                              <span className="leading-snug">{win}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {myStartup?.tags && myStartup.tags.length > 0 && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap gap-2">
                        {myStartup.tags.map((tag, i) => (
                          <span key={i} className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="w-full">
              <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 sm:p-7 shadow-xs border border-zinc-200/70 dark:border-zinc-800 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-400/10 text-amber-500 flex items-center justify-center shrink-0">
                      <IconWrapper icon={Calendar01Icon} size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white leading-tight">
                        Schedule
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums leading-tight">
                          {formatClockWithZone(now, timeZone)}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700 text-[10px]">·</span>
                        <label htmlFor="schedule-timezone-select" className="sr-only">Schedule Timezone</label>
                        <select
                          id="schedule-timezone-select"
                          value={timeZone}
                          onChange={(e) => handleTimeZoneChange(e.target.value)}
                          aria-label="Schedule Timezone"
                          className="max-w-[180px] sm:max-w-[230px] bg-zinc-100/80 dark:bg-zinc-800/80 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700/70 rounded-lg px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-amber-400 cursor-pointer truncate"
                        >
                          {timeZoneOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 shrink-0">
                    {!isSelectedToday && (
                      <button
                        type="button"
                        onClick={() => setSelectedDayKey(getDayKeyInTimeZone(new Date(), timeZone))}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                      >
                        Today
                      </button>
                    )}
                    <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50">
                      <button 
                        type="button" 
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          calendarView === 'Weekly' ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs font-bold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`} 
                        onClick={() => setCalendarView('Weekly')}
                      >
                        Weekly
                      </button>
                      <button 
                        type="button" 
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          calendarView === 'Monthly' ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs font-bold' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`} 
                        onClick={() => setCalendarView('Monthly')}
                      >
                        Monthly
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mb-6">
                  {calendarView === 'Weekly' ? (
                    <div className="relative flex items-center w-full gap-1.5 sm:gap-2.5">
                      <button 
                        type="button" 
                        aria-label="Previous week"
                        onClick={() => setSelectedDayKey(prev => addDaysToDayKey(prev, -7))} 
                        className="w-8 sm:w-9 h-14 sm:h-16 flex items-center justify-center bg-zinc-100/90 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200/70 dark:border-zinc-700/60 rounded-2xl text-zinc-600 dark:text-zinc-300 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.97]"
                      >
                        <IconWrapper icon={ArrowLeft01Icon} size={15} />
                      </button>
                      <div className="grid grid-cols-7 gap-1 sm:gap-2 flex-1 min-w-0">
                        {calendarDates.map((d) => {
                          const hasEvent = d.eventCount > 0;
                          return (
                            <button
                              key={d.dayKey}
                              type="button"
                              aria-pressed={d.active}
                              aria-label={`${d.ariaLabelDate}${hasEvent ? `, ${d.eventCount} call${d.eventCount > 1 ? 's' : ''}` : ''}`}
                              title={hasEvent ? `${d.eventCount} call${d.eventCount > 1 ? 's' : ''} scheduled` : undefined}
                              onClick={() => setSelectedDayKey(d.dayKey)}
                              className={`group flex flex-col items-center justify-center h-14 sm:h-16 rounded-2xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.98] relative ${
                                d.active
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-zinc-950 dark:border-white shadow-sm'
                                  : d.isToday
                                    ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300/80 dark:border-amber-500/40 text-zinc-900 dark:text-white hover:bg-amber-100/70 dark:hover:bg-amber-950/40'
                                    : 'bg-zinc-50/80 dark:bg-zinc-800/45 border-zinc-200/70 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                              }`}
                            >
                              <span className={`text-[10px] font-semibold uppercase tracking-wider leading-none mb-1.5 transition-colors ${
                                d.active
                                  ? 'text-zinc-300 dark:text-zinc-600'
                                  : d.isToday
                                    ? 'text-amber-700 dark:text-amber-400 font-bold'
                                    : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-600 dark:group-hover:text-zinc-300'
                              }`}>
                                {d.day}
                              </span>
                              <span className="text-sm sm:text-base font-bold tabular-nums leading-none">
                                {d.date}
                              </span>
                              <span className="h-1.5 mt-1.5 flex items-center justify-center gap-0.5">
                                {hasEvent ? (
                                  <span className={`h-1 rounded-full transition-colors ${
                                    d.eventCount > 1 ? 'w-3' : 'w-1.5'
                                  } ${d.active ? 'bg-amber-400 dark:bg-amber-500' : 'bg-amber-500'}`} />
                                ) : d.isToday ? (
                                  <span className={`w-1 h-1 rounded-full ${
                                    d.active ? 'bg-white/60 dark:bg-zinc-950/50' : 'bg-amber-500/70'
                                  }`} />
                                ) : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <button 
                        type="button" 
                        aria-label="Next week"
                        onClick={() => setSelectedDayKey(prev => addDaysToDayKey(prev, 7))} 
                        className="w-8 sm:w-9 h-14 sm:h-16 flex items-center justify-center bg-zinc-100/90 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-200/70 dark:border-zinc-700/60 rounded-2xl text-zinc-600 dark:text-zinc-300 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.97]"
                      >
                        <IconWrapper icon={ArrowRight01Icon} size={15} />
                      </button>
                    </div>
                  ) : (
                    <div className="animate-in fade-in duration-300">
                      <div className="flex items-center justify-between mb-3 px-1">
                        <h4 className="text-xs font-bold text-zinc-900 dark:text-white">
                          {formatDayKeyHeader(selectedDayKey, { month: 'long', year: 'numeric' })}
                        </h4>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(Date.UTC(monthData.year, monthData.month - 1, 1, 12, 0, 0));
                              setSelectedDayKey(makeDayKey(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
                            }}
                            className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                          >
                            <IconWrapper icon={ArrowLeft01Icon} size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(Date.UTC(monthData.year, monthData.month + 1, 1, 12, 0, 0));
                              setSelectedDayKey(makeDayKey(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
                            }}
                            className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                          >
                            <IconWrapper icon={ArrowRight01Icon} size={13} />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-7 gap-y-1.5 text-center">
                        {['S','M','T','W','T','F','S'].map((d, i) => (
                          <span key={`${d}-${i}`} className="text-[10px] font-bold text-zinc-400 mb-1 uppercase">{d}</span>
                        ))}
                        {monthData.emptySlots.map((_, i) => <div key={`empty-${i}`} className="h-7" />)}
                        {monthData.days.map((day) => {
                          const cellKey = makeDayKey(monthData.year, monthData.month + 1, day);
                          const isSelected = cellKey === selectedDayKey;
                          const isDayToday = cellKey === todayDayKey;
                          const hasEvent = hasEventOnDay(day, monthData.month, monthData.year);
                          return (
                            <div 
                              key={day} 
                              onClick={() => setSelectedDayKey(cellKey)} 
                              className="flex flex-col items-center justify-center cursor-pointer h-7 relative"
                            >
                              <div className={`w-6 h-6 flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                                isSelected
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                                  : isDayToday
                                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-300/80 dark:border-amber-500/40'
                                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                              }`}>
                                {day}
                              </div>
                              {hasEvent && <div className={`w-1 h-1 rounded-full absolute bottom-0 ${isSelected ? 'bg-amber-400' : 'bg-amber-500'}`} />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between px-1 mb-2">
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400">
                      Calls for {formatDayKeyHeader(selectedDayKey, { month: 'short', day: 'numeric' })}
                    </span>
                    <button 
                      onClick={handleOpenAddMeeting}
                      className="px-3 py-1.5 flex items-center gap-1.5 bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold rounded-xl hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-all active:scale-95 shadow-2xs cursor-pointer"
                    >
                      <IconWrapper icon={PlusSignIcon} size={13} />
                      <span>Schedule Call</span>
                    </button>
                  </div>

                  {meetingNotice && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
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
                        aria-label="Dismiss notice"
                      >
                        <IconWrapper icon={Cancel01Icon} size={13} />
                      </button>
                    </div>
                  )}
                  
                  {filteredMeetings.length > 0 ? (() => {
                    const nowMs = now.getTime();
                    const firstUpcomingIdx = isSelectedToday
                      ? filteredMeetings.findIndex(item => {
                          const s = new Date(item.date).getTime();
                          const dur = Number(item.duration) > 0 ? Number(item.duration) : 30;
                          return s + dur * 60000 > nowMs;
                        })
                      : -1;
                    const showDividerBefore = isSelectedToday && firstUpcomingIdx > 0 && new Date(filteredMeetings[firstUpcomingIdx].date).getTime() > nowMs;
                    const showDividerAtEnd = isSelectedToday && firstUpcomingIdx === -1;

                    return (
                      <>
                        {filteredMeetings.map((m, idx) => {
                          const start = new Date(m.date);
                          const durationMins = Number(m.duration) > 0 ? Number(m.duration) : 30;
                          const end = new Date(start.getTime() + durationMins * 60000);
                          const startMs = start.getTime();
                          const endMs = end.getTime();
                          const isLive = isSelectedToday && nowMs >= startMs && nowMs < endMs;
                          const isPast = isSelectedToday && nowMs >= endMs;
                          const isNextUp = isSelectedToday && idx === firstUpcomingIdx && startMs > nowMs;

                          return (
                            <React.Fragment key={m.id}>
                              {showDividerBefore && idx === firstUpcomingIdx && (
                                <div className="flex items-center gap-2 py-0.5 px-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                                  <div className="h-px flex-1 bg-amber-400/50" />
                                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                                    Now · {formatShortTime(now)}
                                  </span>
                                </div>
                              )}
                              <div 
                                onClick={() => handleOpenEditMeeting(m)} 
                                className={`group relative flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer shadow-2xs ${
                                  isLive
                                    ? 'border-amber-400/80 dark:border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/25'
                                    : isPast
                                      ? 'border-zinc-200/50 dark:border-zinc-800/70 bg-zinc-50/30 dark:bg-zinc-900/40 opacity-65 hover:opacity-100'
                                      : 'border-zinc-200/60 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/40 hover:bg-zinc-100/80 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="min-w-[68px] shrink-0 text-xs font-mono font-bold text-zinc-900 dark:text-white leading-tight tabular-nums">
                                    <div>{formatShortTime(start)}</div>
                                    <div className="text-[10px] font-medium text-zinc-400 mt-0.5">
                                      {formatShortTime(end)}
                                    </div>
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <h5 className={`font-semibold text-xs sm:text-sm truncate ${isPast ? 'text-zinc-600 dark:text-zinc-400 line-through decoration-zinc-300 dark:decoration-zinc-700' : 'text-zinc-950 dark:text-white'}`}>
                                        {m.title}
                                      </h5>
                                      {isLive && (
                                        <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 shrink-0">
                                          Live
                                        </span>
                                      )}
                                      {isPast && (
                                        <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400 shrink-0">
                                          Done
                                        </span>
                                      )}
                                      {isNextUp && (
                                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                                          {formatTimeUntil(startMs, nowMs)}
                                        </span>
                                      )}
                                    </div>
                                    {m.guestName && (
                                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                                        with {m.guestName} {m.guestEmail ? `(${m.guestEmail})` : ''}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                  {safeHttpUrl(m.meetingLink) && !isPast && (
                                    <a
                                      href={safeHttpUrl(m.meetingLink) || '#'}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-[11px] rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
                                      title="Join room"
                                    >
                                      <span>Join</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                  <div className="text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    <IconWrapper icon={ArrowRight01Icon} size={14} />
                                  </div>
                                </div>
                              </div>
                            </React.Fragment>
                          );
                        })}
                        {showDividerAtEnd && (
                          <div className="flex items-center gap-2 py-0.5 px-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            <div className="h-px flex-1 bg-amber-400/50" />
                            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                              Now · {formatShortTime(now)}
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })() : (
                    <div className="flex flex-col items-center justify-center py-8 text-center bg-zinc-50/40 dark:bg-zinc-800/20 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800">
                      <IconWrapper icon={Calendar01Icon} size={20} className="text-zinc-300 dark:text-zinc-600 mb-1.5" />
                      <p className="text-xs font-medium text-zinc-500">No pitch calls scheduled for this date</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            

            {/* Separated Pitch Teleprompter Section */}
            <div className="w-full">
              <PitchSimulator />
            </div>

          </div>
        </div>

        {/* Modals outside scroll container */}
        {selectedProfileId && (
          <UserProfileView 
            userId={selectedProfileId} 
            onClose={() => setSelectedProfileId(null)} 
          />
        )}

        {/* Meeting Modal */}
        {isMeetingModalOpen && (
          <div className="fixed inset-0 z-[100] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header Section */}
              <div className="px-6 py-5 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center bg-white dark:bg-zinc-900">
                <div>
                  <h3 className="font-display font-bold text-lg sm:text-xl text-zinc-950 dark:text-white tracking-tight">
                    {meetingForm.id ? 'Edit Investor Call' : 'Schedule Investor Call'}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Manage partner meetings and diligence calls</p>
                </div>
                <button 
                  onClick={() => !isSavingMeeting && setIsMeetingModalOpen(false)}
                  className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <IconWrapper icon={Cancel01Icon} size={18} />
                </button>
              </div>

              {/* Form Section */}
              <div className="px-5 sm:px-6 py-4 space-y-4 overflow-y-auto custom-scrollbar">
                {meetingError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
                    {meetingError}
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Objective / Subject</label>
                  <input 
                    type="text" 
                    value={meetingForm.title || ''} 
                    onChange={(e) => setMeetingForm(prev => ({ ...prev, title: e.target.value }))} 
                    placeholder="e.g. Seed Diligence with Accel" 
                    className="w-full bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Guest Name</label>
                    <input 
                      type="text" 
                      value={meetingForm.guestName || ''} 
                      onChange={(e) => setMeetingForm(prev => ({ ...prev, guestName: e.target.value }))} 
                      placeholder="e.g. Sarah Jenkins" 
                      className="w-full bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 text-xs font-semibold text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Guest Email</label>
                    <input 
                      type="email" 
                      value={meetingForm.guestEmail || ''} 
                      onChange={(e) => setMeetingForm(prev => ({ ...prev, guestEmail: e.target.value }))} 
                      placeholder="sarah@accel.com" 
                      className="w-full bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 text-xs font-semibold text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Timezone</label>
                  <select
                    value={timeZone}
                    onChange={(e) => handleTimeZoneChange(e.target.value)}
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-400 transition-all shadow-2xs cursor-pointer"
                  >
                    {timeZoneOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Date</label>
                    <input 
                      type="date" 
                      value={(() => {
                        if (!meetingForm.date) return '';
                        const d = new Date(meetingForm.date);
                        if (isNaN(d.getTime())) return '';
                        return getDayKeyInTimeZone(d, timeZone);
                      })()} 
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          const parsedCurrent = meetingForm.date ? new Date(meetingForm.date) : new Date();
                          const currentD = Number.isNaN(parsedCurrent.getTime()) ? new Date() : parsedCurrent;
                          const curParts = getZonedDateParts(currentD, timeZone);
                          const [yr, mn, dy] = val.split('-').map(Number);
                          const newD = zonedWallTimeToDate(yr, mn, dy, curParts.hour, curParts.minute, timeZone);
                          setMeetingForm(prev => ({ ...prev, date: newD.toISOString() }));
                        }
                      }} 
                      className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Time</label>
                    <input 
                      type="time" 
                      value={(() => {
                        if (!meetingForm.date) return '';
                        const d = new Date(meetingForm.date);
                        if (isNaN(d.getTime())) return '';
                        const p = getZonedDateParts(d, timeZone);
                        const hours = String(p.hour).padStart(2, '0');
                        const minutes = String(p.minute).padStart(2, '0');
                        return `${hours}:${minutes}`;
                      })()} 
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          const parsedCurrent = meetingForm.date ? new Date(meetingForm.date) : new Date();
                          const currentD = Number.isNaN(parsedCurrent.getTime()) ? new Date() : parsedCurrent;
                          const curParts = getZonedDateParts(currentD, timeZone);
                          const [hours, minutes] = val.split(':').map(Number);
                          const newD = zonedWallTimeToDate(curParts.year, curParts.month, curParts.day, hours, minutes, timeZone);
                          setMeetingForm(prev => ({ ...prev, date: newD.toISOString() }));
                        }
                      }} 
                      className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider ml-1">Call Room / URL</label>
                  <input 
                    type="text" 
                    value={meetingForm.meetingLink || ''} 
                    onChange={(e) => setMeetingForm(prev => ({ ...prev, meetingLink: e.target.value }))} 
                    placeholder="https://meet.google.com/..." 
                    className="w-full h-10 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/80 rounded-xl px-3 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-400 transition-all shadow-2xs" 
                  />
                </div>
              </div>

              {/* Footer Section */}
              <div className="px-6 py-4 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 flex gap-3">
                {meetingForm.id && (
                  <button 
                    type="button"
                    onClick={handleDeleteMeeting} 
                    className="w-11 h-11 bg-white dark:bg-zinc-800 border border-red-200 dark:border-red-900/40 text-red-600 rounded-xl flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-950/20 transition-all shadow-xs cursor-pointer"
                    title="Delete Meeting"
                  >
                    <IconWrapper icon={Delete02Icon} size={16} />
                  </button>
                )}
                <button 
                  type="button"
                  onClick={handleSaveMeeting} 
                  disabled={isSavingMeeting || !meetingForm.title || !meetingForm.date}
                  className={`flex-1 h-11 bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 rounded-xl font-bold text-xs hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                    isSavingMeeting || !meetingForm.title || !meetingForm.date ? 'opacity-40 pointer-events-none' : ''
                  }`}
                >
                  {isSavingMeeting ? (
                    <IconWrapper icon={Loading03Icon} size={16} className="animate-spin-fast" />
                  ) : (
                    <span>{meetingForm.id ? 'Save Changes' : 'Confirm & Schedule Call'}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Meeting Confirmation Modal */}
        {isConfirmingDeleteMeeting && (
          <div className="fixed inset-0 z-[110] bg-zinc-950/70 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200">
            <div className="absolute inset-0 bg-transparent" onClick={() => !isSavingMeeting && setIsConfirmingDeleteMeeting(false)}></div>
            <div className="relative bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl text-center">
              <div className="w-12 h-12 bg-red-500/10 text-red-500 rounded-2xl flex items-center justify-center mb-3 mx-auto border border-red-500/20">
                <IconWrapper icon={Delete02Icon} size={22} />
              </div>
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white mb-1.5">Cancel Meeting?</h2>
              <p className="text-zinc-500 dark:text-zinc-400 text-xs mb-5 leading-relaxed">
                This scheduled investor call will be deleted permanently.
              </p>
              <div className="space-y-2">
                <button 
                  onClick={confirmDeleteMeeting}
                  disabled={isSavingMeeting}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer"
                >
                  {isSavingMeeting ? <IconWrapper icon={Loading03Icon} size={16} className="animate-spin-fast" /> : "Yes, Cancel Call"}
                </button>
                <button 
                  onClick={() => setIsConfirmingDeleteMeeting(false)}
                  disabled={isSavingMeeting}
                  className="w-full py-2.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-xs rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pro Upgrade Modal for 2nd Pitch */}
        {showProUpgradeModal && (
          <div className="fixed inset-0 z-[120] bg-zinc-950/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
              
              <button 
                onClick={() => setShowProUpgradeModal(false)}
                className="absolute top-5 right-5 p-2 text-zinc-400 hover:text-zinc-950 dark:hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <IconWrapper icon={Cancel01Icon} size={18} />
              </button>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-400/15 text-amber-600 dark:text-amber-400 border border-amber-400/25 rounded-md text-[10px] font-black tracking-wider uppercase mb-4">
                PRO CONNECT FEATURE
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white mb-2 tracking-tight">
                Unlock a Second Venture Pitch
              </h3>

              <p className="text-zinc-500 dark:text-zinc-400 text-xs leading-relaxed mb-5">
                Founders on the free tier can maintain 1 active startup pitch. Upgrade to <strong className="text-zinc-900 dark:text-white font-bold">Pro Connect</strong> to showcase up to <strong className="text-amber-500 font-bold">2 distinct ventures</strong> directly in the investor deal stream.
              </p>

              <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-700/60 rounded-2xl p-4 space-y-2.5 mb-6 text-xs text-zinc-700 dark:text-zinc-300">
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-amber-500 shrink-0 stroke-[3]" />
                  <span>Showcase up to 2 distinct startups or product pitches</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-amber-500 shrink-0 stroke-[3]" />
                  <span>Dedicated video, teleprompter & pitch simulator for each pitch</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-amber-500 shrink-0 stroke-[3]" />
                  <span>Verified Pro badge across all startup listings</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    setShowProUpgradeModal(false);
                    if (onNavigateToSubscription) {
                      onNavigateToSubscription();
                    } else if (onNavigateHome) {
                      onNavigateHome();
                    }
                  }}
                  className="flex-1 py-3 px-5 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition-all text-center cursor-pointer active:scale-95"
                >
                  Upgrade to Pro ($5/mo)
                </button>
                <button
                  onClick={() => setShowProUpgradeModal(false)}
                  className="py-3 px-5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all text-center cursor-pointer"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pitch Deck Editor Overlay */}
        {isEditingDeck && (
          <PitchEditor 
            key={editingPitchIndex !== null ? (pitches[editingPitchIndex]?.id || `pitch-${editingPitchIndex}`) : (myStartup?.id || `active-${activePitchIndex}`)}
            startup={
              editingPitchIndex !== null
                ? (editingPitchIndex < pitches.length ? pitches[editingPitchIndex] : null)
                : (pitches[activePitchIndex] || null)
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
            }}
            onCancel={() => {
              setIsEditingDeck(false);
              setEditingPitchIndex(null);
            }}
          />
        )}
      </div>
    </div>
  );
});

export default FounderDashboard;
