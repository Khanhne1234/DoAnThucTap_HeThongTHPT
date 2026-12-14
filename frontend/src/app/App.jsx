import { BrowserRouter, Navigate, Route, Routes, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import LoginForm from '../features/auth/LoginForm.jsx';
import OtpPage from '../features/auth/OtpPage.jsx';
import RecoveryPage from '../features/auth/RecoveryPage.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import DashboardHome from '../features/dashboard/DashboardHome.jsx';
import SecurityPage from '../features/dashboard/SecurityPage.jsx';
import ForbiddenPage from '../features/dashboard/ForbiddenPage.jsx';
import NotFoundPage from '../features/dashboard/NotFoundPage.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import HealthPage from '../components/HealthPage.jsx';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import '../styles/dashboard.css';

function DashboardRoute() {
  const { user } = useAuth();
  const { role } = useParams();
  const { selectedRole } = useOutletContext();
  const location = useLocation();
  if (role && !user.roles.some(item => item.code === role)) return <ForbiddenPage />;
  const google = new URLSearchParams(location.search).get('google');
  if (google && google !== 'login') return <Navigate to={'/account/security' + location.search} replace />;
  if (google === 'login') return <Navigate to={location.pathname} replace />;
  return <DashboardHome activeRole={selectedRole} />;
}

function SessionRoutes() {
  const { loading, error, restore } = useAuth();
  const { t } = useTranslation();
  if (loading) return <main className="container py-5"><LanguageSwitcher /><p role="status">{t('common.loading')}</p></main>;
  if (error) return <main className="container py-5"><LanguageSwitcher /><p role="alert">{t(error)}</p><button className="btn btn-school" onClick={restore}>{t('common.retry')}</button></main>;
  return <Routes>
    <Route path="/login" element={<LoginPage />}>
      <Route index element={<LoginForm />} />
      <Route path="account" element={<Navigate to="/login" replace />} />
      <Route path="otp" element={<OtpPage />} />
      <Route path="recovery" element={<RecoveryPage key="start" step="start" />} />
      <Route path="recovery/code" element={<RecoveryPage key="code" step="code" />} />
      <Route path="recovery/reset" element={<RecoveryPage key="reset" step="reset" />} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route path="/dashboard/security/verify" element={<OtpPage security />} />
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardRoute />} />
        <Route path="/dashboard/view/:role" element={<DashboardRoute />} />
        <Route path="/account/security" element={<SecurityPage />} />
      </Route>
    </Route>
    <Route path="/" element={<Navigate to="/dashboard" replace />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes>;
}

export default function App() {
  return <BrowserRouter><Routes>
    <Route path="/health" element={<HealthPage />} />
    <Route path="*" element={<AuthProvider><SessionRoutes /></AuthProvider>} />
  </Routes></BrowserRouter>;
}
