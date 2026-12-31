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
      <header className="border-b border-[var(--header-border)] bg-[var(--header-bg-solid)] text-[var(--header-text)] backdrop-blur-xl">
        <div className="mx-auto flex h-[70px] w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <LogoMark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-3.5 py-2 text-xs font-medium text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to Studio</span>
              <span className="sm:hidden">Home</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto my-12 w-full max-w-md px-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          style={{ boxShadow: 'var(--shadow-primary)' }}
          className="overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--card)]"
        >
          <div className="h-1 w-full bg-gradient-to-r from-[#35451F] via-[#B08D4C] to-[#556B2F]" />
          <div className="p-7 sm:p-8">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--primary-soft)] text-[var(--primary)]">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--brass)]">
                  Staff Access
                </p>
                <h1 className="font-display text-2xl font-medium text-[var(--heading)]">
                  Admin <span className="italic text-[var(--primary)]">portal</span>
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
              Sign in to review daily chairs, manage appointments, and oversee studio schedules.
            </p>

            <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] p-3.5">
              <p className="text-xs leading-relaxed text-[var(--text)]">
                Portfolio demo: <span className="font-mono font-semibold">demo</span> /{' '}
                <span className="font-mono font-semibold">demo1234</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setUsername('demo')
                  setPassword('demo1234')
                  setError('')
                }}
                className="shrink-0 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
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
                  <UserRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    id="admin-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    autoComplete="username"
                    required
                    className="input-focus-glow w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] py-3 pl-11 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="input-focus-glow w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] py-3 pl-11 pr-11 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--subtle)] transition-colors hover:text-[var(--text)]"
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
                    className="h-4 w-4 rounded accent-[#556B2F] dark:accent-[#8FA65D]"
                  />
                  Remember this device
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setError('Password reset is not available. Contact your studio administrator.')
                  }
                  className="text-xs font-semibold text-[var(--primary)] hover:underline"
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
                    className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-3.5 text-xs leading-relaxed text-[var(--text)]"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={isLoading}
                className="olive-btn mt-2 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-85"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing In…
                  </>
                ) : (
                  'Sign in to dashboard'
                )}
              </button>
            </form>

            <div className="receipt-light-divider mt-6 pt-4 text-center text-[11px] font-medium text-[var(--subtle)]">
              Authorized access for SharpCut Studio staff
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="pb-6 text-center text-xs font-medium text-[var(--subtle)]">
        SharpCut Studio · Gulshan-e-Iqbal, Karachi
      </footer>
    </div>
  )
}
