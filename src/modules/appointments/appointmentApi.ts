import { authFetch } from '../../auth/authFetch'
import { getApiUrl } from '../../constants'
import { isPastAppointmentDate, parseAppointmentDate } from './appointmentDate'

export const APPOINTMENT_STATUS_OPTIONS = [
  { value: 'CREATED', label: 'Creada' },
  { value: 'CONFIRMED', label: 'Confirmada' },
  { value: 'CANCELLED', label: 'Cancelada' },
  { value: 'NO_SHOW', label: 'No presentado' },
  { value: 'ATTENDED', label: 'Atendida' },
] as const

export type AppointmentStatusCode =
  (typeof APPOINTMENT_STATUS_OPTIONS)[number]['value']
export type AppointmentStatus =
  (typeof APPOINTMENT_STATUS_OPTIONS)[number]['label']

export interface AppointmentView {
  id: number
  date: string
  appointmentTime: string
  appointmentTimeEnd?: string | null
  serviceId: number | null
  employeeId: number | null
  serviceInstanceId?: number
  customerId: number | null
  fullName: string
  email: string
  telephoneNumber: string
  serviceName: string
  confirmed: boolean
  status: AppointmentStatus
  time: number
  timeFormatted: string
  endTimeFormatted?: string | null
}

export interface AppointmentStatistics {
  year: number
  month: number
  confirmed: number
  pending: number
}

export interface AppointmentDailyStatistics {
  day: number
  count: number
}

export interface CreateAppointmentInput {
  customerId: number
  serviceId: number
  employeeId: number
  date: string
  appointmentTime: string
}

export interface UpdateAppointmentInput {
  customerId?: number
  serviceId: number
  employeeId: number
  date: string
  appointmentTime: string
}

interface AvailableTime {
  timeFormatted: string
  valid: boolean
  count: number
}

interface InstanceAvailability {
  serviceInstanceId: number
  availableTimes: AvailableTime[]
}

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
    (appointment.appointmentTimeEnd === undefined ||
      appointment.appointmentTimeEnd === null ||
      typeof appointment.appointmentTimeEnd === 'string') &&
    (appointment.serviceId === null ||
      typeof appointment.serviceId === 'number') &&
    (appointment.employeeId === null ||
      typeof appointment.employeeId === 'number') &&
    (appointment.serviceInstanceId === undefined ||
      typeof appointment.serviceInstanceId === 'number') &&
    (appointment.customerId === null ||
      typeof appointment.customerId === 'number') &&
    typeof appointment.fullName === 'string' &&
    typeof appointment.email === 'string' &&
    typeof appointment.telephoneNumber === 'string' &&
    typeof appointment.serviceName === 'string' &&
    typeof appointment.confirmed === 'boolean' &&
    isAppointmentStatus(appointment.status) &&
    typeof appointment.time === 'number' &&
    typeof appointment.timeFormatted === 'string' &&
    (appointment.endTimeFormatted === undefined ||
      appointment.endTimeFormatted === null ||
      typeof appointment.endTimeFormatted === 'string')
  )
}

export function isAppointmentStatus(
  value: unknown,
): value is AppointmentStatus {
  return (
    typeof value === 'string' &&
    APPOINTMENT_STATUS_OPTIONS.some((option) => option.label === value)
  )
}

export function getAppointmentStatusCode(
  status: AppointmentStatus,
): AppointmentStatusCode {
  const option = APPOINTMENT_STATUS_OPTIONS.find(
    (candidate) => candidate.label === status,
  )
  if (!option) {
    throw new Error('El estado de la cita no es válido.')
  }

  return option.value
}

function isAvailableTime(value: unknown): value is AvailableTime {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const time = value as Record<string, unknown>
  return (
    typeof time.timeFormatted === 'string' &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time.timeFormatted) &&
    typeof time.valid === 'boolean' &&
    typeof time.count === 'number' &&
    Number.isInteger(time.count) &&
    time.count >= 0
  )
}

function isInstanceAvailability(value: unknown): value is InstanceAvailability {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const instance = value as Record<string, unknown>
  return (
    typeof instance.serviceInstanceId === 'number' &&
    Number.isInteger(instance.serviceInstanceId) &&
    instance.serviceInstanceId > 0 &&
    Array.isArray(instance.availableTimes) &&
    instance.availableTimes.every(isAvailableTime)
  )
}

