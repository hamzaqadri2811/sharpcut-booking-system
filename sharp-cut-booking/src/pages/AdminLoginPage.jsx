import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { login } from '../api'
import LogoMark from '../components/LogoMark'
import ThemeToggle from '../components/ThemeToggle'

const ADMIN_TOKEN_KEY = 'sharpcut_admin_token'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(location.state?.message ?? '')

  useEffect(() => {
    if (
      window.localStorage.getItem(ADMIN_TOKEN_KEY) ||
      window.sessionStorage.getItem(ADMIN_TOKEN_KEY)
    ) {
      navigate('/admin/dashboard', { replace: true })
    }
  }, [navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    if (isLoading) return
    setError('')
    setIsLoading(true)
    try {
      const response = await login(username, password)
      if (!response?.token) {
        throw new Error('The server did not return an authentication token.')
      }

      window.localStorage.removeItem(ADMIN_TOKEN_KEY)
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY)
      const storage = rememberMe ? window.localStorage : window.sessionStorage
      storage.setItem(ADMIN_TOKEN_KEY, response.token)
      navigate('/admin/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="subtle-grid-pattern flex min-h-screen flex-col justify-between bg-[var(--bg)] text-[var(--text)]">
      {/* Deep Olive Header */}
      <header className="border-b border-[var(--header-border)] bg-[var(--header-bg)] text-[var(--header-text)] backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <LogoMark onDark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle onDark className="h-9 w-9" />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F8F9F5]/25 bg-[#F8F9F5]/10 px-3.5 py-2 text-xs font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to Studio</span>
              <span className="sm:hidden">Home</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto my-10 w-full max-w-md px-4">
        <div
          style={{ boxShadow: 'var(--shadow-primary)' }}
          className="rounded-3xl border border-[var(--border)] bg-[var(--card)]"
        >
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--heading)]">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
                  Staff Access
                </p>
                <h1 className="font-display text-2xl font-semibold text-[var(--heading)]">
                  Admin Portal
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
              Sign in to manage daily bookings, barber schedules, services, and studio working hours.
            </p>

            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] p-3.5">
              <p className="text-xs leading-relaxed text-[var(--text)]">
                Portfolio demo: username demo, password demo1234
              </p>
              <button
                type="button"
                onClick={() => {
                  setUsername('demo')
                  setPassword('demo1234')
                  setError('')
                }}
                className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--card)] px-3 py-2 text-xs font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--bg)]"
              >
                Fill form
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                >
                  Username
                </label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    id="admin-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    autoComplete="username"
                    required
                    className="input-focus-glow w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] py-3 pl-10 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="input-focus-glow w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] py-3 pl-10 pr-11 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--subtle)] transition-colors hover:text-[var(--text)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#4A5D4E] dark:accent-[#9EB6A4]"
                  />
                  Remember this device
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setError('Password reset is not available. Contact your studio administrator.')
                  }
                  className="text-xs font-semibold text-[var(--heading)] hover:text-[var(--primary)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    key="admin-error"
                    role="alert"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-start gap-2.5 rounded-xl border border-[#A94B3C]/30 bg-[#A94B3C]/10 p-3.5 text-xs leading-relaxed text-[var(--text)]"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A94B3C]" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={isLoading}
                className="organic-primary-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-85"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing In…
                  </>
                ) : (
                  'Sign In to Dashboard'
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-[var(--border)] pt-4 text-center text-[11px] font-medium text-[var(--subtle)]">
              Secure access for SharpCut Studio staff
            </div>
          </div>
        </div>
      </main>

      <footer className="pb-6 text-center text-xs font-medium text-[var(--subtle)]">
        SharpCut Studio · Gulshan-e-Iqbal, Karachi
      </footer>
    </div>
  )
}
