import { authFetch } from '../../auth/authFetch'

export interface Customer {
  id: number
  names: string[] | null
  documentNumber: string
  telephone: string
  address: string
  email: string
  state: boolean
  fullname: string
}

export type CreateCustomerInput = Pick<
  Customer,
  'documentNumber' | 'telephone' | 'email' | 'fullname' | 'address'
>

export type UpdateCustomerInput = CreateCustomerInput

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'
).replace(/\/+$/, '')

function validateCustomer(input: CreateCustomerInput): void {
  if (input.fullname.trim().length < 3) {
    throw new Error('El nombre debe tener al menos 3 caracteres.')
  }
  if (!input.telephone.trim()) {
    throw new Error('El teléfono es obligatorio.')
  }
  if (!input.email.trim()) {
    throw new Error('El correo electrónico es obligatorio.')
  }
}

function isCustomer(value: unknown): value is Customer {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const customer = value as Record<string, unknown>

  return (
    typeof customer.id === 'number' &&
    Number.isInteger(customer.id) &&
    (customer.names === null ||
      (Array.isArray(customer.names) &&
        customer.names.every((name) => typeof name === 'string'))) &&
    typeof customer.documentNumber === 'string' &&
    typeof customer.telephone === 'string' &&
    typeof customer.address === 'string' &&
    typeof customer.email === 'string' &&
    typeof customer.state === 'boolean' &&
    typeof customer.fullname === 'string' &&
    customer.fullname.trim().length > 0
  )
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

function customerRequestBody(input: CreateCustomerInput, id?: number) {
  return {
    ...(id === undefined ? {} : { id }),
    fullName: input.fullname.trim(),
    documentNumber: input.documentNumber.trim(),
    telephone: input.telephone.trim(),
    address: input.address.trim(),
    email: input.email.trim(),
  }
}

function customerPath(tenantId: string): string {
  const tenant = tenantId.trim()
  if (!tenant) throw new Error('Selecciona una empresa en Configuración.')
  return `/api/customer/${encodeURIComponent(tenant)}`
}

export async function listCustomers(tenantId: string): Promise<Customer[]> {
  const response = await request(customerPath(tenantId))
  const customers: unknown = await response.json()

  if (!Array.isArray(customers) || !customers.every(isCustomer)) {
    throw new Error('El servidor devolvió una lista de clientes no válida.')
  }

  return customers
}

export async function createCustomer(
  input: CreateCustomerInput,
  tenantId: string,
): Promise<Customer[]> {
  validateCustomer(input)
  await request(
    customerPath(tenantId),
    jsonRequest('POST', customerRequestBody(input)),
  )
  return listCustomers(tenantId)
}

export async function updateCustomer(
  customerId: number,
  input: UpdateCustomerInput,
  tenantId: string,
): Promise<Customer[]> {
  validateCustomer(input)
  await request(
    customerPath(tenantId),
    jsonRequest('PUT', customerRequestBody(input, customerId)),
  )
  return listCustomers(tenantId)
}
