export const PAGE_SIZE = 10

export function getApiUrl(path: string): string {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
  if (!apiBaseUrl) {
    throw new Error(
      'Falta la variable de entorno requerida VITE_API_BASE_URL con la URL base del API.',
    )
  }

  return `${apiBaseUrl.replace(/\/+$/, '')}${path}`
}
