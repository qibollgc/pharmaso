import { useState } from 'react';
import {
  AlertTriangle,
  BriefcaseMedical,
  ClipboardEdit,
  FolderArchive,
  Menu,
  Pill,
  Printer,
  X,
} from 'lucide-react';
import type { ActiveTab } from '../types/stockOpname';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  rekapanCount: number;
  expiredCount: number;
  isSaving: boolean;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  primaryActionDisabled?: boolean;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: typeof ClipboardEdit;
}> = [
  { id: 'form', label: 'Input SO', icon: ClipboardEdit },
  { id: 'rekap', label: 'Blanko Cetak', icon: Printer },
  { id: 'riwayat', label: 'Rekapan', icon: FolderArchive },
  { id: 'expired', label: 'Obat Expired', icon: AlertTriangle },
  { id: 'troley', label: 'Troley Emergensi', icon: BriefcaseMedical },
  { id: 'master', label: 'Master Obat', icon: Pill },
];

export function Header({
  activeTab,
  onSelectTab,
  rekapanCount,
  expiredCount,
  isSaving,
  onPrimaryAction,
  primaryActionLabel,
  primaryActionDisabled = false,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  const navContent = (
    <div className="flex flex-col h-full">
      {/* Brand Wordmark */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('form')}
          className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] rounded"
        >
          <div className="text-lg font-bold tracking-tight text-[#0F172A] leading-tight">
            PharmaSO
          </div>
          <div className="text-[11px] font-medium text-[#64748B]">
            Stock Opname Obat
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F5F9] cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="px-4 pt-4 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onPrimaryAction();
            setMobileOpen(false);
          }}
          disabled={isSaving || primaryActionDisabled}
          className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
        >
          {isSaving ? 'Menyimpan...' : primaryActionLabel}
        </button>
      </div>

      {/* Vertical Navigation Links */}
      <nav
        aria-label="Navigasi utama"
        className="flex-1 px-3 py-3 space-y-1 overflow-y-auto"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showRekapanCount = item.id === 'riwayat' && rekapanCount > 0;
          const showExpiredCount = item.id === 'expired' && expiredCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
                active
                  ? item.id === 'expired'
                    ? 'bg-[#FEF2F2] text-[#B91C1C] font-semibold'
                    : 'bg-[#F0FDFA] text-[#0F766E] font-semibold'
                  : 'text-[#475569] font-medium hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active
                      ? item.id === 'expired'
                        ? 'text-[#B91C1C]'
                        : 'text-[#0F766E]'
                      : item.id === 'expired' && expiredCount > 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#64748B]'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {showRekapanCount && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    active ? 'text-[#0F766E]' : 'text-[#64748B]'
                  }`}
                >
                  {rekapanCount}
                </span>
              )}
              {showExpiredCount && (
                <span className="text-xs font-mono font-semibold tabular-nums text-[#B91C1C]">
                  {expiredCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-white border-b border-[#E2E8F0] h-14 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 -ml-1.5 text-[#334155] hover:bg-[#F1F5F9] rounded-md cursor-pointer shrink-0"
            aria-label="Buka menu navigasi"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleSelect('form')}
            className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap cursor-pointer"
          >
            PharmaSO
          </button>
        </div>
        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={isSaving || primaryActionDisabled}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isSaving ? 'Menyimpan...' : primaryActionLabel}
        </button>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white h-full border-r border-[#E2E8F0] shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar Panel */}
      <aside className="no-print hidden md:flex md:flex-col md:w-60 md:shrink-0 md:sticky md:top-0 md:h-screen bg-white border-r border-[#E2E8F0]">
        {navContent}
      </aside>
    </>
  );
}
