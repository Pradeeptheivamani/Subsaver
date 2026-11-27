import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, CreditCard, Calendar, BarChart3, Settings, Sun, Moon, Monitor, User } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../ui/Logo';

const topLinks = [
  { to: '/app', label: 'SubSaver' },
];

const bottomLinks = [
  { to: '/app', icon: LayoutDashboard, label: 'Home', end: true },
  { to: '/app/subscriptions', icon: CreditCard, label: 'Subs', end: false },
  { to: '/app/calendar', icon: Calendar, label: 'Calendar', end: false },
  { to: '/app/insights', icon: BarChart3, label: 'Insights', end: false },
  { to: '/app/settings', icon: Settings, label: 'Settings', end: false },
];

const themeIcons = { light: Sun, dark: Moon, system: Monitor };

export default function MobileNav() {
  const { mode, setMode } = useTheme();
  const { user } = useAuth();
  const modes: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system'];
  const nextMode = modes[(modes.indexOf(mode) + 1) % modes.length];
  const CurrentIcon = themeIcons[mode];

  return (
    <>
      {/* Top bar */}
      <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 md:hidden">
        <div className="flex items-center gap-2">
          <NavLink to={topLinks[0].to} className="flex items-center gap-2">
            <Logo size="sm" className="drop-shadow-2xs" />
            <span className="text-base font-bold text-slate-900 dark:text-white">
              {topLinks[0].label}
            </span>
          </NavLink>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <Link
              to="/app/settings"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
            >
              {user.name.charAt(0).toUpperCase()}
            </Link>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              <User size={13} />
              Login
            </Link>
          )}
          <button
            onClick={() => setMode(nextMode)}
            aria-label="Toggle theme"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <CurrentIcon size={18} />
          </button>
        </div>
      </header>

      {/* Bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:hidden">
        {bottomLinks.map(l => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`
            }
          >
            <l.icon size={20} />
            {l.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
