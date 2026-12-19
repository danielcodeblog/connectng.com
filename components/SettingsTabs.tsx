import React, { useLayoutEffect, useRef } from 'react';
import { User, CreditCard, Lock, Bell, ScrollText, Eye, UserMinus, HelpCircle } from 'lucide-react';
import { glideIndicator } from '../lib/gsapMotion';

export interface SettingsTabItem {
  id: string;
  label: string;
  description?: string;
  badge?: string;
}

interface SettingsTabsProps {
  tabs: SettingsTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
}

const tabIcons: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  profile: User,
  subscription: CreditCard,
  password: Lock,
  notifications: Bell,
  account: UserMinus,
  terms: ScrollText,
  privacy: Eye,
  help: HelpCircle,
};

export const SettingsTabs: React.FC<SettingsTabsProps> = ({ tabs, activeTab, onTabChange }) => {
  const desktopListRef = useRef<HTMLDivElement>(null);
  const desktopIndicatorRef = useRef<HTMLDivElement>(null);
  const mobileListRef = useRef<HTMLDivElement>(null);
  const mobileIndicatorRef = useRef<HTMLDivElement>(null);
  const hasMountedRef = useRef(false);

  useLayoutEffect(() => {
    const isInstant = !hasMountedRef.current;
    const desktopActive = desktopListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
    glideIndicator(desktopIndicatorRef.current, desktopActive, 'y', isInstant);

    const mobileActive = mobileListRef.current?.querySelector<HTMLElement>(`[data-tab-id="${activeTab}"]`) || null;
    glideIndicator(mobileIndicatorRef.current, mobileActive, 'x', isInstant);
    if (mobileActive && mobileListRef.current && !isInstant) {
      mobileActive.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    hasMountedRef.current = true;
  }, [activeTab, tabs.length]);

  return (
    <div className="w-full">
      {/* Mobile: Underline Tab Strip with Gliding GSAP Indicator */}
      <div
        ref={mobileListRef}
        className="relative flex lg:hidden overflow-x-auto no-scrollbar gap-1 pb-2 border-b border-zinc-200/80 dark:border-zinc-800 -mx-1 px-1"
      >
        <div
          ref={mobileIndicatorRef}
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] bg-[#EAB308] pointer-events-none opacity-0"
        />
        {tabs.map((tab) => {
          const Icon = tabIcons[tab.id] || User;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              data-tab-id={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 rounded-md ${
                isActive
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-[#EAB308]' : 'text-zinc-400'} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                  · {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop: Quiet Vertical Navigation Rail with Gliding GSAP Highlight */}
      <nav ref={desktopListRef} className="relative hidden lg:flex flex-col gap-0.5 w-full" aria-label="Settings sections">
        <div
          ref={desktopIndicatorRef}
          aria-hidden="true"
          className="absolute left-0 right-0 top-0 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)] pointer-events-none opacity-0"
        />
        {tabs.map((tab) => {
          const Icon = tabIcons[tab.id] || User;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              data-tab-id={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative z-10 w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 ${
                isActive
                  ? 'text-zinc-950 dark:text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  size={16}
                  className={`shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#EAB308]'
                      : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300'
                  }`}
                />
                <div className="flex flex-col min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[13px] truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
                      {tab.label}
                    </span>
                    {tab.badge && (
                      <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                        · {tab.badge}
                      </span>
                    )}
                  </div>
                  {tab.description && (
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate mt-0.5 font-normal">
                      {tab.description}
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 transition-opacity duration-200 ${
                  isActive ? 'bg-[#EAB308] opacity-100' : 'opacity-0'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </nav>
    </div>
  );
};
