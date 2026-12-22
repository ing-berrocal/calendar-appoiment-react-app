import { useEffect, useRef, useState } from 'react'
import { Button, Checkbox, Form, Modal, SelectPicker } from 'rsuite'
import { useNavigate, useParams } from 'react-router-dom'
import { listEmployees, type Employee } from '../employees/employeeApi'
import {
  listServiceInstances,
  listServices,
  updateServiceInstanceEmployee,
  type Service,
  type ServiceInstance,
} from './serviceApi'

function ServiceDetailPage() {
  const navigate = useNavigate()
  const { serviceId } = useParams<{ serviceId: string }>()
  const parsedServiceId = Number(serviceId)
  const invalidServiceId =
    !Number.isInteger(parsedServiceId) || parsedServiceId < 1
  const [service, setService] = useState<Service | null>(null)
  const [instances, setInstances] = useState<ServiceInstance[]>([])
  const [loading, setLoading] = useState(true)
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

  useEffect(() => {
    if (invalidServiceId) return

    Promise.all([
      listServices(),
      listServiceInstances(parsedServiceId),
    ])
      .then(([services, serviceInstances]) => {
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
        setPageError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los detalles del servicio.',
        )
      })
      .finally(() => setLoading(false))
  }, [invalidServiceId, parsedServiceId])

  function closeAssignmentDialog() {
    employeeRequestId.current += 1
    setSelectedInstance(null)
    setEmployeesLoading(false)
  }

  async function openAssignmentDialog(instance: ServiceInstance) {
    const requestId = employeeRequestId.current + 1
    employeeRequestId.current = requestId
    setSelectedEmployeeId(instance.employeeId ?? null)
    setInstanceActive(instance.status === 'ACTIVE')
    setSelectedInstance(instance)
    setEmployees([])
    setAssignmentError('')
    setEmployeesLoading(true)

    try {
      const employeeList = await listEmployees()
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

    setSavingAssignment(true)
    setAssignmentError('')

    try {
      await updateServiceInstanceEmployee(
        selectedInstance.serviceInstanceId,
        employeeId,
        instanceActive ? 'ACTIVE' : 'INACTIVE',
      )
      closeAssignmentDialog()
      try {
        setInstances(await listServiceInstances(parsedServiceId))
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
          <h1>{service?.title ?? 'Detalle del servicio'}</h1>
        </div>
      </div>

      {invalidServiceId ? (
        <div className="services-error" role="alert">
          El servicio solicitado no existe.
        </div>
      ) : loading ? (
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
              <span className="service-instances-count">
                {instances.length}
              </span>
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
        open={selectedInstance !== null}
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
            {hasAssignedEmployee && (
              <Button
                appearance="ghost"
                color="red"
                type="button"
                onClick={() => void saveAssignment(null)}
                loading={savingAssignment}
              >
                Desasignar
              </Button>
            )}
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
    </section>
  )
}

export default ServiceDetailPage
