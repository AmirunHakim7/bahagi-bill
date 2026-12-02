import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  Image as ImageIcon,
  Loader2,
  Percent,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type { CurrencyConfig, Language } from '../types';
import { formatCurrency } from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { scanReceiptImage } from '../utils/ocr';
import {
  parseReceiptText,
  type ParsedReceiptItem,
} from '../utils/receiptParser';

export interface DetectedReceiptCharges {
  serviceChargeRate?: number;
  sstRate?: number;
  discountAmount?: number;
}

interface SmartPasteModalProps {
  open: boolean;
  lang: Language;
  currency?: CurrencyConfig;
  onClose: () => void;
  onImport: (
    items: ParsedReceiptItem[],
    detectedCharges?: DetectedReceiptCharges
  ) => void;
}

type ModalTab = 'text' | 'image';

export function SmartPasteModal({
  open,
  lang,
  currency,
  onClose,
  onImport,
}: SmartPasteModalProps) {
  const t = getTranslations(lang);
  const [activeTab, setActiveTab] = useState<ModalTab>('text');
  const [rawText, setRawText] = useState('');
  const [priceIsLineTotal, setPriceIsLineTotal] = useState(false);
  const [deselectedIndices, setDeselectedIndices] = useState<Record<number, boolean>>({});
  const [applyDetectedCharges, setApplyDetectedCharges] = useState(true);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  // OCR Image Scan states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrScanning, setOcrScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrSuccess, setOcrSuccess] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const scanRunIdRef = useRef(0);

  useEffect(() => {
    if (!open) {
      scanRunIdRef.current += 1;
      setPreviewUrl(null);
      setOcrScanning(false);
      setOcrProgress(0);
      setOcrError(null);
      setOcrSuccess(false);
      setPasteFeedback(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  // Cleanup object URL when preview changes or unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const parsed = useMemo(
    () => parseReceiptText(rawText, priceIsLineTotal),
    [rawText, priceIsLineTotal]
  );

  const handleTextChange = (next: string) => {
    setRawText(next);
    setDeselectedIndices({});
  };

  if (!open) return null;

  const hasDetectedCharges =
    parsed.detectedServiceChargeRate !== undefined ||
    parsed.detectedSstRate !== undefined ||
    (parsed.detectedDiscount !== undefined && parsed.detectedDiscount > 0);

  const selectedItems = parsed.items.filter((_, idx) => !deselectedIndices[idx]);

  const toggleItem = (idx: number) => {
    setDeselectedIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handlePasteClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text.trim()) {
          handleTextChange(text);
          setPasteFeedback(lang === 'ms' ? 'Ditampal!' : 'Pasted!');
          setTimeout(() => setPasteFeedback(null), 1500);
          return;
        }
      }
      setPasteFeedback(
        lang === 'ms' ? 'Tekan & tampal dalam kotak teks' : 'Tap & paste inside the text box'
      );
      setTimeout(() => setPasteFeedback(null), 2200);
    } catch {
      setPasteFeedback(
        lang === 'ms' ? 'Tekan & tampal dalam kotak teks' : 'Tap & paste inside the text box'
      );
      setTimeout(() => setPasteFeedback(null), 2200);
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const currentRunId = ++scanRunIdRef.current;
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    setOcrError(null);
    setOcrSuccess(false);
    setOcrScanning(true);
    setOcrProgress(5);

    try {
      const recognizedText = await scanReceiptImage(file, (pct) => {
        if (scanRunIdRef.current === currentRunId) {
          setOcrProgress(pct);
        }
      });

      if (scanRunIdRef.current !== currentRunId) return;

      if (!recognizedText.trim()) {
        setOcrError(t.ocrScanError);
        return;
      }

      navigator.vibrate?.(12);
      setRawText(recognizedText);
      setDeselectedIndices({});
      setPriceIsLineTotal(true); // Physical receipts print line totals
      setOcrSuccess(true);
    } catch {
      if (scanRunIdRef.current === currentRunId) {
        setOcrError(t.ocrScanError);
      }
    } finally {
      if (scanRunIdRef.current === currentRunId) {
        setOcrScanning(false);
      }
    }
  };

  const handleConfirmImport = () => {
    if (selectedItems.length === 0) return;
    navigator.vibrate?.(12);
    const charges: DetectedReceiptCharges | undefined =
      hasDetectedCharges && applyDetectedCharges
        ? {
            serviceChargeRate: parsed.detectedServiceChargeRate,
            sstRate: parsed.detectedSstRate,
            discountAmount: parsed.detectedDiscount,
          }
        : undefined;
    onImport(selectedItems, charges);
    setRawText('');
    setDeselectedIndices({});
    setPreviewUrl(null);
    setOcrSuccess(false);
    setOcrError(null);
    setOcrProgress(0);
    onClose();
  };

  const fmt = (val: number) => formatCurrency(val, currency);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.smartPasteTitle}
    >
      <div
        className="animate-sheet-up flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F1623] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (Mobile) */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {t.smartPasteTitle}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.smartPasteDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            aria-label={t.closeBtn}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2-Tab Pill Switcher (Teks vs Imbas Gambar) */}
        <div className="px-5 pb-3">
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#0B101B]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'text'}
              onClick={() => {
                navigator.vibrate?.(6);
                setActiveTab('text');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                activeTab === 'text'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{t.ocrTabText}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'image'}
              onClick={() => {
                navigator.vibrate?.(6);
                setActiveTab('image');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                activeTab === 'image'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{t.ocrTabImage}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 pb-4">
          {activeTab === 'text' ? (
            <>
              {/* Quick Actions Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-emerald-500/50 hover:text-emerald-600 active:scale-95 dark:border-slate-700/80 dark:bg-[#151F32] dark:text-slate-200 dark:hover:text-emerald-300"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>{lang === 'ms' ? 'Tampal' : 'Paste'}</span>
                  </button>
                </div>

                {rawText && (
                  <button
                    type="button"
                    onClick={() => {
                      handleTextChange('');
                      setOcrSuccess(false);
                    }}
                    className="text-xs font-semibold text-slate-400 transition hover:text-rose-500"
                  >
                    {t.clearAllBtn}
                  </button>
                )}
              </div>

              {pasteFeedback && (
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {pasteFeedback}
                </p>
              )}

              {/* Receipt Textarea */}
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder={t.smartPastePlaceholder}
                className="font-mono-num w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:bg-[#0F1726]"
              />
            </>
          ) : (
            /* Tab 2: Camera & Gallery Receipt OCR */
            <div className="space-y-3 animate-fade-slide-up">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageFileSelected}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileSelected}
                className="hidden"
              />

              {/* Two Prominent Tactile Capture / Gallery Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={ocrScanning}
                  onClick={() => {
                    navigator.vibrate?.(8);
                    cameraInputRef.current?.click();
                  }}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-500/45 bg-emerald-500/[0.06] px-3 py-4 text-center transition hover:border-emerald-500/80 hover:bg-emerald-500/[0.11] active:scale-[0.98] disabled:opacity-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/30">
                    <Camera className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
                    {t.ocrTakePhoto}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={ocrScanning}
                  onClick={() => {
                    navigator.vibrate?.(8);
                    galleryInputRef.current?.click();
                  }}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-500/40 bg-sky-500/[0.06] px-3 py-4 text-center transition hover:border-sky-500/75 hover:bg-sky-500/[0.11] active:scale-[0.98] disabled:opacity-50"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-sm shadow-sky-500/30">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-extrabold text-sky-800 dark:text-sky-200">
                    {t.ocrChooseGallery}
                  </span>
                </button>
              </div>

              {/* Image Preview + Live OCR Progress */}
              {previewUrl && (
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-[#0B101B]">
                  <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700">
                    <img
                      src={previewUrl}
                      alt="Receipt preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    {ocrScanning ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{t.ocrScanning}</span>
                          </span>
                          <span className="font-mono-num">{ocrProgress}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-200"
                            style={{ width: `${Math.max(8, ocrProgress)}%` }}
                          />
                        </div>
                      </div>
                    ) : ocrSuccess ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{t.ocrScanSuccess}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('text')}
                          className="text-[11px] font-semibold text-sky-600 underline underline-offset-2 hover:text-sky-500 dark:text-sky-400"
                        >
                          {lang === 'ms' ? 'Sunting teks mentah OCR' : 'Edit raw OCR text'}
                        </button>
                      </div>
                    ) : ocrError ? (
                      <div className="flex items-start gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{ocrError}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Standalone error if preview wasn't set */}
              {!previewUrl && ocrError && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/[0.08] p-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{ocrError}</span>
                </div>
              )}

              {/* Subtle 100% On-Device Privacy Note */}
              <div className="flex items-center gap-1.5 px-1 text-[11px] text-slate-400 dark:text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{t.ocrPrivacyNote}</span>
              </div>
            </div>
          )}

          {/* Line Total Pricing Toggle */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-[#0B101B]">
            <input
              type="checkbox"
              checked={priceIsLineTotal}
              onChange={(e) => setPriceIsLineTotal(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-emerald-500"
            />
            <span className="leading-snug text-slate-600 dark:text-slate-300">
              {t.priceIsLineTotalLabel}
            </span>
          </label>

          {/* Detected Charges / Discount Banner */}
          {hasDetectedCharges && (
            <div className="rounded-2xl border border-violet-500/30 bg-violet-500/[0.08] p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={applyDetectedCharges}
                  onChange={(e) => setApplyDetectedCharges(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-violet-500"
                />
                <div className="flex-1">
                  <p className="text-[11px] font-bold text-violet-800 dark:text-violet-200">
                    {t.detectedChargesNote}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {parsed.detectedServiceChargeRate !== undefined && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">
                        <Percent className="h-3 w-3" />
                        SC {parsed.detectedServiceChargeRate}%
                      </span>
                    )}
                    {parsed.detectedSstRate !== undefined && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-700 dark:text-sky-300">
                        <Percent className="h-3 w-3" />
                        SST {parsed.detectedSstRate}%
                      </span>
                    )}
                    {parsed.detectedDiscount !== undefined &&
                      parsed.detectedDiscount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                          <Tag className="h-3 w-3" />
                          -{fmt(parsed.detectedDiscount)}
                        </span>
                      )}
                  </div>
                </div>
              </label>
            </div>
          )}

          {/* Live Parsed Items Preview */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.parsedPreviewTitle}
              </span>
              {parsed.items.length > 0 && (
                <span className="font-mono-num rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {selectedItems.length}/{parsed.items.length}
                </span>
              )}
            </div>

            {parsed.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
                {t.noItemsDetected}
              </div>
            ) : (
              <div className="space-y-1.5">
                {parsed.items.map((item, idx) => {
                  const isSelected = !deselectedIndices[idx];
                  const lineTotal = item.price * item.quantity;
                  return (
                    <button
                      key={`${item.name}-${idx}`}
                      type="button"
                      onClick={() => toggleItem(idx)}
                      className={`flex w-full items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition active:scale-[0.99] ${
                        isSelected
                          ? 'border-emerald-500/40 bg-emerald-500/[0.06] dark:border-emerald-500/35 dark:bg-emerald-500/[0.08]'
                          : 'border-slate-200/70 bg-slate-50/50 opacity-55 dark:border-slate-800 dark:bg-[#0B101B]'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {item.quantity > 1 && (
                            <span className="font-mono-num rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {item.quantity}x
                            </span>
                          )}
                          <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {item.name}
                          </span>
                        </div>
                        {item.quantity > 1 && (
                          <p className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                            @{fmt(item.price)}
                          </p>
                        )}
                      </div>
                      <span className="font-mono-num shrink-0 text-xs font-extrabold text-slate-900 dark:text-white">
                        {fmt(lineTotal)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Import CTA */}
        <div className="border-t border-slate-200/80 bg-slate-50/90 px-5 py-3.5 pb-safe dark:border-slate-800 dark:bg-[#0B101B]">
          <button
            type="button"
            disabled={selectedItems.length === 0 || ocrScanning}
            onClick={handleConfirmImport}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-40 disabled:shadow-none"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {t.importItemsBtn}
              {selectedItems.length > 0 ? ` (${selectedItems.length})` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
