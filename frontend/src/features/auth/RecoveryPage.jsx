import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authErrorKey, authRequest } from '../../api/auth.js';
import AuthLayout from './AuthLayout.jsx';
import EmailOtpForm from './EmailOtpForm.jsx';

export default function RecoveryPage({ step }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = step === 'reset';
  if (step === 'code') return <EmailOtpForm live title={t('security.recoveryTitle')} note={t('security.recoverySent')}
    onVerify={async code => {
      await authRequest('/api/auth/recovery/verify', {method:'POST',body:{code}});
      navigate('/login/recovery/reset', {replace:true});
    }} onBack={async () => { await authRequest('/api/auth/otp/cancel',{method:'POST'}); navigate('/login',{replace:true}); }} />;
  async function submit(e) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    if (reset && input.password !== input.confirmation) { setError('security.passwordMismatch'); return; }
    setBusy(true); setError('');
    try {
      await authRequest('/api/auth/recovery/' + (reset ? 'reset' : 'start'),{method:'POST',body:input});
      navigate(reset ? '/login' : '/login/recovery/code',{replace:true, state:reset ? {passwordReset:true} : null});
    } catch (failure) { setError(authErrorKey(failure)); }
    finally { setBusy(false); }
  }
  const fields = reset ? [['password','security.newPassword'],['confirmation','security.confirmPassword']] : [['username','auth.username']];
  return <AuthLayout title={t(reset ? 'security.newPassword' : 'security.recoveryTitle')}
    description={t(reset ? 'security.passwordPolicy' : 'security.recoveryHelp')}>
    <form className="auth-form" onSubmit={submit}>
      {fields.map(([name,label]) => <div className="auth-field" key={name}><label htmlFor={name}>{t(label)}</label>
        <input id={name} name={name} className="form-control" type={reset ? 'password' : 'text'} autoComplete={reset ? 'new-password' : 'username'} minLength={reset ? 12 : 1} maxLength={reset ? 72 : 100} required /></div>)}
      {error && <p role="alert" className="auth-error">{t(error)}</p>}
      <button className="btn auth-button auth-button-primary" disabled={busy}>{t(busy ? 'otp.processing' : reset ? 'security.savePassword' : 'security.requestCode')}</button>
    </form><div className="auth-back"><Link to="/login">{t('otp.back')}</Link></div>
  </AuthLayout>;
}
