import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';

interface InlineErrorProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function InlineError({
  title = 'Unable to load items',
  message,
  onRetry,
}: InlineErrorProps) {
  return (
    <div
      role="alert"
      className="rounded-[24px] border border-error-border bg-surface px-6 py-10 text-center max-w-lg mx-auto space-y-3"
    >
      <div className="w-11 h-11 rounded-full bg-error-soft text-error mx-auto flex items-center justify-center">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="type-h3">{title}</h3>
      <p className="type-small text-muted-text leading-relaxed prose-measure mx-auto">{message}</p>
      {onRetry && (
        <div className="pt-2">
          <Button onClick={onRetry}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </Button>
        </div>
      )}
    </div>
  );
}
