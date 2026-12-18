export interface AppointmentView {
  id: number
  date: string
  appointmentTime: string
  serviceInstanceId: number
  customerId: number
  fullName: string
  email: string
  telephoneNumber: string
  serviceName: string
  confirmed: boolean
  time: number
  timeFormatted: string
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'
).replace(/\/+$/, '')

function isAppointmentView(value: unknown): value is AppointmentView {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const appointment = value as Record<string, unknown>

  return (
    typeof appointment.id === 'number' &&
    Number.isInteger(appointment.id) &&
    typeof appointment.date === 'string' &&
    typeof appointment.appointmentTime === 'string' &&
    typeof appointment.serviceInstanceId === 'number' &&
    typeof appointment.customerId === 'number' &&
    typeof appointment.fullName === 'string' &&
    typeof appointment.email === 'string' &&
    typeof appointment.telephoneNumber === 'string' &&
    typeof appointment.serviceName === 'string' &&
    typeof appointment.confirmed === 'boolean' &&
    typeof appointment.time === 'number' &&
    typeof appointment.timeFormatted === 'string'
  )
}

async function request(path: string): Promise<Response> {
  const response = await fetch(`${API_BASE_URL}${path}`)
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(
      detail || `La solicitud al servidor falló (${response.status}).`,
    )
  }

  return response
}

function formatQueryDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function listAppointments(date: Date): Promise<AppointmentView[]> {
  const queryDate = encodeURIComponent(formatQueryDate(date))
  const response = await request(`/api/appointment/schedule?queryDate=${queryDate}`)
  const appointments: unknown = await response.json()

  if (!Array.isArray(appointments) || !appointments.every(isAppointmentView)) {
    throw new Error('El servidor devolvió una lista de citas no válida.')
  }

  return appointments
}
