import type {
  Bill,
  BillSummary,
  CurrencyConfig,
  PersonBreakdown,
  PersonItemShare,
  SettlementTransfer,
} from '../types';
import { DEFAULT_MYR_CURRENCY } from './format';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function resolveBillCurrency(currency?: CurrencyConfig): CurrencyConfig {
  if (
    currency &&
    typeof currency.code === 'string' &&
    currency.code.trim().length > 0 &&
    typeof currency.rateToMYR === 'number' &&
    Number.isFinite(currency.rateToMYR) &&
    currency.rateToMYR > 0
  ) {
    const code = currency.code.trim().toUpperCase();
    if (code === 'MYR') {
      return DEFAULT_MYR_CURRENCY;
    }
    const symbol =
      typeof currency.symbol === 'string' && currency.symbol.trim().length > 0
        ? currency.symbol.trim()
        : code;
    return {
      code,
      symbol,
      rateToMYR: currency.rateToMYR,
    };
  }
  return DEFAULT_MYR_CURRENCY;
}

/**
 * Computes the 5-sen Malaysian cash rounding adjustment for a given total.
 * E.g. 12.31 -> -0.01 (12.30), 12.32 -> -0.02 (12.30),
 *      12.33 -> +0.02 (12.35), 12.34 -> +0.01 (12.35),
 *      12.36 -> -0.01 (12.35), 12.37 -> -0.02 (12.35),
 *      12.38 -> +0.02 (12.40), 12.39 -> +0.01 (12.40).
 */
export function calculateMalaysian5SenRounding(rawTotal: number): number {
  const cents = Math.round(rawTotal * 100);
  const rem = ((cents % 5) + 5) % 5;
  if (rem === 0) return 0;
  if (rem <= 2) return -rem / 100;
  return (5 - rem) / 100;
}

/**
 * Largest Remainder Method (Hamilton apportionment) in cents so that
 * individual rounded totals sum up exactly to the target total in cents.
 */
function reconcileCents(exactValues: number[], targetTotal: number): number[] {
  const targetCents = Math.round(targetTotal * 100);
  const items = exactValues.map((val, idx) => {
    const rawCents = val * 100;
    const floored = Math.floor(rawCents);
    return {
      idx,
      floored,
      remainder: rawCents - floored,
    };
  });

  const currentSum = items.reduce((acc, it) => acc + it.floored, 0);
  let diff = targetCents - currentSum;

  if (diff > 0) {
    const sorted = [...items].sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < sorted.length && diff > 0; i++) {
      sorted[i].floored += 1;
      diff -= 1;
    }
  } else if (diff < 0) {
    const sorted = [...items].sort((a, b) => a.remainder - b.remainder);
    for (let i = 0; i < sorted.length && diff < 0; i++) {
      if (sorted[i].floored > 0) {
        sorted[i].floored -= 1;
        diff += 1;
      }
    }
  }

  const result = new Array<number>(exactValues.length);
  for (const it of items) {
    result[it.idx] = it.floored / 100;
  }
  return result;
}

/**
 * Greedy minimum-transfer settlement algorithm.
 * Matches largest debtor with largest creditor until balances are cleared.
 */
function computeSmartSettlements(
  breakdowns: PersonBreakdown[],
  currency: CurrencyConfig,
  isForeignCurrency: boolean
): SettlementTransfer[] {
  interface BalanceNode {
    id: string;
    name: string;
    cents: number;
  }

  const debtors: BalanceNode[] = [];
  const creditors: BalanceNode[] = [];

  for (const b of breakdowns) {
    if (b.netBalance < -0.005) {
      const cents = Math.round(Math.abs(b.netBalance) * 100);
      if (cents > 0) {
        debtors.push({
          id: b.participant.id,
          name: b.participant.name,
          cents,
        });
      }
    } else if (b.netBalance > 0.005) {
      const cents = Math.round(b.netBalance * 100);
      if (cents > 0) {
        creditors.push({
          id: b.participant.id,
          name: b.participant.name,
          cents,
        });
      }
    }
  }

  const settlements: SettlementTransfer[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort((a, b) => b.cents - a.cents);
    creditors.sort((a, b) => b.cents - a.cents);

    const debtor = debtors[0];
    const creditor = creditors[0];
    const transferCents = Math.min(debtor.cents, creditor.cents);

    if (transferCents > 0) {
      const amount = round2(transferCents / 100);
      const amountMYR = isForeignCurrency
        ? round2(amount * currency.rateToMYR)
        : amount;

      settlements.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount,
        amountMYR,
      });

      debtor.cents -= transferCents;
      creditor.cents -= transferCents;
    }

    if (debtor.cents <= 0) {
      debtors.shift();
    }
    if (creditor.cents <= 0) {
      creditors.shift();
    }
  }

  return settlements;
}

