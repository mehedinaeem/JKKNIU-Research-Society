import records from './scheduledEvents.json'

export interface ScheduledEvent {
  id: string
  slug: string
  title: string
  subtitle: string
  description: string
  speaker: string
  designation: string
  institution: string
  organizers: string[]
  category: string
  mode: string
  venue: string
  startDateTime: string
  endDateTime: string
  registrationDeadline: string
  timezone: string
  scheduleProvisional?: boolean
  registrationUrl: string
  registrationEmbedUrl: string
  registrationConfirmationMessage?: string
  posterMobile?: string
  posterWidth?: number
  posterHeight?: number
  registrationFields?: { email: string; fullName: string; department: string; session: string }
  departments?: string[]
  sessions?: string[]
  poster: string
  featured: boolean
  gallery: string[]
  reportUrl: string
}
export const scheduledEvents: ScheduledEvent[] = records
