import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, LogOut, Sprout } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveTab, Language } from '../types/krishi';
import type { UIStrings } from '../data/translations';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  isLiveTelemetry: boolean;
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  t: UIStrings;
}

const LANGUAGES: Array<{ code: Language; label: string; ariaLabel: string }> = [
  { code: 'en', label: 'EN', ariaLabel: 'Switch language to English' },
  { code: 'hi', label: 'हिन्दी', ariaLabel: 'Switch language to Hindi' },
  { code: 'mr', label: 'मराठी', ariaLabel: 'Switch language to Marathi' },
];

function GoogleGlyph() {
  return (
    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function Header({
  activeTab,
  onTabChange,
  language,
  onLanguageChange,
  isLiveTelemetry,
  user,
  authReady,
  authBusy,
  onSignIn,
  onSignOut,
  t,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const userInitial = (user?.displayName || user?.email || 'F').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 h-14 bg-[#0F291E]/95 backdrop-blur-md border-b border-emerald-900/60 text-white shadow-sm">
      <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-5">
        {/* Brand + Real Live Telemetry Indicator */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-inner shrink-0">
            <Sprout className="w-4.5 h-4.5 text-emerald-950 stroke-[2.4]" aria-hidden="true" />
          </div>
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-white whitespace-nowrap">
            KrishiAI
          </span>
          <span
            className="hidden xs:inline-flex sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 whitespace-nowrap shrink-0"
            title={
              isLiveTelemetry
                ? 'Connected to live Open-Meteo & Wikipedia feeds'
                : 'Using offline fallback data'
            }
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  isLiveTelemetry ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  isLiveTelemetry ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </span>
            {t.liveBadge}
          </span>
        </div>

        {/* Desktop 2-Tab Pill Switcher */}
        <nav
          aria-label="Primary sections"
          role="tablist"
          className="hidden md:flex items-center p-1 rounded-full bg-white/10 border border-white/15 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'advisory'}
            onClick={() => onTabChange('advisory')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
              activeTab === 'advisory'
                ? 'bg-emerald-400 text-emerald-950 shadow-sm'
                : 'text-emerald-100/85 hover:text-white'
            }`}
          >
            <Sprout className="w-4 h-4" aria-hidden="true" />
            {t.tabAdvisory}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scan'}
            onClick={() => onTabChange('scan')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
              activeTab === 'scan'
                ? 'bg-emerald-400 text-emerald-950 shadow-sm'
                : 'text-emerald-100/85 hover:text-white'
            }`}
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            {t.tabScan}
          </button>
        </nav>

        {/* Right Controls: Language Toggle + Google Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Language selector"
            className="flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 shrink-0"
          >
            {LANGUAGES.map((item) => {
              const active = language === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  aria-label={item.ariaLabel}
                  aria-pressed={active}
                  onClick={() => onLanguageChange(item.code)}
                  className={`px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F291E] shadow-xs'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Google Account Control */}
          {!authReady ? (
            <div
              aria-hidden="true"
              className="w-8 h-8 rounded-full bg-white/10 animate-pulse shrink-0"
            />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-label="Account menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-1.5 pl-1 pr-2 sm:pr-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 transition-colors cursor-pointer"
              >
                {user.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Farmer profile'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-emerald-400 text-emerald-950 font-bold text-xs flex items-center justify-center shrink-0">
                    {userInitial}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate text-xs font-semibold text-white">
                  {user.displayName?.split(' ')[0] || 'Farmer'}
                </span>
              </button>

              {menuOpen && (
                <div
                  role="dialog"
                  aria-label="Google account details"
                  className="absolute right-0 top-[calc(100%+8px)] w-64 rounded-2xl bg-white text-slate-900 shadow-xl border border-emerald-950/10 p-4 space-y-3 z-50"
                >
                  <div className="space-y-0.5 border-b border-slate-100 pb-3">
                    <div className="font-display font-bold text-sm text-slate-900 truncate">
                      {user.displayName || 'Farmer'}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    <div className="pt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.profileSynced}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-800 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.signOut}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              aria-label="Sign in with Google"
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 text-slate-900 text-xs font-semibold shadow-xs transition-colors disabled:opacity-70 cursor-pointer whitespace-nowrap shrink-0"
            >
              {authBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-800" aria-hidden="true" />
              ) : (
                <GoogleGlyph />
              )}
              <span>{authBusy ? t.signingIn : t.signInGoogle}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
