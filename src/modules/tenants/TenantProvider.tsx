import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { TenantContext, type TenantContextValue } from './TenantContext'
import { listMyTenants, type Tenant } from './tenantApi'

const STORAGE_PREFIX = 'selectedTenant:'

function readStoredTenant(userId: string): string | null {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + userId)
  } catch {
    return null
  }
}

function writeStoredTenant(userId: string, tenant: string | null): void {
  try {
    if (tenant) window.localStorage.setItem(STORAGE_PREFIX + userId, tenant)
    else window.localStorage.removeItem(STORAGE_PREFIX + userId)
  } catch {
    // La selección sigue vigente en memoria si el almacenamiento no está disponible.
  }
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    listMyTenants(controller.signal)
      .then((result) => {
        setTenants(result)
        const stored = userId ? readStoredTenant(userId) : null
        const valid = result.some((item) => item.tenant === stored)
        setSelectedTenant(valid ? stored : null)
        if (userId && !valid && stored) writeStoredTenant(userId, null)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setTenants([])
        setError(
          cause instanceof Error && cause.message
            ? cause.message
            : 'No se pudieron cargar las empresas autorizadas.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [userId, attempt])

  const selectTenant = useCallback(
    (tenant: string) => {
      if (!tenants.some((item) => item.tenant === tenant)) return
      setSelectedTenant(tenant)
      if (userId) writeStoredTenant(userId, tenant)
    },
    [tenants, userId],
  )

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setSelectedTenant(null)
    setAttempt((value) => value + 1)
  }, [])

  const value = useMemo<TenantContextValue>(
    () => ({ tenants, selectedTenant, loading, error, selectTenant, reload }),
    [tenants, selectedTenant, loading, error, selectTenant, reload],
  )

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}
