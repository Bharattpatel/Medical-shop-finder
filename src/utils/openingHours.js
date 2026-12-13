const WEEKDAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa']

const DAY_TOKEN_MAP = {
  su: 0,
  sun: 0,
  mo: 1,
  mon: 1,
  tu: 2,
  tue: 2,
  we: 3,
  wed: 3,
  th: 4,
  thu: 4,
  fr: 5,
  fri: 5,
  sa: 6,
  sat: 6,
}

function parseTimeToMinutes(token) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(token.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null
  if (hours === 24 && minutes !== 0) return null
  return hours * 60 + minutes
}

function parseDayPart(dayPart) {
  const cleaned = dayPart.trim().toLowerCase()
  if (!cleaned) return new Set([0, 1, 2, 3, 4, 5, 6])

  // Public holidays or unsupported calendar selectors cannot be evaluated reliably offline
  if (/\b(ph|sh|easter|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|week)\b/i.test(cleaned)) {
    return null
  }

  const days = new Set()
  const segments = cleaned.split(',')
  for (const seg of segments) {
    const trimmed = seg.trim()
    if (!trimmed) continue
    if (trimmed.includes('-')) {
      const [startRaw, endRaw] = trimmed.split('-').map((s) => s.trim())
      const start = DAY_TOKEN_MAP[startRaw]
      const end = DAY_TOKEN_MAP[endRaw]
      if (start === undefined || end === undefined) return null
      let current = start
      for (let guard = 0; guard < 7; guard++) {
        days.add(current)
        if (current === end) break
        current = (current + 1) % 7
      }
    } else {
      const idx = DAY_TOKEN_MAP[trimmed]
      if (idx === undefined) return null
      days.add(idx)
    }
  }
  return days.size > 0 ? days : null
}

function parseTimeRanges(timePart) {
  const cleaned = timePart.trim().toLowerCase()
  if (!cleaned) return null
  if (cleaned === 'off' || cleaned === 'closed') return { off: true, ranges: [] }
  if (cleaned === 'open') return { off: false, ranges: [[0, 1440]] }

  const parts = cleaned.split(',')
  const ranges = []
  for (const part of parts) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const match = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(trimmed)
    if (!match) return null
    const start = parseTimeToMinutes(match[1])
    const end = parseTimeToMinutes(match[2])
    if (start === null || end === null) return null
    ranges.push([start, end])
  }
  return ranges.length > 0 ? { off: false, ranges } : null
}

/**
 * Evaluates an OpenStreetMap `opening_hours` tag against the provided Date.
 * Never guesses: returns `supported: false` when hours are missing or too complex.
 */
export function evaluateOpeningHours(openingHours, now = new Date()) {
  if (!openingHours || typeof openingHours !== 'string') {
    return {
      status: 'unknown',
      is247: false,
      supported: false,
      label: 'Hours unavailable',
    }
  }

  const raw = openingHours.trim()
  if (!raw) {
    return {
      status: 'unknown',
      is247: false,
      supported: false,
      label: 'Hours unavailable',
    }
  }

  const normalized = raw.toLowerCase().replace(/\s+/g, ' ')
  if (normalized === '24/7' || normalized === 'mo-su 00:00-24:00' || normalized === '00:00-24:00') {
    return {
      status: 'open',
      is247: true,
      supported: true,
      label: 'Open 24/7',
    }
  }

  // Strip quoted comments for rule parsing if simple, otherwise bail on complex conditions
  if (/sunrise|sunset|dawn|dusk|\(|\)|\[|\]/.test(normalized)) {
    return {
      status: 'unknown',
      is247: false,
      supported: false,
      label: 'Hours listed (check details)',
    }
  }

  const rules = raw
    .split(';')
    .map((r) => r.trim())
    .filter(Boolean)

  if (rules.length === 0) {
    return {
      status: 'unknown',
      is247: false,
      supported: false,
      label: 'Hours unavailable',
    }
  }

  const currentDay = now.getDay()
  const prevDay = (currentDay + 6) % 7
  const currentMinutes = now.getHours() * 60 + now.getMinutes()

  let matchedAnyRule = false
  let currentStatus = null
  let parsedValidRuleCount = 0

  for (const rule of rules) {
    const cleanRule = rule.replace(/"[^"]*"/g, '').trim()
    if (!cleanRule) continue

    // Skip standalone PH rule without failing other weekday rules
    if (/^ph\b/i.test(cleanRule)) {
      continue
    }

    // Separate day selector from time specification
    const ruleMatch = /^([a-z,\-\s]+?)\s+(\d{1,2}:\d{2}.*|off|closed|open)$/i.exec(cleanRule)
    let daysSet
    let timeSpec

    if (ruleMatch) {
      daysSet = parseDayPart(ruleMatch[1])
      timeSpec = parseTimeRanges(ruleMatch[2])
    } else {
      // Time-only rule applies to every day
      daysSet = new Set([0, 1, 2, 3, 4, 5, 6])
      timeSpec = parseTimeRanges(cleanRule)
    }

    if (!daysSet || !timeSpec) {
      return {
        status: 'unknown',
        is247: false,
        supported: false,
        label: 'Hours listed (check details)',
      }
    }

    parsedValidRuleCount += 1

    const appliesToday = daysSet.has(currentDay)
    const appliesYesterday = daysSet.has(prevDay)

    if (appliesToday) {
      matchedAnyRule = true
      if (timeSpec.off) {
        currentStatus = 'closed'
      } else {
        const isInRange = timeSpec.ranges.some(([start, end]) => {
          if (end >= start) {
            return currentMinutes >= start && currentMinutes < end
          }
          // Overnight window started today
          return currentMinutes >= start
        })
        currentStatus = isInRange ? 'open' : 'closed'
      }
    }

    // Check overnight spillover from yesterday (e.g. 20:00-02:00)
    if (appliesYesterday && !timeSpec.off) {
      const inOvernightTail = timeSpec.ranges.some(([start, end]) => {
        return end < start && currentMinutes < end
      })
      if (inOvernightTail) {
        matchedAnyRule = true
        currentStatus = 'open'
      }
    }
  }

  if (parsedValidRuleCount === 0) {
    return {
      status: 'unknown',
      is247: false,
      supported: false,
      label: 'Hours listed (check details)',
    }
  }

  if (!matchedAnyRule) {
    return {
      status: 'closed',
      is247: false,
      supported: true,
      label: `Closed today (${WEEKDAYS[currentDay].toUpperCase()})`,
    }
  }

  return {
    status: currentStatus,
    is247: false,
    supported: true,
    label: currentStatus === 'open' ? 'Open now' : 'Closed now',
  }
}
