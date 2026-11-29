import { ArrowRight, Dna } from 'lucide-react'
import { Link } from 'react-router-dom'
import { scheduledEvents } from '../../data/scheduledEvents'
import { useEventClock } from '../../hooks/useEventClock'
import { getEventStatus } from '../../utils/eventLifecycle'
import ScheduledEventCard from './ScheduledEventCard'

export default function ScheduledEvents({ past = false, featured = false }: { past?: boolean; featured?: boolean }) {
  const now = useEventClock()
  const events = scheduledEvents.filter(event => (getEventStatus(event, now) === 'past') === past && (!featured || event.featured)).sort((a, b) => past ? b.startDateTime.localeCompare(a.startDateTime) : a.startDateTime.localeCompare(b.startDateTime))
  if (featured) return events.length ? <section className="se-home-events container-max" data-navbar-theme="light" aria-label="Featured events">{events.map(event => <Link key={event.id} to={`/events/${event.slug}`} className="se-home-event-link"><span className="se-home-event-icon" aria-hidden="true"><Dna size={30} strokeWidth={1.5} /></span><span className="se-home-event-copy"><span className="se-home-event-label"><span className="se-home-event-dot" aria-hidden="true" />{getEventStatus(event, now) === 'ongoing' ? 'In progress' : 'Upcoming event'}</span><strong>{event.title}</strong></span><span className="se-home-event-action">View details <ArrowRight size={18} aria-hidden="true" /></span></Link>)}</section> : null
  return <section className="se-section container-max" data-navbar-theme="light"><div className="se-section-heading"><div><span className="ea-eyebrow">Learn. Connect. Discover.</span><h2>{past ? 'Past Events' : 'Upcoming Events'}</h2></div><nav aria-label="Event collections"><Link to="/events/upcoming">Upcoming Events</Link><Link to="/events/past">Past Events</Link></nav></div>{events.map(event => <ScheduledEventCard event={event} key={event.id} />)}{!events.length && <p className="se-empty">{past ? 'Completed sessions will appear here automatically.' : 'No upcoming sessions right now. Explore our past events while we prepare the next one.'}</p>}</section>
}
