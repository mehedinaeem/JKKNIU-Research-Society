/** The same FormData + no-cors POST used by Basics of Research. */
export async function submitGoogleRegistration(
  registrationUrl: string,
  fields: Record<string, string>,
  values: Record<string, string>,
  signal?: AbortSignal
): Promise<'sent-unverified'> {
  const action = new URL(registrationUrl)
  if (action.origin !== 'https://docs.google.com' || !/^\/forms\/d\/e\/[\w-]+\/viewform$/.test(action.pathname)) {
    throw new Error('The event registration URL is invalid.')
  }
  action.pathname = action.pathname.replace(/\/viewform$/, '/formResponse')
  action.search = ''
  const payload = new FormData()
  for (const [name, entry] of Object.entries(fields)) payload.append(`entry.${entry}`, values[name])
  const response = await fetch(action.href, { method: 'POST', body: payload, mode: 'no-cors', signal })
  // An opaque response has status 0 and an unreadable body. Resolving fetch is
  // evidence of a sent request, never proof of a saved Google Form response.
  if (response.type !== 'opaque' && !response.ok) throw new Error('Submission failed. Please try again.')
  return 'sent-unverified'
}
