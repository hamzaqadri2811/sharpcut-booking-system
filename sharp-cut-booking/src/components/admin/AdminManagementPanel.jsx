import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  Plus,
  Scissors,
  Save,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import {
  createBarber,
  createSalonClosure,
  createService,
  createTimeOff,
  deleteBarber,
  deleteSalonClosure,
  deleteService,
  deleteTimeOff,
  getAdminBarbers,
  getAdminClosures,
  getAdminServices,
  getAdminTimeOff,
  updateBarber,
  updateService,
} from '../../api'

const fieldClass =
  'input-focus-glow w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)] outline-none disabled:cursor-not-allowed disabled:opacity-60'
const labelClass =
  'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[var(--muted)]'
const cardClass =
  'rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6'
const currencyFormatter = new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
})

function salonDateString(date) {
  const values = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  )
  return `${values.year}-${values.month}-${values.day}`
}

function getDateAfter(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function formatClock(value) {
  if (!value) return ''
  const [hours, minutes] = value.slice(0, 5).split(':').map(Number)
  const suffix = hours >= 12 ? 'PM' : 'AM'
  const hour12 = hours % 12 || 12
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`
}

function StatusTag({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        active
          ? 'border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--primary)]'
          : 'border-[var(--border-strong)] bg-[var(--card-elevated)] text-[var(--muted)]'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? 'bg-[var(--primary)]' : 'bg-[var(--subtle)]'
        }`}
      />
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  )
}

function ActiveToggle({ checked, onChange, disabled, label = 'Active' }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-alt)] px-4 text-sm font-medium text-[var(--text)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        className="h-4 w-4 rounded accent-[#556B2F] disabled:cursor-not-allowed"
      />
      {label}
    </label>
  )
}

function ErrorNotice({ children }) {
  if (!children) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3.5 text-sm text-[var(--text)]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
      <span>{children}</span>
    </div>
  )
}

function SuccessNotice({ children }) {
  if (!children) return null
  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-[var(--primary-border)] bg-[var(--primary-soft)] px-4 py-3.5 text-sm text-[var(--text)]"
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
      <span>{children}</span>
    </div>
  )
}

function TimeOffWarning({ response }) {
  if (!response?.warnings?.length) return null
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] p-4 text-sm text-[var(--text)] sm:p-5"
    >
      <p className="font-semibold text-[var(--heading)]">Time off saved with a booking conflict</p>
      {response.warnings.map((warning) => (
        <p key={warning} className="mt-1.5 leading-relaxed">
          {warning}
        </p>
      ))}
      {response.affectedBookingReferenceCodes?.length > 0 && (
        <p className="mt-2 font-mono text-xs font-semibold text-[var(--heading)]">
          Affected references: {response.affectedBookingReferenceCodes.join(', ')}
        </p>
      )}
    </div>
  )
}

function ClosureWarning({ response }) {
  if (!response?.warnings?.length) return null
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--brass-line)] bg-[var(--brass-soft)] p-4 text-sm text-[var(--text)] sm:p-5"
    >
      <p className="font-semibold text-[var(--heading)]">Closure saved with a booking conflict</p>
      {response.warnings.map((warning) => (
        <p key={warning} className="mt-1.5 leading-relaxed">
          {warning}
        </p>
      ))}
      {response.affectedBookingReferenceCodes?.length > 0 && (
        <p className="mt-2 font-mono text-xs font-semibold text-[var(--heading)]">
          Affected references: {response.affectedBookingReferenceCodes.join(', ')}
        </p>
      )}
    </div>
  )
}

function EmptyState({ children }) {
  return (
    <div className={`${cardClass} py-10 text-center`}>
      <p className="font-display text-xl text-[var(--heading)]">{children}</p>
    </div>
  )
}

