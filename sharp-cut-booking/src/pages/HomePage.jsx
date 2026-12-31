import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Droplets,
  ExternalLink,
  Feather,
  MapPin,
  Palette,
  Phone,
  Quote,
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
  galleryItems,
  marqueeItems,
  salonInfo,
  services as serviceProfiles,
  testimonials,
  workingHours,
} from '../data/salonData'
import { formatPrice, formatTime12h, getLiveSalonStatus } from '../utils/slots'
import { BARBER_INITIAL_STYLE, SERVICE_ACCENTS } from '../utils/visualAccents'

const ICON_MAP = { Scissors, Feather, Sparkles, Droplets, Palette, Wind }

const SERVICE_SKELETON_COUNT = 5
const BARBER_SKELETON_COUNT = 3
const FALLBACK_SERVICE_DESCRIPTION =
  'Tailored grooming by our chair team — ask at the studio for full details.'
const FALLBACK_SERVICE_IMAGE = '/images/tools-flatlay.jpg'
const FALLBACK_BARBER_BIO =
  'A craftsman of the SharpCut chair team, dedicated to calm, unhurried grooming.'
const FALLBACK_BARBER_IMAGE = '/images/barber-ahmed.jpg'

function findProfileByName(profiles, name) {
  const needle = name?.trim().toLowerCase()
  return profiles.find((profile) => profile.name.toLowerCase() === needle) || null
}

function toDisplayService(apiService) {
  const profile = findProfileByName(serviceProfiles, apiService.name)
  const accent = (profile?.id && SERVICE_ACCENTS[profile.id]) || null
  return {
    id: apiService.id,
    name: apiService.name,
    price: apiService.price,
    durationMinutes: apiService.durationMinutes,
    category: profile?.category ?? 'Service',
    description: profile?.description ?? FALLBACK_SERVICE_DESCRIPTION,
    isPopular: Boolean(profile?.is_popular),
    accentKey: profile?.id ?? null,
    imageUrl: accent?.imageUrl ?? FALLBACK_SERVICE_IMAGE,
    imageAlt: accent?.imageAlt ?? apiService.name,
  }
}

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

const sectionReveal = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
}

const heroLineReveal = {
  hidden: { y: '108%', opacity: 0 },
  visible: (i = 0) => ({
    y: '0%',
    opacity: 1,
    transition: {
      duration: 0.72,
      delay: 0.14 + i * 0.12,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
}

const heroFade = {
  hidden: { opacity: 0, y: 16 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
  }),
}

function StatusBadge() {
  const status = getLiveSalonStatus()
  const dotColor =
    status.status === 'open'
      ? 'bg-[#A9BF79] shadow-[0_0_10px_rgba(169,191,121,0.85)]'
      : status.status === 'break'
        ? 'bg-[#C9A762]'
        : 'bg-[#C5BDAD]'

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#FBF7EE]/25 bg-[#1E2219]/75 px-4 py-1.5 text-xs font-medium text-[#FBF7EE] backdrop-blur-md">
      <span className={`h-2 w-2 rounded-full ${dotColor}`} />
      <span>{status.label}</span>
      <span className="text-[#C9A762]">·</span>
      <span className="text-[#DFD7C8]">{status.detail}</span>
    </span>
  )
}

function ServiceRowSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col gap-5 py-7 sm:flex-row sm:items-center"
    >
      <div className="h-28 w-full shrink-0 rounded-2xl bg-[var(--card-elevated)] sm:h-24 sm:w-32" />
      <div className="flex-1 space-y-2.5">
        <div className="h-4 w-24 rounded-full bg-[var(--card-elevated)]" />
        <div className="h-7 w-48 rounded-lg bg-[var(--card-elevated)]" />
        <div className="h-4 w-full max-w-md rounded bg-[var(--card-elevated)]" />
      </div>
      <div className="flex items-center gap-4 sm:flex-col sm:items-end">
        <div className="h-7 w-24 rounded-lg bg-[var(--card-elevated)]" />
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
      <div className="aspect-[4/5] w-full bg-[var(--card-elevated)]" />
      <div className="space-y-3 p-6">
        <div className="h-7 w-2/5 rounded-lg bg-[var(--card-elevated)]" />
        <div className="h-3.5 w-full rounded bg-[var(--card-elevated)]" />
        <div className="h-3.5 w-4/5 rounded bg-[var(--card-elevated)]" />
        <div className="mt-4 h-11 w-full rounded-full bg-[var(--card-elevated)]" />
      </div>
    </div>
  )
}

