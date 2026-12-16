import { cn } from '@/src/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-[14px] bg-surface-subtle', className)}
      {...props}
    />
  );
}

export { Skeleton };
