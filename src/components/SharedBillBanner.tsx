import { BookmarkPlus, Link2, X } from 'lucide-react';
import type { Language } from '../types';
import { getTranslations } from '../utils/i18n';

interface SharedBillBannerProps {
  lang: Language;
  onSaveCopy: () => void;
  onExit: () => void;
}

export function SharedBillBanner({
  lang,
  onSaveCopy,
  onExit,
}: SharedBillBannerProps) {
  const t = getTranslations(lang);

  return (
    <div className="mb-4 animate-fade-slide-up rounded-3xl border border-sky-500/35 bg-gradient-to-br from-sky-500/[0.12] via-emerald-500/[0.08] to-teal-500/[0.1] p-3.5 shadow-sm backdrop-blur-md dark:border-sky-400/30 dark:from-sky-500/[0.15] dark:via-emerald-500/[0.1] dark:to-teal-500/[0.12]">
      <div className="flex items-start gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-600 dark:text-sky-300">
          <Link2 className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
            {t.sharedBillBannerTitle}
          </h2>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            {t.sharedBillBannerDesc}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(12);
            onSaveCopy();
          }}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow-sm shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.98]"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
          <span>{t.saveSharedBillBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(8);
            onExit();
          }}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-white active:scale-95 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
          <span>{t.exitSharedBillBtn}</span>
        </button>
      </div>
    </div>
  );
}
