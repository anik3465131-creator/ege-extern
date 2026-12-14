import { FileUp, LibraryBig, Moon, Settings2, Sparkles, Sun, TrendingUp } from 'lucide-react'
import clsx from 'clsx'
import type { View } from '../types'
import { useApp } from '../store'
import { BrandMark } from './ui'

type NavKey = 'library' | 'upload' | 'generate' | 'progress'

const NAV: { key: NavKey; label: string; hint: string; icon: typeof LibraryBig; view: View }[] = [
  { key: 'library', label: 'Библиотека', hint: 'темы и конспекты', icon: LibraryBig, view: { name: 'library' } },
  { key: 'upload', label: 'Из файла', hint: 'PPTX, PDF, скриншоты', icon: FileUp, view: { name: 'upload' } },
  { key: 'generate', label: 'Новая тема', hint: 'по кодификатору', icon: Sparkles, view: { name: 'generate' } },
  { key: 'progress', label: 'Прогресс', hint: 'результаты и ошибки', icon: TrendingUp, view: { name: 'progress' } },
]

function activeKey(view: View): NavKey {
  if (view.name === 'upload' || view.name === 'generate' || view.name === 'progress') return view.name
  if (view.name === 'results') return 'progress'
  return 'library'
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark size={32} />
      <div className="min-w-0">
        <p className="text-[17px] leading-none font-semibold tracking-[-0.045em] text-ink lowercase">экстерн</p>
        <p className="mt-1 text-[9.5px] leading-none font-medium tracking-[0.1em] text-ink-3 uppercase">
          обществознание · 80+
        </p>
      </div>
    </div>
  )
}

export function Sidebar() {
  const { view, navigate, openSettings, toggleTheme, data } = useApp()
  const current = activeKey(view)

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-paper-2/60 px-3 py-5 lg:flex">
      <div className="px-2.5">
        <Brand />
      </div>

      <nav className="mt-8" aria-label="Разделы">
        <p className="label px-2.5">Работа</p>
        <ul className="mt-2 grid gap-0.5">
          {NAV.map((item) => {
            const active = current === item.key
            const Icon = item.icon
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => navigate(item.view)}
                  aria-current={active ? 'page' : undefined}
                  className={clsx(
                    'group flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left transition-colors',
                    active ? 'bg-surface text-ink shadow-[0_1px_0_var(--line)]' : 'text-ink-2 hover:bg-surface/70 hover:text-ink',
                  )}
                >
                  <span
                    className={clsx(
                      'grid size-7 shrink-0 place-items-center rounded-[7px] transition-colors',
                      active ? 'bg-accent-soft text-accent' : 'text-ink-3 group-hover:text-ink-2',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{item.label}</span>
                    <span className="mt-0.5 block truncate text-[10.5px] leading-none text-ink-3">{item.hint}</span>
                  </span>
                  {item.key === 'progress' && Object.keys(data.errors).length > 0 && (
                    <span className="ml-auto rounded-full bg-bad-soft px-1.5 py-0.5 text-[10px] font-semibold text-bad tabular">
                      {Object.keys(data.errors).length}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="mt-auto grid gap-2 pt-6">
        <div className="rounded-[12px] border border-line bg-surface/80 px-3 py-3">
          <p className="label">Готовность к 80+</p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-3">
            Конспект → слайды → тест. Тема считается закрытой после 80% в тесте.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openSettings}
            className="flex h-9 flex-1 items-center gap-2 rounded-[9px] px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-surface hover:text-ink"
          >
            <Settings2 className="size-4 text-ink-3" />
            Настройки
            <span
              className={clsx(
                'ml-auto size-1.5 rounded-full',
                data.settings.apiKey ? 'bg-ok' : 'bg-line-strong',
              )}
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={data.theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            className="grid size-9 shrink-0 place-items-center rounded-[9px] text-ink-3 transition-colors hover:bg-surface hover:text-ink"
          >
            {data.theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </div>
    </aside>
  )
}

export function MobileChrome() {
  const { view, navigate, openSettings, data } = useApp()
  const current = activeKey(view)

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={openSettings}
          aria-label="Настройки"
          className="grid size-9 place-items-center rounded-[9px] border border-line bg-surface text-ink-2"
        >
          <Settings2 className="size-4" />
        </button>
      </header>

      <nav
        aria-label="Разделы"
        className={clsx(
          'fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden',
          view.name === 'quiz' && 'hidden',
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="grid grid-cols-4">
          {NAV.map((item) => {
            const active = current === item.key
            const Icon = item.icon
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => navigate(item.view)}
                  aria-current={active ? 'page' : undefined}
                  className={clsx(
                    'relative flex w-full flex-col items-center gap-1 py-2.5 transition-colors',
                    active ? 'text-accent' : 'text-ink-3',
                  )}
                >
                  {active && <span className="absolute top-0 h-0.5 w-7 rounded-full bg-accent" />}
                  <span className="relative">
                    <Icon className="size-[19px]" />
                    {item.key === 'progress' && Object.keys(data.errors).length > 0 && (
                      <span className="absolute -top-1 -right-1.5 grid size-3.5 place-items-center rounded-full bg-bad text-[8px] font-bold text-white dark:text-[#241511]">
                        {Object.keys(data.errors).length}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] font-medium">{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
