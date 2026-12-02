import type { Bill, BillSummary, Language, PersonBreakdown, WhatsAppFormat } from '../types';
import { resolveBillCurrency } from './calculations';
import { formatCurrency, formatDisplayDate, formatExchangeRate, formatRM } from './format';

function formatWeightNumber(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function generateWhatsAppSummary(
  bill: Bill,
  summary: BillSummary,
  format: WhatsAppFormat,
  lang: Language
): string {
  const isMS = lang === 'ms';
  const isEqual = (bill.splitMode ?? 'itemized') === 'equal';
  const title = bill.title.trim() || (isMS ? 'Makan Bersama' : 'Group Meal');
  const dateStr = formatDisplayDate(bill.date, lang);
  const { currency, isForeignCurrency } = summary;

  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, showPlus);
  const fmtWithMYR = (amount: number, amountMYR: number) =>
    isForeignCurrency ? `${fmt(amount)} (≈ ${formatRM(amountMYR)})` : fmt(amount);

  const lines: string[] = [];
  lines.push(
    isMS
      ? `🧾 *Ringkasan Bil - ${title}*`
      : `🧾 *Bill Summary - ${title}*`
  );
  if (dateStr) {
    lines.push(`📅 ${dateStr}`);
  }
  if (isEqual && bill.participants.length > 0) {
    lines.push(
      isMS
        ? `⚖️ _Bahagi sama rata (${bill.participants.length} orang)_`
        : `⚖️ _Equal split (${bill.participants.length} ${
            bill.participants.length === 1 ? 'person' : 'people'
          })_`
    );
  }
  lines.push('');

  const activeBreakdowns = summary.personBreakdowns.filter(
    (b) => b.finalTotal > 0 || b.items.length > 0
  );

  if (activeBreakdowns.length === 0) {
    if (isEqual) {
      lines.push(
        isMS
          ? '_(Tiada jumlah atau ahli ditetapkan lagi)_'
          : '_(No amount or diners set yet)_'
      );
    } else {
      lines.push(isMS ? '_(Tiada item ditetapkan lagi)_' : '_(No items assigned yet)_');
    }
  } else if (format === 'short') {
    for (const b of activeBreakdowns) {
      const paidMark = b.participant.paid ? ' ✅' : '';
      lines.push(
        `👤 *${b.participant.name}*: ${fmtWithMYR(b.finalTotal, b.finalTotalMYR)}${paidMark}`
      );
    }
  } else {
    // Terperinci (Detailed with items or equal-split breakdown)
    for (const b of activeBreakdowns) {
      const paidMark = b.participant.paid ? ' ✅' : '';
      lines.push(
        `👤 *${b.participant.name}*: *${fmtWithMYR(b.finalTotal, b.finalTotalMYR)}*${paidMark}`
      );

      if (isEqual) {
        lines.push(
          isMS
            ? `   • Bahagian sama rata: ${fmt(b.foodSubtotal)}`
            : `   • Equal share: ${fmt(b.foodSubtotal)}`
        );
      } else {
        for (const item of b.items) {
          const qtyPrefix = item.quantity > 1 ? `${item.quantity}x ` : '';
          let tag = '';
          if (item.isSponsored) {
            const forNames =
              item.sponsoredForNames && item.sponsoredForNames.length > 0
                ? `: ${item.sponsoredForNames.join(', ')}`
                : '';
            tag = ` (🎁 Belanja${forNames})`;
          } else if (item.sharedCount > 1) {
            const isWeighted =
              Math.abs(item.portionWeight - 1) > 0.001 ||
              Math.abs(item.totalPortionWeight - item.sharedCount) > 0.001;
            if (isWeighted) {
              const ratioStr = `${formatWeightNumber(item.portionWeight)}/${formatWeightNumber(
                item.totalPortionWeight
              )}`;
              tag = isMS ? ` (bahagian ${ratioStr})` : ` (${ratioStr} share)`;
            } else {
              tag = isMS
                ? ` (kongsi ${item.sharedCount})`
                : ` (split ${item.sharedCount})`;
            }
          }
          lines.push(`   • ${qtyPrefix}${item.itemName}${tag}: ${fmt(item.shareAmount)}`);
        }
      }

      const extras: string[] = [];
      if (b.discountShare > 0.004) {
        extras.push(`${isMS ? 'Diskaun' : 'Disc'} -${fmt(b.discountShare)}`);
      }
      if (b.serviceChargeShare > 0.004) {
        extras.push(`SC ${fmt(b.serviceChargeShare)}`);
      }
      if (b.sstShare > 0.004) {
        extras.push(`SST ${fmt(b.sstShare)}`);
      }
      if (extras.length > 0) {
        lines.push(`   _${extras.join(' • ')}_`);
      }
      lines.push('');
    }
    // Remove trailing empty line before Grand Total section
    if (lines[lines.length - 1] === '') {
      lines.pop();
    }
  }

  lines.push('');
  lines.push(
    isMS
      ? `💰 *Jumlah Besar*: ${fmtWithMYR(summary.grandTotal, summary.grandTotalMYR)}`
      : `💰 *Grand Total*: ${fmtWithMYR(summary.grandTotal, summary.grandTotalMYR)}`
  );

  if (isForeignCurrency) {
    const rateStr = formatExchangeRate(currency.rateToMYR);
    lines.push(
      isMS
        ? `💱 _Kadar tukaran: 1 ${currency.code} = RM ${rateStr}_`
        : `💱 _Exchange rate: 1 ${currency.code} = RM ${rateStr}_`
    );
  }

  // Build tax/discount note
  const notes: string[] = [];
  if (bill.tax.serviceChargeEnabled && bill.tax.serviceChargeRate > 0) {
    notes.push(`${bill.tax.serviceChargeRate}% Service Charge`);
  }
  if (bill.tax.sstEnabled && bill.tax.sstRate > 0) {
    notes.push(`${bill.tax.sstRate}% SST`);
  }
  if (bill.tax.discountEnabled && summary.discountAmount > 0) {
    const discLabel =
      bill.tax.discountType === 'percent'
        ? `${bill.tax.discountValue}% ${isMS ? 'Diskaun' : 'Discount'}`
        : `${isMS ? 'Diskaun' : 'Discount'} ${fmt(summary.discountAmount)}`;
    notes.push(discLabel);
  }
  if (Math.abs(bill.tax.roundingAdjustment) >= 0.005) {
    notes.push(
      `${isMS ? 'Pembundaran' : 'Rounding'} ${fmt(bill.tax.roundingAdjustment, true)}`
    );
  }

  if (notes.length > 0) {
    const joined =
      notes.length > 1
        ? `${notes.slice(0, -1).join(', ')} & ${notes[notes.length - 1]}`
        : notes[0];
    lines.push(
      isMS ? `_(Termasuk ${joined})_` : `_(Includes ${joined})_`
    );
  }

  // Multi-Payer Smart Settle block OR Single Payer block
  if (bill.multiPayerEnabled) {
    if (summary.settlements.length > 0) {
      lines.push('');
      lines.push(
        isMS
          ? `💸 *Pelan Bayaran (Smart Settle)*:`
          : `💸 *Settlement Plan (Smart Settle)*:`
      );
      for (const transfer of summary.settlements) {
        lines.push(
          `🔄 ${transfer.fromName} → ${transfer.toName}: ${fmtWithMYR(
            transfer.amount,
            transfer.amountMYR
          )}`
        );
      }
    }
  } else {
    const payerParticipant = bill.participants.find(
      (p) => p.id === bill.payer.participantId
    );
    const bankLineParts = [
      bill.payer.bankName.trim(),
      bill.payer.accountNumber.trim(),
    ].filter(Boolean);

    if (payerParticipant || bankLineParts.length > 0) {
      lines.push('');
      if (payerParticipant) {
        lines.push(
          isMS
            ? `🏦 *Bayar ke*: ${payerParticipant.name}`
            : `🏦 *Pay to*: ${payerParticipant.name}`
        );
      } else {
        lines.push(isMS ? `🏦 *Maklumat Akaun*:` : `🏦 *Account Details*:`);
      }
      if (bankLineParts.length > 0) {
        lines.push(bankLineParts.join(' - '));
      }
    }
  }

  return lines.join('\n');
}

