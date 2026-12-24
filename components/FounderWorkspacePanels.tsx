import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { Meeting } from '../types';
import { prefersReducedMotion, runCountUp } from '../lib/gsapMotion';

export interface ReadinessItem {
  id: string;
  label: string;
  hint: string;
  done: boolean;
}

export interface FounderTask {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

const formatCurrencyCompact = (val?: number) => {
  if (!val || isNaN(val)) return 'Not set';
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(val % 1_000 === 0 ? 0 : 0)}K`;
  return `$${val.toLocaleString()}`;
};

interface FounderKpiStripProps {
  pitchCount: number;
  maxAllowedPitches: number;
  planLabel: string;
  readinessCompleted: number;
  readinessTotal: number;
  askAmount?: number;
  valuationCap?: number;
  chatCount: number;
  unreadTotal: number;
  followerCount: number;
  upcomingCallsCount: number;
  nextMeeting: Meeting | null;
  onOpenSchedule: () => void;
  onOpenMessages?: () => void;
}

export const FounderKpiStrip: React.FC<FounderKpiStripProps> = ({
  pitchCount,
  maxAllowedPitches,
  planLabel,
  readinessCompleted,
  readinessTotal,
  askAmount,
  valuationCap,
  chatCount,
  unreadTotal,
  followerCount,
  upcomingCallsCount,
  nextMeeting,
  onOpenSchedule,
  onOpenMessages,
}) => {
  const nextLabel = nextMeeting
    ? `Next ${new Date(nextMeeting.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${new Date(nextMeeting.date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
    : 'No calls scheduled';

  const stripRef = useRef<HTMLDivElement>(null);
  const pitchCountRef = useRef<HTMLSpanElement>(null);
  const askRef = useRef<HTMLParagraphElement>(null);
  const chatCountRef = useRef<HTMLParagraphElement>(null);
  const callsCountRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!prefersReducedMotion() && stripRef.current) {
        const cells = stripRef.current.querySelectorAll('.founder-kpi-cell');
        gsap.fromTo(
          cells,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.05,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            overwrite: 'auto',
          }
        );
      }
      runCountUp(pitchCountRef.current, pitchCount, (v) => `${Math.round(v)}`, 0.55);
      runCountUp(chatCountRef.current, chatCount, (v) => `${Math.round(v)}`, 0.6);
      runCountUp(callsCountRef.current, upcomingCallsCount, (v) => `${Math.round(v)}`, 0.6);
      if (askAmount && askAmount > 0) {
        runCountUp(askRef.current, askAmount, (v) => formatCurrencyCompact(Math.round(v)), 0.72);
      } else if (askRef.current) {
        askRef.current.textContent = formatCurrencyCompact(askAmount);
      }
    }, stripRef);
    return () => ctx.revert();
  }, [pitchCount, askAmount, chatCount, upcomingCallsCount]);

  return (
    <div
      ref={stripRef}
      className="bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 grid grid-cols-2 lg:grid-cols-4 overflow-hidden"
    >
      {/* Cell 1: Active Pitches */}
      <div className="founder-kpi-cell p-5 sm:px-6 border-r border-zinc-200/70 dark:border-zinc-800/80 flex flex-col justify-between">
        <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Active Pitches</p>
        <p className="admin-num text-[28px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none mt-3">
          <span ref={pitchCountRef}>{pitchCount}</span>
          <span className="text-[15px] font-normal text-zinc-400 dark:text-zinc-500 ml-1">/ {maxAllowedPitches}</span>
        </p>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-2.5 truncate admin-num">
          {planLabel} · {readinessCompleted}/{readinessTotal} complete
        </p>
      </div>

      {/* Cell 2: Target Raise */}
      <div className="founder-kpi-cell p-5 sm:px-6 lg:border-r border-zinc-200/70 dark:border-zinc-800/80 flex flex-col justify-between">
        <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Target Raise</p>
        <p
          ref={askRef}
          className="admin-num text-[28px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none mt-3 truncate"
        >
          {formatCurrencyCompact(askAmount)}
        </p>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-2.5 truncate admin-num">
          {valuationCap ? `${formatCurrencyCompact(valuationCap)} valuation cap` : 'Add cap in editor'}
        </p>
      </div>

      {/* Cell 3: Investor Threads */}
      <button
        type="button"
        onClick={onOpenMessages}
        disabled={!onOpenMessages}
        className="founder-kpi-cell group p-5 sm:px-6 border-t lg:border-t-0 border-r border-zinc-200/70 dark:border-zinc-800/80 text-left flex flex-col justify-between hover:bg-zinc-50/80 dark:hover:bg-zinc-900/45 transition-colors cursor-pointer disabled:cursor-default disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 dark:focus-visible:ring-zinc-600"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Investor Threads</p>
          {onOpenMessages && (
            <ArrowUpRight
              size={13}
              className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-300 transition-colors shrink-0"
            />
          )}
        </div>
        <p
          ref={chatCountRef}
          className="admin-num text-[28px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none mt-3"
        >
          {chatCount}
        </p>
        <p className={`text-[12px] mt-2.5 truncate admin-num ${unreadTotal > 0 ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-zinc-400 dark:text-zinc-500'}`}>
          {unreadTotal > 0 ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'}` : `${followerCount} ${followerCount === 1 ? 'follower' : 'followers'}`}
        </p>
      </button>

      {/* Cell 4: Upcoming Calls */}
      <button
        type="button"
        onClick={onOpenSchedule}
        className="founder-kpi-cell group p-5 sm:px-6 border-t lg:border-t-0 border-zinc-200/70 dark:border-zinc-800/80 text-left flex flex-col justify-between hover:bg-zinc-50/80 dark:hover:bg-zinc-900/45 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 dark:focus-visible:ring-zinc-600"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">Upcoming Calls</p>
          <ArrowUpRight
            size={13}
            className="text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-300 transition-colors shrink-0"
          />
        </div>
        <p
          ref={callsCountRef}
          className="admin-num text-[28px] sm:text-[32px] font-semibold text-zinc-950 dark:text-white leading-none mt-3"
        >
          {upcomingCallsCount}
        </p>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-2.5 truncate admin-num">
          {nextLabel}
        </p>
      </button>
    </div>
  );
};

