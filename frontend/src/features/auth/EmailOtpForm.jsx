import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { authErrorKey } from '../../api/auth.js';
import { Link } from 'react-router-dom';
import AuthLayout from './AuthLayout.jsx';
import { useTranslation } from 'react-i18next';

export function maskEmail(email) {
  const [name, domain] = (email || '').split('@');
  if (!name || !domain) return '';
  return name.slice(0, 1) + '***@' + domain;
}

export default function EmailOtpForm({ title, email, maskedEmail, expiresAt, resendAvailableAt, onVerify, onResend, onBack, backTo = '/login', note, unavailable = false, live = false }) {
  const { t } = useTranslation();
  const [digits, setDigits] = useState(Array(6).fill(''));
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const fields = useRef([]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const expired = Boolean(expiresAt && now >= expiresAt);
  const remaining = Math.max(0, Math.ceil(((resendAvailableAt || 0) - now) / 1000));
  const blocked = busy || unavailable;

  function change(value, index) {
    const text = value.replace(/\D/g, '');
    setDigits(previous => {
      const next = [...previous];
      if (text.length > 1) {
        text.slice(0, 6 - index).split('').forEach((digit, offset) => { next[index + offset] = digit; });
      } else next[index] = text;
      return next;
    });
    setError('');
    if (text) fields.current[Math.min(5, index + text.length)]?.focus();
  }

  async function verify(event) {
    event.preventDefault();
    if (blocked) return;
    setStatus('');
    if (expired && !live) { setError('otp.expired'); return; }
    if (digits.some(digit => !digit)) { setError('otp.missing'); return; }
    setBusy(true);
    setError('');
    try {
      await onVerify(digits.join(''));
      setStatus('otp.verified');
    } catch (failure) {
      setError(live ? authErrorKey(failure) : failure.code === 'OTP_INVALID' ? 'otp.wrong' : failure.code === 'OTP_EXPIRED' ? 'otp.expired' : 'otp.verifyError');
    } finally { setBusy(false); }
  }

  async function resend() {
    if (blocked || remaining > 0) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await onResend();
      setNow(Date.now());
      setDigits(Array(6).fill(''));
      setStatus('otp.resent');
      fields.current[0]?.focus();
    } catch (failure) {
      setError(live ? authErrorKey(failure) : 'otp.sendError');
    } finally { setBusy(false); }
  }

  return (
    <AuthLayout title={title || t('otp.title')} description={email || maskedEmail ? t('otp.description') : undefined} note={note}>
      {(email || maskedEmail) && <p className="otp-email">{maskedEmail || maskEmail(email)}</p>}
      {unavailable && <p className="auth-notice">{t('otp.unavailable')}</p>}
      <form className="otp-form" onSubmit={verify} aria-busy={busy}>
        <label className="otp-label" id="otp-label">{t('otp.label')}</label>
        <div className="otp-inputs" role="group" aria-labelledby="otp-label">
          {digits.map((digit, index) => <input key={index} ref={element => { fields.current[index] = element; }}
            value={digit} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'}
            type="text" pattern="[0-9]*" aria-label={t('otp.digit', { number: index + 1 })}
            disabled={blocked} aria-invalid={Boolean(error)} aria-describedby="otp-feedback"
            onChange={event => change(event.target.value, index)}
            onPaste={event => { event.preventDefault(); change(event.clipboardData.getData('text'), index); }}
            onFocus={event => event.target.select()}
            onKeyDown={event => {
              if (event.key === 'Backspace' && !digit && index > 0) fields.current[index - 1]?.focus();
              if (event.key === 'ArrowLeft' && index > 0) fields.current[index - 1]?.focus();
              if (event.key === 'ArrowRight' && index < 5) fields.current[index + 1]?.focus();
            }} />)}
        </div>
        <div id="otp-feedback" className="otp-feedback">
          {error ? <p className="auth-error" role="alert">{t(error)}</p> : expired ? <p className="auth-error" role="alert">{t('otp.expired')}</p> : null}
          {status && <p className="auth-notice" role="status">{t(status)}</p>}
        </div>
        {onResend && <p className="otp-countdown">{remaining > 0 ? t('otp.countdown', { seconds: remaining }) : t('otp.notReceived')}</p>}
        <button className="btn auth-button auth-button-primary" type="submit" disabled={blocked || (expired && !live) || digits.some(digit => !digit)}>{t(busy ? 'otp.processing' : 'otp.verify')}</button>
        {onResend && <button className="otp-resend" type="button" disabled={blocked || remaining > 0} onClick={resend}>{t('otp.resend')}</button>}
      </form>
      <div className="auth-back"><Link to={backTo} onClick={async event => {
        if (busy) { event.preventDefault(); return; }
        if (!onBack) return;
        event.preventDefault();
        setBusy(true);
        try { await onBack(); } catch (failure) { setError(authErrorKey(failure)); } finally { setBusy(false); }
      }}><ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />{t(backTo === '/account/security' ? 'common.back' : 'otp.back')}</Link></div>
    </AuthLayout>
  );
}

