const API_BASE = import.meta.env.VITE_API_BASE || ''

export function getApiUrl(path: string = ''): string {
  return `${API_BASE}${path}`
}

export function getApiToken(): string | null {
  return localStorage.getItem('api_token')
}

export function setApiToken(token: string): void {
  localStorage.setItem('api_token', token)
}

export function clearApiToken(): void {
  localStorage.removeItem('api_token')
}