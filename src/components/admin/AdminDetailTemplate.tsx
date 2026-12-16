import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  Loader2,
  MoreHorizontal,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useUnsavedChanges } from '@/src/components/admin/useUnsavedChanges';
import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { Skeleton } from '@/src/components/ui/skeleton';
import { cn } from '@/src/lib/utils';

export interface DetailOverflowAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
}

export interface DetailSettingsRailConfig {
  status?: React.ReactNode;
  visibility?: React.ReactNode;
  organization?: React.ReactNode;
  preview?: React.ReactNode;
  extra?: React.ReactNode;
}

export interface AdminDetailTemplateProps {
  backTo: string;
  backLabel?: string;
  onBack?: () => void;
  title: string;
  statusBadge?: React.ReactNode;
  subtitle?: React.ReactNode;
  // Header right actions
  onDuplicate?: () => void;
  duplicateLabel?: string;
  previewTo?: string;
  onPreview?: () => void;
  previewLabel?: string;
  onSave?: () => void;
  saveLabel?: string;
  saveType?: 'button' | 'submit';
  saveDisabled?: boolean;
  saving?: boolean;
  hideSaveButton?: boolean;
  overflowActions?: DetailOverflowAction[];
  extraHeaderActions?: React.ReactNode;
  // Banner / Top stepper / Profile header
  topSlot?: React.ReactNode;
  // Two-column slots (2/3 left, 1/3 sticky right)
  children: React.ReactNode;
  settingsRail?: DetailSettingsRailConfig;
  sidebar?: React.ReactNode;
  // Unsaved changes bar
  isDirty?: boolean;
  onDiscard?: () => void;
  unsavedMessage?: string;
  // Loading / Not Found
  loading?: boolean;
  className?: string;
}

