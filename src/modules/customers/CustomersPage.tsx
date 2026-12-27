import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input, Modal, Pagination } from 'rsuite'
import { Plus } from '@rsuite/icons'
import { PAGE_SIZE } from '../../constants'
import {
  createCustomer,
  listCustomers,
  updateCustomer,
  type Customer,
} from './customerApi'
import { useTenant } from '../tenants'

interface CustomerForm {
  documentNumber: string
  telephone: string
  email: string
  fullname: string
  address: string
}

const emptyForm: CustomerForm = {
  documentNumber: '',
  telephone: '',
  email: '',
  fullname: '',
  address: 'n/a',
}

function CustomersPage() {
  const { selectedTenant } = useTenant()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [form, setForm] = useState<CustomerForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const query = search.trim().toLocaleLowerCase()
  const filteredCustomers = customers.filter((customer) =>
    [customer.fullname, customer.telephone, customer.email].some((value) =>
      value.toLocaleLowerCase().includes(query),
    ),
  )
  const activePage = Math.min(
    page,
    Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE)),
  )
  const visibleCustomers = filteredCustomers.slice(
    (activePage - 1) * PAGE_SIZE,
    activePage * PAGE_SIZE,
  )

  useEffect(() => {
    if (!selectedTenant) return
    let cancelled = false
    void listCustomers(selectedTenant)
      .then((nextCustomers) => {
        if (!cancelled) setCustomers(nextCustomers)
      })
      .catch(() => {
        if (!cancelled) {
          setPageError('No se pudieron cargar los clientes. Intenta nuevamente.')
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
      address: customer.address,
    })
    setFormError('')
    setDialogOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedTenant) {
      setFormError('Selecciona una empresa en Configuración.')
      return
    }
    setSaving(true)
    setFormError('')

    try {
      const nextCustomers = editingCustomer
        ? await updateCustomer(editingCustomer.id, form, selectedTenant)
        : await createCustomer(form, selectedTenant)

      setCustomers(nextCustomers)
      setPage(1)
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
        {!loading && customers.length > 0 && (
          <div className="customers-search">
            <label htmlFor="customer-search">Buscar clientes</label>
            <Input
              id="customer-search"
              value={search}
              placeholder="Nombre, teléfono o correo electrónico"
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
            />
          </div>
        )}
        {loading ? (
          <div className="services-message" role="status">
            Cargando clientes...
          </div>
        ) : customers.length === 0 ? (
          <div className="services-message">
            <strong>Aún no hay clientes</strong>
            <span>Agrega un cliente para comenzar.</span>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="services-message" role="status">
            <strong>No se encontraron clientes</strong>
            <span>Prueba con otro término de búsqueda.</span>
          </div>
        ) : (
          <>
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
                  {visibleCustomers.map((customer) => (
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
            <div className="customers-pagination">
              <Pagination
                activePage={activePage}
                limit={PAGE_SIZE}
                total={filteredCustomers.length}
                onChangePage={setPage}
                locale={{
                  prev: 'Anterior',
                  next: 'Siguiente',
                  more: 'Más',
                }}
                prev
                next
                ellipsis
                maxButtons={5}
              />
            </div>
          </>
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
