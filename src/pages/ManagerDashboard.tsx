import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, Search, X } from 'lucide-react'
import { ReviewModal } from '../components/ReviewModal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { Review, User } from '../types'

type StatusFilter = 'all' | 'pending' | 'reviewed'

interface MonthOption {
  value: string
  label: string
}

const MONTH_OPTIONS: MonthOption[] = [
  { value: '2026-12', label: 'December 2026 (2026-12)' },
  { value: '2026-11', label: 'November 2026 (2026-11)' },
  { value: '2026-10', label: 'October 2026 (2026-10)' },
  { value: '2026-09', label: 'September 2026 (2026-09)' },
]

function computeReviewAverage(review: Review): number {
  return (review.output_quality + review.attendance + review.teamwork) / 3
}

export function ManagerDashboard() {
  const { currentUser } = useAuth()
  const [selectedMonth, setSelectedMonth] = useState('2026-12')
  const [employees, setEmployees] = useState<User[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [activeEmployee, setActiveEmployee] = useState<User | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchDashboardData() {
      setLoading(true)
      setLoadError(null)

      const [usersRes, reviewsRes] = await Promise.all([
        supabase
          .from('users')
          .select('*')
          .eq('role', 'employee')
          .order('employee_code', { ascending: true }),
        supabase
          .from('reviews')
          .select('*')
          .eq('review_month', selectedMonth),
      ])

      if (cancelled) return

      if (usersRes.error || reviewsRes.error) {
        setLoadError(
          usersRes.error?.message ??
            reviewsRes.error?.message ??
            'Failed to load team performance data.',
        )
        setLoading(false)
        return
      }

      setEmployees((usersRes.data ?? []) as User[])
      setReviews((reviewsRes.data ?? []) as Review[])
      setLoading(false)
    }

    void fetchDashboardData()
    return () => {
      cancelled = true
    }
  }, [selectedMonth])

  const reviewsByEmployee = useMemo(() => {
    const map = new Map<string, Review>()
    for (const review of reviews) {
      map.set(review.employee_id, review)
    }
    return map
  }, [reviews])

  const departments = useMemo(() => {
    const unique = new Set(employees.map((emp) => emp.department))
    return Array.from(unique).sort()
  }, [employees])

  const kpis = useMemo(() => {
    const teamSize = employees.length
    const reviewedCount = employees.reduce(
      (count, emp) => count + (reviewsByEmployee.has(emp.id) ? 1 : 0),
      0,
    )
    const pendingCount = Math.max(0, teamSize - reviewedCount)
    const progressPct =
      teamSize > 0 ? Math.round((reviewedCount / teamSize) * 100) : 0

    let monthAvgFormatted = '—'
    if (reviews.length > 0) {
      const total = reviews.reduce(
        (sum, rev) => sum + computeReviewAverage(rev),
        0,
      )
      monthAvgFormatted = `${(total / reviews.length).toFixed(1)} / 5.0`
    }

    return {
      teamSize,
      reviewedCount,
      pendingCount,
      progressPct,
      monthAvgFormatted,
    }
  }, [employees, reviews, reviewsByEmployee])

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return employees.filter((emp) => {
      const hasReview = reviewsByEmployee.has(emp.id)

      if (statusFilter === 'pending' && hasReview) return false
      if (statusFilter === 'reviewed' && !hasReview) return false

      if (departmentFilter !== 'all' && emp.department !== departmentFilter) {
        return false
      }

      if (query) {
        const matchesName = emp.name.toLowerCase().includes(query)
        const matchesCode = emp.employee_code.toLowerCase().includes(query)
        if (!matchesName && !matchesCode) return false
      }

      return true
    })
  }, [employees, reviewsByEmployee, statusFilter, departmentFilter, searchQuery])

  const handleReviewSaved = (savedReview: Review) => {
    setReviews((prev) => {
      const exists = prev.some(
        (r) =>
          r.employee_id === savedReview.employee_id &&
          r.review_month === savedReview.review_month,
      )
      if (exists) {
        return prev.map((r) =>
          r.employee_id === savedReview.employee_id &&
          r.review_month === savedReview.review_month
            ? savedReview
            : r,
        )
      }
      return [...prev, savedReview]
    })

    const reviewedEmp = employees.find((e) => e.id === savedReview.employee_id)
    setToastMessage(
      `Saved ${savedReview.review_month} review for ${reviewedEmp?.name ?? 'employee'}.`,
    )
  }

  const activeExistingReview = activeEmployee
    ? (reviewsByEmployee.get(activeEmployee.id) ?? null)
    : null

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header + Month Selector */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">
            Team Performance Check-ins
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Score cold-chain staff across Output Quality, Attendance, and Teamwork for the selected month.
          </p>
        </div>

        <div className="shrink-0">
          <label
            htmlFor="month-selector"
            className="mb-1 block text-xs font-medium text-zinc-400"
          >
            Review cycle
          </label>
          <select
            id="month-selector"
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value)
              setToastMessage(null)
            }}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
          >
            {MONTH_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline Toast Banner */}
      {toastMessage && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="text-emerald-300 hover:text-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Load Error */}
      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Top KPI Strip */}
      <section
        aria-label="Monthly review metrics"
        className="grid grid-cols-2 divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="p-4">
          <p className="text-xs font-medium text-zinc-400">Team Size</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
            {kpis.teamSize}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">Active cold-chain staff</p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-zinc-400">
            Reviewed ({selectedMonth})
          </p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold text-zinc-100">
              {kpis.reviewedCount} / {kpis.teamSize}
            </span>
            <span className="font-mono text-xs text-sky-400">
              {kpis.progressPct}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${kpis.progressPct}%` }}
            />
          </div>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-zinc-400">Pending Reviews</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-300">
            {kpis.pendingCount}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Awaiting check-in for {selectedMonth}
          </p>
        </div>

        <div className="p-4">
          <p className="text-xs font-medium text-zinc-400">Month Avg Score</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
            {kpis.monthAvgFormatted}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Across {kpis.reviewedCount} submitted reviews
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          {(
            [
              { id: 'all', label: `All (${kpis.teamSize})` },
              { id: 'pending', label: `Pending (${kpis.pendingCount})` },
              { id: 'reviewed', label: `Reviewed (${kpis.reviewedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === tab.id
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 focus:border-sky-500 focus:outline-none"
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or code..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-2 pr-3 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none sm:w-56"
            />
          </div>
        </div>
      </section>

      {/* Employee Roster Table */}
      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span>Loading {selectedMonth} roster...</span>
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-400">
            No employees match the current filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-950/60 text-xs font-medium text-zinc-400">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department &amp; Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Scores ({selectedMonth})</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {filteredEmployees.map((emp) => {
                  const review = reviewsByEmployee.get(emp.id)
                  const avg = review
                    ? computeReviewAverage(review).toFixed(1)
                    : null

                  return (
                    <tr
                      key={emp.id}
                      className="transition hover:bg-zinc-950/50"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-medium text-zinc-100">
                            {emp.name}
                          </span>
                          <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                            {emp.employee_code}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-zinc-200">
                          {emp.department}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {emp.designation}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        {review ? (
                          <span className="inline-block rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                            Reviewed
                          </span>
                        ) : (
                          <span className="inline-block rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {review ? (
                          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                            <span className="text-zinc-300">
                              O: {review.output_quality}
                            </span>
                            <span className="text-zinc-600">|</span>
                            <span className="text-zinc-300">
                              A: {review.attendance}
                            </span>
                            <span className="text-zinc-600">|</span>
                            <span className="text-zinc-300">
                              T: {review.teamwork}
                            </span>
                            <span className="ml-1 rounded bg-sky-500/15 px-1.5 py-0.5 font-semibold text-sky-300">
                              {avg}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">
                            Not scored yet
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveEmployee(emp)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                            review
                              ? 'border border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
                              : 'bg-sky-500 text-zinc-950 hover:bg-sky-400'
                          }`}
                        >
                          {review ? 'Edit review' : 'Write review'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Review Drawer / Modal */}
      {currentUser && (
        <ReviewModal
          key={`${activeEmployee?.id ?? 'none'}-${selectedMonth}-${activeExistingReview?.id ?? 'new'}`}
          isOpen={activeEmployee !== null}
          employee={activeEmployee}
          reviewerId={currentUser.id}
          reviewMonth={selectedMonth}
          existingReview={activeExistingReview}
          onClose={() => setActiveEmployee(null)}
          onSaved={handleReviewSaved}
        />
      )}
    </main>
  )
}
