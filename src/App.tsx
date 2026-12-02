import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  RotateCcw,
  Scale,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { DuitNowQrModal } from './components/DuitNowQrModal';
import { EqualSplitSection } from './components/EqualSplitSection';
import { Header } from './components/Header';
import { HistoryTab } from './components/HistoryTab';
import { InstallPwaBanner } from './components/InstallPwaBanner';
import { MenuSection } from './components/MenuSection';
import { PeopleSection } from './components/PeopleSection';
import { ReceiptCardModal } from './components/ReceiptCardModal';
import { SettingsModal } from './components/SettingsModal';
import { SharedBillBanner } from './components/SharedBillBanner';
import {
  SmartPasteModal,
  type DetectedReceiptCharges,
} from './components/SmartPasteModal';
import { SummaryTab } from './components/SummaryTab';
import { TaxEngineSection } from './components/TaxEngineSection';
import { TravelCurrencyBar } from './components/TravelCurrencyBar';
import type {
  Bill,
  CurrencyConfig,
  Language,
  PayerInfo,
  SavedBankProfile,
  SavedSquad,
  SplitMode,
  TabId,
  TaxConfig,
  Theme,
} from './types';
import { calculateBillSummary } from './utils/calculations';
import { formatCurrency, formatRM, generateId, getTodayISO } from './utils/format';
import { getTranslations } from './utils/i18n';
import type { ParsedReceiptItem } from './utils/receiptParser';
import { decodeSharedBillFromHash } from './utils/shareLink';
import {
  clearAllStoredData,
  createEmptyBill,
  exportBackupJson,
  loadActiveBillId,
  loadBankProfiles,
  loadBills,
  loadLanguage,
  loadLastPayerBank,
  loadSquads,
  loadTheme,
  parseBackupJson,
  saveActiveBillId,
  saveBankProfiles,
  saveBills,
  saveLanguage,
  saveLastPayerBank,
  saveSquads,
  saveTheme,
} from './utils/storage';

interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
  durationMs: number;
}

function initializeState(): { bills: Bill[]; activeBillId: string } {
  const existing = loadBills();
  if (existing.length > 0) {
    const savedActive = loadActiveBillId();
    const validActive = existing.some((b) => b.id === savedActive)
      ? savedActive!
      : existing[0].id;
    return { bills: existing, activeBillId: validActive };
  }
  const lastBank = loadLastPayerBank() ?? undefined;
  const fresh = createEmptyBill(undefined, lastBank);
  return { bills: [fresh], activeBillId: fresh.id };
}

function clearShareHashFromUrl() {
  if (typeof window === 'undefined') return;
  if (window.location.hash.includes('share=')) {
    window.history.replaceState(
      null,
      '',
      window.location.pathname + window.location.search
    );
  }
}

