import { readFile } from 'node:fs/promises'
import { registrationKey, registrationRecords } from '../../server/registration-records.mjs'

const limits = new Map()
const reply = (statusCode, data) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(data) })
const visibleText = html => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

export function hasGoogleConfirmation(html, message) {
  // Match Google's rendered confirmation element, never a message stored in
  // form metadata/scripts, validation pages or an arbitrary HTTP 200 response.
  const clean = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
  if (/<form\b/i.test(clean)) return false
  const element = clean.match(/<div\b[^>]*class=["'][^"']*\b(?:vHW8K|freebirdFormviewerViewResponseConfirmationMessage)\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)
  return !!element && visibleText(element[1]) === message
}

export function createRegistrationHandler({ getRecords = registrationRecords } = {}) {
return async function handleRegistration(request) {
  if (request.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed.' })
  const headers = Object.fromEntries(Object.entries(request.headers || {}).map(([key, value]) => [key.toLowerCase(), value]))
  if (headers.origin) {
    try { if (new URL(headers.origin).host !== headers.host) return reply(403, { error: 'Please register from this website.' }) } catch { return reply(403, { error: 'Invalid request.' }) }
  }
  if (request.isBase64Encoded || Buffer.byteLength(request.body || '') > 4096) return reply(400, { error: 'Invalid registration.' })
  let input
  try { input = JSON.parse(request.body || '{}') } catch { return reply(400, { error: 'Invalid registration.' }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return reply(400, { error: 'Invalid registration.' })
  try {
    const events = JSON.parse(await readFile(`${process.cwd()}/src/data/scheduledEvents.json`, 'utf8'))
    const event = events.find(item => item.id === input.eventId)
    if (!event?.registrationFields || !event.registrationConfirmationMessage) return reply(404, { error: 'Event not found.' })
    if (Date.now() >= Math.min(Date.parse(event.registrationDeadline), Date.parse(event.endDateTime))) return reply(409, { error: 'Registration is closed.' })
    const values = Object.fromEntries(['fullName', 'email', 'department', 'session'].map(key => [key, typeof input[key] === 'string' ? input[key] : '']))
    values.fullName = values.fullName.trim(); values.email = values.email.trim().toLowerCase()
    if (!values.fullName || values.fullName.length > 150 || values.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || !event.departments.includes(values.department) || !event.sessions.includes(values.session)) return reply(400, { error: 'Please check all four registration fields.' })
    const now = Date.now()
    for (const [key, value] of limits) if (value.expires <= now) limits.delete(key)
    const key = headers['x-nf-client-connection-ip'] || 'local-client'
    const limit = limits.get(key) || { count: 0, expires: now + 60000 }
    if (limit.count >= 10 || (limits.size >= 5000 && !limits.has(key))) return reply(429, { error: 'Too many attempts. Please wait a minute before trying again.' })
    limit.count++; limits.set(key, limit)
    const action = new URL(event.registrationUrl)
    if (action.origin !== 'https://docs.google.com' || !/^\/forms\/d\/e\/[\w-]+\/viewform$/.test(action.pathname)) return reply(502, { error: 'Registration could not be confirmed. Please contact the organizers.' })
    action.pathname = action.pathname.replace(/\/viewform$/, '/formResponse'); action.search = '?hl=en'
    const body = new URLSearchParams()
    for (const [name, entry] of Object.entries(event.registrationFields)) body.set(`entry.${entry}`, values[name])
    let records
    const emailKey = registrationKey(event.id, values.email)
    try {
      records = await getRecords(request)
      if (!await records.claim(emailKey)) {
        const existing = await records.get(emailKey)
        return existing?.status === 'confirmed'
          ? reply(409, { code: 'ALREADY_REGISTERED', error: 'This email is already registered for this event.' })
          : reply(409, { code: 'REGISTRATION_PENDING', error: 'A registration with this email is already being processed or awaiting confirmation. Please contact the organizers before trying again.' })
      }
    } catch {
      // Fail closed: do not POST to Google when duplicate protection is unavailable.
      return reply(503, { error: 'Registration checks are temporarily unavailable. Please try again later.' })
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      // Same direct POST as the previous event; server-side access lets us
      // inspect the actual Google confirmation without navigating the visitor.
      const response = await fetch(action.href, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), redirect: 'follow', signal: controller.signal })
      const html = await response.text()
      const destination = new URL(response.url)
      if (!response.ok || destination.origin !== action.origin || destination.pathname !== action.pathname || !hasGoogleConfirmation(html, event.registrationConfirmationMessage)) {
        // A visible validation form or explicit client error means Google rejected
        // the response. Ambiguous/network outcomes stay reserved to avoid duplicates.
        if (destination.origin === action.origin && destination.pathname === action.pathname && ((response.ok && /<form\b/i.test(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ''))) || (response.status >= 400 && response.status < 500))) await records.release(emailKey)
        else await records.set(emailKey, { status: 'unknown', updatedAt: new Date().toISOString() })
        return reply(502, { error: 'Registration could not be confirmed. Your details are kept here. Please contact the organizers before retrying if you may already be registered.' })
      }
      await records.set(emailKey, { status: 'confirmed', updatedAt: new Date().toISOString() })
      return reply(200, { ok: true, confirmed: true })
    } finally { clearTimeout(timeout) }
  } catch {
    return reply(502, { error: 'Registration could not be confirmed. Your details are kept here; please contact the organizers if this continues.' })
  }
}

}
export const handler = createRegistrationHandler()
