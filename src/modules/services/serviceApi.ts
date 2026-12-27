import { authFetch } from '../../auth/authFetch'

export interface Service {
  serviceId: number
  code: string | null
  title: string
  durationInMinute: number
  serviceConcurrency: number
  state: boolean
}

export interface ServiceInstance {
  serviceInstanceId: number
  employeeName: string | null
  employeeId?: number | null
  status: string
}

export type ServiceInstanceState = 'ACTIVE' | 'INACTIVE'

export type CreateServiceInput = Pick<
  Service,
  'title' | 'durationInMinute' | 'serviceConcurrency'
>

export type UpdateServiceInput = Pick<
  Service,
  'title' | 'durationInMinute' | 'state'
>

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'
).replace(/\/+$/, '')

function isService(value: unknown): value is Service {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const service = value as Record<string, unknown>

  return (
    typeof service.serviceId === 'number' &&
    Number.isInteger(service.serviceId) &&
    (service.code === null ||
      (typeof service.code === 'string' && service.code.length > 0)) &&
    typeof service.title === 'string' &&
    service.title.trim().length > 0 &&
    typeof service.durationInMinute === 'number' &&
    Number.isFinite(service.durationInMinute) &&
    service.durationInMinute >= 1 &&
    service.durationInMinute <= 60 &&
    typeof service.serviceConcurrency === 'number' &&
    Number.isInteger(service.serviceConcurrency) &&
    service.serviceConcurrency >= 1 &&
    typeof service.state === 'boolean'
  )
}

async function request(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const response = await authFetch(`${API_BASE_URL}${path}`, init)
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(
      detail || `La solicitud al servidor falló (${response.status}).`,
    )
  }

  return response
}

function validateServiceDetails(title: string, durationInMinute: number): void {
  if (title.trim().length < 3) {
    throw new Error('El nombre del servicio debe tener al menos 3 caracteres.')
  }
  if (
    !Number.isInteger(durationInMinute) ||
    durationInMinute < 1 ||
    durationInMinute > 60
  ) {
    throw new Error('La duración debe ser un número entero entre 1 y 60.')
  }
}

function jsonRequest(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export async function listServices(tenantId: string): Promise<Service[]> {
  if (!tenantId.trim()) {
    throw new Error('Selecciona una empresa para consultar los servicios.')
  }

  const response = await request(
    `/api/service/${encodeURIComponent(tenantId)}`,
  )
  const services: unknown = await response.json()

  if (!Array.isArray(services) || !services.every(isService)) {
    throw new Error('El servidor devolvió una lista de servicios no válida.')
  }

  return services
}

export async function createService(
  input: CreateServiceInput,
  tenantId: string,
): Promise<Service[]> {
  validateServiceDetails(input.title, input.durationInMinute)
  if (
    !Number.isInteger(input.serviceConcurrency) ||
    input.serviceConcurrency < 1
  ) {
    throw new Error('Las instancias deben ser un número entero mínimo de 1.')
  }

  await request(
    '/api/service',
    jsonRequest('POST', {
      title: input.title.trim(),
      durationInMinute: input.durationInMinute,
      serviceConcurrency: input.serviceConcurrency,
    }),
  )

  return listServices(tenantId)
}

export async function updateService(
  serviceId: number,
  input: UpdateServiceInput,
  tenantId: string,
): Promise<Service[]> {
  validateServiceDetails(input.title, input.durationInMinute)
  await request(
    `/api/service/edit/${encodeURIComponent(serviceId)}`,
    jsonRequest('PUT', {
      title: input.title.trim(),
      durationInMinute: input.durationInMinute,
    }),
  )
  await request(
    `/api/service/status/${encodeURIComponent(serviceId)}`,
    jsonRequest('PUT', { state: input.state }),
  )

  return listServices(tenantId)
}

function instancePath(tenantId: string, suffix = ''): string {
  const tenant = tenantId.trim()
  if (!tenant) throw new Error('Selecciona una empresa en Configuración.')
  return `/api/service/${encodeURIComponent(tenant)}/instance${suffix}`
}

export async function listServiceInstances(
  tenantId: string,
  serviceId: number,
): Promise<ServiceInstance[]> {
  const response = await request(
    `${instancePath(tenantId)}?service-id=${encodeURIComponent(serviceId)}`,
  )
  const instances: unknown = await response.json()

  if (!Array.isArray(instances)) {
    throw new Error('El servidor devolvió instancias de servicio no válidas.')
  }

  return instances.flatMap((instance): ServiceInstance[] => {
    if (typeof instance !== 'object' || instance === null) {
      return []
    }

    const value = instance as Record<string, unknown>
    const employeeId = value.employeeId ?? value.employee_id
    if (
      typeof value.serviceInstanceId === 'number' &&
      Number.isInteger(value.serviceInstanceId) &&
      (value.employeeName === null ||
        typeof value.employeeName === 'string') &&
      (employeeId === undefined ||
        employeeId === null ||
        (typeof employeeId === 'number' &&
          Number.isInteger(employeeId) &&
          employeeId > 0)) &&
      typeof value.status === 'string'
    ) {
      return [{
        serviceInstanceId: value.serviceInstanceId,
        employeeName: value.employeeName,
        ...(employeeId === undefined ? {} : { employeeId }),
        status: value.status,
      }]
    }

    return []
  })
}

export async function createServiceInstance(
  tenantId: string,
  serviceId: number,
  employeeId: number,
): Promise<void> {
  if (!Number.isInteger(serviceId) || serviceId < 1) {
    throw new Error('El servicio no es válido.')
  }
  if (!Number.isInteger(employeeId) || employeeId < 1) {
    throw new Error('Selecciona un empleado.')
  }

  await request(
    instancePath(tenantId),
    jsonRequest('POST', { serviceId, employeeId, state: 'ACTIVE' }),
  )
}

export async function deleteServiceInstance(
  tenantId: string,
  serviceInstanceId: number,
): Promise<void> {
  if (!Number.isInteger(serviceInstanceId) || serviceInstanceId < 1) {
    throw new Error('La instancia del servicio no es válida.')
  }

  await request(
    instancePath(tenantId, `/${encodeURIComponent(serviceInstanceId)}`),
    { method: 'DELETE' },
  )
}

export async function updateServiceInstanceEmployee(
  tenantId: string,
  serviceInstanceId: number,
  employeeId: number | null,
  state: ServiceInstanceState,
): Promise<void> {
  if (!Number.isInteger(serviceInstanceId) || serviceInstanceId < 1) {
    throw new Error('La instancia del servicio no es válida.')
  }
  if (
    employeeId !== null &&
    (!Number.isInteger(employeeId) || employeeId < 1)
  ) {
    throw new Error('El empleado seleccionado no es válido.')
  }

  await request(
    instancePath(tenantId, `/${encodeURIComponent(serviceInstanceId)}`),
    jsonRequest('PUT', { employeeId, state }),
  )
}
