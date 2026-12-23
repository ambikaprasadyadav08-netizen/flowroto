import { Moon, Sun } from 'lucide-react';
import { ActiveView } from '../types';

interface FooterProps {
  darkMode: boolean;
  onNavigate: (view: ActiveView) => void;
  onToggleTheme: () => void;
  onOpenUpload: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

export function Footer({
  darkMode,
  onNavigate,
  onToggleTheme,
  onOpenUpload,
  onOpenAuth,
}: FooterProps) {
  return (
    <footer className="border-t border-neutral-200 dark:border-neutral-800 mt-20 bg-white dark:bg-[#0D0D10]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-neutral-200/80 dark:border-neutral-800/80">
          <div className="md:col-span-5 space-y-3">
            <span className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-white">
              MediaShare
            </span>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-sm leading-relaxed">
              Free global stock media marketplace for high-resolution photos, 4K wallpapers, isolated PNG assets, and short video clips shared directly by creators worldwide.
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="font-medium text-neutral-950 dark:text-white">Marketplace</h3>
            <ul className="space-y-2 text-neutral-600 dark:text-neutral-400">
              <li>
                <button type="button" onClick={() => onNavigate('explore')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Explore Media
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('collections')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Featured Collections
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('creators')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Popular Creators
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <h3 className="font-medium text-neutral-950 dark:text-white">Creators</h3>
            <ul className="space-y-2 text-neutral-600 dark:text-neutral-400">
              <li>
                <button type="button" onClick={onOpenUpload} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Upload Media
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Creator Dashboard
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onOpenAuth('signup')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Create Account
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-sm">
            <h3 className="font-medium text-neutral-950 dark:text-white">Governance</h3>
            <ul className="space-y-2 text-neutral-600 dark:text-neutral-400">
              <li>
                <button type="button" onClick={() => onNavigate('admin')} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
                  Admin Console
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1.5 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {darkMode ? 'Light theme' : 'Dark theme'}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <p>© {new Date().getFullYear()} MediaShare. All creator rights respected.</p>
          <p>Free · Direct High-Resolution Downloads</p>
        </div>
      </div>
    </footer>
  );
}
