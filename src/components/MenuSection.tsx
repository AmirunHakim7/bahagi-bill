import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Gift,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { CurrencyConfig, Language, MenuItem, Participant } from '../types';
import { formatCurrency, getChipPalette, getInitials } from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface MenuSectionProps {
  items: MenuItem[];
  participants: Participant[];
  currency: CurrencyConfig;
  lang: Language;
  onAddItem: (name: string, price: number, quantity: number) => void;
  onUpdateItem: (id: string, name: string, price: number, quantity: number) => void;
  onDeleteItem: (id: string) => void;
  onToggleAssignee: (itemId: string, participantId: string) => void;
  onCycleShareWeight: (itemId: string, participantId: string) => void;
  onAssignAll: (itemId: string) => void;
  onSponsorItem: (itemId: string, sponsorParticipantId: string | undefined) => void;
  onOpenSmartPaste: () => void;
}

export function MenuSection({
  items,
  participants,
  currency,
  lang,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onToggleAssignee,
  onCycleShareWeight,
  onAssignAll,
  onSponsorItem,
  onOpenSmartPaste,
}: MenuSectionProps) {
  const t = getTranslations(lang);
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openSponsorItemId, setOpenSponsorItemId] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const priceInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setName('');
    setPriceStr('');
    setQuantity(1);
    setEditingId(null);
  };

  const submitForm = () => {
    const trimmedName = name.trim();
    const parsedPrice = parseFloat(priceStr.replace(',', '.'));
    if (!trimmedName || Number.isNaN(parsedPrice) || parsedPrice < 0) return;
    const safeQty = Math.max(1, quantity);

    navigator.vibrate?.(10);
    if (editingId) {
      onUpdateItem(editingId, trimmedName, parsedPrice, safeQty);
    } else {
      onAddItem(trimmedName, parsedPrice, safeQty);
    }
    resetForm();
    // Refocus item name for rapid receipt entry
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitForm();
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setName(item.name);
    setPriceStr(item.price.toFixed(2));
    setQuantity(item.quantity);
    nameInputRef.current?.focus();
  };

  const parsedPreviewPrice = parseFloat(priceStr.replace(',', '.'));
  const canSubmit =
    name.trim().length > 0 && !Number.isNaN(parsedPreviewPrice) && parsedPreviewPrice >= 0;

  const fmt = (val: number) => formatCurrency(val, currency);
  const priceInputPadding = currency.symbol.length > 2 ? 'pl-12' : 'pl-10';

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
      {/* Header + Smart Paste Trigger */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
            <UtensilsCrossed className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.menuTitle}
            </h2>
            <span className="font-mono-num rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-[#151F32] dark:text-slate-300">
              {items.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(8);
            onOpenSmartPaste();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-gradient-to-r from-emerald-500/14 to-teal-500/14 px-3 py-1.5 text-[11px] font-extrabold text-emerald-700 shadow-2xs transition hover:from-emerald-500/20 hover:to-teal-500/20 active:scale-95 dark:border-emerald-400/30 dark:text-emerald-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.smartPasteBtn}</span>
        </button>
      </div>

      {/* Add / Edit Item Form */}
      <form
        onSubmit={handleSubmit}
        className={`space-y-2.5 rounded-2xl border p-3 transition ${
          editingId
            ? 'border-amber-500/50 bg-amber-500/[0.06]'
            : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-[#0B101B]'
        }`}
      >
        <input
          ref={nameInputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && name.trim()) {
              e.preventDefault();
              priceInputRef.current?.focus();
            }
          }}
          placeholder={t.itemNamePlaceholder}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0F1623] dark:text-white dark:placeholder:text-slate-500"
        />

        <div className="flex items-center gap-2">
          {/* Price Input */}
          <div className="relative flex-1">
            <span className="font-mono-num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              {currency.symbol}
            </span>
            <input
              ref={priceInputRef}
              type="text"
              inputMode="decimal"
              value={priceStr}
              onChange={(e) => {
                const normalized = e.target.value.replace(',', '.');
                if (!/^\d*\.?\d*$/.test(normalized)) return;
                setPriceStr(normalized.replace(/^0+(?=\d)/, ''));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canSubmit) {
                  e.preventDefault();
                  submitForm();
                }
              }}
              placeholder="0.00"
              className={`font-mono-num w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0F1623] dark:text-white dark:placeholder:text-slate-500 ${priceInputPadding}`}
            />
          </div>

          {/* Quantity Stepper */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700/80 dark:bg-[#0F1623]">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 active:scale-90 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-num w-7 text-center text-xs font-bold text-slate-800 dark:text-slate-100">
              {quantity}x
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 active:scale-90 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-40 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{editingId ? t.updateItemBtn : t.addItemBtn}</span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t.cancelBtn}
            </button>
          )}
        </div>
      </form>

      {/* Menu Items List */}
      {items.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t.noItemsYet}
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => {
            const lineTotal = item.price * item.quantity;
            const validAssigned = item.assignedTo.filter((id) =>
              participants.some((p) => p.id === id)
            );
            const sponsorParticipant = item.sponsoredBy
              ? participants.find((p) => p.id === item.sponsoredBy)
              : undefined;
            const isSponsored = Boolean(sponsorParticipant);
            const isAllAssigned =
              participants.length > 0 && validAssigned.length === participants.length;
            const isUnassigned = !isSponsored && validAssigned.length === 0;
            const isSponsorPickerOpen = openSponsorItemId === item.id;

            const totalWeight = validAssigned.reduce((acc, pid) => {
              const w = item.shares?.[pid];
              return acc + (typeof w === 'number' && w > 0 ? w : 1);
            }, 0);
            const hasWeightedShares =
              !isSponsored &&
              validAssigned.length > 1 &&
              totalWeight > validAssigned.length;
            const perShareAmount = totalWeight > 0 ? lineTotal / totalWeight : 0;

            return (
              <div
                key={item.id}
                className={`animate-fade-slide-up rounded-2xl border p-3 transition ${
                  isSponsored
                    ? 'border-amber-500/40 border-l-[3px] border-l-amber-500 bg-gradient-to-br from-amber-500/[0.06] to-rose-500/[0.04] dark:border-amber-500/35 dark:border-l-amber-400 dark:from-amber-500/[0.08] dark:to-rose-500/[0.05]'
                    : isUnassigned
                      ? 'border-amber-500/35 border-l-[3px] border-l-amber-500 bg-amber-500/[0.04] dark:border-amber-500/30 dark:border-l-amber-500 dark:bg-amber-500/[0.06]'
                      : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-[#0B101B]'
                }`}
              >
                {/* Top Row: Name, Price, Actions */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {item.quantity > 1 && (
                        <span className="font-mono-num shrink-0 rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-[#151F32] dark:text-slate-200">
                          {item.quantity}x
                        </span>
                      )}
                      <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </h3>
                    </div>

                    {/* Sponsored Badge */}
                    {sponsorParticipant && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-gradient-to-r from-amber-500/15 to-rose-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                        <Gift className="h-3 w-3 text-rose-500 dark:text-amber-400" />
                        <span>
                          {t.sponsoredByLabel} {sponsorParticipant.name}
                        </span>
                      </div>
                    )}

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.quantity > 1 && (
                        <span className="font-mono-num">
                          @{fmt(item.price)}
                        </span>
                      )}
                      {!isSponsored && validAssigned.length > 1 && (
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          {hasWeightedShares ? (
                            <>
                              {t.sharedBy} {validAssigned.length} ({totalWeight}{' '}
                              {t.shareRatioLabel}) •{' '}
                              <span className="font-mono-num font-semibold">
                                {fmt(perShareAmount)}
                              </span>
                              /1x
                            </>
                          ) : (
                            <>
                              {t.sharedBy} {validAssigned.length} •{' '}
                              <span className="font-mono-num font-semibold">
                                {fmt(perShareAmount)}
                              </span>{' '}
                              {t.splitEach}
                            </>
                          )}
                        </span>
                      )}
                      {isUnassigned && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <AlertCircle className="h-3 w-3" />
                          {t.unassignedWarning}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="font-mono-num mr-1 text-sm font-bold text-slate-900 dark:text-white">
                      {fmt(lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingId === item.id) {
                          resetForm();
                        }
                        if (openSponsorItemId === item.id) {
                          setOpenSponsorItemId(null);
                        }
                        onDeleteItem(item.id);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-500"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Smart Assignment, Sponsor Toggle & Two-Zone Weighted Portion Chips */}
                {participants.length === 0 ? (
                  <p className="mt-2.5 text-[11px] italic text-slate-400 dark:text-slate-500">
                    {t.addPeopleFirst}
                  </p>
                ) : (
                  <>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {/* Quick "Semua" (All) Button */}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.vibrate?.(8);
                          onAssignAll(item.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                          isAllAssigned
                            ? 'border-emerald-500 bg-emerald-500 text-slate-950 shadow-xs shadow-emerald-500/25'
                            : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-500/50 hover:text-emerald-600 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-300 dark:hover:border-emerald-500/50 dark:hover:text-emerald-300'
                        }`}
                      >
                        <Users2 className="h-3 w-3" />
                        <span>{t.allBtn}</span>
                      </button>

                      {/* Sponsor / Belanja Toggle Pill */}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.vibrate?.(8);
                          setOpenSponsorItemId((prev) =>
                            prev === item.id ? null : item.id
                          );
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                          isSponsored || isSponsorPickerOpen
                            ? 'border-amber-500/70 bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-800 shadow-2xs dark:text-amber-300'
                            : 'border-slate-300 bg-white text-slate-600 hover:border-amber-500/50 hover:text-amber-600 dark:border-slate-700 dark:bg-[#151F32] dark:text-slate-300 dark:hover:border-amber-500/50 dark:hover:text-amber-300'
                        }`}
                      >
                        <Gift className="h-3 w-3" />
                        <span>{t.sponsorBtn}</span>
                      </button>

                      {/* Individual Diner Chips (with 2-zone weighted portion pill when selected & not sponsored) */}
                      {participants.map((p) => {
                        const selected = validAssigned.includes(p.id);
                        const palette = getChipPalette(p.colorIndex);
                        const weight = item.shares?.[p.id] ?? 1;
                        const isWeighted = weight > 1;

                        if (!selected) {
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                navigator.vibrate?.(8);
                                onToggleAssignee(item.id, p.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/80 py-0.5 pl-1 pr-2.5 text-[11px] font-semibold text-slate-400 transition hover:border-slate-300 hover:text-slate-600 active:scale-95 dark:border-slate-800 dark:bg-[#0F1623] dark:text-slate-500 dark:hover:border-slate-700 dark:hover:text-slate-300"
                            >
                              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                {getInitials(p.name)}
                              </span>
                              <span className="max-w-[90px] truncate">{p.name}</span>
                            </button>
                          );
                        }

                        return (
                          <div
                            key={p.id}
                            className={`inline-flex items-center overflow-hidden rounded-full border text-[11px] font-semibold ring-1 transition ${palette.bg} ${palette.border} ${palette.text} ${palette.ring}`}
                          >
                            {/* Zone 1: Main tap to unassign */}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.vibrate?.(8);
                                onToggleAssignee(item.id, p.id);
                              }}
                              className="inline-flex items-center gap-1 py-0.5 pl-1 pr-2 transition active:scale-95"
                            >
                              <span
                                className={`flex h-4.5 w-4.5 items-center justify-center rounded-full text-[9px] font-bold ${palette.avatarBg}`}
                              >
                                <Check className="h-2.5 w-2.5" strokeWidth={3} />
                              </span>
                              <span className="max-w-[85px] truncate">{p.name}</span>
                            </button>

                            {/* Zone 2: Crisp hairline weighted portion pill (only shown when not sponsored & >1 person or weighted) */}
                            {!isSponsored &&
                              (validAssigned.length > 1 || isWeighted) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.vibrate?.(10);
                                    onCycleShareWeight(item.id, p.id);
                                  }}
                                  title={t.portionHint}
                                  aria-label={`${p.name} ${weight}x ${t.portionLabel}`}
                                  className={`font-mono-num border-l px-1.5 py-0.5 text-[10px] font-extrabold transition active:scale-90 ${
                                    isWeighted
                                      ? 'border-amber-600/30 bg-amber-500 text-slate-950'
                                      : 'border-current/20 bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20'
                                  }`}
                                >
                                  {weight}x
                                </button>
                              )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Inline Sponsor Picker Strip */}
                    {isSponsorPickerOpen && (
                      <div className="mt-2.5 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-2.5 animate-fade-slide-up dark:border-amber-500/30 dark:bg-amber-500/[0.09]">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                            <Gift className="h-3 w-3" />
                            <span>{t.sponsorModalTitle}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenSponsorItemId(null)}
                            className="flex h-5 w-5 items-center justify-center rounded-md text-amber-700/70 hover:bg-amber-500/15 dark:text-amber-300/70"
                            aria-label={t.closeBtn}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {participants.map((p) => {
                            const active = item.sponsoredBy === p.id;
                            const palette = getChipPalette(p.colorIndex);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  navigator.vibrate?.(10);
                                  onSponsorItem(item.id, active ? undefined : p.id);
                                  setOpenSponsorItemId(null);
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-[11px] font-bold transition active:scale-95 ${
                                  active
                                    ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-xs'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-amber-500/60 dark:border-slate-700 dark:bg-[#0F1623] dark:text-slate-200'
                                }`}
                              >
                                <span
                                  className={`flex h-4.5 w-4.5 items-center justify-center rounded-full text-[9px] font-bold ${palette.avatarBg}`}
                                >
                                  {getInitials(p.name)}
                                </span>
                                <span className="max-w-[90px] truncate">{p.name}</span>
                              </button>
                            );
                          })}

                          {isSponsored && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.vibrate?.(8);
                                onSponsorItem(item.id, undefined);
                                setOpenSponsorItemId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-500/20 active:scale-95 dark:text-rose-400"
                            >
                              <X className="h-3 w-3" />
                              <span>{t.removeSponsor}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