export function calculateBillSummary(bill: Bill): BillSummary {
  const splitMode = bill.splitMode ?? 'itemized';
  const currency = resolveBillCurrency(bill.currency);
  const isForeignCurrency = currency.code !== 'MYR';
  const multiPayerEnabled = Boolean(bill.multiPayerEnabled);

  const participantIdSet = new Set(bill.participants.map((p) => p.id));
  const participantById = new Map(bill.participants.map((p) => [p.id, p]));

  let foodSubtotal = 0;
  let assignedSubtotal = 0;
  let unassignedSubtotal = 0;
  let unassignedItemsCount = 0;

  const personItemsMap = new Map<string, PersonItemShare[]>();
  const personFoodMap = new Map<string, number>();
  const personSponsoredCountMap = new Map<string, number>();

  for (const p of bill.participants) {
    personItemsMap.set(p.id, []);
    personFoodMap.set(p.id, 0);
    personSponsoredCountMap.set(p.id, 0);
  }

  if (splitMode === 'equal') {
    const rawBase = bill.equalBaseAmount ?? 0;
    foodSubtotal = Math.max(0, Number.isFinite(rawBase) ? rawBase : 0);

    if (bill.participants.length > 0) {
      assignedSubtotal = foodSubtotal;
      unassignedSubtotal = 0;
      unassignedItemsCount = 0;
      const perPersonFood = foodSubtotal / bill.participants.length;
      for (const p of bill.participants) {
        personFoodMap.set(p.id, perPersonFood);
      }
    } else {
      assignedSubtotal = 0;
      unassignedSubtotal = foodSubtotal;
      unassignedItemsCount = 0;
    }
  } else {
    for (const item of bill.items) {
      const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
      const price = Math.max(0, Number.isFinite(item.price) ? item.price : 0);
      const lineTotal = price * qty;
      foodSubtotal += lineTotal;

      const validAssignees = Array.from(
        new Set(item.assignedTo.filter((id) => participantIdSet.has(id)))
      );

      // Sponsor / Belanja: 100% of lineTotal (and proportional charges) charged to sponsor
      const sponsorId =
        typeof item.sponsoredBy === 'string' && participantIdSet.has(item.sponsoredBy)
          ? item.sponsoredBy
          : undefined;

      if (sponsorId) {
        assignedSubtotal += lineTotal;

        const sponsoredForNames = validAssignees
          .filter((id) => id !== sponsorId)
          .map((id) => participantById.get(id)?.name ?? '')
          .filter((name) => name.length > 0);

        personItemsMap.get(sponsorId)?.push({
          itemId: item.id,
          itemName: item.name,
          itemTotal: lineTotal,
          quantity: qty,
          unitPrice: price,
          sharedCount: 1,
          shareAmount: lineTotal,
          portionWeight: 1,
          totalPortionWeight: 1,
          isSponsored: true,
          ...(sponsoredForNames.length > 0 ? { sponsoredForNames } : {}),
        });
        personFoodMap.set(sponsorId, (personFoodMap.get(sponsorId) ?? 0) + lineTotal);
        personSponsoredCountMap.set(
          sponsorId,
          (personSponsoredCountMap.get(sponsorId) ?? 0) + 1
        );
        continue;
      }

      if (validAssignees.length === 0) {
        unassignedSubtotal += lineTotal;
        unassignedItemsCount += 1;
        continue;
      }

      assignedSubtotal += lineTotal;

      const weights = validAssignees.map((pid) => {
        const rawWeight = item.shares?.[pid];
        return typeof rawWeight === 'number' && Number.isFinite(rawWeight)
          ? Math.max(0.5, rawWeight)
          : 1;
      });
      const totalWeight = weights.reduce((sum, w) => sum + w, 0);

      validAssignees.forEach((pid, idx) => {
        const weight = weights[idx];
        const shareAmount = totalWeight > 0 ? lineTotal * (weight / totalWeight) : 0;

        personItemsMap.get(pid)?.push({
          itemId: item.id,
          itemName: item.name,
          itemTotal: lineTotal,
          quantity: qty,
          unitPrice: price,
          sharedCount: validAssignees.length,
          shareAmount,
          portionWeight: weight,
          totalPortionWeight: totalWeight,
        });
        personFoodMap.set(pid, (personFoodMap.get(pid) ?? 0) + shareAmount);
      });
    }
  }

  // Discount calculation
  let discountAmount = 0;
  if (bill.tax.discountEnabled && bill.tax.discountValue > 0 && foodSubtotal > 0) {
    if (bill.tax.discountType === 'percent') {
      const pct = Math.min(100, Math.max(0, bill.tax.discountValue));
      discountAmount = foodSubtotal * (pct / 100);
    } else {
      discountAmount = Math.min(foodSubtotal, Math.max(0, bill.tax.discountValue));
    }
  }

  const discountedSubtotal = Math.max(0, foodSubtotal - discountAmount);

  // Malaysian F&B Standard: Service Charge and SST apply on discounted food subtotal
  const scRate = bill.tax.serviceChargeEnabled ? Math.max(0, bill.tax.serviceChargeRate) : 0;
  const sstRate = bill.tax.sstEnabled ? Math.max(0, bill.tax.sstRate) : 0;

  const serviceChargeAmount = discountedSubtotal * (scRate / 100);
  const sstAmount = discountedSubtotal * (sstRate / 100);

  const rawTotal = discountedSubtotal + serviceChargeAmount + sstAmount;
  const roundingAdjustment = Number.isFinite(bill.tax.roundingAdjustment)
    ? bill.tax.roundingAdjustment
    : 0;
  const grandTotal = Math.max(0, round2(rawTotal + roundingAdjustment));
  const grandTotalMYR = isForeignCurrency
    ? round2(grandTotal * currency.rateToMYR)
    : grandTotal;

  // Proportional distribution per person based on their share of foodSubtotal
  // If some items are unassigned, each person's ratio is based on foodSubtotal so their share
  // accurately reflects what they ordered without forcing them to absorb unassigned dishes.
  const denom = foodSubtotal > 0 ? foodSubtotal : 0;

  interface RawPersonBreakdown {
    participant: Bill['participants'][number];
    items: PersonItemShare[];
    foodSubtotal: number;
    discountShare: number;
    serviceChargeShare: number;
    sstShare: number;
    roundingShare: number;
    exactTotal: number;
    sponsoredCount: number;
  }

  const rawBreakdowns: RawPersonBreakdown[] = bill.participants.map((p) => {
    const pFood = personFoodMap.get(p.id) ?? 0;
    const ratio = denom > 0 ? pFood / denom : 0;

    const pDiscount = discountAmount * ratio;
    const pSC = serviceChargeAmount * ratio;
    const pSST = sstAmount * ratio;
    const pRounding = roundingAdjustment * ratio;
    const exactTotal = Math.max(0, pFood - pDiscount + pSC + pSST + pRounding);

    return {
      participant: p,
      items: personItemsMap.get(p.id) ?? [],
      foodSubtotal: pFood,
      discountShare: pDiscount,
      serviceChargeShare: pSC,
      sstShare: pSST,
      roundingShare: pRounding,
      exactTotal,
      sponsoredCount: personSponsoredCountMap.get(p.id) ?? 0,
    };
  });

  // Target total for assigned portion
  const assignedRatio = denom > 0 ? assignedSubtotal / denom : 0;
  const assignedTargetTotal =
    unassignedItemsCount === 0 ? grandTotal : round2(grandTotal * assignedRatio);

  const activeIndices: number[] = [];
  const activeExactTotals: number[] = [];

  rawBreakdowns.forEach((b, idx) => {
    if (b.foodSubtotal > 0) {
      activeIndices.push(idx);
      activeExactTotals.push(b.exactTotal);
    }
  });

  const reconciledActive =
    activeExactTotals.length > 0
      ? reconcileCents(activeExactTotals, assignedTargetTotal)
      : [];

  const finalTotals = new Array<number>(rawBreakdowns.length).fill(0);
  activeIndices.forEach((origIdx, i) => {
    finalTotals[origIdx] = reconciledActive[i];
  });

  // Reconcile MYR cents across active people when in foreign currency mode
  const finalTotalsMYR = new Array<number>(rawBreakdowns.length).fill(0);
  if (!isForeignCurrency) {
    finalTotals.forEach((val, idx) => {
      finalTotalsMYR[idx] = val;
    });
  } else if (activeIndices.length > 0) {
    const assignedTargetTotalMYR =
      unassignedItemsCount === 0
        ? grandTotalMYR
        : round2(grandTotalMYR * assignedRatio);
    const activeExactMYR = activeExactTotals.map((val) => val * currency.rateToMYR);
    const reconciledActiveMYR = reconcileCents(activeExactMYR, assignedTargetTotalMYR);
    activeIndices.forEach((origIdx, i) => {
      finalTotalsMYR[origIdx] = reconciledActiveMYR[i];
    });
  }

  const personBreakdowns: PersonBreakdown[] = rawBreakdowns.map((b, idx) => {
    const finalTotal = finalTotals[idx];
    const finalTotalMYR = finalTotalsMYR[idx];

    let amountFronted = 0;
    if (multiPayerEnabled) {
      const rawPayment = bill.payments?.[b.participant.id];
      amountFronted =
        typeof rawPayment === 'number' && Number.isFinite(rawPayment)
          ? round2(Math.max(0, rawPayment))
          : 0;
    } else if (bill.payer.participantId === b.participant.id) {
      amountFronted = grandTotal;
    }

    const netBalance = round2(amountFronted - finalTotal);

    return {
      ...b,
      finalTotal,
      finalTotalMYR,
      amountFronted,
      netBalance,
    };
  });

  const totalFronted = round2(
    personBreakdowns.reduce((sum, b) => sum + b.amountFronted, 0)
  );
  const settlements = multiPayerEnabled
    ? computeSmartSettlements(personBreakdowns, currency, isForeignCurrency)
    : [];

  const activeParticipantsCount = personBreakdowns.filter((b) => b.finalTotal > 0).length;
  const paidCount = personBreakdowns.filter((b) => b.finalTotal > 0 && b.participant.paid).length;
  const paidAmount = round2(
    personBreakdowns.reduce((sum, b) => sum + (b.participant.paid ? b.finalTotal : 0), 0)
  );
  const assignedGrandTotal = round2(
    personBreakdowns.reduce((sum, b) => sum + b.finalTotal, 0)
  );

  return {
    foodSubtotal: round2(foodSubtotal),
    assignedSubtotal: round2(assignedSubtotal),
    unassignedSubtotal: round2(unassignedSubtotal),
    unassignedItemsCount,
    discountAmount: round2(discountAmount),
    discountedSubtotal: round2(discountedSubtotal),
    serviceChargeAmount: round2(serviceChargeAmount),
    sstAmount: round2(sstAmount),
    rawTotal: round2(rawTotal),
    roundingAdjustment: round2(roundingAdjustment),
    grandTotal,
    assignedGrandTotal,
    currency,
    isForeignCurrency,
    grandTotalMYR,
    totalFronted,
    settlements,
    personBreakdowns,
    paidCount,
    activeParticipantsCount,
    paidAmount,
  };
}
