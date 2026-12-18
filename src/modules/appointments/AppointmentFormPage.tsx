import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AutoComplete, Button, DatePicker, Form, Panel, SelectPicker } from 'rsuite'
import esES from 'rsuite/esm/locales/es_ES'
import { createAppointment, listAvailableAppointmentTimes } from './appointmentApi'
import {
  getAppointmentDateFromState,
  formatAppointmentDate,
  isPastAppointmentDate,
  parseAppointmentDate,
} from './appointmentDate'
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
  customerSearch: string
  serviceId: number | null
  serviceInstanceId: number | null
  date: Date | null
  appointmentTime: string
}

interface AvailabilityResult {
  key: string
  times: string[]
  error: string
}

function getDateKey(date: Date | null): string | null {
  return date && !Number.isNaN(date.getTime())
    ? formatAppointmentDate(date)
    : null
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
  const serviceRequestId = useRef(0)
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null)
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0)
  const [form, setForm] = useState<AppointmentForm>(() => {
    const initialDate = getAppointmentDateFromState(location.state) ?? new Date()
    return {
      customerId: null,
      customerSearch: '',
      serviceId: null,
      serviceInstanceId: null,
      date: isPastAppointmentDate(initialDate) ? new Date() : initialDate,
      appointmentTime: '',
    }
  })
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const dateKey = getDateKey(form.date)
  const availabilityKey =
    form.serviceId !== null &&
    form.serviceInstanceId !== null &&
    dateKey &&
    form.date &&
    !isPastAppointmentDate(form.date)
      ? JSON.stringify([
          form.serviceId,
          form.serviceInstanceId,
          dateKey,
          availabilityAttempt,
        ])
      : null
  const currentAvailability =
    availabilityKey && availability?.key === availabilityKey
      ? availability
      : null
  const availabilityLoading = Boolean(availabilityKey && !currentAvailability)
  const customerOptions = customers.map((customer) => ({
    label: `${customer.fullname} · ${customer.documentNumber || customer.email} (#${customer.id})`,
    value: `${customer.fullname} · ${customer.documentNumber || customer.email} (#${customer.id})`,
    customerId: customer.id,
  }))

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

  useEffect(() => {
    return () => {
      serviceRequestId.current += 1
    }
  }, [])

  useEffect(() => {
    const serviceId = form.serviceId
    const instanceId = form.serviceInstanceId
    const date = dateKey ? parseAppointmentDate(dateKey) : null
    if (!availabilityKey || serviceId === null || instanceId === null || !date) {
      return
    }

    const controller = new AbortController()
    let cancelled = false

    void listAvailableAppointmentTimes(
      date,
      serviceId,
      instanceId,
      controller.signal,
    )
      .then((times) => {
        if (!cancelled) {
          setAvailability({ key: availabilityKey, times, error: '' })
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability({
            key: availabilityKey,
            times: [],
            error: 'No se pudieron cargar los horarios. Intenta nuevamente.',
          })
        }
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [availabilityKey, dateKey, form.serviceId, form.serviceInstanceId])

  async function handleServiceChange(serviceId: number | null) {
    if (serviceId === form.serviceId) {
      return
    }

    const requestId = ++serviceRequestId.current
    setServiceInstances([])
    setFormError('')

    if (serviceId === null) {
      setServiceInstancesLoading(false)
      return
    }

    setServiceInstancesLoading(true)
    try {
      const nextInstances = await listServiceInstances(serviceId)
      if (requestId === serviceRequestId.current) {
        setServiceInstances(nextInstances.filter((instance) => instance.status))
      }
    } catch (error) {
      if (requestId === serviceRequestId.current) {
        setFormError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar las instancias del servicio.',
        )
      }
    } finally {
      if (requestId === serviceRequestId.current) {
        setServiceInstancesLoading(false)
      }
    }
  }

  function handleFormChange(value: AppointmentForm) {
    const availabilityChanged =
      value.serviceId !== form.serviceId ||
      value.serviceInstanceId !== form.serviceInstanceId ||
      getDateKey(value.date) !== dateKey

    if (availabilityChanged) {
      setAvailabilityAttempt((attempt) => attempt + 1)
    }

    setForm((current) => {
      const serviceChanged = value.serviceId !== current.serviceId

      return {
        ...value,
        customerId:
          customerOptions.find((option) => option.value === value.customerSearch)
            ?.customerId ?? null,
        serviceInstanceId: serviceChanged ? null : value.serviceInstanceId,
        appointmentTime: availabilityChanged ? '' : value.appointmentTime,
      }
    })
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
    if (isPastAppointmentDate(form.date)) {
      setFormError('No se pueden agendar citas en fechas anteriores a hoy.')
      return
    }
    if (
      !currentAvailability ||
      currentAvailability.error ||
      !currentAvailability.times.includes(form.appointmentTime)
    ) {
      setFormError('Selecciona una hora disponible.')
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
          onChange={(value) => handleFormChange(value as AppointmentForm)}
          onSubmit={() => void handleSubmit()}
        >
          <Form.Group controlId="appointment-customer" className="appointment-field">
            <Form.Label>Cliente</Form.Label>
            <Form.Control
              name="customerSearch"
              accepter={AutoComplete}
              autoComplete="off"
              disabled={customersLoading || Boolean(customersError)}
              placeholder={
                customersLoading
                  ? 'Cargando clientes...'
                  : customers.length === 0
                    ? 'No hay clientes disponibles'
                    : 'Escribe para buscar un cliente'
              }
              data={customerOptions}
            />
            <Form.Text>Selecciona un cliente de las sugerencias.</Form.Text>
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
                shouldDisableDate={isPastAppointmentDate}
              />
            </Form.Group>

            <Form.Group controlId="appointment-time" className="appointment-field">
              <Form.Label>Hora</Form.Label>
              <Form.Control
                name="appointmentTime"
                accepter={SelectPicker}
                block
                cleanable={false}
                searchable
                loading={availabilityLoading}
                disabled={
                  !currentAvailability ||
                  Boolean(currentAvailability.error) ||
                  currentAvailability.times.length === 0
                }
                placeholder={
                  !availabilityKey
                    ? 'Selecciona servicio, instancia y fecha'
                    : availabilityLoading
                      ? 'Cargando horarios...'
                      : currentAvailability?.error
                        ? 'No se pudieron cargar los horarios'
                        : currentAvailability?.times.length === 0
                          ? 'No hay horarios disponibles'
                          : 'Selecciona una hora'
                }
                data={(currentAvailability?.times ?? []).map((time) => ({
                  label: time,
                  value: time,
                }))}
              />
            </Form.Group>
          </div>

          {currentAvailability &&
            (currentAvailability.error || currentAvailability.times.length === 0) && (
              <div className="services-error form-error" role="alert">
                {currentAvailability.error ||
                  'No hay horarios disponibles para esta instancia y fecha.'}{' '}
                <Button
                  appearance="link"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setForm((current) => ({ ...current, appointmentTime: '' }))
                    setAvailabilityAttempt((attempt) => attempt + 1)
                  }}
                >
                  Reintentar
                </Button>
              </div>
            )}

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
                Boolean(servicesError) ||
                !currentAvailability ||
                Boolean(currentAvailability.error) ||
                !currentAvailability.times.includes(form.appointmentTime)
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