export function generateIndividualReminder(
  bill: Bill,
  breakdown: PersonBreakdown,
  lang: Language
): string {
  const isMS = lang === 'ms';
  const personName = breakdown.participant.name.trim() || (isMS ? 'Kawan' : 'Friend');
  const title = bill.title.trim() || (isMS ? 'Makan Bersama' : 'Group Meal');
  const dateStr = formatDisplayDate(bill.date, lang);
  const datePart = dateStr ? ` (${dateStr})` : '';

  const currency = resolveBillCurrency(bill.currency);
  const isForeignCurrency = currency.code !== 'MYR';
  const amountStr = isForeignCurrency
    ? `${formatCurrency(breakdown.finalTotal, currency)} (≈ ${formatRM(breakdown.finalTotalMYR)})`
    : formatRM(breakdown.finalTotal);

  const payerParticipant = bill.participants.find(
    (p) => p.id === bill.payer.participantId
  );
  const bankLineParts = [
    bill.payer.bankName.trim(),
    bill.payer.accountNumber.trim(),
  ].filter(Boolean);

  const lines: string[] = [];

  if (isMS) {
    lines.push(`Hai ${personName}! 👋`);
    lines.push('');
    lines.push(
      `Peringatan mesra untuk bahagian bil makan di *${title}*${datePart} 🍽️`
    );
    lines.push(`Jumlah bahagian: *${amountStr}*`);
  } else {
    lines.push(`Hi ${personName}! 👋`);
    lines.push('');
    lines.push(
      `Quick friendly reminder for your share at *${title}*${datePart} 🍽️`
    );
    lines.push(`Your share: *${amountStr}*`);
  }

  if (payerParticipant || bankLineParts.length > 0) {
    lines.push('');
    if (payerParticipant) {
      lines.push(
        isMS
          ? `🏦 *Bayar ke*: ${payerParticipant.name}`
          : `🏦 *Pay to*: ${payerParticipant.name}`
      );
    } else {
      lines.push(isMS ? `🏦 *Maklumat Akaun*:` : `🏦 *Account Details*:`);
    }
    if (bankLineParts.length > 0) {
      lines.push(bankLineParts.join(' - '));
    }
  }

  lines.push('');
  lines.push(
    isMS
      ? 'Boleh transfer bila-bila senang ya. Terima kasih! 🙏'
      : 'Feel free to transfer whenever convenient. Thank you! 🙏'
  );

  return lines.join('\n');
}
