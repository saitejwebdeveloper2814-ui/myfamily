import { Lock, Unlock } from 'lucide-react';
import type { ActiveSection } from '../types';

interface HeaderProps {
  activeSection: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  isSpecialUnlocked: boolean;
}

export function Header({ activeSection, onNavigate, isSpecialUnlocked }: HeaderProps) {
  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'welcome', label: 'Welcome' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'folders', label: 'Folders' },
    { id: 'profiles', label: 'Profiles' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E7E5E0]">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand logo and wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="inline-flex items-center gap-2.5 font-display text-2xl font-semibold tracking-tight text-[#18181B] hover:text-[#1E4D3B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B]"
        >
          <img
            src="/assets/aistudio/family_logo_83a9a057.png"
            alt="My Family logo"
            className="w-9 h-9 object-contain rounded-md bg-white p-0.5 border border-[#E7E5E0] shrink-0"
          />
          <span>My Family</span>
        </button>

        {/* Zone 2: 4 single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D3B] ${
                  isActive
                    ? 'text-[#1E4D3B] border-[#1E4D3B]'
                    : 'text-[#57534E] border-transparent hover:text-[#18181B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('special')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D3B] ${
              activeSection === 'special'
                ? 'bg-[#18181B] text-white'
                : 'bg-[#1E4D3B] text-white hover:bg-[#173B2D]'
            }`}
          >
            {isSpecialUnlocked ? (
              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isSpecialUnlocked ? 'Special Portal' : 'Special Portal'}</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <div className="md:hidden border-t border-[#E7E5E0] px-4 py-2 flex items-center justify-around gap-2 bg-[#FAF9F6]">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`text-xs font-medium px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'bg-[#1E4D3B]/10 text-[#1E4D3B]' : 'text-[#57534E]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
