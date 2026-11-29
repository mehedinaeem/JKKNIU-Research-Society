import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ScheduledEvent } from '../data/scheduledEvents'
import ScheduledEventCard from '../components/events/ScheduledEventCard'
import EventGallery from '../components/events/EventGallery'
import '../components/events/events.css'

export default function ScheduledEventDetails({ event }: { event: ScheduledEvent }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const oldTitle = document.title
    document.title = `${event.title} | JKKNIU Research Society`
    const metadata = [
      ['name', 'description', event.subtitle], ['property', 'og:title', event.title],
      ['property', 'og:description', event.subtitle], ['property', 'og:image', new URL(event.poster, location.origin).href],
      ['property', 'og:url', new URL(`/events/${event.slug}`, location.origin).href], ['property', 'og:type', 'website']
    ]
    const restore = metadata.map(([attribute, key, value]) => {
      const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
      const element = existing || document.createElement('meta')
      const old = element.getAttribute('content')
      element.setAttribute(attribute, key); element.content = value
      if (!existing) document.head.append(element)
      return () => { if (!existing) element.remove(); else if (old === null) element.removeAttribute('content'); else element.content = old }
    })
    return () => { document.title = oldTitle; restore.forEach(reset => reset()) }
  }, [event])
  return <div className="event-experience"><div className="container-max se-section"><Link className="ea-back" to="/events">← Back to Events</Link><ScheduledEventCard event={event} details /><EventGallery images={event.gallery} title={event.title} /></div></div>
}
