import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AutoComplete,
  Button,
  DatePicker,
  Form,
  Input,
  Panel,
  SelectPicker,
} from 'rsuite'
import esES from 'rsuite/esm/locales/es_ES'
import {
  APPOINTMENT_STATUS_OPTIONS,
  createAppointment,
  getAppointmentStatusCode,
  listAvailableAppointmentTimes,
  isAppointmentStatus,
  updateAppointment,
  updateAppointmentStatus,
  type AppointmentStatusCode,
  type AppointmentView,
} from './appointmentApi'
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
import { useTenant } from '../tenants'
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

type EditableAppointment = Pick<
  AppointmentView,
  | 'id'
  | 'date'
  | 'appointmentTime'
  | 'timeFormatted'
  | 'customerId'
  | 'fullName'
  | 'serviceName'
  | 'serviceId'
  | 'employeeId'
  | 'status'
> & { serviceInstanceId?: number }

function isEditableAppointment(value: unknown): value is EditableAppointment {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const appointment = value as Record<string, unknown>
  return (
    typeof appointment.id === 'number' &&
    Number.isInteger(appointment.id) &&
    typeof appointment.date === 'string' &&
    parseAppointmentDate(appointment.date) !== null &&
    typeof appointment.appointmentTime === 'string' &&
    typeof appointment.timeFormatted === 'string' &&
    (appointment.serviceInstanceId === undefined ||
      typeof appointment.serviceInstanceId === 'number') &&
    (appointment.serviceId === null ||
      typeof appointment.serviceId === 'number') &&
    (appointment.employeeId === null ||
      typeof appointment.employeeId === 'number') &&
    (appointment.customerId === null ||
      typeof appointment.customerId === 'number') &&
    typeof appointment.fullName === 'string' &&
    typeof appointment.serviceName === 'string' &&
    isAppointmentStatus(appointment.status)
  )
}

function getEditAppointment(
  state: unknown,
  routeAppointmentId: string | undefined,
): EditableAppointment | null {
  if (!routeAppointmentId || typeof state !== 'object' || state === null) {
    return null
  }

  const stateAppointment = (state as Record<string, unknown>).appointment
  const appointmentId = Number(routeAppointmentId)
  return (
    Number.isInteger(appointmentId) &&
    isEditableAppointment(stateAppointment) &&
    stateAppointment.id === appointmentId
  )
    ? stateAppointment
    : null
}

function getDateKey(date: Date | null): string | null {
  return date && !Number.isNaN(date.getTime())
    ? formatAppointmentDate(date)
    : null
}

