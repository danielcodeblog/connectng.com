import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  Clock,
  Users,
  ThumbsUp,
  MessageSquare,
  Check,
  Plus,
  Radio,
  Play,
  Share2,
  Shield,
  CalendarPlus,
  Trash2,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  X,
  Lock,
} from 'lucide-react';
import { TownHallBoard } from '../../types';
import summitImg from '../../src/assets/images/community_summit_stage_1791197947528.jpg';
import pavilionImg from '../../src/assets/images/community_pavilion_hero_1791197922330.jpg';
import fellowshipImg from '../../src/assets/images/community_fellowship_circle_1791197936277.jpg';
import { getStoredCommunityTheme, CommunityThemeConfig } from './communityTheme';
import { safeHttpUrl, safeMediaUrl } from '../../lib/urlSafety';
import {
  TownHallQuestionRecord,
  fetchTownHallBoards,
  subscribeToTownHallBoards,
  toggleTownHallBoardRsvp,
  writeCachedTownHallBoards,
  fetchTownHallQuestions,
  createTownHallQuestion,
  toggleTownHallQuestionVote,
  deleteTownHallQuestion,
  subscribeToTownHallQuestions,
  readCachedTownHallQuestions,
  writeCachedTownHallQuestions,
} from '../../services/townhallService';

const FALLBACK_IMAGES = [summitImg, pavilionImg, fellowshipImg];

const QUESTION_TOPICS = ['Fundraising', 'Product', 'GTM', 'Hiring', 'Strategy', 'General'] as const;
type QuestionTopic = (typeof QUESTION_TOPICS)[number];

type TownHallQuestion = TownHallQuestionRecord;

