import { createContext, useContext } from 'react'
import type { Tenant } from './tenantApi'

export interface TenantContextValue {
  tenants: Tenant[]
  selectedTenant: string | null
  loading: boolean
  error: string
  selectTenant: (tenant: string) => void
  reload: () => void
}

export const TenantContext = createContext<TenantContextValue | null>(null)

export function useTenant(): TenantContextValue {
  const value = useContext(TenantContext)
  if (!value) throw new Error('useTenant must be used within TenantProvider')
  return value
}
