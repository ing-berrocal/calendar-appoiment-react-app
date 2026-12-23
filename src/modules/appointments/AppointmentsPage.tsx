import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge, Button, Calendar, Panel, Stack } from 'rsuite'
import { Plus } from '@rsuite/icons'
import {
  getAppointmentStatistics,
  listAppointments,
  type AppointmentStatistics,
  type AppointmentStatus,
  type AppointmentView,
} from './appointmentApi'
import {
  formatAppointmentDate,
  getAppointmentDateFromState,
} from './appointmentDate'
import './appointments.css'

const appointmentStatusClasses: Record<AppointmentStatus, string> = {
  Creada: 'created',
  Confirmada: 'confirmed',
  Cancelada: 'cancelled',
  'No presentado': 'no-show',
  Atendida: 'attended',
}

type StatisticsState =
  | { key: string; status: 'loading' }
  | { key: string; status: 'error' }
  | { key: string; status: 'success'; data: AppointmentStatistics }

export function AppointmentsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(
    () =>
      getAppointmentDateFromState(location.state) ?? new Date(2026, 11, 17),
  )
  const [appointments, setAppointments] = useState<AppointmentView[]>([])
  const [appointmentsLoading, setAppointmentsLoading] = useState(false)
  const [appointmentsError, setAppointmentsError] = useState('')
  const [statisticsState, setStatisticsState] = useState<StatisticsState | null>(
    null,
  )
  const selectedYear = selectedDate.getFullYear()
  const selectedMonth = selectedDate.getMonth() + 1
  const statisticsKey = `${selectedYear}-${selectedMonth}`

  useEffect(() => {
    const controller = new AbortController()
    const key = `${selectedYear}-${selectedMonth}`

    void Promise.resolve().then(() => {
      if (controller.signal.aborted) {
        return
      }

      setStatisticsState({ key, status: 'loading' })
      return getAppointmentStatistics(selectedYear, selectedMonth, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) {
            setStatisticsState({ key, status: 'success', data })
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setStatisticsState({ key, status: 'error' })
          }
        })
    })

    return () => controller.abort()
  }, [selectedYear, selectedMonth])

  useEffect(() => {
    let cancelled = false

    void Promise.resolve().then(() => {
      if (cancelled) {
        return
      }

      setAppointmentsLoading(true)
      setAppointmentsError('')

      return listAppointments(selectedDate)
        .then((nextAppointments) => {
          if (!cancelled) {
            setAppointments(nextAppointments)
          }
        })
        .catch(() => {
          if (!cancelled) {
            setAppointments([])
            setAppointmentsError(
              'No se pudieron cargar las citas. Intenta nuevamente.',
            )
          }
        })
        .finally(() => {
          if (!cancelled) {
            setAppointmentsLoading(false)
          }
        })
    })

    return () => {
      cancelled = true
    }
  }, [selectedDate])

  const selectedDateLabel = selectedDate.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  })
  const selectedMonthLabel = selectedDate.toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  })
  const currentStatistics =
    statisticsState?.key === statisticsKey ? statisticsState : null

  return (
    <div className="agenda-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Hoy</p>
          <h1>Agenda de citas</h1>
        </div>
        <Button
          appearance="primary"
          size="lg"
          className="new-appointment"
          onClick={() =>
            void navigate('/appoiment/admin/add', {
              state: { date: formatAppointmentDate(selectedDate) },
            })
          }
        >
          <Plus /> Nueva cita
        </Button>
      </div>

      <div className="stats-grid">
        <Panel bordered className="stat-card">
          <span className="stat-label">Confirmadas</span>
          <strong>
            {currentStatistics?.status === 'success'
              ? currentStatistics.data.confirmed
              : '—'}
          </strong>
          <small>{selectedMonthLabel}</small>
        </Panel>
        <Panel bordered className="stat-card">
          <span className="stat-label">Pendientes</span>
          <strong>
            {currentStatistics?.status === 'success'
              ? currentStatistics.data.pending
              : '—'}
          </strong>
          <small>{selectedMonthLabel}</small>
        </Panel>
      </div>

      {currentStatistics?.status === 'error' ? (
        <div className="services-error agenda-error" role="alert">
          No se pudieron cargar las estadísticas del mes.
        </div>
      ) : currentStatistics?.status !== 'success' ? (
        <div className="services-message" role="status">
          Cargando estadísticas...
        </div>
      ) : null}

      <div className="workspace-grid">
        <Panel bordered className="calendar-panel">
          <div className="panel-heading">
            <div>
              <h2>Calendario</h2>
              <p>
                {selectedDate.toLocaleDateString('es-ES', {
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>
            <Stack spacing={8}>
              <Button size="sm" onClick={() => setSelectedDate(new Date())}>
                Hoy
              </Button>
              <Button size="sm" aria-label="Más opciones">
                •••
              </Button>
            </Stack>
          </div>
          <Calendar
            compact
            isoWeek
            value={selectedDate}
            onChange={setSelectedDate}
            onSelect={setSelectedDate}
            bordered
          />
        </Panel>

        <Panel bordered className="agenda-panel">
          <div className="panel-heading">
            <div>
              <h2>Próximas citas</h2>
              <p>{selectedDateLabel}</p>
            </div>
            <Badge content={appointments.length} color="blue" />
          </div>

          {appointmentsError && (
            <div className="services-error agenda-error" role="alert">
              {appointmentsError}
            </div>
          )}
          {appointmentsLoading ? (
            <div className="services-message" role="status">
              Cargando citas...
            </div>
          ) : appointmentsError ? null : appointments.length === 0 ? (
            <div className="services-message">
              <strong>No hay citas para este día</strong>
              <span>Selecciona otra fecha en el calendario.</span>
            </div>
          ) : (
            <div className="appointment-list">
              {appointments.map((appointment) => (
                <article className="appointment" key={appointment.id}>
                  <time>
                    {appointment.timeFormatted || appointment.appointmentTime}
                  </time>
                  <div className="appointment-accent" />
                  <div className="appointment-details">
                    <h3>{appointment.serviceName}</h3>
                    <p>
                      {appointment.fullName} · {appointment.email}
                    </p>
                  </div>
                  <span
                    className={`status ${appointmentStatusClasses[appointment.status]}`}
                  >
                    {appointment.status}
                  </span>
                  <div className="appointment-actions">
                    <Button
                      appearance="subtle"
                      size="sm"
                      onClick={() =>
                        void navigate(
                          `/appoiment/admin/edit/${appointment.id}`,
                          {
                            state: {
                              appointment,
                              date: appointment.date,
                            },
                          },
                        )
                      }
                    >
                      Editar
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <Button
            block
            appearance="ghost"
            className="view-all"
            onClick={() =>
              void navigate('/calendar', {
                state: { date: formatAppointmentDate(selectedDate) },
              })
            }
          >
            Ver todas las citas
          </Button>
        </Panel>
      </div>

    </div>
  )
}
