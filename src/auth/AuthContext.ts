import { createContext, useContext } from 'react'

export interface AuthUser {
  id: string
  name: string
  initials: string
  email?: string
}

export interface AuthContextValue {
  user: AuthUser | null
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
