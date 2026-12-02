import { Calculator, History, UtensilsCrossed } from 'lucide-react';
import type { Language, TabId } from '../types';
import { getTranslations } from '../utils/i18n';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  lang: Language;
  unassignedCount: number;
  unpaidCount: number;
  historyCount: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  lang,
  unassignedCount,
  unpaidCount,
  historyCount,
}: BottomNavProps) {
  const t = getTranslations(lang);

  const tabs: {
    id: TabId;
    label: string;
    icon: typeof UtensilsCrossed;
    badge?: number;
    badgeTone?: 'amber' | 'emerald' | 'slate';
  }[] = [
    {
      id: 'input',
      label: t.tabInput,
      icon: UtensilsCrossed,
      badge: unassignedCount > 0 ? unassignedCount : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'summary',
      label: t.tabSummary,
      icon: Calculator,
      badge: unpaidCount > 0 ? unpaidCount : undefined,
      badgeTone: 'emerald',
    },
    {
      id: 'history',
      label: t.tabHistory,
      icon: History,
      badge: historyCount > 0 ? historyCount : undefined,
      badgeTone: 'slate',
    },
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pt-2 pb-safe"
    >
      <div className="pointer-events-auto mx-auto grid max-w-lg grid-cols-3 gap-1 rounded-[26px] border border-slate-200/80 bg-white/88 p-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] backdrop-blur-2xl dark:border-slate-800/85 dark:bg-[#0E1523]/90 dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.75)]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (!isActive) navigator.vibrate?.(8);
                onSelectTab(tab.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-[20px] py-2 text-[11px] font-bold transition-all active:scale-95 ${
                isActive
                  ? 'bg-emerald-500/14 text-emerald-700 shadow-2xs ring-1 ring-emerald-500/25 dark:bg-emerald-500/18 dark:text-emerald-300 dark:ring-emerald-500/30'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 2} />
                {tab.badge !== undefined && (
                  <span
                    className={`font-mono-num absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold leading-none shadow-xs ${
                      tab.badgeTone === 'amber'
                        ? 'bg-amber-500 text-slate-950'
                        : tab.badgeTone === 'emerald'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </div>
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
