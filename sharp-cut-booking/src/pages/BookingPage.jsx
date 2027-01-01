import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Feather,
  Info,
  MapPin,
  Palette,
  Phone,
  RotateCw,
  Scissors,
  Sparkles,
  Star,
  User,
  Users,
  Wind,
} from 'lucide-react'
import LogoMark from '../components/LogoMark'
import ThemeToggle from '../components/ThemeToggle'
import Footer from '../components/Footer'
import {
  barbers as salonBarbers,
  salonInfo,
  services as salonServices,
  workingHours,
} from '../data/salonData'
import {
  formatPrice,
  formatTime12h,
  generateTimeSlots,
  getNextSevenDays,
  timeToMinutes,
} from '../utils/slots'
import { BARBER_INITIAL_STYLE, SERVICE_ACCENTS } from '../utils/visualAccents'
import { createBooking, getAvailability, getBarbers, getServices } from '../api'

const ICON_MAP = { Scissors, Feather, Sparkles, Droplets, Palette, Wind }
const MY_BOOKING_STORAGE_KEY = 'sharpcut_my_booking'
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const STEPS = [
  { id: 1, key: 'service', label: 'Service' },
  { id: 2, key: 'barber', label: 'Barber' },
  { id: 3, key: 'datetime', label: 'Date & Time' },
  { id: 4, key: 'details', label: 'Details' },
]

function normalizePhone(input) {
  return input.replace(/[^\d+]/g, '')
}

function isValidPakistanPhone(input) {
  const digits = input.replace(/\D/g, '')
  if (digits.startsWith('923') && digits.length === 12) return true
  if (digits.startsWith('03') && digits.length === 11) return true
  return false
}

function mergeServices(apiServices) {
  return apiServices.map((apiService) => {
    const localService = salonServices.find(
      (service) => service.name.toLowerCase() === apiService.name.toLowerCase()
    )

    if (!localService) {
      throw new Error(`No frontend display data matches API service "${apiService.name}".`)
    }

    return {
      ...localService,
      localId: localService.id,
      id: apiService.id,
      name: apiService.name,
      price_pkr: apiService.price,
      duration_minutes: apiService.durationMinutes,
    }
  })
}

function mergeBarbers(apiBarbers) {
  return apiBarbers.map((apiBarber) => {
    const localBarber = salonBarbers.find(
      (barber) => barber.name.toLowerCase() === apiBarber.name.toLowerCase()
    )

    if (!localBarber) {
      throw new Error(`No frontend display data matches API barber "${apiBarber.name}".`)
    }

    return {
      ...localBarber,
      localId: localBarber.id,
      id: apiBarber.id,
      name: apiBarber.name,
    }
  })
}

function getApiTime(value) {
  const match = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/.exec(value)
  if (!match) throw new Error(`Unexpected booking time returned by API: ${value}`)
  return match[1]
}

function mapAvailabilityForSlots(booking, selectedDate) {
  const type = booking.type === 'timeoff' ? 'timeoff' : 'booking'
  return {
    barber_id: booking.barberId,
    booking_date: selectedDate,
    start_time: getApiTime(booking.startTime ?? booking.start),
    end_time: getApiTime(booking.endTime ?? booking.end),
    status: type === 'timeoff' ? 'timeoff' : 'confirmed',
    type,
  }
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'The API request failed.'
}

function toMonthKey(year, monthIndex) {
  return year * 12 + monthIndex
}

function buildMonthCells(year, monthIndex) {
  const firstDayOfWeek = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const cells = []

  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push(null)
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    const dayOfWeek = new Date(Date.UTC(year, monthIndex, day)).getUTCDay()
    const schedule = workingHours.find((w) => w.day_of_week === dayOfWeek)
    cells.push({
      isoDate: iso,
      dayNumber: day,
      dayOfWeek,
      isClosed: Boolean(schedule?.is_closed),
      hasBreak: Boolean(schedule?.breaks?.length),
      isFriday: dayOfWeek === 5,
    })
  }

  return cells
}

const stepVariants = {
  enter: (dir) => ({ opacity: 0, x: dir > 0 ? 32 : -32 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir > 0 ? -24 : 24 }),
}

const monthVariants = {
  enter: (dir) => ({ opacity: 0, x: dir > 0 ? 22 : -22 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir > 0 ? -22 : 22 }),
}

