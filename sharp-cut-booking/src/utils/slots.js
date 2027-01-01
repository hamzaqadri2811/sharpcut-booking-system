import { barbers, workingHours } from '../data/salonData'

const SALON_TIME_ZONE = 'Asia/Karachi'

function getSalonDateTimeParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SALON_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    weekday: values.weekday,
    hour: Number(values.hour),
    minute: Number(values.minute),
  }
}

export function toISODate(date) {
  const { year, month, day } = getSalonDateTimeParts(date)
  return `${year}-${month}-${day}`
}

export function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function minutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatTime12h(hhmm) {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${mStr} ${suffix}`
}

export function formatPrice(amount) {
  return `Rs ${Number(amount).toLocaleString('en-PK')}`
}

/**
 * Returns the next 7 calendar days starting from today in the salon timezone.
 */
export function getNextSevenDays(now = new Date()) {
  const days = []
  const today = getSalonDateTimeParts(now)
  const base = Date.UTC(today.year, today.month - 1, today.day)

  const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const weekdayLong = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base + i * 24 * 60 * 60 * 1000)
    const dayOfWeek = d.getUTCDay()
    const schedule = workingHours.find((w) => w.day_of_week === dayOfWeek)
    const hasBreak = Boolean(schedule?.breaks?.length)

    days.push({
      isoDate: d.toISOString().slice(0, 10),
      dateObj: d,
      dayOfWeek,
      dayShort: weekdayShort[dayOfWeek],
      dayLong: weekdayLong[dayOfWeek],
      dayNumber: d.getUTCDate(),
      monthShort: monthShort[d.getUTCMonth()],
      isToday: i === 0,
      isTomorrow: i === 1,
      isFriday: dayOfWeek === 5,
      hasBreak,
      breakLabel: hasBreak ? '1–3 PM Break' : null,
      fullLabel:
        i === 0
          ? `Today, ${d.getUTCDate()} ${monthShort[d.getUTCMonth()]}`
          : i === 1
            ? `Tomorrow, ${d.getUTCDate()} ${monthShort[d.getUTCMonth()]}`
            : `${weekdayShort[dayOfWeek]}, ${d.getUTCDate()} ${monthShort[d.getUTCMonth()]}`,
    })
  }

  return days
}

/**
 * Computes current open/break/closed status for SharpCut Studio.
 */
export function getLiveSalonStatus(now = new Date()) {
  const salonNow = getSalonDateTimeParts(now)
  const dayOfWeek = new Date(Date.UTC(salonNow.year, salonNow.month - 1, salonNow.day)).getUTCDay()
  const schedule = workingHours.find((w) => w.day_of_week === dayOfWeek)
  if (!schedule || schedule.is_closed) {
    return { status: 'closed', label: 'Closed Today', detail: 'Opens 11:00 AM' }
  }

  const currentMin = salonNow.hour * 60 + salonNow.minute
  const openMin = timeToMinutes(schedule.open_time)
  const closeMin = timeToMinutes(schedule.close_time)

  for (const brk of schedule.breaks || []) {
    const bStart = timeToMinutes(brk.start_time)
    const bEnd = timeToMinutes(brk.end_time)
    if (currentMin >= bStart && currentMin < bEnd) {
      return {
        status: 'break',
        label: 'Prayer Break',
        detail: `Resumes ${formatTime12h(brk.end_time)}`,
      }
    }
  }

  if (currentMin >= openMin && currentMin < closeMin) {
    return {
      status: 'open',
      label: 'Open Now',
      detail: `Until ${formatTime12h(schedule.close_time)}`,
    }
  }

  if (currentMin < openMin) {
    return {
      status: 'closed',
      label: 'Opens Soon',
      detail: `Today at ${formatTime12h(schedule.open_time)}`,
    }
  }

  return {
    status: 'closed',
    label: 'Closed Now',
    detail: `Opens tomorrow at ${formatTime12h(schedule.open_time)}`,
  }
}

/**
 * Checks whether a single barber is booked or off during the requested interval.
 */
function isBarberUnavailableAt(
  allBookings,
  barberId,
  isoDate,
  slotStartMin,
  appointmentDuration,
  fallbackInterval
) {
  return allBookings.some((bk) => {
    if (bk.type !== 'timeoff' && bk.status === 'cancelled') return false
    if (bk.booking_date !== isoDate) return false
    if (bk.barber_id !== barberId) return false
    const bkStart = timeToMinutes(bk.start_time)
    const bkEnd = timeToMinutes(bk.end_time || minutesToTime(bkStart + fallbackInterval))
    return slotStartMin < bkEnd && slotStartMin + appointmentDuration > bkStart
  })
}

/**
 * Generates bookable slots for a given date, selected barber ('any' or barber.id),
 * optional selected service, and bookings array.
 *
 * Rules enforced:
 * 1. Friday 1:00 PM - 3:00 PM slots are HIDDEN (omitted from result array).
 * 2. Past time slots on today's date are marked disabled with reason: 'past'.
 * 3. Slots overlapping a confirmed booking or time off are disabled with reason: 'booked'.
 *    - When barberId === 'any', a slot is unavailable only if ALL active barbers are unavailable.
 * 4. Slots that extend past closing time or into Friday Jummah break are marked disabled with reason: 'unavailable'.
 */
export function generateTimeSlots({
  isoDate,
  barberId,
  service,
  allBookings,
  barberList = barbers,
  now = new Date(),
  intervalMinutes = 30,
}) {
  if (!isoDate) return []

  const [y, m, d] = isoDate.split('-').map(Number)
  const dateObj = new Date(Date.UTC(y, m - 1, d))
  const schedule = workingHours.find((w) => w.day_of_week === dateObj.getUTCDay())
  if (!schedule || schedule.is_closed) return []

  const openMin = timeToMinutes(schedule.open_time)
  const closeMin = timeToMinutes(schedule.close_time)
  const duration = service?.duration_minutes || intervalMinutes
  const salonNow = getSalonDateTimeParts(now)
  const todayDate = `${salonNow.year}-${String(salonNow.month).padStart(2, '0')}-${String(salonNow.day).padStart(2, '0')}`
  const isToday = isoDate === todayDate
  const nowMinutes = salonNow.hour * 60 + salonNow.minute
  const activeBarbers = barberList.filter((b) => b.is_active)

  const slots = []

  for (let startMin = openMin; startMin < closeMin; startMin += intervalMinutes) {
    // Rule 1: Hide slots inside any scheduled break (Friday 1:00 PM - 3:00 PM)
    const insideBreak = (schedule.breaks || []).some((brk) => {
      const bStart = timeToMinutes(brk.start_time)
      const bEnd = timeToMinutes(brk.end_time)
      return startMin >= bStart && startMin < bEnd
    })
    if (insideBreak) continue

    const timeStr = minutesToTime(startMin)
    const endMin = startMin + duration
    const isPast = isToday && startMin <= nowMinutes

    // Determine which barbers are free at this slot
    const freeBarbers = activeBarbers.filter(
      (b) => !isBarberUnavailableAt(allBookings, b.id, isoDate, startMin, duration, intervalMinutes)
    )

    const isBooked =
      barberId && barberId !== 'any'
        ? isBarberUnavailableAt(allBookings, barberId, isoDate, startMin, duration, intervalMinutes)
        : freeBarbers.length === 0

    // Check if the chosen service duration would overflow past close or into Friday break
    const hitsClosing = endMin > closeMin
    const hitsBreak = (schedule.breaks || []).some((brk) => {
      const bStart = timeToMinutes(brk.start_time)
      return startMin < bStart && endMin > bStart
    })

    let disabled = false
    let reason = null

    if (isPast) {
      disabled = true
      reason = 'past'
    } else if (isBooked) {
      disabled = true
      reason = 'booked'
    } else if (hitsClosing || hitsBreak) {
      disabled = true
      reason = 'unavailable'
    }

    slots.push({
      time: timeStr,
      label: formatTime12h(timeStr),
      minutes: startMin,
      period: startMin < 17 * 60 ? 'afternoon' : 'evening',
      disabled,
      reason,
      availableBarberIds: freeBarbers.map((b) => b.id),
      freeCount: freeBarbers.length,
    })
  }

  return slots
}

