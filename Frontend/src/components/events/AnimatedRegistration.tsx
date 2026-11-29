import { FormEvent, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Info, Clock, Dna, ExternalLink, Loader2, MapPin } from 'lucide-react'
import { formatEventDate, formatEventTimeRange } from '../../data/eventRegistration'
import { ScheduledEvent } from '../../data/scheduledEvents'

export default function AnimatedRegistration({ event, onDone }: { event: ScheduledEvent; onDone: () => void }) {
  const [launching, setLaunching] = useState(false)
  const [alreadyRegistered, setAlreadyRegistered] = useState(false)
  const [registered, setRegistered] = useState(false)
  const successTitle = useRef<HTMLHeadingElement>(null)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => { request.current?.abort(); request.current = null }, [])
  useEffect(() => { if (registered || alreadyRegistered) successTitle.current?.focus() }, [registered, alreadyRegistered])
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const [step, setStep] = useState(0)
  const [values, setValues] = useState({ email: '', fullName: '', department: '', session: '' })
  const heading = useRef<HTMLHeadingElement>(null)
  const update = (name: keyof typeof values, value: string) => setValues(previous => ({ ...previous, [name]: value }))
  const move = (next: number) => {
    setStep(next)
    setError('')
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
  }
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); move(step + 1) }
  const register = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submitting.current) return
    if (!values.fullName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) || !event.departments?.includes(values.department) || !event.sessions?.includes(values.session)) {
      setError('Please complete all four fields using the listed department and session options.')
      return
    }
    submitting.current = true
    setLaunching(true)
    setError('')
    const controller = new AbortController()
    request.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 25000)
    try {
      const response = await fetch('/api/event-registration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId: event.id, ...values }), signal: controller.signal })
      const result = await response.json().catch(() => { throw new Error('The registration service could not be reached. Please try again.') })
      if (response.status === 409 && result?.code === 'ALREADY_REGISTERED') {
        if (request.current === controller) setAlreadyRegistered(true)
        return
      }
      if (!response.ok || result?.ok !== true || result?.confirmed !== true) throw new Error(typeof result?.error === 'string' ? result.error : 'Registration could not be confirmed. Please try again.')
      if (request.current === controller) setRegistered(true)
    } catch (cause) {
      if (request.current === controller) setError(cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'Registration could not be confirmed. Your details are kept here.')
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) { request.current = null; submitting.current = false; setLaunching(false) }
    }
  }
  if (registered || alreadyRegistered) return <div className="se-booking-success"><span className={`se-booking-success-icon ${alreadyRegistered ? 'se-already-registered' : ''}`} aria-hidden="true">{alreadyRegistered ? <Info size={42} /> : <Check size={42} />}</span><h3 ref={successTitle} tabIndex={-1}>{alreadyRegistered ? 'Already registered' : 'Registration Successful!'}</h3><p>{alreadyRegistered ? 'This email is already registered for this event. No additional registration was created.' : `Thank you for registering for ${event.title}. We look forward to seeing you at the session.`}</p><button className="btn-primary" type="button" onClick={onDone}>Done</button></div>
  if (!event.registrationFields) return <p>Register using the <a className="se-fallback" href={event.registrationUrl} target="_blank" rel="noopener noreferrer">official form <ExternalLink size={16} /></a>.</p>
  const labels = ['Your details', 'Academic details', 'Review & confirm']
  const descriptions = ['Start with your name and contact information.', 'Tell us about your department and academic session.', 'Check your information before completing registration.']
  return <div className={`se-professional ${launching ? 'se-launching' : ''}`}>
    <aside className="se-booking-summary">
      <div className="se-booking-art" aria-hidden="true"><span /><span /><Dna size={42} strokeWidth={1.3} /></div>
      <span className="se-booking-tag">{event.category} · {event.mode}</span>
      <h3>{event.title}</h3>
      <p className="se-booking-subtitle">{event.subtitle}</p>
      <ul className="se-booking-facts">
        <li><CalendarDays size={18} /><span>{formatEventDate(event.startDateTime)}</span></li>
        <li><Clock size={18} /><span>{formatEventTimeRange(event.startDateTime, event.endDateTime)}<small>Asia/Dhaka · UTC+06:00</small></span></li>
        <li><MapPin size={18} /><span>{event.venue}</span></li>
      </ul>
      <div className="se-booking-host"><span>Organized by</span><p>{event.organizers.join(' & ')}</p></div>
    </aside>
    <div className="se-booking-form">
      <div className="se-booking-progress"><span>EVENT REGISTRATION</span><span>Step {step + 1} of 3</span></div>
      <ol className="se-booking-steps" aria-label="Registration progress">{labels.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined} className={step >= index ? 'is-active' : ''}><span>{step > index ? <Check size={14} /> : index + 1}</span><small>{label}</small></li>)}</ol>
      <div className="se-step-panel se-booking-panel" key={step}>
        <h3 ref={heading} tabIndex={-1}>{labels[step]}</h3>
        <p className="se-booking-description">{descriptions[step]}</p>
        {step < 2 ? <form onSubmit={submit}>
          {step === 0 ? <><label htmlFor="se-full-name">Full name <span aria-hidden="true">*</span><input id="se-full-name" name="fullName" autoComplete="name" required maxLength={150} value={values.fullName} onChange={e => update('fullName', e.target.value)} placeholder="Enter your full name" pattern=".*\S.*" /></label><label htmlFor="se-email">Email address <span aria-hidden="true">*</span><input id="se-email" name="email" type="email" autoComplete="email" required maxLength={254} value={values.email} onChange={e => update('email', e.target.value)} placeholder="you@example.com" /></label></> : <><label htmlFor="se-department">Department <span aria-hidden="true">*</span><select id="se-department" name="department" required value={values.department} onChange={e => update('department', e.target.value)}><option value="">Choose your department</option>{event.departments?.map(value => <option key={value}>{value}</option>)}</select></label><label htmlFor="se-session">Academic session <span aria-hidden="true">*</span><select id="se-session" name="session" required value={values.session} onChange={e => update('session', e.target.value)}><option value="">Choose your academic session</option>{event.sessions?.map(value => <option key={value}>{value}</option>)}</select></label></>}
          <div className="se-form-actions">{step > 0 && <button type="button" className="btn-secondary" onClick={() => move(step - 1)}><ArrowLeft size={16} /> Back</button>}<button type="submit" className="btn-primary">{step === 0 ? 'Continue' : 'Review details'} <ArrowRight size={16} /></button></div>
        </form> : <><dl className="se-review">{[['Full name', values.fullName], ['Email', values.email], ['Department', values.department], ['Academic session', values.session]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="se-form-actions"><button className="btn-secondary" disabled={launching} onClick={() => move(0)}><ArrowLeft size={16} /> Edit details</button><form className="se-final-submit" onSubmit={register}><button type="submit" disabled={launching} className="btn-primary se-submit-launch"><span>{launching ? 'Submitting…' : 'Submit'}</span>{launching ? <Loader2 size={18} className="se-submit-spinner" /> : <ArrowRight size={18} />}</button></form></div></>}
      </div>
      {error && <p className="se-registration-error" role="alert">{error}</p>}
      <p className="se-booking-footer" role="status">{launching ? 'Confirming your registration…' : 'All fields are required. You can review your details before submitting.'}</p>
    </div>
  </div>
}
