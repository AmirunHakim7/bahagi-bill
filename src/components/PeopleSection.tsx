import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  Loader2,
  QrCode,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  BillSummary,
  Language,
  Participant,
  PayerInfo,
  SavedBankProfile,
  SavedSquad,
} from '../types';
import {
  formatCurrency,
  getChipPalette,
  getInitials,
  MALAYSIAN_BANKS,
} from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { compressImageToDataUrl } from '../utils/receiptCard';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function FrontedAmountInput({
  value,
  currencySymbol,
  placeholder,
  ariaLabel,
  onChangeValue,
}: {
  value: number;
  currencySymbol: string;
  placeholder: string;
  ariaLabel: string;
  onChangeValue: (next: number) => void;
}) {
  const [text, setText] = useState<string>(() => (value > 0 ? String(value) : ''));
  const textRef = useRef(text);
  textRef.current = text;

  useEffect(() => {
    const parsed = parseFloat(textRef.current.replace(',', '.'));
    const currentNum = Number.isNaN(parsed) ? 0 : parsed;
    if (Math.abs(currentNum - value) > 0.001) {
      setText(value > 0 ? value.toFixed(2) : '');
    }
  }, [value]);

  const handleChange = (raw: string) => {
    const normalized = raw.replace(',', '.');
    if (!/^\d*\.?\d*$/.test(normalized)) return;
    const cleaned = normalized.replace(/^0+(?=\d)/, '');
    setText(cleaned);

    if (!cleaned || cleaned === '.') {
      onChangeValue(0);
      return;
    }
    const parsed = parseFloat(cleaned);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChangeValue(round2(parsed));
    }
  };

  const handleBlur = () => {
    const parsed = parseFloat(text.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) {
      setText('');
      if (value !== 0) onChangeValue(0);
    } else {
      setText(round2(parsed).toFixed(2));
    }
  };

  const symPadding = currencySymbol.length > 2 ? 'pl-11' : 'pl-9';

  return (
    <div className="relative flex-1">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono-num text-[11px] font-bold text-slate-400">
        {currencySymbol}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`font-mono-num w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-2.5 text-right text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0F1623] dark:text-white dark:placeholder:text-slate-500 ${symPadding}`}
      />
    </div>
  );
}

interface PeopleSectionProps {
  participants: Participant[];
  payer: PayerInfo;
  bankProfiles: SavedBankProfile[];
  squads: SavedSquad[];
  multiPayerEnabled: boolean;
  payments: Record<string, number>;
  summary: BillSummary;
  lang: Language;
  onAddParticipants: (names: string[]) => void;
  onRemoveParticipant: (id: string) => void;
  onUpdatePayer: (payer: PayerInfo) => void;
  onSaveBankProfile: (
    ownerName: string,
    bankName: string,
    accountNumber: string,
    qrCodeDataUrl?: string
  ) => void;
  onSaveSquad: (name: string) => void;
  onLoadSquad: (squad: SavedSquad) => void;
  onToggleMultiPayer: (enabled: boolean) => void;
  onUpdatePayment: (participantId: string, amount: number) => void;
  onPreviewQr: () => void;
  onNotify: (msg: string) => void;
}

