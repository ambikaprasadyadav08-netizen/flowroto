import { ChevronDown, LogOut, Menu, Moon, Shield, Sun, User, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getInitials } from '../lib/api';
import { ActiveView, AuthUser } from '../types';

interface HeaderProps {
  activeView: ActiveView;
  user: AuthUser | null;
  darkMode: boolean;
  onNavigate: (view: ActiveView) => void;
  onOpenUpload: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onToggleTheme: () => void;
  onLogout: () => void;
  onOpenMyProfile: () => void;
}

export function Header({
  activeView,
  user,
  darkMode,
  onNavigate,
  onOpenUpload,
  onOpenAuth,
  onToggleTheme,
  onLogout,
  onOpenMyProfile,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navItems: Array<{ label: string; onClick: () => void; active: boolean }> = [
    { label: 'Explore', onClick: () => onNavigate('explore'), active: activeView === 'explore' },
    { label: 'Collections', onClick: () => onNavigate('collections'), active: activeView === 'collections' },
    { label: 'Creators', onClick: () => onNavigate('creators'), active: activeView === 'creators' },
    { label: 'Upload', onClick: onOpenUpload, active: false },
    { label: 'Dashboard', onClick: () => (user ? onNavigate('dashboard') : onOpenAuth('login')), active: activeView === 'dashboard' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 dark:border-neutral-800/80 bg-[#FAFAFA]/92 dark:bg-[#0A0A0C]/92 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="font-display text-xl font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9381E]"
        >
          MediaShare
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9381E] ${
                item.active
                  ? 'text-neutral-950 dark:text-white border-[#D9381E] dark:border-[#F05237]'
                  : 'text-neutral-600 dark:text-neutral-400 border-transparent hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary action or account control */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 py-1.5 pl-1.5 pr-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] text-neutral-900 dark:text-neutral-100 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-expanded={menuOpen}
              >
                <span
                  className="w-6 h-6 rounded-md text-[11px] font-semibold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {getInitials(user.displayName)}
                </span>
                <span className="text-sm font-medium max-w-[110px] truncate hidden sm:inline">
                  {user.displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121216] shadow-lg py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-neutral-100 dark:border-neutral-800/80">
                    <p className="text-sm font-semibold text-neutral-950 dark:text-white truncate">{user.displayName}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">@{user.username}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenMyProfile();
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-neutral-500" />
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate('admin');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-neutral-500" />
                    Admin Panel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    {darkMode ? <Sun className="w-4 h-4 text-neutral-500" /> : <Moon className="w-4 h-4 text-neutral-500" />}
                    {darkMode ? 'Light Theme' : 'Dark Theme'}
                  </button>
                  <div className="my-1 border-t border-neutral-100 dark:border-neutral-800/80" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-[#D9381E] dark:text-[#F05237] hover:bg-neutral-50 dark:hover:bg-neutral-800/60 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 rounded-lg bg-[#D9381E] hover:bg-[#BF2F18] dark:bg-[#F05237] dark:hover:bg-[#E04228] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9381E]"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/70 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-[#0A0A0C] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.onClick();
                setMobileOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                item.active
                  ? 'bg-neutral-200/70 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 mt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onToggleTheme();
                setMobileOpen(false);
              }}
              className="flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 dark:text-neutral-300 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {darkMode ? 'Light Theme' : 'Dark Theme'}
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('admin');
                setMobileOpen(false);
              }}
              className="px-3 py-2 text-sm text-neutral-600 dark:text-neutral-400 cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
