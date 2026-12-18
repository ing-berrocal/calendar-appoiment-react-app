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
  'documentNumber' | 'telephone' | 'email' | 'fullname'
>

export type UpdateCustomerInput = CreateCustomerInput & Pick<Customer, 'state'>

const initialCustomers: Customer[] = [
  {
    id: 1,
    names: null,
    documentNumber: '1067875099',
    telephone: '2345876097',
    address: 'n/a',
    email: 'email@email.com',
    state: true,
    fullname: 'customer0001',
  },
]

let customers = [...initialCustomers]

function waitForMockResponse(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 180)
  })
}

function validateCustomer(input: CreateCustomerInput): void {
  if (!/^\d{6,20}$/.test(input.documentNumber.trim())) {
    throw new Error('El número de documento debe contener entre 6 y 20 dígitos.')
  }
  if (!/^[\d\s()+-]{7,20}$/.test(input.telephone.trim())) {
    throw new Error('El teléfono debe contener entre 7 y 20 caracteres válidos.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    throw new Error('Ingresa un correo electrónico válido.')
  }
  if (input.fullname.trim().length < 3) {
    throw new Error('El nombre debe tener al menos 3 caracteres.')
  }
}

export async function listCustomers(): Promise<Customer[]> {
  await waitForMockResponse()
  return customers.map((customer) => ({ ...customer }))
}

export async function createCustomer(
  input: CreateCustomerInput,
): Promise<Customer[]> {
  const normalizedInput = {
    documentNumber: input.documentNumber.trim(),
    telephone: input.telephone.trim(),
    email: input.email.trim(),
    fullname: input.fullname.trim(),
  }
  validateCustomer(normalizedInput)

  await waitForMockResponse()
  customers = [
    ...customers,
    {
      id: Math.max(0, ...customers.map((customer) => customer.id)) + 1,
      names: null,
      ...normalizedInput,
      address: 'n/a',
      state: true,
    },
  ]

  return listCustomers()
}

export async function updateCustomer(
  customerId: number,
  input: UpdateCustomerInput,
): Promise<Customer[]> {
  const normalizedInput = {
    documentNumber: input.documentNumber.trim(),
    telephone: input.telephone.trim(),
    email: input.email.trim(),
    fullname: input.fullname.trim(),
  }
  validateCustomer(normalizedInput)

  await waitForMockResponse()
  const customerIndex = customers.findIndex(
    (customer) => customer.id === customerId,
  )

  if (customerIndex === -1) {
    throw new Error('No se encontró el cliente seleccionado.')
  }

  customers = customers.map((customer, index) =>
    index === customerIndex
      ? { ...customer, ...normalizedInput, state: input.state }
      : customer,
  )

  return listCustomers()
}
