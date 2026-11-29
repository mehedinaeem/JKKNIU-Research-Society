import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Clock, MapPin, ExternalLink, ZoomIn } from 'lucide-react'
import { ScheduledEvent } from '../../data/scheduledEvents'
import { formatEventDate, formatEventTimeRange } from '../../data/eventRegistration'
import { useEventClock } from '../../hooks/useEventClock'
import { canRegister, getCountdown, getEventStatus } from '../../utils/eventLifecycle'
import EventDialog from './EventDialog'
import AnimatedRegistration from './AnimatedRegistration'
import './scheduled-events.css'

function Poster({ event, full = false }: { event: ScheduledEvent; full?: boolean }) {
  const [failed, setFailed] = useState(false)
  return failed ? <div className="se-poster-missing">Official event poster is not available yet.</div> : <img src={event.poster} srcSet={!full && event.posterMobile ? `${event.posterMobile} 800w, ${event.poster} 1600w` : undefined} sizes="(max-width: 700px) calc(100vw - 32px), (max-width: 1280px) 52vw, 646px" width={event.posterWidth} height={event.posterHeight} alt={`${event.title} — official event poster`} onError={() => setFailed(true)} loading="lazy" />
}
export default function ScheduledEventCard({ event, details = false }: { event: ScheduledEvent; details?: boolean }) {
  const now = useEventClock()
  const status = getEventStatus(event, now)
  const available = canRegister(event, now)
  const countdown = getCountdown(event, now)
  const [modal, setModal] = useState<'register' | 'poster' | null>(null)
  const [zoom, setZoom] = useState(false)
  return <article className="se-card">
    <div className="se-poster"><Poster event={event} /><button className="btn-secondary" onClick={() => { setZoom(false); setModal('poster') }}><ZoomIn size={17} /> View Poster</button></div>
    <div className="se-info"><div className="se-dna" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${i * -0.22}s`, top: `${i * 8}%` }} />)}</div><div className={`se-badge se-${status}`} role="status">{status === 'past' ? 'Event Completed' : status === 'ongoing' ? 'Event in Progress' : 'Upcoming Event'} · {event.category}</div>
    {details ? <h1>{event.title}</h1> : <h2>{event.title}</h2>}<p className="se-subtitle">{event.subtitle}</p><div className="se-speaker"><strong>{event.speaker}</strong><p>{event.designation}</p><p>{event.institution}</p></div><p className="se-organizers">Organized by {event.organizers.join(' & ')}</p>
    <ul className="se-facts"><li><CalendarDays size={19} /><span>{formatEventDate(event.startDateTime)}</span></li><li><Clock size={19} /><span>{formatEventTimeRange(event.startDateTime, event.endDateTime)} · Asia/Dhaka (UTC+06:00)</span></li><li><MapPin size={19} /><span>{event.venue} · {event.mode}</span></li></ul>
    {status === 'upcoming' && <div className="se-countdown" role="timer" aria-label={`${countdown.days} days, ${countdown.hours} hours, ${countdown.minutes} minutes, ${countdown.seconds} seconds until event`}>{Object.entries(countdown).map(([label, value]) => <div key={label}><strong>{String(value).padStart(2, '0')}</strong><span>{label}</span></div>)}</div>}
    <div className="se-actions">{status !== 'past' && <button className="btn-primary se-register" disabled={!available} onClick={() => setModal('register')}>{available ? 'Register Now' : 'Registration Closed'}</button>}{!details && <Link className="btn-secondary" to={`/events/${event.slug}`}>View Details →</Link>}</div>
    </div>
    {details && <section className="se-event-recap"><p className="se-description">{event.description}</p><p className="se-note">Registration deadline: {formatEventDate(event.registrationDeadline)}, {formatEventTimeRange(event.registrationDeadline, event.registrationDeadline).split(' to ')[0]} (Asia/Dhaka).{event.scheduleProvisional && ' End time and registration deadline are provisional.'}</p>{event.reportUrl && <a className="se-fallback" href={event.reportUrl} target="_blank" rel="noopener noreferrer">Read event report <ExternalLink size={16} /></a>}</section>}

    {modal === 'register' && available && <EventDialog registration title="Event registration" onClose={() => setModal(null)}><AnimatedRegistration event={event} onDone={() => setModal(null)} /></EventDialog>}
    {modal === 'poster' && <EventDialog title={`Official poster · ${event.title}`} onClose={() => setModal(null)}><button className="btn-secondary" onClick={() => setZoom(value => !value)}>{zoom ? 'Fit poster' : 'Zoom poster'}</button><div className={`se-poster-view ${zoom ? 'se-zoom' : ''}`}><Poster event={event} full /></div></EventDialog>}
  </article>
}
