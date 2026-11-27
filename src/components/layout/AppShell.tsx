import { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { isOnboarded, loadSubs } from '../../utils/storage';
import { api } from '../../api/client';
import type { Subscription } from '../../types';
import OnboardingModal from '../onboarding/OnboardingModal';
import MigrationModal from '../subscriptions/MigrationModal';

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Dashboard - SubSaver',
  '/app/subscriptions': 'Subscriptions - SubSaver',
  '/app/calendar': 'Renewal Calendar - SubSaver',
  '/app/insights': 'Spending Insights - SubSaver',
  '/app/settings': 'Settings - SubSaver',
};

export default function AppShell() {
  const location = useLocation();
  const { user } = useAuth();
  const { subs, hydrated, loading, refetch } = useSubscriptions();
  const { addToast } = useToast();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [localSubsToMigrate, setLocalSubsToMigrate] = useState<Subscription[]>([]);
  const [showMigration, setShowMigration] = useState(false);

  // Set document title per route
  useEffect(() => {
    const title = ROUTE_TITLES[location.pathname] || 'SubSaver - Subscription Tracker';
    document.title = title;
  }, [location.pathname]);

  // First-login migration check:
  // if localStorage "subsaver:v1" has subscriptions and the account has none, show migration modal
  useEffect(() => {
    if (user && hydrated && !loading && subs.length === 0) {
      const dismissed = sessionStorage.getItem('subsaver:migration_dismissed') === 'true';
      if (!dismissed) {
        const local = loadSubs();
        if (local.length > 0) {
          setLocalSubsToMigrate(local);
          setShowMigration(true);
          return;
        }
      }
    }

    // Check if initial onboarding is needed if no migration is pending
    if (hydrated && subs.length === 0 && !isOnboarded()) {
      setShowOnboarding(true);
    }
  }, [user, hydrated, loading, subs.length]);

  const handleImportLocalSubs = useCallback(async () => {
    if (localSubsToMigrate.length === 0) return;
    await api.post('/api/subscriptions/bulk', { subscriptions: localSubsToMigrate });
    await refetch();
    addToast(`Successfully imported ${localSubsToMigrate.length} subscriptions`);
  }, [localSubsToMigrate, refetch, addToast]);

  const handleClearLocalCopy = useCallback(() => {
    try {
      localStorage.removeItem('subsaver:v1');
    } catch {
      // storage unavailable
    }
    setShowMigration(false);
    addToast('Local subscription copy removed from this device');
  }, [addToast]);

  const handleDismissMigration = useCallback(() => {
    sessionStorage.setItem('subsaver:migration_dismissed', 'true');
    setShowMigration(false);
  }, []);

  return (
    <div className="flex h-screen flex-col bg-slate-50 dark:bg-slate-950 md:flex-row">
      <Sidebar />
      <MobileNav />

      {/* Main content area */}
      <main className="flex-1 overflow-y-auto pb-20 md:pb-6">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-8">
          <Outlet />
        </div>
      </main>

      {/* First-login migration dialog */}
      {showMigration && (
        <MigrationModal
          open={showMigration}
          count={localSubsToMigrate.length}
          onImport={handleImportLocalSubs}
          onClearLocal={handleClearLocalCopy}
          onDismiss={handleDismissMigration}
        />
      )}

      {/* Onboarding modal on first visit */}
      {showOnboarding && !showMigration && (
        <OnboardingModal onComplete={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