function MonthCalendar({
  viewYear,
  viewMonth,
  monthDir,
  onChangeMonth,
  selectedDate,
  todayIso,
  bookableIsoSet,
  onSelectDate,
}) {
  const cells = useMemo(() => buildMonthCells(viewYear, viewMonth), [viewYear, viewMonth])
  const todayParts = todayIso.split('-').map(Number)
  const minMonthKey = toMonthKey(todayParts[0], todayParts[1] - 1)
  const currentMonthKey = toMonthKey(viewYear, viewMonth)
  const maxMonthKey = minMonthKey + 2

  return (
    <div
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6"
    >
      {/* Month Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--brass)]">
            Calendar
          </p>
          <div className="relative mt-0.5 h-8 overflow-hidden">
            <AnimatePresence mode="wait" custom={monthDir} initial={false}>
              <motion.h2
                key={`${viewYear}-${viewMonth}`}
                custom={monthDir}
                variants={monthVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="font-display whitespace-nowrap text-xl font-medium text-[var(--heading)] sm:text-2xl"
              >
                {MONTHS[viewMonth]}{' '}
                <span className="italic text-[var(--primary)]">{viewYear}</span>
              </motion.h2>
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentMonthKey <= minMonthKey}
            onClick={() => onChangeMonth(-1)}
            aria-label="Previous month"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brass-line)] bg-[var(--bg)] text-[var(--heading)] transition-all hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={currentMonthKey >= maxMonthKey}
            onClick={() => onChangeMonth(1)}
            aria-label="Next month"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brass-line)] bg-[var(--bg)] text-[var(--heading)] transition-all hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday Row */}
      <div className="mt-5 grid grid-cols-7 gap-1 border-b border-[var(--brass-line)] pb-2.5 text-center">
        {WEEKDAYS.map((day) => (
          <span
            key={day}
            className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle)]"
          >
            {day}
          </span>
        ))}
      </div>

      {/* Animated Month Grid */}
      <AnimatePresence mode="wait" custom={monthDir} initial={false}>
        <motion.div
          key={`${viewYear}-${viewMonth}`}
          custom={monthDir}
          variants={monthVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 grid grid-cols-7 gap-y-1.5 text-center"
        >
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-11" aria-hidden="true" />
            }

            const isToday = cell.isoDate === todayIso
            const isPast = cell.isoDate < todayIso
            const isInWindow = bookableIsoSet.has(cell.isoDate)
            const isDisabled = isPast || cell.isClosed || !isInWindow
            const isSelected = selectedDate === cell.isoDate

            return (
              <div key={cell.isoDate} className="flex items-center justify-center">
                <motion.button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelectDate(cell.isoDate)}
                  whileTap={!isDisabled ? { scale: 0.88 } : undefined}
                  animate={isSelected ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                  aria-label={`${cell.dayNumber} ${MONTHS[viewMonth]} ${viewYear}${
                    isToday ? ', Today' : ''
                  }${cell.isClosed ? ', Closed' : ''}${
                    isDisabled && !isPast && !cell.isClosed ? ', Beyond 7-day booking window' : ''
                  }`}
                  aria-pressed={isSelected}
                  className={`relative flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[var(--primary)] font-semibold text-[var(--on-primary)] shadow-[0_6px_16px_-4px_rgba(53,69,31,0.45)]'
                      : isDisabled
                        ? 'cursor-not-allowed text-[var(--slot-disabled-text)] opacity-45'
                        : isToday
                          ? 'border border-[var(--brass)] bg-[var(--brass-soft)] font-semibold text-[var(--heading)] hover:bg-[var(--primary-soft)]'
                          : 'font-medium text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]'
                  }`}
                >
                  <span className={isPast ? 'line-through decoration-current/45' : ''}>
                    {cell.dayNumber}
                  </span>
                  {cell.hasBreak && !isDisabled && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-[#C9A762]' : 'bg-[var(--brass)]'
                      }`}
                    />
                  )}
                  {isToday && !cell.hasBreak && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-[#FBF7EE]' : 'bg-[var(--primary)]'
                      }`}
                    />
                  )}
                </motion.button>
              </div>
            )
          })}
        </motion.div>
      </AnimatePresence>

      {/* Calendar Legend */}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--border)] pt-4 text-[11px] font-medium text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[var(--primary)]" />
          Selected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border border-[var(--brass)] bg-[var(--brass-soft)]" />
          Today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--brass)]" />
          Fri 1–3 PM break
        </span>
        <span className="ml-auto text-[var(--subtle)]">Next 7 days open</span>
      </div>
    </div>
  )
}