export default function App() {
  const [initial] = useState(initializeState);
  const [bills, setBills] = useState<Bill[]>(initial.bills);
  const [activeBillId, setActiveBillId] = useState<string>(initial.activeBillId);
  const [bankProfiles, setBankProfiles] = useState<SavedBankProfile[]>(loadBankProfiles);
  const [squads, setSquads] = useState<SavedSquad[]>(loadSquads);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [lang, setLang] = useState<Language>(loadLanguage);
  const [activeTab, setActiveTab] = useState<TabId>('input');

  // Shared read-only bill decoded from #share=...
  const [sharedBill, setSharedBill] = useState<Bill | null>(null);

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [receiptCardOpen, setReceiptCardOpen] = useState(false);

  // Toast with optional 5s Undo
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastIdRef = useRef(0);

  // Floating Live Grand Total Pill visibility via IntersectionObserver
  const totalCardRef = useRef<HTMLDivElement | null>(null);
  const [isTotalCardVisible, setIsTotalCardVisible] = useState(true);

  const t = getTranslations(lang);

  // Decode `#share=...` on initial mount and whenever hash changes
  useEffect(() => {
    let cancelled = false;

    const inspectHash = async () => {
      const hash = window.location.hash;
      if (!hash.includes('share=')) return;
      const decoded = await decodeSharedBillFromHash(hash);
      if (!cancelled && decoded) {
        setSharedBill(decoded);
      }
    };

    void inspectHash();
    const onHashChange = () => {
      void inspectHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist language
  useEffect(() => {
    document.documentElement.lang = lang;
    saveLanguage(lang);
  }, [lang]);

  // Persist bills, active bill ID, bank profiles, squads
  useEffect(() => {
    saveBills(bills);
  }, [bills]);

  useEffect(() => {
    saveActiveBillId(activeBillId);
  }, [activeBillId]);

  useEffect(() => {
    saveBankProfiles(bankProfiles);
  }, [bankProfiles]);

  useEffect(() => {
    saveSquads(squads);
  }, [squads]);

  const showToast = useCallback((message: string) => {
    toastIdRef.current += 1;
    setToast({
      id: toastIdRef.current,
      message,
      durationMs: 2400,
    });
  }, []);

  const showUndoToast = useCallback(
    (message: string, onUndo: () => void) => {
      toastIdRef.current += 1;
      setToast({
        id: toastIdRef.current,
        message,
        undoLabel: t.undoBtn,
        onUndo,
        durationMs: 5000,
      });
    },
    [t.undoBtn]
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr));
    }, toast.durationMs);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeBill = useMemo(() => {
    return bills.find((b) => b.id === activeBillId) ?? bills[0];
  }, [bills, activeBillId]);

  const splitMode: SplitMode = activeBill.splitMode ?? 'itemized';
  const summary = useMemo(() => calculateBillSummary(activeBill), [activeBill]);

  const sharedSummary = useMemo(
    () => (sharedBill ? calculateBillSummary(sharedBill) : null),
    [sharedBill]
  );

  // Observe TaxEngine bottom live total card for Floating Grand Total Pill
  useEffect(() => {
    if (sharedBill || activeTab !== 'input') {
      setIsTotalCardVisible(true);
      return;
    }
    const target = totalCardRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setIsTotalCardVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsTotalCardVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [sharedBill, activeTab, activeBill.id, splitMode]);

  const updateActiveBill = (updater: (bill: Bill) => Bill) => {
    setBills((prev) =>
      prev.map((b) =>
        b.id === activeBill.id
          ? { ...updater(b), updatedAt: Date.now() }
          : b
      )
    );
  };

  // Shared read-only bill actions
  const handleSaveSharedBill = () => {
    if (!sharedBill) return;
    const now = Date.now();
    const imported: Bill = {
      ...sharedBill,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    setBills((prev) => [imported, ...prev]);
    setActiveBillId(imported.id);
    setSharedBill(null);
    clearShareHashFromUrl();
    setActiveTab('summary');
    showToast(t.sharedBillSavedToast);
  };

  const handleExitSharedBill = () => {
    setSharedBill(null);
    clearShareHashFromUrl();
  };

  // Travel Currency handler
  const handleChangeCurrency = (next?: CurrencyConfig) => {
    updateActiveBill((bill) => {
      if (!next || next.code.toUpperCase() === 'MYR') {
        const copy = { ...bill };
        delete copy.currency;
        return copy;
      }
      return { ...bill, currency: next };
    });
  };

  // Split Mode & Equal Split handlers
  const handleChangeSplitMode = (nextMode: SplitMode) => {
    if (nextMode === splitMode) return;
    navigator.vibrate?.(10);
    updateActiveBill((bill) => ({ ...bill, splitMode: nextMode }));
  };

  const handleChangeEqualBaseAmount = (amount: number) => {
    updateActiveBill((bill) => ({
      ...bill,
      equalBaseAmount: Math.max(0, amount),
    }));
  };

  // People handlers
  const handleAddParticipants = (names: string[]) => {
    updateActiveBill((bill) => {
      const startIndex = bill.participants.length;
      const newPeople = names.map((name, idx) => ({
        id: generateId(),
        name,
        colorIndex: startIndex + idx,
        paid: false,
      }));
      const nextParticipants = [...bill.participants, ...newPeople];
      const nextPayerId = bill.payer.participantId ?? newPeople[0]?.id ?? null;
      return {
        ...bill,
        participants: nextParticipants,
        payer: {
          ...bill.payer,
          participantId: nextPayerId,
        },
      };
    });
  };

  const handleRemoveParticipant = (id: string) => {
    const billIdSnapshot = activeBill.id;
    const prevSnapshot = activeBill;
    const removed = activeBill.participants.find((p) => p.id === id);
    if (!removed) return;

    navigator.vibrate?.(10);
    updateActiveBill((bill) => {
      const nextParticipants = bill.participants.filter((p) => p.id !== id);
      const nextItems = bill.items.map((item) => {
        const nextAssigned = item.assignedTo.filter((pid) => pid !== id);
        let nextShares = item.shares;
        if (nextShares && id in nextShares) {
          const copy = { ...nextShares };
          delete copy[id];
          nextShares = Object.keys(copy).length > 0 ? copy : undefined;
        }
        const nextSponsor = item.sponsoredBy === id ? undefined : item.sponsoredBy;
        return {
          ...item,
          assignedTo: nextAssigned,
          shares: nextShares,
          sponsoredBy: nextSponsor,
        };
      });

      let nextPayments = bill.payments;
      if (nextPayments && id in nextPayments) {
        const copy = { ...nextPayments };
        delete copy[id];
        nextPayments = Object.keys(copy).length > 0 ? copy : undefined;
      }

      const nextPayerId =
        bill.payer.participantId === id
          ? nextParticipants[0]?.id ?? null
          : bill.payer.participantId;
      return {
        ...bill,
        participants: nextParticipants,
        items: nextItems,
        payments: nextPayments,
        payer: {
          ...bill.payer,
          participantId: nextPayerId,
        },
      };
    });

    showUndoToast(`${removed.name} — ${t.personDeletedToast}`, () => {
      setBills((prev) =>
        prev.map((b) =>
          b.id === billIdSnapshot
            ? {
                ...b,
                participants: prevSnapshot.participants,
                items: prevSnapshot.items,
                payments: prevSnapshot.payments,
                payer: prevSnapshot.payer,
                updatedAt: Date.now(),
              }
            : b
        )
      );
      showToast(t.restoredToast);
    });
  };

  // Saved Squads ("Geng Makan") handlers
  const handleSaveSquad = (squadName: string) => {
    const trimmed = squadName.trim();
    if (!trimmed || activeBill.participants.length < 2) return;
    const members = activeBill.participants.map((p) => ({
      name: p.name,
      colorIndex: p.colorIndex,
    }));

    setSquads((prev) => {
      const existingIdx = prev.findIndex(
        (s) => s.name.toLowerCase() === trimmed.toLowerCase()
      );
      const saved: SavedSquad = {
        id: existingIdx >= 0 ? prev[existingIdx].id : generateId(),
        name: trimmed,
        members,
        updatedAt: Date.now(),
      };
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    showToast(t.squadSavedToast);
  };

  const handleLoadSquad = (squad: SavedSquad) => {
    updateActiveBill((bill) => {
      const existingNames = new Set(
        bill.participants.map((p) => p.name.trim().toLowerCase())
      );
      const toAdd = squad.members
        .filter((m) => !existingNames.has(m.name.trim().toLowerCase()))
        .map((m, idx) => ({
          id: generateId(),
          name: m.name,
          colorIndex: m.colorIndex ?? bill.participants.length + idx,
          paid: false,
        }));

      if (toAdd.length === 0) return bill;

      const nextParticipants = [...bill.participants, ...toAdd];
      const nextPayerId = bill.payer.participantId ?? nextParticipants[0]?.id ?? null;
      return {
        ...bill,
        participants: nextParticipants,
        payer: {
          ...bill.payer,
          participantId: nextPayerId,
        },
      };
    });
    showToast(t.squadLoadedToast);
  };

  const handleDeleteSquad = (id: string) => {
    setSquads((prev) => prev.filter((s) => s.id !== id));
  };

  // Payer & Multi-Payer handlers
  const handleUpdatePayer = (payer: PayerInfo) => {
    if (
      payer.bankName.trim() ||
      payer.accountNumber.trim() ||
      payer.qrCodeDataUrl
    ) {
      saveLastPayerBank(
        payer.bankName.trim(),
        payer.accountNumber.trim(),
        payer.qrCodeDataUrl
      );
    }
    updateActiveBill((bill) => ({ ...bill, payer }));
  };

  const handleToggleMultiPayer = (enabled: boolean) => {
    updateActiveBill((bill) => ({ ...bill, multiPayerEnabled: enabled }));
  };

  const handleUpdatePayment = (participantId: string, amount: number) => {
    updateActiveBill((bill) => {
      const nextPayments: Record<string, number> = { ...(bill.payments ?? {}) };
      if (amount > 0) {
        nextPayments[participantId] = amount;
      } else {
        delete nextPayments[participantId];
      }
      return {
        ...bill,
        payments: Object.keys(nextPayments).length > 0 ? nextPayments : undefined,
      };
    });
  };

  const handleSaveBankProfile = (
    ownerName: string,
    bankName: string,
    accountNumber: string,
    qrCodeDataUrl?: string
  ) => {
    saveLastPayerBank(bankName, accountNumber, qrCodeDataUrl);
    setBankProfiles((prev) => {
      const existingIdx = prev.findIndex(
        (p) => p.ownerName.toLowerCase() === ownerName.toLowerCase()
      );
      const updated: SavedBankProfile = {
        id: existingIdx >= 0 ? prev[existingIdx].id : generateId(),
        ownerName,
        bankName,
        accountNumber,
        ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
        updatedAt: Date.now(),
      };
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = updated;
        return copy;
      }
      return [updated, ...prev];
    });
  };

  const handleDeleteBankProfile = (id: string) => {
    setBankProfiles((prev) => prev.filter((p) => p.id !== id));
  };

  // Menu item handlers
  const handleAddItem = (name: string, price: number, quantity: number) => {
    updateActiveBill((bill) => ({
      ...bill,
      items: [
        ...bill.items,
        {
          id: generateId(),
          name,
          price,
          quantity,
          assignedTo: [],
        },
      ],
    }));
  };

  const handleUpdateItem = (
    id: string,
    name: string,
    price: number,
    quantity: number
  ) => {
    updateActiveBill((bill) => ({
      ...bill,
      items: bill.items.map((item) =>
        item.id === id ? { ...item, name, price, quantity } : item
      ),
    }));
  };

  const handleDeleteItem = (id: string) => {
    const billIdSnapshot = activeBill.id;
    const itemIndex = activeBill.items.findIndex((it) => it.id === id);
    const removedItem = itemIndex >= 0 ? activeBill.items[itemIndex] : undefined;
    if (!removedItem) return;

    navigator.vibrate?.(10);
    updateActiveBill((bill) => ({
      ...bill,
      items: bill.items.filter((item) => item.id !== id),
    }));

    showUndoToast(`${removedItem.name} — ${t.itemDeletedToast}`, () => {
      setBills((prev) =>
        prev.map((b) => {
          if (b.id !== billIdSnapshot) return b;
          if (b.items.some((it) => it.id === removedItem.id)) return b;
          const nextItems = [...b.items];
          const insertIdx = Math.min(itemIndex, nextItems.length);
          nextItems.splice(insertIdx, 0, removedItem);
          return { ...b, items: nextItems, updatedAt: Date.now() };
        })
      );
      showToast(t.restoredToast);
    });
  };

  const handleToggleAssignee = (itemId: string, participantId: string) => {
    updateActiveBill((bill) => ({
      ...bill,
      items: bill.items.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedTo.includes(participantId);
        let nextShares = item.shares;
        if (exists && nextShares && participantId in nextShares) {
          const copy = { ...nextShares };
          delete copy[participantId];
          nextShares = Object.keys(copy).length > 0 ? copy : undefined;
        }
        return {
          ...item,
          assignedTo: exists
            ? item.assignedTo.filter((id) => id !== participantId)
            : [...item.assignedTo, participantId],
          shares: nextShares,
        };
      }),
    }));
  };

  const handleCycleShareWeight = (itemId: string, participantId: string) => {
    updateActiveBill((bill) => ({
      ...bill,
      items: bill.items.map((item) => {
        if (item.id !== itemId) return item;
        const current = item.shares?.[participantId] ?? 1;
        const nextWeight = current >= 4 ? 1 : current + 1;
        const nextShares: Record<string, number> = { ...(item.shares ?? {}) };
        if (nextWeight === 1) {
          delete nextShares[participantId];
        } else {
          nextShares[participantId] = nextWeight;
        }
        return {
          ...item,
          shares: Object.keys(nextShares).length > 0 ? nextShares : undefined,
        };
      }),
    }));
  };

  const handleAssignAll = (itemId: string) => {
    updateActiveBill((bill) => {
      const allIds = bill.participants.map((p) => p.id);
      return {
        ...bill,
        items: bill.items.map((item) => {
          if (item.id !== itemId) return item;
          const validCount = item.assignedTo.filter((id) =>
            allIds.includes(id)
          ).length;
          const isAllSelected = allIds.length > 0 && validCount === allIds.length;
          return {
            ...item,
            assignedTo: isAllSelected ? [] : allIds,
            shares: undefined,
          };
        }),
      };
    });
  };

  const handleSponsorItem = (
    itemId: string,
    sponsorParticipantId: string | undefined
  ) => {
    updateActiveBill((bill) => ({
      ...bill,
      items: bill.items.map((item) => {
        if (item.id !== itemId) return item;
        if (!sponsorParticipantId) {
          const copy = { ...item };
          delete copy.sponsoredBy;
          return copy;
        }
        return {
          ...item,
          sponsoredBy: sponsorParticipantId,
        };
      }),
    }));
  };

  // Smart Paste / OCR Import
  const handleSmartPasteImport = (
    parsedItems: ParsedReceiptItem[],
    detectedCharges?: DetectedReceiptCharges
  ) => {
    if (parsedItems.length === 0) return;
    updateActiveBill((bill) => {
      const imported = parsedItems.map((it) => ({
        id: generateId(),
        name: it.name,
        price: it.price,
        quantity: it.quantity,
        assignedTo: [],
      }));

      let nextTax = bill.tax;
      if (detectedCharges) {
        nextTax = { ...bill.tax };
        if (detectedCharges.serviceChargeRate !== undefined) {
          nextTax.serviceChargeEnabled = detectedCharges.serviceChargeRate > 0;
          nextTax.serviceChargeRate = detectedCharges.serviceChargeRate;
        }
        if (detectedCharges.sstRate !== undefined) {
          nextTax.sstEnabled = detectedCharges.sstRate > 0;
          nextTax.sstRate = detectedCharges.sstRate;
        }
        if (
          detectedCharges.discountAmount !== undefined &&
          detectedCharges.discountAmount > 0
        ) {
          nextTax.discountEnabled = true;
          nextTax.discountType = 'flat';
          nextTax.discountValue = detectedCharges.discountAmount;
        }
      }

      return {
        ...bill,
        splitMode: 'itemized',
        items: [...bill.items, ...imported],
        tax: nextTax,
      };
    });
    showToast(`${parsedItems.length} ${t.itemsImportedToast}`);
  };

  // Tax & Payment handlers
  const handleUpdateTax = (tax: TaxConfig) => {
    updateActiveBill((bill) => ({ ...bill, tax }));
  };

  const handleTogglePaid = (participantId: string) => {
    updateActiveBill((bill) => ({
      ...bill,
      participants: bill.participants.map((p) =>
        p.id === participantId ? { ...p, paid: !p.paid } : p
      ),
    }));
  };

  // Bill history handlers
  const handleNewBill = () => {
    if (sharedBill) {
      handleExitSharedBill();
    }
    const lastBank = loadLastPayerBank() ?? undefined;
    const fresh = createEmptyBill(undefined, lastBank);
    setBills((prev) => [fresh, ...prev]);
    setActiveBillId(fresh.id);
    setActiveTab('input');
    showToast(t.newBillCreatedToast);
  };

  const handleDuplicateGroup = (sourceBill: Bill) => {
    const lastBank =
      sourceBill.payer.bankName ||
      sourceBill.payer.accountNumber ||
      sourceBill.payer.qrCodeDataUrl
        ? {
            bankName: sourceBill.payer.bankName,
            accountNumber: sourceBill.payer.accountNumber,
            qrCodeDataUrl: sourceBill.payer.qrCodeDataUrl,
          }
        : loadLastPayerBank() ?? undefined;
    const fresh = createEmptyBill(
      sourceBill.participants.map((p) => ({
        name: p.name,
        colorIndex: p.colorIndex,
      })),
      lastBank
    );
    setBills((prev) => [fresh, ...prev]);
    setActiveBillId(fresh.id);
    setActiveTab('input');
    showToast(t.newBillCreatedToast);
  };

  const handleSelectBill = (id: string) => {
    setActiveBillId(id);
    setActiveTab('summary');
  };

  const handleDeleteBill = (id: string) => {
    const deletedIndex = bills.findIndex((b) => b.id === id);
    const deletedBill = deletedIndex >= 0 ? bills[deletedIndex] : undefined;
    if (!deletedBill) return;

    const wasActive = id === activeBillId;
    const remaining = bills.filter((b) => b.id !== id);
    let replacementFreshId: string | null = null;
    let nextBills: Bill[];
    let nextActiveId = activeBillId;

    if (remaining.length === 0) {
      const lastBank = loadLastPayerBank() ?? undefined;
      const fresh = createEmptyBill(undefined, lastBank);
      replacementFreshId = fresh.id;
      nextBills = [fresh];
      nextActiveId = fresh.id;
    } else {
      nextBills = remaining;
      if (wasActive) {
        nextActiveId = remaining[0].id;
      }
    }

    setBills(nextBills);
    if (nextActiveId !== activeBillId) {
      setActiveBillId(nextActiveId);
    }

    const billLabel =
      deletedBill.title.trim() ||
      (lang === 'ms' ? 'Bil Tanpa Tajuk' : 'Untitled Bill');

    showUndoToast(`${billLabel} — ${t.billDeletedToast}`, () => {
      setBills((prev) => {
        if (prev.some((b) => b.id === deletedBill.id)) return prev;
        const base = replacementFreshId
          ? prev.filter(
              (b) =>
                !(
                  b.id === replacementFreshId &&
                  !b.title.trim() &&
                  b.participants.length === 0 &&
                  b.items.length === 0 &&
                  (b.equalBaseAmount ?? 0) === 0
                )
            )
          : [...prev];
        const idx = Math.min(deletedIndex, base.length);
        base.splice(idx, 0, deletedBill);
        return base;
      });
      if (wasActive || replacementFreshId) {
        setActiveBillId(deletedBill.id);
      }
      showToast(t.restoredToast);
    });
  };

  // Backup Export & Import handlers
  const handleExportBackup = () => {
    const json = exportBackupJson(bills, bankProfiles, squads);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bahagi-bil-backup-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(t.backupExportedToast);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        showToast(t.backupInvalidToast);
        return;
      }

      const nextBills =
        parsed.bills.length > 0 ? parsed.bills : [createEmptyBill()];
      if (sharedBill) {
        setSharedBill(null);
        clearShareHashFromUrl();
      }
      setBills(nextBills);
      setActiveBillId(nextBills[0].id);
      setBankProfiles(parsed.bankProfiles);
      setSquads(parsed.squads);
      setSettingsOpen(false);
      showToast(t.backupImportedToast);
    } catch {
      showToast(t.backupInvalidToast);
    }
  };

  const handleClearAllData = () => {
    clearAllStoredData();
    if (sharedBill) {
      setSharedBill(null);
      clearShareHashFromUrl();
    }
    const fresh = createEmptyBill();
    setBankProfiles([]);
    setSquads([]);
    setBills([fresh]);
    setActiveBillId(fresh.id);
    setActiveTab('input');
    showToast(t.allDataClearedToast);
  };

  const unpaidCount = Math.max(
    0,
    summary.activeParticipantsCount - summary.paidCount
  );

  const payerParticipant = activeBill.participants.find(
    (p) => p.id === activeBill.payer.participantId
  );

  const showFloatingTotalPill =
    !sharedBill &&
    activeTab === 'input' &&
    !isTotalCardVisible &&
    (summary.grandTotal > 0 ||
      activeBill.items.length > 0 ||
      (activeBill.equalBaseAmount ?? 0) > 0);

  const receiptCardBill = sharedBill ?? activeBill;
  const receiptCardSummary = sharedSummary ?? summary;

  return (
    <div className="relative min-h-dvh bg-[#F3F6F5] text-slate-900 transition-colors dark:bg-[#070B12] dark:text-slate-100">
      {/* Subtle Ambient Top Emerald Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_75%_65%_at_50%_-15%,rgba(16,185,129,0.14),transparent)] dark:bg-[radial-gradient(ellipse_75%_65%_at_50%_-15%,rgba(16,185,129,0.18),transparent)]"
      />

      <Header
        theme={theme}
        lang={lang}
        billTitle={receiptCardBill.title}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onNewBill={handleNewBill}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Main Mobile-First Container */}
      <main className="relative z-10 mx-auto max-w-lg px-4 pb-32 pt-4">
        {sharedBill && sharedSummary ? (
          <>
            <SharedBillBanner
              lang={lang}
              onSaveCopy={handleSaveSharedBill}
              onExit={handleExitSharedBill}
            />
            <SummaryTab
              bill={sharedBill}
              summary={sharedSummary}
              lang={lang}
              readOnly
              onTogglePaid={() => {}}
              onGoToInput={() => {}}
              onOpenQrModal={() => {}}
              onOpenReceiptCard={() => setReceiptCardOpen(true)}
              onNotify={showToast}
            />
          </>
        ) : (
          <>
            <InstallPwaBanner lang={lang} />

            {activeTab === 'input' && (
              <div className="space-y-4 animate-fade-slide-up">
                {/* Shop Name, Date & Travel Currency Strip */}
                <section className="rounded-3xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800/80 dark:bg-[#0F1623]">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]">
                    <div className="relative">
                      <Store className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={activeBill.title}
                        onChange={(e) =>
                          updateActiveBill((b) => ({
                            ...b,
                            title: e.target.value,
                          }))
                        }
                        placeholder={t.shopPlaceholder}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726]"
                      />
                    </div>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="date"
                        value={activeBill.date}
                        onChange={(e) =>
                          updateActiveBill((b) => ({
                            ...b,
                            date: e.target.value,
                          }))
                        }
                        aria-label={t.billDate}
                        className="font-mono-num w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-slate-200 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726] sm:w-auto"
                      />
                    </div>
                  </div>

                  <TravelCurrencyBar
                    currency={summary.currency}
                    lang={lang}
                    onChangeCurrency={handleChangeCurrency}
                  />
                </section>

                {/* Split Mode Switcher (Ikut Item vs Sama Rata) */}
                <div
                  role="tablist"
                  aria-label={t.splitModeLabel}
                  className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-white/85 p-1.5 shadow-2xs dark:border-slate-800/80 dark:bg-[#0F1623]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={splitMode === 'itemized'}
                    onClick={() => handleChangeSplitMode('itemized')}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                      splitMode === 'itemized'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/25'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    <span>{t.splitModeItemized}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={splitMode === 'equal'}
                    onClick={() => handleChangeSplitMode('equal')}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                      splitMode === 'equal'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/25'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" />
                    <span>{t.splitModeEqual}</span>
                  </button>
                </div>

                <PeopleSection
                  participants={activeBill.participants}
                  payer={activeBill.payer}
                  bankProfiles={bankProfiles}
                  squads={squads}
                  multiPayerEnabled={Boolean(activeBill.multiPayerEnabled)}
                  payments={activeBill.payments ?? {}}
                  summary={summary}
                  lang={lang}
                  onAddParticipants={handleAddParticipants}
                  onRemoveParticipant={handleRemoveParticipant}
                  onUpdatePayer={handleUpdatePayer}
                  onSaveBankProfile={handleSaveBankProfile}
                  onSaveSquad={handleSaveSquad}
                  onLoadSquad={handleLoadSquad}
                  onToggleMultiPayer={handleToggleMultiPayer}
                  onUpdatePayment={handleUpdatePayment}
                  onPreviewQr={() => setQrModalOpen(true)}
                  onNotify={showToast}
                />

                {splitMode === 'equal' ? (
                  <EqualSplitSection
                    equalBaseAmount={activeBill.equalBaseAmount ?? 0}
                    participants={activeBill.participants}
                    summary={summary}
                    lang={lang}
                    onChangeBaseAmount={handleChangeEqualBaseAmount}
                  />
                ) : (
                  <MenuSection
                    items={activeBill.items}
                    participants={activeBill.participants}
                    currency={summary.currency}
                    lang={lang}
                    onAddItem={handleAddItem}
                    onUpdateItem={handleUpdateItem}
                    onDeleteItem={handleDeleteItem}
                    onToggleAssignee={handleToggleAssignee}
                    onCycleShareWeight={handleCycleShareWeight}
                    onAssignAll={handleAssignAll}
                    onSponsorItem={handleSponsorItem}
                    onOpenSmartPaste={() => setSmartPasteOpen(true)}
                  />
                )}

                <TaxEngineSection
                  tax={activeBill.tax}
                  summary={summary}
                  lang={lang}
                  totalCardRef={totalCardRef}
                  onUpdateTax={handleUpdateTax}
                  onGoToSummary={() => setActiveTab('summary')}
                />
              </div>
            )}

            {activeTab === 'summary' && (
              <SummaryTab
                bill={activeBill}
                summary={summary}
                lang={lang}
                onTogglePaid={handleTogglePaid}
                onGoToInput={() => setActiveTab('input')}
                onOpenQrModal={() => setQrModalOpen(true)}
                onOpenReceiptCard={() => setReceiptCardOpen(true)}
                onNotify={showToast}
              />
            )}

            {activeTab === 'history' && (
              <HistoryTab
                bills={bills}
                activeBillId={activeBill.id}
                lang={lang}
                onSelectBill={handleSelectBill}
                onNewBill={handleNewBill}
                onDuplicateGroup={handleDuplicateGroup}
                onDeleteBill={handleDeleteBill}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Live Grand Total Pill (when scrolled away from bottom total card on Input Tab) */}
      {showFloatingTotalPill && !toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[92px] z-20 flex justify-center px-4">
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(10);
              setActiveTab('summary');
            }}
            className="animate-pill-rise pointer-events-auto inline-flex items-center gap-3 rounded-full border border-emerald-500/35 bg-slate-900/92 py-2 pl-4 pr-2.5 text-white shadow-[0_12px_30px_-6px_rgba(0,0,0,0.45)] backdrop-blur-xl transition hover:border-emerald-400/60 active:scale-95 dark:bg-[#0F1B26]/95"
          >
            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {t.grandTotal}
              </span>
              <span className="font-mono-num text-sm font-extrabold text-white">
                {formatCurrency(summary.grandTotal, summary.currency)}
              </span>
              {summary.isForeignCurrency && (
                <span className="font-mono-num text-[10px] font-bold text-emerald-300">
                  ≈ {formatRM(summary.grandTotalMYR)}
                </span>
              )}
            </div>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.8} />
            </span>
          </button>
        </div>
      )}

      {/* Floating Glass Bottom Navigation */}
      {!sharedBill && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          lang={lang}
          unassignedCount={summary.unassignedItemsCount}
          unpaidCount={unpaidCount}
          historyCount={bills.length}
        />
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        lang={lang}
        theme={theme}
        bankProfiles={bankProfiles}
        squads={squads}
        onClose={() => setSettingsOpen(false)}
        onChangeLang={setLang}
        onChangeTheme={setTheme}
        onDeleteBankProfile={handleDeleteBankProfile}
        onDeleteSquad={handleDeleteSquad}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onClearAllData={handleClearAllData}
      />

      <SmartPasteModal
        open={smartPasteOpen}
        lang={lang}
        currency={summary.currency}
        onClose={() => setSmartPasteOpen(false)}
        onImport={handleSmartPasteImport}
      />

      <DuitNowQrModal
        open={qrModalOpen}
        qrCodeDataUrl={activeBill.payer.qrCodeDataUrl}
        payerName={payerParticipant?.name ?? ''}
        bankName={activeBill.payer.bankName}
        accountNumber={activeBill.payer.accountNumber}
        grandTotal={summary.grandTotal}
        grandTotalMYR={summary.grandTotalMYR}
        currency={summary.currency}
        lang={lang}
        onClose={() => setQrModalOpen(false)}
        onNotify={showToast}
      />

      <ReceiptCardModal
        open={receiptCardOpen}
        bill={receiptCardBill}
        summary={receiptCardSummary}
        lang={lang}
        defaultTheme={theme}
        onClose={() => setReceiptCardOpen(false)}
        onNotify={showToast}
      />

      {/* Interactive Toast Notification (with 5s Undo + Progress Bar) */}
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-none fixed inset-x-0 bottom-[94px] z-50 flex justify-center px-4"
        >
          <div className="animate-pop-in pointer-events-auto relative overflow-hidden rounded-2xl border border-emerald-500/35 bg-slate-900/95 px-4 py-2.5 text-xs font-bold text-slate-100 shadow-2xl backdrop-blur-xl dark:border-emerald-500/40 dark:bg-[#101C28]/95">
            <div className="flex items-center gap-3">
              <span className="max-w-[240px] truncate text-emerald-300">
                {toast.message}
              </span>
              {toast.onUndo && toast.undoLabel && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.vibrate?.(10);
                    const undoFn = toast.onUndo;
                    setToast(null);
                    undoFn?.();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 transition hover:bg-emerald-400 active:scale-95"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{toast.undoLabel}</span>
                </button>
              )}
            </div>

            {/* Animated 5-second progress bar for Undo Toasts */}
            {toast.onUndo && (
              <div className="animate-toast-progress absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-emerald-400 to-teal-400" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
