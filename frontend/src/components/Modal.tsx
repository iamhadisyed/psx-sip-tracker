import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './ui/Button'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center">
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close dialog" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative z-10 max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-overlay p-5 shadow-float"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="modal-title" className="text-[17px] font-semibold text-fg">
            {title}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={1.75} />
          </Button>
        </div>
        {children}
      </div>
    </div>
  )
}
