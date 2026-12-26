import { useState } from 'react'
import {
  Avatar,
  Badge,
  Container,
  Content,
  Header,
  Nav,
  Sidebar,
  Sidenav,
} from 'rsuite'
import {
  Calendar as CalendarIcon,
  Dashboard,
  Exit as ExitIcon,
  Gear,
  Notice,
  Peoples,
  Search,
  Setting,
  UserInfo,
} from '@rsuite/icons'
import 'rsuite/dist/rsuite.min.css'
import './App.css'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { AppointmentFormPage, AppointmentsPage } from './modules/appointments'
import { AppointmentCalendarPage } from './modules/calendar-agenda'
import { CustomersPage } from './modules/customers'
import { EmployeesPage } from './modules/employees'
import { ServiceDetailPage, ServicesPage } from './modules/services'

function App() {
  const { user, logout } = useAuth()
  const { pathname, key: locationKey } = useLocation()
  const navigate = useNavigate()
  const isAppointmentEditRoute = pathname.startsWith(
    '/appoiment/admin/edit/',
  )
  const isAppointmentFormRoute =
    pathname === '/appoiment/admin/add' || isAppointmentEditRoute
  const activeKey = pathname === '/calendar'
    ? 'calendar'
    : pathname.startsWith('/services')
    ? 'services'
    : pathname.startsWith('/customers')
      ? 'patients'
      : pathname.startsWith('/employees')
        ? 'employees'
      : 'agenda'
  const setActiveKey = (key: string) => {
    if (key === 'services') void navigate('/services')
    else if (key === 'patients') void navigate('/customers')
    else if (key === 'employees') void navigate('/employees')
    else if (key === 'agenda') void navigate('/')
    else if (key === 'calendar') void navigate('/calendar')
  }
  const [expanded, setExpanded] = useState(true)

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
              <Nav.Item eventKey="calendar" icon={<CalendarIcon />}>
                Calendario de citas
              </Nav.Item>
              <Nav.Item eventKey="patients" icon={<Peoples />}>
                Clientes
              </Nav.Item>
              <Nav.Item eventKey="employees" icon={<UserInfo />}>
                Empleados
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
              {isAppointmentFormRoute
                ? isAppointmentEditRoute
                  ? 'Editar cita'
                  : 'Nueva cita'
                : activeKey === 'calendar'
                  ? 'Calendario de citas'
                : activeKey === 'services'
                ? 'Servicios'
                : activeKey === 'patients'
                  ? 'Clientes'
                  : activeKey === 'employees'
                    ? 'Empleados'
                  : 'Agenda'}
            </span>
            <small>
              {isAppointmentFormRoute
                ? isAppointmentEditRoute
                  ? 'Editar una cita'
                  : 'Agendar una cita'
                : activeKey === 'calendar'
                  ? 'Visualización de citas'
                : activeKey === 'services'
                ? 'Administración de servicios'
                : activeKey === 'patients'
                  ? 'Administración de clientes'
                  : activeKey === 'employees'
                    ? 'Administración de empleados'
                  : '17 de diciembre, 2026'}
            </small>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="Buscar">
              <Search />
            </button>
            <button
              className="icon-button notification-button"
              type="button"
              aria-label="Notificaciones"
            >
              <Badge color="red" content="" />
              <Notice />
            </button>
            <Avatar circle size="sm" className="user-avatar">
              {user?.initials}
            </Avatar>
            <div className="user-copy">
              <strong>{user?.name}</strong>
              {user?.email && <span>{user.email}</span>}
            </div>
            <button
              className="icon-button"
              type="button"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              onClick={logout}
            >
              <ExitIcon />
            </button>
          </div>
        </Header>

        <Content className="page-content">
          <Routes>
            <Route path="/calendar" element={<AppointmentCalendarPage />} />
            <Route
              path="/appoiment/admin/add"
              element={<AppointmentFormPage />}
            />
            <Route
              path="/appoiment/admin/edit/:appointmentId"
              element={<AppointmentFormPage key={pathname} />}
            />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route
              path="/services/:serviceId"
              element={<ServiceDetailPage />}
            />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="*" element={<AppointmentsPage key={locationKey} />} />
          </Routes>
        </Content>
      </Container>
    </Container>
  )
}

export default App
