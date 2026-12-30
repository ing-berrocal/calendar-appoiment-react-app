import { authFetch } from '../../auth/authFetch'
import { getApiUrl } from '../../constants'

export interface Tenant {
  tenant: string
  userId: string
  email: string
  razonSocial: string
}

function isTenant(value: unknown): value is Tenant {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.tenant === 'string' &&
    item.tenant.trim().length > 0 &&
    typeof item.razonSocial === 'string'
  )
}

export async function listMyTenants(signal?: AbortSignal): Promise<Tenant[]> {
  const response = await authFetch(
    getApiUrl('/api/tenant-users/users/me/tenants'),
    { signal },
  )
  if (!response.ok) {
    const detail = (await response.text()).trim()
    throw new Error(
      detail || `La solicitud al servidor falló (${response.status}).`,
    )
  }

  const result: unknown = await response.json()
  if (!Array.isArray(result) || !result.every(isTenant)) {
    throw new Error('El servidor devolvió una lista de empresas no válida.')
  }

  return result
}