export function AppointmentFormPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { selectedTenant } = useTenant()
  const { appointmentId: routeAppointmentId } = useParams()
  const isEditMode = routeAppointmentId !== undefined
  const editAppointment = getEditAppointment(location.state, routeAppointmentId)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersLoading, setCustomersLoading] = useState(!isEditMode)
  const [customersError, setCustomersError] = useState('')
  const [services, setServices] = useState<Service[]>([])
  const [servicesLoading, setServicesLoading] = useState(true)
  const [servicesError, setServicesError] = useState('')
  const [serviceLoadAttempt, setServiceLoadAttempt] = useState(0)
  const [serviceInstances, setServiceInstances] = useState<ServiceInstance[]>([])
  const [serviceInstancesLoading, setServiceInstancesLoading] = useState(false)
  const [instancesServiceId, setInstancesServiceId] = useState<number | null>(null)
  const serviceRequestId = useRef(0)
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null)
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0)
  const [resolvedEditServiceId, setResolvedEditServiceId] = useState<
    number | null
  >(null)
  const [form, setForm] = useState<AppointmentForm>(() => {
    const initialDate = editAppointment
      ? parseAppointmentDate(editAppointment.date) ?? new Date()
      : getAppointmentDateFromState(location.state) ?? new Date()
    return {
      customerId: editAppointment?.customerId ?? null,
      customerSearch: editAppointment?.fullName ?? '',
      serviceId: null,
      serviceInstanceId: editAppointment?.serviceInstanceId ?? null,
      date: isPastAppointmentDate(initialDate) ? new Date() : initialDate,
      appointmentTime: editAppointment
        ? editAppointment.timeFormatted ||
          editAppointment.appointmentTime.slice(0, 5)
        : '',
    }
  })
  const [formError, setFormError] = useState(
    isEditMode && !editAppointment
      ? 'No se encontró la cita. Vuelve a la agenda y selecciónala nuevamente.'
      : '',
  )
  const [saving, setSaving] = useState(false)
  const [selectedStatus, setSelectedStatus] =
    useState<AppointmentStatusCode | null>(() =>
      editAppointment
        ? getAppointmentStatusCode(editAppointment.status)
        : null,
    )
  const [statusNote, setStatusNote] = useState('')
  const [statusError, setStatusError] = useState('')
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const dateKey = getDateKey(form.date)
  const selectedServiceId = form.serviceId ?? resolvedEditServiceId
  const selectedInstance =
    instancesServiceId === selectedServiceId && !serviceInstancesLoading
      ? serviceInstances.find(
          (instance) => instance.serviceInstanceId === form.serviceInstanceId,
        )
      : undefined
  const availabilityKey =
    selectedServiceId !== null &&
    form.serviceInstanceId !== null &&
    dateKey &&
    form.date &&
    !isPastAppointmentDate(form.date)
      ? JSON.stringify([
          selectedServiceId,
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
  const matchingEditServices = editAppointment
    ? services.filter((service) =>
        editAppointment.serviceId !== null
          ? service.serviceId === editAppointment.serviceId
          : service.title === editAppointment.serviceName,
      )
    : []
  const editServiceResolutionError =
    isEditMode &&
    editAppointment &&
    selectedServiceId === null &&
    !servicesLoading &&
    !servicesError &&
    matchingEditServices.length !== 1
      ? matchingEditServices.length === 0
        ? 'No se pudo identificar el servicio de esta cita. Selecciona un servicio para continuar.'
        : 'Hay varios servicios con el mismo nombre; no se puede identificar el servicio de esta cita.'
      : ''
  const displayedFormError = formError || editServiceResolutionError
  const customerOptions = customers.map((customer) => ({
    label: `${customer.fullname} · ${customer.documentNumber || customer.email} (#${customer.id})`,
    value: `${customer.fullname} · ${customer.documentNumber || customer.email} (#${customer.id})`,
    customerId: customer.id,
  }))

  const loadServiceInstances = useCallback(
    async (
      serviceId: number | null,
      currentInstanceId: number | null = null,
      currentEmployeeId: number | null = null,
    ) => {
      const requestId = ++serviceRequestId.current
      setServiceInstances([])
      setInstancesServiceId(null)
      setFormError('')

      if (serviceId === null || !selectedTenant) {
        setServiceInstancesLoading(false)
        return
      }

      setServiceInstancesLoading(true)
      try {
        const nextInstances = await listServiceInstances(selectedTenant, serviceId)
        if (requestId === serviceRequestId.current) {
          let instanceId = currentInstanceId
          if (instanceId === null && currentEmployeeId !== null) {
            const byEmployee = nextInstances.filter(
              (instance) => instance.employeeId === currentEmployeeId,
            )
            instanceId = (
              byEmployee.find((instance) => instance.status === 'ACTIVE') ??
              byEmployee[0]
            )?.serviceInstanceId ?? null
            if (instanceId !== null) {
              const resolvedId = instanceId
              setForm((current) => ({ ...current, serviceInstanceId: resolvedId }))
            }
          }
          const selectableInstances = nextInstances.filter(
            (instance) =>
              instance.status === 'ACTIVE' ||
              instance.serviceInstanceId === instanceId,
          )
          setServiceInstances(selectableInstances)
          setInstancesServiceId(serviceId)
          if (
            currentInstanceId !== null &&
            !selectableInstances.some(
              (instance) => instance.serviceInstanceId === currentInstanceId,
            )
          ) {
            setForm((current) => ({ ...current, serviceInstanceId: null }))
            setFormError(
              'La instancia actual ya no está disponible. Selecciona otra.',
            )
          }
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
    },
    [selectedTenant],
  )

  useEffect(() => {
    if (isEditMode || !selectedTenant) {
      return
    }

    let cancelled = false

    void listCustomers(selectedTenant)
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
  }, [isEditMode, selectedTenant])

  useEffect(() => {
    if (!selectedTenant) return

    let cancelled = false

    void listServices(selectedTenant)
      .then((nextServices) => {
        if (!cancelled) {
          const availableServices = nextServices.filter(
            (service) =>
              service.state || service.title === editAppointment?.serviceName,
          )
          setServices(availableServices)

          if (editAppointment) {
            const matchingServices = editAppointment.serviceId !== null
              ? availableServices.filter(
                  (service) => service.serviceId === editAppointment.serviceId,
                )
              : availableServices.filter(
                  (service) => service.title === editAppointment.serviceName,
                )
            if (matchingServices.length === 1) {
              const serviceId = matchingServices[0].serviceId
              setResolvedEditServiceId(serviceId)
              void loadServiceInstances(
                serviceId,
                editAppointment.serviceInstanceId ?? null,
                editAppointment.employeeId,
              )
            }
          }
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
  }, [editAppointment, loadServiceInstances, serviceLoadAttempt, selectedTenant])

  useEffect(() => {
    return () => {
      serviceRequestId.current += 1
    }
  }, [])

  useEffect(() => {
    const serviceId = selectedServiceId
    const instanceId = form.serviceInstanceId
    const date = dateKey ? parseAppointmentDate(dateKey) : null
    if (!availabilityKey || serviceId === null || instanceId === null || !date || !selectedTenant) {
      return
    }

    const controller = new AbortController()
    let cancelled = false

    void listAvailableAppointmentTimes(
      selectedTenant,
      date,
      serviceId,
      instanceId,
      controller.signal,
    )
      .then((times) => {
        if (!cancelled) {
          const currentAppointmentTime = editAppointment
            ? editAppointment.timeFormatted ||
              editAppointment.appointmentTime.slice(0, 5)
            : ''
          const availableTimes =
            editAppointment &&
            editAppointment.serviceInstanceId === instanceId &&
            editAppointment.date === formatAppointmentDate(date)
              ? [...new Set([...times, currentAppointmentTime])].sort()
              : times
          setAvailability({
            key: availabilityKey,
            times: availableTimes,
            error: '',
          })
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
  }, [
    availabilityKey,
    dateKey,
    editAppointment,
    form.serviceInstanceId,
    selectedServiceId,
    selectedTenant,
  ])

  function handleFormChange(value: AppointmentForm) {
    const availabilityChanged =
      value.serviceId !== selectedServiceId ||
      value.serviceInstanceId !== form.serviceInstanceId ||
      getDateKey(value.date) !== dateKey

    if (availabilityChanged) {
      setAvailabilityAttempt((attempt) => attempt + 1)
    }

    const serviceChanged = value.serviceId !== selectedServiceId
    setForm({
      ...value,
      customerId:
        customerOptions.find((option) => option.value === value.customerSearch)
          ?.customerId ?? null,
      serviceInstanceId: serviceChanged ? null : value.serviceInstanceId,
      appointmentTime: availabilityChanged ? '' : value.appointmentTime,
    })
  }

  function returnToAgenda(date = form.date) {
    void navigate('/', {
      state: date ? { date: formatAppointmentDate(date) } : null,
    })
  }

  async function handleUpdateStatus() {
    if (!editAppointment || selectedStatus === null) {
      setStatusError('Selecciona un estado para la cita.')
      return
    }
    if (!selectedTenant) {
      setStatusError('Selecciona una empresa en Configuración.')
      return
    }

    const note = statusNote.trim()
    if (!note) {
      setStatusError('Escribe una nota para cambiar el estado de la cita.')
      return
    }

    setUpdatingStatus(true)
    setStatusError('')
    try {
      await updateAppointmentStatus(
        selectedTenant,
        editAppointment.id,
        selectedStatus,
        note,
      )
      returnToAgenda(parseAppointmentDate(editAppointment.date))
    } catch (error) {
      setStatusError(
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar el estado de la cita. Intenta nuevamente.',
      )
    } finally {
      setUpdatingStatus(false)
    }
  }

  async function handleSubmit() {
    if (!selectedTenant) {
      setFormError('Selecciona una empresa en Configuración.')
      return
    }
    if (!editAppointment && form.customerId === null) {
      setFormError('Selecciona un cliente.')
      return
    }
    if (form.serviceInstanceId === null) {
      setFormError('Selecciona una instancia del servicio.')
      return
    }
    if (
      !editAppointment &&
      (selectedServiceId === null || !selectedInstance)
    ) {
      setFormError('Selecciona una instancia disponible para el servicio.')
      return
    }
    if (!editAppointment && selectedInstance?.employeeId == null) {
      setFormError('La instancia seleccionada no tiene un empleado asignado.')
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
      const input = {
        serviceInstanceId: form.serviceInstanceId,
        date: formatAppointmentDate(form.date),
        appointmentTime: form.appointmentTime,
      }

      if (editAppointment) {
        if (selectedServiceId === null || selectedInstance?.employeeId == null) {
          setFormError('La instancia seleccionada no tiene un empleado asignado.')
          return
        }
        await updateAppointment(selectedTenant, editAppointment.id, {
          date: input.date,
          appointmentTime: input.appointmentTime,
          serviceId: selectedServiceId,
          employeeId: selectedInstance.employeeId,
          ...(editAppointment.customerId !== null
            ? { customerId: editAppointment.customerId }
            : {}),
        })
      } else if (
        form.customerId !== null &&
        selectedServiceId !== null &&
        selectedInstance?.employeeId != null
      ) {
        await createAppointment(selectedTenant, {
          customerId: form.customerId,
          serviceId: selectedServiceId,
          employeeId: selectedInstance.employeeId,
          date: input.date,
          appointmentTime: input.appointmentTime,
        })
      } else {
        setFormError('Selecciona un cliente.')
        return
      }
      returnToAgenda(form.date)
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : editAppointment
            ? 'No se pudo actualizar la cita. Intenta nuevamente.'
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
          <h1>{isEditMode ? 'Editar cita' : 'Nueva cita'}</h1>
          <p className="appointment-form-description">
            {isEditMode
              ? 'Actualiza la fecha, hora o servicio de la cita.'
              : 'Completa los datos para agendar una cita.'}
          </p>
        </div>
      </div>

      {customersError && !isEditMode && (
        <div className="services-error" role="alert">
          {customersError}
        </div>
      )}

      <Panel bordered className="appointment-form-panel">
        {editAppointment && (
          <section className="appointment-status-form">
            <div className="appointment-status-heading">
              <h2>Estado de la cita</h2>
              <span>Estado actual: {editAppointment.status}</span>
            </div>
            <p className="appointment-status-help">
              La nota se registra junto con el cambio de estado.
            </p>
            <label className="appointment-field" htmlFor="appointment-status">
              Estado nuevo
              <SelectPicker
                id="appointment-status"
                block
                cleanable={false}
                searchable={false}
                value={selectedStatus}
                data={APPOINTMENT_STATUS_OPTIONS.map(({ label, value }) => ({
                  label,
                  value,
                }))}
                onChange={(value) => {
                  const option = APPOINTMENT_STATUS_OPTIONS.find(
                    (candidate) => candidate.value === value,
                  )
                  setSelectedStatus(option?.value ?? null)
                }}
              />
            </label>
            <label
              className="appointment-field appointment-status-note"
              htmlFor="appointment-status-note"
            >
              Nota <span aria-hidden="true">*</span>
              <Input
                as="textarea"
                id="appointment-status-note"
                rows={4}
                required
                value={statusNote}
                disabled={updatingStatus}
                placeholder="Escribe una nota sobre este cambio de estado"
                onChange={(value) => setStatusNote(value)}
              />
            </label>
            {statusError && (
              <div className="services-error form-error" role="alert">
                {statusError}
              </div>
            )}
            <div className="appointment-form-actions">
              <Button
                appearance="primary"
                loading={updatingStatus}
                disabled={
                  updatingStatus ||
                  !statusNote.trim() ||
                  selectedStatus ===
                    getAppointmentStatusCode(editAppointment.status)
                }
                onClick={() => void handleUpdateStatus()}
              >
                Actualizar estado
              </Button>
            </div>
          </section>
        )}
        <Form
          className="appointment-form"
          formValue={{ ...form, serviceId: selectedServiceId }}
          onChange={(value) => handleFormChange(value as AppointmentForm)}
          onSubmit={() => void handleSubmit()}
        >
          {editAppointment ? (
            <div className="appointment-field appointment-customer-readonly">
              <span>Cliente</span>
              <strong>{editAppointment.fullName || 'Sin cliente asignado'}</strong>
            </div>
          ) : (
            <Form.Group
              controlId="appointment-customer"
              className="appointment-field"
            >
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
          )}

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
                void loadServiceInstances(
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
            <Form.Label>Empleado / instancia</Form.Label>
            <Form.Control
              name="serviceInstanceId"
              accepter={SelectPicker}
              block
              cleanable={false}
              searchable
              loading={serviceInstancesLoading}
              placeholder={
                selectedServiceId === null
                  ? 'Selecciona primero un servicio'
                  : serviceInstancesLoading
                    ? 'Cargando instancias...'
                    : serviceInstances.length === 0
                      ? 'No hay instancias disponibles'
                      : 'Selecciona una instancia'
              }
              disabled={
                selectedServiceId === null ||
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
            {!isEditMode &&
              form.serviceInstanceId !== null &&
              selectedInstance &&
              selectedInstance.employeeId == null && (
                <Form.Text>
                  La instancia seleccionada no tiene un empleado asignado.
                </Form.Text>
              )}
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

          {displayedFormError && (
            <div className="services-error form-error" role="alert">
              {displayedFormError}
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
                (isEditMode && !editAppointment) ||
                (!isEditMode &&
                  (customersLoading || Boolean(customersError))) ||
                servicesLoading ||
                Boolean(servicesError) ||
                serviceInstancesLoading ||
                (!isEditMode && selectedInstance?.employeeId == null) ||
                !currentAvailability ||
                Boolean(currentAvailability.error) ||
                !currentAvailability.times.includes(form.appointmentTime)
              }
            >
              {isEditMode ? 'Guardar cambios' : 'Guardar cita'}
            </Button>
          </div>
        </Form>
      </Panel>
    </section>
  )
}
