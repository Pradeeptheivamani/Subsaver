import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { SubscriptionsProvider } from './context/SubscriptionsContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import LandingPage from './components/landing/LandingPage';
import DashboardPage from './components/dashboard/DashboardPage';
import SubscriptionsPage from './components/subscriptions/SubscriptionsPage';
import CalendarPage from './components/calendar/CalendarPage';
import InsightsPage from './components/insights/InsightsPage';
import SettingsPage from './components/settings/SettingsPage';
import NotFoundPage from './components/placeholders/NotFoundPage';
import AuthPage from './components/auth/AuthPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <SubscriptionsProvider>
            <BrowserRouter>
              <Routes>
                {/* Landing Page */}
                <Route path="/" element={<LandingPage />} />

                {/* Authentication Routes */}
                <Route path="/signup" element={<AuthPage mode="signup" />} />
                <Route path="/login" element={<AuthPage mode="login" />} />

                {/* Main Application Shell (Protected Route Guard) */}
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DashboardPage />} />
                  <Route path="subscriptions" element={<SubscriptionsPage />} />
                  <Route path="calendar" element={<CalendarPage />} />
                  <Route path="insights" element={<InsightsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                {/* Catch-all 404 */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </SubscriptionsProvider>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
