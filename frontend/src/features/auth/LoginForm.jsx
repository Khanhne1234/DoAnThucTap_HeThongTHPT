import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from './AuthProvider.jsx';
import AuthLayout from './AuthLayout.jsx';
import GoogleSignInButton from './GoogleSignInButton.jsx';
import { useTranslation } from 'react-i18next';
import { authErrorKey } from '../../api/auth.js';

export default function LoginForm() {
  const { login } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await login(values.get('username'), values.get('password'));
      navigate(result.pending ? '/login/otp' : '/dashboard', { replace: true });
    } catch (failure) {
      setError(authErrorKey(failure, 'login'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.title')} description={t('common.system')} note={location.state?.passwordReset ? t('security.resetDone') : undefined}>
      <form className="auth-form" onSubmit={submit} aria-busy={busy}>
        <div className="auth-field">
          <label htmlFor="username">{t('auth.username')}</label>
          <input className="form-control" id="username" name="username" placeholder={t('auth.usernamePlaceholder')} autoComplete="username" maxLength={100} required disabled={busy} />
        </div>
        <div className="auth-field">
          <label htmlFor="password">{t('auth.password')}</label>
          <div className="auth-password">
            <input className="form-control" id="password" name="password" placeholder={t('auth.passwordPlaceholder')} type={visible ? 'text' : 'password'} autoComplete="current-password" required disabled={busy} aria-describedby={error ? 'login-error' : undefined} />
            <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-controls="password" aria-label={t(visible ? 'auth.hide' : 'auth.show')}>{visible ? <EyeOff size={18} strokeWidth={1.5} /> : <Eye size={18} strokeWidth={1.5} />}</button>
          </div>
        </div>
        {error && <p id="login-error" role="alert" className="auth-error">{t(error)}</p>}
        <button className="btn auth-button auth-button-primary" type="submit" disabled={busy}>{t(busy ? 'auth.loading' : 'auth.login')}</button>
      </form>
      <div className="auth-recovery">
        <Link to="/login/recovery">{t('auth.forgot')}</Link>
      </div>
      <div className="auth-divider">{t('auth.or')}</div>
      <GoogleSignInButton disabled={busy} />
    </AuthLayout>
  );
}
