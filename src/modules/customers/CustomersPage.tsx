import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input, Modal, Toggle } from 'rsuite'
import { Plus } from '@rsuite/icons'
import {
  createCustomer,
  listCustomers,
  updateCustomer,
  type Customer,
} from './customerApi'

interface CustomerForm {
  documentNumber: string
  telephone: string
  email: string
  fullname: string
  state: boolean
}

const emptyForm: CustomerForm = {
  documentNumber: '',
  telephone: '',
  email: '',
  fullname: '',
  state: true,
}

function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [form, setForm] = useState<CustomerForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void listCustomers()
      .then(setCustomers)
      .catch(() => {
        setPageError('No se pudieron cargar los clientes. Intenta nuevamente.')
      })
      .finally(() => setLoading(false))
  }, [])

  function openCreateDialog() {
    setEditingCustomer(null)
    setForm({ ...emptyForm })
    setFormError('')
    setDialogOpen(true)
  }

  function openEditDialog(customer: Customer) {
    setEditingCustomer(customer)
    setForm({
      documentNumber: customer.documentNumber,
      telephone: customer.telephone,
      email: customer.email,
      fullname: customer.fullname,
      state: customer.state,
    })
    setFormError('')
    setDialogOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setFormError('')

    try {
      const nextCustomers = editingCustomer
        ? await updateCustomer(editingCustomer.id, form)
        : await createCustomer(form)

      setCustomers(nextCustomers)
      setDialogOpen(false)
      setPageError('')
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el cliente. Intenta nuevamente.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="customers-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>Clientes</h1>
          <p className="customers-description">
            Administra los clientes que usan los servicios de la clínica.
          </p>
        </div>
        <Button
          appearance="primary"
          size="lg"
          className="new-appointment"
          onClick={openCreateDialog}
          disabled={loading}
        >
          <Plus /> Nuevo cliente
        </Button>
      </div>

      {pageError && (
        <div className="services-error" role="alert">
          {pageError}
        </div>
      )}

      <div className="customers-table-panel">
        {loading ? (
          <div className="services-message" role="status">
            Cargando clientes...
          </div>
        ) : customers.length === 0 ? (
          <div className="services-message">
            <strong>Aún no hay clientes</strong>
            <span>Agrega un cliente para comenzar.</span>
          </div>
        ) : (
          <div className="customers-table-scroll">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Nombres</th>
                  <th>Teléfono</th>
                  <th>Correo electrónico</th>
                  <th>Estado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td className="customer-document">
                      {customer.documentNumber}
                    </td>
                    <td className="customer-name">{customer.fullname}</td>
                    <td>{customer.telephone}</td>
                    <td>{customer.email}</td>
                    <td>
                      <span
                        className={`service-state ${
                          customer.state ? 'is-active' : 'is-inactive'
                        }`}
                      >
                        {customer.state ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="customers-action">
                      <Button
                        appearance="subtle"
                        size="sm"
                        onClick={() => openEditDialog(customer)}
                      >
                        Editar
                      </Button>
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
        className="customer-modal"
      >
        <Modal.Header>
          <Modal.Title>
            {editingCustomer ? 'Editar cliente' : 'Nuevo cliente'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form
            id="customer-form"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <label className="customer-field">
              <span>Número de documento</span>
              <Input
                autoFocus
                value={form.documentNumber}
                placeholder="Ej. 1067875099"
                onChange={(documentNumber) =>
                  setForm((current) => ({ ...current, documentNumber }))
                }
              />
            </label>

            <label className="customer-field">
              <span>Nombres</span>
              <Input
                value={form.fullname}
                placeholder="Ej. María González"
                onChange={(fullname) =>
                  setForm((current) => ({ ...current, fullname }))
                }
              />
            </label>

            <label className="customer-field">
              <span>Teléfono</span>
              <Input
                value={form.telephone}
                placeholder="Ej. 2345876097"
                onChange={(telephone) =>
                  setForm((current) => ({ ...current, telephone }))
                }
              />
            </label>

            <label className="customer-field">
              <span>Correo electrónico</span>
              <Input
                type="email"
                value={form.email}
                placeholder="Ej. correo@email.com"
                onChange={(email) =>
                  setForm((current) => ({ ...current, email }))
                }
              />
            </label>

            {editingCustomer && (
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
            form="customer-form"
            loading={saving}
          >
            Guardar
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default CustomersPage