interface CommunityTownHallProps {
  userProfile?: any;
  theme?: CommunityThemeConfig;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function parseSpeakers(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatRelativeTime(iso?: string): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function parseBoardStartDate(board: TownHallBoard): Date {
  const parsedDate = Date.parse(board.date || '');
  const base = Number.isNaN(parsedDate) ? new Date(Date.now() + 24 * 60 * 60 * 1000) : new Date(parsedDate);
  const timeMatch = (board.time || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (timeMatch) {
    let hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);
    const meridiem = (timeMatch[3] || '').toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    if (/utc/i.test(board.time || '')) {
      base.setUTCHours(hours, minutes, 0, 0);
    } else {
      base.setHours(hours, minutes, 0, 0);
    }
  } else if (Number.isNaN(parsedDate)) {
    base.setUTCHours(17, 0, 0, 0);
  }
  return base;
}

function downloadBoardIcs(board: TownHallBoard): void {
  const start = parseBoardStartDate(board);
  const durationMatch = (board.time || '').match(/(\d+)\s*min/i);
  const durationMinutes = durationMatch ? Math.min(240, Math.max(15, Number(durationMatch[1]))) : 45;
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  const safeLink = safeHttpUrl(board.meetingLink);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ConnectUp//Town Hall//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${board.id}@connectup.local`,
    `DTSTAMP:${toIcsUtcTimestamp(new Date())}`,
    `DTSTART:${toIcsUtcTimestamp(start)}`,
    `DTEND:${toIcsUtcTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(board.title)}`,
    `DESCRIPTION:${escapeIcsText(
      [
        board.description,
        board.speakers ? `Speakers: ${board.speakers}` : '',
        safeLink && board.status === 'live' ? `Link: ${safeLink}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
    )}`,
    safeLink && board.status === 'live' ? `URL:${safeLink}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${board.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'town-hall'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getStatusLabel(status: TownHallBoard['status']): string {
  if (status === 'live') return 'Live now';
  if (status === 'completed') return 'Past session';
  return 'Upcoming';
}

function getStatusTextColor(status: TownHallBoard['status'], accentText: string): string {
  if (status === 'live') return 'text-red-500 dark:text-red-400';
  if (status === 'completed') return 'text-zinc-500 dark:text-zinc-400';
  return accentText;
}

function readStoredBoards(): TownHallBoard[] {
  try {
    const saved = localStorage.getItem('connectup_townhall_boards');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export const CommunityTownHall: React.FC<CommunityTownHallProps> = ({ userProfile, theme: propTheme }) => {
  const theme = propTheme || getStoredCommunityTheme();
  const questionSectionRef = useRef<HTMLDivElement>(null);

  const [boards, setBoards] = useState<TownHallBoard[]>(readStoredBoards);
  const [questions, setQuestions] = useState<TownHallQuestion[]>(readCachedTownHallQuestions);

  // Selected board override (lets members inspect any session on the main stage)
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null);
  const [boardFilter, setBoardFilter] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [boardSearch, setBoardSearch] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [expandDescription, setExpandDescription] = useState(false);

  // Feedback states for utility actions
  const [copiedBoardId, setCopiedBoardId] = useState<string | null>(null);
  const [savedCalendarBoardId, setSavedCalendarBoardId] = useState<string | null>(null);

  // Question board controls
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionTopic, setNewQuestionTopic] = useState<QuestionTopic>('Strategy');
  const [attachToActiveBoard, setAttachToActiveBoard] = useState(true);
  const [showQuestionInput, setShowQuestionInput] = useState(false);
  const [isSubmittingQuestion, setIsSubmittingQuestion] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [questionSort, setQuestionSort] = useState<'top' | 'newest'>('top');
  const [questionScope, setQuestionScope] = useState<'all' | 'session'>('all');
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [questionSearch, setQuestionSearch] = useState('');

  // Track RSVPs per board
  const [rsvpdBoards, setRsvpdBoards] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('connectup_townhall_user_rsvps');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Determine the default stage board promoted by Admin
  const defaultStageBoard = useMemo(() => {
    return (
      boards.find((b) => b.isActiveStage && b.status !== 'completed') ||
      boards.find((b) => b.status === 'live') ||
      boards.find((b) => b.status === 'upcoming') ||
      boards[0] ||
      null
    );
  }, [boards]);

  const activeBoard = useMemo(() => {
    if (selectedBoardId) {
      const match = boards.find((b) => b.id === selectedBoardId);
      if (match) return match;
    }
    return defaultStageBoard;
  }, [boards, selectedBoardId, defaultStageBoard]);

  const isInspectingAlternate = !!activeBoard && !!defaultStageBoard && activeBoard.id !== defaultStageBoard.id;

  useEffect(() => {
    setExpandDescription(false);
  }, [activeBoard?.id]);

  useEffect(() => {
    try {
      localStorage.setItem('connectup_townhall_user_rsvps', JSON.stringify(rsvpdBoards));
    } catch {}
  }, [rsvpdBoards]);

  // Sync boards and questions from Supabase (+ Realtime) and across tabs
  useEffect(() => {
    let active = true;
    const loadRemoteBoards = async () => {
      const { boards: remoteBoards } = await fetchTownHallBoards();
      if (active) setBoards(remoteBoards);
    };
    const loadRemoteQuestions = async () => {
      const { questions: remoteQuestions } = await fetchTownHallQuestions(userProfile?.id);
      if (active) setQuestions(remoteQuestions);
    };
    loadRemoteBoards();
    loadRemoteQuestions();
    const unsubscribeBoards = subscribeToTownHallBoards(() => {
      loadRemoteBoards();
    });
    const unsubscribeQuestions = subscribeToTownHallQuestions(() => {
      loadRemoteQuestions();
    });

    const syncBoards = () => setBoards(readStoredBoards());
    const syncQuestions = () => setQuestions(readCachedTownHallQuestions());
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'connectup_townhall_boards') syncBoards();
      if (e.key === 'connectup_townhall_questions') syncQuestions();
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('connectup_townhall_updated', syncBoards);
    window.addEventListener('connectup_townhall_questions_updated', syncQuestions);
    return () => {
      active = false;
      unsubscribeBoards();
      unsubscribeQuestions();
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('connectup_townhall_updated', syncBoards);
      window.removeEventListener('connectup_townhall_questions_updated', syncQuestions);
    };
  }, [userProfile?.id]);

  const resolveBoardImage = (board: TownHallBoard, index = 0): string => {
    const fallback = FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];
    if (brokenImages[board.id]) return fallback;
    return safeMediaUrl(board.imageUrl) || fallback;
  };

