import { useEffect, useState, type FormEvent } from 'react'
import { Button, Input, Modal } from 'rsuite'
import { Plus } from '@rsuite/icons'
import {
  createEmployee,
  listEmployees,
  updateEmployee,
  type Employee,
} from './employeeApi'
import { useTenant } from '../tenants'

interface EmployeeForm {
  fullName: string
}

const emptyForm: EmployeeForm = { fullName: '' }

function EmployeesPage() {
  const { selectedTenant } = useTenant()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [form, setForm] = useState<EmployeeForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!selectedTenant) return

    let cancelled = false
    void listEmployees(selectedTenant)
      .then((result) => {
        if (!cancelled) setEmployees(result)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setPageError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los empleados.',
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedTenant])

  function openCreateDialog() {
    setEditingEmployee(null)
    setForm({ ...emptyForm })
    setFormError('')
    setDialogOpen(true)
  }

  function openEditDialog(employee: Employee) {
    setEditingEmployee(employee)
    setForm({ fullName: employee.fullName })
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
      const nextEmployees = editingEmployee
        ? await updateEmployee(editingEmployee.id, form, selectedTenant)
        : await createEmployee(form, selectedTenant)

      setEmployees(nextEmployees)
      setDialogOpen(false)
      setPageError('')
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el empleado. Intenta nuevamente.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="employees-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>Empleados</h1>
          <p className="employees-description">
            Administra el personal disponible en la clínica.
          </p>
        </div>
        <Button
          appearance="primary"
          size="lg"
          className="new-appointment"
          onClick={openCreateDialog}
          disabled={loading}
        >
          <Plus /> Nuevo empleado
        </Button>
      </div>

      {pageError && (
        <div className="employees-error" role="alert">
          {pageError}
        </div>
      )}

      <div className="employees-table-panel">
        {loading ? (
          <div className="employees-message" role="status">
            Cargando empleados...
          </div>
        ) : employees.length === 0 ? (
          <div className="employees-message">
            <strong>Aún no hay empleados</strong>
            <span>Agrega un empleado para comenzar.</span>
          </div>
        ) : (
          <div className="employees-table-scroll">
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => (
                  <tr key={employee.id}>
                    <td className="employee-code">#{employee.id}</td>
                    <td className="employee-name">{employee.fullName}</td>
                    <td className="employees-action">
                      <Button
                        appearance="subtle"
                        size="sm"
                        onClick={() => openEditDialog(employee)}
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
        className="employee-modal"
      >
        <Modal.Header>
          <Modal.Title>
            {editingEmployee ? 'Editar empleado' : 'Nuevo empleado'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form
            id="employee-form"
            onSubmit={(event) => void handleSubmit(event)}
          >
            {editingEmployee && (
              <div className="employee-readonly">
                <span>Código</span>
                <strong>#{editingEmployee.id}</strong>
              </div>
            )}
            <label className="employee-field">
              <span>Nombre completo</span>
              <Input
                autoFocus
                value={form.fullName}
                maxLength={150}
                placeholder="Ej. Ana García"
                onChange={(fullName) =>
                  setForm((current) => ({ ...current, fullName }))
                }
              />
            </label>
          </form>

          {formError && (
            <div className="employees-error employee-form-error" role="alert">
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
            form="employee-form"
            loading={saving}
          >
            Guardar
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  )
}

export default EmployeesPage
