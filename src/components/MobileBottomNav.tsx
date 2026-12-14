import { Camera, Sprout } from 'lucide-react';
import type { ActiveTab } from '../types/krishi';
import type { UIStrings } from '../data/translations';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  t: UIStrings;
}

export function MobileBottomNav({ activeTab, onTabChange, t }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 backdrop-blur-md border-t border-emerald-950/10 shadow-[0_-6px_24px_rgba(15,41,30,0.08)]"
    >
      <div className="grid grid-cols-2 max-w-md mx-auto">
        <button
          type="button"
          aria-current={activeTab === 'advisory' ? 'page' : undefined}
          onClick={() => onTabChange('advisory')}
          className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-3 py-2 transition-colors cursor-pointer ${
            activeTab === 'advisory'
              ? 'text-emerald-800 font-semibold'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span
            className={`inline-flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
              activeTab === 'advisory' ? 'bg-emerald-100 text-emerald-800' : ''
            }`}
          >
            <Sprout className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] leading-tight whitespace-nowrap">{t.tabAdvisory}</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'scan' ? 'page' : undefined}
          onClick={() => onTabChange('scan')}
          className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-3 py-2 transition-colors cursor-pointer ${
            activeTab === 'scan'
              ? 'text-emerald-800 font-semibold'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span
            className={`inline-flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
              activeTab === 'scan' ? 'bg-emerald-100 text-emerald-800' : ''
            }`}
          >
            <Camera className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-[11px] leading-tight whitespace-nowrap">{t.tabScan}</span>
        </button>
      </div>
    </nav>
  );
}
