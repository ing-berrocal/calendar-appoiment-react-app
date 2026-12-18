import { useEffect, useState } from 'react'
import {
  Avatar,
  Badge,
  Button,
  Calendar,
  Container,
  Content,
  Header,
  Nav,
  Sidebar,
  Sidenav,
  Stack,
  Panel,
} from 'rsuite'
import {
  Calendar as CalendarIcon,
  Dashboard,
  Gear,
  Notice,
  Peoples,
  Plus,
  Search,
  Setting,
  UserInfo,
} from '@rsuite/icons'
import 'rsuite/dist/rsuite.min.css'
import './App.css'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  listAppointments,
  type AppointmentView,
} from './modules/appointments'
import { CustomersPage } from './modules/customers'
import { ServicesPage } from './modules/services'

function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const activeKey = pathname.startsWith('/services')
    ? 'services'
    : pathname.startsWith('/customers')
      ? 'patients'
      : 'agenda'
  const setActiveKey = (key: string) => {
    if (key === 'services') void navigate('/services')
    else if (key === 'patients') void navigate('/customers')
    else if (key === 'agenda') void navigate('/')
  }
  const [selectedDate, setSelectedDate] = useState(new Date(2026, 11, 17))
  const [expanded, setExpanded] = useState(true)
  const [appointments, setAppointments] = useState<AppointmentView[]>([])
  const [appointmentsLoading, setAppointmentsLoading] = useState(false)
  const [appointmentsError, setAppointmentsError] = useState('')

  useEffect(() => {
    if (activeKey !== 'agenda') {
      return
    }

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
  }, [activeKey, selectedDate])

  const selectedDateLabel = selectedDate.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  })

  return (
    <Container className="app-shell">
      <Sidebar
        className="app-sidebar"
        width={expanded ? 238 : 72}
        collapsible
      >
        <Sidenav expanded={expanded} appearance="subtle" className="sidenav">
          <Sidenav.Header>
            <button
              className="brand"
              type="button"
              aria-label="Ir al inicio"
              onClick={() => setActiveKey('agenda')}
            >
              <span className="brand-mark">C</span>
              {expanded && <span>Clínica Citas</span>}
            </button>
          </Sidenav.Header>

          <Sidenav.Body>
            <Nav activeKey={activeKey} onSelect={setActiveKey}>
              <Nav.Item eventKey="dashboard" icon={<Dashboard />}>
                Resumen
              </Nav.Item>
              <Nav.Item eventKey="agenda" icon={<CalendarIcon />}>
                Agenda
              </Nav.Item>
              <Nav.Item eventKey="patients" icon={<Peoples />}>
                Clientes
              </Nav.Item>
              <Nav.Item eventKey="staff" icon={<UserInfo />}>
                Profesionales
              </Nav.Item>
              <Nav.Item eventKey="services" icon={<Gear />}>
                Servicios
              </Nav.Item>
              <Nav.Item eventKey="settings" icon={<Setting />}>
                Configuración
              </Nav.Item>
            </Nav>
          </Sidenav.Body>

          <Sidenav.Footer>
            <button
              type="button"
              className="collapse-button"
              onClick={() => setExpanded((value) => !value)}
              aria-label={expanded ? 'Contraer menú' : 'Expandir menú'}
            >
              <Gear />
            </button>
          </Sidenav.Footer>
        </Sidenav>
      </Sidebar>

      <Container className="main-container">
        <Header className="topbar">
          <div className="topbar-title">
            <span>
              {activeKey === 'services'
                ? 'Servicios'
                : activeKey === 'patients'
                  ? 'Clientes'
                  : 'Agenda'}
            </span>
            <small>
              {activeKey === 'services'
                ? 'Administración de servicios'
                : activeKey === 'patients'
                  ? 'Administración de clientes'
                  : '17 de diciembre, 2026'}
            </small>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="Buscar">
              <Search />
            </button>
            <button className="icon-button notification-button" type="button" aria-label="Notificaciones">
              <Badge color="red" content="" />
              <Notice />
            </button>
            <Avatar circle size="sm" className="user-avatar">
              AG
            </Avatar>
            <div className="user-copy">
              <strong>Ana García</strong>
              <span>Recepción</span>
            </div>
          </div>
        </Header>

        <Content className="page-content">
          <Routes>
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="*" element={
            <div className="agenda-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">Hoy</p>
              <h1>Agenda de citas</h1>
            </div>
            <Button appearance="primary" size="lg" className="new-appointment">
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
                  <p>Diciembre 2026</p>
                </div>
                <Stack spacing={8}>
                  <Button size="sm">Hoy</Button>
                  <Button size="sm" aria-label="Más opciones">•••</Button>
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
              ) : appointments.length === 0 ? (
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
                    </article>
                  ))}
                </div>
              )}

              <Button block appearance="ghost" className="view-all">
                Ver todas las citas
              </Button>
            </Panel>
          </div>
            </div>
            } />
          </Routes>
        </Content>
      </Container>
    </Container>
  )
}

export default App
