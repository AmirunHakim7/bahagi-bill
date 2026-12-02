import type { Bill, BillSummary, Language, Theme } from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  formatExchangeRate,
  formatRM,
  getChipPalette,
  getInitials,
} from './format';

const MAX_DATA_URL_CHARS = 105_000; // ~78 KB binary payload to stay localStorage-friendly

const SANS_FONT =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MONO_FONT =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded image File (e.g. DuitNow QR screenshot) to a compact
 * data URL resized within `maxDimension` px and targeting under ~80KB so
 * localStorage quota is never exhausted.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 420
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const origWidth = img.naturalWidth || img.width;
    const origHeight = img.naturalHeight || img.height;

    if (origWidth <= 0 || origHeight <= 0) {
      throw new Error('Invalid image dimensions');
    }

    const scale = Math.min(1, maxDimension / Math.max(origWidth, origHeight));
    const targetWidth = Math.max(1, Math.round(origWidth * scale));
    const targetHeight = Math.max(1, Math.round(origHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    // White background guarantees QR codes with transparent PNG backgrounds remain scannable
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Prefer lossless PNG when compact (crispest edges for QR codes)
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= MAX_DATA_URL_CHARS) {
      return pngUrl;
    }

    // Otherwise step down JPEG quality until compact enough
    const qualities = [0.85, 0.72, 0.6, 0.48];
    let bestUrl = canvas.toDataURL('image/jpeg', 0.85);
    for (const q of qualities) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      bestUrl = candidate;
      if (candidate.length <= MAX_DATA_URL_CHARS) {
        return candidate;
      }
    }

    return bestUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTopRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = text.slice(0, mid) + ellipsis;
    if (ctx.measureText(candidate).width <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return text.slice(0, Math.max(0, low)) + ellipsis;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          lines[maxLines - 1] = truncateText(
            ctx,
            `${lines[maxLines - 1]} ${word}`,
            maxWidth
          );
          return lines;
        }
        current = word;
      } else {
        lines.push(truncateText(ctx, word, maxWidth));
        if (lines.length === maxLines) return lines;
        current = '';
      }
    }
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(truncateText(ctx, current, maxWidth));
    } else {
      lines[maxLines - 1] = truncateText(
        ctx,
        `${lines[maxLines - 1]} ${current}`,
        maxWidth
      );
    }
  }

  return lines;
}

interface CardPalette {
  outerBg: string;
  cardBg: string;
  cardBorder: string;
  surfaceBg: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  emeraldText: string;
  emeraldSoftBg: string;
  emeraldBorder: string;
  paidBg: string;
  paidText: string;
  discountText: string;
}

function getCardPalette(theme: Theme): CardPalette {
  if (theme === 'dark') {
    return {
      outerBg: '#090F1D',
      cardBg: '#111827',
      cardBorder: '#1F2937',
      surfaceBg: '#182235',
      divider: '#2D3A4F',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      emeraldText: '#34D399',
      emeraldSoftBg: 'rgba(16, 185, 129, 0.14)',
      emeraldBorder: 'rgba(16, 185, 129, 0.35)',
      paidBg: 'rgba(16, 185, 129, 0.2)',
      paidText: '#34D399',
      discountText: '#FB7185',
    };
  }
  return {
    outerBg: '#EEF2F6',
    cardBg: '#FFFFFF',
    cardBorder: '#E2E8F0',
    surfaceBg: '#F8FAFC',
    divider: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#64748B',
    emeraldText: '#059669',
    emeraldSoftBg: '#ECFDF5',
    emeraldBorder: '#A7F3D0',
    paidBg: '#DCFCE7',
    paidText: '#15803D',
    discountText: '#E11D48',
  };
}

