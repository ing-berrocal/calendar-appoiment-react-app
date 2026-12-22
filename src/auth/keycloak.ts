import Keycloak from 'keycloak-js'

export const SIGNED_OUT_PATH = '/signed-out'

const requiredVariables = {
  VITE_KEYCLOAK_URL: import.meta.env.VITE_KEYCLOAK_URL,
  VITE_KEYCLOAK_REALM: import.meta.env.VITE_KEYCLOAK_REALM,
  VITE_KEYCLOAK_CLIENT_ID: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
}

const missingVariables = Object.entries(requiredVariables)
  .filter(([, value]) => !value?.trim())
  .map(([name]) => name)

export const keycloakConfigError =
  missingVariables.length > 0
    ? `Faltan variables de entorno de Keycloak: ${missingVariables.join(', ')}`
    : null

export const keycloak: Keycloak | null = keycloakConfigError
  ? null
  : new Keycloak({
      url: requiredVariables.VITE_KEYCLOAK_URL,
      realm: requiredVariables.VITE_KEYCLOAK_REALM,
      clientId: requiredVariables.VITE_KEYCLOAK_CLIENT_ID,
    })

let initPromise: Promise<boolean> | null = null

// Shared promise so StrictMode double effects never initialize the adapter twice.
export function initKeycloak(): Promise<boolean> {
  if (!keycloak) return Promise.reject(new Error(keycloakConfigError ?? ''))
  if (initPromise) return initPromise

  const isSignedOutPage = window.location.pathname === SIGNED_OUT_PATH
  const instance = keycloak

  initPromise = instance
    .init({
      ...(isSignedOutPage ? {} : { onLoad: 'login-required' as const }),
      pkceMethod: 'S256',
      checkLoginIframe: false,
    })
    .then((authenticated) => {
      instance.onTokenExpired = () => {
        instance.updateToken(30).catch(() => {
          void instance.login({ redirectUri: window.location.href })
        })
      }
      instance.onAuthRefreshError = () => {
        void instance.login({ redirectUri: window.location.href })
      }
      return authenticated
    })
    .catch((error: unknown) => {
      initPromise = null
      throw error
    })

  return initPromise
}
