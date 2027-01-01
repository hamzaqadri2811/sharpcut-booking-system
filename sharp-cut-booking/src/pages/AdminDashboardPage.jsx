import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Info,
  LogOut,
  Phone,
  RotateCw,
  Scissors,
  UserRound,
  XCircle,
} from 'lucide-react'
import { cancelBooking, getAdminBookings, getServices } from '../api'
import AdminManagementPanel from '../components/admin/AdminManagementPanel'
import LogoMark from '../components/LogoMark'
import ThemeToggle from '../components/ThemeToggle'

const ADMIN_TOKEN_KEY = 'sharpcut_admin_token'
const currencyFormatter = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
})

function toLocalDateString(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  })
}

function readAdminToken() {
  return (
    window.localStorage.getItem(ADMIN_TOKEN_KEY) ||
    window.sessionStorage.getItem(ADMIN_TOKEN_KEY)
  )
}

function isDemoToken(token) {
  try {
    const encodedPayload = token.split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(token.split('.')[1].length / 4) * 4, '=')
    const payload = JSON.parse(window.atob(encodedPayload))
    const role =
      payload.role || payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']
    return Array.isArray(role) ? role.includes('Demo') : role === 'Demo'
  } catch {
    return false
  }
}

function StatusPill({ status }) {
  const normalized = (status || '').toLowerCase()
  if (normalized === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--primary)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
        {status}
      </span>
    )
  }
  if (normalized === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brass-line)] bg-[var(--brass-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brass)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--brass)]" />
        {status}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--danger-border)] bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--danger)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--danger)]" />
      {status || 'Cancelled'}
    </span>
  )
}

function SummaryCard({ icon: Icon, label, value, accent = false }) {
  return (
    <div
      style={{ boxShadow: 'var(--shadow-card)' }}
      className={`rounded-3xl border p-5 sm:p-6 ${
        accent
          ? 'olive-ticket-bg border-[#C9A762]/35 text-[#FBF7EE]'
          : 'border-[var(--border)] bg-[var(--card)] text-[var(--heading)]'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p
          className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${
            accent ? 'text-[#C9A762]' : 'text-[var(--muted)]'
          }`}
        >
          {label}
        </p>
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
            accent
              ? 'border border-[#C9A762]/40 bg-[#FBF7EE]/10 text-[#C9A762]'
              : 'border border-[var(--brass-line)] bg-[var(--primary-soft)] text-[var(--primary)]'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 font-display text-3xl font-medium tabular-nums">{value}</p>
    </div>
  )
}

function MobileDetail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brass)]" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle)]">
          {label}
        </p>
        <div className="mt-0.5 break-words text-sm font-medium text-[var(--text)]">{children}</div>
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const [token, setToken] = useState(null)
  const [isDemo, setIsDemo] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [activeTab, setActiveTab] = useState('bookings')
  const [date, setDate] = useState(() => toLocalDateString(new Date()))
  const [bookings, setBookings] = useState([])
  const [services, setServices] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [cancellingId, setCancellingId] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const expireSession = useCallback(() => {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY)
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY)
    navigate('/admin', {
      replace: true,
      state: { message: 'Your session expired. Please sign in again.' },
    })
  }, [navigate])

  useEffect(() => {
    const savedToken = readAdminToken()
    if (!savedToken) {
      navigate('/admin', { replace: true })
    } else {
      setToken(savedToken)
      setIsDemo(isDemoToken(savedToken))
    }
    setAuthReady(true)
  }, [navigate])

  useEffect(() => {
    if (!token) return undefined

    let active = true
    setLoading(true)
    setError('')

    Promise.all([getAdminBookings(date, token), getServices()])
      .then(([bookingResults, serviceResults]) => {
        if (!active) return
        setBookings(Array.isArray(bookingResults) ? bookingResults : [])
        setServices(Array.isArray(serviceResults) ? serviceResults : [])
      })
      .catch((requestError) => {
        if (requestError.status === 401) {
          expireSession()
          return
        }
        if (active) {
          setError(requestError.message || 'Unable to load bookings. Please try again.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [date, expireSession, refreshKey, token])

  const orderedBookings = useMemo(
    () => [...bookings].sort((first, second) => new Date(first.startTime) - new Date(second.startTime)),
    [bookings]
  )

  const summary = useMemo(() => {
    const servicePrices = new Map(services.map((service) => [service.id, Number(service.price)]))
    const confirmed = orderedBookings.filter(
      (booking) => booking.status?.toLowerCase() === 'confirmed'
    )
    const revenue = confirmed.reduce(
      (total, booking) => total + (servicePrices.get(booking.serviceId) ?? 0),
      0
    )

    return {
      total: orderedBookings.length,
      confirmed: confirmed.length,
      revenue,
    }
  }, [orderedBookings, services])

  function changeDateBy(days) {
    const nextDate = new Date(`${date}T00:00:00Z`)
    nextDate.setUTCDate(nextDate.getUTCDate() + days)
    setDate(nextDate.toISOString().slice(0, 10))
  }

  async function handleCancel(booking) {
    const confirmed = window.confirm(
      `Cancel booking ${booking.referenceCode} for ${booking.customerName}?`
    )
    if (!confirmed) return

    setActionError('')
    setCancellingId(booking.id)
    try {
      await cancelBooking(booking.id, token)
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      if (requestError.status === 401) {
        expireSession()
        return
      }
      setActionError(
        requestError.status === 403
          ? 'Demo account is read-only.'
          : requestError.message || 'Unable to cancel this booking.'
      )
    } finally {
      setCancellingId(null)
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY)
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY)
    navigate('/admin', { replace: true })
  }

  if (!authReady || !token) {
    return (
      <main className="subtle-grid-pattern flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        Checking admin session…
      </main>
    )
  }

  return (
    <div className="subtle-grid-pattern flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-40 border-b border-[var(--header-border)] bg-[var(--header-bg-solid)] text-[var(--header-text)] backdrop-blur-xl">
        <div className="mx-auto flex h-[70px] w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <LogoMark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-4 py-2 text-xs font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <LogOut className="h-3.5 w-3.5 text-[var(--brass)]" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--brass)]">
              Staff Dashboard
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-normal text-[var(--heading)] sm:text-4xl">
              Daily <span className="italic text-[var(--primary)]">bookings</span>
            </h1>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              Review appointments and manage the studio chair schedule.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => changeDateBy(-1)}
              aria-label="Previous day"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--brass-line)] bg-[var(--card)] text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <label className="relative">
              <span className="sr-only">Booking date</span>
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="input-focus-glow h-11 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-4 text-sm font-medium text-[var(--text)] outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => changeDateBy(1)}
              aria-label="Next day"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--brass-line)] bg-[var(--card)] text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Admin sections"
          role="tablist"
          className="mt-7 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          {[
            { id: 'bookings', label: 'Bookings', icon: CalendarDays },
            { id: 'services', label: 'Services', icon: Scissors },
            { id: 'barbers', label: 'Barbers', icon: UserRound },
            { id: 'timeoff', label: 'Time Off', icon: Clock3 },
          ].map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="admin-tab-panel"
                onClick={() => {
                  setActiveTab(id)
                  setActionError('')
                }}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors sm:min-w-[132px] ${
                  selected
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)] shadow-[var(--shadow-accent)]'
                    : 'border-[var(--brass-line)] bg-[var(--card)] text-[var(--heading)] hover:bg-[var(--primary-soft)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            )
          })}
        </nav>

        {isDemo && (
          <div
            role="note"
            className="mt-4 rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] px-4 py-3 text-sm font-medium text-[var(--heading)]"
          >
            Demo account is read-only. Log in as admin to make changes.
          </div>
        )}

        <div id="admin-tab-panel" role="tabpanel" className="outline-none">
          {activeTab === 'bookings' ? (
            <>
        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <SummaryCard icon={CalendarDays} label="Total bookings" value={summary.total} />
          <SummaryCard icon={CheckCircle2} label="Confirmed" value={summary.confirmed} />
          <SummaryCard
            icon={Banknote}
            label="Expected revenue"
            value={currencyFormatter.format(summary.revenue)}
            accent
          />
        </section>

        {actionError && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3.5 text-sm text-[var(--text)]"
          >
            <XCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
            {actionError}
          </div>
        )}

        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-normal text-[var(--heading)]">
              Schedule
            </h2>
            {!loading && !error && (
              <span className="rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-3 py-1 text-xs font-medium text-[var(--muted)] tabular-nums">
                {orderedBookings.length} {orderedBookings.length === 1 ? 'booking' : 'bookings'}
              </span>
            )}
          </div>

          {loading ? (
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6">
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-12 animate-pulse rounded-xl bg-[var(--card-elevated)]"
                  />
                ))}
              </div>
            </div>
          ) : error ? (
            <div
              role="alert"
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] px-6 py-12 text-center"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] text-[var(--brass)]">
                <AlertCircle className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-2xl text-[var(--heading)]">
                Unable to load schedule
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--muted)]">{error}</p>
              <button
                type="button"
                onClick={() => setRefreshKey((current) => current + 1)}
                className="olive-btn mt-5 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <RotateCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          ) : orderedBookings.length === 0 ? (
            <div
              style={{ boxShadow: 'var(--shadow-card)' }}
              className="rounded-3xl border border-[var(--border)] bg-[var(--card)] px-6 py-14 text-center"
            >
              <CalendarDays className="mx-auto h-8 w-8 text-[var(--brass)]" />
              <p className="mt-3 font-display text-xl text-[var(--heading)]">
                Quiet day — no bookings yet
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Select another date above to check upcoming chairs.
              </p>
            </div>
          ) : (
            <>
              {/* Clean Editorial Desktop Table */}
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="hidden overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] lg:block"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--brass-line)] bg-[var(--card-elevated)] text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                      <tr>
                        <th className="px-6 py-4">Time</th>
                        <th className="px-4 py-4">Customer</th>
                        <th className="px-4 py-4">Service</th>
                        <th className="px-4 py-4">Barber</th>
                        <th className="px-4 py-4">Reference</th>
                        <th className="px-4 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {orderedBookings.map((booking) => {
                        const isCancelled = booking.status?.toLowerCase() === 'cancelled'
                        const isConfirmed = booking.status?.toLowerCase() === 'confirmed'
                        return (
                          <tr
                            key={booking.id}
                            className={`transition-colors hover:bg-[var(--primary-soft)]/50 ${
                              isCancelled ? 'opacity-60' : ''
                            }`}
                          >
                            <td className="whitespace-nowrap px-6 py-4 font-medium text-[var(--heading)] tabular-nums">
                              {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-semibold text-[var(--heading)]">
                                {booking.customerName}
                              </p>
                              <p className="text-xs text-[var(--muted)] tabular-nums">
                                {booking.customerPhone}
                              </p>
                            </td>
                            <td className="px-4 py-4 text-[var(--text)]">
                              <p className="font-medium">{booking.serviceName}</p>
                              {booking.notes && (
                                <p className="mt-0.5 max-w-[200px] truncate text-xs text-[var(--subtle)]">
                                  {booking.notes}
                                </p>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-4 text-[var(--text)]">
                              {booking.barberName}
                            </td>
                            <td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-semibold text-[var(--muted)]">
                              {booking.referenceCode}
                            </td>
                            <td className="whitespace-nowrap px-4 py-4">
                              <StatusPill status={booking.status} />
                            </td>
                            <td className="whitespace-nowrap px-6 py-4 text-right">
                              {isConfirmed ? (
                                <button
                                  type="button"
                                  onClick={() => handleCancel(booking)}
                                  disabled={isDemo || cancellingId === booking.id}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--danger-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:cursor-wait disabled:opacity-60"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {cancellingId === booking.id ? 'Cancelling…' : 'Cancel'}
                                </button>
                              ) : (
                                <span className="text-xs text-[var(--subtle)]">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile / Tablet Cards */}
              <div className="space-y-3 lg:hidden">
                {orderedBookings.map((booking) => {
                  const isCancelled = booking.status?.toLowerCase() === 'cancelled'
                  const isConfirmed = booking.status?.toLowerCase() === 'confirmed'
                  return (
                    <article
                      key={booking.id}
                      style={{ boxShadow: 'var(--shadow-card)' }}
                      className={`rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 ${
                        isCancelled ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
                        <div>
                          <p className="font-mono text-xs font-semibold text-[var(--brass)]">
                            {booking.referenceCode}
                          </p>
                          <p className="mt-0.5 font-display text-xl text-[var(--heading)]">
                            {booking.customerName}
                          </p>
                        </div>
                        <StatusPill status={booking.status} />
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-4">
                        <MobileDetail icon={Clock3} label="Time">
                          <span className="tabular-nums">
                            {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
                          </span>
                        </MobileDetail>
                        <MobileDetail icon={Phone} label="Phone">
                          <span className="tabular-nums">{booking.customerPhone}</span>
                        </MobileDetail>
                        <MobileDetail icon={Scissors} label="Service">
                          {booking.serviceName}
                        </MobileDetail>
                        <MobileDetail icon={UserRound} label="Barber">
                          {booking.barberName}
                        </MobileDetail>
                        {booking.notes && (
                          <div className="col-span-2">
                            <MobileDetail icon={Info} label="Notes">
                              {booking.notes}
                            </MobileDetail>
                          </div>
                        )}
                      </div>

                      {isConfirmed && (
                        <button
                          type="button"
                          onClick={() => handleCancel(booking)}
                          disabled={isDemo || cancellingId === booking.id}
                          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--danger-border)] px-4 py-2.5 text-xs font-semibold text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:cursor-wait disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                        </button>
                      )}
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </section>
            </>
          ) : (
            <AdminManagementPanel
              section={activeTab}
              token={token}
              isDemo={isDemo}
              onUnauthorized={expireSession}
            />
          )}
        </div>
      </main>

      <footer className="border-t border-[var(--footer-border)] bg-[var(--footer-bg)] px-4 py-5 text-center text-xs font-medium text-[var(--footer-muted)]">
        SharpCut Studio · Gulshan-e-Iqbal, Karachi
      </footer>
    </div>
  )
}
