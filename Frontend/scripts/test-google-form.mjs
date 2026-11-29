import assert from 'node:assert/strict'
import { createRegistrationHandler, hasGoogleConfirmation } from '../netlify/functions/event-registration.mjs'
const confirmation = '<html><head><title>Bioinformatics Research</title></head><body><div class="vHW8K">Thank you for your registration.</div><a>Submit another response</a></body></html>'
assert.equal(hasGoogleConfirmation(confirmation, 'Thank you for your registration.'), true)
for (const html of ['<form>Thank you for your registration.</form>', '<script>"<div class=\"vHW8K\">Thank you for your registration.</div>"</script>', '<div>Thank you for your registration.</div>', '<div class="vHW8K">Sign in required</div>']) assert.equal(hasGoogleConfirmation(html, 'Thank you for your registration.'), false)
const saved = new Map()
const records = { claim: async key => { if (saved.has(key)) return false; saved.set(key, { status: 'pending' }); return true }, get: async key => saved.get(key), set: async (key, value) => saved.set(key, value), release: async key => saved.delete(key) }
const handler = createRegistrationHandler({ getRecords: async () => records })
const originalFetch = globalThis.fetch, originalNow = Date.now
let client = 0
const input = { eventId: 'bioinformatics-research-2026', fullName: 'Test Researcher', email: 'test@example.com', department: 'Computer Science and Engineering', session: '2025-26' }
const request = (body = input, headers = {}) => ({ httpMethod: 'POST', body: JSON.stringify(body), headers: { host: 'localhost:5174', origin: 'http://localhost:5174', 'x-nf-client-connection-ip': `test-${client++}`, ...headers } })
const googleReply = (html = confirmation, status = 200, url = 'https://docs.google.com/forms/d/e/1FAIpQLSfHKyqn_6glDe7JwQc6VC2UA-R1rx9fckUj_0IiuOXZfTsRxA/formResponse?hl=en') => { const response = new Response(html, { status }); Object.defineProperty(response, 'url', { value: url }); return response }
try {
  Date.now = () => Date.parse('2026-12-01T12:00:00+06:00')
  assert.equal((await handler({ httpMethod: 'GET' })).statusCode, 405)
  assert.equal((await handler(request(null))).statusCode, 400)
  assert.equal((await handler(request(input, { origin: 'https://other.example' }))).statusCode, 403)
  for (const change of [{ email: 'invalid' }, { fullName: ' ' }, { department: 'wrong' }, { session: 'wrong' }]) assert.equal((await handler(request({ ...input, ...change }))).statusCode, 400)
  globalThis.fetch = async (url, options) => {
    assert.match(url, /\/formResponse\?hl=en$/)
    assert.equal(options.method, 'POST')
    const fields = new URLSearchParams(options.body)
    assert.equal(fields.get('entry.1968506730'), input.email)
    assert.equal(fields.get('entry.1881417202'), input.fullName)
    assert.equal(fields.get('entry.436682164'), input.department)
    assert.equal(fields.get('entry.1120545027'), input.session)
    return googleReply()
  }
  const success = await handler(request())
  assert.equal(success.statusCode, 200)
  assert.deepEqual(JSON.parse(success.body), { ok: true, confirmed: true })
  let posts = 0
  globalThis.fetch = async () => { posts++; return googleReply() }
  const duplicate = await handler(request({ ...input, email: ' TEST@EXAMPLE.COM ' }))
  assert.equal(duplicate.statusCode, 409)
  assert.equal(JSON.parse(duplicate.body).code, 'ALREADY_REGISTERED')
  assert.equal(posts, 0)
  const concurrentInput = { ...input, email: 'concurrent@example.com' }
  const concurrent = await Promise.all([handler(request(concurrentInput)), handler(request(concurrentInput))])
  assert.deepEqual(concurrent.map(r => r.statusCode).sort(), [200, 409])
  assert.equal(posts, 1)
  for (const response of [googleReply('<form>Invalid answer</form>'), googleReply(confirmation, 500), googleReply(confirmation, 200, 'https://accounts.google.com/login')]) {
    globalThis.fetch = async () => response
    assert.equal((await handler(request({ ...input, email: `failure-${client}@example.com` }))).statusCode, 502)
  }
  globalThis.fetch = async () => { throw new Error('network error') }
  assert.equal((await handler(request({ ...input, email: `failure-${client}@example.com` }))).statusCode, 502)
  globalThis.fetch = async () => googleReply()
  for (let i = 0; i < 10; i++) assert.equal((await handler(request({ ...input, email: `rate-${i}@example.com` }, { 'x-nf-client-connection-ip': 'rate-test' }))).statusCode, 200)
  assert.equal((await handler(request(input, { 'x-nf-client-connection-ip': 'rate-test' }))).statusCode, 429)
  globalThis.fetch = async () => { throw new Error('request lost') }
  assert.equal((await handler(request({ ...input, email: 'uncertain@example.com' }))).statusCode, 502)
  globalThis.fetch = async () => { throw new Error('must never resend') }
  const uncertain = await handler(request({ ...input, email: 'uncertain@example.com' }))
  assert.equal(uncertain.statusCode, 409)
  assert.equal(JSON.parse(uncertain.body).code, 'REGISTRATION_PENDING')
  const storageFailure = createRegistrationHandler({ getRecords: async () => { throw new Error('unavailable') } })
  assert.equal((await storageFailure(request())).statusCode, 503)
  Date.now = () => Date.parse('2026-12-03T13:30:00+06:00')
  assert.equal((await handler(request())).statusCode, 409)
  console.log('Direct Google POST tests passed: all fields, actual confirmation markup, script-metadata rejection, validation, origin/rate/deadline checks and unconfirmed/error responses.')
} finally { globalThis.fetch = originalFetch; Date.now = originalNow }
