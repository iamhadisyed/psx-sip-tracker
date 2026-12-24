import { RefreshCw } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './ui/Button'

interface ConfirmModalProps {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  busy?: boolean
  danger?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  busy = false,
  danger = false,
  onClose,
  onConfirm,
}: ConfirmModalProps) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-fg-muted">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy} aria-busy={busy}>
          {busy ? <RefreshCw size={14} strokeWidth={1.75} className="animate-spin" /> : null}
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
