import { useEffect, useState, type ReactNode } from 'react'
import { Button, Loader } from 'rsuite'
import { AuthContext, type AuthContextValue, type AuthUser } from './AuthContext'
import {
  SIGNED_OUT_PATH,
  initKeycloak,
  keycloak,
  keycloakConfigError,
} from './keycloak'

type Status = 'loading' | 'authenticated' | 'signed-out' | 'error'

function buildUser(): AuthUser | null {
  const token = keycloak?.tokenParsed as
    | { sub?: string; name?: string; preferred_username?: string; email?: string }
    | undefined
  if (!token?.sub) return null
  const name = token.name ?? token.preferred_username ?? token.email ?? 'Usuario'
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'U'
  return { id: token.sub, name, initials, email: token.email }
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeContent: 'center',
        justifyItems: 'center',
        gap: 16,
        textAlign: 'center',
        padding: 24,
      }}
    >
      {children}
    </div>
  )
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(
    keycloakConfigError ? 'error' : 'loading',
  )
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (keycloakConfigError) return
    let cancelled = false
    initKeycloak()
      .then((authenticated) => {
        if (cancelled) return
        if (authenticated) setStatus('authenticated')
        else if (window.location.pathname === SIGNED_OUT_PATH)
          setStatus('signed-out')
        else void keycloak?.login({ redirectUri: window.location.href })
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  if (status === 'loading') {
    return (
      <Message>
        <Loader size="md" content="Verificando sesión..." />
      </Message>
    )
  }

  if (status === 'error') {
    return (
      <Message>
        <h2>No se pudo iniciar la autenticación</h2>
        <p>{keycloakConfigError ?? 'No fue posible conectar con Keycloak.'}</p>
        {!keycloakConfigError && (
          <Button
            appearance="primary"
            onClick={() => {
              setStatus('loading')
              setAttempt((value) => value + 1)
            }}
          >
            Reintentar
          </Button>
        )}
      </Message>
    )
  }

  if (status === 'signed-out') {
    return (
      <Message>
        <h2>Sesión cerrada</h2>
        <p>Has cerrado sesión correctamente.</p>
        <Button
          appearance="primary"
          onClick={() => void keycloak?.login({ redirectUri: window.location.origin + '/' })}
        >
          Iniciar sesión
        </Button>
      </Message>
    )
  }

  const value: AuthContextValue = {
    user: buildUser(),
    logout: () =>
      void keycloak?.logout({
        redirectUri: window.location.origin + SIGNED_OUT_PATH,
      }),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
