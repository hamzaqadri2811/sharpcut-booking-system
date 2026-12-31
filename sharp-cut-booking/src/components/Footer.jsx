import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock, Instagram, MapPin, Phone, ShieldCheck } from 'lucide-react'
import LogoMark from './LogoMark'
import { salonInfo } from '../data/salonData'

export default function Footer() {
  return (
    <footer className="relative border-t border-[var(--footer-border)] bg-[var(--footer-bg)] pb-28 pt-16 text-[var(--footer-text)] md:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Editorial Wordmark Callout */}
        <div className="flex flex-col items-start justify-between gap-6 border-b border-[#B08D4C]/25 pb-12 md:flex-row md:items-end">
          <div>
            <LogoMark onDark />
            <p className="font-display mt-5 max-w-md text-2xl font-normal leading-snug text-[#FBF7EE] sm:text-3xl">
              Unhurried cuts, <span className="italic text-[#C9A762]">warm towels</span>, and quiet
              craftsmanship in Gulshan.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 rounded-full border border-[#C9A762]/55 bg-[#556B2F] px-6 py-3 text-sm font-semibold text-[#FBF7EE] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#35451F] active:scale-[0.97]"
          >
            Book your chair
            <ArrowUpRight className="h-4 w-4 text-[#E3DAC8]" />
          </Link>
        </div>

        <div className="grid gap-10 py-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="max-w-sm text-sm leading-relaxed text-[var(--footer-muted)]">
              {salonInfo.description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a
                href={`tel:${salonInfo.phone.replaceAll(' ', '')}`}
                className="inline-flex items-center gap-2 rounded-full border border-[#B08D4C]/35 bg-[#FBF7EE]/6 px-4 py-2 text-xs font-medium text-[#FBF7EE] transition-colors hover:bg-[#FBF7EE]/14"
              >
                <Phone className="h-3.5 w-3.5 text-[#C9A762]" />
                {salonInfo.phone}
              </a>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B08D4C]/35 bg-[#FBF7EE]/6 px-4 py-2 text-xs font-medium text-[var(--footer-muted)]">
                <Instagram className="h-3.5 w-3.5 text-[#C9A762]" />
                {salonInfo.instagram}
              </span>
            </div>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A762]">
              Visit The Lounge
            </h3>
            <div className="mt-4 space-y-3.5 text-sm text-[var(--footer-muted)]">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A762]" />
                <span>
                  {salonInfo.address_line_1}
                  <br />
                  {salonInfo.address_line_2}
                </span>
              </p>
              <p className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A762]" />
                <span>
                  Daily: 11:00 AM – 10:00 PM
                  <br />
                  <span className="text-[#FBF7EE]">Friday Break: 1:00 PM – 3:00 PM</span>
                </span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A762]">
              Directory
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--footer-muted)]">
              <li>
                <a href="/#services" className="transition-colors hover:text-[#FBF7EE]">
                  Services &amp; Pricing
                </a>
              </li>
              <li>
                <a href="/#barbers" className="transition-colors hover:text-[#FBF7EE]">
                  Our Barbers
                </a>
              </li>
              <li>
                <a href="/#gallery" className="transition-colors hover:text-[#FBF7EE]">
                  Lookbook &amp; Lounge
                </a>
              </li>
              <li>
                <Link to="/book" className="transition-colors hover:text-[#FBF7EE]">
                  Book Appointment
                </Link>
              </li>
              <li>
                <Link to="/my-booking" className="transition-colors hover:text-[#FBF7EE]">
                  My Booking
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#FBF7EE]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C9A762]" />
                  Admin Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 border-t border-[#B08D4C]/20 pt-6 text-xs text-[var(--footer-muted)]/85 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SharpCut Studio · Gulshan-e-Iqbal, Karachi.</p>
          <p>Appointments managed directly with the studio.</p>
        </div>
      </div>
    </footer>
  )
}
