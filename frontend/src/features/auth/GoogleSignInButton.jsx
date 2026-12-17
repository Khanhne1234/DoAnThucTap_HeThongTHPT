import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';

const callbackCodes = new Set([
  'denied', 'invalid_state', 'unavailable', 'not_linked', 'inactive',
  'already_linked', 'reauth_required', 'invalid_client', 'redirect_uri_mismatch', 'invalid_token',
  'token_not_yet_valid', 'error',
]);

export function consumeGoogleResult() {
  const url = new URL(window.location.href);
  const result = url.searchParams.get('google');
  if (result !== null) {
    url.searchParams.delete('google');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  return result;
}

export function googleCallbackKey(result) {
  if (result === 'linked' || result === 'login') return 'google.callback_' + result;
  return callbackCodes.has(result) && result !== 'error' ? 'google.callback_' + result : 'google.error';
}

export function redirectToGoogle(url) {
  let target;
  try {
    target = new URL(url);
  } catch {
    throw new Error('invalid_authorization_url');
  }
  if (target.protocol !== 'https:' || target.hostname !== 'accounts.google.com' ||
      target.username || target.password || target.port) {
    throw new Error('invalid_authorization_url');
  }
  window.location.assign(target.href);
}

function GoogleMark() {
  return <svg className="google-mark" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285f4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.23c1.89-1.74 2.98-4.3 2.98-7.36Z" />
    <path fill="#34a853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.23-2.51c-.9.6-2.05.96-3.39.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z" />
    <path fill="#fbbc05" d="M6.41 13.92A6 6 0 0 1 6.1 12c0-.66.11-1.31.31-1.92V7.49H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.51l3.34-2.59Z" />
    <path fill="#ea4335" d="M12 5.96c1.47 0 2.79.5 3.82 1.49l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59C7.2 7.72 9.4 5.96 12 5.96Z" />
  </svg>;
}

export default function GoogleSignInButton({ disabled = false }) {
  const { t } = useTranslation();
  const [configured, setConfigured] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(() => {
    const result = consumeGoogleResult();
    return result ? googleCallbackKey(result) : '';
  });

  useEffect(() => {
    const controller = new AbortController();
    authRequest('/api/auth/providers', { signal: controller.signal })
      .then(data => setConfigured(Boolean(data.google?.configured)))
      .catch(() => {
        if (!controller.signal.aborted) {
          setConfigured(false);
          setNotice('google.statusError');
        }
      });
    return () => controller.abort();
  }, []);

  async function start() {
    if (busy || configured === null) return;
    if (!configured) {
      setNotice('google.unavailableExplanation');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const data = await authRequest('/api/auth/google/start', { method: 'POST' });
      redirectToGoogle(data.authorization_url);
    } catch (failure) {
      if (failure.status === 503) {
        setConfigured(false);
        setNotice('google.unavailableExplanation');
      } else if (failure.status === 429) {
        setNotice('auth.rateLimit');
      } else if (failure.status === 403) {
        setNotice('auth.csrf');
      } else {
        setNotice('google.genericError');
      }
      setBusy(false);
    }
  }

  return <>
    <button className="btn auth-button auth-button-secondary" type="button"
      onClick={start} disabled={disabled || busy || configured === null}>
      <GoogleMark />{busy ? t('google.connecting') : t('google.signIn')}
    </button>
    {notice && <p className="auth-notice auth-google-notice" role="status">{t(notice)}</p>}
  </>;
}