function SlotGrid({ items, selectedTime, selectedBarberId, onSelect, gridKey }) {
  return (
    <div key={gridKey} className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {items.map((slot, idx) => {
        const isSelected = selectedTime === slot.time && !slot.disabled
        return (
          <motion.button
            key={slot.time}
            type="button"
            disabled={slot.disabled}
            onClick={() => onSelect(slot.time)}
            initial={{ opacity: 0, y: 8 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: isSelected ? 1.04 : 1,
            }}
            whileTap={!slot.disabled ? { scale: 0.93 } : undefined}
            transition={{
              scale: { type: 'spring', stiffness: 460, damping: 22 },
              opacity: { duration: 0.22, delay: Math.min(idx * 0.015, 0.16) },
              y: { duration: 0.22, delay: Math.min(idx * 0.015, 0.16) },
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition-colors duration-200 tabular-nums ${
              isSelected
                ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)] shadow-[0_8px_20px_-6px_rgba(53,69,31,0.45)]'
                : slot.disabled
                  ? 'cursor-not-allowed border-[var(--slot-disabled-border)] bg-[var(--slot-disabled-bg)] text-[var(--slot-disabled-text)]'
                  : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)] shadow-sm hover:-translate-y-0.5 hover:border-[var(--brass)] hover:bg-[var(--primary-soft)]'
            }`}
          >
            <span
              className={`text-xs font-semibold sm:text-sm ${
                slot.disabled ? 'line-through decoration-[var(--slot-disabled-text)]' : ''
              }`}
            >
              {slot.label}
            </span>
            <span
              className={`mt-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] ${
                isSelected
                  ? 'opacity-90'
                  : slot.reason === 'booked'
                    ? 'text-[var(--slot-booked-label)]'
                    : slot.reason === 'past'
                      ? 'text-[var(--slot-past-label)]'
                      : slot.reason === 'unavailable'
                        ? 'text-[var(--slot-past-label)]'
                        : 'text-[var(--primary)]'
              }`}
            >
              {isSelected
                ? 'Selected'
                : slot.reason === 'booked'
                  ? 'Booked'
                  : slot.reason === 'past'
                    ? 'Past'
                    : slot.reason === 'unavailable'
                      ? 'Short'
                      : selectedBarberId === 'any'
                        ? `${slot.freeCount} free`
                        : 'Open'}
            </span>
          </motion.button>
        )
      })}
    </div>
  )
}

function SlotGridSkeleton() {
  return (
    <div aria-hidden="true" className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="h-[58px] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)]"
        />
      ))}
    </div>
  )
}

function AnimatedCheckBadge() {
  return (
    <motion.div
      initial={{ scale: 0.72, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className="olive-btn mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A762]/50"
    >
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <motion.circle
          cx="18"
          cy="18"
          r="14"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d="M11.5 18.5L16 23L24.5 13.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.32, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </motion.div>
  )
}

function BookingShellHeader({ step, onJumpToStep }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--header-border)] bg-[var(--header-bg-solid)] text-[var(--header-text)] backdrop-blur-xl">
      <div className="mx-auto flex h-[70px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="focus:outline-none">
          <LogoMark compact />
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle className="h-9 w-9" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-3.5 py-2 text-xs font-medium text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit Booking</span>
            <span className="sm:hidden">Exit</span>
          </Link>
        </div>
      </div>

      {step >= 1 && step <= 4 && (
        <div className="border-t border-[var(--border)] bg-[var(--bg-alt)]/85">
          <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              {STEPS.map((s, idx) => {
                const isActive = step === s.id
                const isDone = step > s.id
                return (
                  <div key={s.id} className="flex flex-1 items-center gap-2">
                    <button
                      type="button"
                      disabled={!isDone || !onJumpToStep}
                      onClick={() => isDone && onJumpToStep?.(s.id)}
                      className={`flex items-center gap-2.5 text-left transition-colors ${
                        isDone && onJumpToStep ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums transition-all duration-200 ${
                          isActive
                            ? 'scale-105 border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)] shadow-sm'
                            : isDone
                              ? 'border-[var(--brass)] bg-[var(--brass)] text-[#FBF7EE]'
                              : 'border-[var(--border-strong)] bg-[var(--card)] text-[var(--subtle)]'
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : s.id}
                      </span>
                      <span
                        className={`hidden text-xs font-semibold sm:inline ${
                          isActive
                            ? 'text-[var(--heading)]'
                            : isDone
                              ? 'text-[var(--primary)]'
                              : 'text-[var(--subtle)]'
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                    {idx < STEPS.length - 1 && (
                      <div className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-[var(--border-strong)]/45">
                        <motion.div
                          initial={false}
                          animate={{ scaleX: step > s.id ? 1 : 0 }}
                          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full w-full origin-left bg-[var(--brass)]"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)] sm:hidden">
              Step {step} of 4 ·{' '}
              <span className="text-[var(--heading)]">{STEPS[step - 1].label}</span>
            </p>
          </div>
        </div>
      )}
    </header>
  )
}

export default function BookingPage() {
  const [searchParams] = useSearchParams()
  const initialServiceId = searchParams.get('service')
  const initialBarberId = searchParams.get('barber')

  const [services, setServices] = useState([])
  const [barbers, setBarbers] = useState([])
  const [allBookings, setAllBookings] = useState([])
  const [dateClosedMessage, setDateClosedMessage] = useState('')
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogLoaded, setCatalogLoaded] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [bookingsError, setBookingsError] = useState('')
  const [catalogRetryKey, setCatalogRetryKey] = useState(0)
  const [bookingsRetryKey, setBookingsRetryKey] = useState(0)
  const [direction, setDirection] = useState(1)
  const [step, setStep] = useState(1)
  const [selectedServiceId, setSelectedServiceId] = useState(null)
  const [selectedBarberId, setSelectedBarberId] = useState('any')

  const nextSevenDays = useMemo(() => getNextSevenDays(), [])
  const todayIso = nextSevenDays[0].isoDate
  const bookableIsoSet = useMemo(
    () => new Set(nextSevenDays.map((d) => d.isoDate)),
    [nextSevenDays]
  )
  const [selectedDate, setSelectedDate] = useState(todayIso)
  const [viewYear, setViewYear] = useState(() => Number(todayIso.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(todayIso.slice(5, 7)) - 1)
  const [monthDir, setMonthDir] = useState(1)
  const [selectedTime, setSelectedTime] = useState(null)

  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [formErrors, setFormErrors] = useState({})
  const [bookingError, setBookingError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState(null)
  const [bookingSaveWarning, setBookingSaveWarning] = useState('')
  const initialSelectionApplied = useRef(false)

  useEffect(() => {
    let active = true
    setCatalogLoading(true)
    setCatalogLoaded(false)
    setCatalogError('')

    async function loadCatalog() {
      try {
        const [apiServices, apiBarbers] = await Promise.all([getServices(), getBarbers()])
        const mergedServices = mergeServices(apiServices)
        const mergedBarbers = mergeBarbers(apiBarbers)

        if (!active) return

        setServices(mergedServices)
        setBarbers(mergedBarbers)

        if (!initialSelectionApplied.current) {
          const initialService = mergedServices.find(
            (service) =>
              String(service.id) === initialServiceId ||
              service.localId === initialServiceId ||
              service.slug === initialServiceId
          )
          const initialBarber = mergedBarbers.find(
            (barber) =>
              String(barber.id) === initialBarberId || barber.localId === initialBarberId
          )

          if (initialService) setSelectedServiceId(initialService.id)
          if (initialBarber) setSelectedBarberId(initialBarber.id)
          if (initialService && initialBarber) setStep(3)
          else if (initialService) setStep(2)

          initialSelectionApplied.current = true
        }

        setCatalogLoaded(true)
      } catch (error) {
        if (active) setCatalogError(getErrorMessage(error))
      } finally {
        if (active) setCatalogLoading(false)
      }
    }

    loadCatalog()
    return () => {
      active = false
    }
  }, [catalogRetryKey, initialBarberId, initialServiceId])

  useEffect(() => {
    if (!catalogLoaded) return undefined

    let active = true
    setBookingsLoading(true)
    setBookingsError('')
    setDateClosedMessage('')

    getAvailability(selectedDate)
      .then((availability) => {
        if (active) {
          const closure = availability.find((entry) => entry.closed)
          setDateClosedMessage(closure?.closedMessage || '')
          setAllBookings(
            availability
              .filter((entry) => !entry.closed)
              .map((booking) => mapAvailabilityForSlots(booking, selectedDate))
          )
        }
      })
      .catch((error) => {
        if (active) setBookingsError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setBookingsLoading(false)
      })

    return () => {
      active = false
    }
  }, [catalogLoaded, selectedDate, bookingsRetryKey])

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [selectedServiceId, services]
  )
  const selectedBarber = useMemo(
    () =>
      selectedBarberId === 'any' ? null : barbers.find((b) => b.id === selectedBarberId) || null,
    [selectedBarberId, barbers]
  )
  const selectedDayInfo = useMemo(
    () => nextSevenDays.find((d) => d.isoDate === selectedDate) || nextSevenDays[0],
    [nextSevenDays, selectedDate]
  )
  const selectedBarberTimeOff = useMemo(
    () =>
      selectedBarber
        ? allBookings.filter(
            (booking) =>
              booking.type === 'timeoff' &&
              booking.barber_id === selectedBarber.id &&
              booking.booking_date === selectedDate
          )
        : [],
    [allBookings, selectedBarber, selectedDate]
  )
  const selectedBarberHasFullDayOff = useMemo(() => {
    const schedule = workingHours.find((day) => day.day_of_week === selectedDayInfo.dayOfWeek)
    if (!schedule) return false

    const openMinutes = timeToMinutes(schedule.open_time)
    const closeMinutes = timeToMinutes(schedule.close_time)
    return selectedBarberTimeOff.some(
      (entry) =>
        timeToMinutes(entry.start_time) <= openMinutes &&
        timeToMinutes(entry.end_time) >= closeMinutes
    )
  }, [selectedBarberTimeOff, selectedDayInfo])

  const slots = useMemo(
    () =>
      generateTimeSlots({
        isoDate: selectedDate,
        barberId: selectedBarberId,
        service: selectedService,
        allBookings,
        barberList: barbers,
        intervalMinutes: salonInfo.slot_interval_minutes,
      }),
    [selectedDate, selectedBarberId, selectedService, allBookings, barbers]
  )

  const afternoonSlots = slots.filter((s) => s.period === 'afternoon')
  const eveningSlots = slots.filter((s) => s.period === 'evening')
  const availableCount = dateClosedMessage ? 0 : slots.filter((s) => !s.disabled).length

  const selectedSlotObj = useMemo(
    () => slots.find((s) => s.time === selectedTime && !s.disabled) || null,
    [slots, selectedTime]
  )

  function handleSelectService(id) {
    setSelectedServiceId(id)
    setSelectedTime(null)
    setBookingError('')
  }

  function handleSelectBarber(id) {
    setSelectedBarberId(id)
    setSelectedTime(null)
    setBookingError('')
  }

  function handleSelectDate(isoDate) {
    setSelectedDate(isoDate)
    setSelectedTime(null)
    setBookingError('')
  }

  function handleChangeMonth(delta) {
    setMonthDir(delta)
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1))
    setViewYear(d.getUTCFullYear())
    setViewMonth(d.getUTCMonth())
  }

  function canProceedFromStep(currentStep) {
    if (currentStep === 1) return Boolean(selectedService)
    if (currentStep === 2) return Boolean(selectedBarberId)
    if (currentStep === 3) {
      return Boolean(selectedDate && selectedSlotObj) && !bookingsLoading && !dateClosedMessage
    }
    if (currentStep === 4) return true
    return false
  }

  function goToStep(nextStep) {
    setDirection(nextStep >= step ? 1 : -1)
    setStep(nextStep)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleNext() {
    if (step < 4 && canProceedFromStep(step)) goToStep(step + 1)
  }

  function handleBack() {
    if (step > 1) goToStep(step - 1)
  }

  async function handleSubmitBooking(e) {
    e?.preventDefault()
    if (isSubmitting) return

    const errs = {}
    if (!customerName.trim() || customerName.trim().length < 2) {
      errs.name = 'Please enter your full name.'
    }
    if (!customerPhone.trim() || !isValidPakistanPhone(customerPhone)) {
      errs.phone = 'Enter a valid mobile number (e.g. 0300-1234567).'
    }
    if (!selectedService || !selectedSlotObj) {
      errs.slot = 'Please pick an available time slot first.'
    }

    setFormErrors(errs)
    if (Object.keys(errs).length > 0) return
    setBookingError('')

    const assignedBarberId =
      selectedBarberId === 'any'
        ? selectedSlotObj.availableBarberIds[0] || barbers[0].id
        : selectedBarberId
    const assignedBarber = barbers.find((b) => b.id === assignedBarberId) || barbers[0]

    setIsSubmitting(true)
    try {
      const normalizedPhone = normalizePhone(customerPhone.trim())
      const booking = await createBooking({
        serviceId: selectedService.id,
        barberId: assignedBarber.id,
        customerName: customerName.trim(),
        customerPhone: normalizedPhone,
        notes: notes.trim(),
        startTime: `${selectedDate}T${selectedSlotObj.time}:00`,
      })

      try {
        window.localStorage.setItem(
          MY_BOOKING_STORAGE_KEY,
          JSON.stringify({ referenceCode: booking.referenceCode, phone: normalizedPhone })
        )
        setBookingSaveWarning('')
      } catch {
        setBookingSaveWarning(
          'Your booking is confirmed, but this browser could not save it for quick lookup. Keep your reference code and phone number.'
        )
      }

      setAllBookings((current) => [...current, mapAvailabilityForSlots(booking, selectedDate)])
      setConfirmedBooking({
        ...booking,
        reference_code: booking.referenceCode,
        service: { ...selectedService, name: booking.serviceName },
        barber: { ...assignedBarber, name: booking.barberName },
        dayLabel: selectedDayInfo.fullLabel,
        start_time: getApiTime(booking.startTime),
        end_time: getApiTime(booking.endTime),
        customer_name: booking.customerName,
        customer_phone: booking.customerPhone,
        price_pkr: selectedService.price_pkr,
        was_any_barber: selectedBarberId === 'any',
      })
      setStep(5)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setBookingError(getErrorMessage(error))
      if (error.status === 409) {
        setBookingsRetryKey((current) => current + 1)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleResetBooking() {
    setSelectedServiceId(null)
    setSelectedBarberId('any')
    setSelectedDate(todayIso)
    setViewYear(Number(todayIso.slice(0, 4)))
    setViewMonth(Number(todayIso.slice(5, 7)) - 1)
    setSelectedTime(null)
    setCustomerName('')
    setCustomerPhone('')
    setNotes('')
    setFormErrors({})
    setBookingError('')
    setConfirmedBooking(null)
    setBookingSaveWarning('')
    setDirection(-1)
    setStep(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function retryDataLoad() {
    if (catalogError) setCatalogRetryKey((current) => current + 1)
    if (bookingsError) setBookingsRetryKey((current) => current + 1)
  }

  /* ===================== FULL-SHELL LOADING STATE ===================== */
  if (catalogLoading && !catalogLoaded) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
        <BookingShellHeader step={1} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-10 sm:px-6">
          <div role="status" aria-live="polite" className="grid gap-8 lg:grid-cols-12">
            <span className="sr-only">Loading services and barbers…</span>
            <div className="lg:col-span-8">
              <div className="h-3 w-24 animate-pulse rounded-full bg-[var(--card-elevated)]" />
              <div className="mt-3 h-10 w-64 animate-pulse rounded-xl bg-[var(--card-elevated)]" />
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--card)]"
                  />
                ))}
              </div>
            </div>
            <div className="hidden lg:col-span-4 lg:block">
              <div className="h-80 animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--card)]" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  /* ===================== FULL-SHELL ERROR (503 / OFFLINE) STATE ===================== */
  if (catalogError) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)]">
        <BookingShellHeader step={0} />
        <main className="subtle-grid-pattern flex flex-1 items-center justify-center px-4 py-16 sm:px-6">
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ boxShadow: 'var(--shadow-primary)' }}
            className="w-full max-w-lg rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-8 text-center sm:p-10"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] text-[var(--brass)]">
              <AlertCircle className="h-6 w-6" />
            </span>
            <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--brass)]">
              Booking Unavailable
            </p>
            <h1 className="font-display mt-2 text-3xl font-normal text-[var(--heading)]">
              Chair schedule is <span className="italic text-[var(--primary)]">paused</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{catalogError}</p>
            <div className="brass-rule my-6" />
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={retryDataLoad}
                className="olive-btn inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
              >
                <RotateCw className="h-4 w-4" />
                Try again
              </button>
              <a
                href={`tel:${salonInfo.phone.replaceAll(' ', '')}`}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--brass-line)] bg-transparent px-6 py-3.5 text-sm font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--primary-soft)]"
              >
                <Phone className="h-4 w-4 text-[var(--primary)]" />
                Call studio
              </a>
            </div>
            <p className="mt-5 text-xs text-[var(--subtle)]">
              {salonInfo.address_line_1}, {salonInfo.city} · Daily 11 AM – 10 PM
            </p>
          </motion.div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <BookingShellHeader step={step} onJumpToStep={goToStep} />

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-8 sm:px-6 sm:pt-12 lg:pb-24">
        {step === 5 && confirmedBooking ? (
          /* ===================== CONFIRMATION — RECEIPT STYLE ===================== */
          <div className="mx-auto max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="text-center"
            >
              <AnimatedCheckBadge />
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--brass)]">
                Reservation Confirmed
              </p>
              <h1 className="font-display mt-2 text-4xl font-normal text-[var(--heading)] sm:text-5xl">
                You’re <span className="italic text-[var(--primary)]">booked</span>
              </h1>
              <p className="mt-2.5 text-sm text-[var(--muted)]">
                See you soon, {confirmedBooking.customer_name.split(' ')[0]}. Please arrive 5
                minutes early.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.42, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              style={{ boxShadow: 'var(--shadow-primary)' }}
              className="olive-ticket-bg relative mt-9 overflow-hidden rounded-3xl border border-[#C9A762]/35 p-6 text-[#FBF7EE] sm:p-8"
            >
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#C9A762]">
                    Receipt · Reference Code
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-bold tracking-[0.12em] text-[#FBF7EE] sm:text-3xl">
                    {confirmedBooking.reference_code}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A762]/45 bg-[#FBF7EE]/12 px-3 py-1.5 text-xs font-semibold text-[#FBF7EE]">
                  <span className="h-2 w-2 rounded-full bg-[#A9BF79]" />
                  Confirmed
                </span>
              </div>

              <div className="receipt-divider relative z-10 my-7" />

              <dl className="relative z-10 space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#D8D0C0]">Service</dt>
                  <dd className="text-right font-semibold text-[#FBF7EE]">
                    {confirmedBooking.service.name}
                    <span className="block text-xs font-normal text-[#C9C1B2]">
                      {confirmedBooking.service.duration_minutes} minutes
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#D8D0C0]">Barber</dt>
                  <dd className="flex items-center gap-2.5 text-right">
                    <img
                      src={confirmedBooking.barber.photo_url}
                      alt={confirmedBooking.barber.name}
                      className="h-9 w-9 rounded-full border-2 border-[#C9A762]/70 object-cover object-top"
                    />
                    <div>
                      <span className="block font-semibold text-[#FBF7EE]">
                        {confirmedBooking.barber.name}
                      </span>
                      {confirmedBooking.was_any_barber && (
                        <span className="block text-[11px] font-medium text-[#C9A762]">
                          Auto-assigned
                        </span>
                      )}
                    </div>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#D8D0C0]">Date &amp; Time</dt>
                  <dd className="text-right font-semibold text-[#FBF7EE]">
                    {confirmedBooking.dayLabel}
                    <span className="block text-xs font-medium text-[#C9A762] tabular-nums">
                      {formatTime12h(confirmedBooking.start_time)} –{' '}
                      {formatTime12h(confirmedBooking.end_time)}
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#D8D0C0]">Guest</dt>
                  <dd className="text-right text-[#FBF7EE]">
                    <span className="block font-semibold">{confirmedBooking.customer_name}</span>
                    <span className="block text-xs font-normal text-[#C9C1B2] tabular-nums">
                      {confirmedBooking.customer_phone}
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-[#D8D0C0]">Studio</dt>
                  <dd className="text-right text-xs leading-relaxed text-[#DFD7C8]">
                    <span className="block font-semibold text-[#FBF7EE]">{salonInfo.name}</span>
                    <span className="block">{salonInfo.address_line_1}</span>
                    <span className="block">{salonInfo.address_line_2}</span>
                  </dd>
                </div>
              </dl>

              <div className="relative z-10 mt-7 flex items-center justify-between border-t border-dashed border-[#C9A762]/45 pt-5">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D8D0C0]">
                  Pay at Studio
                </span>
                <span className="font-display text-3xl font-medium text-[#FBF7EE] tabular-nums">
                  {formatPrice(confirmedBooking.price_pkr)}
                </span>
              </div>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.34 }}
              className="mx-auto mt-5 max-w-sm text-center text-xs leading-relaxed text-[var(--muted)]"
            >
              <Info className="mr-1.5 inline h-3.5 w-3.5 -translate-y-[1px] text-[var(--brass)]" />
              {bookingSaveWarning ||
                'Your booking details are saved on this device for quick lookup.'}{' '}
              {!bookingSaveWarning && (
                <Link
                  to="/my-booking"
                  className="font-semibold text-[var(--primary)] underline decoration-[var(--brass-line)] underline-offset-4"
                >
                  Manage my booking
                </Link>
              )}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 flex flex-col gap-3 sm:flex-row"
            >
              <button
                type="button"
                onClick={handleResetBooking}
                className="olive-btn inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold hover:-translate-y-0.5"
              >
                <Calendar className="h-4 w-4" />
                Book another chair
              </button>
              <Link
                to="/"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-6 py-3.5 text-sm font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--card-elevated)]"
              >
                Back to home
              </Link>
            </motion.div>
          </div>
        ) : (
          /* ===================== STEPS 1–4 ===================== */
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* STEP 1: SERVICE */}
                  {step === 1 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                        Step 1 of 4
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                        Choose a <span className="italic text-[var(--primary)]">service</span>
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Honest PKR pricing. Duration is factored automatically into your open slots.
                      </p>

                      {services.length === 0 ? (
                        <div className="mt-6 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-8 text-center">
                          <Scissors className="mx-auto h-6 w-6 text-[var(--brass)]" />
                          <p className="mt-2 text-sm text-[var(--muted)]">
                            No services available right now.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-7 grid gap-4 sm:grid-cols-2">
                          {services.map((service) => {
                            const isSelected = selectedServiceId === service.id
                            const accent =
                              SERVICE_ACCENTS[service.localId] || SERVICE_ACCENTS.svc_haircut
                            const IconComp = ICON_MAP[accent.iconName] || Scissors
                            return (
                              <motion.button
                                key={service.id}
                                type="button"
                                whileHover={{ y: -3 }}
                                whileTap={{ scale: 0.985 }}
                                onClick={() => handleSelectService(service.id)}
                                style={{
                                  boxShadow: isSelected
                                    ? 'var(--shadow-card-hover)'
                                    : 'var(--shadow-card)',
                                }}
                                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 text-left transition-colors duration-200 ${
                                  isSelected
                                    ? 'border-[var(--primary)] bg-[var(--accent-soft)]'
                                    : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--brass)]'
                                }`}
                              >
                                <div className="relative h-32 w-full overflow-hidden bg-[var(--card-elevated)]">
                                  <img
                                    src={accent.imageUrl || '/images/tools-flatlay.jpg'}
                                    alt={accent.imageAlt || service.name}
                                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-[#1E2219]/45 to-transparent" />
                                  <span
                                    className={`absolute left-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-xl backdrop-blur-md transition-colors ${
                                      isSelected
                                        ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                                        : 'bg-[#1E2219]/70 text-[#FBF7EE]'
                                    }`}
                                  >
                                    <IconComp className="h-4 w-4" />
                                  </span>
                                  <span
                                    className={`absolute right-3.5 top-3.5 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${
                                      isSelected
                                        ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]'
                                        : 'border-[#FBF7EE]/80 bg-[#1E2219]/35'
                                    }`}
                                  >
                                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                  </span>
                                  {service.is_popular && (
                                    <span className="absolute bottom-2.5 left-3.5 rounded-full bg-[#35451F] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FBF7EE]">
                                      Popular
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-1 flex-col justify-between p-5">
                                  <div>
                                    <h2 className="font-display text-xl font-medium text-[var(--heading)]">
                                      {service.name}
                                    </h2>
                                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                                      {service.description}
                                    </p>
                                  </div>

                                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                                    <span className="font-display text-xl font-medium text-[var(--accent-text)] tabular-nums">
                                      {formatPrice(service.price_pkr)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] tabular-nums">
                                      <Clock className="h-3.5 w-3.5 text-[var(--brass)]" />
                                      {service.duration_minutes} min
                                    </span>
                                  </div>
                                </div>
                              </motion.button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 2: BARBER */}
                  {step === 2 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                        Step 2 of 4
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                        Select your <span className="italic text-[var(--primary)]">barber</span>
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Pick your preferred craftsman or choose Any Barber for the earliest chair.
                      </p>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => handleSelectBarber('any')}
                        style={{
                          boxShadow:
                            selectedBarberId === 'any'
                              ? 'var(--shadow-card-hover)'
                              : 'var(--shadow-card)',
                        }}
                        className={`mt-7 flex w-full items-center justify-between gap-4 rounded-3xl border-2 p-5 text-left transition-colors ${
                          selectedBarberId === 'any'
                            ? 'border-[var(--primary)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--brass)]'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--on-primary)]">
                            <Users className="h-5 w-5" />
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-display text-xl font-medium text-[var(--heading)]">
                                Any Barber
                              </h2>
                              <span className="rounded-full bg-[var(--brass-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--brass)]">
                                Fastest
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Automatically assigns the first available barber for your slot.
                            </p>
                          </div>
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            selectedBarberId === 'any'
                              ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]'
                              : 'border-[var(--border-strong)]'
                          }`}
                        >
                          {selectedBarberId === 'any' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </motion.button>

                      <div className="mt-5 grid gap-4 sm:grid-cols-3">
                        {barbers.map((barber) => {
                          const isSelected = selectedBarberId === barber.id
                          const initStyle =
                            BARBER_INITIAL_STYLE[barber.localId] || BARBER_INITIAL_STYLE.brb_ahmed
                          return (
                            <motion.button
                              key={barber.id}
                              type="button"
                              whileHover={{ y: -4 }}
                              whileTap={{ scale: 0.985 }}
                              onClick={() => handleSelectBarber(barber.id)}
                              style={{
                                boxShadow: isSelected
                                  ? 'var(--shadow-card-hover)'
                                  : 'var(--shadow-card)',
                              }}
                              className={`group flex flex-row items-center gap-4 overflow-hidden rounded-3xl border-2 p-4 text-left transition-colors sm:flex-col sm:items-stretch sm:gap-0 sm:p-0 ${
                                isSelected
                                  ? 'border-[var(--primary)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--brass)]'
                              }`}
                            >
                              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl sm:aspect-[4/4] sm:h-auto sm:w-full sm:rounded-none">
                                <img
                                  src={barber.photo_url}
                                  alt={barber.name}
                                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                                />
                                <span
                                  className={`absolute right-3 top-3 hidden h-6 w-6 items-center justify-center rounded-full border-2 sm:flex ${
                                    isSelected
                                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]'
                                      : 'border-[#FBF7EE]/75 bg-[#1E2219]/35'
                                  }`}
                                >
                                  {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </div>
                              <div className="relative flex flex-1 items-center justify-between gap-2 sm:block sm:px-5 sm:pb-5 sm:pt-0">
                                <div className="sm:-mt-5 sm:mb-2 sm:flex sm:items-end sm:justify-between">
                                  <span
                                    className={`hidden h-10 w-10 items-center justify-center rounded-full border-[3px] border-[var(--card)] font-display text-sm font-semibold shadow-sm sm:flex ${initStyle}`}
                                  >
                                    {barber.name[0]}
                                  </span>
                                  <span className="hidden items-center gap-1 text-xs font-semibold text-[var(--heading)] tabular-nums sm:inline-flex">
                                    <Star className="h-3.5 w-3.5 fill-[var(--brass)] text-[var(--brass)]" />
                                    {barber.rating.toFixed(1)}
                                  </span>
                                </div>
                                <div>
                                  <h3 className="font-display text-lg font-medium text-[var(--heading)]">
                                    {barber.name}
                                  </h3>
                                  <p className="text-xs font-medium text-[var(--brass)]">
                                    {barber.title}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                                    {barber.experience_years} yrs · {barber.specialties[0]}
                                  </p>
                                </div>
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 sm:hidden ${
                                    isSelected
                                      ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]'
                                      : 'border-[var(--border-strong)]'
                                  }`}
                                >
                                  {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </div>
                            </motion.button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: DATE & TIME (Real Calendar + Slot Chips) */}
                  {step === 3 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                        Step 3 of 4
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                        Date &amp; <span className="italic text-[var(--primary)]">time</span>
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        {selectedDayInfo.fullLabel} ·{' '}
                        <span className="font-semibold text-[var(--text)]">
                          {selectedBarber ? selectedBarber.name : 'Any Barber'}
                        </span>
                        {!bookingsLoading && !bookingsError && (
                          <>
                            {' '}
                            ·{' '}
                            <span className="font-semibold text-[var(--primary)] tabular-nums">
                              {availableCount} open
                            </span>
                          </>
                        )}
                      </p>

                      {/* Real Month Calendar */}
                      <div className="mt-6">
                        <MonthCalendar
                          viewYear={viewYear}
                          viewMonth={viewMonth}
                          monthDir={monthDir}
                          onChangeMonth={handleChangeMonth}
                          selectedDate={selectedDate}
                          todayIso={todayIso}
                          bookableIsoSet={bookableIsoSet}
                          onSelectDate={handleSelectDate}
                        />
                      </div>

                      {selectedDayInfo.isFriday && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text)]">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brass)]" />
                          <span>
                            <strong className="font-semibold">Friday Jummah Break:</strong> 1:00 PM
                            – 3:00 PM slots are automatically hidden.
                          </span>
                        </div>
                      )}

                      {/* Time Slots Section */}
                      <div className="mt-8">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h2 className="font-display text-2xl font-normal text-[var(--heading)]">
                            Available <span className="italic text-[var(--primary)]">slots</span>
                          </h2>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[var(--muted)]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-3 w-3 rounded border border-[var(--border-strong)] bg-[var(--card)]" />
                              Open
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-3 w-3 rounded bg-[var(--primary)]" />
                              Selected
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-3 w-3 rounded border border-[var(--slot-disabled-border)] bg-[var(--slot-disabled-bg)] line-through" />
                              Booked / Past
                            </span>
                          </div>
                        </div>

                        {bookingsError ? (
                          <div
                            role="alert"
                            className="mt-4 flex flex-col items-start justify-between gap-4 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-6 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-start gap-3">
                              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brass)]" />
                              <div>
                                <p className="text-sm font-semibold text-[var(--heading)]">
                                  Could not load availability
                                </p>
                                <p className="mt-0.5 text-xs text-[var(--muted)]">
                                  {bookingsError}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setBookingsRetryKey((c) => c + 1)}
                              className="olive-btn inline-flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
                            >
                              <RotateCw className="h-3.5 w-3.5" />
                              Retry
                            </button>
                          </div>
                        ) : bookingsLoading ? (
                          <div role="status" aria-live="polite">
                            <span className="sr-only">Loading time slots…</span>
                            <SlotGridSkeleton />
                          </div>
                        ) : dateClosedMessage ? (
                          <div
                            role="status"
                            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] px-4 py-4 text-sm leading-relaxed text-[var(--text)]"
                          >
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brass)]" />
                            <span>
                              <strong className="font-semibold">{dateClosedMessage}.</strong>{' '}
                              Please choose another date.
                            </span>
                          </div>
                        ) : (
                          <>
                            {selectedBarber && selectedBarberTimeOff.length > 0 && (
                              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--text)]">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brass)]" />
                                <span>
                                  {selectedBarber.name} is off{' '}
                                  {selectedBarberHasFullDayOff
                                    ? 'this day'
                                    : selectedBarberTimeOff
                                        .map(
                                          (entry) =>
                                            `${formatTime12h(entry.start_time)} – ${formatTime12h(entry.end_time)}`
                                        )
                                        .join(', ')}
                                  . Choose another time, barber, or date.
                                </span>
                              </div>
                            )}

                            <div className="mt-5">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--brass)]">
                                Morning &amp; Afternoon
                              </p>
                              <SlotGrid
                                gridKey={`aft-${selectedDate}-${selectedBarberId}`}
                                items={afternoonSlots}
                                selectedTime={selectedTime}
                                selectedBarberId={selectedBarberId}
                                onSelect={setSelectedTime}
                              />
                            </div>

                            <div className="mt-7">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--brass)]">
                                Evening
                              </p>
                              <SlotGrid
                                gridKey={`eve-${selectedDate}-${selectedBarberId}`}
                                items={eveningSlots}
                                selectedTime={selectedTime}
                                selectedBarberId={selectedBarberId}
                                onSelect={setSelectedTime}
                              />
                            </div>

                            {availableCount === 0 && (
                              <div className="mt-6 rounded-2xl border border-[var(--brass-line)] bg-[var(--card-elevated)] p-4 text-sm text-[var(--text)]">
                                No remaining open slots on this date for your selection. Try
                                another highlighted day or switch to{' '}
                                <span className="font-semibold">Any Barber</span>.
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 4: CUSTOMER DETAILS */}
                  {step === 4 && (
                    <form id="booking-details-form" onSubmit={handleSubmitBooking} noValidate>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                        Step 4 of 4
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                        Your <span className="italic text-[var(--primary)]">details</span>
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        No upfront payment needed — pay directly at the studio after your session.
                      </p>

                      <div
                        style={{ boxShadow: 'var(--shadow-card)' }}
                        className="mt-7 space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8"
                      >
                        <div>
                          <label
                            htmlFor="customer-name"
                            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                          >
                            Full Name <span className="text-[var(--brass)]">*</span>
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                            <input
                              id="customer-name"
                              type="text"
                              value={customerName}
                              onChange={(e) => {
                                setCustomerName(e.target.value)
                                if (formErrors.name)
                                  setFormErrors((p) => ({ ...p, name: undefined }))
                              }}
                              placeholder="e.g. Hamza Qadri"
                              autoComplete="name"
                              className={`input-focus-glow w-full rounded-2xl border bg-[var(--bg)] py-3.5 pl-11 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none ${
                                formErrors.name
                                  ? 'border-[var(--danger)]'
                                  : 'border-[var(--border-strong)]'
                              }`}
                            />
                          </div>
                          {formErrors.name && (
                            <p className="mt-1.5 text-xs font-medium text-[var(--danger)]">
                              {formErrors.name}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="customer-phone"
                            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                          >
                            Mobile Number <span className="text-[var(--brass)]">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                            <input
                              id="customer-phone"
                              type="tel"
                              value={customerPhone}
                              onChange={(e) => {
                                setCustomerPhone(e.target.value)
                                if (formErrors.phone)
                                  setFormErrors((p) => ({ ...p, phone: undefined }))
                              }}
                              placeholder="0300-1234567"
                              autoComplete="tel"
                              className={`input-focus-glow w-full rounded-2xl border bg-[var(--bg)] py-3.5 pl-11 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none tabular-nums ${
                                formErrors.phone
                                  ? 'border-[var(--danger)]'
                                  : 'border-[var(--border-strong)]'
                              }`}
                            />
                          </div>
                          {formErrors.phone ? (
                            <p className="mt-1.5 text-xs font-medium text-[var(--danger)]">
                              {formErrors.phone}
                            </p>
                          ) : (
                            <p className="mt-1.5 text-[11px] text-[var(--subtle)]">
                              Used for reminders and quick lookup on My Booking.
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="customer-notes"
                            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                          >
                            Styling Note{' '}
                            <span className="font-normal text-[var(--subtle)]">(Optional)</span>
                          </label>
                          <textarea
                            id="customer-notes"
                            rows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Low taper fade, keep length on top..."
                            className="input-focus-glow w-full resize-none rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                          />
                        </div>
                      </div>

                      {formErrors.slot && (
                        <p className="mt-3 text-xs font-medium text-[var(--danger)]">
                          {formErrors.slot}
                        </p>
                      )}
                      {bookingError && (
                        <p
                          role="alert"
                          className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          {bookingError}
                        </p>
                      )}
                    </form>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Desktop Step Navigation */}
              <div className="mt-9 hidden items-center justify-between gap-4 border-t border-[var(--brass-line)] pt-6 lg:flex">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-6 py-3 text-sm font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--card-elevated)] active:scale-[0.98]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <span />
                )}

                {step < 4 ? (
                  <button
                    type="button"
                    disabled={!canProceedFromStep(step)}
                    onClick={handleNext}
                    className="olive-btn inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="booking-details-form"
                    disabled={isSubmitting}
                    className="olive-btn inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isSubmitting ? 'Confirming…' : 'Confirm appointment'}
                  </button>
                )}
              </div>
            </div>

            {/* Sticky Live Summary Card (Desktop) */}
            <aside className="hidden lg:col-span-4 lg:block">
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="sticky top-36 overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--card)]"
              >
                <div className="olive-ticket-bg px-6 py-5 text-[#FBF7EE]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C9A762]">
                    Live Summary
                  </p>
                  <h2 className="font-display mt-1 text-2xl font-normal">Your chair</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#DFD7C8]">
                    <MapPin className="h-3.5 w-3.5 text-[#C9A762]" />
                    Gulshan-e-Iqbal, Karachi
                  </p>
                </div>

                <div className="p-6">
                  <dl className="space-y-4 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-[var(--muted)]">Service</dt>
                      <dd className="text-right font-semibold text-[var(--heading)]">
                        {selectedService ? (
                          <>
                            {selectedService.name}
                            <span className="block text-xs font-normal text-[var(--muted)]">
                              {selectedService.duration_minutes} min
                            </span>
                          </>
                        ) : (
                          <span className="font-normal text-[var(--subtle)]">Not selected</span>
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--muted)]">Barber</dt>
                      <dd className="text-right font-semibold text-[var(--text)]">
                        {selectedBarber ? selectedBarber.name : 'Any Barber'}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--muted)]">Date</dt>
                      <dd className="text-right font-semibold text-[var(--text)]">
                        {selectedDayInfo.fullLabel}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-[var(--muted)]">Time</dt>
                      <dd className="text-right font-semibold text-[var(--primary)] tabular-nums">
                        {selectedSlotObj ? (
                          selectedSlotObj.label
                        ) : (
                          <span className="font-normal text-[var(--subtle)]">Not selected</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="receipt-light-divider mt-6 flex items-center justify-between pt-5">
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                      Total
                    </span>
                    <span className="font-display text-3xl font-medium text-[var(--accent-text)] tabular-nums">
                      {selectedService ? formatPrice(selectedService.price_pkr) : 'Rs 0'}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--subtle)]">
                    Pay at the studio after your visit. Cancel anytime up to 2 hours prior.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Mobile / Tablet Sticky Bottom Bar */}
      {step <= 4 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--brass-line)] bg-[var(--sticky-bar-bg)] px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go to previous step"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--brass-line)] bg-[var(--card)] text-[var(--heading)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-[var(--muted)]">
                {selectedService
                  ? `${selectedService.name} · ${selectedService.duration_minutes}m`
                  : 'Choose a service'}
              </p>
              <p className="font-display text-base font-medium text-[var(--accent-text)] tabular-nums">
                {selectedService ? formatPrice(selectedService.price_pkr) : 'Rs 0'}
                {selectedSlotObj && (
                  <span className="ml-1.5 font-sans text-xs font-semibold text-[var(--primary)]">
                    · {selectedSlotObj.label}
                  </span>
                )}
              </p>
            </div>

            {step < 4 ? (
              <button
                type="button"
                disabled={!canProceedFromStep(step)}
                onClick={handleNext}
                className="olive-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                form="booking-details-form"
                disabled={isSubmitting}
                className="olive-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-wait disabled:opacity-70"
              >
                <Check className="h-4 w-4" />
                {isSubmitting ? 'Saving…' : 'Confirm'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
