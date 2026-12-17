import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, ChevronDown, ChevronUp, Loader2, Snowflake } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { User } from '../types'

interface DemoAccount {
  code: string
  label: string
  detail: string
  roleLabel: string
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    code: 'CG-MGR-01',
    label: 'Vikramaditya Singh (CG-MGR-01)',
    detail: 'Regional Operations Head, full 20-member roster and reviews',
    roleLabel: 'Manager',
  },
  {
    code: 'CG-EMP-01',
    label: 'Aarav Sharma (CG-EMP-01)',
    detail: 'Cold Storage Supervisor, 4 monthly reviews on record',
    roleLabel: 'Employee',
  },
  {
    code: 'CG-EMP-02',
    label: 'Priya Nair (CG-EMP-02)',
    detail: 'Reefer Fleet Coordinator, 3 monthly reviews with trend history',
    roleLabel: 'Employee',
  },
]

export function LoginPage() {
  const { loginWithCode } = useAuth()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submittingCode, setSubmittingCode] = useState<string | null>(null)

  const [directoryOpen, setDirectoryOpen] = useState(false)
  const [directoryUsers, setDirectoryUsers] = useState<User[]>([])
  const [directoryLoading, setDirectoryLoading] = useState(false)
  const [directoryError, setDirectoryError] = useState<string | null>(null)

  useEffect(() => {
    if (!directoryOpen || directoryUsers.length > 0) return

    let cancelled = false
    async function loadDirectory() {
      setDirectoryLoading(true)
      setDirectoryError(null)
      const { data, error: fetchError } = await supabase
        .from('users')
        .select('*')
        .order('role', { ascending: false })
        .order('employee_code', { ascending: true })

      if (cancelled) return

      if (fetchError) {
        setDirectoryError('Could not load team directory from Supabase.')
      } else {
        setDirectoryUsers((data ?? []) as User[])
      }
      setDirectoryLoading(false)
    }

    void loadDirectory()
    return () => {
      cancelled = true
    }
  }, [directoryOpen, directoryUsers.length])

  const handleLogin = async (targetCode: string) => {
    setError(null)
    setSubmittingCode(targetCode || 'MANUAL')
    const result = await loginWithCode(targetCode)
    if (!result.success) {
      setError(result.error ?? 'Unable to sign in with that employee code.')
    }
    setSubmittingCode(null)
  }

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault()
    await handleLogin(code)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-sky-400">
            <Snowflake className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-zinc-100">
              Crystal People (Lite)
            </h1>
            <p className="text-sm text-zinc-400">
              Crystal Group Cold Chain Internal Portal
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <form onSubmit={handleFormSubmit} className="space-y-3">
            <label
              htmlFor="employee-code"
              className="block text-sm font-medium text-zinc-300"
            >
              Employee code
            </label>
            <div className="flex gap-2">
              <input
                id="employee-code"
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g., CG-MGR-01 or CG-EMP-05"
                autoComplete="off"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 placeholder:font-sans placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={submittingCode !== null}
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingCode === (code || 'MANUAL') ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  'Sign in'
                )}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}
          </form>

          <div className="mt-6 border-t border-zinc-800 pt-5">
            <p className="mb-2 text-xs font-medium text-zinc-400">
              Demo quick sign-in
            </p>
            <div className="divide-y divide-zinc-800 rounded-lg border border-zinc-800 bg-zinc-950">
              {DEMO_ACCOUNTS.map((demo) => {
                const isBusy = submittingCode === demo.code
                return (
                  <button
                    key={demo.code}
                    type="button"
                    disabled={submittingCode !== null}
                    onClick={() => void handleLogin(demo.code)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-100">
                        {demo.label}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {demo.detail}
                      </p>
                    </div>
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-400" />
                    ) : (
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                          demo.roleLabel === 'Manager'
                            ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                            : 'border border-sky-500/30 bg-sky-500/10 text-sky-300'
                        }`}
                      >
                        {demo.roleLabel}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setDirectoryOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-md py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              <span>Browse all 21 team members</span>
              {directoryOpen ? (
                <ChevronUp className="h-4 w-4 text-zinc-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-500" />
              )}
            </button>

            {directoryOpen && (
              <div className="mt-2 max-h-56 divide-y divide-zinc-800 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950">
                {directoryLoading && (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-zinc-400">
                    <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                    <span>Loading team directory...</span>
                  </div>
                )}

                {directoryError && (
                  <p className="px-3 py-4 text-center text-xs text-rose-300">
                    {directoryError}
                  </p>
                )}

                {!directoryLoading &&
                  !directoryError &&
                  directoryUsers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      disabled={submittingCode !== null}
                      onClick={() => void handleLogin(member.employee_code)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-zinc-900"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-200">
                          {member.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {member.designation}, {member.department}
                        </p>
                      </div>
                      <span className="ml-3 shrink-0 font-mono text-[11px] text-zinc-400">
                        {member.employee_code}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