interface FounderReadinessCardProps {
  items: ReadinessItem[];
  onEditPitch: () => void;
  hasPitch: boolean;
}

export const FounderReadinessCard: React.FC<FounderReadinessCardProps> = ({
  items,
  onEditPitch,
  hasPitch,
}) => {
  const completed = items.filter(i => i.done).length;
  const pct = Math.round((completed / items.length) * 100);
  const cardRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      runCountUp(pctRef.current, pct, (v) => `${Math.round(v)}%`, 0.65);
      if (prefersReducedMotion() || !cardRef.current) return;
      const doneSegs = cardRef.current.querySelectorAll('.readiness-seg-done');
      if (doneSegs.length) {
        gsap.fromTo(
          doneSegs,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 0.42,
            stagger: 0.055,
            ease: 'power3.out',
            clearProps: 'transform',
            overwrite: 'auto',
          }
        );
      }
      const rows = cardRef.current.querySelectorAll('.readiness-row');
      if (rows.length) {
        gsap.fromTo(
          rows,
          { opacity: 0, x: -6 },
          {
            opacity: 1,
            x: 0,
            duration: 0.34,
            stagger: 0.035,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            overwrite: 'auto',
          }
        );
      }
    }, cardRef);
    return () => ctx.revert();
  }, [pct]);

  return (
    <div
      ref={cardRef}
      className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 flex flex-col h-full"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white leading-tight">
            Pitch Readiness
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 admin-num">
            {completed} of {items.length} essentials complete
          </p>
        </div>
        <span ref={pctRef} className="admin-num text-[15px] font-semibold text-zinc-950 dark:text-white shrink-0">
          {pct}%
        </span>
      </div>

      {/* Segmented hairline progress bar */}
      <div className="grid grid-cols-6 gap-1.5 my-4" aria-hidden="true">
        {items.map((item) => (
          <div
            key={item.id}
            className={`h-1.5 rounded-full transition-colors duration-300 ${
              item.done ? 'readiness-seg-done bg-[#EAB308]' : 'bg-zinc-100 dark:bg-zinc-800'
            }`}
          />
        ))}
      </div>

      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70 flex-1">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={onEditPitch}
            className="readiness-row w-full py-3 flex items-center justify-between gap-3 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:focus-visible:ring-zinc-600 rounded-lg"
          >
            <div className="flex items-start gap-3 min-w-0">
              {item.done ? (
                <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              ) : (
                <Circle size={16} className="text-zinc-300 dark:text-zinc-600 mt-0.5 shrink-0 group-hover:text-zinc-500 dark:group-hover:text-zinc-400 transition-colors" />
              )}
              <div className="min-w-0">
                <p
                  className={`text-[13.5px] leading-snug truncate transition-colors ${
                    item.done
                      ? 'text-zinc-500 dark:text-zinc-400'
                      : 'text-zinc-950 dark:text-zinc-100 font-medium group-hover:text-amber-600 dark:group-hover:text-amber-400'
                  }`}
                >
                  {item.label}
                </p>
                {!item.done && (
                  <p className="text-xs text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
                    {item.hint}
                  </p>
                )}
              </div>
            </div>
            <span className="text-xs font-medium text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white shrink-0 whitespace-nowrap transition-colors">
              {item.done ? 'Edit' : 'Add'}
            </span>
          </button>
        ))}
      </div>

      {completed < items.length && (
        <button
          type="button"
          onClick={onEditPitch}
          className="mt-4 w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/70 text-xs font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer"
        >
          {hasPitch ? 'Open Deck Editor' : 'Create First Pitch'}
        </button>
      )}
    </div>
  );
};

