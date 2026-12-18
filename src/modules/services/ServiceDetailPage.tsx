import { useEffect, useState } from 'react'
import { Button } from 'rsuite'
import { useNavigate, useParams } from 'react-router-dom'
import {
  listServiceInstances,
  listServices,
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
                    </tr>
                  </thead>
                  <tbody>
                    {instances.map((instance) => (
                      <tr key={instance.serviceInstanceId}>
                        <td>#{instance.serviceInstanceId}</td>
                        <td>
                          {instance.employeeName?.trim() || 'Sin asignar'}
                        </td>
                        <td>
                          <span
                            className={`service-state ${
                              instance.status ? 'is-active' : 'is-inactive'
                            }`}
                          >
                            {instance.status ? 'Activo' : 'Inactivo'}
                          </span>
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
    </section>
  )
}

export default ServiceDetailPage
