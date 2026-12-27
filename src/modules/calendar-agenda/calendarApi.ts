import { listAppointmentSchedule, type AppointmentView } from '../appointments/appointmentApi'
import { formatAppointmentDate } from '../appointments/appointmentDate'

export async function listCalendarAppointments(
  tenantId: string,
  start: Date,
  end: Date,
  selectedDate: Date,
  signal?: AbortSignal,
): Promise<AppointmentView[]> {
  const months: Date[] = []
  for (
    let month = new Date(start.getFullYear(), start.getMonth(), 1);
    month <= end;
    month = new Date(month.getFullYear(), month.getMonth() + 1, 1)
  ) {
    months.push(
      month.getFullYear() === selectedDate.getFullYear() &&
        month.getMonth() === selectedDate.getMonth()
        ? selectedDate
        : month,
    )
  }

  const results = await Promise.all(
    months.map((month) => listAppointmentSchedule(tenantId, month, signal)),
  )
  const firstDay = formatAppointmentDate(start)
  const lastDay = formatAppointmentDate(end)
  const appointments = new Map<number, AppointmentView>()
  for (const result of results) {
    for (const appointment of result) {
      if (appointment.date >= firstDay && appointment.date <= lastDay) {
        appointments.set(appointment.id, appointment)
      }
    }
  }
  return [...appointments.values()]
}
