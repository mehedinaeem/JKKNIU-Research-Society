import ScheduledEvents from '../components/events/ScheduledEvents'
import Events from './Events'
import '../components/events/events.css'
export default function EventCollection({ past = false }: { past?: boolean }) {
  return past ? <Events pastOnly /> : <div className="event-experience"><ScheduledEvents /></div>
}
