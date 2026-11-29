import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export function registrationKey(eventId, email) {
  return createHash('sha256').update(`${eventId}\0${email.trim().toLowerCase()}`).digest('hex')
}

export function fileRegistrationRecords(directory) {
  const path = key => {
    if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Invalid registration key')
    return join(directory, `${key}.json`)
  }
  return {
    async claim(key) {
      await mkdir(directory, { recursive: true, mode: 0o700 })
      let file
      try { file = await open(path(key), 'wx', 0o600) } catch (error) {
        if (error.code === 'EEXIST') return false
        throw error
      }
      try { await file.writeFile(JSON.stringify({ status: 'pending', createdAt: new Date().toISOString() })) } finally { await file.close() }
      return true
    },
    async get(key) {
      const value = await readFile(path(key), 'utf8')
      // Another local worker may have created the exclusive file but not yet written it.
      return value ? JSON.parse(value) : { status: 'pending' }
    },
    async set(key, value) {
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const temp = `${path(key)}.${randomUUID()}.tmp`
      await writeFile(temp, JSON.stringify(value), { mode: 0o600 })
      await rename(temp, path(key))
    },
    async release(key) { await unlink(path(key)) }
  }
}

export async function registrationRecords(request) {
  // Only the local Vite middleware sets this flag, never browser input.
  if (request.local === true) return fileRegistrationRecords(join(process.cwd(), '.registration-cache'))
  const { connectLambda, getStore } = await import('@netlify/blobs')
  if (request.blobs) connectLambda(request)
  const store = getStore({ name: 'event-registration-records', consistency: 'strong' })
  return {
    async claim(key) { return (await store.setJSON(key, { status: 'pending', createdAt: new Date().toISOString() }, { onlyIfNew: true })).modified },
    async get(key) { return store.get(key, { type: 'json' }) },
    async set(key, value) { await store.setJSON(key, value) },
    async release(key) { await store.delete(key) }
  }
}
