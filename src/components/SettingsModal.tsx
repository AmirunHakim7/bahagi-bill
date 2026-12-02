import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Database,
  Download,
  Globe,
  Moon,
  QrCode,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { Language, SavedBankProfile, SavedSquad, Theme } from '../types';
import { getTranslations } from '../utils/i18n';

interface SettingsModalProps {
  open: boolean;
  lang: Language;
  theme: Theme;
  bankProfiles: SavedBankProfile[];
  squads: SavedSquad[];
  onClose: () => void;
  onChangeLang: (lang: Language) => void;
  onChangeTheme: (theme: Theme) => void;
  onDeleteBankProfile: (id: string) => void;
  onDeleteSquad: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onClearAllData: () => void;
}

export function SettingsModal({
  open,
  lang,
  theme,
  bankProfiles,
  squads,
  onClose,
  onChangeLang,
  onChangeTheme,
  onDeleteBankProfile,
  onDeleteSquad,
  onExportBackup,
  onImportBackup,
  onClearAllData,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const t = getTranslations(lang);

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onImportBackup(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
    >
      <div
        className="animate-sheet-up flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-slate-800 dark:bg-[#0F1623]/95 sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-[#151F32] dark:text-slate-300"
            aria-label={t.closeBtn}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pb-safe">
          {/* Language Switcher */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t.languageLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeLang('ms')}
                className={`rounded-2xl border py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                  lang === 'ms'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400'
                }`}
              >
                🇲🇾 Bahasa Melayu
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`rounded-2xl border py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                  lang === 'en'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400'
                }`}
              >
                🇬🇧 English
              </button>
            </div>
          </div>

          {/* Theme Switcher */}
          <div>
            <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              {t.themeLabel}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                  theme === 'dark'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>{t.darkMode}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                  theme === 'light'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B101B] dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>{t.lightMode}</span>
              </button>
            </div>
          </div>

          {/* Saved Squads ("Geng Makan") */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Users className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t.savedSquadsSection}</span>
            </div>
            {squads.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-400 dark:border-slate-800">
                {t.noSavedSquads}
              </p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto">
                {squads.map((squad) => (
                  <div
                    key={squad.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#0B101B]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-slate-800 dark:text-slate-100">
                          {squad.name}
                        </span>
                        <span className="font-mono-num shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          {squad.members.length}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {squad.members.map((m) => m.name).join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteSquad(squad.id)}
                      className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-500"
                      aria-label={`Delete ${squad.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Bank Profiles */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Building2 className="h-3.5 w-3.5 text-amber-500" />
              <span>{t.savedBanksSection}</span>
            </div>
            {bankProfiles.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs text-slate-400 dark:border-slate-800">
                {t.noSavedBanks}
              </p>
            ) : (
              <div className="max-h-36 space-y-1.5 overflow-y-auto">
                {bankProfiles.map((bp) => (
                  <div
                    key={bp.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#0B101B]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-slate-800 dark:text-slate-100">
                          {bp.ownerName}
                        </span>
                        {bp.qrCodeDataUrl && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#ED2E67]/15 px-1.5 py-0.5 text-[9px] font-extrabold text-[#ED2E67] dark:text-[#FF7AA2]">
                            <QrCode className="h-2.5 w-2.5" />
                            QR
                          </span>
                        )}
                      </div>
                      <div className="font-mono-num truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {[bp.bankName, bp.accountNumber]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteBankProfile(bp.id)}
                      className="ml-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-500"
                      aria-label={`Delete ${bp.ownerName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Backup & Restore (JSON) */}
          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Database className="h-3.5 w-3.5 text-sky-500" />
              <span>{t.backupSectionTitle}</span>
            </div>
            <input
              ref={backupFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFileChange}
              className="hidden"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.vibrate?.(10);
                  onExportBackup();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:border-emerald-500/45 hover:text-emerald-700 active:scale-[0.98] dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-slate-200 dark:hover:text-emerald-300"
              >
                <Download className="h-3.5 w-3.5 text-emerald-500" />
                <span>{t.exportBackupBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.vibrate?.(10);
                  backupFileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 transition hover:border-sky-500/45 hover:text-sky-700 active:scale-[0.98] dark:border-slate-700/80 dark:bg-[#0B101B] dark:text-slate-200 dark:hover:text-sky-300"
              >
                <Upload className="h-3.5 w-3.5 text-sky-500" />
                <span>{t.importBackupBtn}</span>
              </button>
            </div>
          </div>

          {/* Clear All Stored Data */}
          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  navigator.vibrate?.(10);
                  setConfirmClear(true);
                  return;
                }
                navigator.vibrate?.(15);
                onClearAllData();
                setConfirmClear(false);
                onClose();
              }}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-[0.98] ${
                confirmClear
                  ? 'border-rose-500 bg-rose-600 text-white shadow-md shadow-rose-500/25 hover:bg-rose-500'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400'
              }`}
            >
              <Trash2 className="h-4 w-4" />
              <span>
                {confirmClear ? t.clearAllDataConfirmBtn : t.clearAllDataBtn}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
