import { Check, X } from 'lucide-react';
import { useEffect } from 'react';

type SuccessToastProps = {
  message: string;
  onClose: () => void;
};

export function SuccessToast({ message, onClose }: SuccessToastProps) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 3200);
    return () => window.clearTimeout(timeout);
  }, [message, onClose]);

  return (
    <div className="success-toast" role="status" aria-live="polite">
      <span className="success-toast-icon"><Check size={16} /></span>
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss notification"><X size={15} /></button>
    </div>
  );
}
