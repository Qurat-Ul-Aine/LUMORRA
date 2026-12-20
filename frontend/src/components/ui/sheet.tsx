import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;
const SheetPortal = DialogPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn('fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs transition-opacity duration-200', className)}
    {...props}
  />
));
SheetOverlay.displayName = 'SheetOverlay';

interface SheetContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: 'left' | 'right' | 'bottom' | 'top';
}

const SheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ side = 'right', className, children, ...props }, ref) => {
  const sideClasses = {
    right: 'inset-y-0 end-0 h-full w-[92vw] sm:w-[88vw] max-w-md border-s rounded-s-[24px]',
    left: 'inset-y-0 start-0 h-full w-[92vw] sm:w-[88vw] max-w-md border-e rounded-e-[24px]',
    bottom: 'inset-x-0 bottom-0 max-h-[88vh] rounded-t-[24px] border-t',
    top: 'inset-x-0 top-0 max-h-[88vh] rounded-b-[24px] border-b',
  };

  return (
    <SheetPortal>
      <SheetOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed z-50 flex flex-col border-line bg-surface p-4 sm:p-6 text-ink shadow-floating overflow-y-auto duration-200',
          sideClasses[side],
          className
        )}
        {...props}
      >
        {side === 'bottom' && (
          <div className="w-10 h-1.5 bg-line rounded-full mx-auto mb-4 shrink-0" />
        )}
        {children}
        <DialogPrimitive.Close
          aria-label="Close"
          className="absolute end-3 top-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full p-2 text-muted-text hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </SheetPortal>
  );
});
SheetContent.displayName = 'SheetContent';

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col space-y-1.5 text-start mb-4', className)} {...props} />
);
SheetHeader.displayName = 'SheetHeader';

const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('font-display text-2xl font-medium text-ink', className)}
    {...props}
  />
));
SheetTitle.displayName = 'SheetTitle';

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetTitle };
