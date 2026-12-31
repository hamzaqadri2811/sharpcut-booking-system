import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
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
  return window.localStorage.getItem(ADMIN_TOKEN_KEY) ||
    window.sessionStorage.getItem(ADMIN_TOKEN_KEY)
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
          {label}
        </p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--heading)]">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold text-[var(--heading)]">{value}</p>
    </div>
  )
}

function BookingDetail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[var(--subtle)]">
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
  const [authReady, setAuthReady] = useState(false)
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
      <header className="border-b border-[var(--header-border)] bg-[var(--header-bg)] text-[var(--header-text)] backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <LogoMark onDark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle onDark className="h-9 w-9" />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-[#F8F9F5]/25 bg-[#F8F9F5]/10 px-3.5 py-2 text-xs font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">
              Staff Dashboard
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-[var(--heading)]">
              Daily Bookings
            </h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Review appointments and manage the studio schedule.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => changeDateBy(-1)}
              aria-label="Previous day"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--card)] text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <label className="relative">
              <span className="sr-only">Booking date</span>
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--primary)]" />
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="input-focus-glow h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--card)] py-2 pl-10 pr-3 text-sm text-[var(--text)] outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => changeDateBy(1)}
              aria-label="Next day"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--card)] text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <section className="mt-7 grid gap-3 sm:grid-cols-3">
          <SummaryCard icon={CalendarDays} label="Total bookings" value={summary.total} />
          <SummaryCard icon={CheckCircle2} label="Confirmed" value={summary.confirmed} />
          <SummaryCard
            icon={Banknote}
            label="Expected revenue"
            value={currencyFormatter.format(summary.revenue)}
          />
        </section>

        {actionError && (
          <div
            role="alert"
            className="mt-5 flex items-center gap-2 rounded-xl border border-[#A94B3C]/30 bg-[#A94B3C]/10 px-4 py-3 text-sm text-[var(--text)]"
          >
            <XCircle className="h-4 w-4 shrink-0 text-[#A94B3C]" />
            {actionError}
          </div>
        )}

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[var(--heading)]">
              Appointments
            </h2>
            {!loading && (
              <span className="text-xs font-medium text-[var(--subtle)]">
                {orderedBookings.length} {orderedBookings.length === 1 ? 'booking' : 'bookings'}
              </span>
            )}
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-12 text-center text-sm text-[var(--muted)]">
              Loading bookings…
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-10 text-center">
              <p role="alert" className="text-sm text-[var(--text)]">{error}</p>
              <button
                type="button"
                onClick={() => setRefreshKey((current) => current + 1)}
                className="organic-primary-btn mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
              >
                <RotateCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          ) : orderedBookings.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-12 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-[var(--primary)]" />
              <p className="mt-3 text-sm font-medium text-[var(--muted)]">
                No bookings for this date
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orderedBookings.map((booking) => {
                const isCancelled = booking.status?.toLowerCase() === 'cancelled'
                const isConfirmed = booking.status?.toLowerCase() === 'confirmed'

                return (
                  <article
                    key={booking.id}
                    className={`rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 sm:p-5 ${
                      isCancelled ? 'opacity-60' : ''
                    }`}
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                      <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <BookingDetail icon={Clock3} label="Time">
                          {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
                        </BookingDetail>
                        <BookingDetail icon={UserRound} label="Customer">
                          {booking.customerName}
                        </BookingDetail>
                        <BookingDetail icon={Phone} label="Phone">
                          {booking.customerPhone}
                        </BookingDetail>
                        <BookingDetail icon={Scissors} label="Service">
                          {booking.serviceName}
                        </BookingDetail>
                        <BookingDetail icon={UserRound} label="Barber">
                          {booking.barberName}
                        </BookingDetail>
                        <BookingDetail icon={CalendarDays} label="Reference">
                          {booking.referenceCode}
                        </BookingDetail>
                        <BookingDetail icon={CheckCircle2} label="Status">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              isConfirmed
                                ? 'bg-[var(--primary-soft)] text-[var(--heading)]'
                                : 'bg-[var(--card-muted)] text-[var(--muted)]'
                            }`}
                          >
                            {booking.status}
                          </span>
                        </BookingDetail>
                        {booking.notes && (
                          <BookingDetail icon={Info} label="Notes">
                            {booking.notes}
                          </BookingDetail>
                        )}
                      </div>
                      {isConfirmed && (
                        <button
                          type="button"
                          onClick={() => handleCancel(booking)}
                          disabled={cancellingId === booking.id}
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#A94B3C]/30 px-4 py-2.5 text-sm font-semibold text-[#A94B3C] transition-colors hover:bg-[#A94B3C]/10 disabled:cursor-wait disabled:opacity-60"
                        >
                          <XCircle className="h-4 w-4" />
                          {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-[var(--footer-bg)] px-4 py-5 text-center text-xs font-medium text-[var(--footer-muted)]">
        SharpCut Studio · Gulshan-e-Iqbal, Karachi
      </footer>
    </div>
  )
}
