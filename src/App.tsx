import type { ReactNode } from 'react'
import { useApp } from './store'
import { MobileChrome, Sidebar } from './components/Sidebar'
import { LibraryView } from './components/LibraryView'
import { UploadView } from './components/UploadView'
import { GenerateView } from './components/GenerateView'
import { ProgressView } from './components/ProgressView'
import { LessonView } from './components/LessonView'
import { QuizView } from './components/QuizView'
import { ResultsView } from './components/ResultsView'
import { SettingsModal } from './components/SettingsModal'
import { Button, ToastStack } from './components/ui'

function NotFound({ onHome }: { onHome: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="label">Ошибка навигации</p>
      <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.03em] text-ink">Страница не найдена</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">
        Возможно, тема была удалена. Вернитесь в библиотеку и выберите другой материал.
      </p>
      <Button variant="primary" className="mt-5" onClick={onHome}>
        В библиотеку
      </Button>
    </div>
  )
}

export function App() {
  const { view, navigate, data, toasts, dismissToast } = useApp()

  let content: ReactNode
  if (view.name === 'library') content = <LibraryView />
  else if (view.name === 'upload') content = <UploadView />
  else if (view.name === 'generate') content = <GenerateView />
  else if (view.name === 'progress') content = <ProgressView />
  else if (view.name === 'lesson') {
    const topic = data.topics.find((item) => item.id === view.topicId)
    content = topic ? (
      <LessonView key={topic.id} topic={topic} initialTab={view.tab} />
    ) : (
      <NotFound onHome={() => navigate({ name: 'library' }, { replace: true })} />
    )
  } else if (view.name === 'quiz') {
    content = (
      <QuizView
        key={`${view.topicId ?? 'all'}:${view.mode}:${view.fresh ? 'new' : 'cached'}`}
        mode={view.mode}
        topicId={view.topicId}
        fresh={view.fresh}
      />
    )
  } else if (view.name === 'results') {
    content = <ResultsView key={view.attemptId} attemptId={view.attemptId} />
  } else {
    content = <NotFound onHome={() => navigate({ name: 'library' }, { replace: true })} />
  }

  return (
    <div className="min-h-dvh bg-paper">
      <Sidebar />
      <MobileChrome />
      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1160px] px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
          {content}
        </div>
      </main>
      <SettingsModal />
      <ToastStack toasts={toasts} dismiss={dismissToast} />
    </div>
  )
}
