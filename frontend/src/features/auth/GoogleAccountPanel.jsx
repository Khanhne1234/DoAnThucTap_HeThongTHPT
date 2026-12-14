import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { authRequest } from '../../api/auth.js';
import { consumeGoogleResult, googleCallbackKey, redirectToGoogle } from './GoogleSignInButton.jsx';

export default function GoogleAccountPanel() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [configured, setConfigured] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [callbackResult] = useState(consumeGoogleResult);
  const notice = callbackResult && (callbackResult !== 'linked' || status?.linked)
    ? googleCallbackKey(callbackResult)
    : '';

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      authRequest('/api/auth/google/status', { signal: controller.signal }),
      authRequest('/api/auth/providers', { signal: controller.signal }),
    ]).then(([identity, providers]) => {
      setStatus(identity);
      setConfigured(Boolean(providers.google?.configured));
    }).catch(() => {
      if (!controller.signal.aborted) setError('google.statusError');
    });
    return () => controller.abort();
  }, []);

  async function link(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = new FormData(form).get('password');
    if (!password) {
      setError('google.passwordRequired');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await authRequest('/api/auth/google/link', { method: 'POST', body: { password } });
      form.reset();
      if (data.pending) { navigate('/dashboard/security/verify'); return; }
      redirectToGoogle(data.authorization_url);
    } catch (failure) {
      if (failure.code === 'GOOGLE_REAUTH_FAILED') setError('google.invalidPassword');
      else if (failure.status === 409) setError('google.conflict');
      else if (failure.status === 429) setError('auth.rateLimit');
      else if (failure.status === 403) setError('auth.csrf');
      else if (failure.status === 503) setError('google.unavailableExplanation');
      else setError('google.genericError');
      setBusy(false);
    }
  }

  return <section className="google-account-panel" aria-labelledby="google-account-heading">
    <h2 id="google-account-heading">{t('google.title')}</h2>
    {notice && <p role="status" className="auth-notice">{t(notice)}</p>}
    {error && <p role="alert" className="login-error">{t(error)}</p>}
    {status === null && !error && <p role="status">{t('google.loading')}</p>}
    {status && <>
      <p>{status.linked ? t('google.linked') : t('google.notLinked')}</p>
      {status.linked && status.email && <p>{t('google.email')}: <bdi>{status.email}</bdi></p>}
      {!status.linked && configured === false && <p>{t('google.unavailableExplanation')}</p>}
      {!status.linked && configured && <form onSubmit={link} className="google-link-form" aria-busy={busy}>
        <label htmlFor="google-link-password">{t('google.password')}</label>
        <p className="google-link-hint">{t('google.passwordHint')}</p>
        <input id="google-link-password" name="password" type="password" autoComplete="current-password"
          className="form-control" required disabled={busy} />
        <button className="btn btn-school" type="submit" disabled={busy}>
          {busy ? t('google.linking') : t('google.link')}
        </button>
      </form>}
    </>}
  </section>;
}
