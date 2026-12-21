import { APPOINTMENT_STATUS_OPTIONS, type AppointmentView } from '../appointments/appointmentApi'
import { formatAppointmentDate } from '../appointments/appointmentDate'
import { addDays } from './calendarDates'

const examples = [
  { name: 'María Pérez', service: 'Consulta general', time: '08:15' },
  { name: 'Carlos Gómez', service: 'Evaluación', time: '08:15' },
  { name: 'Ana Rodríguez', service: 'Seguimiento', time: '14:30' },
  { name: 'Luis Martínez', service: 'Consulta general', time: '19:45' },
]

export async function listCalendarAppointments(
  start: Date,
  end: Date,
): Promise<AppointmentView[]> {
  const appointments: AppointmentView[] = []
  for (let date = addDays(start, 0); date <= end; date = addDays(date, 1)) {
    const day = date.getDate()
    if (day % 3 === 0) continue

    const dateKey = formatAppointmentDate(date)
    const dateId = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + day
    examples.forEach((example, index) => {
      const status = APPOINTMENT_STATUS_OPTIONS[(day + index) % APPOINTMENT_STATUS_OPTIONS.length].label
      appointments.push({
        id: dateId * 10 + index,
        date: dateKey,
        appointmentTime: example.time,
        serviceInstanceId: index + 1,
        customerId: index + 1,
        fullName: example.name,
        email: `cliente${index + 1}@example.com`,
        telephoneNumber: '000-000-0000',
        serviceName: example.service,
        confirmed: status === 'Confirmada',
        status,
        time: 0,
        timeFormatted: example.time,
      })
    })
  }
  return appointments
}