interface FounderTasksCardProps {
  storageKey: string;
}

const DEFAULT_SUGGESTIONS = [
  'Send updated data room link after intro calls',
  'Prepare 60-second traction & unit economics answer',
  'Follow up with investors who viewed your pitch',
];

export const FounderTasksCard: React.FC<FounderTasksCardProps> = ({ storageKey }) => {
  const fullKey = `connectup_founder_tasks_${storageKey || 'default'}`;
  const [tasks, setTasks] = useState<FounderTask[]>(() => {
    try {
      const raw = localStorage.getItem(fullKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const lastAddedIdRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(fullKey, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota issues
    }
  }, [fullKey, tasks]);

  useEffect(() => {
    if (!lastAddedIdRef.current || !listRef.current || prefersReducedMotion()) return;
    const target = listRef.current.querySelector(`[data-task-id="${lastAddedIdRef.current}"]`);
    if (target) {
      gsap.fromTo(
        target,
        { opacity: 0, y: -10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }
    lastAddedIdRef.current = null;
  }, [tasks]);

  const addTask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    lastAddedIdRef.current = id;
    setTasks(prev => [
      { id, text: trimmed, done: false, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    setDraft('');
  };

  const toggleTask = (id: string) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const removeTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const openCount = tasks.filter(t => !t.done).length;

  return (
    <div className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 flex flex-col h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[15px] font-semibold text-zinc-950 dark:text-white leading-tight">
            Follow-ups
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 admin-num">
            {tasks.length > 0 ? `${openCount} open · ${tasks.length - openCount} completed` : 'Track outreach and diligence items'}
          </p>
        </div>
        {tasks.some(t => t.done) && (
          <button
            type="button"
            onClick={() => setTasks(prev => prev.filter(t => !t.done))}
            className="text-xs font-medium text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Clear done
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          addTask(draft);
        }}
        className="flex items-center gap-2 mb-4"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a follow-up task..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-[13.5px] text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-10 px-3.5 rounded-xl bg-zinc-950 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-35 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus size={14} />
          <span>Add</span>
        </button>
      </form>

      {tasks.length > 0 ? (
        <div ref={listRef} className="divide-y divide-zinc-100 dark:divide-zinc-800/70 flex-1 overflow-y-auto max-h-[290px] custom-scrollbar">
          {tasks.map((task) => (
            <div key={task.id} data-task-id={task.id} className="py-3 flex items-center justify-between gap-2.5 group">
              <button
                type="button"
                onClick={() => toggleTask(task.id)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                {task.done ? (
                  <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Circle size={16} className="text-zinc-300 dark:text-zinc-600 shrink-0 group-hover:text-zinc-500 dark:group-hover:text-zinc-400 transition-colors" />
                )}
                <span
                  className={`text-[13.5px] truncate ${
                    task.done
                      ? 'text-zinc-400 dark:text-zinc-500 line-through'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }`}
                >
                  {task.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => removeTask(task.id)}
                aria-label="Remove task"
                className="p-1.5 rounded-lg text-zinc-400/70 sm:text-zinc-400/0 sm:group-hover:text-zinc-400 hover:!text-red-500 hover:bg-red-50 dark:hover:bg-red-950/25 focus:text-red-500 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between pt-2">
          <div>
            <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500 mb-1.5">Suggested starters</p>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {DEFAULT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addTask(s)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer group"
                >
                  <span className="truncate">{s}</span>
                  <Plus size={14} className="shrink-0 text-zinc-300 dark:text-zinc-600 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface FounderRaiseCalculatorProps {
  calcRaise: string;
  calcPreMoney: string;
  calcMonthlyBurn: string;
  onChangeRaise: (val: string) => void;
  onChangePreMoney: (val: string) => void;
  onChangeBurn: (val: string) => void;
}

export const FounderRaiseCalculator: React.FC<FounderRaiseCalculatorProps> = ({
  calcRaise,
  calcPreMoney,
  calcMonthlyBurn,
  onChangeRaise,
  onChangePreMoney,
  onChangeBurn,
}) => {
  const raiseNum = Math.max(0, Number(calcRaise.replace(/[^0-9.]/g, '')) || 0);
  const preMoneyNum = Math.max(0, Number(calcPreMoney.replace(/[^0-9.]/g, '')) || 0);
  const burnNum = Math.max(0, Number(calcMonthlyBurn.replace(/[^0-9.]/g, '')) || 0);
  const postMoneyNum = preMoneyNum + raiseNum;
  const dilutionPct = postMoneyNum > 0 ? (raiseNum / postMoneyNum) * 100 : 0;
  const founderRetainedPct = postMoneyNum > 0 ? Math.max(0, 100 - dilutionPct) : 0;
  const runwayMonths = burnNum > 0 ? raiseNum / burnNum : 0;

  const postMoneyRef = useRef<HTMLParagraphElement>(null);
  const dilutionRef = useRef<HTMLParagraphElement>(null);
  const runwayRef = useRef<HTMLParagraphElement>(null);
  const retainedBarRef = useRef<HTMLDivElement>(null);
  const investorBarRef = useRef<HTMLDivElement>(null);
  const calcCardRef = useRef<HTMLDivElement>(null);

  const prevValuesRef = useRef({ postMoney: 0, dilution: 0, runway: 0, mounted: false });

  useEffect(() => {
    const ctx = gsap.context(() => {
      const prev = prevValuesRef.current;
      const dur = prev.mounted ? 0.28 : 0.6;
      const reduce = prefersReducedMotion();

      const animateNum = (
        el: HTMLElement | null,
        from: number,
        to: number,
        formatter: (v: number) => string
      ) => {
        if (!el) return;
        if (reduce || !Number.isFinite(to)) {
          el.textContent = formatter(to);
          return;
        }
        const obj = { value: from };
        gsap.to(obj, {
          value: to,
          duration: dur,
          ease: 'power2.out',
          overwrite: 'auto',
          onUpdate: () => {
            el.textContent = formatter(obj.value);
          },
          onComplete: () => {
            el.textContent = formatter(to);
          },
        });
      };

      if (postMoneyNum > 0) {
        animateNum(postMoneyRef.current, prev.postMoney, postMoneyNum, (v) =>
          formatCurrencyCompact(Math.round(v))
        );
        animateNum(dilutionRef.current, prev.dilution, dilutionPct, (v) => `${v.toFixed(1)}%`);
      } else {
        if (postMoneyRef.current) postMoneyRef.current.textContent = '—';
        if (dilutionRef.current) dilutionRef.current.textContent = '—';
      }

      if (burnNum > 0) {
        animateNum(runwayRef.current, prev.runway, runwayMonths, (v) => `${v.toFixed(1)} mo`);
      } else if (runwayRef.current) {
        runwayRef.current.textContent = '—';
      }

      if (!reduce && postMoneyNum > 0) {
        gsap.to(retainedBarRef.current, {
          scaleX: founderRetainedPct / 100,
          transformOrigin: 'left center',
          duration: dur,
          ease: 'power3.out',
          overwrite: 'auto',
        });
        gsap.to(investorBarRef.current, {
          scaleX: dilutionPct / 100,
          transformOrigin: 'right center',
          duration: dur,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }

      prevValuesRef.current = {
        postMoney: postMoneyNum,
        dilution: dilutionPct,
        runway: runwayMonths,
        mounted: true,
      };
    }, calcCardRef);
    return () => ctx.revert();
  }, [postMoneyNum, dilutionPct, founderRetainedPct, runwayMonths, burnNum]);

  return (
    <div
      ref={calcCardRef}
      className="founder-stagger bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6"
    >
      <div className="pb-5 border-b border-zinc-100 dark:border-zinc-800/80">
        <h3 className="text-[16px] font-semibold text-zinc-950 dark:text-white leading-tight">
          Dilution & Runway Estimator
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Model post-money valuation, equity sold, and expected cash runway before investor conversations.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-5 border-b border-zinc-100 dark:border-zinc-800/80">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Raise Amount</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400 pointer-events-none">$</span>
            <input
              type="number"
              min="0"
              step="25000"
              value={calcRaise}
              onChange={(e) => onChangeRaise(e.target.value)}
              className="admin-num w-full h-10 pl-7 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-sm font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Pre-Money Valuation</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400 pointer-events-none">$</span>
            <input
              type="number"
              min="0"
              step="100000"
              value={calcPreMoney}
              onChange={(e) => onChangePreMoney(e.target.value)}
              className="admin-num w-full h-10 pl-7 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-sm font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Net Monthly Burn</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400 pointer-events-none">$</span>
            <input
              type="number"
              min="0"
              step="5000"
              value={calcMonthlyBurn}
              onChange={(e) => onChangeBurn(e.target.value)}
              className="admin-num w-full h-10 pl-7 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-sm font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100 dark:divide-zinc-800/80 pt-5">
        <div className="pb-4 sm:pb-0 sm:pr-6">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Post-Money Valuation</p>
          <p
            ref={postMoneyRef}
            className="admin-num text-[28px] font-semibold text-zinc-950 dark:text-white leading-tight mt-1"
          >
            {postMoneyNum > 0 ? formatCurrencyCompact(postMoneyNum) : '—'}
          </p>
        </div>
        <div className="py-4 sm:py-0 sm:px-6">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Implied Dilution</p>
          <p
            ref={dilutionRef}
            className="admin-num text-[28px] font-semibold text-zinc-950 dark:text-white leading-tight mt-1"
          >
            {postMoneyNum > 0 ? `${dilutionPct.toFixed(1)}%` : '—'}
          </p>
        </div>
        <div className="pt-4 sm:pt-0 sm:pl-6">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Estimated Runway</p>
          <p
            ref={runwayRef}
            className="admin-num text-[28px] font-semibold text-zinc-950 dark:text-white leading-tight mt-1"
          >
            {burnNum > 0 ? `${runwayMonths.toFixed(1)} mo` : '—'}
          </p>
        </div>
      </div>

      {postMoneyNum > 0 && (
        <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400 admin-num">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-zinc-900 dark:bg-zinc-100 inline-block" />
              Existing ownership · {founderRetainedPct.toFixed(1)}%
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#EAB308] inline-block" />
              New investors · {dilutionPct.toFixed(1)}%
            </span>
          </div>
          <div className="relative w-full h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div
              ref={retainedBarRef}
              className="absolute inset-0 bg-zinc-900 dark:bg-zinc-100 origin-left"
              style={{ transform: `scaleX(${founderRetainedPct / 100})` }}
            />
            <div
              ref={investorBarRef}
              className="absolute inset-0 bg-[#EAB308] origin-right"
              style={{ transform: `scaleX(${dilutionPct / 100})` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
