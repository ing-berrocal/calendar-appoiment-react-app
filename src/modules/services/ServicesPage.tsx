import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input, InputNumber, Modal, Toggle } from 'rsuite'
import { Plus } from '@rsuite/icons'
import { useNavigate } from 'react-router-dom'
import {
  createService,
  listServices,
  updateService,
  type Service,
} from './serviceApi'
import { useTenant } from '../tenants'

interface ServiceForm {
  title: string
  durationInMinute: number | null
  serviceConcurrency: number | null
  state: boolean
}

function parseNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const emptyForm: ServiceForm = {
  title: '',
  durationInMinute: 1,
  serviceConcurrency: 1,
  state: true,
}

function ServicesPage() {
  const navigate = useNavigate()
  const { selectedTenant } = useTenant()
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [form, setForm] = useState<ServiceForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!selectedTenant) return

    let cancelled = false
    void listServices(selectedTenant)
      .then((result) => {
        if (!cancelled) setServices(result)
      })
      .catch(() => {
        if (!cancelled) {
          setPageError(
            'No se pudieron cargar los servicios. Intenta nuevamente.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedTenant])

  function openCreateDialog() {
    setEditingService(null)
    setForm({ ...emptyForm })
    setFormError('')
    setDialogOpen(true)
  }

  function openEditDialog(service: Service) {
    setEditingService(service)
    setForm({
      title: service.title,
      durationInMinute: service.durationInMinute,
      serviceConcurrency: service.serviceConcurrency,
      state: service.state,
    })
    setFormError('')
    setDialogOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = form.title.trim()
    const duration = form.durationInMinute
    const concurrency = form.serviceConcurrency

    if (!selectedTenant) {
      setFormError('Selecciona una empresa en Configuración.')
      return
    }

    if (title.length < 3) {
      setFormError('El nombre del servicio debe tener al menos 3 caracteres.')
      return
    }

    if (
      duration === null ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 60
    ) {
      setFormError('La duración debe ser un número entero entre 1 y 60.')
      return
    }

    if (
      !editingService &&
      (concurrency === null ||
        !Number.isInteger(concurrency) ||
        concurrency < 1)
    ) {
      setFormError('Las instancias deben ser un número entero mínimo de 1.')
      return
    }

    setSaving(true)
    setFormError('')

    try {
      if (editingService) {
        setServices(await updateService(editingService.serviceId, {
          title,
          durationInMinute: duration,
          state: form.state,
        }, selectedTenant))
      } else {
        if (concurrency === null) {
          setFormError('Las instancias deben ser un número entero mínimo de 1.')
          return
        }

        setServices(await createService({
          title,
          durationInMinute: duration,
          serviceConcurrency: concurrency,
        }, selectedTenant))
      }

      setDialogOpen(false)
      setPageError('')
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el servicio. Intenta nuevamente.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="services-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>Servicios</h1>
          <p className="services-description">
            Administra los servicios disponibles para agendar.
          </p>
        </div>
        <Button
          appearance="primary"
          size="lg"
          className="new-appointment"
          onClick={openCreateDialog}
          disabled={loading}
        >
          <Plus /> Nuevo servicio
        </Button>
      </div>

      {pageError && (
        <div className="services-error" role="alert">
          {pageError}
        </div>
      )}

      <div className="services-table-panel">
        {loading ? (
          <div className="services-message" role="status">
            Cargando servicios...
          </div>
        ) : services.length === 0 ? (
          <div className="services-message">
            <strong>Aún no hay servicios</strong>
            <span>Agrega un servicio para comenzar.</span>
          </div>
        ) : (
          <div className="services-table-scroll">
            <table className="services-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Duración</th>
                  <th>Instancias</th>
                  <th>Estado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.serviceId}>
                    <td className="service-code">{service.code ?? 'Sin código'}</td>
                    <td className="service-name">{service.title}</td>
                    <td>{service.durationInMinute} min</td>
                    <td>{service.serviceConcurrency}</td>
                    <td>
                      <span
                        className={`service-state ${service.state ? 'is-active' : 'is-inactive'}`}
                      >
                        {service.state ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="service-action">
                      <div className="service-table-actions">
                        <Button
                          appearance="subtle"
                          size="sm"
                          onClick={() => openEditDialog(service)}
                        >
                          Editar
                        </Button>
                        <Button
                          appearance="subtle"
                          size="sm"
                          onClick={() =>
                            void navigate(`/services/${service.serviceId}`)
                          }
                        >
                          Ver detalles
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        size="sm"
        className="service-modal"
      >
        <Modal.Header>
          <Modal.Title>
            {editingService ? 'Editar servicio' : 'Nuevo servicio'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form id="service-form" onSubmit={(event) => void handleSubmit(event)}>
            {editingService && (
              <div className="service-readonly">
                <span>Código</span>
                <strong>{editingService.code}</strong>
              </div>
            )}

            <label className="service-field">
              <span>Nombre</span>
              <Input
                autoFocus
                value={form.title}
                placeholder="Ej. Consulta general"
                onChange={(title) =>
                  setForm((current) => ({ ...current, title }))
                }
              />
            </label>

            <label className="service-field">
              <span>Duración en minutos</span>
              <InputNumber
                min={1}
                max={60}
                step={1}
                value={form.durationInMinute ?? undefined}
                onChange={(durationInMinute) =>
                  setForm((current) => ({
                    ...current,
                    durationInMinute: parseNumber(durationInMinute),
                  }))
                }
              />
            </label>

            {editingService ? (
              <div className="service-readonly">
                <span>Instancias</span>
                <strong>{editingService.serviceConcurrency}</strong>
              </div>
            ) : (
              <label className="service-field">
                <span>Instancias</span>
                <InputNumber
                  min={1}
                  step={1}
                  value={form.serviceConcurrency ?? undefined}
                  onChange={(serviceConcurrency) =>
                    setForm((current) => ({
                      ...current,
                      serviceConcurrency: parseNumber(serviceConcurrency),
                    }))
                  }
                />
              </label>
            )}

            {editingService && (
              <div className="service-toggle-field">
                <div>
                  <strong>Estado</strong>
                  <span>Disponible para agendar</span>
                </div>
                <Toggle
                  checked={form.state}
                  checkedChildren="Activo"
                  unCheckedChildren="Inactivo"
                  onChange={(state) =>
                    setForm((current) => ({ ...current, state }))
                  }
                />
              </div>
            )}
          </form>

          {formError && (
            <div className="services-error form-error" role="alert">
              {formError}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            appearance="subtle"
            onClick={() => setDialogOpen(false)}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            appearance="primary"
            type="submit"
            form="service-form"
            loading={saving}
          >
            Guardar
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default ServicesPage
