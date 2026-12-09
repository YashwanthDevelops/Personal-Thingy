import type { ComponentProps, FormEventHandler, ReactNode } from 'react'
import { X } from 'lucide-react'
import { GlassButton } from './vendor/liquid-glass/glass-button.tsx'
import { GlassDialog, GlassDialogContent, GlassDialogTitle } from './vendor/liquid-glass/glass-dialog.tsx'

interface PlannerDialogProps {
  open: boolean
  title: string
  busy: boolean
  requestClose: () => void
  closed: () => void
  initialFocus?: ComponentProps<typeof GlassDialogContent>['initialFocus']
  children: ReactNode
  actions?: ReactNode
  onSubmit?: FormEventHandler<HTMLFormElement>
  className?: string
}

export function PlannerDialog({ open, title, busy, requestClose, closed, initialFocus, children, actions, onSubmit, className = '' }: PlannerDialogProps) {
  return (
    <GlassDialog open={open} onOpenChange={next => { if (!next && !busy) requestClose() }}
      onOpenChangeComplete={next => { if (!next) closed() }}>
      <GlassDialogContent className={`task-pane ${className}`} tint={0.8} dim={0.21} initialFocus={initialFocus}>
        <form className="sheet-frame" onSubmit={onSubmit}>
          <header className="editor-heading">
            <GlassDialogTitle>{title}</GlassDialogTitle>
            <GlassButton className="surface-control sheet-close" icon={<X />} aria-label={`Close ${title.toLowerCase()}`}
              type="button" tempo="quick" disabled={busy} onClick={requestClose} />
          </header>
          <div className="sheet-body">{children}</div>
          {actions && <footer className="editor-footer">{actions}</footer>}
        </form>
      </GlassDialogContent>
    </GlassDialog>
  )
}
