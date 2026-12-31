import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  Droplets,
  ExternalLink,
  Feather,
  MapPin,
  Palette,
  Phone,
  RotateCw,
  Scissors,
  Sparkles,
  Star,
  Wind,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { getBarbers, getServices } from '../api'
import {
  barbers as barberProfiles,
  salonInfo,
  services as serviceProfiles,
  workingHours,
} from '../data/salonData'
import { formatPrice, formatTime12h, getLiveSalonStatus } from '../utils/slots'
import { BARBER_INITIAL_STYLE, SERVICE_ACCENTS } from '../utils/visualAccents'

const ICON_MAP = { Scissors, Feather, Sparkles, Droplets, Palette, Wind }

const SERVICE_SKELETON_COUNT = 6
const BARBER_SKELETON_COUNT = 3
const FALLBACK_SERVICE_DESCRIPTION =
  'Tailored grooming by our chair team — ask at the studio for full details.'
const FALLBACK_BARBER_BIO =
  'A craftsman of the SharpCut chair team, dedicated to calm, unhurried grooming.'
const FALLBACK_BARBER_IMAGE = '/images/barber-ahmed.jpg'

function findProfileByName(profiles, name) {
  const needle = name?.trim().toLowerCase()
  return profiles.find((profile) => profile.name.toLowerCase() === needle) || null
}

// Joins an API service (id, name, price, durationMinutes) with the display-only
// profile from salonData.js matched by name, falling back when no profile matches.
function toDisplayService(apiService) {
  const profile = findProfileByName(serviceProfiles, apiService.name)
  return {
    id: apiService.id,
    name: apiService.name,
    price: apiService.price,
    durationMinutes: apiService.durationMinutes,
    category: profile?.category ?? 'Service',
    description: profile?.description ?? FALLBACK_SERVICE_DESCRIPTION,
    isPopular: Boolean(profile?.is_popular),
    accentKey: profile?.id ?? null,
  }
}

// Joins an API barber (id, name, title, isActive) with the display-only profile
// from salonData.js matched by name, falling back when no profile matches.
function toDisplayBarber(apiBarber) {
  const profile = findProfileByName(barberProfiles, apiBarber.name)
  return {
    id: apiBarber.id,
    name: apiBarber.name,
    title: apiBarber.title || profile?.title || 'Barber',
    photoUrl: profile?.photo_url ?? FALLBACK_BARBER_IMAGE,
    experienceYears: profile?.experience_years ?? null,
    rating: profile?.rating ?? null,
    bio: profile?.bio ?? FALLBACK_BARBER_BIO,
    specialties: profile?.specialties ?? [],
    accentKey: profile?.id ?? null,
  }
}

function ServiceCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="flex w-full animate-pulse flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="h-11 w-11 rounded-xl bg-[var(--card-elevated)]" />
          <div className="flex flex-col items-end gap-1.5">
            <div className="h-[18px] w-20 rounded-full bg-[var(--card-elevated)]" />
            <div className="h-4 w-16 rounded-full bg-[var(--card-elevated)]" />
          </div>
        </div>
        <div className="mt-5 h-8 w-3/5 rounded-lg bg-[var(--card-elevated)]" />
        <div className="mt-3 space-y-2">
          <div className="h-3.5 w-full rounded bg-[var(--card-elevated)]" />
          <div className="h-3.5 w-11/12 rounded bg-[var(--card-elevated)]" />
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
        <div className="h-7 w-20 rounded-lg bg-[var(--card-elevated)]" />
        <div className="h-4 w-16 rounded bg-[var(--card-elevated)]" />
      </div>
    </div>
  )
}

function BarberCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="animate-pulse overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)]"
    >
      <div className="aspect-[4/4] w-full bg-[var(--card-elevated)]" />
      <div className="px-6 pb-6">
        <div className="-mt-6 mb-3 flex h-12 w-12 items-center justify-center rounded-full border-4 border-[var(--card)] bg-[var(--card-elevated)]" />
        <div className="h-7 w-2/5 rounded-lg bg-[var(--card-elevated)]" />
        <div className="mt-3 space-y-2">
          <div className="h-3.5 w-full rounded bg-[var(--card-elevated)]" />
          <div className="h-3.5 w-4/5 rounded bg-[var(--card-elevated)]" />
        </div>
        <div className="mt-4 flex gap-1.5">
          <div className="h-7 w-20 rounded-full bg-[var(--card-elevated)]" />
          <div className="h-7 w-24 rounded-full bg-[var(--card-elevated)]" />
        </div>
        <div className="mt-5 h-11 w-full rounded-xl bg-[var(--card-elevated)]" />
      </div>
    </div>
  )
}

function CatalogSectionError({ message, onRetry }) {
  return (
    <div
      role="alert"
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:flex-row"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--heading)]">
          <AlertCircle className="h-5 w-5" />
        </span>
        <p className="text-sm text-[var(--muted)]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="organic-primary-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
      >
        <RotateCw className="h-4 w-4" />
        Try Again
      </button>
    </div>
  )
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.36, delay: i * 0.045, ease: [0.22, 1, 0.36, 1] },
  }),
}

const sectionReveal = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
  },
}

function StatusBadge() {
  const status = getLiveSalonStatus()
  const dotColor =
    status.status === 'open'
      ? 'bg-[#B7D4BF] shadow-[0_0_8px_rgba(183,212,191,0.85)]'
      : status.status === 'break'
        ? 'bg-[#E6C9A8]'
        : 'bg-[#D0CCC4]'

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#F8F9F5]/25 bg-[#2A352D]/70 px-3.5 py-1.5 text-xs font-medium text-[#F8F9F5] backdrop-blur-md">
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      <span>{status.label}</span>
      <span className="text-[#F8F9F5]/40">·</span>
      <span className="text-[#EAE5DC]">{status.detail}</span>
    </span>
  )
}

function GulshanMapCard() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--map-bg)]">
      <svg
        viewBox="0 0 560 220"
        className="block h-[200px] w-full sm:h-[220px]"
        role="img"
        aria-label="Stylized map of SharpCut Studio in Gulshan-e-Iqbal Block 13-D, Karachi"
      >
        <rect width="560" height="220" fill="var(--map-bg)" />
        <g stroke="var(--map-grid)" strokeWidth="1.2">
          <path d="M0 40H560M0 90H560M0 140H560M0 185H560" />
          <path d="M70 0V220M150 0V220M240 0V220M330 0V220M420 0V220M500 0V220" />
        </g>
        <g fill="none" strokeLinecap="round">
          <path d="M-10 155 Q 190 120, 570 95" stroke="var(--map-road)" strokeWidth="18" />
          <path
            d="M-10 155 Q 190 120, 570 95"
            stroke="var(--map-road-dash)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path d="M210 -10 L 265 230" stroke="var(--map-road)" strokeWidth="13" />
          <path d="M380 -10 L 345 230" stroke="var(--map-road)" strokeWidth="9" />
        </g>
        <rect
          x="392"
          y="30"
          width="90"
          height="46"
          rx="10"
          fill="var(--map-park)"
          stroke="var(--map-park-stroke)"
          strokeWidth="1.2"
        />
        <circle
          cx="238"
          cy="126"
          r="14"
          fill="var(--map-pin-bg)"
          stroke="#7C9082"
          strokeWidth="2.4"
        />
        <text
          x="156"
          y="174"
          fill="var(--map-label)"
          fontSize="10"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="1.2"
        >
          UNIVERSITY ROAD
        </text>
        <text
          x="404"
          y="57"
          fill="var(--map-label)"
          fontSize="9"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="1"
        >
          BLOCK 13-D
        </text>
        {/* Deep Olive studio pin */}
        <circle cx="305" cy="96" r="28" fill="rgba(124,144,130,0.18)" />
        <circle cx="305" cy="96" r="16" fill="rgba(74,93,78,0.28)" />
        <circle cx="305" cy="96" r="7.5" fill="#4A5D4E" />
        <circle cx="305" cy="96" r="2.8" fill="#F8F9F5" />
        <g transform="translate(324, 72)">
          <rect
            width="132"
            height="36"
            rx="10"
            fill="var(--map-pin-bg)"
            stroke="rgba(74,93,78,0.45)"
            strokeWidth="1.2"
          />
          <text
            x="12"
            y="16"
            fill="var(--text)"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            SharpCut Studio
          </text>
          <text
            x="12"
            y="28"
            fill="var(--muted)"
            fontSize="8.5"
            fontWeight="500"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Near Hassan Square
          </text>
        </g>
        <text
          x="166"
          y="108"
          fill="var(--map-label)"
          fontSize="8.8"
          fontWeight="600"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          Hassan Sq.
        </text>
      </svg>
    </div>
  )
}

