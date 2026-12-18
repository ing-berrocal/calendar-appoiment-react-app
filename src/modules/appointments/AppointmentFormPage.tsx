import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, DatePicker, Form, Panel, SelectPicker } from 'rsuite'
import esES from 'rsuite/esm/locales/es_ES'
import { createAppointment } from './appointmentApi'
import { getAppointmentDateFromState, formatAppointmentDate } from './appointmentDate'
import { listCustomers, type Customer } from '../customers/customerApi'
import {
  listServiceInstances,
  listServices,
  type Service,
  type ServiceInstance,
} from '../services/serviceApi'
import './appointments.css'

interface AppointmentForm {
  customerId: number | null
  serviceId: number | null
  serviceInstanceId: number | null
  date: Date | null
  appointmentTime: string
}

export function AppointmentFormPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersLoading, setCustomersLoading] = useState(true)
  const [customersError, setCustomersError] = useState('')
  const [services, setServices] = useState<Service[]>([])
  const [servicesLoading, setServicesLoading] = useState(true)
  const [servicesError, setServicesError] = useState('')
  const [serviceLoadAttempt, setServiceLoadAttempt] = useState(0)
  const [serviceInstances, setServiceInstances] = useState<ServiceInstance[]>([])
  const [serviceInstancesLoading, setServiceInstancesLoading] = useState(false)
  const [form, setForm] = useState<AppointmentForm>({
    customerId: null,
    serviceId: null,
    serviceInstanceId: null,
    date: getAppointmentDateFromState(location.state) ?? new Date(),
    appointmentTime: '09:00',
  })
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false

    void listCustomers()
      .then((nextCustomers) => {
        if (!cancelled) {
          setCustomers(nextCustomers.filter((customer) => customer.state))
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCustomersError(
            error instanceof Error
              ? error.message
              : 'No se pudieron cargar los clientes.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCustomersLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    void listServices()
      .then((nextServices) => {
        if (!cancelled) {
          setServices(nextServices.filter((service) => service.state))
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setServices([])
          setServicesError(
            error instanceof Error
              ? error.message
              : 'No se pudieron cargar los servicios.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setServicesLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [serviceLoadAttempt])

  async function handleServiceChange(serviceId: number | null) {
    setForm((current) => ({
      ...current,
      serviceId,
      serviceInstanceId: null,
    }))
    setServiceInstances([])
    setFormError('')

    if (serviceId === null) {
      setServiceInstancesLoading(false)
      return
    }

    setServiceInstancesLoading(true)
    try {
      const nextInstances = await listServiceInstances(serviceId)
      setServiceInstances(nextInstances.filter((instance) => instance.status))
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudieron cargar las instancias del servicio.',
      )
    } finally {
      setServiceInstancesLoading(false)
    }
  }

  function returnToAgenda(date = form.date) {
    void navigate('/', {
      state: date ? { date: formatAppointmentDate(date) } : null,
    })
  }

  async function handleSubmit() {
    if (form.customerId === null) {
      setFormError('Selecciona un cliente.')
      return
    }
    if (form.serviceInstanceId === null) {
      setFormError('Selecciona una instancia del servicio.')
      return
    }
    if (!form.date || Number.isNaN(form.date.getTime())) {
      setFormError('Selecciona una fecha válida.')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      await createAppointment({
        customerId: form.customerId,
        serviceInstanceId: form.serviceInstanceId,
        date: formatAppointmentDate(form.date),
        appointmentTime: form.appointmentTime,
      })
      returnToAgenda(form.date)
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo crear la cita. Intenta nuevamente.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="appointment-form-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Agenda</p>
          <h1>Nueva cita</h1>
          <p className="appointment-form-description">
            Completa los datos para agendar una cita.
          </p>
        </div>
      </div>

      {customersError && (
        <div className="services-error" role="alert">
          {customersError}
        </div>
      )}

      <Panel bordered className="appointment-form-panel">
        <Form
          className="appointment-form"
          formValue={form}
          onChange={(value) => setForm(value as AppointmentForm)}
          onSubmit={() => void handleSubmit()}
        >
          <Form.Group controlId="appointment-customer" className="appointment-field">
            <Form.Label>Cliente</Form.Label>
            <Form.Control
              name="customerId"
              accepter={SelectPicker}
              block
              cleanable={false}
              searchable
              loading={customersLoading}
              disabled={customersLoading || Boolean(customersError)}
              placeholder={
                customersLoading
                  ? 'Cargando clientes...'
                  : customers.length === 0
                    ? 'No hay clientes disponibles'
                    : 'Selecciona un cliente'
              }
              data={customers.map((customer) => ({
                label: customer.fullname,
                value: customer.id,
              }))}
            />
          </Form.Group>

          <Form.Group controlId="appointment-service" className="appointment-field">
            <Form.Label>Servicio</Form.Label>
            <Form.Control
              name="serviceId"
              accepter={SelectPicker}
              block
              cleanable={false}
              searchable
              loading={servicesLoading}
              disabled={servicesLoading || Boolean(servicesError)}
              placeholder={
                servicesLoading
                  ? 'Cargando servicios...'
                  : services.length === 0
                    ? 'No hay servicios disponibles'
                    : 'Selecciona un servicio'
              }
              data={services.map((service) => ({
                label: service.title,
                value: service.serviceId,
              }))}
              onChange={(serviceId) =>
                void handleServiceChange(
                  typeof serviceId === 'number' ? serviceId : null,
                )
              }
            />
            {servicesError && (
              <div className="services-error form-error" role="alert">
                {servicesError}{' '}
                <Button
                  appearance="link"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setServicesLoading(true)
                    setServicesError('')
                    setServiceLoadAttempt((attempt) => attempt + 1)
                  }}
                >
                  Reintentar
                </Button>
              </div>
            )}
          </Form.Group>

          <Form.Group controlId="appointment-instance" className="appointment-field">
            <Form.Label>Profesional / instancia</Form.Label>
            <Form.Control
              name="serviceInstanceId"
              accepter={SelectPicker}
              block
              cleanable={false}
              searchable
              loading={serviceInstancesLoading}
              placeholder={
                form.serviceId === null
                  ? 'Selecciona primero un servicio'
                  : serviceInstancesLoading
                    ? 'Cargando instancias...'
                    : serviceInstances.length === 0
                      ? 'No hay instancias disponibles'
                      : 'Selecciona una instancia'
              }
              disabled={
                form.serviceId === null ||
                serviceInstancesLoading ||
                serviceInstances.length === 0
              }
              data={serviceInstances.map((instance) => ({
                label:
                  instance.employeeName ||
                  `Instancia ${instance.serviceInstanceId}`,
                value: instance.serviceInstanceId,
              }))}
            />
          </Form.Group>

          <div className="appointment-field-row">
            <Form.Group controlId="appointment-date" className="appointment-field">
              <Form.Label>Fecha</Form.Label>
              <Form.Control
                name="date"
                accepter={DatePicker}
                block
                cleanable={false}
                editable={false}
                format="dd/MM/yyyy"
                isoWeek
                locale={esES.DatePicker}
                oneTap
              />
            </Form.Group>

            <Form.Group controlId="appointment-time" className="appointment-field">
              <Form.Label>Hora</Form.Label>
              <Form.Control
                name="appointmentTime"
                type="time"
                required
              />
            </Form.Group>
          </div>

          {formError && (
            <div className="services-error form-error" role="alert">
              {formError}
            </div>
          )}

          <div className="appointment-form-actions">
            <Button
              appearance="subtle"
              type="button"
              onClick={() => returnToAgenda()}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              appearance="primary"
              type="submit"
              loading={saving}
              disabled={
                customersLoading ||
                Boolean(customersError) ||
                servicesLoading ||
                Boolean(servicesError)
              }
            >
              Guardar cita
            </Button>
          </div>
        </Form>
      </Panel>
    </section>
  )
}
