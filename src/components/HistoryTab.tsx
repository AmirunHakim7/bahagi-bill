import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CopyPlus,
  FolderOpen,
  History,
  Plus,
  QrCode,
  Receipt,
  Scale,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { Bill, Language } from '../types';
import { calculateBillSummary } from '../utils/calculations';
import {
  formatCurrency,
  formatDisplayDate,
  formatRM,
  getChipPalette,
  getInitials,
} from '../utils/format';
import { getTranslations } from '../utils/i18n';

interface HistoryTabProps {
  bills: Bill[];
  activeBillId: string;
  lang: Language;
  onSelectBill: (id: string) => void;
  onNewBill: () => void;
  onDuplicateGroup: (bill: Bill) => void;
  onDeleteBill: (id: string) => void;
}

type HistoryFilter = 'all' | 'pending' | 'settled';

export function HistoryTab({
  bills,
  activeBillId,
  lang,
  onSelectBill,
  onNewBill,
  onDuplicateGroup,
  onDeleteBill,
}: HistoryTabProps) {
  const t = getTranslations(lang);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const billsWithMeta = useMemo(() => {
    return [...bills]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((bill) => {
        const summary = calculateBillSummary(bill);
        const isAllSettled =
          summary.activeParticipantsCount > 0 &&
          summary.paidCount === summary.activeParticipantsCount;
        const paidPct =
          summary.activeParticipantsCount > 0
            ? Math.round((summary.paidCount / summary.activeParticipantsCount) * 100)
            : 0;
        return { bill, summary, isAllSettled, paidPct };
      });
  }, [bills]);

  // 3-Column Aggregate Insights Bento
  const insights = useMemo(() => {
    let totalSpend = 0;
    let unsettledCount = 0;
    for (const item of billsWithMeta) {
      totalSpend += item.summary.grandTotalMYR;
      if (item.summary.activeParticipantsCount > 0 && !item.isAllSettled) {
        unsettledCount += 1;
      }
    }
    return {
      totalBills: billsWithMeta.length,
      totalSpend,
      unsettledCount,
    };
  }, [billsWithMeta]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return billsWithMeta.filter(({ bill, summary, isAllSettled }) => {
      if (filter === 'settled' && !isAllSettled) return false;
      if (filter === 'pending') {
        if (summary.activeParticipantsCount === 0 || isAllSettled) return false;
      }
      if (!q) return true;
      const inTitle = bill.title.toLowerCase().includes(q);
      const inDate =
        bill.date.toLowerCase().includes(q) ||
        formatDisplayDate(bill.date, lang).toLowerCase().includes(q);
      const inPeople = bill.participants.some((p) =>
        p.name.toLowerCase().includes(q)
      );
      return inTitle || inDate || inPeople;
    });
  }, [billsWithMeta, filter, searchQuery, lang]);

  return (
    <div className="space-y-4 animate-fade-slide-up">
      {/* Header + New Bill Button */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t.historyTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.historySubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.vibrate?.(10);
            onNewBill();
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-500 active:scale-95"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{t.newBill}</span>
        </button>
      </div>

      {/* 3-Column Aggregate Insights Bento */}
      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs dark:border-slate-800/80 dark:bg-[#0F1623]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <Receipt className="h-3 w-3 text-emerald-500" />
            <span>{lang === 'ms' ? 'Jumlah Bil' : 'Total Bills'}</span>
          </div>
          <div className="font-mono-num mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
            {insights.totalBills}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs dark:border-slate-800/80 dark:bg-[#0F1623]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {lang === 'ms' ? 'Perbelanjaan' : 'Total Spend'}
          </div>
          <div className="font-mono-num mt-1 truncate text-sm font-extrabold text-emerald-600 dark:text-emerald-400 sm:text-base">
            {formatRM(insights.totalSpend)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs dark:border-slate-800/80 dark:bg-[#0F1623]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <Clock className="h-3 w-3 text-amber-500" />
            <span>{lang === 'ms' ? 'Tertunggak' : 'Unsettled'}</span>
          </div>
          <div
            className={`font-mono-num mt-1 text-lg font-extrabold ${
              insights.unsettledCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {insights.unsettledCount}
          </div>
        </div>
      </section>

      {/* Instant Search Bar + Filter Pills */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchHistoryPlaceholder}
            className="w-full rounded-2xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-[#0F1623] dark:text-white dark:placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label={t.clearSearchBtn}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: t.allBtn },
              { id: 'pending', label: t.pendingBadge },
              { id: 'settled', label: t.settledBadge },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200/90 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-800 dark:bg-[#0F1623] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Bills List */}
      {billsWithMeta.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white/50 p-10 text-center dark:border-slate-800 dark:bg-[#0F1623]/40">
          <History className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t.noHistory}
          </p>
        </div>
      ) : filteredBills.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white/50 p-8 text-center dark:border-slate-800 dark:bg-[#0F1623]/40">
          <Search className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.noSearchResults}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilter('all');
            }}
            className="mt-3 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950"
          >
            {t.clearSearchBtn}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBills.map(({ bill, summary, isAllSettled, paidPct }) => {
            const isActive = bill.id === activeBillId;
            const isEqual = (bill.splitMode ?? 'itemized') === 'equal';

            return (
              <div
                key={bill.id}
                className={`relative overflow-hidden rounded-3xl border transition ${
                  isActive
                    ? 'border-emerald-500/50 bg-emerald-500/[0.05] shadow-sm dark:border-emerald-500/40 dark:bg-emerald-500/[0.08]'
                    : 'border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0F1623]'
                }`}
              >
                {/* Slim Top Payment Progress Hairline */}
                <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/80">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isAllSettled
                        ? 'bg-emerald-500'
                        : paidPct > 0
                          ? 'bg-amber-500'
                          : 'bg-transparent'
                    }`}
                    style={{ width: `${paidPct}%` }}
                  />
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {bill.title.trim() ||
                            (lang === 'ms' ? 'Bil Tanpa Tajuk' : 'Untitled Bill')}
                        </h3>
                        {isActive && (
                          <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {t.activeBillBadge}
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(bill.date, lang)} •{' '}
                        {isEqual
                          ? `${bill.participants.length} ${t.peopleCount}`
                          : `${bill.items.length} ${t.itemCount} • ${bill.participants.length} ${t.peopleCount}`}
                      </p>

                      {/* Mode & DuitNow QR Badges */}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-[#151F32] dark:text-slate-300">
                          {isEqual ? (
                            <>
                              <Scale className="h-2.5 w-2.5 text-emerald-500" />
                              <span>{t.splitModeEqual}</span>
                            </>
                          ) : (
                            <>
                              <UtensilsCrossed className="h-2.5 w-2.5 text-sky-500" />
                              <span>{t.splitModeItemized}</span>
                            </>
                          )}
                        </span>

                        {bill.payer.qrCodeDataUrl && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#ED2E67]/12 px-2 py-0.5 text-[10px] font-extrabold text-[#ED2E67] dark:text-[#FF7AA2]">
                            <QrCode className="h-2.5 w-2.5" />
                            <span>DuitNow QR</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(summary.grandTotal, summary.currency)}
                      </div>
                      {summary.isForeignCurrency && (
                        <div className="font-mono-num text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          ≈ {formatRM(summary.grandTotalMYR)}
                        </div>
                      )}
                      {summary.activeParticipantsCount > 0 && (
                        <div
                          className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold ${
                            isAllSettled
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isAllSettled ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{t.settledBadge}</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              <span>
                                {summary.paidCount}/{summary.activeParticipantsCount}{' '}
                                {t.paidProgress}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Avatar Stack */}
                  {bill.participants.length > 0 && (
                    <div className="mt-3 flex items-center gap-1.5">
                      <div className="flex -space-x-1.5">
                        {bill.participants.slice(0, 6).map((p) => {
                          const palette = getChipPalette(p.colorIndex);
                          return (
                            <span
                              key={p.id}
                              title={p.name}
                              className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[9px] font-bold dark:border-[#0F1623] ${palette.avatarBg}`}
                            >
                              {getInitials(p.name)}
                            </span>
                          );
                        })}
                        {bill.participants.length > 6 && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[9px] font-bold text-slate-600 dark:border-[#0F1623] dark:bg-slate-800 dark:text-slate-300">
                            +{bill.participants.length - 6}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Action Row */}
                  <div className="mt-3.5 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onSelectBill(bill.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white transition hover:bg-slate-800 active:scale-95 dark:bg-[#151F32] dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>{t.openBillBtn}</span>
                    </button>

                    {bill.participants.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onDuplicateGroup(bill)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-[#0B101B] dark:text-slate-300 dark:hover:bg-slate-800"
                        title={t.duplicateFriendsBtn}
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">
                          {t.duplicateFriendsBtn}
                        </span>
                      </button>
                    )}

                    {/* Instant Delete (paired with 5s Undo Toast in App.tsx) */}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.vibrate?.(12);
                        onDeleteBill(bill.id);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 active:scale-90 dark:border-slate-800"
                      aria-label="Delete bill"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