function drawDashedTicketDivider(
  ctx: CanvasRenderingContext2D,
  cardX: number,
  cardW: number,
  y: number,
  palette: CardPalette
): void {
  const notchRadius = 9;

  ctx.save();
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(cardX + 16, y);
  ctx.lineTo(cardX + cardW - 16, y);
  ctx.stroke();
  ctx.restore();

  // Left & right ticket punch notches
  ctx.save();
  ctx.fillStyle = palette.outerBg;
  ctx.beginPath();
  ctx.arc(cardX, y, notchRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, y, notchRadius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle border arc inside card for each notch
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cardX, y, notchRadius, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cardX + cardW, y, notchRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders a crisp high-DPI (2x, 840px wide) Malaysian fintech thermal-receipt PNG canvas
 * complete with participant shares, tax/discount breakdown, payer details, and optional DuitNow QR.
 */
export async function renderReceiptCardToCanvas(
  bill: Bill,
  summary: BillSummary,
  lang: Language,
  theme: Theme
): Promise<HTMLCanvasElement> {
  const isMS = lang === 'ms';
  const isEqual = (bill.splitMode ?? 'itemized') === 'equal';
  const { currency, isForeignCurrency } = summary;
  const fmt = (amount: number, showPlus = false) =>
    formatCurrency(amount, currency, showPlus);
  const palette = getCardPalette(theme);

  const SCALE = 2;
  const LOGICAL_WIDTH = 420;
  const OUTER_PAD = 14;
  const CARD_X = OUTER_PAD;
  const CARD_W = LOGICAL_WIDTH - OUTER_PAD * 2;
  const INNER_PAD = 22;
  const CONTENT_W = CARD_W - INNER_PAD * 2;

  const title = bill.title.trim() || (isMS ? 'Makan Bersama' : 'Group Meal');
  const dateStr = formatDisplayDate(bill.date, lang);

  // Determine participant rows to show
  const activeBreakdowns = summary.personBreakdowns.filter(
    (b) => b.finalTotal > 0 || b.items.length > 0
  );
  const displayBreakdowns =
    activeBreakdowns.length > 0 ? activeBreakdowns : summary.personBreakdowns;

  // Smart Settle vs Single Payer section
  const hasSmartSettle = Boolean(
    bill.multiPayerEnabled && summary.settlements.length > 0
  );

  // Preload QR image safely if present and in single-payer mode
  let qrImg: HTMLImageElement | null = null;
  if (!bill.multiPayerEnabled && bill.payer.qrCodeDataUrl) {
    try {
      qrImg = await loadImage(bill.payer.qrCodeDataUrl);
    } catch {
      qrImg = null;
    }
  }

  // Measure title wrap lines with a scratch context
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  let titleLines: string[] = [title];
  if (measureCtx) {
    measureCtx.font = `700 20px ${SANS_FONT}`;
    titleLines = wrapLines(measureCtx, title, CONTENT_W, 2);
  }

  // Build totals rows list
  interface TotalRow {
    label: string;
    value: string;
    isDiscount?: boolean;
  }
  const totalRows: TotalRow[] = [
    {
      label: isMS ? 'Subtotal Makanan' : 'Food Subtotal',
      value: fmt(summary.foodSubtotal),
    },
  ];
  if (bill.tax.discountEnabled && summary.discountAmount > 0) {
    const discSuffix =
      bill.tax.discountType === 'percent' ? ` (${bill.tax.discountValue}%)` : '';
    totalRows.push({
      label: `${isMS ? 'Diskaun' : 'Discount'}${discSuffix}`,
      value: `-${fmt(summary.discountAmount)}`,
      isDiscount: true,
    });
  }
  if (bill.tax.serviceChargeEnabled && summary.serviceChargeAmount > 0) {
    totalRows.push({
      label: `Service Charge (${bill.tax.serviceChargeRate}%)`,
      value: fmt(summary.serviceChargeAmount),
    });
  }
  if (bill.tax.sstEnabled && summary.sstAmount > 0) {
    totalRows.push({
      label: `SST (${bill.tax.sstRate}%)`,
      value: fmt(summary.sstAmount),
    });
  }
  if (Math.abs(summary.roundingAdjustment) >= 0.005) {
    totalRows.push({
      label: isMS ? 'Pembundaran' : 'Rounding',
      value: fmt(summary.roundingAdjustment, true),
    });
  }

  // Payer section presence
  const payerParticipant = bill.participants.find(
    (p) => p.id === bill.payer.participantId
  );
  const bankName = bill.payer.bankName.trim();
  const accountNumber = bill.payer.accountNumber.trim();
  const hasPayerSection =
    !bill.multiPayerEnabled &&
    Boolean(payerParticipant || bankName || accountNumber || qrImg);

  // Calculate exact dynamic height
  const hasHeaderPills = isEqual || isForeignCurrency;
  const headerH = 74 + titleLines.length * 25 + (hasHeaderPills ? 24 : 0);
  const sectionLabelH = 34;
  const personRowH = isForeignCurrency ? 48 : 44;
  const peopleSectionH =
    displayBreakdowns.length > 0
      ? sectionLabelH + displayBreakdowns.length * personRowH + 10
      : sectionLabelH + 36;
  const dividerSpace = 26;
  const totalsRowsH = totalRows.length * 24 + 10;
  const grandTotalBoxH = isForeignCurrency ? 74 : 60;
  const totalsSectionH = totalsRowsH + grandTotalBoxH + 16;

  const settlementRowH = isForeignCurrency ? 38 : 30;
  let bottomSectionH = 0;
  if (hasSmartSettle) {
    bottomSectionH += dividerSpace;
    bottomSectionH += 26; // Section label
    bottomSectionH += summary.settlements.length * settlementRowH;
    bottomSectionH += 14;
  } else if (hasPayerSection) {
    bottomSectionH += dividerSpace;
    if (payerParticipant) bottomSectionH += 22;
    if (bankName) bottomSectionH += 20;
    if (accountNumber) bottomSectionH += 22;
    if (qrImg) bottomSectionH += 196; // QR white box (164) + caption + padding
    bottomSectionH += 14;
  }

  const footerH = 42;
  const cardH =
    headerH + peopleSectionH + dividerSpace + totalsSectionH + bottomSectionH + footerH;
  const logicalHeight = cardH + OUTER_PAD * 2;

  const canvas = document.createElement('canvas');
  canvas.width = LOGICAL_WIDTH * SCALE;
  canvas.height = Math.ceil(logicalHeight) * SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'middle';

  // 1. Outer background
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, logicalHeight);

  // 2. Main card container with subtle shadow
  ctx.save();
  ctx.shadowColor = theme === 'dark' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRectPath(ctx, CARD_X, OUTER_PAD, CARD_W, cardH, 20);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.restore();

  // Card border
  drawRoundedRectPath(ctx, CARD_X, OUTER_PAD, CARD_W, cardH, 20);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 3. Header gradient banner
  const cardTop = OUTER_PAD;
  ctx.save();
  drawTopRoundedRectPath(ctx, CARD_X, cardTop, CARD_W, headerH, 20);
  const grad = ctx.createLinearGradient(CARD_X, cardTop, CARD_X + CARD_W, cardTop + headerH);
  grad.addColorStop(0, '#047857');
  grad.addColorStop(0.55, '#059669');
  grad.addColorStop(1, '#0D9488');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Decorative subtle circles in header
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(CARD_X + CARD_W - 22, cardTop + 18, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CARD_X + CARD_W - 76, cardTop + headerH + 8, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header Badge: "BAHAGI BIL"
  let cursorY = cardTop + 26;
  const badgeText = 'BAHAGI BIL';
  ctx.font = `700 10px ${SANS_FONT}`;
  const badgeW = ctx.measureText(badgeText).width + 18;
  drawRoundedRectPath(ctx, CARD_X + INNER_PAD, cursorY - 10, badgeW, 20, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText(badgeText, CARD_X + INNER_PAD + 9, cursorY + 0.5);

  // Date on right side of top header row
  if (dateStr) {
    ctx.font = `500 11.5px ${SANS_FONT}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.textAlign = 'right';
    ctx.fillText(dateStr, CARD_X + CARD_W - INNER_PAD, cursorY + 0.5);
  }

  // Shop name
  cursorY += 28;
  ctx.font = `700 20px ${SANS_FONT}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  for (const line of titleLines) {
    ctx.fillText(line, CARD_X + INNER_PAD, cursorY);
    cursorY += 25;
  }

  // Header mode pills (Equal split and/or Travel currency)
  if (hasHeaderPills) {
    let pillX = CARD_X + INNER_PAD;
    ctx.font = `600 10.5px ${SANS_FONT}`;
    ctx.textAlign = 'left';

    if (isEqual) {
      const pillLabel = isMS ? 'Bahagi Sama Rata' : 'Equal Split';
      const pillW = ctx.measureText(pillLabel).width + 16;
      drawRoundedRectPath(ctx, pillX, cursorY - 6, pillW, 20, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#ECFDF5';
      ctx.fillText(pillLabel, pillX + 8, cursorY + 4.5);
      pillX += pillW + 8;
    }

    if (isForeignCurrency) {
      const curPillLabel = `${currency.code} → MYR`;
      const curPillW = ctx.measureText(curPillLabel).width + 16;
      drawRoundedRectPath(ctx, pillX, cursorY - 6, curPillW, 20, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fill();
      ctx.fillStyle = '#ECFDF5';
      ctx.fillText(curPillLabel, pillX + 8, cursorY + 4.5);
    }
  }

  // 4. Per-person Breakdown section
  cursorY = cardTop + headerH + 18;
  ctx.font = `700 11px ${SANS_FONT}`;
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = 'left';
  ctx.fillText(
    (isMS ? 'PECAHAN MENGIKUT AHLI' : 'PER-PERSON BREAKDOWN'),
    CARD_X + INNER_PAD,
    cursorY
  );

  // Paid progress badge on right
  if (summary.activeParticipantsCount > 0) {
    const progressText = `${summary.paidCount}/${summary.activeParticipantsCount} ${
      isMS ? 'bayar' : 'paid'
    }`;
    ctx.font = `600 11px ${SANS_FONT}`;
    ctx.fillStyle = palette.emeraldText;
    ctx.textAlign = 'right';
    ctx.fillText(progressText, CARD_X + CARD_W - INNER_PAD, cursorY);
  }

  cursorY += 24;

  if (displayBreakdowns.length === 0) {
    ctx.font = `500 13px ${SANS_FONT}`;
    ctx.fillStyle = palette.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(
      isMS ? 'Tiada ahli ditetapkan lagi' : 'No diners assigned yet',
      CARD_X + CARD_W / 2,
      cursorY + 10
    );
    cursorY += 36;
  } else {
    for (const breakdown of displayBreakdowns) {
      const rowCenterY = cursorY + 14;
      const chip = getChipPalette(breakdown.participant.colorIndex);
      const avatarX = CARD_X + INNER_PAD + 14;

      // Avatar circle
      ctx.beginPath();
      ctx.arc(avatarX, rowCenterY, 14, 0, Math.PI * 2);
      ctx.fillStyle = chip.hex;
      ctx.fill();

      // Avatar initials
      ctx.font = `700 11px ${SANS_FONT}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(getInitials(breakdown.participant.name), avatarX, rowCenterY + 0.5);

      // Right-aligned amount (measure first so name never overlaps)
      const amountStr = fmt(breakdown.finalTotal);
      ctx.font = `700 14px ${MONO_FONT}`;
      let amountW = ctx.measureText(amountStr).width;
      const myrSubStr = isForeignCurrency ? `≈ ${formatRM(breakdown.finalTotalMYR)}` : '';
      if (isForeignCurrency) {
        ctx.font = `500 10.5px ${MONO_FONT}`;
        amountW = Math.max(amountW, ctx.measureText(myrSubStr).width);
      }

      ctx.font = `700 14px ${MONO_FONT}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = 'right';
      ctx.fillText(
        amountStr,
        CARD_X + CARD_W - INNER_PAD,
        isForeignCurrency ? rowCenterY - 6 : rowCenterY
      );

      if (isForeignCurrency) {
        ctx.font = `500 10.5px ${MONO_FONT}`;
        ctx.fillStyle = palette.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(myrSubStr, CARD_X + CARD_W - INNER_PAD, rowCenterY + 10);
      }

      // Name + Paid badge
      const nameStartX = CARD_X + INNER_PAD + 38;
      const paidBadgeW = breakdown.participant.paid ? 22 : 0;
      const maxNameW = Math.max(
        60,
        CARD_X + CARD_W - INNER_PAD - amountW - 14 - nameStartX - paidBadgeW
      );

      ctx.font = `600 14px ${SANS_FONT}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = 'left';
      const displayName = truncateText(ctx, breakdown.participant.name, maxNameW);
      const hasSubline = !isEqual && breakdown.items.length > 0;
      const nameY = hasSubline ? rowCenterY - 6 : rowCenterY;
      ctx.fillText(displayName, nameStartX, nameY);

      if (breakdown.participant.paid) {
        const nameW = ctx.measureText(displayName).width;
        const badgeCenterX = nameStartX + nameW + 12;
        ctx.beginPath();
        ctx.arc(badgeCenterX, nameY, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = palette.paidBg;
        ctx.fill();

        // Checkmark stroke
        ctx.strokeStyle = palette.paidText;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(badgeCenterX - 3.2, nameY + 0.2);
        ctx.lineTo(badgeCenterX - 0.8, nameY + 2.6);
        ctx.lineTo(badgeCenterX + 3.4, nameY - 2.4);
        ctx.stroke();
      }

      if (hasSubline) {
        ctx.font = `500 11px ${SANS_FONT}`;
        ctx.fillStyle = palette.textMuted;
        ctx.textAlign = 'left';
        const baseSubtext = `${breakdown.items.length} ${
          isMS ? 'item' : breakdown.items.length === 1 ? 'item' : 'items'
        }`;
        const sponsorSuffix =
          breakdown.sponsoredCount > 0
            ? ` • ${isMS ? 'Belanja' : 'Treat'} ×${breakdown.sponsoredCount}`
            : '';
        ctx.fillText(`${baseSubtext}${sponsorSuffix}`, nameStartX, rowCenterY + 10);
      }

      cursorY += personRowH;
    }
    cursorY += 4;
  }

  // 5. Dashed Ticket Divider
  const divider1Y = cursorY + dividerSpace / 2;
  drawDashedTicketDivider(ctx, CARD_X, CARD_W, divider1Y, palette);
  cursorY = divider1Y + dividerSpace / 2 + 4;

  // 6. Totals Section
  for (const row of totalRows) {
    ctx.font = `500 12.5px ${SANS_FONT}`;
    ctx.fillStyle = palette.textSecondary;
    ctx.textAlign = 'left';
    ctx.fillText(row.label, CARD_X + INNER_PAD, cursorY);

    ctx.font = `600 12.5px ${MONO_FONT}`;
    ctx.fillStyle = row.isDiscount ? palette.discountText : palette.textPrimary;
    ctx.textAlign = 'right';
    ctx.fillText(row.value, CARD_X + CARD_W - INNER_PAD, cursorY);

    cursorY += 24;
  }

  cursorY += 6;

  // Highlighted Grand Total Box
  drawRoundedRectPath(ctx, CARD_X + INNER_PAD, cursorY, CONTENT_W, grandTotalBoxH, 14);
  ctx.fillStyle = palette.emeraldSoftBg;
  ctx.fill();
  ctx.strokeStyle = palette.emeraldBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const gtCenterY = cursorY + grandTotalBoxH / 2;
  ctx.font = `700 13.5px ${SANS_FONT}`;
  ctx.fillStyle = palette.emeraldText;
  ctx.textAlign = 'left';
  ctx.fillText(
    isMS ? 'Jumlah Besar' : 'Grand Total',
    CARD_X + INNER_PAD + 16,
    isForeignCurrency ? gtCenterY - 10 : gtCenterY
  );

  if (isForeignCurrency) {
    ctx.font = `500 10.5px ${MONO_FONT}`;
    ctx.fillStyle = palette.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText(
      `1 ${currency.code} = RM ${formatExchangeRate(currency.rateToMYR)}`,
      CARD_X + INNER_PAD + 16,
      gtCenterY + 11
    );
  }

  ctx.font = `800 20px ${MONO_FONT}`;
  ctx.fillStyle = palette.emeraldText;
  ctx.textAlign = 'right';
  ctx.fillText(
    fmt(summary.grandTotal),
    CARD_X + CARD_W - INNER_PAD - 16,
    isForeignCurrency ? gtCenterY - 9 : gtCenterY + 0.5
  );

  if (isForeignCurrency) {
    ctx.font = `700 12px ${MONO_FONT}`;
    ctx.fillStyle = palette.textSecondary;
    ctx.textAlign = 'right';
    ctx.fillText(
      `≈ ${formatRM(summary.grandTotalMYR)}`,
      CARD_X + CARD_W - INNER_PAD - 16,
      gtCenterY + 13
    );
  }

  cursorY += grandTotalBoxH + 14;

  // 7. Multi-Payer Smart Settle OR Single Payer Info & DuitNow QR Section
  if (hasSmartSettle) {
    const divider2Y = cursorY + dividerSpace / 2;
    drawDashedTicketDivider(ctx, CARD_X, CARD_W, divider2Y, palette);
    cursorY = divider2Y + dividerSpace / 2 + 6;

    ctx.font = `700 11px ${SANS_FONT}`;
    ctx.fillStyle = palette.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText(
      isMS ? 'PELAN BAYARAN (SMART SETTLE)' : 'SETTLEMENT PLAN (SMART SETTLE)',
      CARD_X + INNER_PAD,
      cursorY
    );
    cursorY += 22;

    for (const transfer of summary.settlements) {
      const rowMidY = cursorY + (settlementRowH - 6) / 2;
      const trAmtStr = fmt(transfer.amount);
      const trMyrStr = isForeignCurrency ? `≈ ${formatRM(transfer.amountMYR)}` : '';

      ctx.font = `700 13px ${MONO_FONT}`;
      let trAmtW = ctx.measureText(trAmtStr).width;
      if (isForeignCurrency) {
        ctx.font = `500 10px ${MONO_FONT}`;
        trAmtW = Math.max(trAmtW, ctx.measureText(trMyrStr).width);
      }

      ctx.font = `700 13px ${MONO_FONT}`;
      ctx.fillStyle = palette.emeraldText;
      ctx.textAlign = 'right';
      ctx.fillText(
        trAmtStr,
        CARD_X + CARD_W - INNER_PAD,
        isForeignCurrency ? rowMidY - 6 : rowMidY
      );

      if (isForeignCurrency) {
        ctx.font = `500 10px ${MONO_FONT}`;
        ctx.fillStyle = palette.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(trMyrStr, CARD_X + CARD_W - INNER_PAD, rowMidY + 8);
      }

      const maxLabelW = Math.max(80, CONTENT_W - trAmtW - 14);
      ctx.font = `600 12.5px ${SANS_FONT}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = 'left';
      const flowLabel = truncateText(
        ctx,
        `${transfer.fromName} → ${transfer.toName}`,
        maxLabelW
      );
      ctx.fillText(flowLabel, CARD_X + INNER_PAD, rowMidY);

      cursorY += settlementRowH;
    }
  } else if (hasPayerSection) {
    const divider2Y = cursorY + dividerSpace / 2;
    drawDashedTicketDivider(ctx, CARD_X, CARD_W, divider2Y, palette);
    cursorY = divider2Y + dividerSpace / 2 + 6;

    if (payerParticipant) {
      ctx.font = `600 12px ${SANS_FONT}`;
      ctx.fillStyle = palette.textMuted;
      ctx.textAlign = 'center';
      ctx.fillText(
        `${isMS ? 'Bayar ke' : 'Pay to'}: ${payerParticipant.name}`,
        CARD_X + CARD_W / 2,
        cursorY
      );
      cursorY += 22;
    }

    if (bankName) {
      ctx.font = `700 13.5px ${SANS_FONT}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.textAlign = 'center';
      ctx.fillText(bankName, CARD_X + CARD_W / 2, cursorY);
      cursorY += 20;
    }

    if (accountNumber) {
      ctx.font = `700 14.5px ${MONO_FONT}`;
      ctx.fillStyle = palette.emeraldText;
      ctx.textAlign = 'center';
      ctx.fillText(accountNumber, CARD_X + CARD_W / 2, cursorY);
      cursorY += 22;
    }

    if (qrImg) {
      cursorY += 6;
      const qrBoxSize = 160;
      const qrPad = 10;
      const qrBoxX = CARD_X + (CARD_W - qrBoxSize) / 2;
      const qrBoxY = cursorY;

      // Crisp white rounded container so QR scanners read effortlessly even in Dark Mode
      drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Fit image aspect-ratio safely inside white QR box
      const innerSize = qrBoxSize - qrPad * 2;
      const imgAspect =
        (qrImg.naturalWidth || qrImg.width) /
        Math.max(1, qrImg.naturalHeight || qrImg.height);
      let drawW = innerSize;
      let drawH = innerSize;
      if (imgAspect > 1) {
        drawH = innerSize / imgAspect;
      } else if (imgAspect < 1) {
        drawW = innerSize * imgAspect;
      }
      const drawX = qrBoxX + (qrBoxSize - drawW) / 2;
      const drawY = qrBoxY + (qrBoxSize - drawH) / 2;

      ctx.drawImage(qrImg, drawX, drawY, drawW, drawH);

      cursorY += qrBoxSize + 16;
      ctx.font = `600 11px ${SANS_FONT}`;
      ctx.fillStyle = palette.textMuted;
      ctx.textAlign = 'center';
      ctx.fillText('DuitNow QR', CARD_X + CARD_W / 2, cursorY);
      cursorY += 14;
    }
  }

  // 8. Footer Watermark
  const footerY = cardTop + cardH - footerH / 2;
  ctx.font = `500 10.5px ${SANS_FONT}`;
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = 'center';
  ctx.fillText(
    isMS ? 'Dijana dengan Bahagi Bil' : 'Generated with Bahagi Bil',
    CARD_X + CARD_W / 2,
    footerY
  );

  return canvas;
}

export async function generateReceiptCardDataUrl(
  bill: Bill,
  summary: BillSummary,
  lang: Language,
  theme: Theme
): Promise<string> {
  const canvas = await renderReceiptCardToCanvas(bill, summary, lang, theme);
  return canvas.toDataURL('image/png');
}

export async function generateReceiptCardBlob(
  bill: Bill,
  summary: BillSummary,
  lang: Language,
  theme: Theme
): Promise<Blob> {
  const canvas = await renderReceiptCardToCanvas(bill, summary, lang, theme);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to generate PNG blob'));
      }
    }, 'image/png');
  });
}
