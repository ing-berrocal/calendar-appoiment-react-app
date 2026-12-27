import { authFetch } from '../../auth/authFetch'

export interface Employee {
  id: number
  fullName: string
}

export type EmployeeInput = Pick<Employee, 'fullName'>

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'
).replace(/\/+$/, '')

function validateEmployee(input: EmployeeInput): void {
  const fullName = input.fullName.trim()
  if (fullName.length < 3) {
    throw new Error('El nombre debe tener al menos 3 caracteres.')
  }
  if (fullName.length > 150) {
    throw new Error('El nombre no puede superar 150 caracteres.')
  }
}

function normalizeEmployee(value: unknown): Employee | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const employee = value as Record<string, unknown>
  const id = employee.id ?? employee.employeeId
  const fullName =
    employee.fullName ?? employee.fullname ?? employee.name

  return typeof id === 'number' &&
    Number.isInteger(id) &&
    typeof fullName === 'string' &&
    fullName.trim().length > 0
    ? { id, fullName: fullName.trim() }
    : null
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await authFetch(`${API_BASE_URL}${path}`, init)
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(
      detail || `La solicitud al servidor falló (${response.status}).`,
    )
  }
  return response
}

function jsonRequest(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function employeePath(tenantId: string, suffix = ''): string {
  if (!tenantId.trim()) {
    throw new Error('Selecciona una empresa para administrar los empleados.')
  }
  return `/api/employee/${encodeURIComponent(tenantId)}${suffix}`
}

export async function listEmployees(tenantId: string): Promise<Employee[]> {
  const response = await request(employeePath(tenantId))
  const employees: unknown = await response.json()

  if (!Array.isArray(employees)) {
    throw new Error('El servidor devolvió una lista de empleados no válida.')
  }

  const normalized = employees
    .map(normalizeEmployee)
    .filter((employee): employee is Employee => employee !== null)

  if (normalized.length !== employees.length) {
    throw new Error('El servidor devolvió empleados con datos no válidos.')
  }

  return normalized
}

export async function createEmployee(
  input: EmployeeInput,
  tenantId: string,
): Promise<Employee[]> {
  validateEmployee(input)
  await request(
    employeePath(tenantId),
    jsonRequest('POST', { fullName: input.fullName.trim() }),
  )
  return listEmployees(tenantId)
}

export async function updateEmployee(
  employeeId: number,
  input: EmployeeInput,
  tenantId: string,
): Promise<Employee[]> {
  validateEmployee(input)
  await request(
    employeePath(tenantId, `/${encodeURIComponent(employeeId)}`),
    jsonRequest('PUT', { fullName: input.fullName.trim() }),
  )
  return listEmployees(tenantId)
}
