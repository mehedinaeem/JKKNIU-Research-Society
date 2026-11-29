import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileRegistrationRecords, registrationKey } from '../server/registration-records.mjs'
const directory = await mkdtemp(join(tmpdir(), 'event-duplicates-'))
try {
  const key = registrationKey('event-one', ' TEST@example.com ')
  assert.equal(key, registrationKey('event-one', 'test@EXAMPLE.com'))
  assert.notEqual(key, registrationKey('event-two', 'test@example.com'))
  const store = fileRegistrationRecords(directory)
  assert.deepEqual((await Promise.all([store.claim(key), store.claim(key)])).sort(), [false, true])
  await store.set(key, { status: 'confirmed' })
  const restarted = fileRegistrationRecords(directory)
  assert.equal(await restarted.claim(key), false)
  assert.equal((await restarted.get(key)).status, 'confirmed')
  assert.equal((await readFile(join(directory, `${key}.json`), 'utf8')).includes('example.com'), false)
  await restarted.release(key)
  assert.equal(await restarted.claim(key), true)
  await assert.rejects(store.claim('../unsafe'))
  const importFile = join(directory, 'emails.txt')
  await writeFile(importFile, ' Imported@example.com \nimported@EXAMPLE.com\n')
  await promisify(execFile)(process.execPath, [fileURLToPath(new URL('./import-registration-emails.mjs', import.meta.url)), 'bioinformatics-research-2026', importFile, '--local'], { cwd: directory })
  const importedRecords = fileRegistrationRecords(join(directory, '.registration-cache'))
  assert.equal((await importedRecords.get(registrationKey('bioinformatics-research-2026', 'imported@example.com'))).status, 'confirmed')
  console.log('Persistent local duplicate checks passed: case normalization, event isolation, concurrent claims, restart persistence, hashed keys and controlled release.')
} finally { await rm(directory, { recursive: true, force: true }) }
