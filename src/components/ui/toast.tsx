import { Toaster as SonnerToaster, toast } from 'sonner';

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      toastOptions={{
        style: {
          background: 'var(--token-white)',
          color: 'var(--token-ink)',
          border: '1px solid var(--token-line)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-floating)',
          fontFamily: 'var(--font-body)',
          fontSize: '14px',
        },
        classNames: {
          toast: 'px-4 py-3.5',
          title: 'font-medium text-ink',
          description: 'text-xs text-muted-text',
          success: '!bg-success-soft !text-success !border-success-border',
          warning: '!bg-warning-soft !text-warning !border-warning-border',
          error: '!bg-error-soft !text-error !border-error-border',
        },
      }}
    />
  );
}

export { toast };
