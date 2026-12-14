import SchoolLogo from './SchoolLogo.jsx';
import AuthFooter from './AuthFooter.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher.jsx';

export default function AuthLayout({ title, description, children, icon, note }) {
  return (
    <div className="auth-shell">
      <header className="auth-language"><LanguageSwitcher /></header>
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-heading">
          {icon ? <div className="auth-symbol" aria-hidden="true">{icon}</div> : <SchoolLogo />}
          <h1 id="auth-heading">{title}</h1>
          {description && <p className="auth-description">{description}</p>}
          {note && <p className="auth-notice" role="status">{note}</p>}
          {children}
        </section>
      </main>
      <AuthFooter />
    </div>
  );
}
