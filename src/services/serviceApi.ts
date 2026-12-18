export interface Service {
  serviceId: number
  code: string
  title: string
  durationInMinute: number
  serviceConcurrency: number
  state: boolean
}

export type CreateServiceInput = Pick<
  Service,
  'title' | 'durationInMinute' | 'serviceConcurrency'
>

export type UpdateServiceInput = Pick<
  Service,
  'title' | 'durationInMinute' | 'state'
>

const storageKey = 'clinic-services'

const initialServices: Service[] = [
  {
    serviceId: 1,
    code: 'SRV-001',
    title: 'Consulta general',
    durationInMinute: 40,
    serviceConcurrency: 1,
    state: true,
  },
  {
    serviceId: 2,
    code: 'SRV-002',
    title: 'Control y seguimiento',
    durationInMinute: 30,
    serviceConcurrency: 2,
    state: true,
  },
  {
    serviceId: 3,
    code: 'SRV-003',
    title: 'Evaluación inicial',
    durationInMinute: 60,
    serviceConcurrency: 1,
    state: false,
  },
]

function isService(value: unknown): value is Service {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const service = value as Record<string, unknown>

  return (
    typeof service.serviceId === 'number' &&
    Number.isInteger(service.serviceId) &&
    typeof service.code === 'string' &&
    service.code.length > 0 &&
    typeof service.title === 'string' &&
    service.title.trim().length > 0 &&
    typeof service.durationInMinute === 'number' &&
    Number.isFinite(service.durationInMinute) &&
    service.durationInMinute >= 0 &&
    typeof service.serviceConcurrency === 'number' &&
    Number.isInteger(service.serviceConcurrency) &&
    service.serviceConcurrency >= 1 &&
    typeof service.state === 'boolean'
  )
}

function validateServiceDetails(title: string, durationInMinute: number): void {
  if (!title.trim()) {
    throw new Error('El nombre del servicio es obligatorio.')
  }
  if (!Number.isFinite(durationInMinute) || durationInMinute < 0) {
    throw new Error('La duración debe ser un número igual o mayor a 0.')
  }
}

function readServices(): Service[] {
  const storedServices = window.localStorage.getItem(storageKey)
  if (storedServices === null) {
    const seededServices = initialServices.map((service) => ({ ...service }))
    window.localStorage.setItem(storageKey, JSON.stringify(seededServices))
    return seededServices
  }

  const parsedServices: unknown = JSON.parse(storedServices)
  if (!Array.isArray(parsedServices) || !parsedServices.every(isService)) {
    throw new Error('Los datos de servicios guardados no son válidos.')
  }

  return parsedServices
}

function writeServices(services: Service[]): void {
  window.localStorage.setItem(storageKey, JSON.stringify(services))
}

function simulateNetworkDelay(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 120))
}

function nextCode(services: Service[]): string {
  const highestCode = services.reduce((highest, service) => {
    const match = /^SRV-(\d+)$/.exec(service.code)
    return match ? Math.max(highest, Number(match[1])) : highest
  }, 0)

  return `SRV-${String(highestCode + 1).padStart(3, '0')}`
}

export async function listServices(): Promise<Service[]> {
  await simulateNetworkDelay()
  return readServices().map((service) => ({ ...service }))
}

export async function createService(
  input: CreateServiceInput,
): Promise<Service> {
  await simulateNetworkDelay()
  validateServiceDetails(input.title, input.durationInMinute)
  if (
    !Number.isInteger(input.serviceConcurrency) ||
    input.serviceConcurrency < 1
  ) {
    throw new Error('Las instancias deben ser un número entero mínimo de 1.')
  }

  const services = readServices()
  const service: Service = {
    serviceId: services.reduce(
      (highest, current) => Math.max(highest, current.serviceId),
      0,
    ) + 1,
    code: nextCode(services),
    title: input.title.trim(),
    durationInMinute: input.durationInMinute,
    serviceConcurrency: input.serviceConcurrency,
    state: true,
  }

  const updatedServices = [...services, service]
  writeServices(updatedServices)
  return { ...service }
}

export async function updateService(
  serviceId: number,
  input: UpdateServiceInput,
): Promise<Service> {
  await simulateNetworkDelay()
  validateServiceDetails(input.title, input.durationInMinute)
  const services = readServices()
  const serviceIndex = services.findIndex(
    (service) => service.serviceId === serviceId,
  )

  if (serviceIndex === -1) {
    throw new Error('No se encontró el servicio que deseas editar.')
  }

  const updatedService: Service = {
    ...services[serviceIndex],
    title: input.title.trim(),
    durationInMinute: input.durationInMinute,
    state: input.state,
  }
  const updatedServices = services.map((service, index) =>
    index === serviceIndex ? updatedService : service,
  )

  writeServices(updatedServices)
  return { ...updatedService }
}
