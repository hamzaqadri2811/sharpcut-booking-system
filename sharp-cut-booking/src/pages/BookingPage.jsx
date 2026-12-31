import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Droplets,
  Feather,
  Info,
  MapPin,
  Palette,
  Phone,
  Scissors,
  Sparkles,
  Star,
  User,
  Users,
  Wind,
} from 'lucide-react'
import LogoMark from '../components/LogoMark'
import ThemeToggle from '../components/ThemeToggle'
import { barbers as salonBarbers, salonInfo, services as salonServices } from '../data/salonData'
import {
  formatPrice,
  formatTime12h,
  generateTimeSlots,
  getNextSevenDays,
} from '../utils/slots'
import { BARBER_INITIAL_STYLE, SERVICE_ACCENTS } from '../utils/visualAccents'
import { createBooking, getAvailability, getBarbers, getServices } from '../api'

const ICON_MAP = { Scissors, Feather, Sparkles, Droplets, Palette, Wind }
const MY_BOOKING_STORAGE_KEY = 'sharpcut_my_booking'

const STEPS = [
  { id: 1, key: 'service', label: 'Service' },
  { id: 2, key: 'barber', label: 'Barber' },
  { id: 3, key: 'date', label: 'Date' },
  { id: 4, key: 'time', label: 'Time' },
  { id: 5, key: 'details', label: 'Details' },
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
  return {
    barber_id: booking.barberId,
    booking_date: selectedDate,
    start_time: getApiTime(booking.startTime),
    end_time: getApiTime(booking.endTime),
    status: 'confirmed',
  }
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'The API request failed.'
}