function isAppointmentStatistics(
  value: unknown,
): value is AppointmentStatistics {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const statistics = value as Record<string, unknown>
  return (
    typeof statistics.year === 'number' &&
    Number.isInteger(statistics.year) &&
    typeof statistics.month === 'number' &&
    Number.isInteger(statistics.month) &&
    statistics.month >= 1 &&
    statistics.month <= 12 &&
    typeof statistics.confirmed === 'number' &&
    Number.isSafeInteger(statistics.confirmed) &&
    statistics.confirmed >= 0 &&
    typeof statistics.pending === 'number' &&
    Number.isSafeInteger(statistics.pending) &&
    statistics.pending >= 0
  )
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await authFetch(getApiUrl(path), init)
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(
      detail || `La solicitud al servidor falló (${response.status}).`,
    )
  }

  return response
}

function tenantPath(tenantId: string, path: string): string {
  if (!tenantId.trim()) {
    throw new Error('Selecciona una empresa para administrar las citas.')
  }
  return `${path}/${encodeURIComponent(tenantId)}`
}

function formatQueryDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function getAppointmentStatistics(
  tenantId: string,
  year: number,
  month: number,
  signal?: AbortSignal,
): Promise<AppointmentStatistics> {
  const lastDate = new Date(0)
  lastDate.setFullYear(year, month, 0)
  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`
  const params = new URLSearchParams({
    startDate: `${monthPrefix}-01`,
    endDate: `${monthPrefix}-${String(lastDate.getDate()).padStart(2, '0')}`,
  })
  const response = await request(
    `${tenantPath(tenantId, '/api/statics/appoinment')}?${params}`,
    { signal },
  )
  const result: unknown = await response.json()

  if (!Array.isArray(result) || !result.every(isAppointmentStatistics)) {
    throw new Error('El servidor devolvió estadísticas de citas no válidas.')
  }

  if (result.length === 0) {
    return { year, month, confirmed: 0, pending: 0 }
  }

  if (result.length !== 1 || result[0].year !== year || result[0].month !== month) {
    throw new Error('El servidor devolvió estadísticas para otro período.')
  }

  return result[0]
}

export async function getAppointmentDailyStatistics(
  tenantId: string,
  year: number,
  month: number,
  signal?: AbortSignal,
): Promise<AppointmentDailyStatistics[]> {
  if (!Number.isInteger(year) || year < 1 || year > 9999 ||
      !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error('Selecciona un mes válido.')
  }

  const lastDate = new Date(0)
  lastDate.setFullYear(year, month, 0)
  const daysInMonth = lastDate.getDate()
  const params = new URLSearchParams({ year: String(year), month: String(month) })
  const response = await request(
    `${tenantPath(tenantId, '/api/statics/appoinment')}/daily?${params}`,
    { signal },
  )
  const result: unknown = await response.json()

  if (!Array.isArray(result) || result.length !== daysInMonth) {
    throw new Error('El servidor devolvió conteos diarios no válidos.')
  }

  const days = new Set<number>()
  for (const item of result as unknown[]) {
    if (typeof item !== 'object' || item === null) {
      throw new Error('El servidor devolvió conteos diarios no válidos.')
    }
    const { day, count } = item as Record<string, unknown>
    if (
      typeof day !== 'number' || !Number.isInteger(day) ||
      day < 1 || day > daysInMonth || days.has(day) ||
      typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0
    ) {
      throw new Error('El servidor devolvió conteos diarios no válidos.')
    }
    days.add(day)
  }

  return result as AppointmentDailyStatistics[]
}

export async function listAppointmentSchedule(
  tenantId: string,
  date: Date,
  signal?: AbortSignal,
): Promise<AppointmentView[]> {
  const queryDate = formatQueryDate(date)
  const response = await request(
    `${tenantPath(tenantId, '/api/appointment')}/schedule?queryDate=${encodeURIComponent(queryDate)}`,
    { signal },
  )
  const appointments: unknown = await response.json()

  if (!Array.isArray(appointments) || !appointments.every(isAppointmentView)) {
    throw new Error('El servidor devolvió una lista de citas no válida.')
  }

  return appointments
}

export async function listAppointments(
  tenantId: string,
  date: Date,
): Promise<AppointmentView[]> {
  const appointments = await listAppointmentSchedule(tenantId, date)
  const queryDate = formatQueryDate(date)
  return appointments.filter((appointment) => appointment.date === queryDate)
}

export async function listAvailableAppointmentTimes(
  tenantId: string,
  date: Date,
  serviceId: number,
  serviceInstanceId: number,
  signal?: AbortSignal,
): Promise<string[]> {
  const params = new URLSearchParams({
    queryDate: formatQueryDate(date),
    serviceId: String(serviceId),
  })
  const response = await request(
    `${tenantPath(tenantId, '/api/schedule')}/instance-by?${params}`,
    { signal },
  )
  const availability: unknown = await response.json()

  if (
    !Array.isArray(availability) ||
    !availability.every(isInstanceAvailability)
  ) {
    throw new Error('El servidor devolvió horarios no válidos.')
  }

  return [
    ...new Set(
      availability
        .filter((instance) => instance.serviceInstanceId === serviceInstanceId)
        .flatMap((instance) => instance.availableTimes)
        .filter((time) => time.valid && time.count > 0)
        .map((time) => time.timeFormatted),
    ),
  ].sort()
}

export async function createAppointment(
  tenantId: string,
  input: CreateAppointmentInput,
): Promise<AppointmentView[]> {
  if (!Number.isInteger(input.customerId) || input.customerId < 1) {
    throw new Error('Selecciona un cliente.')
  }
  if (
    !Number.isInteger(input.serviceId) ||
    input.serviceId < 1
  ) {
    throw new Error('Selecciona un servicio.')
  }
  if (!Number.isInteger(input.employeeId) || input.employeeId < 1) {
    throw new Error('Selecciona una instancia con un empleado asignado.')
  }
  const date = parseAppointmentDate(input.date)
  if (!date) {
    throw new Error('Selecciona una fecha válida.')
  }
  if (isPastAppointmentDate(date)) {
    throw new Error('No se pueden agendar citas en fechas anteriores a hoy.')
  }
  if (!/^\d{2}:\d{2}$/.test(input.appointmentTime)) {
    throw new Error('Selecciona una hora válida.')
  }

  await request(`${tenantPath(tenantId, '/api/appointment')}/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerId: input.customerId,
      serviceId: input.serviceId,
      employeeId: input.employeeId,
      requestDate: input.date,
      requestTime: input.appointmentTime,
    }),
  })

  return listAppointments(tenantId, date)
}

