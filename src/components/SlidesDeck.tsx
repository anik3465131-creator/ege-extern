import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Lightbulb } from 'lucide-react'
import clsx from 'clsx'
import type { LessonSlide } from '../types'
import { Button, IconButton } from './ui'

export function SlidesDeck({ slides, deckTitle }: { slides: LessonSlide[]; deckTitle: string }) {
  const [index, setIndex] = useState(0)
  const safeSlides = slides.length ? slides : [{ title: deckTitle, bullets: [] }]
  const total = safeSlides.length
  const current = safeSlides[Math.min(index, total - 1)]

  useEffect(() => {
    setIndex(0)
  }, [slides])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [role="dialog"]')) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIndex((value) => Math.min(value + 1, total - 1))
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((value) => Math.max(value - 1, 0))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  const go = (next: number) => setIndex(Math.max(0, Math.min(total - 1, next)))

  return (
    <div className="animate-fade">
      <div className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-[0_1px_2px_rgb(20_24_16/0.03)]">
        <div className="h-1 bg-sunken">
          <div
            className="h-full rounded-r-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
        <div className="relative px-5 py-6 sm:px-10 sm:py-9">
          <div className="flex items-center justify-between gap-4">
            <span className="label">Слайд {String(index + 1).padStart(2, '0')}</span>
            <span className="hidden max-w-[40ch] truncate text-[11px] font-medium tracking-[0.08em] text-ink-3 uppercase sm:block">
              {deckTitle}
            </span>
          </div>

          <div className="mt-7 min-h-[320px] sm:min-h-[340px]">
            <h2 className="max-w-[26ch] text-[27px] leading-[1.12] font-semibold tracking-[-0.03em] text-ink sm:text-[35px]">
              {current.title}
            </h2>
            {current.lead && (
              <p className="mt-3 max-w-[58ch] text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">
                {current.lead}
              </p>
            )}

            <ul className="mt-7 grid gap-3.5 sm:mt-8">
              {current.bullets.map((bullet, bulletIndex) => (
                <li
                  key={`${bullet}-${bulletIndex}`}
                  className="animate-rise flex max-w-[62ch] gap-3 text-[14.5px] leading-relaxed text-ink-2 sm:text-[15.5px]"
                  style={{ animationDelay: `${60 + bulletIndex * 45}ms` }}
                >
                  <span className="mt-[0.55em] size-1.5 shrink-0 rounded-[2px] bg-accent" aria-hidden />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          {current.note && (
            <div className="mt-8 flex max-w-[64ch] items-start gap-2.5 border-t border-line pt-4 text-[13px] leading-relaxed text-ink-3">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
              <p>{current.note}</p>
            </div>
          )}

          <span
            aria-hidden
            className="pointer-events-none absolute right-5 bottom-6 text-[80px] leading-none font-bold tracking-[-0.06em] text-ink/[0.035] tabular sm:right-9 sm:text-[110px]"
          >
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-3 sm:px-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            icon={<ArrowLeft className="size-4" />}
          >
            Назад
          </Button>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Слайды">
            {safeSlides.map((slide, slideIndex) => (
              <button
                key={`${slide.title}-${slideIndex}`}
                type="button"
                role="tab"
                aria-selected={slideIndex === index}
                aria-label={`Слайд ${slideIndex + 1}: ${slide.title}`}
                onClick={() => go(slideIndex)}
                className={clsx(
                  'h-1.5 rounded-full transition-all duration-200',
                  slideIndex === index ? 'w-6 bg-accent' : 'w-1.5 bg-line-strong hover:bg-ink-3',
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className="mr-2 hidden text-[12px] text-ink-3 tabular sm:inline">
              {index + 1} / {total}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => go(index + 1)}
              disabled={index === total - 1}
              trailing={<ArrowRight className="size-4" />}
            >
              Вперёд
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-4 px-1">
        <p className="text-[12px] text-ink-3">Листайте стрелками ← → на клавиатуре</p>
        <p className="text-[12px] text-ink-3 tabular">
          {index + 1} / {total}
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        Слайд {index + 1} из {total}: {current.title}
      </p>
    </div>
  )
}
