// Import only organizer-verified existing registrations. Never submits to Google.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileRegistrationRecords, registrationKey } from '../server/registration-records.mjs'
const local = process.argv.includes('--local')
const args = process.argv.slice(2).filter(arg => arg !== '--local')
if (args.length !== 2) throw new Error('Usage: node scripts/import-registration-emails.mjs <event-id> <one-email-per-line.txt> [--local]')
const [eventId, filename] = args
const events = JSON.parse(await readFile(new URL('../src/data/scheduledEvents.json', import.meta.url), 'utf8'))
if (!events.some(event => event.id === eventId)) throw new Error('Unknown event')
const emails = [...new Set((await readFile(filename, 'utf8')).split(/\r?\n/).map(value => value.trim().toLowerCase()).filter(Boolean))]
if (emails.some(email => email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error('Provide valid emails only, one per line, without a header.')
let records
if (local) records = fileRegistrationRecords(join(process.cwd(), '.registration-cache'))
else {
  if (!process.env.NETLIFY_SITE_ID || !process.env.NETLIFY_AUTH_TOKEN) throw new Error('Set server-only NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN for this administrator import, or use --local.')
  const { getStore } = await import('@netlify/blobs')
  const store = getStore({ name: 'event-registration-records', consistency: 'strong', siteID: process.env.NETLIFY_SITE_ID, token: process.env.NETLIFY_AUTH_TOKEN })
  records = { set: (key, value) => store.setJSON(key, value) }
}
for (const email of emails) await records.set(registrationKey(eventId, email), { status: 'confirmed', source: 'organizer-import', updatedAt: new Date().toISOString() })
console.log(`Imported ${emails.length} existing registrations. No Google responses were created.`)
