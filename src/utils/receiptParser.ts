export interface ParsedReceiptItem {
  name: string;
  price: number;
  quantity: number;
}

export interface ParsedReceiptResult {
  items: ParsedReceiptItem[];
  detectedServiceChargeRate?: number;
  detectedSstRate?: number;
  detectedDiscount?: number;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseNumericAmount(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

const STANDALONE_PRICE_RE =
  /^(?:(?:RM|MYR)\s*([0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)|([0-9]{1,5}(?:,[0-9]{3})*\.[0-9]{1,2}))\s*(?:SR|ZRL|ZR|TX|T|\*)?$/i;

const STANDALONE_QTY_RE = /^([0-9]{1,2})\s*[x×]$/i;

const SERVICE_CHARGE_LINE_RE =
  /\b(?:service\s*charge|svc\.?\s*(?:charge|chg)|caj\s*perkhidmatan|s\.?\s*charge)\b/i;

const SST_LINE_RE =
  /\b(?:sst|service\s*tax|sales\s*(?:&|and)\s*service\s*tax|cukai\s*(?:jualan|perkhidmatan)|gov(?:t)?\.?\s*tax)\b/i;

const DISCOUNT_LINE_RE =
  /\b(?:discount|diskaun|voucher|baucar|promo(?:tion|code)?|rebate|rebat|potongan)\b|^less\b/i;

const NOISE_LINE_RE =
  /^(?:sub[\s-]*total|jumlah\s*kecil|total|grand\s*total|nett?\s*total|total\s*(?:due|payable|sales|amount|incl|excl)|amount\s*due|balance|jumlah(?:\s*besar)?|rounding(?:\s*adj(?:ustment)?)?|round\s*adj|pembundaran|cash|tunai|change|baki|paid|payment|bayaran|tendered|visa|mastercard|amex|card|debit|credit|duitnow|qr\s*pay|tng|grabpay|e-?wallet|receipt\s*(?:no|#)|invoice\s*(?:no|#)|order\s*(?:no|#)|table\s*(?:no|#)?|date|tarikh|time|masa|cashier|server|pax|gst\s*(?:reg|no)|sst\s*(?:reg|no)|tel|phone|thank\s*you|terima\s*kasih|please\s*come\s*again|item\s*count|total\s*items|qty\s+item|description\s+amount)\b/i;

const SEPARATOR_ONLY_RE = /^[\s\-_=*~•·.#:|/+]+$/;

const TRAILING_PRICE_RE =
  /(?:^|[\s\-–—.:•])(?:(RM|MYR)\s*)?([0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:SR|ZRL|ZR|TX|T|\*)?$/i;

const AT_UNIT_PRICE_RE =
  /@\s*(?:RM|MYR)?\s*([0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)(?:\s*(?:=|x|\s)\s*(?:RM|MYR)?\s*[0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)?\s*(?:SR|ZRL|ZR|TX|T|\*)?$/i;

const DISCOUNT_AMOUNT_RE =
  /(?:-\s*(?:RM|MYR)?\s*|(?:RM|MYR)\s*-?\s*|\(\s*(?:RM|MYR)?\s*-?\s*)([0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*\)?$/i;

const PERCENT_RE = /([0-9]+(?:\.[0-9]+)?)\s*%/;

function isMetadataOrNoiseLine(line: string): boolean {
  return (
    SERVICE_CHARGE_LINE_RE.test(line) ||
    SST_LINE_RE.test(line) ||
    DISCOUNT_LINE_RE.test(line) ||
    NOISE_LINE_RE.test(line)
  );
}

function cleanItemName(rawName: string): string {
  return rawName
    .replace(/^[\s•·*–—-]+/, '')
    .replace(/[\s.:•–—-]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuantityAndName(rawSegment: string): { quantity: number; name: string } {
  const segment = rawSegment.trim();

  // 1. Leading explicit quantity with x / × (e.g., "2x Teh Tarik", "2 x Nasi Lemak")
  const leadingXMatch = segment.match(/^([0-9]{1,2})\s*[x×]\s+(.+)$/i);
  if (leadingXMatch) {
    const qty = Number.parseInt(leadingXMatch[1], 10);
    if (qty > 0) {
      return { quantity: qty, name: cleanItemName(leadingXMatch[2]) };
    }
  }

  // 2. Trailing explicit quantity with x / × (e.g., "Teh Tarik x2", "Teh Tarik (2x)")
  const trailingXMatch = segment.match(/^(.+?)\s*\(?\s*(?:[x×]\s*([0-9]{1,2})|([0-9]{1,2})\s*[x×])\s*\)?$/i);
  if (trailingXMatch) {
    const qty = Number.parseInt(trailingXMatch[2] ?? trailingXMatch[3], 10);
    if (qty > 0) {
      return { quantity: qty, name: cleanItemName(trailingXMatch[1]) };
    }
  }

  // 3. Leading bare small integer (1-20), protecting common Malaysian item names like
  // "3 Layer Tea", "3 Rasa Siakap", "7 Up", "100 Plus", "2 in 1", "5 Spice", "4 Seasons"
  const leadingBareMatch = segment.match(
    /^([1-9]|1[0-9]|20)\s+(?!layer\b|rasa\b|up\b|plus\b|in\s*1\b|spice\b|seasons?\b|pcs?\b|pc\b|piece\b|pieces\b|pax\b)([A-Za-z].+)$/i
  );
  if (leadingBareMatch) {
    const qty = Number.parseInt(leadingBareMatch[1], 10);
    if (qty > 0) {
      return { quantity: qty, name: cleanItemName(leadingBareMatch[2]) };
    }
  }

  return { quantity: 1, name: cleanItemName(segment) };
}

/**
 * Parses pasted restaurant, cafe, GrabFood/Foodpanda, or manual shorthand text
 * into structured menu items and detected service charge / SST / discount metadata.
 *
 * Pricing rule for quantity > 1:
 * - If `@` is present (e.g. `2x Teh Tarik @ 5.50`), the price after `@` is ALWAYS treated as unit price.
 * - Otherwise, when `priceIsLineTotal` is `true`, the trailing price is divided by quantity to get unit price.
 * - When `priceIsLineTotal` is `false` (default, ideal for quick shorthand like `2x Teh Tarik 5.50`),
 *   the trailing price is used directly as the unit price.
 */
export function parseReceiptText(
  rawText: string,
  priceIsLineTotal = false
): ParsedReceiptResult {
  const result: ParsedReceiptResult = {
    items: [],
  };

  if (!rawText || !rawText.trim()) {
    return result;
  }

  const normalizedLines = rawText
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0 && !SEPARATOR_ONLY_RE.test(line));

  // Merge multi-line GrabFood / Foodpanda entries:
  // Pattern A: "2x" -> "Iced Latte" -> "RM 24.00"
  // Pattern B: "1x Iced Latte" -> "RM 12.00"
  const mergedLines: string[] = [];
  for (let i = 0; i < normalizedLines.length; i++) {
    const current = normalizedLines[i];
    const next = normalizedLines[i + 1];
    const nextNext = normalizedLines[i + 2];

    if (
      STANDALONE_QTY_RE.test(current) &&
      next &&
      !STANDALONE_PRICE_RE.test(next) &&
      !isMetadataOrNoiseLine(next) &&
      nextNext &&
      STANDALONE_PRICE_RE.test(nextNext)
    ) {
      mergedLines.push(`${current} ${next} ${nextNext}`);
      i += 2;
      continue;
    }

    if (
      next &&
      DISCOUNT_LINE_RE.test(current) &&
      !DISCOUNT_AMOUNT_RE.test(current) &&
      /^(?:-\s*(?:RM|MYR)?\s*|(?:RM|MYR)\s*-?\s*|\(\s*(?:RM|MYR)?\s*-?\s*)?[0-9]{1,5}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?\)?$/i.test(
        next
      )
    ) {
      mergedLines.push(`${current} ${next}`);
      i += 1;
      continue;
    }

    if (
      next &&
      STANDALONE_PRICE_RE.test(next) &&
      !STANDALONE_PRICE_RE.test(current) &&
      !AT_UNIT_PRICE_RE.test(current)
    ) {
      // Only merge if current line does not already end with a clear price
      const currentHasPrice =
        /(?:RM|MYR)\s*[0-9]+(?:\.[0-9]{1,2})?$/i.test(current) ||
        /\s[0-9]+\.[0-9]{2}$/.test(current);
      if (!currentHasPrice) {
        mergedLines.push(`${current} ${next}`);
        i += 1;
        continue;
      }
    }

    mergedLines.push(current);
  }

  let accumulatedDiscount = 0;
  let hasDiscount = false;

  for (const line of mergedLines) {
    // Skip standalone price-only lines that couldn't be paired
    if (STANDALONE_PRICE_RE.test(line)) {
      continue;
    }

    // 1. Detect Service Charge rate
    if (SERVICE_CHARGE_LINE_RE.test(line)) {
      const pctMatch = line.match(PERCENT_RE);
      if (pctMatch) {
        const rate = Number.parseFloat(pctMatch[1]);
        if (Number.isFinite(rate) && rate >= 0 && rate <= 50) {
          result.detectedServiceChargeRate = rate;
        }
      }
      continue;
    }

    // 2. Detect SST / Service Tax rate
    if (SST_LINE_RE.test(line)) {
      const pctMatch = line.match(PERCENT_RE);
      if (pctMatch) {
        const rate = Number.parseFloat(pctMatch[1]);
        if (Number.isFinite(rate) && rate >= 0 && rate <= 50) {
          result.detectedSstRate = rate;
        }
      }
      continue;
    }

    // 3. Detect Discount / Voucher / Promo flat RM amount
    if (DISCOUNT_LINE_RE.test(line)) {
      const discMatch = line.match(DISCOUNT_AMOUNT_RE);
      if (discMatch) {
        const amount = parseNumericAmount(discMatch[1]);
        if (amount !== null && amount > 0) {
          accumulatedDiscount += amount;
          hasDiscount = true;
        }
      } else {
        // Fallback: trailing decimal amount when line doesn't end with %
        const fallbackMatch = line.match(/(?:^|\s)([0-9]{1,5}(?:,[0-9]{3})*\.[0-9]{2})$/);
        if (fallbackMatch) {
          const amount = parseNumericAmount(fallbackMatch[1]);
          if (amount !== null && amount > 0) {
            accumulatedDiscount += amount;
            hasDiscount = true;
          }
        }
      }
      continue;
    }

    // 4. Skip receipt headers, totals, payment & rounding noise lines
    if (NOISE_LINE_RE.test(line)) {
      continue;
    }

    // Must contain at least one letter to be a valid menu item
    if (!/[A-Za-z]/.test(line)) {
      continue;
    }

    // 5. Parse explicit `@` unit-price format (e.g., "2x Teh Tarik @ 5.50" or "2x Teh Tarik @ RM5.50 = 11.00")
    const atMatch = line.match(AT_UNIT_PRICE_RE);
    if (atMatch && atMatch.index !== undefined) {
      const unitPrice = parseNumericAmount(atMatch[1]);
      const namePart = line.slice(0, atMatch.index).trim();
      const { quantity, name } = extractQuantityAndName(namePart);

      if (unitPrice !== null && unitPrice > 0 && name.length > 0 && !isMetadataOrNoiseLine(name)) {
        result.items.push({
          name,
          price: round2(unitPrice),
          quantity,
        });
      }
      continue;
    }

    // 6. Parse standard "Name [RM] Price" or "2x Name [RM] Price"
    const priceMatch = line.match(TRAILING_PRICE_RE);
    if (!priceMatch || priceMatch.index === undefined) {
      continue;
    }

    const hasCurrencyPrefix = Boolean(priceMatch[1]);
    const rawPriceStr = priceMatch[2];
    const hasDecimal = rawPriceStr.includes('.');

    // Require either an explicit RM/MYR prefix, a decimal, or a space before integer price
    // to prevent accidental matches inside names without prices (e.g. "Set Menu 1" only if clearly priced)
    const beforePrice = line.slice(0, priceMatch.index).trim();
    if (!beforePrice) {
      continue;
    }

    // If bare integer without RM/MYR and without decimal (e.g. "Table 4" or "Milo 3"),
    // allow only if >= 1 and preceded by whitespace; skip tiny menu set numbers like "Combo 1" if < 1
    const parsedPrice = parseNumericAmount(rawPriceStr);
    if (parsedPrice === null || parsedPrice <= 0) {
      continue;
    }
    if (!hasCurrencyPrefix && !hasDecimal && parsedPrice > 9999) {
      continue;
    }

    const { quantity, name } = extractQuantityAndName(beforePrice);
    if (!name || !/[A-Za-z]/.test(name) || isMetadataOrNoiseLine(name)) {
      continue;
    }

    const unitPrice =
      priceIsLineTotal && quantity > 1 ? round2(parsedPrice / quantity) : round2(parsedPrice);

    if (unitPrice > 0) {
      result.items.push({
        name,
        price: unitPrice,
        quantity,
      });
    }
  }

  if (hasDiscount && accumulatedDiscount > 0) {
    result.detectedDiscount = round2(accumulatedDiscount);
  }

  return result;
}