const stepVariants = {
  enter: (dir) => ({ opacity: 0, x: dir > 0 ? 22 : -22 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir > 0 ? -18 : 18 }),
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
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.2,
              delay: Math.min(idx * 0.015, 0.16),
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`flex flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition-all duration-200 tabular-nums ${
              isSelected
                ? 'organic-primary-btn border-transparent scale-[1.02]'
                : slot.disabled
                  ? 'cursor-not-allowed border-[var(--slot-disabled-border)] bg-[var(--slot-disabled-bg)] text-[var(--slot-disabled-text)]'
                  : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)] shadow-sm hover:-translate-y-0.5 hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] active:scale-[0.96]'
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
                      ? 'Short window'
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

function AnimatedCheckBadge() {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="organic-primary-btn mx-auto flex h-16 w-16 items-center justify-center rounded-full"
    >
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <motion.circle
          cx="18"
          cy="18"
          r="14"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d="M11.5 18.5L16 23L24.5 13.5"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </motion.div>
  )
}

export default function BookingPage() {
  const [searchParams] = useSearchParams()
  const initialServiceId = searchParams.get('service')
  const initialBarberId = searchParams.get('barber')

  const [services, setServices] = useState([])
  const [barbers, setBarbers] = useState([])
  const [allBookings, setAllBookings] = useState([])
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
  const [selectedDate, setSelectedDate] = useState(nextSevenDays[0].isoDate)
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

    getAvailability(selectedDate)
      .then((availability) => {
        if (active) {
          setAllBookings(availability.map((booking) => mapAvailabilityForSlots(booking, selectedDate)))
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
    [selectedServiceId]
  )
  const selectedBarber = useMemo(
    () =>
      selectedBarberId === 'any' ? null : barbers.find((b) => b.id === selectedBarberId) || null,
    [selectedBarberId]
  )
  const selectedDayInfo = useMemo(
    () => nextSevenDays.find((d) => d.isoDate === selectedDate) || nextSevenDays[0],
    [nextSevenDays, selectedDate]
  )

  const slots = useMemo(
    () =>
      generateTimeSlots({
        isoDate: selectedDate,
        barberId: selectedBarberId,
        service: selectedService,
        allBookings,
        intervalMinutes: salonInfo.slot_interval_minutes,
      }),
    [selectedDate, selectedBarberId, selectedService, allBookings]
  )

  const afternoonSlots = slots.filter((s) => s.period === 'afternoon')
  const eveningSlots = slots.filter((s) => s.period === 'evening')
  const availableCount = slots.filter((s) => !s.disabled).length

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

  function canProceedFromStep(currentStep) {
    if (currentStep === 1) return Boolean(selectedService)
    if (currentStep === 2) return Boolean(selectedBarberId)
    if (currentStep === 3) return Boolean(selectedDate)
    if (currentStep === 4) return Boolean(selectedSlotObj) && !bookingsLoading
    if (currentStep === 5) return true
    return false
  }

  function goToStep(nextStep) {
    setDirection(nextStep >= step ? 1 : -1)
    setStep(nextStep)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleNext() {
    if (step < 5 && canProceedFromStep(step)) goToStep(step + 1)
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
      setStep(6)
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
    setSelectedDate(nextSevenDays[0].isoDate)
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

  if (catalogLoading && !catalogLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 text-[var(--text)]">
        <p role="status" className="text-sm font-medium">
          Loading services and barbers…
        </p>
      </div>
    )
  }

  if (catalogError || bookingsError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg)] px-4 text-center text-[var(--text)]">
        <p role="alert" className="max-w-md text-sm">
          Unable to load booking data: {catalogError || bookingsError}
        </p>
        <button
          type="button"
          onClick={retryDataLoad}
          className="organic-primary-btn rounded-xl px-5 py-3 text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Deep Olive Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--header-border)] bg-[var(--header-bg)] text-[var(--header-text)] backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="focus:outline-none">
            <LogoMark compact onDark />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle onDark className="h-9 w-9" />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F8F9F5]/25 bg-[#F8F9F5]/10 px-3.5 py-2 text-xs font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exit Booking</span>
              <span className="sm:hidden">Exit</span>
            </Link>
          </div>
        </div>

        {/* Stepper Progress Bar on Soft Beige / Dark Olive-Charcoal */}
        {step <= 5 && (
          <div className="border-t border-[var(--border)] bg-[var(--bg-alt)] text-[var(--text)]">
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
              <div className="flex items-center justify-between gap-2">
                {STEPS.map((s, idx) => {
                  const isActive = step === s.id
                  const isDone = step > s.id
                  return (
                    <div key={s.id} className="flex flex-1 items-center gap-2">
                      <button
                        type="button"
                        disabled={!isDone}
                        onClick={() => isDone && goToStep(s.id)}
                        className={`flex items-center gap-2 text-left transition-colors ${
                          isDone ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums transition-all duration-200 ${
                            isActive
                              ? 'scale-105 border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] shadow-sm'
                              : isDone
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-[#F8F9F5] dark:text-[#161E18]'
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
                        <div className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-[var(--border-strong)]/60">
                          <motion.div
                            initial={false}
                            animate={{ scaleX: step > s.id ? 1 : 0 }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            className="h-full w-full origin-left bg-[var(--primary)]"
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)] sm:hidden">
                Step {step} of 5 ·{' '}
                <span className="text-[var(--heading)]">{STEPS[step - 1].label}</span>
              </p>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-7 sm:px-6 sm:pt-10 lg:pb-20">
        {step === 6 && confirmedBooking ? (
          /* ===================== STEP 6: DEEP OLIVE CONFIRMATION TICKET ===================== */
          <div className="mx-auto max-w-xl">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="text-center"
            >
              <AnimatedCheckBadge />
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-[var(--primary)]">
                Appointment Confirmed
              </p>
              <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                We’ll see you soon, {confirmedBooking.customer_name.split(' ')[0]}!
              </h1>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Your chair at SharpCut Studio is reserved. Please arrive 5 minutes early.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.38, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              style={{ boxShadow: 'var(--shadow-primary)' }}
              className="olive-ticket-bg relative mt-8 overflow-hidden rounded-3xl p-6 text-[#F8F9F5] sm:p-8"
            >
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#EAE5DC]/85">
                    Booking Reference
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-[#F8F9F5] sm:text-3xl">
                    {confirmedBooking.reference_code}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9F5]/16 px-3 py-1.5 text-xs font-semibold text-[#F8F9F5] ring-1 ring-[#F8F9F5]/25">
                  <span className="h-2 w-2 rounded-full bg-[#B7D4BF]" />
                  Confirmed
                </span>
              </div>

              <div className="ticket-divider relative z-10 my-6" />

              <dl className="relative z-10 space-y-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#EAE5DC]/85">Service</dt>
                  <dd className="text-right font-semibold text-[#F8F9F5]">
                    {confirmedBooking.service.name}
                    <span className="block text-xs font-normal text-[#EAE5DC]/85">
                      {confirmedBooking.service.duration_minutes} minutes
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#EAE5DC]/85">Barber</dt>
                  <dd className="flex items-center gap-2.5 text-right">
                    <img
                      src={confirmedBooking.barber.photo_url}
                      alt={confirmedBooking.barber.name}
                      className="h-9 w-9 rounded-full border-2 border-[#F8F9F5]/75 object-cover object-top"
                    />
                    <div>
                      <span className="block font-semibold text-[#F8F9F5]">
                        {confirmedBooking.barber.name}
                      </span>
                      {confirmedBooking.was_any_barber && (
                        <span className="block text-[11px] font-medium text-[#C8D6CB]">
                          Auto-assigned
                        </span>
                      )}
                    </div>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#EAE5DC]/85">Date &amp; Time</dt>
                  <dd className="text-right font-semibold text-[#F8F9F5]">
                    {confirmedBooking.dayLabel}
                    <span className="block text-xs font-semibold text-[#EAE5DC] tabular-nums">
                      {formatTime12h(confirmedBooking.start_time)} –{' '}
                      {formatTime12h(confirmedBooking.end_time)}
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="text-[#EAE5DC]/85">Guest</dt>
                  <dd className="text-right text-[#F8F9F5]">
                    <span className="block font-semibold">{confirmedBooking.customer_name}</span>
                    <span className="block text-xs font-normal text-[#EAE5DC]/85 tabular-nums">
                      {confirmedBooking.customer_phone}
                    </span>
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <dt className="shrink-0 text-[#EAE5DC]/85">Location</dt>
                  <dd className="text-right text-xs leading-relaxed text-[#EAE5DC]">
                    <span className="block font-semibold text-[#F8F9F5]">{salonInfo.name}</span>
                    <span className="block">{salonInfo.address_line_1}</span>
                    <span className="block">{salonInfo.address_line_2}</span>
                  </dd>
                </div>
              </dl>

              <div className="relative z-10 mt-6 flex items-center justify-between border-t border-[#F8F9F5]/20 pt-5">
                <span className="text-sm font-medium text-[#EAE5DC]">Pay at Studio</span>
                <span className="rounded-xl bg-[#F8F9F5]/14 px-3.5 py-1.5 text-2xl font-bold text-[#F8F9F5] tabular-nums ring-1 ring-[#F8F9F5]/20">
                  {formatPrice(confirmedBooking.price_pkr)}
                </span>
              </div>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.32 }}
              className="mx-auto mt-4 max-w-sm text-center text-xs leading-relaxed text-[var(--muted)]"
            >
              <Info className="mr-1.5 inline h-3.5 w-3.5 -translate-y-[1px] text-[var(--primary)]" />
              {bookingSaveWarning || 'Your booking details are saved on this device for quick lookup.'}{' '}
              {!bookingSaveWarning && (
                <Link
                  to="/my-booking"
                  className="font-semibold text-[var(--heading)] underline underline-offset-2"
                >
                  View or manage your booking
                </Link>
              )}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 flex flex-col gap-3 sm:flex-row"
            >
              <button
                type="button"
                onClick={handleResetBooking}
                className="organic-primary-btn inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold hover:-translate-y-0.5"
              >
                <Calendar className="h-4 w-4" />
                Book Another Appointment
              </button>
              <Link
                to="/"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--primary-border)] bg-[var(--card)] px-5 py-3.5 text-sm font-semibold text-[var(--heading)] transition-all duration-200 hover:bg-[var(--card-elevated)] active:scale-[0.98]"
              >
                Back to Home
              </Link>
            </motion.div>
          </div>
        ) : (
          /* ===================== STEPS 1–5 ===================== */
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
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* STEP 1: SERVICE */}
                  {step === 1 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                        Step 1 of 5
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                        Choose a Service
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Transparent PKR prices. Service duration is automatically factored into your slot.
                      </p>

                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        {services.map((service) => {
                          const isSelected = selectedServiceId === service.id
                          const accent = SERVICE_ACCENTS[service.localId] || SERVICE_ACCENTS.svc_haircut
                          const IconComp = ICON_MAP[accent.iconName] || Scissors
                          return (
                            <button
                              key={service.id}
                              type="button"
                              onClick={() => handleSelectService(service.id)}
                              style={{
                                boxShadow: isSelected ? 'var(--shadow-card-hover)' : 'var(--shadow-card)',
                              }}
                              className={`relative flex flex-col justify-between rounded-2xl border-2 p-5 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] ${
                                isSelected
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]'
                              }`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-3">
                                  <span
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                      isSelected
                                        ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                                        : 'bg-[var(--primary-soft)] text-[var(--heading)]'
                                    }`}
                                  >
                                    <IconComp className="h-5 w-5" />
                                  </span>
                                  <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                                      isSelected
                                        ? 'scale-105 border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                                        : 'border-[var(--border-strong)] bg-transparent'
                                    }`}
                                  >
                                    <AnimatePresence initial={false}>
                                      {isSelected && (
                                        <motion.span
                                          key="chk"
                                          initial={{ scale: 0.4, opacity: 0 }}
                                          animate={{ scale: 1, opacity: 1 }}
                                          exit={{ scale: 0.4, opacity: 0 }}
                                          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                          className="flex"
                                        >
                                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                                        </motion.span>
                                      )}
                                    </AnimatePresence>
                                  </span>
                                </div>

                                <div className="mt-4 flex items-center gap-2">
                                  <h2 className="font-display text-xl font-semibold text-[var(--heading)]">
                                    {service.name}
                                  </h2>
                                  {service.is_popular && (
                                    <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--on-accent)]">
                                      Popular
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                                  {service.description}
                                </p>
                              </div>

                              <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                                <span className="text-lg font-bold text-[var(--accent-text)] tabular-nums">
                                  {formatPrice(service.price_pkr)}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] tabular-nums">
                                  <Clock className="h-3.5 w-3.5 text-[var(--primary)]" />
                                  {service.duration_minutes} min
                                </span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 2: BARBER */}
                  {step === 2 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                        Step 2 of 5
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                        Choose Your Barber
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Select your preferred craftsman or choose Any Barber for the earliest open chair.
                      </p>

                      {/* Any Barber Option */}
                      <button
                        type="button"
                        onClick={() => handleSelectBarber('any')}
                        style={{
                          boxShadow:
                            selectedBarberId === 'any' ? 'var(--shadow-card-hover)' : 'var(--shadow-card)',
                        }}
                        className={`mt-6 flex w-full items-center justify-between gap-4 rounded-2xl border-2 p-5 text-left transition-all duration-200 active:scale-[0.985] ${
                          selectedBarberId === 'any'
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                            <Users className="h-6 w-6" />
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="font-display text-xl font-semibold text-[var(--heading)]">
                                Any Barber
                              </h2>
                              <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--heading)]">
                                Fastest
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Auto-assigns the first open barber among Ahmed, Bilal &amp; Usman.
                            </p>
                          </div>
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            selectedBarberId === 'any'
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                              : 'border-[var(--border-strong)]'
                          }`}
                        >
                          {selectedBarberId === 'any' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </button>

                      {/* Individual Barbers */}
                      <div className="mt-4 grid gap-4 sm:grid-cols-3">
                        {barbers.map((barber) => {
                          const isSelected = selectedBarberId === barber.id
                          const initStyle = BARBER_INITIAL_STYLE[barber.localId] || BARBER_INITIAL_STYLE.brb_ahmed
                          return (
                            <button
                              key={barber.id}
                              type="button"
                              onClick={() => handleSelectBarber(barber.id)}
                              style={{
                                boxShadow: isSelected ? 'var(--shadow-card-hover)' : 'var(--shadow-card)',
                              }}
                              className={`group flex flex-row items-center gap-4 rounded-2xl border-2 p-4 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.985] sm:flex-col sm:items-stretch sm:gap-0 sm:overflow-hidden sm:p-0 ${
                                isSelected
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]'
                              }`}
                            >
                              <div className="relative h-20 w-20 shrink-0 sm:aspect-[4/4] sm:h-auto sm:w-full">
                                <img
                                  src={barber.photo_url}
                                  alt={barber.name}
                                  className="h-full w-full rounded-full border-2 border-[var(--border)] object-cover object-top sm:rounded-none sm:border-0"
                                />
                                <span
                                  className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--card)] text-[10px] font-bold sm:hidden ${initStyle}`}
                                >
                                  {barber.name[0]}
                                </span>
                                <span
                                  className={`absolute right-3 top-3 hidden h-6 w-6 items-center justify-center rounded-full border-2 sm:flex ${
                                    isSelected
                                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                                      : 'border-[#F8F9F5]/75 bg-[#2C221E]/35'
                                  }`}
                                >
                                  {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </div>
                              <div className="relative flex flex-1 items-center justify-between gap-2 sm:block sm:px-4 sm:pb-4 sm:pt-0">
                                <div className="sm:-mt-5 sm:mb-1.5 sm:flex sm:items-end sm:justify-between">
                                  <span
                                    className={`hidden h-10 w-10 items-center justify-center rounded-full border-[3px] border-[var(--card)] text-sm font-bold shadow-sm sm:flex ${initStyle}`}
                                  >
                                    {barber.name[0]}
                                  </span>
                                  <span className="hidden items-center gap-0.5 text-xs font-semibold text-[var(--heading)] tabular-nums sm:inline-flex">
                                    <Star className="h-3.5 w-3.5 fill-[var(--primary)] text-[var(--primary)]" />
                                    {barber.rating.toFixed(1)}
                                  </span>
                                </div>
                                <div>
                                  <h3 className="font-display text-lg font-semibold text-[var(--heading)]">
                                    {barber.name}
                                  </h3>
                                  <p className="text-xs font-medium text-[var(--primary)]">
                                    {barber.title}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                                    {barber.experience_years} yrs · {barber.specialties[0]}
                                  </p>
                                </div>
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 sm:hidden ${
                                    isSelected
                                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
                                      : 'border-[var(--border-strong)]'
                                  }`}
                                >
                                  {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: DATE */}
                  {step === 3 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                        Step 3 of 5
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                        Pick a Date
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Appointments can be booked up to 7 days in advance.
                      </p>

                      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {nextSevenDays.map((day) => {
                          const isSelected = selectedDate === day.isoDate
                          return (
                            <button
                              key={day.isoDate}
                              type="button"
                              onClick={() => handleSelectDate(day.isoDate)}
                              style={{
                                boxShadow: isSelected ? 'var(--shadow-accent)' : 'var(--shadow-card)',
                              }}
                              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-3 py-5 text-center transition-all duration-200 active:scale-[0.97] ${
                                isSelected
                                  ? 'organic-primary-btn border-transparent'
                                  : 'border-[var(--border)] bg-[var(--card)] text-[var(--text)] hover:border-[var(--primary)]'
                              }`}
                            >
                              <span
                                className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${
                                  isSelected ? 'opacity-90' : 'text-[var(--primary)]'
                                }`}
                              >
                                {day.isToday ? 'Today' : day.isTomorrow ? 'Tomorrow' : day.dayShort}
                              </span>
                              <span className="font-display mt-1.5 text-3xl font-semibold tabular-nums">
                                {day.dayNumber}
                              </span>
                              <span
                                className={`mt-0.5 text-xs font-medium ${
                                  isSelected ? 'opacity-85' : 'text-[var(--muted)]'
                                }`}
                              >
                                {day.monthShort}
                              </span>
                              {day.hasBreak && (
                                <span
                                  className={`mt-2 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                    isSelected
                                      ? 'bg-[#F8F9F5]/20'
                                      : 'border border-[var(--border)] bg-[var(--card-elevated)] text-[var(--heading)]'
                                  }`}
                                >
                                  Break 1–3 PM
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>

                      {selectedDayInfo.isFriday && (
                        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[var(--primary-border)] bg-[var(--primary-soft)] p-4 text-sm text-[var(--text)]">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--heading)]" />
                          <p>
                            <span className="font-semibold text-[var(--heading)]">
                              Friday Jummah Break:
                            </span>{' '}
                            SharpCut Studio is closed from 1:00 PM to 3:00 PM. Those slots are
                            automatically hidden in the next step.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 4: TIME SLOT */}
                  {step === 4 && (
                    <div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                          Step 4 of 5
                        </p>
                        <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                          Select a Time Slot
                        </h1>
                        <p className="mt-1.5 text-sm text-[var(--muted)]">
                          {selectedDayInfo.fullLabel} ·{' '}
                          <span className="font-semibold text-[var(--text)]">
                            {selectedBarber ? selectedBarber.name : 'Any Barber'}
                          </span>{' '}
                          ·{' '}
                          <span className="font-semibold text-[var(--heading)]">
                            {availableCount} open
                          </span>
                        </p>
                      </div>

                      {/* Legend */}
                      <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3.5 w-3.5 rounded border border-[var(--border-strong)] bg-[var(--card)]" />
                          Available
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-3.5 w-3.5 rounded bg-[var(--accent)]" />
                          Selected
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="relative h-3.5 w-3.5 overflow-hidden rounded border border-[var(--slot-disabled-border)] bg-[var(--slot-disabled-bg)]">
                            <span className="absolute left-0 top-1/2 h-[1.5px] w-full -rotate-45 bg-[var(--slot-disabled-text)]" />
                          </span>
                          Booked / Past
                        </span>
                      </div>

                      {selectedDayInfo.isFriday && (
                        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--heading)]">
                          <Info className="h-4 w-4 shrink-0" />
                          Friday 1:00 PM – 3:00 PM Jummah break slots are hidden.
                        </div>
                      )}

                      <div className="mt-6">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">
                          Morning &amp; Afternoon
                        </h2>
                        <SlotGrid
                          gridKey={`aft-${selectedDate}-${selectedBarberId}`}
                          items={afternoonSlots}
                          selectedTime={selectedTime}
                          selectedBarberId={selectedBarberId}
                          onSelect={setSelectedTime}
                        />
                      </div>

                      <div className="mt-7">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">
                          Evening
                        </h2>
                        <SlotGrid
                          gridKey={`eve-${selectedDate}-${selectedBarberId}`}
                          items={eveningSlots}
                          selectedTime={selectedTime}
                          selectedBarberId={selectedBarberId}
                          onSelect={setSelectedTime}
                        />
                      </div>

                      {availableCount === 0 && (
                        <div className="mt-6 rounded-2xl border border-[var(--primary-border)] bg-[var(--card-elevated)] p-4 text-sm text-[var(--text)]">
                          No remaining open slots on this date for your selection. Try picking
                          tomorrow or switching to <span className="font-semibold">Any Barber</span>.
                        </div>
                      )}
                    </div>
                  )}

                  {/* STEP 5: CUSTOMER DETAILS */}
                  {step === 5 && (
                    <form id="booking-details-form" onSubmit={handleSubmitBooking} noValidate>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                        Step 5 of 5
                      </p>
                      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                        Your Details
                      </h1>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        No upfront payment required. Pay directly at the studio after your session.
                      </p>

                      <div
                        style={{ boxShadow: 'var(--shadow-card)' }}
                        className="mt-6 space-y-5 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-7"
                      >
                        <div>
                          <label
                            htmlFor="customer-name"
                            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                          >
                            Full Name <span className="text-[var(--primary)]">*</span>
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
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
                              className={`input-focus-glow w-full rounded-xl border bg-[var(--bg)] py-3.5 pl-10 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none ${
                                formErrors.name ? 'border-red-600' : 'border-[var(--border-strong)]'
                              }`}
                            />
                          </div>
                          {formErrors.name && (
                            <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                              {formErrors.name}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="customer-phone"
                            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]"
                          >
                            Mobile Number <span className="text-[var(--primary)]">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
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
                              className={`input-focus-glow w-full rounded-xl border bg-[var(--bg)] py-3.5 pl-10 pr-4 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none tabular-nums ${
                                formErrors.phone ? 'border-red-600' : 'border-[var(--border-strong)]'
                              }`}
                            />
                          </div>
                          {formErrors.phone ? (
                            <p className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                              {formErrors.phone}
                            </p>
                          ) : (
                            <p className="mt-1.5 text-[11px] text-[var(--subtle)]">
                              Used for booking reminders and WhatsApp confirmations.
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
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Low taper fade, keep length on top..."
                            className="input-focus-glow w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)] placeholder-[var(--subtle)] outline-none"
                          />
                        </div>
                      </div>

                      {formErrors.slot && (
                        <p className="mt-3 text-xs font-medium text-red-700 dark:text-red-400">
                          {formErrors.slot}
                        </p>
                      )}
                      {bookingError && (
                        <p role="alert" className="mt-3 text-xs font-medium text-red-700 dark:text-red-400">
                          {bookingError}
                        </p>
                      )}
                    </form>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Desktop Action Buttons */}
              <div className="mt-8 hidden items-center justify-between gap-4 border-t border-[var(--border)] pt-6 lg:flex">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--card)] px-5 py-3 text-sm font-semibold text-[var(--heading)] transition-colors hover:bg-[var(--card-elevated)] active:scale-[0.98]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <span />
                )}

                {step < 5 ? (
                  <button
                    type="button"
                    disabled={!canProceedFromStep(step)}
                    onClick={handleNext}
                    className="organic-primary-btn inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="booking-details-form"
                    className="organic-primary-btn inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-semibold hover:-translate-y-0.5"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Appointment
                  </button>
                )}
              </div>
            </div>

            {/* Right Sticky Summary Rail (Desktop) */}
            <aside className="hidden lg:col-span-4 lg:block">
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="sticky top-36 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)]"
              >
                <div className="olive-ticket-bg px-6 py-4 text-[#F8F9F5]">
                  <h2 className="font-display text-xl font-semibold">Booking Summary</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#EAE5DC]">
                    <MapPin className="h-3.5 w-3.5 text-[#C8D6CB]" />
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
                      <dd className="text-right font-semibold text-[var(--accent-text)] tabular-nums">
                        {selectedSlotObj ? (
                          selectedSlotObj.label
                        ) : (
                          <span className="font-normal text-[var(--subtle)]">Not selected</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-5">
                    <span className="text-sm font-medium text-[var(--muted)]">Total</span>
                    <span className="text-2xl font-bold text-[var(--accent-text)] tabular-nums">
                      {selectedService ? formatPrice(selectedService.price_pkr) : 'Rs 0'}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--subtle)]">
                    Pay at studio after your appointment. Free cancellation anytime.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Mobile / Tablet Sticky Action Bar */}
      {step <= 5 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--sticky-bar-bg)] px-4 py-3 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go to previous step"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--card)] text-[var(--heading)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium text-[var(--muted)]">
                {selectedService
                  ? `${selectedService.name} · ${selectedService.duration_minutes}m`
                  : 'No service selected'}
              </p>
              <p className="text-sm font-bold text-[var(--accent-text)] tabular-nums">
                {selectedService ? formatPrice(selectedService.price_pkr) : 'Select option'}
                {selectedSlotObj && (
                  <span className="ml-1.5 font-medium text-[var(--primary)]">
                    · {selectedSlotObj.label}
                  </span>
                )}
              </p>
            </div>

            {step < 5 ? (
              <button
                type="button"
                disabled={!canProceedFromStep(step)}
                onClick={handleNext}
                className="organic-primary-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                form="booking-details-form"
                className="organic-primary-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-sm font-semibold"
              >
                <Check className="h-4 w-4" />
                Confirm
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
