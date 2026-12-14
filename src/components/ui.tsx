import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, Loader2, X } from 'lucide-react'
import clsx from 'clsx'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  icon?: ReactNode
  trailing?: ReactNode
  full?: boolean
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-ink border border-transparent hover:bg-accent-strong active:translate-y-px',
  secondary:
    'bg-raised text-ink border border-line-strong hover:border-ink-3 hover:bg-surface active:translate-y-px',
  ghost: 'bg-transparent text-ink-2 border border-transparent hover:bg-sunken hover:text-ink',
  danger: 'bg-transparent text-bad border border-transparent hover:bg-bad-soft',
  inverse:
    'bg-inverse text-inverse-ink border border-transparent hover:opacity-90 active:translate-y-px',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] rounded-[9px] gap-1.5',
  md: 'h-10 px-4 text-[14px] rounded-[11px] gap-2',
  lg: 'h-12 px-5 text-[15px] rounded-[13px] gap-2.5',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading,
  icon,
  trailing,
  full,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex select-none items-center justify-center font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 disabled:opacity-45 disabled:hover:translate-y-0',
        buttonVariants[variant],
        buttonSizes[size],
        full && 'w-full',
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 spin" aria-hidden /> : icon}
      {children}
      {trailing}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
  variant?: 'plain' | 'surface'
}

export function IconButton({ label, children, variant = 'plain', className, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={clsx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-ink-2 transition-colors hover:text-ink',
        variant === 'plain' ? 'hover:bg-sunken' : 'border border-line bg-raised hover:border-line-strong',
        'disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}

type BadgeTone = 'neutral' | 'accent' | 'ok' | 'bad' | 'warn' | 'mark' | 'inverse'

const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-sunken text-ink-2',
  accent: 'bg-accent-soft text-accent',
  ok: 'bg-ok-soft text-ok',
  bad: 'bg-bad-soft text-bad',
  warn: 'bg-warn-soft text-warn',
  mark: 'bg-mark text-mark-ink',
  inverse: 'bg-inverse text-inverse-ink',
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: BadgeTone
  className?: string
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-5 whitespace-nowrap',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function ProgressBar({
  value,
  tone = 'accent',
  className,
  height = 6,
  label,
}: {
  value: number
  tone?: 'accent' | 'ok' | 'bad' | 'ink'
  className?: string
  height?: number
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      className={clsx('w-full overflow-hidden rounded-full bg-sunken', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={clsx(
          'h-full rounded-full transition-[width] duration-500 ease-out',
          tone === 'accent' && 'bg-accent',
          tone === 'ok' && 'bg-ok',
          tone === 'bad' && 'bg-bad',
          tone === 'ink' && 'bg-ink',
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden
      className="shrink-0"
      style={{ borderRadius: Math.round(size * 0.26) }}
    >
      <rect width="64" height="64" rx="15" fill="var(--inverse)" />
      <path d="M17 21h30M17 31h21M17 41h25" stroke="var(--inverse-ink)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M41 41h9" stroke="var(--mark)" strokeWidth="8" strokeLinecap="round" />
    </svg>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx('size-4 spin', className)} aria-hidden />
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={clsx('skeleton', className)} style={style} aria-hidden />
}

export function Callout({
  icon,
  title,
  children,
  tone = 'neutral',
  className,
  action,
}: {
  icon?: ReactNode
  title?: string
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'ok' | 'bad' | 'warn' | 'mark'
  className?: string
  action?: ReactNode
}) {
  const toneClass = {
    neutral: 'border-line bg-sunken',
    accent: 'border-accent/25 bg-accent-soft',
    ok: 'border-ok/25 bg-ok-soft',
    bad: 'border-bad/25 bg-bad-soft',
    warn: 'border-warn/25 bg-warn-soft',
    mark: 'border-mark/50 bg-mark/25',
  }[tone]
  return (
    <div className={clsx('flex gap-3 rounded-[13px] border px-4 py-3.5', toneClass, className)}>
      {icon && <div className="mt-0.5 shrink-0 text-ink-2">{icon}</div>}
      <div className="min-w-0 flex-1">
        {title && <p className="mb-0.5 text-[13px] font-semibold text-ink">{title}</p>}
        <div className="text-[13.5px] leading-relaxed text-ink-2">{children}</div>
      </div>
      {action}
    </div>
  )
}


export function ToastStack({
  toasts,
  dismiss,
}: {
  toasts: { id: string; message: string; tone: 'success' | 'error' | 'info' }[]
  dismiss: (id: string) => void
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:right-6 lg:left-auto lg:items-end"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
      ))}
    </div>
  )
}

function ToastItem({
  toast,
  dismiss,
}: {
  toast: { id: string; message: string; tone: 'success' | 'error' | 'info' }
  dismiss: (id: string) => void
}) {
  const timer = useRef<number | null>(null)
  useEffect(() => {
    timer.current = window.setTimeout(() => dismiss(toast.id), 4200)
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [dismiss, toast.id])

  return (
    <div className="animate-toast pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-[13px] border border-line-strong bg-raised px-3.5 py-3 shadow-[var(--shadow-float)]">
      <span
        className={clsx(
          'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
          toast.tone === 'success' && 'bg-ok-soft text-ok',
          toast.tone === 'error' && 'bg-bad-soft text-bad',
          toast.tone === 'info' && 'bg-accent-soft text-accent',
        )}
      >
        {toast.tone === 'success' ? (
          <Check className="size-3" strokeWidth={3} />
        ) : toast.tone === 'error' ? (
          <X className="size-3" strokeWidth={3} />
        ) : (
          <span className="size-1.5 rounded-full bg-current" />
        )}
      </span>
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink">{toast.message}</p>
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label="Закрыть уведомление"
        className="mt-0.5 rounded p-0.5 text-ink-3 transition-colors hover:text-ink"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 30)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable.length) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [onClose, open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-6">
      <div
        className="animate-fade fixed inset-0 bg-[#0e100c]/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          'animate-modal relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] border border-line bg-surface shadow-[var(--shadow-float)] outline-none sm:rounded-[18px]',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-xl',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
            {subtitle && <p className="mt-1 max-w-[52ch] text-[13px] text-ink-3">{subtitle}</p>}
          </div>
          <IconButton label="Закрыть" onClick={onClose} variant="plain">
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-line px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}



