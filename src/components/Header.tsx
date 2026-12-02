import { Moon, Plus, Settings, Sun } from 'lucide-react';
import type { Language, Theme } from '../types';
import { getTranslations } from '../utils/i18n';

interface HeaderProps {
  theme: Theme;
  lang: Language;
  billTitle?: string;
  onToggleTheme: () => void;
  onNewBill: () => void;
  onOpenSettings: () => void;
}

export function Header({
  theme,
  lang,
  billTitle,
  onToggleTheme,
  onNewBill,
  onOpenSettings,
}: HeaderProps) {
  const t = getTranslations(lang);
  const subtitle = billTitle?.trim() || t.appTagline;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#F3F6F5]/80 backdrop-blur-2xl dark:border-slate-800/70 dark:bg-[#070B12]/80">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[13px] bg-[#06191C] shadow-md shadow-emerald-500/25 ring-1 ring-emerald-400/35">
            <img
              src="/icon-192.png"
              alt={t.appName}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t.appName}
            </h1>
            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(10);
              onNewBill();
            }}
            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            title={t.newBill}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
            <span>{lang === 'ms' ? 'Bil' : 'New'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(8);
              onToggleTheme();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-600 shadow-2xs transition hover:bg-white active:scale-95 dark:border-slate-800 dark:bg-[#0F1623] dark:text-slate-300 dark:hover:bg-[#151F32]"
            aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
            title={theme === 'dark' ? t.lightMode : t.darkMode}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white/80 text-slate-600 shadow-2xs transition hover:bg-white active:scale-95 dark:border-slate-800 dark:bg-[#0F1623] dark:text-slate-300 dark:hover:bg-[#151F32]"
            aria-label={t.settings}
            title={t.settings}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
