import { keycloak } from './keycloak'

const MIN_TOKEN_VALIDITY_SECONDS = 30

async function getValidToken(): Promise<string> {
  if (!keycloak?.authenticated) {
    throw new Error('No hay una sesión activa.')
  }

  try {
    await keycloak.updateToken(MIN_TOKEN_VALIDITY_SECONDS)
  } catch {
    void keycloak.login({ redirectUri: window.location.href })
    throw new Error('La sesión expiró. Redirigiendo al inicio de sesión.')
  }

  if (!keycloak.token) {
    throw new Error('No se pudo obtener el token de acceso.')
  }
  return keycloak.token
}

export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${await getValidToken()}`)
  return fetch(input, { ...init, headers })
}
