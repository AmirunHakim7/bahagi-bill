import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowRight, Percent, RotateCcw, Sparkles, Tag } from 'lucide-react';
import type { BillSummary, Language, TaxConfig } from '../types';
import { calculateMalaysian5SenRounding } from '../utils/calculations';
import { formatCurrency, formatExchangeRate, formatRM } from '../utils/format';
import { getTranslations } from '../utils/i18n';

function sanitizeDecimalInput(raw: string, allowNegative = false): string | null {
  const normalized = raw.replace(',', '.');
  const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;
  if (!pattern.test(normalized)) return null;

  // Strip leading zeros like "06" -> "6", "00" -> "0", "-06" -> "-6", while keeping "0." / "0.5"
  if (allowNegative && normalized.startsWith('-')) {
    return '-' + normalized.slice(1).replace(/^0+(?=\d)/, '');
  }
  return normalized.replace(/^0+(?=\d)/, '');
}

function CleanNumericInput({
  value,
  onChangeValue,
  allowNegative = false,
  max,
  placeholder = '0',
  className,
  ariaLabel,
}: {
  value: number;
  onChangeValue: (next: number) => void;
  allowNegative?: boolean;
  max?: number;
  placeholder?: string;
  className: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState<string>(() => (value === 0 ? '' : String(value)));
  const textRef = useRef(text);
  textRef.current = text;

  // Sync external updates (preset buttons, bill switch, Auto 5 Sen, Reset) without disrupting active typing
  useEffect(() => {
    const parsed = parseFloat(textRef.current);
    const currentNum = Number.isNaN(parsed) ? 0 : parsed;
    if (Math.abs(currentNum - value) > 0.0001) {
      setText(value === 0 ? '' : String(value));
    }
  }, [value]);

  const handleChange = (raw: string) => {
    const cleaned = sanitizeDecimalInput(raw, allowNegative);
    if (cleaned === null) return;

    if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
      setText(cleaned);
      onChangeValue(0);
      return;
    }

    const parsed = parseFloat(cleaned);
    if (Number.isNaN(parsed)) return;

    if (max !== undefined && parsed > max) {
      setText(String(max));
      onChangeValue(max);
      return;
    }

    setText(cleaned);
    onChangeValue(allowNegative ? parsed : Math.max(0, parsed));
  };

  const handleBlur = () => {
    const parsed = parseFloat(text);
    if (Number.isNaN(parsed) || parsed === 0) {
      setText('');
      if (value !== 0) onChangeValue(0);
    } else {
      setText(String(parsed));
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
      className={className}
    />
  );
}

interface TaxEngineSectionProps {
  tax: TaxConfig;
  summary: BillSummary;
  lang: Language;
  totalCardRef?: RefObject<HTMLDivElement | null>;
  onUpdateTax: (tax: TaxConfig) => void;
  onGoToSummary: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        navigator.vibrate?.(8);
        onChange(!checked);
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-emerald-500 shadow-xs shadow-emerald-500/40' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function TaxEngineSection({
  tax,
  summary,
  lang,
  totalCardRef,
  onUpdateTax,
  onGoToSummary,
}: TaxEngineSectionProps) {
  const t = getTranslations(lang);
  const { currency, isForeignCurrency } = summary;
  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, showPlus);

  const nudgeRounding = (delta: number) => {
    navigator.vibrate?.(8);
    const next = Math.round((tax.roundingAdjustment + delta) * 100) / 100;
    onUpdateTax({ ...tax, roundingAdjustment: next });
  };

  const applyAuto5Sen = () => {
    navigator.vibrate?.(10);
    const adj = calculateMalaysian5SenRounding(summary.rawTotal);
    onUpdateTax({ ...tax, roundingAdjustment: adj });
  };

  const formattedHeroFull = formatCurrency(summary.grandTotal, currency);
  const heroPrefix = `${currency.symbol} `;
  const formattedTotalNum = formattedHeroFull.startsWith(heroPrefix)
    ? formattedHeroFull.slice(heroPrefix.length)
    : Math.abs(summary.grandTotal).toFixed(2);

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
      {/* Header */}
      <div className="mb-3 flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
          <Percent className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.taxTitle}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t.taxSubtitle}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {/* Service Charge */}
        <div
          className={`rounded-2xl border p-3 transition ${
            tax.serviceChargeEnabled
              ? 'border-emerald-500/30 bg-emerald-500/[0.04] shadow-[0_0_20px_-10px_rgba(16,185,129,0.35)] dark:border-emerald-500/25 dark:bg-emerald-500/[0.05]'
              : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0B101B]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={tax.serviceChargeEnabled}
                onChange={(v) => onUpdateTax({ ...tax, serviceChargeEnabled: v })}
                label={t.serviceCharge}
              />
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {t.serviceCharge}
                </div>
                <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                  {tax.serviceChargeEnabled
                    ? `+${fmt(summary.serviceChargeAmount)}`
                    : fmt(0)}
                </div>
              </div>
            </div>

            {tax.serviceChargeEnabled && (
              <div className="flex items-center gap-1.5">
                {[5, 10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateTax({ ...tax, serviceChargeRate: preset })}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      tax.serviceChargeRate === preset
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200 dark:bg-[#151F32] dark:text-slate-400'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
                <div className="relative w-16">
                  <CleanNumericInput
                    value={tax.serviceChargeRate}
                    max={100}
                    ariaLabel={t.serviceCharge}
                    onChangeValue={(v) =>
                      onUpdateTax({ ...tax, serviceChargeRate: v })
                    }
                    className="font-mono-num w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-2 pr-5 text-right text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    %
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SST */}
        <div
          className={`rounded-2xl border p-3 transition ${
            tax.sstEnabled
              ? 'border-emerald-500/30 bg-emerald-500/[0.04] shadow-[0_0_20px_-10px_rgba(16,185,129,0.35)] dark:border-emerald-500/25 dark:bg-emerald-500/[0.05]'
              : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0B101B]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={tax.sstEnabled}
                onChange={(v) => onUpdateTax({ ...tax, sstEnabled: v })}
                label={t.sst}
              />
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {t.sst}
                </div>
                <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                  {tax.sstEnabled ? `+${fmt(summary.sstAmount)}` : fmt(0)}
                </div>
              </div>
            </div>

            {tax.sstEnabled && (
              <div className="flex items-center gap-1.5">
                {[6, 8].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateTax({ ...tax, sstRate: preset })}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      tax.sstRate === preset
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200 dark:bg-[#151F32] dark:text-slate-400'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
                <div className="relative w-16">
                  <CleanNumericInput
                    value={tax.sstRate}
                    max={100}
                    ariaLabel={t.sst}
                    onChangeValue={(v) => onUpdateTax({ ...tax, sstRate: v })}
                    className="font-mono-num w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-2 pr-5 text-right text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    %
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Discount / Voucher */}
        <div
          className={`rounded-2xl border p-3 transition ${
            tax.discountEnabled
              ? 'border-rose-500/30 bg-rose-500/[0.04] dark:border-rose-500/25 dark:bg-rose-500/[0.06]'
              : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0B101B]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={tax.discountEnabled}
                onChange={(v) => onUpdateTax({ ...tax, discountEnabled: v })}
                label={t.discount}
              />
              <div>
                <div className="flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Tag className="h-3 w-3 text-rose-500" />
                  <span>{t.discount}</span>
                </div>
                <div className="font-mono-num text-[11px] text-rose-500 dark:text-rose-400">
                  {tax.discountEnabled && summary.discountAmount > 0
                    ? `-${fmt(summary.discountAmount)}`
                    : fmt(0)}
                </div>
              </div>
            </div>

            {tax.discountEnabled && (
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl bg-slate-200/80 p-0.5 dark:bg-[#151F32]">
                  <button
                    type="button"
                    onClick={() => onUpdateTax({ ...tax, discountType: 'flat' })}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      tax.discountType === 'flat'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {currency.symbol}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTax({ ...tax, discountType: 'percent' })}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      tax.discountType === 'percent'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    %
                  </button>
                </div>
                <CleanNumericInput
                  value={tax.discountValue}
                  max={tax.discountType === 'percent' ? 100 : undefined}
                  ariaLabel={t.discount}
                  onChangeValue={(v) => onUpdateTax({ ...tax, discountValue: v })}
                  className="font-mono-num w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-right text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Rounding Adjustment */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-[#0B101B]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {t.rounding}
              </div>
              <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                {fmt(tax.roundingAdjustment, true)}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={applyAuto5Sen}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-500/25 active:scale-95 dark:text-emerald-300"
                title="Malaysian 5-sen cash rounding"
              >
                <Sparkles className="h-3 w-3" />
                <span>{t.auto5Sen}</span>
              </button>
              {tax.roundingAdjustment !== 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateTax({ ...tax, roundingAdjustment: 0 })}
                  className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-200/80 text-slate-600 transition hover:bg-slate-300/80 dark:bg-[#151F32] dark:text-slate-300"
                  title={t.resetZero}
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            {[-0.05, -0.01].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => nudgeRounding(delta)}
                className="font-mono-num flex-1 rounded-xl border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-300"
              >
                {delta.toFixed(2)}
              </button>
            ))}
            <CleanNumericInput
              value={tax.roundingAdjustment}
              allowNegative
              placeholder="0.00"
              ariaLabel={t.rounding}
              onChangeValue={(v) => onUpdateTax({ ...tax, roundingAdjustment: v })}
              className="font-mono-num w-20 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0F1623] dark:text-white dark:placeholder:text-slate-500"
            />
            {[0.01, 0.05].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => nudgeRounding(delta)}
                className="font-mono-num flex-1 rounded-xl border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-300"
              >
                +{delta.toFixed(2)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Total Strip + CTA to Summary */}
      <div
        ref={totalCardRef}
        className="mt-4 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#0D1A21] via-[#0C181C] to-[#081018] p-4 text-white shadow-lg shadow-emerald-950/20"
      >
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>{t.subtotalFood}</span>
          <span className="font-mono-num font-semibold">
            {fmt(summary.foodSubtotal)}
          </span>
        </div>

        {/* Split-Scale Currency Hero Typography */}
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-emerald-300">
            {t.estimatedTotal}
          </span>
          <div className="font-mono-num flex items-baseline gap-1">
            <span className="text-xs font-bold text-emerald-400">
              {currency.symbol}
            </span>
            <span className="text-2xl font-extrabold tracking-tight text-white">
              {formattedTotalNum}
            </span>
          </div>
        </div>

        {/* Foreign Currency Live MYR Conversion Sub-Display */}
        {isForeignCurrency && (
          <div className="mt-1.5 flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1.5 text-[11px]">
            <span className="font-medium text-emerald-200/85">
              1 {currency.code} = RM {formatExchangeRate(currency.rateToMYR)}
            </span>
            <span className="font-mono-num font-extrabold text-emerald-300">
              ≈ {formatRM(summary.grandTotalMYR)}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(10);
            onGoToSummary();
          }}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 py-3 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.98]"
        >
          <span>{t.viewSummaryCta}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