export function PeopleSection({
  participants,
  payer,
  bankProfiles,
  squads,
  multiPayerEnabled,
  payments,
  summary,
  lang,
  onAddParticipants,
  onRemoveParticipant,
  onUpdatePayer,
  onSaveBankProfile,
  onSaveSquad,
  onLoadSquad,
  onToggleMultiPayer,
  onUpdatePayment,
  onPreviewQr,
  onNotify,
}: PeopleSectionProps) {
  const t = getTranslations(lang);
  const [nameInput, setNameInput] = useState('');
  const [bankExpanded, setBankExpanded] = useState(
    Boolean(
      multiPayerEnabled ||
        payer.bankName ||
        payer.accountNumber ||
        payer.qrCodeDataUrl
    )
  );
  const [justSavedBank, setJustSavedBank] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  // Save Squad inline row
  const [savingSquadOpen, setSavingSquadOpen] = useState(false);
  const [squadNameInput, setSquadNameInput] = useState('');

  // Auto-open payer drawer when multi-payer is enabled externally (e.g. bill switch)
  useEffect(() => {
    if (multiPayerEnabled) {
      setBankExpanded(true);
    }
  }, [multiPayerEnabled]);

  const selectedPayer = participants.find((p) => p.id === payer.participantId);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = nameInput.trim();
    if (!raw) return;
    const names = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length > 0) {
      navigator.vibrate?.(10);
      onAddParticipants(names);
      setNameInput('');
    }
  };

  const handleSaveSquadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = squadNameInput.trim();
    if (!trimmed || participants.length < 2) return;
    navigator.vibrate?.(10);
    onSaveSquad(trimmed);
    setSquadNameInput('');
    setSavingSquadOpen(false);
  };

  const handleSelectPayer = (participantId: string) => {
    navigator.vibrate?.(8);
    const chosen = participants.find((p) => p.id === participantId);
    const matchedProfile = chosen
      ? bankProfiles.find(
          (bp) => bp.ownerName.toLowerCase() === chosen.name.toLowerCase()
        )
      : undefined;

    onUpdatePayer({
      participantId,
      bankName: matchedProfile ? matchedProfile.bankName : payer.bankName,
      accountNumber: matchedProfile
        ? matchedProfile.accountNumber
        : payer.accountNumber,
      qrCodeDataUrl: matchedProfile
        ? matchedProfile.qrCodeDataUrl
        : payer.qrCodeDataUrl,
    });
  };

  const handleSaveProfile = () => {
    const owner =
      selectedPayer?.name || (lang === 'ms' ? 'Akaun Utama' : 'Primary Account');
    if (
      !payer.bankName.trim() &&
      !payer.accountNumber.trim() &&
      !payer.qrCodeDataUrl
    ) {
      return;
    }
    navigator.vibrate?.(10);
    onSaveBankProfile(
      owner,
      payer.bankName.trim(),
      payer.accountNumber.trim(),
      payer.qrCodeDataUrl
    );
    setJustSavedBank(true);
    setTimeout(() => setJustSavedBank(false), 1800);
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingQr(true);
    try {
      const compressed = await compressImageToDataUrl(file, 420);
      onUpdatePayer({
        ...payer,
        qrCodeDataUrl: compressed,
      });
      onNotify(t.qrUploadedToast);
    } catch {
      onNotify(t.qrUploadErrorToast);
    } finally {
      setUploadingQr(false);
    }
  };

  const handleRemoveQr = () => {
    const nextPayer: PayerInfo = {
      participantId: payer.participantId,
      bankName: payer.bankName,
      accountNumber: payer.accountNumber,
    };
    onUpdatePayer(nextPayer);
  };

  const handleFillRemaining = (participantId: string) => {
    navigator.vibrate?.(8);
    const otherFronted = participants.reduce((sum, p) => {
      if (p.id === participantId) return sum;
      const amt = payments[p.id];
      return sum + (typeof amt === 'number' && Number.isFinite(amt) ? Math.max(0, amt) : 0);
    }, 0);
    const remaining = Math.max(0, round2(summary.grandTotal - otherFronted));
    onUpdatePayment(participantId, remaining);
  };

  const hasFrontedMismatch =
    multiPayerEnabled &&
    summary.grandTotal > 0 &&
    Math.abs(summary.totalFronted - summary.grandTotal) >= 0.01;

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Users className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.peopleTitle}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {participants.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                navigator.vibrate?.(6);
                setSavingSquadOpen((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition active:scale-95 ${
                savingSquadOpen
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/40 hover:text-emerald-600 dark:border-slate-700/80 dark:bg-[#151F32] dark:text-slate-300 dark:hover:text-emerald-300'
              }`}
            >
              <BookmarkPlus className="h-3 w-3" />
              <span>{t.saveSquadBtn}</span>
            </button>
          )}
          <span className="font-mono-num rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-[#151F32] dark:text-slate-300">
            {participants.length} {t.peopleCount}
          </span>
        </div>
      </div>

      {/* Inline Save Squad Row */}
      {savingSquadOpen && participants.length >= 2 && (
        <form
          onSubmit={handleSaveSquadSubmit}
          className="mb-3 flex items-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.06] p-2 animate-fade-slide-up"
        >
          <input
            type="text"
            value={squadNameInput}
            onChange={(e) => setSquadNameInput(e.target.value)}
            placeholder={t.squadNamePlaceholder}
            autoFocus
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!squadNameInput.trim()}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 active:scale-95 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
            <span>{lang === 'ms' ? 'Simpan' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSavingSquadOpen(false);
              setSquadNameInput('');
            }}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label={t.cancelBtn}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}

      {/* Add Person Form (supports comma-separated batch add) */}
      <form onSubmit={handleAddSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={t.addPersonPlaceholder}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726]"
          />
        </div>
        <button
          type="submit"
          disabled={!nameInput.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-500 active:scale-95 disabled:opacity-40 disabled:active:scale-100"
        >
          <UserPlus className="h-4 w-4" />
          <span>{t.addBtn}</span>
        </button>
      </form>

      {/* Saved Squads ("Geng Makan") Horizontal Quick-Load Strip */}
      {squads.length > 0 && (
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {squads.map((squad) => (
            <button
              key={squad.id}
              type="button"
              onClick={() => {
                navigator.vibrate?.(8);
                onLoadSquad(squad);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/[0.07] px-2.5 py-1 text-[11px] font-bold text-emerald-700 transition hover:border-emerald-500/50 hover:bg-emerald-500/15 active:scale-95 dark:border-emerald-500/25 dark:bg-emerald-500/[0.1] dark:text-emerald-300"
            >
              <Users className="h-3 w-3 shrink-0" />
              <span className="max-w-[120px] truncate">{squad.name}</span>
              <span className="font-mono-num rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px]">
                {squad.members.length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Participant Chips (tap name to set Payer in Single-Payer mode!) */}
      {participants.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t.noPeopleYet}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {participants.map((person) => {
            const palette = getChipPalette(person.colorIndex);
            const isPayer = !multiPayerEnabled && payer.participantId === person.id;
            const frontedAmt = multiPayerEnabled ? (payments[person.id] ?? 0) : 0;
            return (
              <div
                key={person.id}
                className={`animate-pop-in inline-flex items-center rounded-full border py-1 pl-1 pr-1.5 text-xs font-semibold transition ${palette.bg} ${palette.border} ${palette.text} ${
                  isPayer ? 'ring-1 ring-amber-400/60' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (multiPayerEnabled) {
                      setBankExpanded(true);
                    } else {
                      handleSelectPayer(person.id);
                    }
                  }}
                  title={
                    multiPayerEnabled
                      ? t.multiPayerMode
                      : lang === 'ms'
                        ? `Tetapkan ${person.name} sebagai pembayar`
                        : `Set ${person.name} as payer`
                  }
                  className="inline-flex items-center gap-1.5 pr-1 text-left transition active:scale-95"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold shadow-2xs ${palette.avatarBg}`}
                  >
                    {getInitials(person.name)}
                  </span>
                  <span className="max-w-[115px] truncate">{person.name}</span>
                  {isPayer && (
                    <Crown
                      className="h-3.5 w-3.5 shrink-0 text-amber-500"
                      aria-label={t.payerBadge}
                    />
                  )}
                  {multiPayerEnabled && frontedAmt > 0 && (
                    <span className="font-mono-num rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(frontedAmt, summary.currency)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveParticipant(person.id)}
                  className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full opacity-60 transition hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/15"
                  aria-label={`Remove ${person.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Payer / Multi-Payer & Bank / DuitNow QR Accordion */}
      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => setBankExpanded((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl py-1 text-left transition hover:opacity-85"
        >
          <div className="flex min-w-0 items-center gap-2">
            {multiPayerEnabled ? (
              <Wallet className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <Building2 className="h-4 w-4 shrink-0 text-amber-500" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {t.payerLabel}
                </span>
                {multiPayerEnabled ? (
                  <span className="truncate rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {t.multiPayerMode}
                  </span>
                ) : (
                  <>
                    {selectedPayer && (
                      <span className="truncate rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        {selectedPayer.name}
                      </span>
                    )}
                    {payer.qrCodeDataUrl && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#ED2E67]/15 px-1.5 py-0.5 text-[10px] font-extrabold text-[#ED2E67] dark:text-[#FF6B97]">
                        <QrCode className="h-2.5 w-2.5" />
                        QR
                      </span>
                    )}
                  </>
                )}
              </div>
              {!multiPayerEnabled &&
                (payer.bankName || payer.accountNumber) &&
                !bankExpanded && (
                  <p className="font-mono-num truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {[payer.bankName, payer.accountNumber].filter(Boolean).join(' • ')}
                  </p>
                )}
              {multiPayerEnabled && !bankExpanded && (
                <p className="font-mono-num truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {t.totalFrontedLabel}:{' '}
                  {formatCurrency(summary.totalFronted, summary.currency)} /{' '}
                  {formatCurrency(summary.grandTotal, summary.currency)}
                </p>
              )}
            </div>
          </div>
          <span className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-[#151F32] dark:text-slate-400">
            {bankExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        {bankExpanded && (
          <div className="mt-3 space-y-3 animate-fade-slide-up">
            {/* Compact 2-Segment Mode Switcher: Single Payer vs Multi-Payer */}
            <div
              role="tablist"
              className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#0B101B]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!multiPayerEnabled}
                onClick={() => {
                  navigator.vibrate?.(6);
                  onToggleMultiPayer(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-extrabold transition active:scale-[0.98] ${
                  !multiPayerEnabled
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-emerald-500 dark:text-slate-950'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Crown className="h-3 w-3" />
                <span>{t.singlePayerMode}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={multiPayerEnabled}
                onClick={() => {
                  navigator.vibrate?.(6);
                  onToggleMultiPayer(true);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-extrabold transition active:scale-[0.98] ${
                  multiPayerEnabled
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-emerald-500 dark:text-slate-950'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Wallet className="h-3 w-3" />
                <span>{t.multiPayerMode}</span>
              </button>
            </div>

            {multiPayerEnabled ? (
              /* Multi-Payer Counter Inputs */
              <div className="space-y-2.5 animate-fade-slide-up">
                {participants.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
                    {t.addPeopleFirst}
                  </p>
                ) : (
                  <>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t.amountPaidAtCounter}
                    </p>
                    <div className="space-y-2">
                      {participants.map((p) => {
                        const palette = getChipPalette(p.colorIndex);
                        const fronted = payments[p.id] ?? 0;
                        return (
                          <div
                            key={p.id}
                            className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-[#0B101B]"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${palette.avatarBg}`}
                              >
                                {getInitials(p.name)}
                              </span>
                              <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                                {p.name}
                              </span>
                            </div>

                            <div className="flex w-44 shrink-0 items-center gap-1.5 sm:w-52">
                              <FrontedAmountInput
                                value={fronted}
                                currencySymbol={summary.currency.symbol}
                                placeholder="0.00"
                                ariaLabel={`${p.name} ${t.amountPaidAtCounter}`}
                                onChangeValue={(val) => onUpdatePayment(p.id, val)}
                              />
                              <button
                                type="button"
                                onClick={() => handleFillRemaining(p.id)}
                                disabled={summary.grandTotal <= 0}
                                className="shrink-0 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2 py-1.5 text-[10px] font-extrabold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 disabled:opacity-35 dark:text-emerald-300"
                              >
                                {t.fillRemainingBtn}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Summary Footer Strip */}
                    <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-[#0B101B]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {t.totalFrontedLabel}
                        </span>
                        <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
                          {formatCurrency(summary.totalFronted, summary.currency)}{' '}
                          <span className="font-normal text-slate-400">/</span>{' '}
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(summary.grandTotal, summary.currency)}
                          </span>
                        </span>
                      </div>

                      {hasFrontedMismatch && (
                        <div className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{t.frontedMismatchWarning}</span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* Single-Payer Bank & DuitNow QR Drawer (Unchanged) */
              <>
                {/* Payer selector pills */}
                {participants.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t.selectPayer}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {participants.map((p) => {
                        const active = payer.participantId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handleSelectPayer(p.id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                              active
                                ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400 dark:hover:bg-[#151F32]'
                            }`}
                          >
                            {active && <Crown className="h-3 w-3 text-amber-500" />}
                            <span>{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Saved Bank Profiles quick pick */}
                {bankProfiles.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t.savedProfiles}
                    </p>
                    <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {bankProfiles.map((profile) => {
                        const isApplied =
                          payer.bankName === profile.bankName &&
                          payer.accountNumber === profile.accountNumber &&
                          (payer.qrCodeDataUrl ?? '') ===
                            (profile.qrCodeDataUrl ?? '');
                        return (
                          <button
                            key={profile.id}
                            type="button"
                            onClick={() =>
                              onUpdatePayer({
                                ...payer,
                                bankName: profile.bankName,
                                accountNumber: profile.accountNumber,
                                qrCodeDataUrl: profile.qrCodeDataUrl,
                              })
                            }
                            className={`shrink-0 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition active:scale-95 ${
                              isApplied
                                ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-bold">
                              <span>{profile.ownerName}</span>
                              {profile.qrCodeDataUrl && (
                                <QrCode className="h-3 w-3 text-[#ED2E67]" />
                              )}
                            </div>
                            <div className="font-mono-num opacity-75">
                              {[profile.bankName, profile.accountNumber]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bank Inputs */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.bankNameLabel}
                    </label>
                    <input
                      type="text"
                      list="malaysian-banks-list"
                      value={payer.bankName}
                      onChange={(e) =>
                        onUpdatePayer({ ...payer, bankName: e.target.value })
                      }
                      placeholder={t.bankNamePlaceholder}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726]"
                    />
                    <datalist id="malaysian-banks-list">
                      {MALAYSIAN_BANKS.map((bank) => (
                        <option key={bank} value={bank} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {t.accountNumberLabel}
                    </label>
                    <input
                      type="text"
                      value={payer.accountNumber}
                      onChange={(e) =>
                        onUpdatePayer({ ...payer, accountNumber: e.target.value })
                      }
                      placeholder={t.accountNumberPlaceholder}
                      className="font-mono-num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726]"
                    />
                  </div>
                </div>

                {/* Quick Bank Preset Pills */}
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {[
                    'Maybank',
                    'CIMB Bank',
                    'Public Bank',
                    'RHB Bank',
                    "Touch 'n Go eWallet",
                    'DuitNow',
                  ].map((bank) => (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => onUpdatePayer({ ...payer, bankName: bank })}
                      className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                        payer.bankName === bank
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400'
                      }`}
                    >
                      {bank}
                    </button>
                  ))}
                </div>

                {/* DuitNow QR Upload Card */}
                <div>
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleQrFileChange}
                    className="hidden"
                  />

                  {!payer.qrCodeDataUrl ? (
                    <button
                      type="button"
                      disabled={uploadingQr}
                      onClick={() => qrFileInputRef.current?.click()}
                      className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-[#ED2E67]/45 bg-[#ED2E67]/[0.05] px-3.5 py-3 text-left transition hover:border-[#ED2E67]/75 hover:bg-[#ED2E67]/[0.09] active:scale-[0.99] disabled:opacity-50"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ED2E67] text-white shadow-sm shadow-[#ED2E67]/30">
                        {uploadingQr ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <QrCode className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#C81D52] dark:text-[#FF7AA2]">
                          <span>{t.uploadQrBtn}</span>
                          <span className="rounded bg-[#ED2E67]/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wider">
                            DuitNow
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {t.qrUploadHint}
                        </p>
                      </div>
                      <Upload className="h-4 w-4 shrink-0 text-[#ED2E67]" />
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#ED2E67]/35 bg-[#ED2E67]/[0.05] p-2.5 dark:bg-[#ED2E67]/[0.08]">
                      {/* Crisp White-Framed Thumbnail */}
                      <button
                        type="button"
                        onClick={onPreviewQr}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xs transition hover:scale-105 active:scale-95"
                        title={t.viewQrBtn}
                      >
                        <img
                          src={payer.qrCodeDataUrl}
                          alt="DuitNow QR Thumbnail"
                          className="h-full w-full object-contain"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {t.qrCodeLabel}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={onPreviewQr}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#ED2E67] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition hover:brightness-110 active:scale-95"
                          >
                            <Eye className="h-3 w-3" />
                            <span>{lang === 'ms' ? 'Lihat' : 'View'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={uploadingQr}
                            onClick={() => qrFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-200"
                          >
                            <Upload className="h-3 w-3" />
                            <span>{t.changeQrBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleRemoveQr}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                            aria-label={t.removeQrBtn}
                            title={t.removeQrBtn}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Save Profile Button */}
                {(payer.bankName.trim() ||
                  payer.accountNumber.trim() ||
                  payer.qrCodeDataUrl) && (
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-300"
                  >
                    {justSavedBank ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{t.bankDetailsSavedBadge}</span>
                      </>
                    ) : (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        <span>{t.saveBankProfile}</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
