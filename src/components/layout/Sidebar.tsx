import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  CreditCard,
  Calendar,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Monitor,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Logo } from '../ui/Logo';

const mainLinks = [
  { to: '/app', icon: LayoutDashboard, label: 'Overview', end: true },
  { to: '/app/subscriptions', icon: CreditCard, label: 'Subscriptions', end: false },
  { to: '/app/calendar', icon: Calendar, label: 'Schedule', end: false },
  { to: '/app/insights', icon: BarChart3, label: 'Insights', end: false },
];

const secondaryLinks = [
  { to: '/app/settings', icon: Settings, label: 'Settings', end: false },
];

const themeCycle: Array<{ mode: 'light' | 'dark' | 'system'; icon: typeof Sun; label: string }> = [
  { mode: 'light', icon: Sun, label: 'Light' },
  { mode: 'dark', icon: Moon, label: 'Dark' },
  { mode: 'system', icon: Monitor, label: 'System' },
];

export default function Sidebar() {
  const { mode, setMode } = useTheme();
  const { user, logout } = useAuth();
  const { addToast } = useToast();

  const current = themeCycle.find(t => t.mode === mode) ?? themeCycle[2];
  const nextIdx = (themeCycle.indexOf(current) + 1) % themeCycle.length;
  const next = themeCycle[nextIdx];

  const handleLogout = async () => {
    try {
      await logout();
      addToast('Logged out successfully');
    } catch {
      addToast('Logged out');
    }
  };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-slate-200/80 md:bg-white md:dark:border-slate-800 md:dark:bg-slate-900">
      {/* Sleek Logo with exact Subscription Saver branding */}
      <Link to="/app" className="flex h-20 items-center gap-3 px-6 group transition-opacity hover:opacity-95">
        <Logo size="lg" className="drop-shadow-xs transition-transform duration-200 group-hover:scale-105" />
        <span className="text-xl font-extrabold tracking-tight text-slate-950 dark:text-white">
          SubSaver
        </span>
      </Link>

      {/* Nav Section 1: Dashboard */}
      <div className="mt-2 px-4">
        <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
          <span>Dashboard</span>
          <ChevronDown size={14} />
        </div>
        <nav className="mt-1 flex flex-col gap-1">
          {mainLinks.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-slate-950 text-white shadow-xs dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                }`
              }
            >
              <l.icon size={17} />
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Nav Section 2: Management */}
      <div className="mt-6 flex-1 px-4">
        <div className="flex items-center justify-between px-3 py-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
          <span>Preferences</span>
          <ChevronDown size={14} />
        </div>
        <nav className="mt-1 flex flex-col gap-1">
          {secondaryLinks.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-slate-950 text-white shadow-xs dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
                }`
              }
            >
              <l.icon size={17} />
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom User Card in Reference style */}
      <div className="p-4">
        <div className="rounded-3xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
                {user ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                  {user ? user.name : 'Personal Plan'}
                </p>
                <p className="truncate text-[10px] text-slate-400">
                  {user ? `${user.provider} sync` : 'Offline storage'}
                </p>
              </div>
            </div>

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-red-600 dark:hover:bg-slate-700"
              >
                <LogOut size={14} />
              </button>
            )}
          </div>

          <div className="mt-3">
            {user ? (
              <Link
                to="/app/settings"
                className="flex w-full items-center justify-center rounded-2xl bg-slate-950 py-2 text-center text-xs font-bold text-white transition hover:bg-slate-850 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                Manage Plan
              </Link>
            ) : (
              <Link
                to="/login"
                className="flex w-full items-center justify-center rounded-2xl bg-slate-950 py-2 text-center text-xs font-bold text-white transition hover:bg-slate-850 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Theme toggle */}
      <div className="border-t border-slate-200/80 px-4 py-2.5 dark:border-slate-800">
        <button
          onClick={() => setMode(next.mode)}
          className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <div className="flex items-center gap-2">
            <current.icon size={15} />
            <span>Theme</span>
          </div>
          <span className="text-[11px] font-bold text-slate-400">{current.label}</span>
        </button>
      </div>
    </aside>
  );
}