export default function HomePage() {
  const todayDay = new Date().getDay()

  const [apiServices, setApiServices] = useState(null)
  const [apiBarbers, setApiBarbers] = useState(null)
  const [servicesFailed, setServicesFailed] = useState(false)
  const [barbersFailed, setBarbersFailed] = useState(false)
  const [catalogReloadKey, setCatalogReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    setApiServices(null)
    setApiBarbers(null)
    setServicesFailed(false)
    setBarbersFailed(false)

    getServices()
      .then((items) => {
        if (active) setApiServices(items)
      })
      .catch(() => {
        if (active) setServicesFailed(true)
      })

    getBarbers()
      .then((items) => {
        if (active) setApiBarbers(items)
      })
      .catch(() => {
        if (active) setBarbersFailed(true)
      })

    return () => {
      active = false
    }
  }, [catalogReloadKey])

  const services = useMemo(() => (apiServices ?? []).map(toDisplayService), [apiServices])
  const barbers = useMemo(() => (apiBarbers ?? []).map(toDisplayBarber), [apiBarbers])
  const servicesLoading = apiServices === null && !servicesFailed
  const barbersLoading = apiBarbers === null && !barbersFailed

  const retryCatalogLoad = () => setCatalogReloadKey((key) => key + 1)

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar />

      <main>
        {/* ===================== HERO ===================== */}
        <section className="relative flex min-h-[100svh] items-end pb-24 pt-28 md:min-h-[820px] md:items-center md:pb-16 md:pt-[108px]">
          <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#2E3930]">
            <img
              src="/images/hero-studio.jpg"
              alt="SharpCut Studio calm organic barbershop interior in Gulshan-e-Iqbal, Karachi"
              className="h-full w-full object-cover object-[72%_center] md:object-center"
            />
            <div className="hero-scrim-mobile absolute inset-0 md:hidden" />
            <div className="hero-scrim-desktop absolute inset-0 hidden md:block" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl">
              <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
                <StatusBadge />
              </motion.div>

              <motion.p
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={1}
                className="mt-6 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.26em] text-[#EAE5DC]"
              >
                <span className="inline-block h-[1.5px] w-7 rounded-full bg-[#9EB6A4]" />
                Gulshan-e-Iqbal · Karachi
              </motion.p>

              <motion.h1
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={2}
                className="font-display mt-3 text-[44px] font-semibold leading-[1.06] tracking-[-0.015em] text-[#F8F9F5] sm:text-6xl lg:text-[72px]"
              >
                SharpCut <span className="italic text-[#C8D6CB]">Studio</span>
              </motion.h1>

              <motion.p
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={3}
                className="mt-5 max-w-md text-[15px] leading-relaxed text-[#EAE5DC] sm:text-base"
              >
                Calm, tailored grooming in the heart of Gulshan. Precision cuts, crisp beard work,
                and relaxing rituals — booked effortlessly with zero waiting.
              </motion.p>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={4}
                className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <Link
                  to="/book"
                  className="btn-shine-once inline-flex items-center justify-center gap-2.5 rounded-full bg-[#4A5D4E] px-7 py-3.5 text-sm font-semibold text-[#F8F9F5] ring-1 ring-[#F8F9F5]/25 shadow-[0_10px_28px_rgba(23,30,25,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#7C9082] active:scale-[0.975] dark:bg-[#9EB6A4] dark:text-[#161E18] dark:ring-0 dark:hover:bg-[#B5CABA]"
                >
                  <Calendar className="h-4 w-4" />
                  Book Appointment
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#services"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#F8F9F5]/35 bg-[#F8F9F5]/10 px-6 py-3.5 text-sm font-medium text-[#F8F9F5] backdrop-blur-md transition-all duration-200 hover:border-[#F8F9F5]/65 hover:bg-[#F8F9F5]/20 active:scale-[0.975]"
                >
                  View Services
                </a>
              </motion.div>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={5}
                className="mt-10 grid max-w-md grid-cols-3 gap-4 rounded-2xl border border-[#F8F9F5]/18 bg-[#2A352D]/60 p-4 backdrop-blur-md sm:p-5"
              >
                <div>
                  <p className="flex items-center gap-1 text-lg font-semibold text-[#F8F9F5] tabular-nums sm:text-xl">
                    4.9
                    <Star className="h-4 w-4 fill-[#C8D6CB] text-[#C8D6CB]" />
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#EAE5DC] sm:text-xs">
                    {salonInfo.review_count}+ reviews
                  </p>
                </div>
                <div className="border-l border-[#F8F9F5]/18 pl-4">
                  <p className="text-lg font-semibold text-[#F8F9F5] tabular-nums sm:text-xl">3</p>
                  <p className="mt-0.5 text-[11px] text-[#EAE5DC] sm:text-xs">Master Barbers</p>
                </div>
                <div className="border-l border-[#F8F9F5]/18 pl-4">
                  <p className="text-lg font-semibold text-[#C8D6CB] tabular-nums sm:text-xl">
                    11–10
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#EAE5DC] sm:text-xs">Open Daily</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ===================== SERVICES (Off-White bg, Soft Beige/White cards) ===================== */}
        <section id="services" className="relative py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={sectionReveal}
              className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--primary)]">
                  Menu &amp; Pricing
                </p>
                <h2 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                  Signature Grooming Services
                </h2>
              </div>
              <p className="max-w-sm text-sm text-[var(--muted)]">
                Clear, honest pricing in PKR. Choose any service below to jump straight into
                booking your preferred barber and time slot.
              </p>
            </motion.div>

            {servicesFailed ? (
              <CatalogSectionError
                message="Services could not be loaded. Please refresh or call the salon."
                onRetry={retryCatalogLoad}
              />
            ) : servicesLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              >
                <span className="sr-only">Loading services…</span>
                {Array.from({ length: SERVICE_SKELETON_COUNT }, (_, idx) => (
                  <ServiceCardSkeleton key={idx} />
                ))}
              </div>
            ) : services.length === 0 ? (
              <p
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
              >
                No services are published right now. Please call the salon for the menu and
                pricing.
              </p>
            ) : (
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {services.map((service, idx) => {
                  const accent = SERVICE_ACCENTS[service.accentKey] || SERVICE_ACCENTS.svc_haircut
                  const IconComp = ICON_MAP[accent.iconName] || Scissors
                  return (
                    <motion.div
                      key={service.id}
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{ duration: 0.3, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                      className="flex"
                    >
                      <Link
                        to={`/book?service=${service.id}`}
                        style={{ boxShadow: 'var(--shadow-card)' }}
                        className={`group relative flex w-full flex-col justify-between rounded-2xl border p-6 transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] active:scale-[0.985] ${
                          service.isPopular
                            ? 'border-[var(--accent-border)] bg-[var(--card-elevated)]'
                            : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--heading)] transition-colors duration-200 group-hover:bg-[var(--accent)] group-hover:text-[var(--on-accent)]">
                              <IconComp className="h-5 w-5" />
                            </span>

                            <div className="flex flex-col items-end gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                                  service.isPopular
                                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                                    : 'border border-[var(--border)] bg-[var(--card-muted)] text-[var(--muted)]'
                                }`}
                              >
                                {service.isPopular ? 'Most Popular' : service.category}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] tabular-nums">
                                <Clock className="h-3.5 w-3.5 text-[var(--primary)]" />
                                {service.durationMinutes} min
                              </span>
                            </div>
                          </div>

                          <h3 className="font-display mt-5 text-2xl font-semibold text-[var(--heading)]">
                            {service.name}
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                            {service.description}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
                          <span className="text-xl font-bold text-[var(--accent-text)] tabular-nums">
                            {formatPrice(service.price)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--heading)] transition-colors group-hover:text-[var(--primary)]">
                            Book Slot
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* ===================== BARBERS (Soft Beige alternating band) ===================== */}
        <section
          id="barbers"
          className="relative border-y border-[var(--border)] bg-[var(--bg-alt)] py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={sectionReveal}
              className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--primary)]">
                  The Craftsmen
                </p>
                <h2 className="font-display mt-2 text-3xl font-semibold text-[var(--heading)] sm:text-4xl">
                  Meet Our Barbers
                </h2>
              </div>
              <p className="max-w-sm text-sm text-[var(--muted)]">
                Book with your regular barber — or pick{' '}
                <span className="font-semibold text-[var(--text)]">Any Barber</span> for the
                earliest open chair.
              </p>
            </motion.div>

            {barbersFailed ? (
              <CatalogSectionError
                message="Barbers could not be loaded. Please refresh or call the salon."
                onRetry={retryCatalogLoad}
              />
            ) : barbersLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-10 grid gap-6 md:grid-cols-3"
              >
                <span className="sr-only">Loading barbers…</span>
                {Array.from({ length: BARBER_SKELETON_COUNT }, (_, idx) => (
                  <BarberCardSkeleton key={idx} />
                ))}
              </div>
            ) : barbers.length === 0 ? (
              <p
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
              >
                No barbers are available right now.
              </p>
            ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {barbers.map((barber, idx) => {
                const initStyle = BARBER_INITIAL_STYLE[barber.accentKey] || BARBER_INITIAL_STYLE.brb_ahmed
                return (
                  <motion.article
                    key={barber.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.14 }}
                    transition={{ duration: 0.34, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    style={{ boxShadow: 'var(--shadow-card)' }}
                    className="group overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] active:scale-[0.988]"
                  >
                    <div className="relative aspect-[4/4] overflow-hidden bg-[#313B34]">
                      <img
                        src={barber.photoUrl}
                        alt={`${barber.name}, ${barber.title} at SharpCut Studio`}
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#263028]/65 via-transparent to-transparent" />
                      <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                        {barber.experienceYears !== null && (
                          <span className="rounded-full bg-[#F8F9F5]/92 px-3 py-1 text-[11px] font-semibold text-[#2C221E] backdrop-blur-md">
                            {barber.experienceYears} yrs exp
                          </span>
                        )}
                        {barber.rating !== null && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#2C221E]/75 px-2.5 py-1 text-[11px] font-semibold text-[#F8F9F5] tabular-nums backdrop-blur-md">
                            <Star className="h-3 w-3 fill-[#C8D6CB] text-[#C8D6CB]" />
                            {barber.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="relative px-6 pb-6 pt-0">
                      <div className="-mt-6 mb-3 flex items-end justify-between">
                        <span
                          className={`flex h-12 w-12 items-center justify-center rounded-full border-4 border-[var(--card)] text-base font-bold shadow-sm ${initStyle}`}
                        >
                          {barber.name[0]}
                        </span>
                        <span className="pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                          {barber.title}
                        </span>
                      </div>

                      <h3 className="font-display text-2xl font-semibold text-[var(--heading)]">
                        {barber.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                        {barber.bio}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {barber.specialties.map((spec) => (
                          <span
                            key={spec}
                            className="rounded-full border border-[var(--border)] bg-[var(--card-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>

                      <Link
                        to={`/book?barber=${barber.id}`}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--primary-border)] bg-transparent px-4 py-2.5 text-sm font-semibold text-[var(--heading)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] active:scale-[0.975]"
                      >
                        Book with {barber.name}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </motion.article>
                )
              })}
            </div>
            )}
          </div>
        </section>

        {/* ===================== HOURS & LOCATION ===================== */}
        <section id="hours" className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.12 }}
              variants={sectionReveal}
              className="grid gap-6 lg:grid-cols-12"
            >
              {/* Working Hours */}
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                      Studio Timings
                    </p>
                    <h2 className="font-display mt-1.5 text-2xl font-semibold text-[var(--heading)] sm:text-3xl">
                      Opening Hours
                    </h2>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--heading)]">
                    <Clock className="h-5 w-5" />
                  </span>
                </div>

                <ul className="mt-6 divide-y divide-[var(--border)]">
                  {workingHours.map((day) => {
                    const isToday = day.day_of_week === todayDay
                    const isFriday = day.day_of_week === 5
                    return (
                      <li
                        key={day.id}
                        className={`flex flex-col gap-0.5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
                          isToday ? 'font-semibold text-[var(--text)]' : 'text-[var(--muted)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className={isToday ? 'text-[var(--heading)]' : 'text-[var(--text-secondary)] font-medium'}>
                            {day.day_name}
                          </span>
                          {isToday && (
                            <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--on-accent)]">
                              Today
                            </span>
                          )}
                        </span>
                        <div className="flex flex-col sm:items-end">
                          <span className="font-medium text-[var(--text)] tabular-nums">
                            {formatTime12h(day.open_time)} – {formatTime12h(day.close_time)}
                          </span>
                          {isFriday && (
                            <span className="text-[11px] font-medium text-[var(--primary)]">
                              Closed 1:00 PM – 3:00 PM (Jummah)
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>

              {/* Location Card */}
              <div
                id="location"
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 lg:col-span-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--primary)]">
                        Find The Lounge
                      </p>
                      <h2 className="font-display mt-1.5 text-2xl font-semibold text-[var(--heading)] sm:text-3xl">
                        Gulshan-e-Iqbal, Karachi
                      </h2>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--heading)]">
                      <MapPin className="h-5 w-5" />
                    </span>
                  </div>

                  <div className="mt-6">
                    <GulshanMapCard />
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--heading)]">
                        Address
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
                        {salonInfo.address_line_1}
                        <br />
                        {salonInfo.address_line_2}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--heading)]">
                        Contact
                      </p>
                      <a
                        href={`tel:${salonInfo.phone.replaceAll(' ', '')}`}
                        className="mt-1.5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--text)] transition-colors hover:text-[var(--primary)]"
                      >
                        <Phone className="h-4 w-4 text-[var(--primary)]" />
                        {salonInfo.phone}
                      </a>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        Walk-ins welcome · Priority by booking
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Link
                    to="/book"
                    className="organic-primary-btn inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold hover:-translate-y-0.5"
                  >
                    <Calendar className="h-4 w-4" />
                    Reserve Your Chair
                  </Link>
                  <a
                    href={salonInfo.map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--primary-border)] bg-transparent px-5 py-3.5 text-sm font-semibold text-[var(--heading)] transition-all duration-200 hover:bg-[var(--primary-soft)] active:scale-[0.975]"
                  >
                    Get Directions
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Mobile Sticky Bottom Book CTA */}
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.34, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--sticky-bar-bg)] px-4 py-3 backdrop-blur-xl md:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              Starting from
            </p>
            <p className="text-base font-bold text-[var(--accent-text)] tabular-nums">
              Rs 400
            </p>
          </div>
          <Link
            to="/book"
            className="organic-primary-btn inline-flex max-w-[230px] flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
          >
            <Calendar className="h-4 w-4" />
            Book Appointment
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
