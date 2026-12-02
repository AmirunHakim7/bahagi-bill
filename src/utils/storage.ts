import type {
  Bill,
  CurrencyConfig,
  Language,
  MenuItem,
  Participant,
  SavedBankProfile,
  SavedSquad,
  SplitMode,
  Theme,
} from '../types';
import { generateId, getTodayISO } from './format';

export interface LastPayerBank {
  bankName: string;
  accountNumber: string;
  qrCodeDataUrl?: string;
}

export interface BackupPayload {
  version: 2;
  exportedAt: number;
  bills: Bill[];
  bankProfiles: SavedBankProfile[];
  squads: SavedSquad[];
}

const KEYS = {
  BILLS: 'bahagibil_bills_v1',
  ACTIVE_BILL_ID: 'bahagibil_active_bill_v1',
  BANK_PROFILES: 'bahagibil_bank_profiles_v1',
  LAST_PAYER_BANK: 'bahagibil_last_payer_bank_v1',
  SAVED_SQUADS: 'bahagibil_squads_v1',
  PWA_INSTALL_DISMISSED: 'bahagibil_pwa_dismissed_v1',
  THEME: 'bahagibil_theme_v1',
  LANG: 'bahagibil_lang_v1',
} as const;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCurrency(raw: unknown): CurrencyConfig | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const code = typeof raw.code === 'string' ? raw.code.trim().toUpperCase() : '';
  const rateToMYR =
    typeof raw.rateToMYR === 'number' && Number.isFinite(raw.rateToMYR)
      ? raw.rateToMYR
      : 0;
  if (!code || rateToMYR <= 0) return undefined;
  if (code === 'MYR') {
    return { code: 'MYR', symbol: 'RM', rateToMYR: 1 };
  }
  const symbol =
    typeof raw.symbol === 'string' && raw.symbol.trim().length > 0
      ? raw.symbol.trim()
      : code;
  return { code, symbol, rateToMYR };
}

function normalizePayments(raw: unknown): Record<string, number> | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const cleaned: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      cleaned[key] = val;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

function normalizeMenuItem(raw: unknown): MenuItem | null {
  if (!isPlainRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId();
  const name = typeof raw.name === 'string' ? raw.name : '';
  const price =
    typeof raw.price === 'number' && Number.isFinite(raw.price)
      ? Math.max(0, raw.price)
      : 0;
  const quantity =
    typeof raw.quantity === 'number' && Number.isFinite(raw.quantity)
      ? Math.max(0, raw.quantity)
      : 1;
  const assignedTo = Array.isArray(raw.assignedTo)
    ? raw.assignedTo.filter((pid): pid is string => typeof pid === 'string')
    : [];

  let shares: Record<string, number> | undefined;
  if (isPlainRecord(raw.shares)) {
    const cleanedShares: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw.shares)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0.5) {
        cleanedShares[k] = v;
      }
    }
    if (Object.keys(cleanedShares).length > 0) {
      shares = cleanedShares;
    }
  }

  const sponsoredBy =
    typeof raw.sponsoredBy === 'string' && raw.sponsoredBy.length > 0
      ? raw.sponsoredBy
      : undefined;

  return {
    id,
    name,
    price,
    quantity,
    assignedTo,
    ...(shares ? { shares } : {}),
    ...(sponsoredBy ? { sponsoredBy } : {}),
  };
}

