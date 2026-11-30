import assert from 'node:assert/strict'
import ts from 'typescript'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../src/utils/googleRegistration.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText
const { submitGoogleRegistration } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
const [event] = JSON.parse(await readFile(new URL('../src/data/scheduledEvents.json', import.meta.url), 'utf8'))
const originalFetch = globalThis.fetch
const values = { email: 'test@example.com', fullName: 'Test Researcher', department: 'Computer Science and Engineering', session: '2025-26' }
try {
  let calls = 0
  globalThis.fetch = async (url, options) => {
    calls++
    assert.equal(url, 'https://docs.google.com/forms/d/e/1FAIpQLSfHKyqn_6glDe7JwQc6VC2UA-R1rx9fckUj_0IiuOXZfTsRxA/formResponse')
    assert.equal(options.method, 'POST')
    assert.equal(options.mode, 'no-cors')
    assert.equal(options.headers, undefined)
    assert.ok(options.body instanceof FormData)
    assert.equal(options.body.get('entry.1968506730'), values.email)
    assert.equal(options.body.get('entry.1881417202'), values.fullName)
    assert.equal(options.body.get('entry.436682164'), values.department)
    assert.equal(options.body.get('entry.1120545027'), values.session)
    return { type: 'opaque', get ok() { throw new Error('Must not infer success from opaque response') } }
  }
  assert.equal(await submitGoogleRegistration(event.registrationUrl, event.registrationFields, values), 'sent-unverified')
  assert.equal(calls, 1)
  await assert.rejects(submitGoogleRegistration('https://example.com/form', event.registrationFields, values))
  globalThis.fetch = async () => { throw new Error('Network failed') }
  await assert.rejects(submitGoogleRegistration(event.registrationUrl, event.registrationFields, values), /Network failed/)
  globalThis.fetch = async () => ({ type: 'basic', ok: false })
  await assert.rejects(submitGoogleRegistration(event.registrationUrl, event.registrationFields, values), /Submission failed/)
  globalThis.fetch = async () => ({ type: 'basic', ok: true })
  assert.equal(await submitGoogleRegistration(event.registrationUrl, event.registrationFields, values), 'sent-unverified')
  console.log('Direct submission tests passed: exact previous-event FormData/no-cors mechanism, endpoint, four mappings, honest opaque status and network/HTTP failures.')
} finally { globalThis.fetch = originalFetch }
