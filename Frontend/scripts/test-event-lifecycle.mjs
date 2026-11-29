import assert from 'node:assert/strict'
import ts from 'typescript'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../src/utils/eventLifecycle.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ES2022 } }).outputText
const { getEventStatus, canRegister, getCountdown } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
const events = JSON.parse(await readFile(new URL('../src/data/scheduledEvents.json', import.meta.url), 'utf8'))
for (const event of events) {
  for (const field of ['startDateTime', 'endDateTime', 'registrationDeadline']) assert.match(event[field], /\+06:00$/)
  const start = Date.parse(event.startDateTime), end = Date.parse(event.endDateTime), deadline = Date.parse(event.registrationDeadline)
  assert.ok(start < end)
  assert.equal(getEventStatus(event, start - 1), 'upcoming')
  assert.equal(getEventStatus(event, start), 'ongoing')
  assert.equal(getEventStatus(event, end - 1), 'ongoing')
  assert.equal(getEventStatus(event, end), 'past')
  assert.equal(canRegister(event, deadline - 1), true)
  assert.equal(canRegister(event, deadline), false)
  assert.equal(canRegister(event, end), false)
  assert.deepEqual(getCountdown(event, start - 90061000), { days: 1, hours: 1, minutes: 1, seconds: 1 })
  assert.deepEqual(getCountdown(event, end), { days: 0, hours: 0, minutes: 0, seconds: 0 })
  assert.equal(canRegister({ ...event, registrationDeadline: new Date(end + 10000).toISOString() }, end), false)
}
console.log(`Passed lifecycle, countdown, deadline and timezone boundary checks for ${events.length} configured event(s).`)
