import { Link } from 'react-router-dom'
import { Clock, Instagram, MapPin, Phone, ShieldCheck } from 'lucide-react'
import LogoMark from './LogoMark'
import { salonInfo } from '../data/salonData'

export default function Footer() {
  return (
    <footer className="border-t border-[var(--footer-border)] bg-[var(--footer-bg)] pb-28 pt-14 text-[var(--footer-text)] md:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <LogoMark onDark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--footer-muted)]">
              {salonInfo.description}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={`tel:${salonInfo.phone.replaceAll(' ', '')}`}
                className="inline-flex items-center gap-2 rounded-full border border-[#F8F9F5]/20 bg-[#F8F9F5]/10 px-3.5 py-2 text-xs font-medium text-[#F8F9F5] transition-colors hover:bg-[#F8F9F5]/18"
              >
                <Phone className="h-3.5 w-3.5 text-[#C6D6CA]" />
                {salonInfo.phone}
              </a>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F8F9F5]/20 bg-[#F8F9F5]/10 px-3.5 py-2 text-xs font-medium text-[var(--footer-muted)]">
                <Instagram className="h-3.5 w-3.5 text-[#C6D6CA]" />
                {salonInfo.instagram}
              </span>
            </div>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C6D6CA]">
              Visit Us
            </h3>
            <div className="mt-4 space-y-3 text-sm text-[var(--footer-muted)]">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C6D6CA]" />
                <span>
                  {salonInfo.address_line_1}
                  <br />
                  {salonInfo.address_line_2}
                </span>
              </p>
              <p className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C6D6CA]" />
                <span>
                  Daily: 11:00 AM – 10:00 PM
                  <br />
                  <span className="text-[#F8F9F5]">Friday Break: 1:00 PM – 3:00 PM</span>
                </span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C6D6CA]">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--footer-muted)]">
              <li>
                <a href="/#services" className="transition-colors hover:text-[#F8F9F5]">
                  Services &amp; Pricing
                </a>
              </li>
              <li>
                <a href="/#barbers" className="transition-colors hover:text-[#F8F9F5]">
                  Our Barbers
                </a>
              </li>
              <li>
                <Link to="/book" className="transition-colors hover:text-[#F8F9F5]">
                  Book Appointment
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#F8F9F5]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C6D6CA]" />
                  Admin Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#F8F9F5]/14 pt-6 text-xs text-[var(--footer-muted)]/90 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SharpCut Studio, Gulshan-e-Iqbal, Karachi.</p>
          <p>Appointments managed directly with SharpCut Studio.</p>
        </div>
      </div>
    </footer>
  )
}