export default function AdminManagementPanel({
  section,
  token,
  isDemo,
  onUnauthorized,
}) {
  const [services, setServices] = useState([])
  const [barbers, setBarbers] = useState([])
  const [timeOff, setTimeOff] = useState([])
  const [closures, setClosures] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [timeOffWarning, setTimeOffWarning] = useState(null)
  const [closureWarning, setClosureWarning] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [serviceEditId, setServiceEditId] = useState(null)
  const [barberEditId, setBarberEditId] = useState(null)
  const [serviceForm, setServiceForm] = useState({
    name: '',
    price: '',
    durationMinutes: '30',
    isActive: true,
  })
  const [barberForm, setBarberForm] = useState({
    name: '',
    title: '',
    isActive: true,
  })
  const [timeOffForm, setTimeOffForm] = useState(() => ({
    barberId: '',
    date: salonDateString(new Date()),
    fullDay: true,
    startTime: '11:00',
    endTime: '12:00',
    reason: '',
  }))
  const [closureForm, setClosureForm] = useState(() => ({
    date: salonDateString(new Date()),
    reason: '',
  }))

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    setActionError('')

    const loadRequest =
      section === 'services'
        ? getAdminServices(token).then((results) => {
            if (active) setServices(results)
          })
        : section === 'barbers'
          ? getAdminBarbers(token).then((results) => {
              if (active) setBarbers(results)
            })
          :             Promise.all([
              getAdminTimeOff(
                salonDateString(new Date()),
                getDateAfter(salonDateString(new Date()), 365),
                token
              ),
              getAdminBarbers(token),
              getAdminClosures(token),
            ]).then(([entries, barberResults, closureResults]) => {
              if (active) {
                setTimeOff(entries)
                setBarbers(barberResults)
                setClosures(closureResults)
              }
            })

    loadRequest
      .catch((requestError) => {
        if (requestError.status === 401) {
          onUnauthorized()
          return
        }
        if (active) {
          setLoadError(requestError.message || 'Unable to load management data.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [onUnauthorized, refreshKey, section, token])

  const barberNames = useMemo(
    () => new Map(barbers.map((barber) => [barber.id, barber.name])),
    [barbers]
  )
  const upcomingClosures = useMemo(
    () => closures.filter((closure) => closure.date >= salonDateString(new Date())),
    [closures]
  )
  const readOnly = isDemo
  const controlsDisabled = readOnly || saving

  function reportActionError(requestError) {
    if (requestError.status === 401) {
      onUnauthorized()
      return
    }
    setActionError(
      requestError.status === 403
        ? 'Demo account is read-only. Log in as admin to make changes.'
        : requestError.message || 'The requested action could not be completed.'
    )
  }

  function resetServiceForm() {
    setServiceEditId(null)
    setServiceForm({ name: '', price: '', durationMinutes: '30', isActive: true })
  }

  function startServiceEdit(service) {
    setActionError('')
    setSuccess('')
    setServiceEditId(service.id)
    setServiceForm({
      name: service.name,
      price: String(service.price),
      durationMinutes: String(service.durationMinutes),
      isActive: service.isActive,
    })
  }

  async function submitService(event) {
    event.preventDefault()
    if (controlsDisabled) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    try {
      const payload = {
        name: serviceForm.name.trim(),
        price: Number(serviceForm.price),
        durationMinutes: Number(serviceForm.durationMinutes),
        isActive: serviceForm.isActive,
      }
      if (serviceEditId) {
        await updateService(serviceEditId, payload, token)
      } else {
        await createService(payload, token)
      }
      setSuccess(serviceEditId ? 'Service updated.' : 'Service created.')
      resetServiceForm()
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function removeService(service) {
    if (controlsDisabled) return
    if (!window.confirm(`Delete "${service.name}"?`)) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    try {
      await deleteService(service.id, token)
      setSuccess('Service deleted.')
      setRefreshKey((current) => current + 1)
      if (serviceEditId === service.id) resetServiceForm()
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  function resetBarberForm() {
    setBarberEditId(null)
    setBarberForm({ name: '', title: '', isActive: true })
  }

  function startBarberEdit(barber) {
    setActionError('')
    setSuccess('')
    setBarberEditId(barber.id)
    setBarberForm({
      name: barber.name,
      title: barber.title || '',
      isActive: barber.isActive,
    })
  }

  async function submitBarber(event) {
    event.preventDefault()
    if (controlsDisabled) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    try {
      const payload = {
        name: barberForm.name.trim(),
        title: barberForm.title.trim() || null,
        isActive: barberForm.isActive,
      }
      if (barberEditId) {
        await updateBarber(barberEditId, payload, token)
      } else {
        await createBarber(payload, token)
      }
      setSuccess(barberEditId ? 'Barber updated.' : 'Barber created.')
      resetBarberForm()
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function removeBarber(barber) {
    if (controlsDisabled) return
    if (
      !window.confirm(
        `Delete or deactivate "${barber.name}"? Barbers with bookings or time off are deactivated instead.`
      )
    ) {
      return
    }

    setSaving(true)
    setActionError('')
    setSuccess('')
    try {
      await deleteBarber(barber.id, token)
      setSuccess('Barber deleted.')
      setRefreshKey((current) => current + 1)
      if (barberEditId === barber.id) resetBarberForm()
    } catch (requestError) {
      reportActionError(requestError)
      if (requestError.status === 409) {
        setRefreshKey((current) => current + 1)
      }
    } finally {
      setSaving(false)
    }
  }

  async function submitTimeOff(event) {
    event.preventDefault()
    if (controlsDisabled) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    setTimeOffWarning(null)
    setClosureWarning(null)
    try {
      const response = await createTimeOff(
        {
          barberId: Number(timeOffForm.barberId),
          date: timeOffForm.date,
          startTime: timeOffForm.fullDay ? null : `${timeOffForm.startTime}:00`,
          endTime: timeOffForm.fullDay ? null : `${timeOffForm.endTime}:00`,
          reason: timeOffForm.reason.trim() || null,
        },
        token
      )
      if (response.warnings?.length) {
        setTimeOffWarning(response)
      } else {
        setSuccess('Time off saved.')
      }
      setTimeOffForm((current) => ({ ...current, reason: '' }))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function removeTimeOff(entry) {
    if (controlsDisabled) return
    if (!window.confirm('Delete this time-off entry?')) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    try {
      await deleteTimeOff(entry.id, token)
      setSuccess('Time off deleted.')
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function submitClosure(event) {
    event.preventDefault()
    if (controlsDisabled) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    setTimeOffWarning(null)
    setClosureWarning(null)
    try {
      const response = await createSalonClosure(
        {
          date: closureForm.date,
          reason: closureForm.reason.trim() || null,
        },
        token
      )
      if (response.warnings?.length) {
        setClosureWarning(response)
      } else {
        setSuccess('Salon closure saved.')
      }
      setClosureForm((current) => ({ ...current, reason: '' }))
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  async function removeClosure(closure) {
    if (controlsDisabled) return
    if (!window.confirm(`Delete the salon closure on ${closure.date}?`)) return

    setSaving(true)
    setActionError('')
    setSuccess('')
    setClosureWarning(null)
    try {
      await deleteSalonClosure(closure.id, token)
      setSuccess('Salon closure deleted.')
      setRefreshKey((current) => current + 1)
    } catch (requestError) {
      reportActionError(requestError)
    } finally {
      setSaving(false)
    }
  }

  const header = {
    services: {
      icon: Scissors,
      title: 'Services',
      description: 'Manage the services, pricing, and appointment durations.',
    },
    barbers: {
      icon: UserRound,
      title: 'Barbers',
      description: 'Manage barber profiles and booking availability.',
    },
    timeoff: {
      icon: CalendarDays,
      title: 'Time off',
      description: 'Manage barber time off and salon-wide closed days.',
    },
  }[section]

  const HeaderIcon = header.icon

  return (
    <section className="mt-8 space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--brass)]">
            Management
          </p>
          <h2 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-normal text-[var(--heading)] sm:text-3xl">
            <HeaderIcon className="h-5 w-5 text-[var(--primary)]" />
            {header.title}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{header.description}</p>
        </div>
        {!loading && !loadError && (
          <span className="w-fit rounded-full border border-[var(--brass-line)] bg-[var(--card)] px-3 py-1 text-xs font-medium text-[var(--muted)] tabular-nums">
            {section === 'services'
              ? `${services.length} ${services.length === 1 ? 'service' : 'services'}`
              : section === 'barbers'
                ? `${barbers.length} ${barbers.length === 1 ? 'barber' : 'barbers'}`
                : `${timeOff.length} time-off · ${upcomingClosures.length} closed days`}
          </span>
        )}
      </div>

      <ErrorNotice>{actionError || loadError}</ErrorNotice>
      <SuccessNotice>{success}</SuccessNotice>
      <TimeOffWarning response={timeOffWarning} />
      <ClosureWarning response={closureWarning} />

      {loading ? (
        <div className={`${cardClass} flex items-center justify-center gap-2 py-12 text-sm text-[var(--muted)]`}>
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading {header.title.toLowerCase()}…
        </div>
      ) : loadError ? (
        <div className={`${cardClass} text-center`}>
          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className="olive-btn rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            Retry
          </button>
        </div>
      ) : section === 'services' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={submitService} className={`${cardClass} space-y-4`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl text-[var(--heading)]">
                {serviceEditId ? 'Edit service' : 'Add service'}
              </h3>
              {serviceEditId && (
                <button
                  type="button"
                  onClick={resetServiceForm}
                  className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--primary-soft)]"
                  aria-label="Cancel service editing"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Field label="Service name">
              <input
                className={fieldClass}
                value={serviceForm.name}
                onChange={(event) =>
                  setServiceForm((current) => ({ ...current, name: event.target.value }))
                }
                maxLength={100}
                required
                disabled={controlsDisabled}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Price (PKR)">
                <input
                  className={fieldClass}
                  type="number"
                  min="0"
                  step="0.01"
                  value={serviceForm.price}
                  onChange={(event) =>
                    setServiceForm((current) => ({ ...current, price: event.target.value }))
                  }
                  required
                  disabled={controlsDisabled}
                />
              </Field>
              <Field label="Duration (minutes)">
                <input
                  className={fieldClass}
                  type="number"
                  min="1"
                  max="600"
                  step="1"
                  value={serviceForm.durationMinutes}
                  onChange={(event) =>
                    setServiceForm((current) => ({
                      ...current,
                      durationMinutes: event.target.value,
                    }))
                  }
                  required
                  disabled={controlsDisabled}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <ActiveToggle
                checked={serviceForm.isActive}
                onChange={(isActive) =>
                  setServiceForm((current) => ({ ...current, isActive }))
                }
                disabled={controlsDisabled}
              />
              <button
                type="submit"
                disabled={controlsDisabled}
                className="olive-btn inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {serviceEditId ? 'Save changes' : 'Add service'}
              </button>
            </div>
          </form>

          <div className="grid content-start gap-3 sm:grid-cols-2">
            {services.length === 0 ? (
              <div className="sm:col-span-2">
                <EmptyState>No services found.</EmptyState>
              </div>
            ) : (
              services.map((service) => (
                <article key={service.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-xl text-[var(--heading)]">{service.name}</h3>
                    <StatusTag active={service.isActive} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5 text-[var(--brass)]" />
                      {service.durationMinutes} min
                    </span>
                    <span className="font-semibold text-[var(--heading)]">
                      {currencyFormatter.format(Number(service.price))}
                    </span>
                  </div>
                  <div className="mt-5 flex gap-2 border-t border-[var(--border)] pt-4">
                    <button
                      type="button"
                      onClick={() => startServiceEdit(service)}
                      disabled={controlsDisabled}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--brass-line)] px-3 py-2 text-xs font-semibold text-[var(--heading)] hover:bg-[var(--primary-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeService(service)}
                      disabled={controlsDisabled}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--danger-border)] px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      ) : section === 'barbers' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={submitBarber} className={`${cardClass} space-y-4`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-xl text-[var(--heading)]">
                {barberEditId ? 'Edit barber' : 'Add barber'}
              </h3>
              {barberEditId && (
                <button
                  type="button"
                  onClick={resetBarberForm}
                  className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--primary-soft)]"
                  aria-label="Cancel barber editing"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Field label="Barber name">
              <input
                className={fieldClass}
                value={barberForm.name}
                onChange={(event) =>
                  setBarberForm((current) => ({ ...current, name: event.target.value }))
                }
                maxLength={100}
                required
                disabled={controlsDisabled}
              />
            </Field>
            <Field label="Title (optional)">
              <input
                className={fieldClass}
                value={barberForm.title}
                onChange={(event) =>
                  setBarberForm((current) => ({ ...current, title: event.target.value }))
                }
                maxLength={100}
                disabled={controlsDisabled}
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <ActiveToggle
                checked={barberForm.isActive}
                onChange={(isActive) => setBarberForm((current) => ({ ...current, isActive }))}
                disabled={controlsDisabled}
              />
              <button
                type="submit"
                disabled={controlsDisabled}
                className="olive-btn inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {barberEditId ? 'Save changes' : 'Add barber'}
              </button>
            </div>
          </form>

          <div className="grid content-start gap-3 sm:grid-cols-2">
            {barbers.length === 0 ? (
              <div className="sm:col-span-2">
                <EmptyState>No barbers found.</EmptyState>
              </div>
            ) : (
              barbers.map((barber) => (
                <article key={barber.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-xl text-[var(--heading)]">
                        {barber.name}
                      </h3>
                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {barber.title || 'Barber'}
                      </p>
                    </div>
                    <StatusTag active={barber.isActive} />
                  </div>
                  <div className="mt-5 flex gap-2 border-t border-[var(--border)] pt-4">
                    <button
                      type="button"
                      onClick={() => startBarberEdit(barber)}
                      disabled={controlsDisabled}
                      className="inline-flex flex-1 items-center justify-center rounded-full border border-[var(--brass-line)] px-3 py-2 text-xs font-semibold text-[var(--heading)] hover:bg-[var(--primary-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBarber(barber)}
                      disabled={controlsDisabled}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--danger-border)] px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete / deactivate
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={submitTimeOff} className={`${cardClass} space-y-4`}>
            <h3 className="font-display text-xl text-[var(--heading)]">Add time off</h3>
            <Field label="Barber">
              <select
                className={fieldClass}
                value={timeOffForm.barberId}
                onChange={(event) =>
                  setTimeOffForm((current) => ({ ...current, barberId: event.target.value }))
                }
                required
                disabled={controlsDisabled}
              >
                <option value="">Select a barber</option>
                {barbers.map((barber) => (
                  <option key={barber.id} value={barber.id}>
                    {barber.name}{barber.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input
                className={fieldClass}
                type="date"
                value={timeOffForm.date}
                onChange={(event) =>
                  setTimeOffForm((current) => ({ ...current, date: event.target.value }))
                }
                required
                disabled={controlsDisabled}
              />
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-alt)] px-4 text-sm font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={timeOffForm.fullDay}
                onChange={(event) =>
                  setTimeOffForm((current) => ({ ...current, fullDay: event.target.checked }))
                }
                disabled={controlsDisabled}
                className="h-4 w-4 rounded accent-[#556B2F] disabled:cursor-not-allowed"
              />
              Full day off
            </label>
            {!timeOffForm.fullDay && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start time">
                  <input
                    className={fieldClass}
                    type="time"
                    min="11:00"
                    max="22:00"
                    value={timeOffForm.startTime}
                    onChange={(event) =>
                      setTimeOffForm((current) => ({ ...current, startTime: event.target.value }))
                    }
                    required
                    disabled={controlsDisabled}
                  />
                </Field>
                <Field label="End time">
                  <input
                    className={fieldClass}
                    type="time"
                    min="11:00"
                    max="22:00"
                    value={timeOffForm.endTime}
                    onChange={(event) =>
                      setTimeOffForm((current) => ({ ...current, endTime: event.target.value }))
                    }
                    required
                    disabled={controlsDisabled}
                  />
                </Field>
              </div>
            )}
            <Field label="Reason (optional)">
              <input
                className={fieldClass}
                value={timeOffForm.reason}
                onChange={(event) =>
                  setTimeOffForm((current) => ({ ...current, reason: event.target.value }))
                }
                maxLength={500}
                disabled={controlsDisabled}
              />
            </Field>
            <button
              type="submit"
              disabled={controlsDisabled || !barbers.some((barber) => barber.isActive)}
              className="olive-btn inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add time off
            </button>
          </form>

          <div className="grid content-start gap-3">
            {timeOff.length === 0 ? (
              <EmptyState>No upcoming time off.</EmptyState>
            ) : (
              timeOff.map((entry) => (
                <article key={entry.id} className={cardClass}>
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <p className="font-display text-xl text-[var(--heading)]">
                        {barberNames.get(entry.barberId) || `Barber ${entry.barberId}`}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {new Date(`${entry.date}T00:00:00`).toLocaleDateString('en-PK', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--brass-line)] bg-[var(--brass-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--heading)]">
                      <Clock3 className="h-3.5 w-3.5 text-[var(--brass)]" />
                      {entry.startTime && entry.endTime
                        ? `${formatClock(entry.startTime)} – ${formatClock(entry.endTime)}`
                        : 'Full day'}
                    </span>
                  </div>
                  {entry.reason && (
                    <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                      {entry.reason}
                    </p>
                  )}
                  <div className="mt-4 flex justify-end border-t border-[var(--border)] pt-3">
                    <button
                      type="button"
                      onClick={() => removeTimeOff(entry)}
                      disabled={controlsDisabled}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--danger-border)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
        <section className="space-y-4">
          <div>
            <h3 className="font-display text-2xl text-[var(--heading)]">Salon Closed Days</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Close the salon for a date. Existing confirmed bookings are retained and listed as a warning.
            </p>
          </div>
          <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <form onSubmit={submitClosure} className={`${cardClass} space-y-4`}>
              <h4 className="font-display text-xl text-[var(--heading)]">Add salon closure</h4>
              <Field label="Closure date">
                <input
                  className={fieldClass}
                  type="date"
                  value={closureForm.date}
                  onChange={(event) =>
                    setClosureForm((current) => ({ ...current, date: event.target.value }))
                  }
                  required
                  disabled={controlsDisabled}
                />
              </Field>
              <Field label="Reason (optional)">
                <input
                  className={fieldClass}
                  value={closureForm.reason}
                  onChange={(event) =>
                    setClosureForm((current) => ({ ...current, reason: event.target.value }))
                  }
                  maxLength={500}
                  disabled={controlsDisabled}
                />
              </Field>
              <button
                type="submit"
                disabled={controlsDisabled}
                className="olive-btn inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add closed day
              </button>
            </form>

            <div className="grid content-start gap-3">
              {upcomingClosures.length === 0 ? (
                <EmptyState>No upcoming salon closures.</EmptyState>
              ) : (
                upcomingClosures.map((closure) => (
                  <article key={closure.id} className={cardClass}>
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <p className="font-display text-xl text-[var(--heading)]">Salon closed</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)]">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {new Date(`${closure.date}T00:00:00`).toLocaleDateString('en-PK', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>
                    {closure.reason && (
                      <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                        {closure.reason}
                      </p>
                    )}
                    <div className="mt-4 flex justify-end border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        onClick={() => removeClosure(closure)}
                        disabled={controlsDisabled}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--danger-border)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </section>
        </div>
      )}
    </section>
  )
}
