import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Globe2, RotateCcw } from 'lucide-react';
import type { CurrencyConfig, Language } from '../types';
import {
  DEFAULT_MYR_CURRENCY,
  formatExchangeRate,
  TRAVEL_CURRENCIES,
} from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface TravelCurrencyBarProps {
  currency: CurrencyConfig;
  lang: Language;
  onChangeCurrency: (next?: CurrencyConfig) => void;
}

export function TravelCurrencyBar({
  currency,
  lang,
  onChangeCurrency,
}: TravelCurrencyBarProps) {
  const t = getTranslations(lang);
  const isForeign = currency.code !== 'MYR';
  const [expanded, setExpanded] = useState(isForeign);

  const [rateText, setRateText] = useState(() =>
    formatExchangeRate(currency.rateToMYR)
  );
  const rateTextRef = useRef(rateText);
  rateTextRef.current = rateText;

  // Auto-open when switching to a bill with foreign currency
  useEffect(() => {
    if (isForeign) {
      setExpanded(true);
    }
  }, [isForeign, currency.code]);

  // Sync external rate changes (e.g. preset click or bill switch) without fighting mid-typing
  useEffect(() => {
    const parsed = parseFloat(rateTextRef.current.replace(',', '.'));
    if (
      Number.isNaN(parsed) ||
      Math.abs(parsed - currency.rateToMYR) > 1e-7
    ) {
      setRateText(formatExchangeRate(currency.rateToMYR));
    }
  }, [currency.code, currency.rateToMYR]);

  const activePreset = TRAVEL_CURRENCIES.find((c) => c.code === currency.code);

  const handleSelectPreset = (code: string) => {
    navigator.vibrate?.(8);
    if (code === 'MYR') {
      onChangeCurrency(undefined);
      setRateText('1');
      return;
    }
    const preset = TRAVEL_CURRENCIES.find((c) => c.code === code);
    if (!preset) return;
    const nextRate =
      currency.code === preset.code && currency.rateToMYR > 0
        ? currency.rateToMYR
        : preset.defaultRate;
    setRateText(formatExchangeRate(nextRate));
    onChangeCurrency({
      code: preset.code,
      symbol: preset.symbol,
      rateToMYR: nextRate,
    });
  };

  const handleRateChange = (raw: string) => {
    const normalized = raw.replace(',', '.');
    if (!/^\d*\.?\d*$/.test(normalized)) return;
    const cleaned = normalized.replace(/^0+(?=\d)/, '');
    setRateText(cleaned);

    if (!cleaned || cleaned === '.') return;
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onChangeCurrency({
        code: currency.code,
        symbol: currency.symbol,
        rateToMYR: parsed,
      });
    }
  };

  const handleRateBlur = () => {
    const parsed = parseFloat(rateText.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) {
      const fallback = activePreset?.defaultRate ?? DEFAULT_MYR_CURRENCY.rateToMYR;
      setRateText(formatExchangeRate(fallback));
      if (isForeign) {
        onChangeCurrency({
          code: currency.code,
          symbol: currency.symbol,
          rateToMYR: fallback,
        });
      }
    } else {
      setRateText(formatExchangeRate(parsed));
    }
  };

  const handleResetMYR = () => {
    navigator.vibrate?.(8);
    onChangeCurrency(undefined);
    setRateText('1');
    setExpanded(false);
  };

  return (
    <div className="mt-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
      {/* Compact Header Toggle Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(6);
            setExpanded((prev) => !prev);
          }}
          className="inline-flex min-w-0 items-center gap-2 rounded-xl py-0.5 text-left transition hover:opacity-85"
        >
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              isForeign
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-slate-300'
            }`}
          >
            <span>{activePreset?.flag ?? '💱'}</span>
            <span className="font-mono-num">
              {currency.code} ({currency.symbol})
            </span>
          </span>

          {isForeign ? (
            <span className="inline-flex items-center gap-1 truncate text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <Globe2 className="h-3 w-3 shrink-0" />
              <span className="truncate">
                1 {currency.code} = RM {formatExchangeRate(currency.rateToMYR)}
              </span>
            </span>
          ) : (
            <span className="truncate text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {lang === 'ms' ? 'Tukar Mata Wang / Travel' : 'Travel Currency'}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {isForeign && (
            <button
              type="button"
              onClick={handleResetMYR}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500 transition hover:border-emerald-500/40 hover:text-emerald-600 active:scale-95 dark:border-slate-700 dark:bg-[#0B101B] dark:text-slate-400 dark:hover:text-emerald-300"
              title={t.resetToMYR}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>MYR</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={t.travelCurrencyLabel}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-[#151F32] dark:text-slate-400"
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Travel Currency Picker & Exchange Rate Row */}
      {expanded && (
        <div className="mt-2.5 space-y-2.5 animate-fade-slide-up">
          {/* Horizontal Scrollable Currency Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {TRAVEL_CURRENCIES.map((preset) => {
              const active = currency.code === preset.code;
              return (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => handleSelectPreset(preset.code)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                    active
                      ? 'border-emerald-500 bg-emerald-500 text-slate-950 shadow-xs shadow-emerald-500/25'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/40 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-300 dark:hover:border-emerald-500/40'
                  }`}
                >
                  <span>{preset.flag}</span>
                  <span className="font-mono-num">{preset.code}</span>
                </button>
              );
            })}
          </div>

          {/* Exchange Rate Editor when Foreign Currency Active */}
          {isForeign && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2 dark:border-emerald-500/20 dark:bg-emerald-500/[0.08]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="font-mono-num text-emerald-700 dark:text-emerald-300">
                  1 {currency.code}
                </span>
                <span className="text-slate-400">=</span>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rateText}
                    onChange={(e) => handleRateChange(e.target.value)}
                    onBlur={handleRateBlur}
                    aria-label={t.exchangeRateLabel}
                    className="font-mono-num w-24 rounded-xl border border-emerald-500/35 bg-white px-2.5 py-1 text-right text-xs font-extrabold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-emerald-500/30 dark:bg-[#0B101B] dark:text-white"
                  />
                </div>
                <span className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                  MYR
                </span>
              </div>

              <button
                type="button"
                onClick={handleResetMYR}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-emerald-500/40 hover:text-emerald-600 active:scale-95 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-300 dark:hover:text-emerald-300"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.resetToMYR}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