export async function updateAppointment(
  tenantId: string,
  appointmentId: number,
  input: UpdateAppointmentInput,
): Promise<void> {
  if (!Number.isInteger(appointmentId) || appointmentId < 1) {
    throw new Error('Selecciona una cita válida.')
  }
  if (!Number.isInteger(input.serviceId) || input.serviceId < 1) {
    throw new Error('Selecciona un servicio.')
  }
  if (!Number.isInteger(input.employeeId) || input.employeeId < 1) {
    throw new Error('Selecciona una instancia con un empleado asignado.')
  }
  const date = parseAppointmentDate(input.date)
  if (!date) {
    throw new Error('Selecciona una fecha válida.')
  }
  if (isPastAppointmentDate(date)) {
    throw new Error('No se pueden agendar citas en fechas anteriores a hoy.')
  }
  if (!/^\d{2}:\d{2}$/.test(input.appointmentTime)) {
    throw new Error('Selecciona una hora válida.')
  }

  await request(
    `${tenantPath(tenantId, '/api/appointment')}/edit/${encodeURIComponent(appointmentId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(input.customerId !== undefined
          ? { customerId: input.customerId }
          : {}),
        serviceId: input.serviceId,
        employeeId: input.employeeId,
        requestDate: input.date,
        requestTime: input.appointmentTime,
      }),
    },
  )
}

export async function updateAppointmentStatus(
  tenantId: string,
  appointmentId: number,
  status: AppointmentStatusCode,
  note: string,
): Promise<void> {
  if (!Number.isInteger(appointmentId) || appointmentId < 1) {
    throw new Error('Selecciona una cita válida.')
  }
  if (!APPOINTMENT_STATUS_OPTIONS.some((option) => option.value === status)) {
    throw new Error('Selecciona un estado válido para la cita.')
  }
  if (typeof note !== 'string' || note.trim().length === 0) {
    throw new Error('Escribe una nota para cambiar el estado de la cita.')
  }

  await request(`${tenantPath(tenantId, '/api/appointment')}/edit-status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      appointmentId,
      status,
      note: note.trim(),
    }),
  })
}
