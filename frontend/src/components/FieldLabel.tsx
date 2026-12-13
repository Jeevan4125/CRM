import type { ReactNode } from 'react';

export function FieldLabel({ children, marked = false }: { children: ReactNode; marked?: boolean }) {
  return (
    <span>
      {children}
      {marked && <span className="required-marker" aria-hidden="true">*</span>}
    </span>
  );
}
