import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import type { Language } from '../types';
import { getTranslations } from '../utils/i18n';
import { dismissPwaPrompt, isPwaDismissed } from '../utils/storage';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallPwaBannerProps {
  lang: Language;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIosDevice && isSafari;
}

export function InstallPwaBanner({ lang }: InstallPwaBannerProps) {
  const t = getTranslations(lang);
  const [dismissed, setDismissed] = useState<boolean>(
    () => isPwaDismissed() || isStandaloneMode()
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    setIsIos(detectIosSafari());

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [dismissed]);

  if (dismissed || (!deferredPrompt && !isIos)) {
    return null;
  }

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    navigator.vibrate?.(10);
    await deferredPrompt.prompt();
    try {
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDismissed(true);
      }
    } catch {
      // Ignore userChoice errors
    } finally {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    navigator.vibrate?.(6);
    dismissPwaPrompt();
    setDismissed(true);
  };

  return (
    <div className="mb-3 animate-fade-slide-up overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-2.5 backdrop-blur-md dark:border-emerald-500/25 dark:bg-emerald-500/[0.1]">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
          {deferredPrompt ? (
            <Smartphone className="h-4 w-4" />
          ) : (
            <Share className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs font-extrabold text-emerald-900 dark:text-emerald-100">
            {t.installAppTitle}
          </div>
          <p className="truncate text-[11px] text-emerald-800/80 dark:text-emerald-200/80">
            {deferredPrompt ? t.installAppDesc : t.installIosHint}
          </p>
        </div>

        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 shadow-xs transition hover:bg-emerald-400 active:scale-95"
          >
            <Download className="h-3 w-3" strokeWidth={2.6} />
            <span>{t.installAppBtn}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.closeBtn}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-emerald-700/70 transition hover:bg-emerald-500/15 hover:text-emerald-900 dark:text-emerald-300/70 dark:hover:text-emerald-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
