import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authErrorKey, authRequest } from '../../api/auth.js';
import AuthLayout from './AuthLayout.jsx';
import EmailOtpForm from './EmailOtpForm.jsx';
import { useAuth } from './AuthProvider.jsx';
import { redirectToGoogle } from './GoogleSignInButton.jsx';

export default function OtpPage({ security = false }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { finishOtp } = useAuth();
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const base = '/api/auth/' + (security ? 'security' : 'otp');
  const back = security ? '/account/security' : '/login';
  useEffect(() => {
    const controller = new AbortController();
    authRequest(security ? base : base + '/status', { signal: controller.signal })
      .then(data => setState((security ? data.challenge : data) || {pending:false}))
      .catch(e => { if (!controller.signal.aborted) setError(authErrorKey(e)); });
    return () => controller.abort();
  }, [base, security]);
  const title = security ? t(state?.purpose === 'verify_email' ? 'security.verifyEmail' : 'security.confirmChange') : t('otp.title');
  if (!state) return <AuthLayout title={title}><p role={error ? 'alert' : 'status'}>{t(error || 'common.loading')}</p><Link to={back}>{t('common.back')}</Link></AuthLayout>;
  async function verify(code) {
    const path = state.purpose === 'verify_email' ? '/email/verify' : '/verify';
    const data = await authRequest(base + path, {method:'POST', body:{code}});
    if (data.authorization_url) { redirectToGoogle(data.authorization_url); return; }
    if (data.pending) { setState(data); return; }
    if (data.user) finishOtp(data.user);
    navigate(security ? '/account/security' : '/dashboard', { replace:true });
  }
  return <EmailOtpForm key={state.purpose || 'empty'} live title={title} maskedEmail={state.masked_email}
    expiresAt={state.expires_at * 1000} resendAvailableAt={state.resend_at * 1000}
    unavailable={!state.pending} backTo={back} onVerify={verify}
    onResend={async () => setState(await authRequest(base + '/resend', {method:'POST'}))}
    onBack={async () => { await authRequest(base + '/cancel', {method:'POST'}); navigate(back, {replace:true}); }} />;
}
