import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authErrorKey, authRequest } from '../../api/auth.js';

export default function SecurityPanel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    authRequest('/api/auth/security',{signal:c.signal}).then(setSettings).catch(e => {if (!c.signal.aborted) setError(authErrorKey(e));});
    return () => c.abort();
  }, []);
  function choose(next) { setAction(next); setError(''); }
  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError('');
    try {
      const path = action === 'email' ? 'email/start' : 'email-otp/' + action;
      const result = await authRequest('/api/auth/security/' + path, {method:'POST', body});
      if (result.pending) { navigate('/dashboard/security/verify'); return; }
      setSettings(await authRequest('/api/auth/security')); setAction('');
    } catch (e) { setError(authErrorKey(e)); } finally { setBusy(false); }
  }
  return <section className="google-account-panel security-panel" aria-labelledby="security-heading">
    <h2 id="security-heading">{t('security.title')}</h2>
    {settings ? <>
      <dl><div><dt>{t('security.verifiedEmail')}</dt><dd>{settings.verified ? settings.email : t('security.none')}</dd></div>
      <div><dt>{t('security.twoStep')}</dt><dd>{t(settings.enabled ? 'security.on' : 'security.off')}</dd></div></dl>
      {settings.challenge?.pending && <p><Link to="/dashboard/security/verify">{t('security.resume')}</Link></p>}
      {!action ? <div className="security-actions"><button className="btn btn-school" onClick={() => choose('email')}>{t(settings.verified ? 'security.changeEmail' : 'security.addEmail')}</button>
        {settings.verified && <button className="btn auth-button-secondary" onClick={() => choose(settings.enabled ? 'disable' : 'enable')}>{t(settings.enabled ? 'security.disable' : 'security.enable')}</button>}</div> :
        <form className="auth-form" key={action} onSubmit={submit}>
          {action === 'email' && <div className="auth-field"><label htmlFor="security-email">{t('security.email')}</label><input className="form-control" type="email" id="security-email" name="email" autoComplete="email" required /></div>}
          <div className="auth-field"><label htmlFor="security-password">{t('google.password')}</label><input className="form-control" type="password" id="security-password" name="password" autoComplete="current-password" required /></div>
          <div className="security-actions"><button disabled={busy} className="btn btn-school">{t(busy ? 'otp.processing' : 'security.continue')}</button>
          <button type="button" disabled={busy} className="btn" onClick={() => choose('')}>{t('common.back')}</button></div>
        </form>}
      {settings.enabled && <p className="auth-notice">{t('security.lostEmail')}</p>}
    </> : !error && <p role="status">{t('common.loading')}</p>}
    {error && <p className="auth-error" role="alert">{t(error)}</p>}
  </section>;
}
