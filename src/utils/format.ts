import type { CurrencyConfig, Language } from '../types';

export const DEFAULT_MYR_CURRENCY: CurrencyConfig = {
  code: 'MYR',
  symbol: 'RM',
  rateToMYR: 1,
};

export interface TravelCurrencyPreset {
  code: string;
  symbol: string;
  flag: string;
  label: string;
  defaultRate: number;
}

export const TRAVEL_CURRENCIES: TravelCurrencyPreset[] = [
  { code: 'MYR', symbol: 'RM', flag: '🇲🇾', label: 'Malaysian Ringgit', defaultRate: 1 },
  { code: 'THB', symbol: '฿', flag: '🇹🇭', label: 'Thai Baht', defaultRate: 0.13 },
  { code: 'IDR', symbol: 'Rp', flag: '🇮🇩', label: 'Indonesian Rupiah', defaultRate: 0.00028 },
  { code: 'JPY', symbol: '¥', flag: '🇯🇵', label: 'Japanese Yen', defaultRate: 0.029 },
  { code: 'SGD', symbol: 'S$', flag: '🇸🇬', label: 'Singapore Dollar', defaultRate: 3.3 },
  { code: 'KRW', symbol: '₩', flag: '🇰🇷', label: 'South Korean Won', defaultRate: 0.0032 },
  { code: 'USD', symbol: '$', flag: '🇺🇸', label: 'US Dollar', defaultRate: 4.45 },
  { code: 'GBP', symbol: '£', flag: '🇬🇧', label: 'British Pound', defaultRate: 5.65 },
  { code: 'EUR', symbol: '€', flag: '🇪🇺', label: 'Euro', defaultRate: 4.8 },
];

const ZERO_DECIMAL_CURRENCY_CODES = new Set(['IDR', 'JPY', 'KRW']);

export interface ChipPalette {
  bg: string;
  bgSolid: string;
  text: string;
  border: string;
  ring: string;
  avatarBg: string;
  hex: string;
}

export const CHIP_PALETTES: ChipPalette[] = [
  {
    bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    bgSolid: 'bg-emerald-600 dark:bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/35',
    ring: 'ring-emerald-500/40',
    avatarBg: 'bg-emerald-600 text-white',
    hex: '#059669',
  },
  {
    bg: 'bg-sky-500/15 dark:bg-sky-500/20',
    bgSolid: 'bg-sky-600 dark:bg-sky-500',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-500/35',
    ring: 'ring-sky-500/40',
    avatarBg: 'bg-sky-600 text-white',
    hex: '#0284c7',
  },
  {
    bg: 'bg-violet-500/15 dark:bg-violet-500/20',
    bgSolid: 'bg-violet-600 dark:bg-violet-500',
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-500/35',
    ring: 'ring-violet-500/40',
    avatarBg: 'bg-violet-600 text-white',
    hex: '#7c3aed',
  },
  {
    bg: 'bg-amber-500/15 dark:bg-amber-500/20',
    bgSolid: 'bg-amber-600 dark:bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-500/35',
    ring: 'ring-amber-500/40',
    avatarBg: 'bg-amber-600 text-white',
    hex: '#d97706',
  },
  {
    bg: 'bg-rose-500/15 dark:bg-rose-500/20',
    bgSolid: 'bg-rose-600 dark:bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-500/35',
    ring: 'ring-rose-500/40',
    avatarBg: 'bg-rose-600 text-white',
    hex: '#e11d48',
  },
  {
    bg: 'bg-teal-500/15 dark:bg-teal-500/20',
    bgSolid: 'bg-teal-600 dark:bg-teal-500',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-500/35',
    ring: 'ring-teal-500/40',
    avatarBg: 'bg-teal-600 text-white',
    hex: '#0d9488',
  },
  {
    bg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
    bgSolid: 'bg-indigo-600 dark:bg-indigo-500',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-500/35',
    ring: 'ring-indigo-500/40',
    avatarBg: 'bg-indigo-600 text-white',
    hex: '#4f46e5',
  },
  {
    bg: 'bg-orange-500/15 dark:bg-orange-500/20',
    bgSolid: 'bg-orange-600 dark:bg-orange-500',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-500/35',
    ring: 'ring-orange-500/40',
    avatarBg: 'bg-orange-600 text-white',
    hex: '#ea580c',
  },
  {
    bg: 'bg-fuchsia-500/15 dark:bg-fuchsia-500/20',
    bgSolid: 'bg-fuchsia-600 dark:bg-fuchsia-500',
    text: 'text-fuchsia-700 dark:text-fuchsia-300',
    border: 'border-fuchsia-500/35',
    ring: 'ring-fuchsia-500/40',
    avatarBg: 'bg-fuchsia-600 text-white',
    hex: '#c026d3',
  },
  {
    bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    bgSolid: 'bg-cyan-600 dark:bg-cyan-500',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-500/35',
    ring: 'ring-cyan-500/40',
    avatarBg: 'bg-cyan-600 text-white',
    hex: '#0891b2',
  },
];

export function getChipPalette(colorIndex: number): ChipPalette {
  const safeIndex = ((colorIndex % CHIP_PALETTES.length) + CHIP_PALETTES.length) % CHIP_PALETTES.length;
  return CHIP_PALETTES[safeIndex];
}

export function formatRM(amount: number, showPlus = false): string {
  const normalized = Math.abs(amount) < 0.0005 ? 0 : amount;
  const absFormatted = Math.abs(normalized).toFixed(2);
  if (normalized < 0) {
    return `-RM ${absFormatted}`;
  }
  if (showPlus && normalized > 0) {
    return `+RM ${absFormatted}`;
  }
  return `RM ${absFormatted}`;
}

export function formatCurrency(
  amount: number,
  currency?: CurrencyConfig,
  showPlus = false
): string {
  const symbol = currency?.symbol?.trim() || 'RM';
  const code = (currency?.code || 'MYR').trim().toUpperCase();
  const normalized = Math.abs(amount) < 0.0005 ? 0 : amount;
  const absVal = Math.abs(normalized);

  const isWholeZeroDecimal =
    ZERO_DECIMAL_CURRENCY_CODES.has(code) &&
    Math.abs(absVal - Math.round(absVal)) < 0.005;

  const absFormatted = isWholeZeroDecimal
    ? Math.round(absVal).toLocaleString('en-US')
    : absVal.toFixed(2);

  if (normalized < 0) {
    return `-${symbol} ${absFormatted}`;
  }
  if (showPlus && normalized > 0) {
    return `+${symbol} ${absFormatted}`;
  }
  return `${symbol} ${absFormatted}`;
}

export function formatExchangeRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '1';
  if (rate >= 1) {
    return Number(rate.toFixed(4)).toString();
  }
  return Number(rate.toPrecision(4)).toString();
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string, lang: Language): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const locale = lang === 'ms' ? 'ms-MY' : 'en-MY';
  return dateObj.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export const MALAYSIAN_BANKS = [
  'Maybank',
  'CIMB Bank',
  'Public Bank',
  'RHB Bank',
  'Hong Leong Bank',
  'Bank Islam',
  'AmBank',
  'BSN',
  'Bank Rakyat',
  'GXBank',
  'AEON Bank',
  "Touch 'n Go eWallet",
  'DuitNow',
];
