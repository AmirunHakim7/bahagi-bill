export type Language = 'ms' | 'en';
export type Theme = 'dark' | 'light';
export type TabId = 'input' | 'summary' | 'history';
export type WhatsAppFormat = 'short' | 'detailed';
export type SplitMode = 'itemized' | 'equal';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  rateToMYR: number;
}

export interface SavedSquad {
  id: string;
  name: string;
  members: { name: string; colorIndex: number }[];
  updatedAt: number;
}

export interface SettlementTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  amountMYR: number;
}

export interface Participant {
  id: string;
  name: string;
  colorIndex: number;
  paid: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedTo: string[];
  shares?: Record<string, number>;
  sponsoredBy?: string;
}

export interface TaxConfig {
  serviceChargeEnabled: boolean;
  serviceChargeRate: number;
  sstEnabled: boolean;
  sstRate: number;
  discountEnabled: boolean;
  discountType: 'flat' | 'percent';
  discountValue: number;
  roundingAdjustment: number;
}

export interface PayerInfo {
  participantId: string | null;
  bankName: string;
  accountNumber: string;
  qrCodeDataUrl?: string;
}

export interface SavedBankProfile {
  id: string;
  ownerName: string;
  bankName: string;
  accountNumber: string;
  qrCodeDataUrl?: string;
  updatedAt: number;
}

export interface Bill {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  splitMode?: SplitMode;
  equalBaseAmount?: number;
  currency?: CurrencyConfig;
  multiPayerEnabled?: boolean;
  payments?: Record<string, number>;
  participants: Participant[];
  items: MenuItem[];
  tax: TaxConfig;
  payer: PayerInfo;
  createdAt: number;
  updatedAt: number;
}

export interface PersonItemShare {
  itemId: string;
  itemName: string;
  itemTotal: number;
  quantity: number;
  unitPrice: number;
  sharedCount: number;
  shareAmount: number;
  portionWeight: number;
  totalPortionWeight: number;
  isSponsored?: boolean;
  sponsoredForNames?: string[];
}

export interface PersonBreakdown {
  participant: Participant;
  items: PersonItemShare[];
  foodSubtotal: number;
  discountShare: number;
  serviceChargeShare: number;
  sstShare: number;
  roundingShare: number;
  exactTotal: number;
  finalTotal: number; // Penny-reconciled rounded amount to 2 decimals
  finalTotalMYR: number; // Converted MYR amount (equals finalTotal when MYR)
  amountFronted: number; // Amount paid upfront at counter
  netBalance: number; // amountFronted - finalTotal (+ owed back, - owes others)
  sponsoredCount: number; // Number of items sponsored (belanja) by this person
}

export interface BillSummary {
  foodSubtotal: number;
  assignedSubtotal: number;
  unassignedSubtotal: number;
  unassignedItemsCount: number;
  discountAmount: number;
  discountedSubtotal: number;
  serviceChargeAmount: number;
  sstAmount: number;
  rawTotal: number;
  roundingAdjustment: number;
  grandTotal: number;
  assignedGrandTotal: number;
  currency: CurrencyConfig;
  isForeignCurrency: boolean;
  grandTotalMYR: number;
  totalFronted: number;
  settlements: SettlementTransfer[];
  personBreakdowns: PersonBreakdown[];
  paidCount: number;
  activeParticipantsCount: number;
  paidAmount: number;
}
