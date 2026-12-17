import { LogOut, Snowflake } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function Navbar() {
  const { currentUser, logout } = useAuth()

  if (!currentUser) return null

  const isManager = currentUser.role === 'manager'

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 text-sky-400">
            <Snowflake className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-zinc-100">
              Crystal People
            </span>
            <span className="text-xs text-zinc-500">Cold Chain Operations</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-zinc-100">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-zinc-400">
                {currentUser.department}
              </p>
            </div>
            <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-xs text-zinc-300">
              {currentUser.employee_code}
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                isManager
                  ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                  : 'border border-sky-500/30 bg-sky-500/10 text-sky-300'
              }`}
            >
              {isManager ? 'Manager' : 'Employee'}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Switch user</span>
          </button>
        </div>
      </div>
    </header>
  )
}
