import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Globe2,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  PieChart,
  QrCode,
  Scale,
  Wallet,
} from 'lucide-react';
import type { Bill, BillSummary, Language, PersonBreakdown, WhatsAppFormat } from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  formatExchangeRate,
  formatRM,
  getChipPalette,
  getInitials,
} from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { encodeBillToShareUrl } from '../utils/shareLink';
import {
  generateIndividualReminder,
  generateWhatsAppSummary,
} from '../utils/whatsapp';
import { ConfettiBurst } from './ConfettiBurst';

interface SummaryTabProps {
  bill: Bill;
  summary: BillSummary;
  lang: Language;
  readOnly?: boolean;
  onTogglePaid: (participantId: string) => void;
  onGoToInput: () => void;
  onOpenQrModal: () => void;
  onOpenReceiptCard: () => void;
  onNotify: (message: string) => void;
}

export function SummaryTab({
  bill,
  summary,
  lang,
  readOnly = false,
  onTogglePaid,
  onGoToInput,
  onOpenQrModal,
  onOpenReceiptCard,
  onNotify,
}: SummaryTabProps) {
  const t = getTranslations(lang);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [waFormat, setWaFormat] = useState<WhatsAppFormat>('short');
  const [showPreview, setShowPreview] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const personCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isEqualMode = (bill.splitMode ?? 'itemized') === 'equal';
  const isMultiPayer = Boolean(bill.multiPayerEnabled);
  const { currency, isForeignCurrency } = summary;
  const fmt = (val: number, showPlus = false) =>
    formatCurrency(val, currency, showPlus);

  const paidPercent =
    summary.activeParticipantsCount > 0
      ? Math.round((summary.paidCount / summary.activeParticipantsCount) * 100)
      : 0;

  const isAllSettled =
    summary.activeParticipantsCount > 0 &&
    summary.paidCount === summary.activeParticipantsCount;

  // Trigger celebratory confetti ONLY when transitioning from <100% to 100% on the same bill
  const prevBillIdRef = useRef(bill.id);
  const prevSettledRef = useRef(isAllSettled);

  useEffect(() => {
    if (prevBillIdRef.current !== bill.id) {
      prevBillIdRef.current = bill.id;
      prevSettledRef.current = isAllSettled;
      setShowConfetti(false);
      return;
    }

    if (!prevSettledRef.current && isAllSettled) {
      navigator.vibrate?.([18, 40, 24]);
      setShowConfetti(true);
    }
    prevSettledRef.current = isAllSettled;
  }, [bill.id, isAllSettled]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const focusPersonCard = (participantId: string) => {
    setExpandedIds((prev) => ({ ...prev, [participantId]: true }));
    requestAnimationFrame(() => {
      const node = personCardRefs.current[participantId];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const whatsappText = useMemo(
    () => generateWhatsAppSummary(bill, summary, waFormat, lang),
    [bill, summary, waFormat, lang]
  );

  const copyTextSafe = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  };

  const handleCopyWhatsApp = async () => {
    navigator.vibrate?.(12);
    await copyTextSafe(whatsappText);
    setCopied(true);
    onNotify(t.copiedBtn);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleCopyShareLink = async () => {
    navigator.vibrate?.(12);
    try {
      const url = await encodeBillToShareUrl(bill);
      await copyTextSafe(url);
      setCopiedLink(true);
      onNotify(t.shareLinkCopiedToast);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onNotify(lang === 'ms' ? 'Gagal menjana pautan.' : 'Failed to generate link.');
    }
  };

  const handleCopyAccount = async () => {
    if (!bill.payer.accountNumber.trim()) return;
    navigator.vibrate?.(10);
    await copyTextSafe(bill.payer.accountNumber.trim());
    setCopiedAcc(true);
    onNotify(t.accountCopiedToast);
    setTimeout(() => setCopiedAcc(false), 1800);
  };

  const handleOpenWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleRemindPerson = (breakdown: PersonBreakdown) => {
    navigator.vibrate?.(10);
    const msg = generateIndividualReminder(bill, breakdown, lang);
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const payerParticipant = bill.participants.find(
    (p) => p.id === bill.payer.participantId
  );

  const participantById = useMemo(
    () => new Map(bill.participants.map((p) => [p.id, p])),
    [bill.participants]
  );

  // SVG Ring geometry (56x56)
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - paidPercent / 100);

  // Spending Breakdown Segments
  const chartSegments = useMemo(() => {
    const total = summary.grandTotal;
    if (total <= 0) return [];
    const segs: {
      id: string;
      name: string;
      amount: number;
      percent: number;
      hex: string;
      bgSolid: string;
      isUnassigned?: boolean;
    }[] = [];

    for (const b of summary.personBreakdowns) {
      if (b.finalTotal <= 0) continue;
      const palette = getChipPalette(b.participant.colorIndex);
      segs.push({
        id: b.participant.id,
        name: b.participant.name,
        amount: b.finalTotal,
        percent: (b.finalTotal / total) * 100,
        hex: palette.hex,
        bgSolid: palette.bgSolid,
      });
    }

    const unassignedTotal = Math.max(0, summary.grandTotal - summary.assignedGrandTotal);
    if (unassignedTotal >= 0.01) {
      segs.push({
        id: '__unassigned__',
        name: t.unassignedSliceLabel,
        amount: unassignedTotal,
        percent: (unassignedTotal / total) * 100,
        hex: '#F59E0B',
        bgSolid: 'bg-amber-500',
        isUnassigned: true,
      });
    }

    return segs;
  }, [summary, t.unassignedSliceLabel]);

  const formattedHeroFull = formatCurrency(summary.grandTotal, currency);
  const heroPrefix = `${currency.symbol} `;
  const formattedHeroAmount = formattedHeroFull.startsWith(heroPrefix)
    ? formattedHeroFull.slice(heroPrefix.length)
    : Math.abs(summary.grandTotal).toFixed(2);

  const hasFrontedMismatch =
    isMultiPayer &&
    summary.grandTotal > 0 &&
    Math.abs(summary.totalFronted - summary.grandTotal) >= 0.01;

  return (
    <div className="space-y-4 animate-fade-slide-up">
      <ConfettiBurst
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      {/* Unassigned Items Warning */}
      {summary.unassignedItemsCount > 0 && (
        <button
          type="button"
          disabled={readOnly}
          onClick={onGoToInput}
          className="flex w-full items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-left transition hover:bg-amber-500/15 active:scale-[0.99] disabled:cursor-default disabled:hover:bg-amber-500/10"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="flex-1">
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              {t.unassignedBannerTitle} ({summary.unassignedItemsCount})
            </div>
            <p className="mt-0.5 text-[11px] text-amber-700/80 dark:text-amber-200/80">
              {t.unassignedBannerDesc} ({fmt(summary.unassignedSubtotal)})
            </p>
          </div>
        </button>
      )}

      {/* Tactile Hero Thermal Receipt Card */}
      <section className="receipt-scallop relative rounded-t-[28px] border border-b-0 border-slate-200/90 bg-white shadow-sm dark:border-slate-800/90 dark:bg-[#0F1623]">
        {/* Top clipped wrapper preserves rounded corners for metallic accent bar without clipping cutouts/scallops */}
        <div className="overflow-hidden rounded-t-[27px]">
          {/* Top emerald-teal metallic accent bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />

          {/* Upper Receipt Header */}
          <div className="px-5 pb-3 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
                {lang === 'ms' ? 'RESIT DIGITAL' : 'DIGITAL RECEIPT'}
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {formatDisplayDate(bill.date, lang)}
              </span>
            </div>

            <div className="mt-2 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {bill.title.trim() || (lang === 'ms' ? 'Makan Bersama' : 'Group Meal')}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {isEqualMode && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <Scale className="h-2.5 w-2.5" />
                      {t.splitModeEqual}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {t.verifyReceiptHint}
                  </span>
                </div>
              </div>

              {/* Split-scale Currency Hero Total */}
              <div className="shrink-0 text-right">
                <div className="font-mono-num flex items-baseline justify-end gap-1">
                  <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                    {currency.symbol}
                  </span>
                  <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {formattedHeroAmount}
                  </span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {t.grandTotal}
                </span>
              </div>
            </div>

            {/* Glowing Foreign Currency MYR Conversion Pill */}
            {isForeignCurrency && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.09] px-3 py-2 shadow-[0_0_20px_-8px_rgba(16,185,129,0.45)] dark:border-emerald-400/25 dark:bg-emerald-500/[0.12]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                  <Globe2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-mono-num">
                    ≈ {formatRM(summary.grandTotalMYR)}
                  </span>
                </span>
                <span className="font-mono-num text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">
                  1 {currency.code} = RM {formatExchangeRate(currency.rateToMYR)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Ticket Perforation Cutout Line */}
        <div className="receipt-perforation">
          <div className="mx-4 w-full border-t-[1.5px] border-dashed border-slate-200 dark:border-slate-800" />
        </div>

        {/* Lower Receipt Breakdown, Tracker Ring & Single Payer Pay-Strip */}
        <div className="px-5 pb-5 pt-2">
          {/* Subtotals */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>{t.subtotal}</span>
              <span className="font-mono-num font-semibold">
                {fmt(summary.foodSubtotal)}
              </span>
            </div>

            {bill.tax.discountEnabled && summary.discountAmount > 0 && (
              <div className="flex justify-between text-rose-600 dark:text-rose-400">
                <span>
                  {t.discount}
                  {bill.tax.discountType === 'percent'
                    ? ` (${bill.tax.discountValue}%)`
                    : ''}
                </span>
                <span className="font-mono-num font-semibold">
                  -{fmt(summary.discountAmount)}
                </span>
              </div>
            )}

            {bill.tax.serviceChargeEnabled && summary.serviceChargeAmount > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>
                  {t.serviceCharge} ({bill.tax.serviceChargeRate}%)
                </span>
                <span className="font-mono-num font-semibold">
                  +{fmt(summary.serviceChargeAmount)}
                </span>
              </div>
            )}

            {bill.tax.sstEnabled && summary.sstAmount > 0 && (
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>
                  {t.sst} ({bill.tax.sstRate}%)
                </span>
                <span className="font-mono-num font-semibold">
                  +{fmt(summary.sstAmount)}
                </span>
              </div>
            )}

            {Math.abs(summary.roundingAdjustment) >= 0.005 && (
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>{t.rounding}</span>
                <span className="font-mono-num font-semibold">
                  {fmt(summary.roundingAdjustment, true)}
                </span>
              </div>
            )}
          </div>

          {/* Settlement Tracker Strip with Animated 56x56 SVG Progress Ring */}
          {summary.activeParticipantsCount > 0 && (
            <div
              className={`mt-4 flex items-center gap-3.5 rounded-2xl border p-3 transition ${
                isAllSettled
                  ? 'border-emerald-500/35 bg-emerald-500/[0.08] dark:border-emerald-500/30 dark:bg-emerald-500/[0.1]'
                  : 'border-slate-200/80 bg-slate-50/90 dark:border-slate-800 dark:bg-[#0B101B]'
              }`}
            >
              <div
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center ${
                  isAllSettled ? 'animate-ring-glow' : ''
                }`}
              >
                <svg
                  width="56"
                  height="56"
                  viewBox="0 0 56 56"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#bahagiRingGrad)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-500 ease-out"
                  />
                  <defs>
                    <linearGradient
                      id="bahagiRingGrad"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#14B8A6" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="font-mono-num absolute text-[11px] font-extrabold text-slate-900 dark:text-white">
                  {paidPercent}%
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    {t.paymentTracker}
                  </span>
                  <span className="font-mono-num rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {summary.paidCount}/{summary.activeParticipantsCount} {t.paidProgress}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isAllSettled ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {t.allSettled}
                    </span>
                  ) : (
                    <span className="font-mono-num">
                      {fmt(summary.paidAmount)} / {fmt(summary.assignedGrandTotal)}
                    </span>
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Single-Payer Fintech Pay-Strip (Hidden when Multi-Payer Smart Settle card is shown) */}
          {!isMultiPayer &&
            (payerParticipant ||
              bill.payer.bankName ||
              bill.payer.accountNumber ||
              bill.payer.qrCodeDataUrl) && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs dark:bg-amber-500/[0.07]">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                    <Crown className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-extrabold text-slate-800 dark:text-slate-100">
                      {payerParticipant ? payerParticipant.name : t.payerLabel}
                    </div>
                    {(bill.payer.bankName || bill.payer.accountNumber) && (
                      <div className="font-mono-num truncate text-[11px] text-slate-600 dark:text-slate-300">
                        {[bill.payer.bankName, bill.payer.accountNumber]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {bill.payer.accountNumber.trim() && (
                    <button
                      type="button"
                      onClick={handleCopyAccount}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 shadow-2xs transition hover:border-emerald-500/50 hover:text-emerald-600 active:scale-95 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-200 dark:hover:text-emerald-300"
                      title={t.copyAccountBtn}
                    >
                      {copiedAcc ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedAcc
                          ? lang === 'ms'
                            ? 'Disalin'
                            : 'Copied'
                          : lang === 'ms'
                            ? 'Salin'
                            : 'Copy'}
                      </span>
                    </button>
                  )}

                  {bill.payer.qrCodeDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(10);
                        onOpenQrModal();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#ED2E67] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-sm shadow-[#ED2E67]/30 transition hover:brightness-110 active:scale-95"
                      title={t.viewQrBtn}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>QR</span>
                    </button>
                  )}
                </div>
              </div>
            )}
        </div>
      </section>

      {/* Smart Settle Card (Multi-Payer Mode) */}
      {isMultiPayer && (
        <section className="rounded-3xl border border-emerald-500/30 bg-white p-4 shadow-sm dark:border-emerald-500/25 dark:bg-[#0F1623]">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t.smartSettleTitle}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.smartSettleSubtitle}
                </p>
              </div>
            </div>
            <span className="font-mono-num shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              {t.multiPayerMode}
            </span>
          </div>

          {hasFrontedMismatch && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] px-3 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {t.frontedMismatchWarning} ({fmt(summary.totalFronted)} /{' '}
                {fmt(summary.grandTotal)})
              </span>
            </div>
          )}

          {summary.settlements.length === 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.noTransfersNeeded}</span>
            </div>
          ) : (
            <div className="space-y-2">
              {summary.settlements.map((transfer, idx) => {
                const fromP = participantById.get(transfer.fromId);
                const toP = participantById.get(transfer.toId);
                const fromPal = getChipPalette(fromP?.colorIndex ?? idx);
                const toPal = getChipPalette(toP?.colorIndex ?? idx + 1);
                return (
                  <div
                    key={`${transfer.fromId}-${transfer.toId}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5 dark:border-slate-800 dark:bg-[#0B101B]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold ${fromPal.avatarBg}`}
                      >
                        {getInitials(transfer.fromName)}
                      </span>
                      <span className="max-w-[78px] truncate text-xs font-bold text-slate-900 dark:text-white">
                        {transfer.fromName}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold ${toPal.avatarBg}`}
                      >
                        {getInitials(transfer.toName)}
                      </span>
                      <span className="max-w-[78px] truncate text-xs font-bold text-slate-900 dark:text-white">
                        {transfer.toName}
                      </span>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                        {fmt(transfer.amount)}
                      </div>
                      {isForeignCurrency && (
                        <div className="font-mono-num text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          ≈ {formatRM(transfer.amountMYR)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Visual Spending Breakdown Bar */}
      {chartSegments.length > 0 && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-emerald-500" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {t.spendingChartTitle}
              </h3>
            </div>
            <span className="font-mono-num text-[11px] font-semibold text-slate-400">
              {fmt(summary.grandTotal)}
            </span>
          </div>

          {/* Segmented Bar */}
          <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100 p-0.5 dark:bg-[#0B101B]">
            {chartSegments.map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  if (seg.isUnassigned) {
                    if (!readOnly) onGoToInput();
                  } else {
                    focusPersonCard(seg.id);
                  }
                }}
                style={{
                  width: `${Math.max(seg.percent, 2)}%`,
                  backgroundColor: seg.hex,
                }}
                title={`${seg.name}: ${fmt(seg.amount)} (${Math.round(seg.percent)}%)`}
                aria-label={`${seg.name} ${Math.round(seg.percent)}%`}
                className="h-full first:rounded-l-full last:rounded-r-full transition-opacity hover:opacity-85"
              />
            ))}
          </div>

          {/* Interactive Legend Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {chartSegments.map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  if (seg.isUnassigned) {
                    if (!readOnly) onGoToInput();
                  } else {
                    focusPersonCard(seg.id);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-500/40 active:scale-95 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-200"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.hex }}
                />
                <span className="max-w-[90px] truncate">{seg.name}</span>
                <span className="font-mono-num text-[10px] font-bold text-slate-400 dark:text-slate-500">
                  {Math.round(seg.percent)}%
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Per-Person Expandable Breakdown Cards */}
      <section className="space-y-2.5">
        <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.breakdownTitle}
        </h3>

        {summary.personBreakdowns.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white/50 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0F1623]/40 dark:text-slate-400">
            {t.noPeopleYet}
          </div>
        ) : (
          summary.personBreakdowns.map((b) => {
            const p = b.participant;
            const palette = getChipPalette(p.colorIndex);
            const isExpanded = Boolean(expandedIds[p.id]);
            const isPayer = !isMultiPayer && bill.payer.participantId === p.id;
            const hasItems = b.items.length > 0;
            const showRemindBtn = !readOnly && !p.paid && b.finalTotal > 0;

            return (
              <div
                key={p.id}
                ref={(el) => {
                  personCardRefs.current[p.id] = el;
                }}
                style={{ borderLeftColor: p.paid ? '#10B981' : palette.hex }}
                className={`overflow-hidden rounded-3xl border border-l-[4px] transition-all ${
                  p.paid
                    ? 'border-emerald-500/35 bg-emerald-500/[0.05] dark:border-emerald-500/30 dark:bg-emerald-500/[0.06]'
                    : 'border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0F1623]'
                }`}
              >
                {/* Card Header Row */}
                <div className="flex items-center gap-3 p-3.5">
                  {/* Expand Toggle Area */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(p.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-extrabold shadow-xs ${palette.avatarBg}`}
                    >
                      {getInitials(p.name)}
                      {p.paid && (
                        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-slate-950 ring-2 ring-white dark:ring-[#0F1623]">
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`truncate text-sm font-bold ${
                            p.paid
                              ? 'text-emerald-800 dark:text-emerald-200'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {p.name}
                        </span>
                        {isPayer && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            <Crown className="h-2.5 w-2.5" />
                            {t.payerBadge}
                          </span>
                        )}
                        {b.sponsoredCount > 0 && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-gradient-to-r from-amber-500/20 to-rose-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                            <Gift className="h-2.5 w-2.5 text-rose-500 dark:text-amber-400" />
                            <span>{b.sponsoredCount}</span>
                          </span>
                        )}
                      </div>

                      {isMultiPayer && b.amountFronted > 0 && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          <span>{t.amountPaidAtCounter}:</span>
                          <span>{fmt(b.amountFronted)}</span>
                        </div>
                      )}

                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {isEqualMode
                            ? t.splitModeEqual
                            : `${b.items.length} ${t.itemCount}`}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-0.5 font-medium text-slate-600 dark:text-slate-300">
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Right Side: Final Currency Amount (+ MYR sub) + Paid Toggle & WhatsApp Nudge */}
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="text-right">
                      <span
                        className={`font-mono-num block text-base font-extrabold leading-tight ${
                          p.paid
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {fmt(b.finalTotal)}
                      </span>
                      {isForeignCurrency && b.finalTotal > 0 && (
                        <span className="font-mono-num block text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          ≈ {formatRM(b.finalTotalMYR)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {showRemindBtn && (
                        <button
                          type="button"
                          onClick={() => handleRemindPerson(b)}
                          title={t.remindTooltip}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-300"
                        >
                          <BellRing className="h-3 w-3" />
                          <span>{t.remindBtn}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          navigator.vibrate?.(10);
                          onTogglePaid(p.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 disabled:cursor-default disabled:active:scale-100 ${
                          p.paid
                            ? 'border-emerald-500/50 bg-emerald-500 text-slate-950 shadow-xs'
                            : 'border-slate-300 bg-slate-100 text-slate-600 hover:border-emerald-500/40 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-300'
                        }`}
                      >
                        {p.paid ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Circle className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {p.paid
                            ? lang === 'ms'
                              ? 'Lunas'
                              : t.paidLabel
                            : t.unpaidLabel}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Receipt Detail */}
                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/75 px-4 py-3 text-xs dark:border-slate-800/80 dark:bg-[#0B101B] animate-fade-slide-up">
                    {isEqualMode ? (
                      <div className="space-y-1 text-[11px]">
                        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t.equalSplitNote}
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>{t.subtotalFood}</span>
                          <span className="font-mono-num">{fmt(b.foodSubtotal)}</span>
                        </div>
                        {b.discountShare > 0.004 && (
                          <div className="flex justify-between text-rose-500 dark:text-rose-400">
                            <span>{t.discount}</span>
                            <span className="font-mono-num">
                              -{fmt(b.discountShare)}
                            </span>
                          </div>
                        )}
                        {b.serviceChargeShare > 0.004 && (
                          <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>
                              {t.serviceCharge} ({bill.tax.serviceChargeRate}%)
                            </span>
                            <span className="font-mono-num">
                              +{fmt(b.serviceChargeShare)}
                            </span>
                          </div>
                        )}
                        {b.sstShare > 0.004 && (
                          <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>
                              {t.sst} ({bill.tax.sstRate}%)
                            </span>
                            <span className="font-mono-num">
                              +{fmt(b.sstShare)}
                            </span>
                          </div>
                        )}
                        {Math.abs(b.roundingShare) >= 0.004 && (
                          <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>{t.rounding}</span>
                            <span className="font-mono-num">
                              {fmt(b.roundingShare, true)}
                            </span>
                          </div>
                        )}
                        <div className="mt-2 flex justify-between border-t border-dashed border-slate-200 pt-2 text-xs font-extrabold text-slate-900 dark:border-slate-800 dark:text-white">
                          <span>{t.grandTotal}</span>
                          <span className="font-mono-num">
                            {fmt(b.finalTotal)}
                            {isForeignCurrency && b.finalTotal > 0
                              ? ` (≈ ${formatRM(b.finalTotalMYR)})`
                              : ''}
                          </span>
                        </div>
                      </div>
                    ) : !hasItems ? (
                      <p className="text-center italic text-slate-400">
                        {t.noItemsForPerson}
                      </p>
                    ) : (
                      <>
                        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t.itemsOrdered}
                        </div>
                        <ul className="space-y-1.5">
                          {b.items.map((item) => {
                            const isWeighted =
                              !item.isSponsored &&
                              item.sharedCount > 1 &&
                              (Math.abs(item.portionWeight - 1) > 0.001 ||
                                Math.abs(item.totalPortionWeight - item.sharedCount) >
                                  0.001);
                            return (
                              <li
                                key={item.itemId}
                                className="flex items-start justify-between gap-2 text-slate-700 dark:text-slate-200"
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="font-medium">
                                    {item.quantity > 1 ? `${item.quantity}x ` : ''}
                                    {item.itemName}
                                  </span>
                                  {item.isSponsored && (
                                    <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-md bg-gradient-to-r from-amber-500/20 to-rose-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                                      <Gift className="h-2.5 w-2.5 text-rose-500 dark:text-amber-400" />
                                      <span>
                                        {t.sponsorBtn}
                                        {item.sponsoredForNames &&
                                        item.sponsoredForNames.length > 0
                                          ? ` → ${item.sponsoredForNames.join(', ')}`
                                          : ''}
                                      </span>
                                    </span>
                                  )}
                                  {!item.isSponsored && item.sharedCount > 1 && (
                                    <span
                                      className={`ml-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                        isWeighted
                                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                          : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                      }`}
                                    >
                                      {isWeighted
                                        ? `${item.portionWeight}/${item.totalPortionWeight} (${fmt(item.itemTotal)})`
                                        : `${t.sharedTag} ${item.sharedCount} (${fmt(item.itemTotal)} ÷ ${item.sharedCount})`}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono-num shrink-0 font-semibold">
                                  {fmt(item.shareAmount)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>

                        {/* Proportional Tax / Charges */}
                        <div className="mt-3 space-y-1 receipt-dashed border-slate-200 pt-2.5 text-[11px] dark:border-slate-800">
                          <div className="flex justify-between text-slate-500 dark:text-slate-400">
                            <span>{t.subtotalFood}</span>
                            <span className="font-mono-num">
                              {fmt(b.foodSubtotal)}
                            </span>
                          </div>
                          {b.discountShare > 0.004 && (
                            <div className="flex justify-between text-rose-500 dark:text-rose-400">
                              <span>{t.discount}</span>
                              <span className="font-mono-num">
                                -{fmt(b.discountShare)}
                              </span>
                            </div>
                          )}
                          {b.serviceChargeShare > 0.004 && (
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                              <span>
                                {t.serviceCharge} ({bill.tax.serviceChargeRate}%)
                              </span>
                              <span className="font-mono-num">
                                +{fmt(b.serviceChargeShare)}
                              </span>
                            </div>
                          )}
                          {b.sstShare > 0.004 && (
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                              <span>
                                {t.sst} ({bill.tax.sstRate}%)
                              </span>
                              <span className="font-mono-num">
                                +{fmt(b.sstShare)}
                              </span>
                            </div>
                          )}
                          {Math.abs(b.roundingShare) >= 0.004 && (
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                              <span>{t.rounding}</span>
                              <span className="font-mono-num">
                                {fmt(b.roundingShare, true)}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between pt-1 text-xs font-extrabold text-slate-900 dark:text-white">
                            <span>{t.grandTotal}</span>
                            <span className="font-mono-num">
                              {fmt(b.finalTotal)}
                              {isForeignCurrency && b.finalTotal > 0
                                ? ` (≈ ${formatRM(b.finalTotalMYR)})`
                                : ''}
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Multi-Channel Share Hub (WhatsApp + PNG Receipt Card + Shareable Link) */}
      <section className="rounded-3xl border border-emerald-500/30 bg-white p-4 shadow-sm dark:border-emerald-500/25 dark:bg-[#0F1623]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <MessageCircle className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.whatsappTitle}
            </h3>
          </div>

          {/* Ringkas / Terperinci Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-[#151F32]">
            <button
              type="button"
              onClick={() => setWaFormat('short')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                waFormat === 'short'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.shortMode}
            </button>
            <button
              type="button"
              onClick={() => setWaFormat('detailed')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                waFormat === 'detailed'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {t.detailedMode}
            </button>
          </div>
        </div>

        {/* Primary CTA: Salin Ringkasan WhatsApp */}
        <button
          type="button"
          onClick={handleCopyWhatsApp}
          className={`mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-lg transition active:scale-[0.98] ${
            copied
              ? 'bg-teal-500 text-slate-950 shadow-teal-500/25'
              : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-emerald-500/25 hover:brightness-105'
          }`}
        >
          {copied ? (
            <Check className="h-4.5 w-4.5" strokeWidth={2.8} />
          ) : (
            <Copy className="h-4.5 w-4.5" strokeWidth={2.4} />
          )}
          <span>{copied ? t.copiedBtn : t.copyWhatsappBtn}</span>
        </button>

        {/* Secondary 3-Action Row: Kad Resit PNG + Salin Pautan + Buka WhatsApp */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(10);
              onOpenReceiptCard();
            }}
            className="inline-flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-[11px] font-bold text-slate-800 transition hover:border-emerald-500/40 hover:bg-emerald-500/5 active:scale-95 dark:border-slate-700/80 dark:bg-[#151F32] dark:text-slate-100 dark:hover:border-emerald-500/40"
          >
            <ImageIcon className="h-4 w-4 text-emerald-500" />
            <span className="truncate">{t.receiptCardBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className={`inline-flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-[11px] font-bold transition active:scale-95 ${
              copiedLink
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-500/40 hover:bg-sky-500/5 dark:border-slate-700/80 dark:bg-[#151F32] dark:text-slate-100 dark:hover:border-sky-500/40'
            }`}
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-sky-500" />
            ) : (
              <Link2 className="h-4 w-4 text-sky-500" />
            )}
            <span className="truncate">
              {copiedLink
                ? lang === 'ms'
                  ? 'Disalin!'
                  : 'Copied!'
                : lang === 'ms'
                  ? 'Salin Pautan'
                  : 'Copy Link'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenWhatsApp}
            className="inline-flex flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-2 py-2.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-300"
          >
            <ExternalLink className="h-4 w-4" />
            <span className="truncate">
              {lang === 'ms' ? 'WhatsApp' : 'WhatsApp'}
            </span>
          </button>
        </div>

        {/* Collapsible Live WhatsApp Bubble Preview */}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            {showPreview ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>
              {t.previewLabel} ({showPreview ? t.hidePreview : t.showPreview})
            </span>
          </button>

          {showPreview && (
            <pre className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-emerald-500/20 bg-[#e7ffdb]/70 p-3.5 font-sans text-xs leading-relaxed text-slate-800 dark:border-emerald-900/50 dark:bg-[#07261f]/75 dark:text-emerald-50">
              {whatsappText}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
