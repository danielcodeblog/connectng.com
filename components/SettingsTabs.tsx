import React, { useLayoutEffect, useMemo, useRef } from 'react';
import {
  User,
  CreditCard,
  Lock,
  Bell,
  ScrollText,
  Eye,
  UserMinus,
  HelpCircle,
  Palette,
} from 'lucide-react';
import { glideIndicator } from '../lib/gsapMotion';

export interface SettingsTabItem {
  id: string;
  label: string;
  group?: string;
  description?: string;
  keywords?: string;
  badge?: string;
}

interface SettingsTabsProps {
  tabs: SettingsTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  searchQuery?: string;
}

const tabIcons: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  profile: User,
  appearance: Palette,
  subscription: CreditCard,
  password: Lock,
  notifications: Bell,
  account: UserMinus,
  terms: ScrollText,
  privacy: Eye,
  help: HelpCircle,
};

export const SettingsTabs: React.FC<SettingsTabsProps> = ({
  tabs,
  activeTab,
  onTabChange,
  searchQuery = '',
}) => {
  const desktopListRef = useRef<HTMLElement>(null);
  const desktopIndicatorRef = useRef<HTMLDivElement>(null);
  const mobileListRef = useRef<HTMLDivElement>(null);
  const mobileIndicatorRef = useRef<HTMLDivElement>(null);
  const hasMountedRef = useRef(false);

  const visibleTabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tabs;
    return tabs.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        (t.group || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.keywords || '').toLowerCase().includes(q)
    );
  }, [tabs, searchQuery]);

  const groupedTabs = useMemo(() => {
    const groups: { label: string; items: SettingsTabItem[] }[] = [];
    for (const tab of visibleTabs) {
      const label = tab.group || 'General';
      const existing = groups.find((g) => g.label === label);
      if (existing) {
        existing.items.push(tab);
      } else {
        groups.push({ label, items: [tab] });
      }
    }
    return groups;
  }, [visibleTabs]);

  useLayoutEffect(() => {
    const isInstant = !hasMountedRef.current;
    const desktopActive =
      desktopListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
    if (desktopActive) {
      glideIndicator(desktopIndicatorRef.current, desktopActive, 'y', isInstant);
    } else if (desktopIndicatorRef.current) {
      desktopIndicatorRef.current.style.opacity = '0';
    }

    const mobileActive =
      mobileListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
    if (mobileActive) {
      glideIndicator(mobileIndicatorRef.current, mobileActive, 'x', isInstant);
    } else if (mobileIndicatorRef.current) {
      mobileIndicatorRef.current.style.opacity = '0';
    }
    if (mobileActive && mobileListRef.current && !isInstant) {
      mobileActive.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    hasMountedRef.current = true;
  }, [activeTab, visibleTabs.length]);

  useLayoutEffect(() => {
    const onResize = () => {
      const desktopActive =
        desktopListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
      if (desktopActive) glideIndicator(desktopIndicatorRef.current, desktopActive, 'y', true);
      const mobileActive =
        mobileListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
      if (mobileActive) glideIndicator(mobileIndicatorRef.current, mobileActive, 'x', true);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [activeTab]);

  if (visibleTabs.length === 0) {
    return (
      <div className="py-6 px-3 text-center text-xs text-zinc-400 dark:text-zinc-500">
        No matching settings for &ldquo;{searchQuery}&rdquo;
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Mobile: Horizontal Underline Strip with Gliding GSAP Indicator */}
      <div
        ref={mobileListRef}
        className="relative flex lg:hidden overflow-x-auto no-scrollbar gap-1 pb-2 border-b border-zinc-200/80 dark:border-zinc-800/80 -mx-1 px-1"
      >
        <div
          ref={mobileIndicatorRef}
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] rounded-full bg-[#EAB308] pointer-events-none opacity-0"
        />
        {visibleTabs.map((tab) => {
          const Icon = tabIcons[tab.id] || User;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative flex items-center gap-1.5 px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 rounded-md ${
                isActive
                  ? 'text-zinc-950 dark:text-white font-semibold'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200 font-medium'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-[#EAB308]' : 'text-zinc-400 dark:text-zinc-500'} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-medium">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop: Grouped Navigation Rail with Gliding GSAP Highlight */}
      <nav
        ref={desktopListRef}
        className="relative hidden lg:flex flex-col w-full gap-5"
        aria-label="Settings sections"
      >
        <div
          ref={desktopIndicatorRef}
          aria-hidden="true"
          className="absolute left-0 right-0 top-0 rounded-xl bg-white dark:bg-[#191920] border border-zinc-200/90 dark:border-zinc-700/80 shadow-[0_2px_8px_rgba(0,0,0,0.05)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] pointer-events-none opacity-0"
        />

        {groupedTabs.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <span className="px-3 pb-1.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 select-none">
              {group.label}
            </span>
            {group.items.map((tab) => {
              const Icon = tabIcons[tab.id] || User;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-tab-id={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={`relative z-10 w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 ${
                    isActive
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#EAB308] text-zinc-950 shadow-xs'
                          : 'bg-zinc-200/50 dark:bg-zinc-800/70 text-zinc-500 dark:text-zinc-400 group-hover:bg-zinc-200/90 dark:group-hover:bg-zinc-800 group-hover:text-zinc-900 dark:group-hover:text-zinc-100'
                      }`}
                    >
                      <Icon size={14} />
                    </span>
                    <span
                      className={`text-[13px] truncate whitespace-nowrap ${
                        isActive ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {tab.label}
                    </span>
                  </div>

                  {tab.badge ? (
                    <span
                      className={`text-[11px] font-mono shrink-0 whitespace-nowrap ${
                        tab.badge.toLowerCase() === 'paused'
                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                          : isActive
                            ? 'text-amber-700 dark:text-amber-400 font-semibold'
                            : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full shrink-0 transition-opacity duration-200 ${
                        isActive ? 'bg-[#EAB308] opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
};
