export interface EventSchedule {
  startDateTime: string
  endDateTime: string
  registrationDeadline: string
}
export function getEventStatus(event: EventSchedule, now = Date.now()) {
  if (now >= Date.parse(event.endDateTime)) return 'past'
  return now >= Date.parse(event.startDateTime) ? 'ongoing' : 'upcoming'
}
export function canRegister(event: EventSchedule, now = Date.now()) {
  return getEventStatus(event, now) !== 'past' && now < Date.parse(event.registrationDeadline)
}
export function getCountdown(event: EventSchedule, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((Date.parse(event.startDateTime) - now) / 1000))
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 }
}