function normalizeParticipant(raw: unknown, fallbackIndex: number): Participant | null {
  if (!isPlainRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId();
  const name = typeof raw.name === 'string' ? raw.name : '';
  const colorIndex =
    typeof raw.colorIndex === 'number' && Number.isFinite(raw.colorIndex)
      ? Math.max(0, Math.floor(raw.colorIndex))
      : fallbackIndex;
  const paid = Boolean(raw.paid);
  return { id, name, colorIndex, paid };
}

export function normalizeBill(raw: Bill): Bill {
  const splitMode: SplitMode = raw.splitMode === 'equal' ? 'equal' : 'itemized';
  const equalBaseAmount =
    typeof raw.equalBaseAmount === 'number' && Number.isFinite(raw.equalBaseAmount)
      ? Math.max(0, raw.equalBaseAmount)
      : 0;

  const qrCodeDataUrl =
    typeof raw.payer?.qrCodeDataUrl === 'string' && raw.payer.qrCodeDataUrl.length > 0
      ? raw.payer.qrCodeDataUrl
      : undefined;

  const currency = normalizeCurrency(raw.currency);
  const multiPayerEnabled = Boolean(raw.multiPayerEnabled);
  const payments = normalizePayments(raw.payments);

  const participants: Participant[] = Array.isArray(raw.participants)
    ? raw.participants
        .map((p, idx) => normalizeParticipant(p, idx))
        .filter((p): p is Participant => p !== null)
    : [];

  const items: MenuItem[] = Array.isArray(raw.items)
    ? raw.items
        .map((it) => normalizeMenuItem(it))
        .filter((it): it is MenuItem => it !== null)
    : [];

  const rawTax: Record<string, unknown> = isPlainRecord(raw.tax) ? raw.tax : {};
  const now = Date.now();

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId(),
    title: typeof raw.title === 'string' ? raw.title : '',
    date: typeof raw.date === 'string' && raw.date.length > 0 ? raw.date : getTodayISO(),
    splitMode,
    equalBaseAmount,
    ...(currency ? { currency } : {}),
    multiPayerEnabled,
    ...(payments ? { payments } : {}),
    participants,
    items,
    tax: {
      serviceChargeEnabled:
        typeof rawTax.serviceChargeEnabled === 'boolean'
          ? rawTax.serviceChargeEnabled
          : true,
      serviceChargeRate:
        typeof rawTax.serviceChargeRate === 'number' &&
        Number.isFinite(rawTax.serviceChargeRate)
          ? Math.max(0, rawTax.serviceChargeRate)
          : 10,
      sstEnabled: typeof rawTax.sstEnabled === 'boolean' ? rawTax.sstEnabled : true,
      sstRate:
        typeof rawTax.sstRate === 'number' && Number.isFinite(rawTax.sstRate)
          ? Math.max(0, rawTax.sstRate)
          : 6,
      discountEnabled: Boolean(rawTax.discountEnabled),
      discountType: rawTax.discountType === 'percent' ? 'percent' : 'flat',
      discountValue:
        typeof rawTax.discountValue === 'number' &&
        Number.isFinite(rawTax.discountValue)
          ? Math.max(0, rawTax.discountValue)
          : 0,
      roundingAdjustment:
        typeof rawTax.roundingAdjustment === 'number' &&
        Number.isFinite(rawTax.roundingAdjustment)
          ? rawTax.roundingAdjustment
          : 0,
    },
    payer: {
      participantId:
        typeof raw.payer?.participantId === 'string' ? raw.payer.participantId : null,
      bankName: typeof raw.payer?.bankName === 'string' ? raw.payer.bankName : '',
      accountNumber:
        typeof raw.payer?.accountNumber === 'string' ? raw.payer.accountNumber : '',
      ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
    },
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : now,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : now,
  };
}

function normalizeBankProfile(raw: unknown): SavedBankProfile | null {
  if (!isPlainRecord(raw)) return null;
  const ownerName = typeof raw.ownerName === 'string' ? raw.ownerName.trim() : '';
  const bankName = typeof raw.bankName === 'string' ? raw.bankName : '';
  const accountNumber = typeof raw.accountNumber === 'string' ? raw.accountNumber : '';
  if (!ownerName && !bankName && !accountNumber) return null;
  const qrCodeDataUrl =
    typeof raw.qrCodeDataUrl === 'string' && raw.qrCodeDataUrl.length > 0
      ? raw.qrCodeDataUrl
      : undefined;
  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId(),
    ownerName: ownerName || 'Saved Account',
    bankName,
    accountNumber,
    ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

function normalizeSquad(raw: unknown): SavedSquad | null {
  if (!isPlainRecord(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || !Array.isArray(raw.members)) return null;

  const members: { name: string; colorIndex: number }[] = [];
  raw.members.forEach((m, idx) => {
    if (!isPlainRecord(m)) return;
    const memberName = typeof m.name === 'string' ? m.name.trim() : '';
    if (!memberName) return;
    const colorIndex =
      typeof m.colorIndex === 'number' && Number.isFinite(m.colorIndex)
        ? Math.max(0, Math.floor(m.colorIndex))
        : idx;
    members.push({ name: memberName, colorIndex });
  });

  if (members.length === 0) return null;

  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : generateId(),
    name,
    members,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

export function createEmptyBill(
  seedParticipants?: { name: string; colorIndex: number }[],
  lastBank?: LastPayerBank
): Bill {
  const now = Date.now();
  const participants = (seedParticipants ?? []).map((p, idx) => ({
    id: generateId(),
    name: p.name,
    colorIndex: p.colorIndex ?? idx,
    paid: false,
  }));

  return {
    id: generateId(),
    title: '',
    date: getTodayISO(),
    splitMode: 'itemized',
    equalBaseAmount: 0,
    multiPayerEnabled: false,
    participants,
    items: [],
    tax: {
      serviceChargeEnabled: true,
      serviceChargeRate: 10,
      sstEnabled: true,
      sstRate: 6,
      discountEnabled: false,
      discountType: 'flat',
      discountValue: 0,
      roundingAdjustment: 0,
    },
    payer: {
      participantId: participants[0]?.id ?? null,
      bankName: lastBank?.bankName ?? '',
      accountNumber: lastBank?.accountNumber ?? '',
      ...(lastBank?.qrCodeDataUrl ? { qrCodeDataUrl: lastBank.qrCodeDataUrl } : {}),
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function clearAllStoredData(): void {
  try {
    localStorage.removeItem(KEYS.BILLS);
    localStorage.removeItem(KEYS.ACTIVE_BILL_ID);
    localStorage.removeItem(KEYS.BANK_PROFILES);
    localStorage.removeItem(KEYS.LAST_PAYER_BANK);
    localStorage.removeItem(KEYS.SAVED_SQUADS);
  } catch {
    // Ignore storage errors
  }
}

export function loadBills(): Bill[] {
  try {
    const raw = localStorage.getItem(KEYS.BILLS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is Bill => isPlainRecord(entry))
      .map(normalizeBill);
  } catch {
    return [];
  }
}

export function saveBills(bills: Bill[]): void {
  try {
    localStorage.setItem(KEYS.BILLS, JSON.stringify(bills));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveBillId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_BILL_ID);
  } catch {
    return null;
  }
}

export function saveActiveBillId(id: string): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_BILL_ID, id);
  } catch {
    // Ignore
  }
}

export function loadBankProfiles(): SavedBankProfile[] {
  try {
    const raw = localStorage.getItem(KEYS.BANK_PROFILES);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeBankProfile)
      .filter((p): p is SavedBankProfile => p !== null);
  } catch {
    return [];
  }
}

export function saveBankProfiles(profiles: SavedBankProfile[]): void {
  try {
    localStorage.setItem(KEYS.BANK_PROFILES, JSON.stringify(profiles));
  } catch {
    // Ignore
  }
}

export function loadSquads(): SavedSquad[] {
  try {
    const raw = localStorage.getItem(KEYS.SAVED_SQUADS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeSquad)
      .filter((s): s is SavedSquad => s !== null);
  } catch {
    return [];
  }
}

export function saveSquads(squads: SavedSquad[]): void {
  try {
    localStorage.setItem(KEYS.SAVED_SQUADS, JSON.stringify(squads));
  } catch {
    // Ignore
  }
}

export function isPwaDismissed(): boolean {
  try {
    return localStorage.getItem(KEYS.PWA_INSTALL_DISMISSED) === '1';
  } catch {
    return false;
  }
}

export function dismissPwaPrompt(): void {
  try {
    localStorage.setItem(KEYS.PWA_INSTALL_DISMISSED, '1');
  } catch {
    // Ignore
  }
}

export function loadLastPayerBank(): LastPayerBank | null {
  try {
    const raw = localStorage.getItem(KEYS.LAST_PAYER_BANK);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) return null;
    const qrCodeDataUrl =
      typeof parsed.qrCodeDataUrl === 'string' && parsed.qrCodeDataUrl.length > 0
        ? parsed.qrCodeDataUrl
        : undefined;
    return {
      bankName: typeof parsed.bankName === 'string' ? parsed.bankName : '',
      accountNumber:
        typeof parsed.accountNumber === 'string' ? parsed.accountNumber : '',
      ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
    };
  } catch {
    return null;
  }
}

