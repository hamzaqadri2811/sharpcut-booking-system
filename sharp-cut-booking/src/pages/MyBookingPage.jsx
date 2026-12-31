import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Scissors,
  Search,
  UserRound,
  XCircle,
} from 'lucide-react'
import { cancelMyBooking, lookupBooking } from '../api'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

const MY_BOOKING_STORAGE_KEY = 'sharpcut_my_booking'
const CANCELLATION_WINDOW_MS = 2 * 60 * 60 * 1000

function formatBookingDate(value) {
  return new Date(value).toLocaleDateString('en-PK', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Karachi',
  })
}

function formatBookingTime(value) {
  return new Date(value).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Karachi',
  })
}

function BookingDetail({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A762]" />
      <div>
        <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D8D0C0]/80">
          {label}
        </dt>
        <dd className="mt-1 text-sm font-semibold text-[#FBF7EE]">{children}</dd>
      </div>
    </div>
  )
}

export default function MyBookingPage() {
  const [referenceCode, setReferenceCode] = useState('')
  const [phone, setPhone] = useState('')
  const [credentials, setCredentials] = useState(null)
  const [booking, setBooking] = useState(null)
  const [showForm, setShowForm] = useState(true)
  const [loading, setLoading] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let savedCredentials = null
    try {
      savedCredentials = JSON.parse(
        window.localStorage.getItem(MY_BOOKING_STORAGE_KEY) || 'null'
      )
    } catch {
      window.localStorage.removeItem(MY_BOOKING_STORAGE_KEY)
    }

    if (
      typeof savedCredentials?.referenceCode !== 'string' ||
      typeof savedCredentials?.phone !== 'string' ||
      !savedCredentials.referenceCode ||
      !savedCredentials.phone
    ) {
      return
    }

    setReferenceCode(savedCredentials.referenceCode)
    setPhone(savedCredentials.phone)
    setCredentials(savedCredentials)
    setShowForm(false)
    setLoading(true)
    lookupBooking(savedCredentials.referenceCode, savedCredentials.phone)
      .then((result) => {
        setBooking(result)
      })
      .catch((requestError) => {
        setError(requestError.message || 'Unable to find your booking.')
        setShowForm(true)
      })
      .finally(() => setLoading(false))
  }, [])

  async function handleLookup(event) {
    event.preventDefault()
    if (loading) return

    const lookupDetails = {
      referenceCode: referenceCode.trim(),
      phone: phone.trim(),
    }
    setError('')
    setBooking(null)
    setLoading(true)
    try {
      const result = await lookupBooking(lookupDetails.referenceCode, lookupDetails.phone)
      setCredentials(lookupDetails)
      setBooking(result)
      setShowForm(false)
    } catch (requestError) {
      setError(requestError.message || 'Unable to find your booking.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel() {
    if (!credentials || !booking) return
    if (!window.confirm(`Cancel booking ${booking.referenceCode}?`)) return

    setError('')
    setCancelling(true)
    try {
      const updatedBooking = await cancelMyBooking(
        credentials.referenceCode,
        credentials.phone
      )
      setBooking(updatedBooking)
    } catch (requestError) {
      setError(requestError.message || 'Unable to cancel your booking.')
    } finally {
      setCancelling(false)
    }
  }

  function handleFindDifferent() {
    window.localStorage.removeItem(MY_BOOKING_STORAGE_KEY)
    setReferenceCode('')
    setPhone('')
    setCredentials(null)
    setBooking(null)
    setError('')
    setShowForm(true)
  }

  const isConfirmed = booking?.status?.toLowerCase() === 'confirmed'
  const isCancelled = booking?.status?.toLowerCase() === 'cancelled'
  const startsIn = booking ? new Date(booking.startTime).getTime() - now : 0
  const canCancel = isConfirmed && startsIn > CANCELLATION_WINDOW_MS

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
      <Navbar />
      <main className="subtle-grid-pattern flex-1 px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        <div className="mx-auto w-full max-w-2xl">
          <div className="text-center">
            <p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
              <span className="h-px w-5 bg-[var(--brass)]" />
              Reservation Lookup
              <span className="h-px w-5 bg-[var(--brass)]" />
            </p>
            <h1 className="mt-3 font-display text-4xl font-normal text-[var(--heading)] sm:text-5xl">
              My <span className="italic text-[var(--primary)]">booking</span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              View your appointment receipt or cancel up to 2 hours prior using your reference code
              and phone number.
            </p>
          </div>

          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-7 flex items-start gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-sm text-[var(--text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
              <span>{error}</span>
            </motion.div>
          )}

          {showForm ? (
            <form
              onSubmit={handleLookup}
              className="mt-8 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-6 sm:p-8"
              style={{ boxShadow: 'var(--shadow-primary)' }}
            >
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="booking-reference"
                    className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                  >
                    Reference code
                  </label>
                  <input
                    id="booking-reference"
                    type="text"
                    value={referenceCode}
                    onChange={(event) => setReferenceCode(event.target.value)}
                    placeholder="SC-ABC123"
                    autoComplete="off"
                    required
                    className="input-focus-glow w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3.5 font-mono text-sm uppercase tracking-wider text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="booking-phone"
                    className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                  >
                    Phone number used for booking
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="03XX-XXXXXXX"
                    autoComplete="tel"
                    required
                    className="input-focus-glow w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3.5 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="olive-btn mt-6 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:cursor-wait disabled:opacity-70"
              >
                <Search className="h-4 w-4" />
                {loading ? 'Finding your booking…' : 'Find my booking'}
              </button>
            </form>
          ) : loading ? (
            <div className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--card)] px-6 py-14 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--brass-line)] border-t-[var(--primary)]" />
              <p className="mt-4 text-sm text-[var(--muted)]">Finding your reservation…</p>
            </div>
          ) : booking ? (
            <motion.section
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className={`olive-ticket-bg relative mt-8 overflow-hidden rounded-3xl border border-[#C9A762]/35 p-6 text-[#FBF7EE] sm:p-8 ${
                isCancelled ? 'opacity-70 grayscale-[0.45]' : ''
              }`}
              style={{ boxShadow: 'var(--shadow-primary)' }}
              aria-label="Booking receipt"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C9A762]">
                    Receipt · Reference Code
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold tracking-[0.12em] sm:text-3xl">
                    {booking.referenceCode}
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    isCancelled
                      ? 'border-[#D97A6C]/45 bg-[#9B3A2B]/25 text-[#F6C8C1]'
                      : 'border-[#C9A762]/45 bg-[#FBF7EE]/12 text-[#FBF7EE]'
                  }`}
                >
                  {isCancelled ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#A9BF79]" />
                  )}
                  {isCancelled ? 'Cancelled' : booking.status}
                </span>
              </div>

              <div className="receipt-divider relative z-10 my-6" />

              <dl className="grid gap-5 sm:grid-cols-2">
                <BookingDetail icon={Scissors} label="Service">
                  {booking.serviceName}
                </BookingDetail>
                <BookingDetail icon={UserRound} label="Barber">
                  {booking.barberName}
                </BookingDetail>
                <BookingDetail icon={CalendarDays} label="Date">
                  {formatBookingDate(booking.startTime)}
                </BookingDetail>
                <BookingDetail icon={Clock3} label="Time">
                  {formatBookingTime(booking.startTime)} – {formatBookingTime(booking.endTime)}
                </BookingDetail>
                <BookingDetail icon={UserRound} label="Customer">
                  {booking.customerName}
                </BookingDetail>
                <BookingDetail icon={CheckCircle2} label="Status">
                  {isCancelled ? 'Cancelled' : booking.status}
                </BookingDetail>
              </dl>

              {isConfirmed && canCancel && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#FBF7EE]/30 bg-[#FBF7EE]/10 px-6 py-3 text-sm font-semibold text-[#FBF7EE] transition-colors hover:bg-[#9B3A2B]/35 disabled:cursor-wait disabled:opacity-70 sm:w-auto"
                >
                  <XCircle className="h-4 w-4" />
                  {cancelling ? 'Cancelling…' : 'Cancel booking'}
                </button>
              )}
              {isConfirmed && !canCancel && (
                <p className="mt-7 rounded-2xl border border-[#C9A762]/30 bg-[#FBF7EE]/10 p-3.5 text-xs leading-relaxed text-[#E3DAC8]">
                  This appointment is within the 2-hour cancellation window. Please call the studio
                  for assistance.
                </p>
              )}
            </motion.section>
          ) : null}

          {(booking || credentials || !showForm) && !loading && (
            <button
              type="button"
              onClick={handleFindDifferent}
              className="mx-auto mt-6 block text-sm font-semibold text-[var(--primary)] underline decoration-[var(--brass-line)] underline-offset-4 transition-colors hover:text-[var(--heading)]"
            >
              Find a different booking
            </button>
          )}

          <p className="mt-8 text-center text-xs text-[var(--subtle)]">
            Need a fresh cut?{' '}
            <Link
              to="/book"
              className="font-semibold text-[var(--primary)] underline decoration-[var(--brass-line)] underline-offset-4"
            >
              Book your chair
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}
