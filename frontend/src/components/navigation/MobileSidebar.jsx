import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Sidebar from './Sidebar.jsx';

export default function MobileSidebar({ open, onClose, roleCodes, selectedRole }) {
  const { t } = useTranslation();
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });
    function keydown(event) {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const modal = closeRef.current?.closest('[role=dialog]');
      const targets = modal?.querySelectorAll('a[href],button:not([disabled]),select:not([disabled])');
      if (!targets?.length) return;
      if (event.shiftKey && document.activeElement === targets[0]) { event.preventDefault(); targets[targets.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === targets[targets.length - 1]) { event.preventDefault(); targets[0].focus(); }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = oldOverflow;
      previous?.focus({ preventScroll: true });
    };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="mobile-sidebar-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="mobile-sidebar-dialog" role="dialog" aria-modal="true" aria-label={t('dashboardNav.navigation')}>
      <button ref={closeRef} className="mobile-sidebar-close" onClick={onClose} aria-label={t('dashboardNav.closeMenu')}><X size={20} /></button>
      <Sidebar roleCodes={roleCodes} selectedRole={selectedRole} onNavigate={onClose} mobile />
    </div>
  </div>;
}
