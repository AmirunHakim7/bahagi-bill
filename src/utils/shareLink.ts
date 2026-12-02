import type { Bill, CurrencyConfig, MenuItem, Participant } from '../types';
import { generateId, getTodayISO } from './format';

interface CompactItem {
  n: string;
  p: number;
  q?: number;
  a?: number[];
  s?: Record<string, number>;
  sp?: number;
}

interface CompactTax {
  sc?: number;
  st?: number;
  dt?: 'f' | 'p';
  dv?: number;
  r?: number;
}

interface CompactPayer {
  i?: number;
  b?: string;
  a?: string;
}

interface CompactBillPayload {
  v: 1;
  t?: string;
  d?: string;
  m?: 'e';
  eb?: number;
  p: [string, number, 0 | 1][];
  i?: CompactItem[];
  tx?: CompactTax;
  py?: CompactPayer;
  cur?: [string, string, number];
  mp?: 1;
  pm?: Record<string, number>;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
    for (let i = 0; i < slice.length; i++) {
      binary += String.fromCharCode(slice[i]);
    }
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readStreamToBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      totalLength += value.byteLength;
    }
  }

  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

async function compressDeflateRaw(rawBytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const input = new Uint8Array(rawBytes);
    const writePromise = writer.write(input).then(() => writer.close());
    const [compressed] = await Promise.all([
      readStreamToBytes(cs.readable),
      writePromise,
    ]);
    return compressed;
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(compressedBytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const input = new Uint8Array(compressedBytes);
    const writePromise = writer.write(input).then(() => writer.close());
    const [decompressed] = await Promise.all([
      readStreamToBytes(ds.readable),
      writePromise,
    ]);
    return decompressed;
  } catch {
    return null;
  }
}

