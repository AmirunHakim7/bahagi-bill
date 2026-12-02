import { useEffect, useState } from 'react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import type { CurrencyConfig, Language } from '../types';
import { formatCurrency, formatRM } from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface DuitNowQrModalProps {
  open: boolean;
  qrCodeDataUrl?: string;
  payerName: string;
  bankName: string;
  accountNumber: string;
  grandTotal: number;
  grandTotalMYR?: number;
  currency?: CurrencyConfig;
  lang: Language;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function DuitNowQrModal({
  open,
  qrCodeDataUrl,
  payerName,
  bankName,
  accountNumber,
  grandTotal,
  grandTotalMYR,
  currency,
  lang,
  onClose,
  onNotify,
}: DuitNowQrModalProps) {
  const t = getTranslations(lang);
  const [copiedAcc, setCopiedAcc] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !qrCodeDataUrl) return null;

  const isForeign = Boolean(currency && currency.code !== 'MYR');

  const handleCopyAccount = async () => {
    if (!accountNumber.trim()) return;
    navigator.vibrate?.(10);
    try {
      await navigator.clipboard.writeText(accountNumber.trim());
    } catch {
      const ta = document.createElement('textarea');
      ta.value = accountNumber.trim();
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedAcc(true);
    onNotify(t.accountCopiedToast);
    setTimeout(() => setCopiedAcc(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.qrModalTitle}
    >
      <div
        className="animate-pop-in w-full max-w-sm overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F1623]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* DuitNow Official Pink Header Banner */}
        <div className="relative bg-[#ED2E67] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs">
                <QrCode className="h-4.5 w-4.5 text-white" />
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-white/85">
                  DuitNow QR
                </div>
                <h2 className="text-sm font-extrabold leading-tight text-white">
                  {t.qrModalTitle}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/20 text-white transition hover:bg-black/30 active:scale-95"
              aria-label={t.closeBtn}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-col items-center p-5">
          {/* Pure-White High-Contrast QR Frame (Always white even in Dark Mode!) */}
          <div className="w-full max-w-[260px] rounded-2xl border-2 border-[#ED2E67]/20 bg-white p-4 shadow-md">
            <img
              src={qrCodeDataUrl}
              alt="DuitNow QR Code"
              className="mx-auto aspect-square w-full object-contain"
            />
          </div>

          {/* Grand Total Badge */}
          <div className="mt-4 flex flex-col items-center gap-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <span>{t.grandTotal}:</span>
              <span className="font-mono-num text-sm font-extrabold">
                {formatCurrency(grandTotal, currency)}
              </span>
            </div>
            {isForeign && grandTotalMYR !== undefined && (
              <span className="font-mono-num text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                ≈ {formatRM(grandTotalMYR)}
              </span>
            )}
          </div>

          {/* Payer & Bank Info */}
          <div className="mt-4 w-full space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 text-center dark:border-slate-800 dark:bg-[#0B101B]">
            {payerName && (
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                {payerName}
              </div>
            )}
            {bankName && (
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {bankName}
              </div>
            )}
            {accountNumber && (
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="font-mono-num text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  {accountNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 transition hover:border-emerald-500/50 hover:text-emerald-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedAcc ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedAcc ? (lang === 'ms' ? 'Disalin' : 'Copied') : t.copyAccountBtn}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