export function saveLastPayerBank(
  bankName: string,
  accountNumber: string,
  qrCodeDataUrl?: string
): void {
  try {
    const payload: LastPayerBank = {
      bankName,
      accountNumber,
      ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
    };
    localStorage.setItem(KEYS.LAST_PAYER_BANK, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore
  }
  return 'dark'; // Dark Mode default per requirements
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // Ignore
  }
}

export function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEYS.LANG);
    if (saved === 'en' || saved === 'ms') return saved;
  } catch {
    // Ignore
  }
  return 'ms'; // Bahasa Melayu default per requirements
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.LANG, lang);
  } catch {
    // Ignore
  }
}

/**
 * Serializes bills, saved bank profiles, and saved squads into a versioned JSON backup.
 */
export function exportBackupJson(
  bills: Bill[],
  bankProfiles: SavedBankProfile[],
  squads: SavedSquad[]
): string {
  const payload: BackupPayload = {
    version: 2,
    exportedAt: Date.now(),
    bills,
    bankProfiles,
    squads,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Strictly validates and normalizes an imported JSON backup file.
 * Returns null if the JSON is malformed or does not match the v2 backup schema.
 */
export function parseBackupJson(jsonText: string): BackupPayload | null {
  if (!jsonText || typeof jsonText !== 'string') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }

  if (!isPlainRecord(parsed)) return null;
  if (parsed.version !== 2) return null;
  if (!Array.isArray(parsed.bills)) return null;

  const bills: Bill[] = [];
  for (const rawBill of parsed.bills) {
    if (!isPlainRecord(rawBill)) return null;
    bills.push(normalizeBill(rawBill as unknown as Bill));
  }

  const bankProfiles: SavedBankProfile[] = Array.isArray(parsed.bankProfiles)
    ? parsed.bankProfiles
        .map(normalizeBankProfile)
        .filter((p): p is SavedBankProfile => p !== null)
    : [];

  const squads: SavedSquad[] = Array.isArray(parsed.squads)
    ? parsed.squads
        .map(normalizeSquad)
        .filter((s): s is SavedSquad => s !== null)
    : [];

  const exportedAt =
    typeof parsed.exportedAt === 'number' && Number.isFinite(parsed.exportedAt)
      ? parsed.exportedAt
      : Date.now();

  return {
    version: 2,
    exportedAt,
    bills,
    bankProfiles,
    squads,
  };
}
