import { useEffect, useState } from 'react';
import { Download, Loader2, Moon, Share2, Sun, X } from 'lucide-react';
import type { Bill, BillSummary, Language, Theme } from '../types';
import { getTranslations } from '../utils/i18n';
import {
  generateReceiptCardBlob,
  generateReceiptCardDataUrl,
} from '../utils/receiptCard';

interface ReceiptCardModalProps {
  open: boolean;
  bill: Bill;
  summary: BillSummary;
  lang: Language;
  defaultTheme: Theme;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function slugifyTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'resit';
}

export function ReceiptCardModal({
  open,
  bill,
  summary,
  lang,
  defaultTheme,
  onClose,
  onNotify,
}: ReceiptCardModalProps) {
  const t = getTranslations(lang);
  const [cardTheme, setCardTheme] = useState<Theme>(defaultTheme);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Sync default theme when opening modal
  useEffect(() => {
    if (open) {
      setCardTheme(defaultTheme);
    }
  }, [open, defaultTheme]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setPreviewUrl(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    generateReceiptCardDataUrl(bill, summary, lang, cardTheme)
      .then((url) => {
        if (!cancelled) {
          setPreviewUrl(url);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewUrl(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, bill, summary, lang, cardTheme]);

  if (!open) return null;

  const filename = `bahagi-bil-${slugifyTitle(bill.title)}.png`;

  const triggerDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(t.cardDownloadedToast);
  };

  const handleDownload = async () => {
    if (busyAction) return;
    navigator.vibrate?.(10);
    setBusyAction(true);
    try {
      const blob = await generateReceiptCardBlob(bill, summary, lang, cardTheme);
      triggerDownload(blob);
    } catch {
      // Ignore canvas/blob generation errors gracefully
    } finally {
      setBusyAction(false);
    }
  };

  const handleShare = async () => {
    if (busyAction) return;
    navigator.vibrate?.(10);
    setBusyAction(true);
    try {
      const blob = await generateReceiptCardBlob(bill, summary, lang, cardTheme);
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            files: [file],
            title: bill.title.trim() || t.appName,
            text: `${t.appName} — ${bill.title.trim() || (lang === 'ms' ? 'Ringkasan Bil' : 'Bill Summary')}`,
          });
          return;
        } catch (err) {
          // If user cancelled share sheet, don't force download
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }

      // Fallback: download PNG directly
      triggerDownload(blob);
    } catch {
      // Ignore canvas/blob generation errors gracefully
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.receiptCardTitle}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F1623] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-2 px-5 pb-3 pt-3.5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {t.receiptCardTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.receiptCardSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            aria-label={t.closeBtn}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Card Theme Toggle */}
        <div className="flex items-center justify-between px-5 pb-3">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {t.cardThemeLabel}
          </span>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-[#151F32]">
            <button
              type="button"
              onClick={() => setCardTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                cardTheme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-amber-500" />
              <span>{lang === 'ms' ? 'Kertas Cerah' : 'Light Paper'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCardTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                cardTheme === 'dark'
                  ? 'bg-slate-900 text-emerald-300 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{lang === 'ms' ? 'Obsidian Gelap' : 'Dark Luxe'}</span>
            </button>
          </div>
        </div>

        {/* Live High-DPI Preview */}
        <div className="flex-1 overflow-y-auto bg-slate-100/80 px-5 py-4 dark:bg-[#070B12]">
          {loading || !previewUrl ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-500" />
              <p className="mt-2.5 text-xs font-semibold">{t.generatingCard}</p>
            </div>
          ) : (
            <img
              src={previewUrl}
              alt={t.receiptCardTitle}
              className="mx-auto w-full max-w-[360px] rounded-2xl shadow-xl"
            />
          )}
        </div>

        {/* Share & Download Actions */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200/80 bg-white px-5 py-3.5 pb-safe dark:border-slate-800 dark:bg-[#0F1623]">
          <button
            type="button"
            disabled={loading || busyAction}
            onClick={handleShare}
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-40"
          >
            <Share2 className="h-4 w-4" />
            <span>{t.shareImageBtn}</span>
          </button>

          <button
            type="button"
            disabled={loading || busyAction}
            onClick={handleDownload}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-100 py-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-200/80 active:scale-[0.98] disabled:opacity-40 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>{t.downloadPngBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
