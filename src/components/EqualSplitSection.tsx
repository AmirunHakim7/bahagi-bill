import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Scale, Users } from 'lucide-react';
import type { BillSummary, Language, Participant } from '../types';
import { formatCurrency, formatRM } from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface EqualSplitSectionProps {
  equalBaseAmount: number;
  participants: Participant[];
  summary: BillSummary;
  lang: Language;
  onChangeBaseAmount: (amount: number) => void;
}

export function EqualSplitSection({
  equalBaseAmount,
  participants,
  summary,
  lang,
  onChangeBaseAmount,
}: EqualSplitSectionProps) {
  const t = getTranslations(lang);
  const [inputStr, setInputStr] = useState(
    equalBaseAmount > 0 ? equalBaseAmount.toString() : ''
  );
  const inputStrRef = useRef(inputStr);
  inputStrRef.current = inputStr;

  // Sync external updates (e.g. bill switch or preset buttons) without fighting mid-typing input
  useEffect(() => {
    const parsedCurrent = parseFloat(inputStrRef.current.replace(',', '.'));
    const normalizedCurrent = Number.isNaN(parsedCurrent) ? 0 : parsedCurrent;
    if (Math.abs(normalizedCurrent - equalBaseAmount) > 0.001) {
      setInputStr(equalBaseAmount > 0 ? equalBaseAmount.toFixed(2) : '');
    }
  }, [equalBaseAmount]);

  const handleInputChange = (val: string) => {
    const normalized = val.replace(',', '.');
    if (!/^\d*\.?\d*$/.test(normalized)) return;
    const cleaned = normalized.replace(/^0+(?=\d)/, '');
    setInputStr(cleaned);
    if (!cleaned || cleaned === '.') {
      onChangeBaseAmount(0);
      return;
    }
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChangeBaseAmount(Math.round(parsed * 100) / 100);
    }
  };

  const addPreset = (delta: number) => {
    navigator.vibrate?.(10);
    const next = Math.round((Math.max(0, equalBaseAmount) + delta) * 100) / 100;
    setInputStr(next.toFixed(2));
    onChangeBaseAmount(next);
  };

  const resetAmount = () => {
    navigator.vibrate?.(10);
    setInputStr('');
    onChangeBaseAmount(0);
  };

  const count = participants.length;
  const perPersonGrandTotal = count > 0 ? summary.grandTotal / count : 0;
  const perPersonGrandTotalMYR = count > 0 ? summary.grandTotalMYR / count : 0;
  const symbol = summary.currency.symbol;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
      {/* Header */}
      <div className="mb-3.5 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.equalSplitTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.equalSplitDesc}
            </p>
          </div>
        </div>
      </div>

      {/* Big Fintech Currency Input */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-5 transition-colors focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-slate-800 dark:bg-[#0B101B] dark:focus-within:border-emerald-500 dark:focus-within:bg-[#0B101B]">
        <label
          htmlFor="equal-base-amount-input"
          className="mb-2 block text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
        >
          {t.equalBaseAmountLabel}
        </label>

        <div className="flex items-baseline justify-center gap-2">
          <span className="font-mono-num text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
            {symbol}
          </span>
          <input
            id="equal-base-amount-input"
            type="text"
            inputMode="decimal"
            value={inputStr}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="0.00"
            className="font-mono-num w-44 bg-transparent text-center text-3xl font-extrabold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none dark:text-white dark:placeholder:text-slate-700"
          />
        </div>

        {/* Quick Preset Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {[10, 20, 50].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => addPreset(amt)}
              className="font-mono-num rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-emerald-500/50 hover:text-emerald-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300"
            >
              +{symbol} {amt}
            </button>
          ))}
          <button
            type="button"
            onClick={resetAmount}
            disabled={equalBaseAmount <= 0}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-rose-500/40 hover:text-rose-500 active:scale-95 disabled:opacity-40 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-rose-400"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t.resetZero}</span>
          </button>
        </div>
      </div>

      {/* Live Per-Person Preview Pill */}
      <div className="mt-3.5">
        {count === 0 ? (
          <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/[0.06] px-3 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            <Users className="h-3.5 w-3.5" />
            <span>{t.addPeopleFirst}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3.5 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-500/[0.08]">
            <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              {t.equalPerPersonPreview}
            </span>
            <div className="text-right">
              <div className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-200">
                {count} {t.peopleCount} ×{' '}
                {formatCurrency(perPersonGrandTotal, summary.currency)} {t.splitEach}
              </div>
              {summary.isForeignCurrency && perPersonGrandTotal > 0 && (
                <div className="font-mono-num text-[10px] font-bold text-emerald-600/85 dark:text-emerald-400/90">
                  ≈ {formatRM(perPersonGrandTotalMYR)} {t.splitEach}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