function buildCompactPayload(bill: Bill): CompactBillPayload {
  const participantIndexMap = new Map<string, number>();
  const compactParticipants: [string, number, 0 | 1][] = bill.participants.map((p, idx) => {
    participantIndexMap.set(p.id, idx);
    return [p.name, p.colorIndex, p.paid ? 1 : 0];
  });

  const payload: CompactBillPayload = {
    v: 1,
    p: compactParticipants,
  };

  const trimmedTitle = bill.title.trim();
  if (trimmedTitle) {
    payload.t = trimmedTitle;
  }
  if (bill.date.trim()) {
    payload.d = bill.date.trim();
  }
  if (bill.splitMode === 'equal') {
    payload.m = 'e';
    if (typeof bill.equalBaseAmount === 'number' && bill.equalBaseAmount > 0) {
      payload.eb = bill.equalBaseAmount;
    }
  }

  if (bill.items.length > 0) {
    payload.i = bill.items.map((item) => {
      const compact: CompactItem = {
        n: item.name,
        p: item.price,
      };
      if (item.quantity !== 1) {
        compact.q = item.quantity;
      }
      const assignedIndices = item.assignedTo
        .map((pid) => participantIndexMap.get(pid))
        .filter((idx): idx is number => idx !== undefined);
      if (assignedIndices.length > 0) {
        compact.a = assignedIndices;
      }
      if (item.shares) {
        const compactShares: Record<string, number> = {};
        for (const [pid, weight] of Object.entries(item.shares)) {
          const pIdx = participantIndexMap.get(pid);
          if (pIdx !== undefined && typeof weight === 'number' && Number.isFinite(weight) && weight !== 1) {
            compactShares[String(pIdx)] = weight;
          }
        }
        if (Object.keys(compactShares).length > 0) {
          compact.s = compactShares;
        }
      }
      if (item.sponsoredBy) {
        const spIdx = participantIndexMap.get(item.sponsoredBy);
        if (spIdx !== undefined) {
          compact.sp = spIdx;
        }
      }
      return compact;
    });
  }

  const compactTax: CompactTax = {};
  if (bill.tax.serviceChargeEnabled && bill.tax.serviceChargeRate > 0) {
    compactTax.sc = bill.tax.serviceChargeRate;
  }
  if (bill.tax.sstEnabled && bill.tax.sstRate > 0) {
    compactTax.st = bill.tax.sstRate;
  }
  if (bill.tax.discountEnabled && bill.tax.discountValue > 0) {
    compactTax.dt = bill.tax.discountType === 'percent' ? 'p' : 'f';
    compactTax.dv = bill.tax.discountValue;
  }
  if (Math.abs(bill.tax.roundingAdjustment) >= 0.005) {
    compactTax.r = bill.tax.roundingAdjustment;
  }
  if (Object.keys(compactTax).length > 0) {
    payload.tx = compactTax;
  }

  // Strip qrCodeDataUrl completely (too large for URL hashes)
  const compactPayer: CompactPayer = {};
  if (bill.payer.participantId) {
    const payerIdx = participantIndexMap.get(bill.payer.participantId);
    if (payerIdx !== undefined) {
      compactPayer.i = payerIdx;
    }
  }
  const bankName = bill.payer.bankName.trim();
  const accountNumber = bill.payer.accountNumber.trim();
  if (bankName) compactPayer.b = bankName;
  if (accountNumber) compactPayer.a = accountNumber;
  if (Object.keys(compactPayer).length > 0) {
    payload.py = compactPayer;
  }

  if (
    bill.currency &&
    bill.currency.code.trim().toUpperCase() !== 'MYR' &&
    bill.currency.rateToMYR > 0
  ) {
    payload.cur = [
      bill.currency.code.trim().toUpperCase(),
      bill.currency.symbol.trim() || bill.currency.code.trim().toUpperCase(),
      bill.currency.rateToMYR,
    ];
  }

  if (bill.multiPayerEnabled) {
    payload.mp = 1;
    if (bill.payments) {
      const compactPayments: Record<string, number> = {};
      for (const [pid, amount] of Object.entries(bill.payments)) {
        const pIdx = participantIndexMap.get(pid);
        if (pIdx !== undefined && typeof amount === 'number' && Number.isFinite(amount) && amount > 0) {
          compactPayments[String(pIdx)] = amount;
        }
      }
      if (Object.keys(compactPayments).length > 0) {
        payload.pm = compactPayments;
      }
    }
  }

  return payload;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function reconstructBillFromPayload(raw: unknown): Bill | null {
  if (!isPlainRecord(raw)) return null;
  if (raw.v !== 1) return null;
  if (!Array.isArray(raw.p)) return null;

  const participants: Participant[] = [];
  for (let idx = 0; idx < raw.p.length; idx++) {
    const entry = raw.p[idx];
    if (!Array.isArray(entry) || entry.length < 2) return null;
    const [name, colorIndex, paidFlag] = entry;
    if (typeof name !== 'string') return null;
    const safeColor =
      typeof colorIndex === 'number' && Number.isFinite(colorIndex)
        ? Math.max(0, Math.floor(colorIndex))
        : idx;
    participants.push({
      id: generateId(),
      name: name.slice(0, 80),
      colorIndex: safeColor,
      paid: paidFlag === 1,
    });
  }

  const getParticipantIdByIdx = (idx: unknown): string | undefined => {
    if (typeof idx !== 'number' || !Number.isInteger(idx)) return undefined;
    return participants[idx]?.id;
  };

  const items: MenuItem[] = [];
  if (raw.i !== undefined) {
    if (!Array.isArray(raw.i)) return null;
    for (const rawItem of raw.i) {
      if (!isPlainRecord(rawItem)) return null;
      if (typeof rawItem.n !== 'string' || !isFiniteNonNegative(rawItem.p)) {
        return null;
      }
      const quantity =
        rawItem.q === undefined
          ? 1
          : isFiniteNonNegative(rawItem.q) && rawItem.q > 0
            ? rawItem.q
            : 1;

      const assignedTo: string[] = [];
      if (Array.isArray(rawItem.a)) {
        for (const aIdx of rawItem.a) {
          const pid = getParticipantIdByIdx(aIdx);
          if (pid && !assignedTo.includes(pid)) {
            assignedTo.push(pid);
          }
        }
      }

      let shares: Record<string, number> | undefined;
      if (isPlainRecord(rawItem.s)) {
        const nextShares: Record<string, number> = {};
        for (const [k, v] of Object.entries(rawItem.s)) {
          const idxNum = Number.parseInt(k, 10);
          const pid = getParticipantIdByIdx(idxNum);
          if (pid && typeof v === 'number' && Number.isFinite(v) && v >= 0.5) {
            nextShares[pid] = v;
          }
        }
        if (Object.keys(nextShares).length > 0) {
          shares = nextShares;
        }
      }

      const sponsoredBy = getParticipantIdByIdx(rawItem.sp);

      items.push({
        id: generateId(),
        name: rawItem.n.slice(0, 120),
        price: rawItem.p,
        quantity,
        assignedTo,
        ...(shares ? { shares } : {}),
        ...(sponsoredBy ? { sponsoredBy } : {}),
      });
    }
  }

  const rawTx = isPlainRecord(raw.tx) ? raw.tx : {};
  const scRate = isFiniteNonNegative(rawTx.sc) ? rawTx.sc : 0;
  const sstRate = isFiniteNonNegative(rawTx.st) ? rawTx.st : 0;
  const discountValue = isFiniteNonNegative(rawTx.dv) ? rawTx.dv : 0;
  const discountType = rawTx.dt === 'p' ? 'percent' : 'flat';
  const roundingAdjustment =
    typeof rawTx.r === 'number' && Number.isFinite(rawTx.r) ? rawTx.r : 0;

  const rawPayer = isPlainRecord(raw.py) ? raw.py : {};
  const payerParticipantId = getParticipantIdByIdx(rawPayer.i) ?? null;
  const bankName = typeof rawPayer.b === 'string' ? rawPayer.b.slice(0, 80) : '';
  const accountNumber = typeof rawPayer.a === 'string' ? rawPayer.a.slice(0, 60) : '';

  let currency: CurrencyConfig | undefined;
  if (Array.isArray(raw.cur) && raw.cur.length === 3) {
    const [code, symbol, rate] = raw.cur;
    if (
      typeof code === 'string' &&
      code.trim().length > 0 &&
      typeof symbol === 'string' &&
      typeof rate === 'number' &&
      Number.isFinite(rate) &&
      rate > 0
    ) {
      const upperCode = code.trim().toUpperCase();
      if (upperCode !== 'MYR') {
        currency = {
          code: upperCode.slice(0, 8),
          symbol: (symbol.trim() || upperCode).slice(0, 8),
          rateToMYR: rate,
        };
      }
    }
  }

  const multiPayerEnabled = raw.mp === 1;
  let payments: Record<string, number> | undefined;
  if (multiPayerEnabled && isPlainRecord(raw.pm)) {
    const nextPayments: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw.pm)) {
      const idxNum = Number.parseInt(k, 10);
      const pid = getParticipantIdByIdx(idxNum);
      if (pid && isFiniteNonNegative(v) && v > 0) {
        nextPayments[pid] = v;
      }
    }
    if (Object.keys(nextPayments).length > 0) {
      payments = nextPayments;
    }
  }

  const splitMode = raw.m === 'e' ? 'equal' : 'itemized';
  const equalBaseAmount = isFiniteNonNegative(raw.eb) ? raw.eb : 0;
  const title = typeof raw.t === 'string' ? raw.t.slice(0, 120) : '';
  const date =
    typeof raw.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.d)
      ? raw.d
      : getTodayISO();

  const now = Date.now();

  return {
    id: generateId(),
    title,
    date,
    splitMode,
    equalBaseAmount,
    ...(currency ? { currency } : {}),
    multiPayerEnabled,
    ...(payments ? { payments } : {}),
    participants,
    items,
    tax: {
      serviceChargeEnabled: scRate > 0,
      serviceChargeRate: scRate > 0 ? scRate : 10,
      sstEnabled: sstRate > 0,
      sstRate: sstRate > 0 ? sstRate : 6,
      discountEnabled: discountValue > 0,
      discountType,
      discountValue,
      roundingAdjustment,
    },
    payer: {
      participantId: payerParticipantId,
      bankName,
      accountNumber,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Encodes a Bill into a compact, zero-backend shareable URL using `#share=...`.
 * Strips `qrCodeDataUrl` and uses deflate-raw compression when available.
 */
export async function encodeBillToShareUrl(bill: Bill): Promise<string> {
  const payload = buildCompactPayload(bill);
  const jsonText = JSON.stringify(payload);
  const utf8Bytes = new TextEncoder().encode(jsonText);

  const plainEncoded = `j.${toBase64Url(utf8Bytes)}`;
  let encoded = plainEncoded;

  const compressed = await compressDeflateRaw(utf8Bytes);
  if (compressed) {
    const zipEncoded = `z.${toBase64Url(compressed)}`;
    if (zipEncoded.length < plainEncoded.length) {
      encoded = zipEncoded;
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  return `${origin}${pathname}#share=${encoded}`;
}

/**
 * Decodes a `#share=...` hash (supporting both `z.` deflated and `j.` plain base64url payloads)
 * back into a strictly validated, normalized `Bill`, or returns `null` if invalid.
 */
export async function decodeSharedBillFromHash(hash: string): Promise<Bill | null> {
  if (!hash || typeof hash !== 'string') return null;

  const markerIdx = hash.indexOf('share=');
  if (markerIdx === -1) return null;

  const rawParam = hash.slice(markerIdx + 'share='.length).split('&')[0].trim();
  if (rawParam.length < 3) return null;

  let encodedBody = rawParam;
  try {
    encodedBody = decodeURIComponent(rawParam);
  } catch {
    // Keep rawParam if already unescaped
  }

  const prefix = encodedBody.slice(0, 2);
  const b64Payload = encodedBody.slice(2);
  if (!b64Payload) return null;

  try {
    let utf8Bytes: Uint8Array;
    if (prefix === 'z.') {
      const compressed = fromBase64Url(b64Payload);
      const decompressed = await decompressDeflateRaw(compressed);
      if (!decompressed) return null;
      utf8Bytes = decompressed;
    } else if (prefix === 'j.') {
      utf8Bytes = fromBase64Url(b64Payload);
    } else {
      return null;
    }

    const jsonText = new TextDecoder().decode(utf8Bytes);
    const parsed: unknown = JSON.parse(jsonText);
    return reconstructBillFromPayload(parsed);
  } catch {
    return null;
  }
}
