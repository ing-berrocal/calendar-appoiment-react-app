import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Button, Modal, SelectPicker } from 'rsuite'
import { useTenant } from '../tenants'
import { formatAppointmentDate, getAppointmentDateFromState, parseAppointmentDate } from '../appointments/appointmentDate'
import { listCalendarAppointments } from './calendarApi'
import { getCalendarDays, moveCalendarDate, type CalendarView } from './calendarDates'
import {
  APPOINTMENT_STATUS_OPTIONS,
  isAppointmentStatus,
  type AppointmentStatus,
  type AppointmentView,
} from '../appointments/appointmentApi'
import './appointmentCalendar.css'

const views: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Mes' },
  { value: 'week', label: 'Semana' },
  { value: 'day', label: 'Día' },
]

const appointmentStatusClasses: Record<AppointmentStatus, string> = {
  Creada: 'created',
  Confirmada: 'confirmed',
  Cancelada: 'cancelled',
  'No presentado': 'no-show',
  Atendida: 'attended',
}

function formatDay(date: Date, options: Intl.DateTimeFormatOptions): string {
  return date.toLocaleDateString('es-ES', options)
}

function formatPeriod(days: Date[], view: CalendarView, selectedDate: Date): string {
  if (view === 'month') return formatDay(selectedDate, { month: 'long', year: 'numeric' })
  if (view === 'day') return formatDay(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${formatDay(days[0], { day: 'numeric', month: 'short', year: 'numeric' })} – ${formatDay(days[days.length - 1], { day: 'numeric', month: 'short', year: 'numeric' })}`
}

function AppointmentButton({ appointment, onSelect }: {
  appointment: AppointmentView
  onSelect: (appointment: AppointmentView) => void
}) {
  return (
    <button
      className={`calendar-appointment calendar-status-${appointmentStatusClasses[appointment.status]}`}
      type="button"
      onClick={() => onSelect(appointment)}
    >
      <strong>{appointment.timeFormatted || appointment.appointmentTime} · {appointment.serviceName}</strong>
      <span>{appointment.fullName}</span>
      <span>{appointment.status}</span>
    </button>
  )
}

export function AppointmentCalendarPage() {
  const location = useLocation()
  const { selectedTenant } = useTenant()
  const systemDate = new Date()
  const systemDateKey = formatAppointmentDate(systemDate)
  const systemHour = systemDate.getHours()
  const [selectedDate, setSelectedDate] = useState(
    () => getAppointmentDateFromState(location.state) ?? new Date(),
  )
  const [view, setView] = useState<CalendarView>('week')
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'all'>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [result, setResult] = useState<{
    key: string
    appointments: AppointmentView[]
    error: string
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentView | null>(null)
  const days = useMemo(() => getCalendarDays(selectedDate, view), [selectedDate, view])
  const startKey = formatAppointmentDate(days[0])
  const endKey = formatAppointmentDate(days[days.length - 1])
  const selectedDateKey = formatAppointmentDate(selectedDate)
  const requestKey = `${startKey}:${endKey}:${selectedDateKey}:${attempt}`
  const currentResult = result?.key === requestKey ? result : null
  const loading = currentResult === null
  const error = currentResult?.error ?? ''
  const appointments = useMemo(() => currentResult?.appointments ?? [], [currentResult])
  const filteredAppointments = useMemo(
    () => statusFilter === 'all'
      ? appointments
      : appointments.filter((appointment) => appointment.status === statusFilter),
    [appointments, statusFilter],
  )

  useEffect(() => {
    if (!selectedTenant) return
    let cancelled = false
    const controller = new AbortController()
    void Promise.resolve().then(async () => {
      if (cancelled) return
      try {
        const start = parseAppointmentDate(startKey)
        const end = parseAppointmentDate(endKey)
        const selected = parseAppointmentDate(selectedDateKey)
        if (!start || !end || !selected) throw new Error('Invalid calendar period')
        const result = await listCalendarAppointments(selectedTenant, start, end, selected, controller.signal)
        if (!cancelled) setResult({ key: requestKey, appointments: result, error: '' })
      } catch {
        if (!cancelled) setResult({
          key: requestKey,
          appointments: [],
          error: 'No se pudieron cargar las citas. Intenta nuevamente.',
        })
      }
    })
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [selectedTenant, startKey, endKey, selectedDateKey, requestKey])

  const appointmentsByDate = useMemo(() => {
    const grouped = new Map<string, AppointmentView[]>()
    for (const appointment of filteredAppointments) {
      const group = grouped.get(appointment.date) ?? []
      group.push(appointment)
      grouped.set(appointment.date, group)
    }
    for (const group of grouped.values()) {
      group.sort((a, b) => a.appointmentTime.localeCompare(b.appointmentTime) || a.id - b.id)
    }
    return grouped
  }, [filteredAppointments])

  return (
    <div className="appointment-calendar-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Agenda</p>
          <h1>Calendario de citas</h1>
        </div>
      </div>
      <section className="calendar-filter-panel" aria-label="Filtros de citas">
        <div className="calendar-filter-heading">
          <Button
            size="sm"
            aria-expanded={filtersOpen}
            aria-controls="calendar-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
          </Button>
          {statusFilter !== 'all' && <span>Estado: {statusFilter}</span>}
        </div>
        <div id="calendar-filters" className="calendar-filter-content" hidden={!filtersOpen}>
          <label className="calendar-status-filter" htmlFor="calendar-status-filter">
            Estado
            <SelectPicker
              id="calendar-status-filter"
              size="sm"
              searchable={false}
              cleanable={false}
              value={statusFilter}
              data={[
                { label: 'Todos', value: 'all' },
                ...APPOINTMENT_STATUS_OPTIONS.map(({ label }) => ({ label, value: label })),
              ]}
              onChange={(value) => setStatusFilter(isAppointmentStatus(value) ? value : 'all')}
            />
          </label>
          <div className="calendar-status-legend" aria-label="Leyenda de estados">
            {APPOINTMENT_STATUS_OPTIONS.map(({ label }) => (
              <span
                className={`calendar-status-legend-item calendar-status-${appointmentStatusClasses[label]}`}
                key={label}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="appointment-calendar-panel" aria-label="Calendario de citas">
        <div className="calendar-toolbar">
          <div className="calendar-navigation">
            <Button size="sm" onClick={() => setSelectedDate(new Date())}>Hoy</Button>
            <Button size="sm" aria-label="Período anterior" onClick={() => setSelectedDate((date) => moveCalendarDate(date, view, -1))}>‹</Button>
            <Button size="sm" aria-label="Período siguiente" onClick={() => setSelectedDate((date) => moveCalendarDate(date, view, 1))}>›</Button>
            <h2 aria-live="polite">{formatPeriod(days, view, selectedDate)}</h2>
          </div>
          <div className="calendar-view-switch" role="group" aria-label="Vista del calendario">
            {views.map((option) => (
              <Button key={option.value} size="sm" appearance={view === option.value ? 'primary' : 'default'} aria-pressed={view === option.value} onClick={() => setView(option.value)}>
                {option.label}
              </Button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="services-message" role="status">Cargando citas...</div>
        ) : error ? (
          <div className="services-message" role="alert">
            <span>{error}</span>
            <Button size="sm" onClick={() => setAttempt((value) => value + 1)}>Reintentar</Button>
          </div>
        ) : (
          <>
            {filteredAppointments.length === 0 && (
              <p className="calendar-empty" role="status">
                {appointments.length === 0
                  ? 'No hay citas para este período.'
                  : 'No hay citas con este estado para este período.'}
              </p>
            )}
            <div className="calendar-scroll">
              {view === 'month' ? (
                <div className="calendar-month">
                  {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
                  {days.map((day) => (
                    <div className={`calendar-month-day${day.getMonth() !== selectedDate.getMonth() ? ' is-adjacent' : ''}${formatAppointmentDate(day) === systemDateKey ? ' is-today' : ''}`} key={formatAppointmentDate(day)}>
                      <button className="calendar-date-button" type="button" aria-label={`Ver ${formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}`} onClick={() => { setSelectedDate(day); setView('day') }}>{day.getDate()}</button>
                      {(appointmentsByDate.get(formatAppointmentDate(day)) ?? []).map((appointment) => <AppointmentButton key={appointment.id} appointment={appointment} onSelect={setSelectedAppointment} />)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`calendar-timeline ${view === 'day' ? 'is-day' : ''}`}>
                  <div className="calendar-time-header">Hora</div>
                  {days.map((day) => <div className={`calendar-day-header${formatAppointmentDate(day) === systemDateKey ? ' is-today' : ''}`} key={formatAppointmentDate(day)}>{formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })}</div>)}
                  {Array.from({ length: 24 }, (_, hour) => (
                    <div className="calendar-hour-row" key={hour}>
                      <div className="calendar-hour-label">{String(hour).padStart(2, '0')}:00</div>
                      {days.map((day) => (
                        <div
                          className={`calendar-hour-cell${formatAppointmentDate(day) === systemDateKey ? ' is-today' : ''}${formatAppointmentDate(day) === systemDateKey && hour === systemHour ? ' is-current-hour' : ''}`}
                          key={formatAppointmentDate(day)}
                        >
                          {(appointmentsByDate.get(formatAppointmentDate(day)) ?? []).filter((appointment) => Number(appointment.appointmentTime.slice(0, 2)) === hour).map((appointment) => <AppointmentButton key={appointment.id} appointment={appointment} onSelect={setSelectedAppointment} />)}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
      <Modal open={selectedAppointment !== null} onClose={() => setSelectedAppointment(null)} size="sm">
        <Modal.Header><Modal.Title>Detalle de la cita</Modal.Title></Modal.Header>
        <Modal.Body>
          {selectedAppointment && (
            <dl className="calendar-detail">
              <dt>Fecha</dt><dd>{selectedAppointment.date}</dd>
              <dt>Hora</dt><dd>{selectedAppointment.timeFormatted}</dd>
              <dt>Cliente</dt><dd>{selectedAppointment.fullName}</dd>
              <dt>Servicio</dt><dd>{selectedAppointment.serviceName}</dd>
              <dt>Estado</dt>
              <dd>
                <span className={`calendar-status-badge calendar-status-${appointmentStatusClasses[selectedAppointment.status]}`}>
                  {selectedAppointment.status}
                </span>
              </dd>
              <dt>Correo</dt><dd>{selectedAppointment.email}</dd>
              <dt>Teléfono</dt><dd>{selectedAppointment.telephoneNumber}</dd>
            </dl>
          )}
        </Modal.Body>
        <Modal.Footer><Button onClick={() => setSelectedAppointment(null)}>Cerrar</Button></Modal.Footer>
      </Modal>
    </div>
  )
}
