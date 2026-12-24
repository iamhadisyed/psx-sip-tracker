import { RefreshCw } from 'lucide-react'

export function PageLoader({ label = 'Loading your PSX portfolio...' }: { label?: string }) {
  return (
    <div className="hero-glow flex min-h-svh items-center justify-center px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <RefreshCw size={28} strokeWidth={1.75} className="animate-spin text-accent" />
        <p className="text-sm text-fg-muted">{label}</p>
      </div>
    </div>
  )
}
