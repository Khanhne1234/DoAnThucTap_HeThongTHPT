export function authErrorKey(error, context = '') {
  const securityErrors = {
    OTP_INVALID: 'otp.wrong', OTP_EXPIRED: 'otp.expired', OTP_LIMIT: 'security.limit',
    MAIL_UNAVAILABLE: 'otp.sendError', OTP_NO_CHALLENGE: 'security.noChallenge',
    VERIFIED_EMAIL_REQUIRED: 'security.verifyFirst', REAUTH_FAILED: 'google.invalidPassword',
    PASSWORD_POLICY: 'security.passwordPolicy', RECOVERY_INVALID: 'security.recoveryInvalid',
    EMAIL_INVALID: 'security.invalidEmail', ACCOUNT_UNAVAILABLE: 'auth.loginInvalid',
  };
  if (securityErrors[error.code]) return securityErrors[error.code];
  if (error.code === 'NETWORK_ERROR') return 'auth.network';
  if (error.code === 'INVALID_RESPONSE') return 'auth.invalidResponse';
  if (error.status === 401) return context === 'login' ? 'auth.loginInvalid' : 'auth.unauthorized';
  if (error.status === 403) return context === 'login' ? 'auth.csrf' : 'auth.forbidden';
  if (error.status === 422) return 'auth.invalidInput';
  if (error.status === 429) return 'auth.rateLimit';
  if (error.status >= 500) return 'auth.unavailable';
  return 'auth.requestError';
}

export async function authRequest(path, { method = 'GET', body, signal } = {}) {
  let token;
  if (method !== 'GET') {
    const csrf = await authRequest('/api/auth/csrf', { signal });
    token = csrf.csrf_token;
  }
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: signal || AbortSignal.timeout(15000),
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { 'X-CSRF-Token': token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error('Không kết nối được hệ thống, vui lòng thử lại');
    error.code = 'NETWORK_ERROR';
    throw error;
  }
  let result;
  try {
    result = await response.json();
  } catch {
    const error = new Error('Hệ thống trả về phản hồi không hợp lệ');
    error.code = 'INVALID_RESPONSE';
    throw error;
  }
  if (!response.ok) {
    if (response.status === 401 && path !== '/api/auth/login' && result.data?.code !== 'GOOGLE_REAUTH_FAILED') {
      window.dispatchEvent(new Event('auth:expired'));
    }
    const error = new Error(result.message || 'Yêu cầu không thành công');
    error.status = response.status;
    error.code = result.data?.code || result.code;
    error.details = result.data;
    throw error;
  }
  return result.data;
}
