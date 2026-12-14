import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '../src/styles/global.css';
import EmailOtpForm from '../src/features/auth/EmailOtpForm.jsx';
import '../src/i18n/index.js';
import { useTranslation } from 'react-i18next';

function OtpPreview() {
  const { t } = useTranslation();
  const scenario = new URLSearchParams(location.search).get('scenario') || 'ready';
  const [expiresAt, setExpiresAt] = useState(Date.now() + (scenario === 'expired' ? -1000 : 300000));
  const [resendAt, setResendAt] = useState(Date.now() + (scenario === 'cooldown' ? 3000 : 0));
  async function verify(code) {
    await new Promise(resolve => setTimeout(resolve, 100));
    if (code !== '123456') throw Object.assign(new Error('Invalid code'), { code: 'OTP_INVALID' });
  }
  async function resend() {
    await new Promise(resolve => setTimeout(resolve, 100));
    if (scenario === 'send-error') throw new Error('Không gửi được email. Vui lòng thử lại sau.');
    setExpiresAt(Date.now() + 300000);
    setResendAt(Date.now() + 30000);
  }
  return <BrowserRouter><EmailOtpForm email="hocsinh@example.com" expiresAt={expiresAt} resendAvailableAt={resendAt}
    onVerify={verify} onResend={resend} note={t('otp.preview')} /></BrowserRouter>;
}

if (import.meta.env.DEV) createRoot(document.getElementById('root')).render(<OtpPreview />);
