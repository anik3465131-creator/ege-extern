import { Clock3, X } from 'lucide-react'
import clsx from 'clsx'
import { Button, Skeleton } from './ui'

export function GenerationPanel({
  title,
  stages,
  stageIndex,
  elapsed,
  onCancel,
  note,
}: {
  title: string
  stages: string[]
  stageIndex: number
  elapsed: number
  onCancel: () => void
  note?: string
}) {
  return (
    <div className="card overflow-hidden" role="status" aria-live="polite">
      <div className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4">
        <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft">
          <span className="absolute inset-0 animate-ping rounded-full bg-accent/10" />
          <span className="size-2.5 rounded-full bg-accent" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">{title}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-ink-3">
            <Clock3 className="size-3.5" /> {elapsed} с · обычно 20–60 секунд
          </p>
        </div>
        <Button variant="ghost" size="sm" icon={<X className="size-3.5" />} onClick={onCancel}>
          Отменить
        </Button>
      </div>
      <div className="px-5 py-4">
        <div className="flex gap-1.5" aria-hidden>
          {stages.map((stage, index) => (
            <span
              key={stage}
              className={clsx(
                'h-1 flex-1 rounded-full transition-colors duration-500',
                index <= stageIndex ? 'bg-accent' : 'bg-sunken',
              )}
            />
          ))}
        </div>
        <ol className="mt-4 grid gap-2 sm:grid-cols-2">
          {stages.map((stage, index) => (
            <li
              key={stage}
              className={clsx(
                'flex items-center gap-2 text-[13px] transition-opacity',
                index <= stageIndex ? 'text-ink-2' : 'text-ink-3/70',
              )}
            >
              <span
                className={clsx(
                  'grid size-4 shrink-0 place-items-center rounded-full border text-[9px] font-semibold',
                  index < stageIndex && 'border-ok/30 bg-ok-soft text-ok',
                  index === stageIndex && 'border-accent bg-accent text-accent-ink',
                  index > stageIndex && 'border-line-strong text-ink-3',
                )}
              >
                {index < stageIndex ? '✓' : index + 1}
              </span>
              {stage}
            </li>
          ))}
        </ol>
        {note && <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-ink-3">{note}</p>}
      </div>
    </div>
  )
}

export function LessonSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]" aria-hidden>
      <div>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-9 w-[78%]" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-[88%]" />
        <div className="mt-8 rounded-[14px] border border-line bg-surface p-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-5 w-[62%]" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-[84%]" />
        </div>
        <div className="mt-9">
          <Skeleton className="h-6 w-[56%]" />
          <div className="mt-5 grid gap-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="mt-2 h-3.5 w-[72%]" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-9 rounded-[14px] border border-line bg-surface p-5">
          <Skeleton className="h-5 w-[44%]" />
          <div className="mt-4 grid gap-3">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-4" style={{ width: `${92 - index * 7}%` }} />
            ))}
          </div>
        </div>
      </div>
      <div className="hidden lg:block">
        <div className="rounded-[14px] border border-line bg-surface p-4">
          <Skeleton className="h-3 w-24" />
          <div className="mt-4 grid gap-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-10" />
            ))}
          </div>
        </div>
        <Skeleton className="mt-4 h-11" />
      </div>
    </div>
  )
}

export function QuizSkeleton() {
  return (
    <div className="mt-6" aria-hidden>
      <div className="card p-5 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="mt-5 h-6 w-[82%]" />
        <Skeleton className="mt-2 h-6 w-[60%]" />
        <div className="mt-7 grid gap-2.5">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-12 w-full rounded-[12px]" />
          ))}
        </div>
        <Skeleton className="mt-6 h-10 w-36" />
      </div>
    </div>
  )
}