  const handleRsvp = (boardId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const isCurrentlyRsvpd = !!rsvpdBoards[boardId];
    const newRsvpState = !isCurrentlyRsvpd;

    setRsvpdBoards((prev) => ({
      ...prev,
      [boardId]: newRsvpState,
    }));

    setBoards((prev) => {
      const updated = prev.map((b) => {
        if (b.id === boardId) {
          return {
            ...b,
            rsvpCount: Math.max(0, (b.rsvpCount || 0) + (newRsvpState ? 1 : -1)),
          };
        }
        return b;
      });
      writeCachedTownHallBoards(updated);
      return updated;
    });

    toggleTownHallBoardRsvp(boardId, newRsvpState).then((serverCount) => {
      if (typeof serverCount === 'number') {
        setBoards((prev) => {
          const synced = prev.map((b) =>
            b.id === boardId ? { ...b, rsvpCount: serverCount } : b
          );
          writeCachedTownHallBoards(synced);
          return synced;
        });
      }
    });
  };

  const handleShareBoard = async (board: TownHallBoard) => {
    const safeLink = board.status === 'live' ? safeHttpUrl(board.meetingLink) : null;
    const summary = [
      board.title,
      `${board.date}${board.time ? ` · ${board.time}` : ''}`,
      board.speakers ? `Featuring: ${board.speakers}` : '',
      safeLink ? `Join: ${safeLink}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
      }
      setCopiedBoardId(board.id);
      setTimeout(() => setCopiedBoardId((curr) => (curr === board.id ? null : curr)), 2000);
    } catch {}
  };

  const handleCalendarDownload = (board: TownHallBoard) => {
    downloadBoardIcs(board);
    setSavedCalendarBoardId(board.id);
    setTimeout(() => setSavedCalendarBoardId((curr) => (curr === board.id ? null : curr)), 2000);
  };

  const handleVote = async (id: string) => {
    setQuestionError(null);
    const previous = questions.find((q) => q.id === id);
    if (!previous) return;

    const optimisticVoted = !previous.hasVoted;
    const optimisticVotes = optimisticVoted
      ? previous.votes + 1
      : Math.max(0, previous.votes - 1);

    setQuestions((prev) => {
      const next = prev.map((q) =>
        q.id === id ? { ...q, votes: optimisticVotes, hasVoted: optimisticVoted } : q
      );
      writeCachedTownHallQuestions(next);
      return next;
    });

    const res = await toggleTownHallQuestionVote(id);
    if (!res.ok) {
      setQuestions((prev) => {
        const reverted = prev.map((q) =>
          q.id === id ? { ...q, votes: previous.votes, hasVoted: previous.hasVoted } : q
        );
        writeCachedTownHallQuestions(reverted);
        return reverted;
      });
      setQuestionError(res.error || 'Could not save your vote. Please try again.');
      return;
    }

    setQuestions((prev) => {
      const synced = prev.map((q) =>
        q.id === id ? { ...q, votes: res.votes, hasVoted: res.hasVoted } : q
      );
      writeCachedTownHallQuestions(synced);
      return synced;
    });
  };

  const handleDeleteQuestion = async (id: string) => {
    setQuestionError(null);
    const { ok, error } = await deleteTownHallQuestion(id);
    if (!ok) {
      setQuestionError(error || 'Failed to delete question.');
      return;
    }
    setQuestions((prev) => {
      const next = prev.filter((q) => q.id !== id);
      writeCachedTownHallQuestions(next);
      return next;
    });
  };

  const submitQuestion = async () => {
    const trimmed = newQuestionText.trim();
    if (!trimmed || isSubmittingQuestion) return;

    setIsSubmittingQuestion(true);
    setQuestionError(null);

    try {
      const { question: created, error } = await createTownHallQuestion({
        boardId: attachToActiveBoard && activeBoard ? activeBoard.id : undefined,
        topic: newQuestionTopic,
        authorName: userProfile?.name || userProfile?.full_name || 'Fellow Founder',
        authorTitle: userProfile?.title || userProfile?.role || 'Ecosystem Operator',
        authorAvatar: userProfile?.avatar_url || userProfile?.avatarUrl || undefined,
        question: trimmed.slice(0, 500),
      });

      if (error || !created) {
        setQuestionError(error || 'Failed to submit your question.');
        return;
      }

      setQuestions((prev) => {
        const deduped = prev.filter((q) => q.id !== created.id);
        const next = [created, ...deduped];
        writeCachedTownHallQuestions(next);
        return next;
      });
      setNewQuestionText('');
      setShowQuestionInput(false);
    } finally {
      setIsSubmittingQuestion(false);
    }
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion();
  };

  const openComposerAndScroll = () => {
    setShowQuestionInput(true);
    setTimeout(() => {
      questionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const isAdmin = userProfile?.role === 'ADMIN' || userProfile?.role === 'admin';

  // Aggregate summary metrics from real state
  const totalRsvps = useMemo(
    () => boards.reduce((sum, b) => sum + Math.max(0, b.rsvpCount || 0), 0),
    [boards]
  );

  const boardCounts = useMemo(() => {
    return boards.reduce(
      (acc, b) => {
        acc.all += 1;
        acc[b.status] += 1;
        return acc;
      },
      { all: 0, live: 0, upcoming: 0, completed: 0 }
    );
  }, [boards]);

  const filteredBoards = useMemo(() => {
    const query = boardSearch.trim().toLowerCase();
    return boards.filter((b) => {
      if (boardFilter !== 'all' && b.status !== boardFilter) return false;
      if (query) {
        const hay = `${b.title} ${b.episodeTag || ''} ${b.description || ''} ${b.speakers || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [boards, boardFilter, boardSearch]);

  const availableTopics = useMemo(() => {
    const present = new Set<string>();
    questions.forEach((q) => {
      if (q.topic) present.add(q.topic);
    });
    return ['All', ...QUESTION_TOPICS.filter((t) => present.has(t))];
  }, [questions]);

  const visibleQuestions = useMemo(() => {
    const query = questionSearch.trim().toLowerCase();
    const list = questions.filter((q) => {
      if (questionScope === 'session' && activeBoard && q.boardId && q.boardId !== activeBoard.id) return false;
      if (questionScope === 'session' && activeBoard && !q.boardId) return false;
      if (topicFilter !== 'All' && q.topic !== topicFilter) return false;
      if (query) {
        const hay = `${q.question} ${q.author} ${q.authorTitle || ''} ${q.topic || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (questionSort === 'newest') {
        const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
        const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
        return tb - ta;
      }
      if (b.votes !== a.votes) return b.votes - a.votes;
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return tb - ta;
    });
  }, [questions, questionScope, activeBoard, topicFilter, questionSearch, questionSort]);

  const activeBoardSpeakers = useMemo(() => parseSpeakers(activeBoard?.speakers), [activeBoard?.speakers]);
  const activeBoardIndex = activeBoard ? Math.max(0, boards.findIndex((b) => b.id === activeBoard.id)) : 0;
  const activeBoardSafeMeetingUrl =
    activeBoard && activeBoard.status === 'live' ? safeHttpUrl(activeBoard.meetingLink) : null;
  const hasUpcomingMeetingLink =
    activeBoard && activeBoard.status === 'upcoming' && !!safeHttpUrl(activeBoard.meetingLink);

  const hasActiveQuestionFilters =
    topicFilter !== 'All' || questionScope === 'session' || questionSearch.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Compact Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white leading-tight">
            Town Hall
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="tabular-nums">
              {boards.length} {boards.length === 1 ? 'session' : 'sessions'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalRsvps} seats reserved</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {questions.length} {questions.length === 1 ? 'question' : 'questions'}
            </span>
          </p>
        </div>

        {isInspectingAlternate && (
          <button
            type="button"
            onClick={() => setSelectedBoardId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Back to featured session</span>
          </button>
        )}
      </div>

      {/* Subtle Admin Notice */}
      {isAdmin && (
        <div className={`px-4 py-2.5 rounded-xl border ${theme.bgSurfaceClass} flex items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-300`}>
          <div className="flex items-center gap-2 min-w-0">
            <Shield className={`w-3.5 h-3.5 shrink-0 ${theme.accentText}`} />
            <span className="truncate">
              Manage Town Hall boards from <span className="font-semibold text-zinc-950 dark:text-white">Admin Dashboard → Town Hall Boards</span>
            </span>
          </div>
          <span className="text-[11px] text-zinc-400 whitespace-nowrap shrink-0">Admin</span>
        </div>
      )}

      {/* Featured Stage Board */}
      <AnimatePresence mode="wait">
        {activeBoard ? (
          <motion.section
            key={activeBoard.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-2xl overflow-hidden bg-[#0D0E12] border border-zinc-800/90 text-white"
            aria-label="Featured Town Hall session"
          >
            {/* Stage Visual & Copy */}
            <div className="relative min-h-[280px] sm:min-h-[330px] w-full flex flex-col justify-between p-6 sm:p-8">
              <img
                src={resolveBoardImage(activeBoard, activeBoardIndex)}
                alt={activeBoard.title}
                onError={() =>
                  setBrokenImages((prev) => ({
                    ...prev,
                    [activeBoard.id]: true,
                  }))
                }
                className="absolute inset-0 w-full h-full object-cover opacity-45 pointer-events-none"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E12] via-[#0D0E12]/72 to-[#0D0E12]/35 pointer-events-none" />

              {/* Top Unboxed Metadata Line */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      activeBoard.status === 'live'
                        ? 'text-red-400'
                        : activeBoard.status === 'completed'
                        ? 'text-zinc-300'
                        : 'text-amber-300'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {getStatusLabel(activeBoard.status)}
                  </span>
                  {activeBoard.episodeTag && (
                    <>
                      <span aria-hidden="true" className="text-zinc-500">
                        ·
                      </span>
                      <span className="text-zinc-200">{activeBoard.episodeTag}</span>
                    </>
                  )}
                  {isInspectingAlternate && (
                    <>
                      <span aria-hidden="true" className="text-zinc-500">
                        ·
                      </span>
                      <span className="text-zinc-400">Previewing session</span>
                    </>
                  )}
                </div>

                <span className="inline-flex items-center gap-1.5 text-zinc-300 tabular-nums whitespace-nowrap">
                  <Users className="w-3.5 h-3.5 text-zinc-400" />
                  {activeBoard.rsvpCount || 0} registered
                </span>
              </div>

              {/* Headline, Description & Speakers */}
              <div className="relative z-10 space-y-3.5 max-w-3xl pt-14">
                <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.028em] text-white leading-[1.15] text-balance">
                  {activeBoard.title}
                </h3>

                <div className="space-y-1.5">
                  <p
                    className={`text-sm text-zinc-200/90 leading-relaxed max-w-2xl ${
                      expandDescription ? '' : 'line-clamp-3'
                    }`}
                  >
                    {activeBoard.description}
                  </p>
                  {activeBoard.description && activeBoard.description.length > 180 && (
                    <button
                      type="button"
                      onClick={() => setExpandDescription((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>{expandDescription ? 'Show less' : 'Read full brief'}</span>
                      {expandDescription ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {activeBoardSpeakers.length > 0 && (
                  <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="text-xs text-zinc-400">Speakers</span>
                    {activeBoardSpeakers.map((speaker) => (
                      <div key={speaker} className="inline-flex items-center gap-2 text-xs text-zinc-100">
                        <span className="w-6 h-6 rounded-full bg-white/12 border border-white/15 flex items-center justify-center text-[10px] font-semibold text-white shrink-0">
                          {getInitials(speaker)}
                        </span>
                        <span className="font-medium whitespace-nowrap">{speaker}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Schedule & Actions Strip */}
            <div className="px-5 py-4 sm:px-8 bg-[#121318] border-t border-zinc-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-300">
                {activeBoard.date && (
                  <div className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="tabular-nums">{activeBoard.date}</span>
                  </div>
                )}
                {activeBoard.time && (
                  <div className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="tabular-nums">{activeBoard.time}</span>
                  </div>
                )}
                {hasUpcomingMeetingLink && (
                  <div className="inline-flex items-center gap-1.5 text-zinc-400">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Join link unlocks when live</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleShareBoard(activeBoard)}
                  className="h-9 px-3.5 rounded-lg border border-zinc-700/80 hover:border-zinc-500 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  {copiedBoardId === activeBoard.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </>
                  )}
                </button>

                {activeBoard.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleCalendarDownload(activeBoard)}
                    className="h-9 px-3.5 rounded-lg border border-zinc-700/80 hover:border-zinc-500 text-zinc-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    {savedCalendarBoardId === activeBoard.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Calendar</span>
                      </>
                    )}
                  </button>
                )}

                {activeBoardSafeMeetingUrl && (
                  <a
                    href={activeBoardSafeMeetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Join live</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleRsvp(activeBoard.id)}
                  className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    rsvpdBoards[activeBoard.id]
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/20'
                      : theme.buttonClass
                  }`}
                >
                  {rsvpdBoards[activeBoard.id] ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Seat reserved</span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{activeBoard.status === 'completed' ? 'Bookmark session' : 'Reserve seat'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="empty-stage"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-2xl overflow-hidden bg-[#0D0E12] border border-zinc-800/90 text-white px-6 py-12 sm:px-10 sm:py-16 text-center"
          >
            <img
              src={pavilionImg}
              alt="Town Hall stage backdrop"
              className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E12] via-[#0D0E12]/80 to-[#0D0E12]/70 pointer-events-none" />
            <div className="relative z-10 max-w-md mx-auto space-y-4">
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center mx-auto">
                <Radio className="w-5 h-5 text-zinc-200" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-white">
                  No Town Hall sessions scheduled yet
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  {isAdmin
                    ? 'Publish your first live or upcoming session from Admin Dashboard → Town Hall Boards.'
                    : 'Queue a question below and upvote what matters most—topics shape the next live session.'}
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={openComposerAndScroll}
                  className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${theme.buttonClass}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ask a question</span>
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Sessions Directory */}
      {boards.length > 1 && (
        <section className="space-y-4 pt-1" aria-label="All Town Hall sessions">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-zinc-950 dark:text-white tracking-[-0.015em]">
                All sessions
              </h4>
              <span className="text-xs text-zinc-400 tabular-nums">{filteredBoards.length}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {boards.length > 3 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={boardSearch}
                    onChange={(e) => setBoardSearch(e.target.value)}
                    placeholder="Filter sessions..."
                    className={`h-8 pl-8 pr-3 rounded-lg border text-xs bg-white dark:bg-zinc-900/70 border-zinc-200 dark:border-zinc-800 focus:outline-none ${theme.ringFocus} w-44`}
                  />
                </div>
              )}

              <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                {(
                  [
                    { id: 'all', label: 'All', count: boardCounts.all },
                    { id: 'live', label: 'Live', count: boardCounts.live },
                    { id: 'upcoming', label: 'Upcoming', count: boardCounts.upcoming },
                    { id: 'completed', label: 'Past', count: boardCounts.completed },
                  ] as const
                ).map((tab) => {
                  const isActive = boardFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBoardFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {tab.label}
                      <span className="ml-1 text-[11px] opacity-70 tabular-nums">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredBoards.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredBoards.map((board, idx) => {
                const isSelected = activeBoard?.id === board.id;
                const speakersCount = parseSpeakers(board.speakers).length;
                const isRsvpd = !!rsvpdBoards[board.id];
                return (
                  <div
                    key={board.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedBoardId(board.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedBoardId(board.id);
                      }
                    }}
                    className={`group rounded-2xl overflow-hidden border transition-colors cursor-pointer flex flex-col justify-between text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 ${
                      isSelected
                        ? `${theme.bgSurfaceClass} ${theme.accentBorder}`
                        : `${theme.bgSurfaceClass} ${theme.bgSurfaceHoverClass}`
                    }`}
                  >
                    <div className="relative h-28 w-full overflow-hidden bg-zinc-900">
                      <img
                        src={resolveBoardImage(board, idx)}
                        alt={board.title}
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [board.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover opacity-80 group-hover:scale-[1.03] transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] text-white">
                        <span className="font-medium truncate">
                          {board.episodeTag || 'Town Hall Session'}
                        </span>
                        {isSelected && (
                          <span className="text-zinc-200 font-medium whitespace-nowrap shrink-0">
                            On stage
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className={`font-medium ${getStatusTextColor(board.status, theme.accentText)}`}>
                            {getStatusLabel(board.status)}
                          </span>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                            ·
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {board.rsvpCount || 0} registered
                          </span>
                          {speakersCount > 0 && (
                            <>
                              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                                ·
                              </span>
                              <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {speakersCount} {speakersCount === 1 ? 'speaker' : 'speakers'}
                              </span>
                            </>
                          )}
                        </div>

                        <h5 className="font-semibold text-sm text-zinc-950 dark:text-white leading-snug line-clamp-1">
                          {board.title}
                        </h5>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed line-clamp-2">
                          {board.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                          {board.date}
                          {board.time ? ` · ${board.time}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleRsvp(board.id, e)}
                          className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                            isRsvpd
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {isRsvpd && <Check className="w-3 h-3" />}
                          <span>{isRsvpd ? 'Reserved' : 'Reserve'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`rounded-2xl border p-8 text-center space-y-2.5 ${theme.bgSurfaceClass}`}>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                No matching sessions
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Try switching the status filter or clearing your search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBoardFilter('all');
                  setBoardSearch('');
                }}
                className="h-8 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>
      )}

      {/* Question Board Section */}
      <section
        ref={questionSectionRef}
        className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${theme.bgSurfaceClass}`}
        aria-label="Town Hall Question Board"
      >
        {/* Header & Primary Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold tracking-[-0.015em] text-base text-zinc-950 dark:text-white">
                Question Board
              </h3>
              <span className="text-xs text-zinc-400 tabular-nums">{visibleQuestions.length}</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Upvote the questions you want speakers to address live.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowQuestionInput((prev) => !prev)}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto ${
              showQuestionInput
                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                : theme.buttonClass
            }`}
          >
            {showQuestionInput ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Ask question</span>
              </>
            )}
          </button>
        </div>

        {questionError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            <span>{questionError}</span>
            <button
              type="button"
              onClick={() => setQuestionError(null)}
              aria-label="Dismiss error"
              className="text-red-500 hover:text-red-700 dark:hover:text-red-200 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Submit Question Form */}
        <AnimatePresence>
          {showQuestionInput && (
            <motion.form
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleAddQuestion}
              className="space-y-3.5 pt-4 pb-5 border-y border-zinc-200/80 dark:border-zinc-800/80"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                  {QUESTION_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setNewQuestionTopic(topic)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        newQuestionTopic === topic
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>

                {activeBoard && (
                  <button
                    type="button"
                    onClick={() => setAttachToActiveBoard((v) => !v)}
                    className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {attachToActiveBoard
                      ? `For: ${activeBoard.title.slice(0, 28)}${activeBoard.title.length > 28 ? '…' : ''}`
                      : 'General queue (click to attach)'}
                  </button>
                )}
              </div>

              <textarea
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value.slice(0, 500))}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && newQuestionText.trim() && !isSubmittingQuestion) {
                    e.preventDefault();
                    void submitQuestion();
                  }
                }}
                placeholder="Ask about fundraising, product trade-offs, GTM strategy, hiring, or unit economics..."
                rows={3}
                disabled={isSubmittingQuestion}
                className={`w-full p-3.5 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm leading-relaxed focus:outline-none ${theme.ringFocus} text-zinc-950 dark:text-white resize-none disabled:opacity-60`}
                autoFocus
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 tabular-nums">
                  {newQuestionText.length} / 500 · Press Cmd/Ctrl + Enter to submit
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuestionInput(false);
                      setQuestionError(null);
                    }}
                    disabled={isSubmittingQuestion}
                    className="h-9 px-3 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newQuestionText.trim() || isSubmittingQuestion}
                    className={`h-9 px-4 rounded-lg text-xs font-semibold disabled:opacity-45 cursor-pointer transition-colors whitespace-nowrap ${theme.buttonClass}`}
                  >
                    {isSubmittingQuestion ? 'Posting…' : 'Post question'}
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Controls Bar (only when there are questions to browse) */}
        {questions.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800/80">
            <div className="flex flex-wrap items-center gap-2">
              {activeBoard && boards.length > 1 && (
                <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setQuestionScope('all')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      questionScope === 'all'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    All sessions
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestionScope('session')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      questionScope === 'session'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    This session
                  </button>
                </div>
              )}

              {availableTopics.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  {availableTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setTopicFilter(topic)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        topicFilter === topic
                          ? `${theme.accentBgSubtle} ${theme.accentText}`
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {questions.length > 3 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={questionSearch}
                    onChange={(e) => setQuestionSearch(e.target.value)}
                    placeholder="Search questions..."
                    className={`h-8 pl-8 pr-3 rounded-lg border text-xs bg-white dark:bg-zinc-900/70 border-zinc-200 dark:border-zinc-800 focus:outline-none ${theme.ringFocus} w-44`}
                  />
                </div>
              )}

              <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setQuestionSort('top')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    questionSort === 'top'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Top voted
                </button>
                <button
                  type="button"
                  onClick={() => setQuestionSort('newest')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    questionSort === 'newest'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  Newest
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Questions List */}
        {visibleQuestions.length > 0 ? (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {visibleQuestions.map((q, idx) => {
              const isTopQuestion = questionSort === 'top' && idx === 0 && q.votes >= 2;
              const relativeTime = formatRelativeTime(q.createdAt);
              const linkedBoard = q.boardId ? boards.find((b) => b.id === q.boardId) : null;
              const currentUserName = userProfile?.name || userProfile?.full_name;
              const canDelete =
                isAdmin ||
                (userProfile?.id && q.authorId && userProfile.id === q.authorId) ||
                (!q.authorId && currentUserName && q.author === currentUserName);

              return (
                <article key={q.id} className="py-4 first:pt-1 last:pb-1 flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => handleVote(q.id)}
                    aria-label={q.hasVoted ? `Remove upvote (${q.votes})` : `Upvote question (${q.votes})`}
                    className={`flex flex-col items-center justify-center w-12 h-14 rounded-xl border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 ${
                      q.hasVoted
                        ? `${theme.accentBgSubtle} ${theme.accentBorder} ${theme.accentText}`
                        : 'bg-zinc-50 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <ThumbsUp className={`w-3.5 h-3.5 ${q.hasVoted ? 'fill-current' : ''}`} />
                    <span className="text-xs font-mono font-semibold tabular-nums mt-1">{q.votes}</span>
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      {isTopQuestion && (
                        <span className={`font-semibold ${theme.accentText}`}>Top question</span>
                      )}
                      {isTopQuestion && (q.topic || linkedBoard) && (
                        <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                          ·
                        </span>
                      )}
                      {q.topic && <span className="text-zinc-500 dark:text-zinc-400">{q.topic}</span>}
                      {q.topic && linkedBoard && (
                        <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                          ·
                        </span>
                      )}
                      {linkedBoard && (
                        <button
                          type="button"
                          onClick={() => setSelectedBoardId(linkedBoard.id)}
                          className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer truncate max-w-[220px]"
                        >
                          {linkedBoard.title}
                        </button>
                      )}
                    </div>

                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
                      {q.question}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {q.authorAvatar ? (
                          <img
                            src={q.authorAvatar}
                            alt={q.author}
                            className="w-5 h-5 rounded-full object-cover shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
                            {getInitials(q.author)}
                          </span>
                        )}
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{q.author}</span>
                        {q.authorTitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{q.authorTitle}</span>
                          </>
                        )}
                        {relativeTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{relativeTime}</span>
                          </>
                        )}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-500 transition-colors cursor-pointer"
                          aria-label="Remove question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : hasActiveQuestionFilters ? (
          <div className="py-10 text-center space-y-2.5 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl px-4">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No questions match your filters
            </p>
            <button
              type="button"
              onClick={() => {
                setTopicFilter('All');
                setQuestionScope('all');
                setQuestionSearch('');
              }}
              className="h-8 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="py-12 text-center space-y-3 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl px-4">
            <MessageSquare className="w-6 h-6 text-zinc-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                No questions queued yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Start the conversation with a fundraising, product, or go-to-market question for the next session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuestionInput(true)}
              className="h-8 px-3.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ask the first question</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