export function DetailCard({
  title,
  description,
  icon,
  headerAction,
  children,
  className,
  bodyClassName,
  noBodyPadding = false,
}: {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  noBodyPadding?: boolean;
}) {
  return (
    <section
      className={cn(
        'rounded-[24px] border border-line bg-surface shadow-card overflow-hidden',
        !noBodyPadding && 'p-5 sm:p-6 space-y-4',
        className
      )}
    >
      {(title || description || headerAction) && (
        <div
          className={cn(
            'flex flex-wrap items-start justify-between gap-3',
            noBodyPadding && 'px-5 sm:px-6 pt-5 pb-4 border-b border-line'
          )}
        >
          <div className="min-w-0 space-y-0.5">
            {title && (
              <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
                {icon && <span className="text-forest dark:text-sage shrink-0">{icon}</span>}
                <span>{title}</span>
              </h2>
            )}
            {description && <p className="text-xs text-muted-text leading-relaxed">{description}</p>}
          </div>
          {headerAction && <div className="shrink-0 flex flex-wrap items-center gap-2">{headerAction}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-error flex items-center gap-1.5 mt-1">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export interface StepperStep<T extends string = string> {
  id: T;
  label: string;
  caption?: string;
}

export function DetailStatusStepper<T extends string>({
  steps,
  currentStep,
  cancelledState,
  onStepSelect,
}: {
  steps: StepperStep<T>[];
  currentStep: T;
  cancelledState?: { active: boolean; label: string; description?: string };
  onStepSelect?: (step: T) => void;
}) {
  const activeIdx = steps.findIndex((s) => s.id === currentStep);

  return (
    <div className="rounded-[24px] border border-line bg-surface p-4 sm:p-5 shadow-card">
      {cancelledState?.active ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-error-border bg-error-soft px-4 py-3 text-xs text-error">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">{cancelledState.label}</p>
              {cancelledState.description && (
                <p className="text-[11px] opacity-90 mt-0.5">{cancelledState.description}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {steps.map((step, index) => {
            const isDone = activeIdx > index;
            const isCurrent = activeIdx === index;
            const clickable = Boolean(onStepSelect);
            const Comp = clickable ? 'button' : 'div';
            return (
              <li key={step.id} className="min-w-0">
                <Comp
                  {...(clickable ? { type: 'button' as const, onClick: () => onStepSelect?.(step.id) } : {})}
                  className={cn(
                    'w-full text-start rounded-[16px] border px-3 py-2.5 transition-colors flex items-start gap-2.5 min-h-[44px]',
                    isCurrent
                      ? 'border-forest bg-forest-soft/70 text-ink'
                      : isDone
                        ? 'border-line bg-surface-tint text-ink'
                        : 'border-line/70 bg-surface text-muted-text',
                    clickable && 'hover:border-forest/50 cursor-pointer'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 tabular-nums transition-colors',
                      isCurrent
                        ? 'bg-forest text-white'
                        : isDone
                          ? 'bg-forest-soft text-forest dark:text-sage'
                          : 'bg-surface-subtle text-muted-text'
                    )}
                  >
                    {isDone ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        'block text-xs font-semibold truncate',
                        isCurrent ? 'text-forest dark:text-sage' : isDone ? 'text-ink' : 'text-muted-text'
                      )}
                    >
                      {step.label}
                    </span>
                    {step.caption && (
                      <span className="block text-[10px] text-muted-text truncate">{step.caption}</span>
                    )}
                  </span>
                </Comp>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function AdminDetailTemplate({
  backTo,
  backLabel = 'Back',
  onBack,
  title,
  statusBadge,
  subtitle,
  onDuplicate,
  duplicateLabel = 'Duplicate',
  previewTo,
  onPreview,
  previewLabel = 'Preview',
  onSave,
  saveLabel = 'Save',
  saveType = 'button',
  saveDisabled = false,
  saving = false,
  hideSaveButton = false,
  overflowActions = [],
  extraHeaderActions,
  topSlot,
  children,
  settingsRail,
  sidebar,
  isDirty = false,
  onDiscard,
  unsavedMessage = 'Unsaved changes',
  loading = false,
  className,
}: AdminDetailTemplateProps) {
  useUnsavedChanges(isDirty);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
          </div>
        </div>
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <Skeleton className="h-64 rounded-[24px]" />
            <Skeleton className="h-52 rounded-[24px]" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            <Skeleton className="h-44 rounded-[24px]" />
            <Skeleton className="h-48 rounded-[24px]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('space-y-6', isDirty ? 'pb-24' : 'pb-6', className)}>
      {/* Shared Header: Back arrow, Title + Status pill, Right actions (Duplicate, Preview, Save + menu) */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {onBack ? (
            <Button
              type="button"
              variant="icon"
              size="icon"
              onClick={onBack}
              aria-label={backLabel}
              className="mt-0.5 shrink-0 border border-line bg-surface"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              asChild
              type="button"
              variant="icon"
              size="icon"
              aria-label={backLabel}
              className="mt-0.5 shrink-0 border border-line bg-surface"
            >
              <Link to={backTo}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-medium text-ink tracking-tight truncate">
                {title}
              </h1>
              {statusBadge}
            </div>
            {subtitle && <div className="text-xs text-muted-text">{subtitle}</div>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {extraHeaderActions}

          {onDuplicate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDuplicate}
              className="min-h-[44px] lg:min-h-[36px] gap-1.5"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{duplicateLabel}</span>
            </Button>
          )}

          {previewTo ? (
            <Button
              asChild
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[44px] lg:min-h-[36px] gap-1.5"
            >
              <Link to={previewTo} target="_blank" rel="noreferrer">
                <Eye className="h-3.5 w-3.5" />
                <span>{previewLabel}</span>
              </Link>
            </Button>
          ) : onPreview ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPreview}
              className="min-h-[44px] lg:min-h-[36px] gap-1.5"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewLabel}</span>
            </Button>
          ) : null}

          {overflowActions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="More actions"
                  className="min-h-[44px] lg:min-h-[36px] w-11 lg:w-9 px-0"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 p-1.5">
                {overflowActions.map((act) => (
                  <React.Fragment key={act.id}>
                    {act.dividerBefore && <DropdownMenuSeparator />}
                    <DropdownMenuItem
                      disabled={act.disabled}
                      onClick={act.onClick}
                      className={cn(
                        'rounded-[10px] px-2.5 py-2 text-xs gap-2 cursor-pointer',
                        act.destructive && 'text-error focus:text-error'
                      )}
                    >
                      {act.icon && <span className="shrink-0">{act.icon}</span>}
                      <span>{act.label}</span>
                    </DropdownMenuItem>
                  </React.Fragment>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {!hideSaveButton && (
            <Button
              type={saveType}
              size="sm"
              onClick={saveType === 'button' ? onSave : undefined}
              disabled={saveDisabled || saving}
              className="min-h-[44px] lg:min-h-[36px] gap-1.5 px-4"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Saving...' : saveLabel}</span>
            </Button>
          )}
        </div>
      </header>

      {/* Top Stepper / Profile Header / Autosave Banner */}
      {topSlot}

      {/* Two-Column Split: 2/3 Left Main Cards, 1/3 Sticky Right Settings Rail */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-5">{children}</div>

        <aside className="lg:col-span-4 min-w-0 space-y-5 lg:sticky lg:top-20">
          {settingsRail ? (
            <>
              {settingsRail.status && (
                <DetailCard title="Status" description="Current operational state and lifecycle stage.">
                  {settingsRail.status}
                </DetailCard>
              )}
              {settingsRail.visibility && (
                <DetailCard title="Visibility" description="Channel availability and storefront exposure.">
                  {settingsRail.visibility}
                </DetailCard>
              )}
              {settingsRail.organization && (
                <DetailCard title="Organization" description="Grouping, categorization, and tags.">
                  {settingsRail.organization}
                </DetailCard>
              )}
              {settingsRail.extra}
              {settingsRail.preview && (
                <DetailCard
                  title="Live Preview"
                  headerAction={
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-forest dark:text-sage px-2 py-0.5 rounded-full bg-forest-soft">
                      Live
                    </span>
                  }
                >
                  {settingsRail.preview}
                </DetailCard>
              )}
            </>
          ) : (
            sidebar
          )}
        </aside>
      </div>

      {/* Sticky Bottom Unsaved Changes Bar */}
      {isDirty && (
        <div
          role="region"
          aria-label="Unsaved changes bar"
          className="no-print sticky bottom-4 z-30"
        >
          <div className="rounded-[20px] border border-warning-border bg-surface/95 backdrop-blur-md shadow-floating px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="h-8 w-8 rounded-full bg-warning-soft text-warning flex items-center justify-center shrink-0">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div>
                <p className="font-semibold text-ink">{unsavedMessage}</p>
                <p className="text-[11px] text-muted-text">
                  Review your updates before leaving or save now to publish changes.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 ms-auto">
              {onDiscard && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onDiscard}
                  disabled={saving}
                  className="min-h-[44px] lg:min-h-[36px] gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Discard</span>
                </Button>
              )}
              <Button
                type={saveType}
                size="sm"
                onClick={saveType === 'button' ? onSave : undefined}
                disabled={saveDisabled || saving}
                className="min-h-[44px] lg:min-h-[36px] gap-1.5 px-4"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{saving ? 'Saving...' : saveLabel}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
