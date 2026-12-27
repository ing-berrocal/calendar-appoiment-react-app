import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Form, Modal, SelectPicker } from 'rsuite'
import { useNavigate, useParams } from 'react-router-dom'
import { listEmployees, type Employee } from '../employees/employeeApi'
import {
  createServiceInstance,
  deleteServiceInstance,
  listServiceInstances,
  listServices,
  updateServiceInstanceEmployee,
  type Service,
  type ServiceInstance,
} from './serviceApi'
import { useTenant } from '../tenants'

function ServiceDetailPage() {
  const navigate = useNavigate()
  const { selectedTenant } = useTenant()
  const { serviceId } = useParams<{ serviceId: string }>()
  const parsedServiceId = Number(serviceId)
  const invalidServiceId =
    !Number.isInteger(parsedServiceId) || parsedServiceId < 1
  const [service, setService] = useState<Service | null>(null)
  const [instances, setInstances] = useState<ServiceInstance[]>([])
  const [loading, setLoading] = useState(true)
  const [loadedServiceId, setLoadedServiceId] = useState<number | null>(null)
  const [pageError, setPageError] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [selectedInstance, setSelectedInstance] =
    useState<ServiceInstance | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [employeesLoading, setEmployeesLoading] = useState(false)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(
    null,
  )
  const [instanceActive, setInstanceActive] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [savingAssignment, setSavingAssignment] = useState(false)
  const employeeRequestId = useRef(0)
  const [createForService, setCreateForService] = useState<number | null>(null)
  const [creatingForService, setCreatingForService] = useState<number | null>(null)
  const [createEmployees, setCreateEmployees] = useState<Employee[]>([])
  const [createEmployeesLoading, setCreateEmployeesLoading] = useState(false)
  const [createEmployeeLoadFailed, setCreateEmployeeLoadFailed] = useState(false)
  const [createEmployeeId, setCreateEmployeeId] = useState<number | null>(null)
  const [createError, setCreateError] = useState('')
  const createRequestId = useRef(0)
  const createSavingRef = useRef(false)
  const creating = creatingForService === parsedServiceId
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deletingForService, setDeletingForService] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const deleteRequestId = useRef(0)
  const deleteSavingRef = useRef(false)
  const deleting = deletingForService === parsedServiceId
  const instancesBusy = creating || deleting

  useEffect(() => {
    if (invalidServiceId || !selectedTenant) return

    let cancelled = false
    Promise.all([
      listServices(selectedTenant),
      listServiceInstances(selectedTenant, parsedServiceId),
    ])
      .then(([services, serviceInstances]) => {
        if (cancelled) return
        const selectedService =
          services.find((item) => item.serviceId === parsedServiceId) ?? null
        setService(selectedService)
        setInstances(serviceInstances)
        setRefreshError('')
        setPageError(
          selectedService ? '' : 'El servicio solicitado no existe.',
        )
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setPageError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los detalles del servicio.',
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          setLoadedServiceId(parsedServiceId)
        }
      })

    return () => {
      cancelled = true
    }
  }, [invalidServiceId, parsedServiceId, selectedTenant])

  useEffect(() => {
    return () => {
      createRequestId.current += 1
      createSavingRef.current = false
      deleteRequestId.current += 1
      deleteSavingRef.current = false
      employeeRequestId.current += 1
      setCreateForService(null)
      setCreatingForService(null)
      setSelectedInstance(null)
      setConfirmDelete(false)
      setDeletingForService(null)
    }
  }, [parsedServiceId])

  function closeCreateDialog() {
    if (createSavingRef.current) return
    createRequestId.current += 1
    setCreateForService(null)
    setCreateEmployeesLoading(false)
  }

  async function openCreateDialog() {
    if (!service?.state || service.serviceId !== parsedServiceId || instancesBusy) {
      return
    }
    if (!selectedTenant) {
      setCreateError('Selecciona una empresa en Configuración.')
      return
    }

    const requestId = ++createRequestId.current
    setCreateForService(parsedServiceId)
    setCreateEmployees([])
    setCreateEmployeeId(null)
    setCreateError('')
    setCreateEmployeeLoadFailed(false)
    setCreateEmployeesLoading(true)
    try {
      const employeeList = await listEmployees(selectedTenant)
      if (requestId === createRequestId.current) {
        setCreateEmployees(employeeList)
      }
    } catch (error) {
      if (requestId === createRequestId.current) {
        setCreateEmployeeLoadFailed(true)
        setCreateError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los empleados.',
        )
      }
    } finally {
      if (requestId === createRequestId.current) {
        setCreateEmployeesLoading(false)
      }
    }
  }

  async function handleCreateSubmit() {
    if (createSavingRef.current || createForService !== parsedServiceId) return
    if (
      createEmployeeId === null ||
      !Number.isInteger(createEmployeeId) ||
      createEmployeeId < 1 ||
      !createEmployees.some((employee) => employee.id === createEmployeeId)
    ) {
      setCreateError('Selecciona un empleado.')
      return
    }
    if (!service?.state || service.serviceId !== parsedServiceId) {
      setCreateError('Solo se pueden agregar instancias a servicios activos.')
      return
    }
    if (!selectedTenant) {
      setCreateError('Selecciona una empresa en Configuración.')
      return
    }

    const requestId = createRequestId.current
    createSavingRef.current = true
    setCreatingForService(parsedServiceId)
    setCreateError('')
    try {
      await createServiceInstance(selectedTenant, parsedServiceId, createEmployeeId)
      if (requestId !== createRequestId.current) return

      setCreateForService(null)
      const [instancesResult, servicesResult] = await Promise.allSettled([
        listServiceInstances(selectedTenant, parsedServiceId),
        listServices(selectedTenant),
      ])
      if (requestId !== createRequestId.current) return

      if (instancesResult.status === 'fulfilled') {
        setInstances(instancesResult.value)
      }
      const updatedService =
        servicesResult.status === 'fulfilled'
          ? servicesResult.value.find((item) => item.serviceId === parsedServiceId)
          : undefined
      if (updatedService) setService(updatedService)
      setRefreshError(
        instancesResult.status === 'rejected' || !updatedService
          ? 'La instancia se creó, pero no se pudieron actualizar todos los datos del servicio.'
          : '',
      )
    } catch (error) {
      if (requestId === createRequestId.current) {
        setCreateError(
          error instanceof Error ? error.message : 'No se pudo crear la instancia.',
        )
      }
    } finally {
      if (requestId === createRequestId.current) {
        createSavingRef.current = false
        setCreatingForService(null)
      }
    }
  }

  function closeAssignmentDialog() {
    if (deleteSavingRef.current) return
    employeeRequestId.current += 1
    setSelectedInstance(null)
    setConfirmDelete(false)
    setEmployeesLoading(false)
  }

  async function openAssignmentDialog(instance: ServiceInstance) {
    if (!selectedTenant) {
      setAssignmentError('Selecciona una empresa en Configuración.')
      return
    }
    const requestId = employeeRequestId.current + 1
    employeeRequestId.current = requestId
    setSelectedEmployeeId(instance.employeeId ?? null)
    setInstanceActive(instance.status === 'ACTIVE')
    setSelectedInstance(instance)
    setConfirmDelete(false)
    setDeleteError('')
    setEmployees([])
    setAssignmentError('')
    setEmployeesLoading(true)

    try {
      const employeeList = await listEmployees(selectedTenant)
      if (requestId === employeeRequestId.current) {
        setEmployees(employeeList)
        if (instance.employeeId == null && instance.employeeName?.trim()) {
          const matchingEmployees = employeeList.filter(
            (employee) =>
              employee.fullName.trim() === instance.employeeName?.trim(),
          )
          if (matchingEmployees.length === 1) {
            setSelectedEmployeeId(matchingEmployees[0].id)
          }
        }
      }
    } catch (error) {
      if (requestId === employeeRequestId.current) {
        setAssignmentError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los empleados.',
        )
      }
    } finally {
      if (requestId === employeeRequestId.current) {
        setEmployeesLoading(false)
      }
    }
  }

  async function saveAssignment(employeeId: number | null) {
    if (!selectedInstance) return
    if (!selectedTenant) {
      setAssignmentError('Selecciona una empresa en Configuración.')
      return
    }

    setSavingAssignment(true)
    setAssignmentError('')

    try {
      await updateServiceInstanceEmployee(
        selectedTenant,
        selectedInstance.serviceInstanceId,
        employeeId,
        instanceActive ? 'ACTIVE' : 'INACTIVE',
      )
      closeAssignmentDialog()
      try {
        setInstances(await listServiceInstances(selectedTenant, parsedServiceId))
        setRefreshError('')
      } catch (error) {
        setRefreshError(
          error instanceof Error
            ? `La asignación se guardó, pero no se pudo actualizar la lista: ${error.message}`
            : 'La asignación se guardó, pero no se pudo actualizar la lista.',
        )
      }
    } catch (error) {
      setAssignmentError(
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar la asignación del empleado.',
      )
    } finally {
      setSavingAssignment(false)
    }
  }

  async function handleDeleteInstance() {
    if (!selectedInstance || deleteSavingRef.current || !selectedTenant) return

    const requestId = ++deleteRequestId.current
    deleteSavingRef.current = true
    setDeletingForService(parsedServiceId)
    setDeleteError('')
    try {
      await deleteServiceInstance(selectedTenant, selectedInstance.serviceInstanceId)
      if (requestId !== deleteRequestId.current) return

      employeeRequestId.current += 1
      setSelectedInstance(null)
      setConfirmDelete(false)
      const [instancesResult, servicesResult] = await Promise.allSettled([
        listServiceInstances(selectedTenant, parsedServiceId),
        listServices(selectedTenant),
      ])
      if (requestId !== deleteRequestId.current) return

      if (instancesResult.status === 'fulfilled') {
        setInstances(instancesResult.value)
      }
      const updatedService =
        servicesResult.status === 'fulfilled'
          ? servicesResult.value.find((item) => item.serviceId === parsedServiceId)
          : undefined
      if (updatedService) setService(updatedService)
      setRefreshError(
        instancesResult.status === 'rejected' || !updatedService
          ? 'La instancia se eliminó, pero no se pudieron actualizar todos los datos del servicio.'
          : '',
      )
    } catch (error) {
      if (requestId === deleteRequestId.current) {
        setDeleteError(
          error instanceof Error ? error.message : 'No se pudo eliminar la instancia.',
        )
      }
    } finally {
      if (requestId === deleteRequestId.current) {
        deleteSavingRef.current = false
        setDeletingForService(null)
      }
    }
  }

  function handleAssignmentSubmit(
    formValue: Record<string, unknown> | null,
  ) {
    const employeeId = formValue?.employeeId
    if (
      typeof employeeId !== 'number' ||
      !Number.isInteger(employeeId) ||
      employeeId < 1
    ) {
      setAssignmentError('Selecciona un empleado.')
      return
    }
    void saveAssignment(employeeId)
  }

  const currentEmployeeName = selectedInstance?.employeeName?.trim() ?? ''
  const hasAssignedEmployee =
    selectedInstance !== null &&
    (selectedInstance.employeeId != null || currentEmployeeName.length > 0)

  return (
    <section className="service-detail-page">
      <div className="service-detail-heading">
        <div>
          <Button
            appearance="subtle"
            size="sm"
            className="service-detail-back"
            onClick={() => void navigate('/services')}
          >
            Volver a servicios
          </Button>
          <p className="eyebrow">Administración</p>
          <h1>
            {service?.serviceId === parsedServiceId
              ? service.title
              : 'Detalle del servicio'}
          </h1>
        </div>
      </div>

      {invalidServiceId ? (
        <div className="services-error" role="alert">
          El servicio solicitado no existe.
        </div>
      ) : loading || loadedServiceId !== parsedServiceId ? (
        <div className="services-message service-detail-message" role="status">
          Cargando detalles del servicio...
        </div>
      ) : pageError ? (
        <div className="services-error" role="alert">
          {pageError}
        </div>
      ) : (
        <>
          {refreshError && (
            <div className="services-error" role="alert">
              {refreshError}
            </div>
          )}

          {service && (
            <div className="service-detail-grid">
              <div className="service-detail-card">
                <span>Código</span>
                <strong>{service.code ?? 'Sin código'}</strong>
              </div>
              <div className="service-detail-card">
                <span>Duración</span>
                <strong>{service.durationInMinute} min</strong>
              </div>
              <div className="service-detail-card">
                <span>Instancias configuradas</span>
                <strong>{service.serviceConcurrency}</strong>
              </div>
              <div className="service-detail-card">
                <span>Estado</span>
                <strong>
                  <span
                    className={`service-state ${
                      service.state ? 'is-active' : 'is-inactive'
                    }`}
                  >
                    {service.state ? 'Activo' : 'Inactivo'}
                  </span>
                </strong>
              </div>
            </div>
          )}

          <div className="service-instances-panel">
            <div className="service-instances-heading">
              <div>
                <h2>Instancias</h2>
                <p>Instancias disponibles para este servicio.</p>
              </div>
              <div className="service-instances-actions">
                <span className="service-instances-count">
                  {instances.length}
                </span>
                <Button
                  appearance="primary"
                  size="sm"
                  onClick={() => void openCreateDialog()}
                  disabled={!service?.state || service.serviceId !== parsedServiceId || instancesBusy}
                >
                  Agregar instancia
                </Button>
              </div>
            </div>

            {instances.length === 0 ? (
              <div className="services-message service-detail-empty">
                <strong>Aún no hay instancias</strong>
                <span>Este servicio no tiene instancias configuradas.</span>
              </div>
            ) : (
              <div className="service-instances-scroll">
                <table className="service-instances-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Empleado asignado</th>
                      <th>Estado</th>
                      <th aria-label="Acciones" />
                    </tr>
                  </thead>
                  <tbody>
                    {instances.map((instance) => (
                      <tr key={instance.serviceInstanceId}>
                        <td>#{instance.serviceInstanceId}</td>
                        <td>
                          {instance.employeeName?.trim() ||
                            (instance.employeeId != null
                              ? `Empleado #${instance.employeeId}`
                              : 'Sin asignar')}
                        </td>
                        <td>
                          <span
                            className={`service-state ${
                              instance.status === 'ACTIVE'
                                ? 'is-active'
                                : instance.status === 'INACTIVE'
                                  ? 'is-inactive'
                                  : ''
                            }`}
                          >
                            {instance.status === 'ACTIVE'
                              ? 'Activo'
                              : instance.status === 'INACTIVE'
                                ? 'Inactivo'
                                : instance.status}
                          </span>
                        </td>
                        <td className="service-instance-actions">
                          <Button
                            appearance="subtle"
                            size="sm"
                            disabled={instancesBusy}
                            onClick={() => void openAssignmentDialog(instance)}
                          >
                            {instance.employeeId != null ||
                            instance.employeeName?.trim()
                              ? 'Cambiar'
                              : 'Asignar'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        open={createForService === parsedServiceId}
        onClose={closeCreateDialog}
        backdrop={creating ? 'static' : true}
        keyboard={!creating}
        size="sm"
        className="service-assignment-modal"
      >
        <Form
          className="service-assignment-form"
          formValue={{ employeeId: createEmployeeId }}
          onChange={(formValue) => {
            const value = formValue.employeeId
            setCreateEmployeeId(
              typeof value === 'number' && Number.isInteger(value) ? value : null,
            )
            setCreateError('')
          }}
          onSubmit={() => void handleCreateSubmit()}
        >
          <Modal.Header closeButton={!creating}>
            <Modal.Title>Agregar instancia</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {createEmployeesLoading ? (
              <div className="services-message" role="status">
                Cargando empleados...
              </div>
            ) : createEmployeeLoadFailed ? (
              <Button size="sm" onClick={() => void openCreateDialog()}>
                Reintentar carga de empleados
              </Button>
            ) : createEmployees.length === 0 ? (
              <div className="service-assignment-empty">
                No hay empleados disponibles para asignar.
              </div>
            ) : (
              <Form.Group
                controlId="service-create-instance-employee"
                className="service-assignment-field"
              >
                <Form.Label>Empleado</Form.Label>
                <Form.Control
                  name="employeeId"
                  accepter={SelectPicker}
                  block
                  searchable
                  cleanable={false}
                  data={createEmployees.map((employee) => ({
                    label: employee.fullName,
                    value: employee.id,
                  }))}
                  placeholder="Selecciona un empleado"
                  disabled={creating}
                />
              </Form.Group>
            )}
            {createError && (
              <div className="services-error form-error" role="alert">
                {createError}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              appearance="subtle"
              type="button"
              onClick={closeCreateDialog}
              disabled={creating}
            >
              Cancelar
            </Button>
            <Button
              appearance="primary"
              type="submit"
              loading={creating}
              disabled={
                creating ||
                createEmployeesLoading ||
                createEmployeeLoadFailed ||
                createEmployeeId === null
              }
            >
              Crear instancia
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        open={selectedInstance !== null && !confirmDelete}
        onClose={closeAssignmentDialog}
        size="sm"
        className="service-assignment-modal"
      >
        <Form
          className="service-assignment-form"
          formValue={{ employeeId: selectedEmployeeId }}
          onChange={(formValue) => {
            const value = formValue.employeeId
            setSelectedEmployeeId(
              typeof value === 'number' && Number.isInteger(value)
                ? value
                : null,
            )
          }}
          onSubmit={handleAssignmentSubmit}
        >
          <Modal.Header>
            <Modal.Title>
              {hasAssignedEmployee ? 'Cambiar empleado' : 'Asignar empleado'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedInstance && (
              <div className="service-assignment-instance">
                <span>Instancia</span>
                <strong>#{selectedInstance.serviceInstanceId}</strong>
              </div>
            )}

            {hasAssignedEmployee && (
              <div className="service-assignment-current">
                <span>Empleado actual</span>
                <strong>{currentEmployeeName || 'Empleado asignado'}</strong>
              </div>
            )}

            {employeesLoading ? (
              <div className="services-message" role="status">
                Cargando empleados...
              </div>
            ) : employees.length === 0 && !assignmentError ? (
              <div className="service-assignment-empty">
                No hay empleados disponibles para asignar.
              </div>
            ) : (
              <Form.Group
                controlId="service-assignment-employee"
                className="service-assignment-field"
              >
                <Form.Label>Empleado</Form.Label>
                <Form.Control
                  name="employeeId"
                  accepter={SelectPicker}
                  block
                  searchable
                  cleanable={false}
                  data={employees.map((employee) => ({
                    label: employee.fullName,
                    value: employee.id,
                  }))}
                  placeholder="Selecciona un empleado"
                  disabled={employeesLoading || employees.length === 0}
                />
              </Form.Group>
            )}

            <Form.Group>
              <Checkbox
                checked={instanceActive}
                disabled={savingAssignment}
                onChange={(_, checked) => setInstanceActive(checked)}
              >
                Instancia activa
              </Checkbox>
            </Form.Group>

            {assignmentError && (
              <div className="services-error form-error" role="alert">
                {assignmentError}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              appearance="subtle"
              type="button"
              onClick={closeAssignmentDialog}
              disabled={savingAssignment}
            >
              Cancelar
            </Button>
            <Button
              appearance="ghost"
              color="red"
              type="button"
              onClick={() => {
                setDeleteError('')
                setConfirmDelete(true)
              }}
              disabled={savingAssignment}
            >
              Eliminar instancia
            </Button>
            <Button
              appearance="primary"
              type="submit"
              loading={savingAssignment}
              disabled={
                employeesLoading ||
                employees.length === 0 ||
                selectedEmployeeId === null
              }
            >
              {hasAssignedEmployee ? 'Guardar cambios' : 'Asignar empleado'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal
        open={selectedInstance !== null && confirmDelete}
        onClose={() => {
          if (!deleteSavingRef.current) setConfirmDelete(false)
        }}
        backdrop={deleting ? 'static' : true}
        keyboard={!deleting}
        size="xs"
      >
        <Modal.Header closeButton={!deleting}>
          <Modal.Title>Eliminar instancia</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            ¿Eliminar la instancia #{selectedInstance?.serviceInstanceId}?
            Esta acción no se puede deshacer.
          </p>
          {deleteError && (
            <div className="services-error form-error" role="alert">
              {deleteError}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            appearance="subtle"
            onClick={() => setConfirmDelete(false)}
            disabled={deleting}
          >
            Cancelar
          </Button>
          <Button
            appearance="primary"
            color="red"
            onClick={() => void handleDeleteInstance()}
            loading={deleting}
            disabled={deleting}
          >
            Eliminar
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default ServiceDetailPage