function CatalogSectionError({ title, message, onRetry }) {
  return (
    <motion.div
      role="alert"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ boxShadow: 'var(--shadow-card)' }}
      className="mt-10 flex flex-col items-start justify-between gap-6 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-7 sm:flex-row sm:items-center sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] text-[var(--brass)]">
          <AlertCircle className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-display text-xl font-semibold text-[var(--heading)]">{title}</h3>
          <p className="mt-1 max-w-lg text-sm leading-relaxed text-[var(--muted)]">{message}</p>
          <a
            href={`tel:${salonInfo.phone.replaceAll(' ', '')}`}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] underline decoration-[var(--brass-line)] underline-offset-4 hover:text-[var(--accent-text)]"
          >
            <Phone className="h-3.5 w-3.5" />
            Call the studio: {salonInfo.phone}
          </a>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="olive-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold"
      >
        <RotateCw className="h-4 w-4" />
        Try again
      </button>
    </motion.div>
  )
}

function GulshanMapCard() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--map-bg)]">
      <svg
        viewBox="0 0 560 220"
        className="block h-[200px] w-full sm:h-[225px]"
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
          stroke="#B08D4C"
          strokeWidth="2.4"
        />
        <text
          x="152"
          y="174"
          fill="var(--map-label)"
          fontSize="10"
          fontWeight="600"
          fontFamily="Inter, sans-serif"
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
          fontFamily="Inter, sans-serif"
          letterSpacing="1"
        >
          BLOCK 13-D
        </text>
        <circle cx="305" cy="96" r="28" fill="rgba(176,141,76,0.18)" />
        <circle cx="305" cy="96" r="16" fill="rgba(85,107,47,0.28)" />
        <circle cx="305" cy="96" r="7.5" fill="#556B2F" />
        <circle cx="305" cy="96" r="2.8" fill="#FBF7EE" />
        <g transform="translate(324, 72)">
          <rect
            width="136"
            height="38"
            rx="12"
            fill="var(--map-pin-bg)"
            stroke="rgba(176,141,76,0.65)"
            strokeWidth="1.2"
          />
          <text
            x="12"
            y="17"
            fill="var(--text)"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="Inter, sans-serif"
          >
            SharpCut Studio
          </text>
          <text
            x="12"
            y="29"
            fill="var(--muted)"
            fontSize="8.5"
            fontWeight="500"
            fontFamily="Inter, sans-serif"
          >
            Near Hassan Square
          </text>
        </g>
        <text
          x="164"
          y="108"
          fill="var(--map-label)"
          fontSize="8.8"
          fontWeight="600"
          fontFamily="Inter, sans-serif"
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

  const duplicatedMarquee = [...marqueeItems, ...marqueeItems]

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar transparentOnTop />

      <main>
        {/* ===================== HERO ===================== */}
        <section className="relative flex min-h-[100svh] items-end overflow-hidden pb-24 pt-28 md:items-center md:pb-16 md:pt-[104px]">
          <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#1E2219]">
            <motion.img
              initial={{ scale: 1.07, opacity: 0.86 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
              src="/images/hero-barber.jpg"
              alt="Master barber crafting a precision scissor haircut inside SharpCut Studio"
              className="h-full w-full object-cover object-[66%_22%] md:object-[62%_center]"
            />
            <div className="hero-scrim-mobile absolute inset-0 md:hidden" />
            <div className="hero-scrim-desktop absolute inset-0 hidden md:block" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <motion.div initial="hidden" animate="visible" variants={heroFade} custom={0.05}>
                <StatusBadge />
              </motion.div>

              <motion.p
                initial="hidden"
                animate="visible"
                variants={heroFade}
                custom={0.14}
                className="mt-7 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#E6DFCE]"
              >
                <span className="inline-block h-px w-8 bg-[#C9A762]" />
                Gulshan-e-Iqbal · Karachi
              </motion.p>

              <h1 className="font-display mt-4 text-[46px] font-normal leading-[1.03] tracking-[-0.02em] text-[#FBF7EE] sm:text-6xl lg:text-[78px]">
                <span className="block overflow-hidden pb-1">
                  <motion.span
                    className="block"
                    initial="hidden"
                    animate="visible"
                    variants={heroLineReveal}
                    custom={0}
                  >
                    Tailored cuts,
                  </motion.span>
                </span>
                <span className="block overflow-hidden pb-2">
                  <motion.span
                    className="block italic text-[#C9A762]"
                    initial="hidden"
                    animate="visible"
                    variants={heroLineReveal}
                    custom={1}
                  >
                    unhurried craft.
                  </motion.span>
                </span>
              </h1>

              <motion.p
                initial="hidden"
                animate="visible"
                variants={heroFade}
                custom={0.44}
                className="mt-5 max-w-md text-[15px] leading-relaxed text-[#E9E2D3] sm:text-base"
              >
                A calm men’s grooming lounge built around sharp fades, sculpted beards, warm
                towels, and zero waiting at the chair.
              </motion.p>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={heroFade}
                custom={0.56}
                className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <Link
                  to="/book"
                  className="btn-shine-once inline-flex items-center justify-center gap-2.5 rounded-full border border-[#C9A762]/50 bg-[#556B2F] px-8 py-4 text-sm font-semibold text-[#FBF7EE] shadow-[0_14px_34px_rgba(20,23,17,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#35451F] active:scale-[0.975]"
                >
                  <Calendar className="h-4 w-4" />
                  Book your chair
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#services"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[#FBF7EE]/35 bg-[#FBF7EE]/10 px-7 py-4 text-sm font-medium text-[#FBF7EE] backdrop-blur-md transition-all duration-200 hover:border-[#C9A762]/70 hover:bg-[#FBF7EE]/18 active:scale-[0.975]"
                >
                  Explore menu
                </a>
              </motion.div>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={heroFade}
                custom={0.68}
                className="mt-11 grid max-w-md grid-cols-3 gap-4 rounded-3xl border border-[#C9A762]/30 bg-[#1E2219]/65 px-5 py-4 backdrop-blur-md"
              >
                <div>
                  <p className="font-display flex items-center gap-1.5 text-xl font-medium text-[#FBF7EE] tabular-nums">
                    4.9
                    <Star className="h-3.5 w-3.5 fill-[#C9A762] text-[#C9A762]" />
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#D8D0C0]">{salonInfo.review_count}+ reviews</p>
                </div>
                <div className="border-l border-[#C9A762]/25 pl-4">
                  <p className="font-display text-xl font-medium text-[#FBF7EE] tabular-nums">3</p>
                  <p className="mt-0.5 text-[11px] text-[#D8D0C0]">Master barbers</p>
                </div>
                <div className="border-l border-[#C9A762]/25 pl-4">
                  <p className="font-display text-xl font-medium text-[#C9A762] tabular-nums">
                    11–10
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#D8D0C0]">Open daily</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ===================== CONTINUOUS MARQUEE STRIP ===================== */}
        <section
          aria-label="Studio highlights"
          className="marquee-wrap relative overflow-hidden border-y border-[#B08D4C]/35 bg-[#35451F] py-4 text-[#FBF7EE] dark:bg-[#1E2417]"
        >
          <div className="marquee-track items-center gap-10">
            {duplicatedMarquee.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="flex items-center gap-10 whitespace-nowrap font-display text-sm tracking-[0.04em] sm:text-[15px]"
              >
                <span className={idx % 2 === 1 ? 'italic text-[#E3DAC8]' : 'text-[#FBF7EE]'}>
                  {item}
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#C9A762]" aria-hidden="true" />
              </span>
            ))}
          </div>
        </section>

        {/* ===================== SERVICES — EDITORIAL ROWS ===================== */}
        <section id="services" className="relative py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={sectionReveal}
              className="flex flex-col items-start justify-between gap-5 pb-10 sm:flex-row sm:items-end"
            >
              <div>
                <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                  <span className="h-px w-6 bg-[var(--brass)]" />
                  Menu &amp; Pricing
                </p>
                <h2 className="font-display mt-3 text-3xl font-normal leading-tight text-[var(--heading)] sm:text-5xl">
                  Signature <span className="italic text-[var(--primary)]">grooming</span> menu
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-[var(--muted)]">
                Honest PKR pricing with every cut finished by hand. Select a service below to
                continue directly into chair booking.
              </p>
            </motion.div>

            <div className="brass-rule" />

            {servicesFailed ? (
              <CatalogSectionError
                title="Live menu is temporarily unavailable"
                message="Our booking service is taking a short pause (503). Please retry in a moment or call the studio directly to reserve your chair."
                onRetry={retryCatalogLoad}
              />
            ) : servicesLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="divide-y divide-[var(--brass-line)]"
              >
                <span className="sr-only">Loading services…</span>
                {Array.from({ length: SERVICE_SKELETON_COUNT }, (_, idx) => (
                  <ServiceRowSkeleton key={idx} />
                ))}
              </div>
            ) : services.length === 0 ? (
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="mt-10 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-8 text-center"
              >
                <Scissors className="mx-auto h-7 w-7 text-[var(--brass)]" />
                <p className="font-display mt-3 text-xl text-[var(--heading)]">
                  No services published yet
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Please check back shortly or call {salonInfo.phone} for current menu pricing.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--brass-line)]">
                {services.map((service, idx) => {
                  const accent = SERVICE_ACCENTS[service.accentKey] || SERVICE_ACCENTS.svc_haircut
                  const IconComp = ICON_MAP[accent.iconName] || Scissors
                  return (
                    <motion.div
                      key={service.id}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.12 }}
                      transition={{ duration: 0.42, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Link
                        to={`/book?service=${service.id}`}
                        className="group -mx-3 flex flex-col gap-5 rounded-3xl px-3 py-7 transition-all duration-300 hover:bg-[var(--card)] hover:shadow-[var(--shadow-card)] sm:-mx-5 sm:flex-row sm:items-center sm:gap-7 sm:px-5"
                      >
                        <div className="relative h-44 w-full shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)] sm:h-28 sm:w-40">
                          <img
                            src={service.imageUrl}
                            alt={service.imageAlt}
                            className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                          />
                          {service.isPopular && (
                            <span className="absolute left-2.5 top-2.5 rounded-full bg-[#35451F] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FBF7EE]">
                              Popular
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                              <IconComp className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brass)]">
                              {service.category}
                            </span>
                            <span className="text-[var(--subtle)]">·</span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--muted)] tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[var(--primary)]" />
                              {service.durationMinutes} min
                            </span>
                          </div>

                          <h3 className="font-display mt-2.5 text-2xl font-medium text-[var(--heading)] transition-colors group-hover:text-[var(--primary)] sm:text-[28px]">
                            {service.name}
                          </h3>
                          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
                            {service.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] pt-4 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                          <span className="font-display text-2xl font-medium text-[var(--accent-text)] tabular-nums sm:text-[26px]">
                            {formatPrice(service.price)}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brass-line)] px-4 py-1.5 text-xs font-semibold text-[var(--heading)] transition-all duration-200 group-hover:border-[var(--primary)] group-hover:bg-[var(--primary)] group-hover:text-[var(--on-primary)]">
                            Book
                            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </span>
                        </div>
                      </Link>
                    </motion.div>
                  )
                })}
              </div>
            )}

            <div className="brass-rule mt-2" />
          </div>
        </section>

        {/* ===================== CRAFT & ATMOSPHERE SPLIT ===================== */}
        <section className="relative border-y border-[var(--brass-line)] bg-[var(--bg-alt)] py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              variants={sectionReveal}
              className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12"
            >
              <div className="lg:col-span-5">
                <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                  <span className="h-px w-6 bg-[var(--brass)]" />
                  The Lounge
                </p>
                <h2 className="font-display mt-3 text-3xl font-normal leading-tight text-[var(--heading)] sm:text-5xl">
                  Built for <span className="italic text-[var(--primary)]">quiet</span> precision
                </h2>
                <p className="mt-5 text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
                  Sunlight across limewash plaster, arched brass mirrors, warm cedar oil, and
                  sanitized Japanese steel before every appointment. No shouting, no rush — just
                  good barbering.
                </p>

                <div className="brass-rule-left my-7" />

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <p className="font-display text-3xl font-medium text-[var(--accent-text)] tabular-nums">
                      30<span className="text-lg italic text-[var(--brass)]"> min</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                      Dedicated slot pacing so every fade finishes cleanly.
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-medium text-[var(--accent-text)] tabular-nums">
                      100<span className="text-lg italic text-[var(--brass)]">%</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                      Fresh blade, warm linen towel, and disinfected tools.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid items-start gap-5 sm:grid-cols-12 lg:col-span-7">
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="group overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] sm:col-span-7"
                >
                  <div className="aspect-[4/3] overflow-hidden sm:aspect-[4/4]">
                    <img
                      src="/images/shop-interior.jpg"
                      alt="Interior of SharpCut Studio with arched brass mirrors and cream leather barber chairs"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                </motion.div>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="group overflow-hidden rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] sm:col-span-5 sm:mt-10"
                >
                  <div className="aspect-[4/3] overflow-hidden sm:aspect-[3/4]">
                    <img
                      src="/images/tools-flatlay.jpg"
                      alt="Flat-lay of brass clippers, straight razor, Japanese shears, and olive linen towel"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ===================== BARBERS — PORTRAIT CARDS ===================== */}
        <section id="barbers" className="relative py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={sectionReveal}
              className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end"
            >
              <div>
                <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                  <span className="h-px w-6 bg-[var(--brass)]" />
                  The Craftsmen
                </p>
                <h2 className="font-display mt-3 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                  Meet our <span className="italic text-[var(--primary)]">barbers</span>
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-[var(--muted)]">
                Book with your regular barber, or choose{' '}
                <span className="font-semibold text-[var(--text)]">Any Barber</span> for the
                earliest open chair.
              </p>
            </motion.div>

            {barbersFailed ? (
              <CatalogSectionError
                title="Barber roster is temporarily unavailable"
                message="We could not fetch live chair availability right now (503). Please try again shortly or reach us by phone."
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
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="mt-10 rounded-3xl border border-[var(--brass-line)] bg-[var(--card)] p-8 text-center"
              >
                <p className="font-display text-xl text-[var(--heading)]">
                  No barbers available right now
                </p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Please check back soon or call {salonInfo.phone}.
                </p>
              </div>
            ) : (
              <div className="mt-12 grid gap-7 md:grid-cols-3">
                {barbers.map((barber, idx) => {
                  const initStyle =
                    BARBER_INITIAL_STYLE[barber.accentKey] || BARBER_INITIAL_STYLE.brb_ahmed
                  return (
                    <motion.article
                      key={barber.id}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.14 }}
                      transition={{ duration: 0.48, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                      whileHover={{ y: -6 }}
                      style={{ boxShadow: 'var(--shadow-card)' }}
                      className="group overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden bg-[#22201C]">
                        <img
                          src={barber.photoUrl}
                          alt={`${barber.name}, ${barber.title} at SharpCut Studio`}
                          className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1E2219]/75 via-transparent to-transparent" />
                        <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                          {barber.experienceYears !== null && (
                            <span className="rounded-full border border-[#FBF7EE]/30 bg-[#1E2219]/70 px-3 py-1 text-[11px] font-medium text-[#FBF7EE] backdrop-blur-md">
                              {barber.experienceYears} yrs craft
                            </span>
                          )}
                          {barber.rating !== null && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#C9A762]/40 bg-[#1E2219]/75 px-2.5 py-1 text-[11px] font-semibold text-[#FBF7EE] tabular-nums backdrop-blur-md">
                              <Star className="h-3 w-3 fill-[#C9A762] text-[#C9A762]" />
                              {barber.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="relative px-6 pb-6 pt-0">
                        <div className="-mt-6 mb-3 flex items-end justify-between">
                          <span
                            className={`flex h-12 w-12 items-center justify-center rounded-full border-4 border-[var(--card)] font-display text-lg font-semibold shadow-sm ${initStyle}`}
                          >
                            {barber.name[0]}
                          </span>
                          <span className="pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brass)]">
                            {barber.title}
                          </span>
                        </div>

                        <h3 className="font-display text-2xl font-medium text-[var(--heading)]">
                          {barber.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                          {barber.bio}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {barber.specialties.map((spec) => (
                            <span
                              key={spec}
                              className="rounded-full border border-[var(--brass-line)] bg-[var(--card-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>

                        <Link
                          to={`/book?barber=${barber.id}`}
                          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--primary-border)] bg-transparent px-4 py-3 text-sm font-semibold text-[var(--heading)] transition-all duration-200 hover:border-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--on-primary)] active:scale-[0.975]"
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

        {/* ===================== GALLERY STRIP ===================== */}
        <section
          id="gallery"
          className="relative border-y border-[var(--brass-line)] bg-[var(--bg-alt)] py-20 sm:py-24"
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
                <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                  <span className="h-px w-6 bg-[var(--brass)]" />
                  Lookbook
                </p>
                <h2 className="font-display mt-3 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                  From the <span className="italic text-[var(--primary)]">chair</span>
                </h2>
              </div>
              <p className="text-sm text-[var(--muted)]">{salonInfo.instagram}</p>
            </motion.div>

            <div className="no-scrollbar -mx-4 mt-10 flex gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
              {galleryItems.map((item, idx) => (
                <motion.figure
                  key={item.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="group relative w-[78vw] shrink-0 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] sm:w-auto"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={item.src}
                      alt={item.alt}
                      className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                  <figcaption className="flex items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-display text-lg font-medium text-[var(--heading)]">
                        {item.caption}
                      </p>
                      <p className="text-xs text-[var(--muted)]">{item.detail}</p>
                    </div>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brass)]" />
                  </figcaption>
                </motion.figure>
              ))}
            </div>
          </div>
        </section>

        {/* ===================== TESTIMONIALS ===================== */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={sectionReveal}
              className="text-center"
            >
              <p className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--brass)]">
                <span className="h-px w-6 bg-[var(--brass)]" />
                Client Notes
                <span className="h-px w-6 bg-[var(--brass)]" />
              </p>
              <h2 className="font-display mt-3 text-3xl font-normal text-[var(--heading)] sm:text-5xl">
                Words from the <span className="italic text-[var(--primary)]">regulars</span>
              </h2>
            </motion.div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {testimonials.map((t, idx) => (
                <motion.blockquote
                  key={t.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.14 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  style={{ boxShadow: 'var(--shadow-card)' }}
                  className="flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <Quote className="h-6 w-6 text-[var(--brass)]" />
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: t.rating }).map((_, starIdx) => (
                          <Star
                            key={starIdx}
                            className="h-3.5 w-3.5 fill-[var(--brass)] text-[var(--brass)]"
                          />
                        ))}
                      </div>
                    </div>
                    <p className="font-display mt-5 text-lg font-normal leading-relaxed text-[var(--text)]">
                      “{t.quote}”
                    </p>
                  </div>
                  <footer className="mt-6 border-t border-[var(--brass-line)] pt-4">
                    <p className="text-sm font-semibold text-[var(--heading)]">{t.author}</p>
                    <p className="text-xs text-[var(--muted)]">{t.role}</p>
                  </footer>
                </motion.blockquote>
              ))}
            </div>
          </div>
        </section>

        {/* ===================== HOURS & LOCATION ===================== */}
        <section id="hours" className="pb-24 pt-6 sm:pb-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.12 }}
              variants={sectionReveal}
              className="grid gap-6 lg:grid-cols-12"
            >
              <div
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--brass)]">
                      Studio Timings
                    </p>
                    <h2 className="font-display mt-1.5 text-2xl font-normal text-[var(--heading)] sm:text-3xl">
                      Opening <span className="italic text-[var(--primary)]">hours</span>
                    </h2>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--primary-soft)] text-[var(--primary)]">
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
                          <span
                            className={
                              isToday
                                ? 'text-[var(--heading)]'
                                : 'font-medium text-[var(--text-secondary)]'
                            }
                          >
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
                            <span className="text-[11px] font-medium text-[var(--brass)]">
                              Break 1:00 PM – 3:00 PM (Jummah)
                            </span>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div
                id="location"
                style={{ boxShadow: 'var(--shadow-card)' }}
                className="flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8 lg:col-span-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--brass)]">
                        Find The Lounge
                      </p>
                      <h2 className="font-display mt-1.5 text-2xl font-normal text-[var(--heading)] sm:text-3xl">
                        Gulshan-e-Iqbal, <span className="italic text-[var(--primary)]">Karachi</span>
                      </h2>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--brass-line)] bg-[var(--primary-soft)] text-[var(--primary)]">
                      <MapPin className="h-5 w-5" />
                    </span>
                  </div>

                  <div className="mt-6">
                    <GulshanMapCard />
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brass)]">
                        Address
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
                        {salonInfo.address_line_1}
                        <br />
                        {salonInfo.address_line_2}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-elevated)] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brass)]">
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
                    className="olive-btn inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold hover:-translate-y-0.5"
                  >
                    <Calendar className="h-4 w-4" />
                    Book your chair
                  </Link>
                  <a
                    href={salonInfo.map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--brass-line)] bg-transparent px-6 py-3.5 text-sm font-semibold text-[var(--heading)] transition-all duration-200 hover:bg-[var(--primary-soft)] active:scale-[0.975]"
                  >
                    Get directions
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
        transition={{ duration: 0.36, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--brass-line)] bg-[var(--sticky-bar-bg)] px-4 py-3 backdrop-blur-xl md:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brass)]">
              SharpCut Studio
            </p>
            <p className="font-display text-sm font-medium text-[var(--heading)]">
              Gulshan-e-Iqbal
            </p>
          </div>
          <Link
            to="/book"
            className="olive-btn inline-flex max-w-[215px] flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
          >
            <Calendar className="h-4 w-4" />
            Book your chair
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
