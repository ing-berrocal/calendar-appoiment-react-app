import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge, Button, Calendar, Input, Modal, Panel, Stack } from 'rsuite'
import { Plus } from '@rsuite/icons'
import {
  inactivateAppointment,
  listAppointments,
  type AppointmentView,
} from './appointmentApi'
import {
  formatAppointmentDate,
  getAppointmentDateFromState,
} from './appointmentDate'
import './appointments.css'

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
  const [appointmentActionError, setAppointmentActionError] = useState('')
  const [appointmentToInactivate, setAppointmentToInactivate] =
    useState<AppointmentView | null>(null)
  const [inactivationNote, setInactivationNote] = useState('')
  const [inactivatingAppointmentIds, setInactivatingAppointmentIds] = useState(
    () => new Set<number>(),
  )
  const [appointmentsRefresh, setAppointmentsRefresh] = useState(0)
  const isInactivationPending =
    appointmentToInactivate !== null &&
    inactivatingAppointmentIds.has(appointmentToInactivate.id)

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
  }, [appointmentsRefresh, selectedDate])

  function closeInactivationDialog() {
    if (isInactivationPending) {
      return
    }

    setAppointmentToInactivate(null)
    setInactivationNote('')
    setAppointmentActionError('')
  }

  async function handleInactivateAppointment(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    if (!appointmentToInactivate) {
      return
    }

    const note = inactivationNote.trim()
    if (!note) {
      setAppointmentActionError('Escribe una nota para inactivar la cita.')
      return
    }

    const appointmentId = appointmentToInactivate.id
    setAppointmentActionError('')
    setInactivatingAppointmentIds((current) => new Set(current).add(appointmentId))

    try {
      await inactivateAppointment(appointmentId, note)
      setAppointmentsRefresh((current) => current + 1)
      setAppointmentToInactivate(null)
      setInactivationNote('')
    } catch (error) {
      setAppointmentActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo inactivar la cita. Intenta nuevamente.',
      )
    } finally {
      setInactivatingAppointmentIds((current) => {
        const next = new Set(current)
        next.delete(appointmentId)
        return next
      })
    }
  }

  const selectedDateLabel = selectedDate.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  })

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
          <span className="stat-label">Citas hoy</span>
          <strong>8</strong>
          <small className="positive">+2 desde ayer</small>
        </Panel>
        <Panel bordered className="stat-card">
          <span className="stat-label">Confirmadas</span>
          <strong>6</strong>
          <small>75% del total</small>
        </Panel>
        <Panel bordered className="stat-card">
          <span className="stat-label">Pendientes</span>
          <strong>2</strong>
          <small>Requieren confirmación</small>
        </Panel>
      </div>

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
                    className={
                      appointment.confirmed
                        ? 'status confirmed'
                        : 'status waiting'
                    }
                  >
                    {appointment.confirmed ? 'Confirmada' : 'En espera'}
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
                    <Button
                      appearance="subtle"
                      color="red"
                      size="sm"
                      className="deactivate-button"
                      loading={inactivatingAppointmentIds.has(appointment.id)}
                      disabled={inactivatingAppointmentIds.has(appointment.id)}
                      onClick={() => {
                        setAppointmentActionError('')
                        setInactivationNote('')
                        setAppointmentToInactivate(appointment)
                      }}
                    >
                      Inactivar
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <Button block appearance="ghost" className="view-all">
            Ver todas las citas
          </Button>
        </Panel>
      </div>

      <Modal
        open={appointmentToInactivate !== null}
        onClose={closeInactivationDialog}
        size="sm"
        className="inactivation-modal"
      >
        <Modal.Header>
          <Modal.Title>Inactivar cita</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            Añade una nota para registrar la inactivación de{' '}
            <strong>{appointmentToInactivate?.fullName}</strong>.
          </p>
          <form
            id="inactivation-form"
            onSubmit={(event) => void handleInactivateAppointment(event)}
          >
            <label className="appointment-field inactivation-note-field">
              <span>Nota <span aria-hidden="true">*</span></span>
              <Input
                as="textarea"
                rows={4}
                autoFocus
                required
                value={inactivationNote}
                disabled={isInactivationPending}
                placeholder="Escribe el motivo de la inactivación"
                onChange={(value) => setInactivationNote(value)}
              />
            </label>
          </form>
          {appointmentActionError && (
            <div className="services-error form-error" role="alert">
              {appointmentActionError}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            appearance="subtle"
            onClick={closeInactivationDialog}
            disabled={isInactivationPending}
          >
            Cancelar
          </Button>
          <Button
            appearance="primary"
            type="submit"
            form="inactivation-form"
            loading={isInactivationPending}
            disabled={isInactivationPending || !inactivationNote.trim()}
          >
            Confirmar inactivación
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}
