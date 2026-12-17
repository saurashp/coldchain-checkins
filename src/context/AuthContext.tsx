import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { supabase } from '../lib/supabase'
import type { User } from '../types'

const STORAGE_KEY = 'crystal_people_user'

interface LoginResult {
  success: boolean
  error?: string
}

interface AuthContextValue {
  currentUser: User | null
  loading: boolean
  loginWithCode: (code: string) => Promise<LoginResult>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as User
        if (parsed && parsed.id && parsed.employee_code && parsed.role) {
          setCurrentUser(parsed)
        } else {
          localStorage.removeItem(STORAGE_KEY)
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  const loginWithCode = useCallback(async (code: string): Promise<LoginResult> => {
    const normalizedCode = code.trim().toUpperCase()
    if (!normalizedCode) {
      return { success: false, error: 'Please enter an employee code.' }
    }

    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('employee_code', normalizedCode)
      .single()

    if (error || !data) {
      return {
        success: false,
        error: `No team member found for code "${normalizedCode}". Try CG-MGR-01 or CG-EMP-01.`,
      }
    }

    const user = data as User
    setCurrentUser(user)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
    return { success: true }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setCurrentUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ currentUser, loading, loginWithCode, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
