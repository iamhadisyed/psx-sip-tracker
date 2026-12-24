import { useState, type FormEvent } from 'react'
import { LockKeyhole } from 'lucide-react'
import { login, setupPassword } from '../lib/api'
import { Button } from './ui/Button'
import { ThemeToggle } from './ThemeToggle'

interface LoginScreenProps {
  preview?: boolean
  onSuccess: () => void
  onCancelPreview?: () => void
}

export function LoginScreen({ preview = false, onSuccess, onCancelPreview }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'setup'>('login')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'setup') {
        if (password !== confirm) throw new Error('Passwords do not match.')
        await setupPassword(password)
        await login(password)
      } else {
        try {
          await login(password)
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Login failed.'
          if (/password is not set/i.test(message)) {
            setMode('setup')
            throw new Error('No password is configured yet. Create one to finish first-time setup.')
          }
          throw err
        }
      }
      setPassword('')
      setConfirm('')
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hero-glow flex min-h-svh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-highlight">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent-soft text-accent">
              <LockKeyhole size={18} strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                {preview ? 'Login preview' : 'Live Sheets mode'}
              </p>
              <h1 className="text-[22px] font-semibold text-fg">
                {mode === 'setup' ? 'Create dashboard password' : 'Sign in'}
              </h1>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <p className="mb-5 text-sm text-fg-muted">
          {mode === 'setup'
            ? 'First-time setup hashes the password in Apps Script. Use at least 6 characters.'
            : 'Enter the dashboard password stored as a hash in the Config sheet.'}
        </p>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
              Password
            </span>
            <input
              type="password"
              autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
              required
              minLength={6}
            />
          </label>
          {mode === 'setup' ? (
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                Confirm password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                className="h-11 w-full rounded-sm border border-border-strong bg-raised px-3 text-fg outline-none focus:shadow-ring"
                required
                minLength={6}
              />
            </label>
          ) : null}
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'setup' ? 'Save password' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="text-sm font-semibold text-accent hover:text-accent-hover"
            onClick={() => {
              setMode(mode === 'login' ? 'setup' : 'login')
              setError(null)
            }}
          >
            {mode === 'login' ? 'First-time setup' : 'Back to sign in'}
          </button>
          {preview && onCancelPreview ? (
            <Button variant="ghost" size="sm" onClick={onCancelPreview}>
              Back to mock dashboard
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
