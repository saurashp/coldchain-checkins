import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckSquare,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { AISummaryPayload, Review } from '../types'

function formatReviewMonth(monthStr: string): string {
  const [yearStr, monthNumStr] = monthStr.split('-')
  const year = Number(yearStr)
  const monthIndex = Number(monthNumStr) - 1
  if (!year || Number.isNaN(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return monthStr
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1))
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function computeReviewAverage(review: Review): number {
  return (review.output_quality + review.attendance + review.teamwork) / 3
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 4) {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
  }
  if (score >= 3) {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-300'
  }
  return 'border-rose-500/30 bg-rose-500/10 text-rose-300'
}

export function EmployeeDashboard() {
  const { currentUser } = useAuth()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  useEffect(() => {
    if (!currentUser) return
    const userId = currentUser.id
    let cancelled = false

    async function fetchEmployeeReviews() {
      setLoading(true)
      setLoadError(null)
      setAiError(null)

      const { data, error } = await supabase
        .from('reviews')
        .select('*, reviewer:users!reviewer_id(name, employee_code, designation)')
        .eq('employee_id', userId)
        .order('review_month', { ascending: false })

      if (cancelled) return

      if (error) {
        setLoadError(error.message ?? 'Could not load your review history.')
        setLoading(false)
        return
      }

      setReviews((data ?? []) as Review[])
      setLoading(false)
    }

    void fetchEmployeeReviews()
    return () => {
      cancelled = true
    }
  }, [currentUser])

  const summary = useMemo(() => {
    if (reviews.length === 0) {
      return {
        overallAvg: null as number | null,
        outputAvg: null as number | null,
        attendanceAvg: null as number | null,
        teamworkAvg: null as number | null,
        trendDelta: null as number | null,
      }
    }

    const count = reviews.length
    const outputAvg =
      reviews.reduce((sum, r) => sum + r.output_quality, 0) / count
    const attendanceAvg =
      reviews.reduce((sum, r) => sum + r.attendance, 0) / count
    const teamworkAvg =
      reviews.reduce((sum, r) => sum + r.teamwork, 0) / count
    const overallAvg =
      reviews.reduce((sum, r) => sum + computeReviewAverage(r), 0) / count

    let trendDelta: number | null = null
    if (reviews.length >= 2) {
      const latestAvg = computeReviewAverage(reviews[0])
      const prevAvg = computeReviewAverage(reviews[1])
      trendDelta = Number((latestAvg - prevAvg).toFixed(1))
    }

    return {
      overallAvg,
      outputAvg,
      attendanceAvg,
      teamworkAvg,
      trendDelta,
    }
  }, [reviews])

  const cachedAiSummary = reviews[0]?.ai_summary ?? null

  const handleGenerateInsights = async () => {
    if (!currentUser || reviews.length === 0 || aiLoading) return

    setAiError(null)
    setAiLoading(true)

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_takeaways',
          payload: {
            employeeName: currentUser.name,
            designation: currentUser.designation,
            department: currentUser.department,
            reviews: reviews.slice(0, 6).map((r) => ({
              review_month: r.review_month,
              output_quality: r.output_quality,
              attendance: r.attendance,
              teamwork: r.teamwork,
              comment: r.comment,
            })),
          },
        }),
      })

      const data = (await response.json()) as Partial<AISummaryPayload> & {
        error?: string
      }

      if (
        !response.ok ||
        typeof data.strength_trend !== 'string' ||
        typeof data.bottleneck !== 'string' ||
        !Array.isArray(data.action_items)
      ) {
        throw new Error(
          data.error ??
            'Could not generate coaching insights. Check your Gemini API setup.',
        )
      }

      const payload: AISummaryPayload = {
        strength_trend: data.strength_trend,
        bottleneck: data.bottleneck,
        action_items: data.action_items,
        generated_at: data.generated_at ?? new Date().toISOString(),
      }

      const latestReviewId = reviews[0].id
      const { error: cacheError } = await supabase
        .from('reviews')
        .update({ ai_summary: payload })
        .eq('id', latestReviewId)

      if (cacheError) {
        throw new Error(
          cacheError.message ?? 'Generated insights, but failed to cache them.',
        )
      }

      setReviews((prev) =>
        prev.map((rev, idx) =>
          idx === 0 ? { ...rev, ai_summary: payload } : rev,
        ),
      )
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to generate AI insights.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="border-b border-zinc-800 pb-5">
        <h1 className="text-xl font-semibold text-zinc-100">
          {currentUser?.name} — Performance History
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {currentUser?.designation}, {currentUser?.department} (
          {currentUser?.employee_code})
        </p>
      </div>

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

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 py-16 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          <span>Loading your monthly performance timeline...</span>
        </div>
      ) : (
        <>
          {/* Top Score Summary Strip (4 KPI Metrics) */}
          <section
            aria-label="Career score summary"
            className="grid grid-cols-1 divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0"
          >
            <div className="p-4">
              <p className="text-xs font-medium text-zinc-400">
                Overall Career Avg
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
                {summary.overallAvg !== null
                  ? `${summary.overallAvg.toFixed(1)} / 5.0`
                  : '—'}
              </p>
              <div className="mt-2">
                {summary.trendDelta !== null ? (
                  <span
                    className={`inline-block rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                      summary.trendDelta > 0
                        ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : summary.trendDelta < 0
                          ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                          : 'border border-zinc-700 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    {summary.trendDelta > 0
                      ? `+${summary.trendDelta.toFixed(1)}`
                      : summary.trendDelta.toFixed(1)}{' '}
                    vs last month
                  </span>
                ) : (
                  <span className="text-xs text-zinc-500">
                    {reviews.length === 1
                      ? '1 month logged'
                      : 'No reviews logged'}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4">
              <p className="text-xs font-medium text-zinc-400">
                Output Quality Avg
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
                {summary.outputAvg !== null
                  ? `${summary.outputAvg.toFixed(1)} / 5.0`
                  : '—'}
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all duration-300"
                  style={{
                    width: `${summary.outputAvg !== null ? (summary.outputAvg / 5) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="p-4">
              <p className="text-xs font-medium text-zinc-400">
                Attendance Avg
              </p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
                {summary.attendanceAvg !== null
                  ? `${summary.attendanceAvg.toFixed(1)} / 5.0`
                  : '—'}
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all duration-300"
                  style={{
                    width: `${summary.attendanceAvg !== null ? (summary.attendanceAvg / 5) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="p-4">
              <p className="text-xs font-medium text-zinc-400">Teamwork Avg</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-zinc-100">
                {summary.teamworkAvg !== null
                  ? `${summary.teamworkAvg.toFixed(1)} / 5.0`
                  : '—'}
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all duration-300"
                  style={{
                    width: `${summary.teamworkAvg !== null ? (summary.teamworkAvg / 5) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </section>

          {/* AI Growth Trajectory & Next-Month Focus */}
          <section
            aria-label="AI Growth Trajectory and Next-Month Focus"
            className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  AI Growth Trajectory &amp; Next-Month Focus
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {cachedAiSummary
                    ? `Synthesized across your logged reviews on ${formatTimestamp(cachedAiSummary.generated_at)}`
                    : reviews.length > 0
                      ? 'Synthesize your multi-month feedback into 1 strength trend, 1 bottleneck, and 2 concrete next-month actions'
                      : 'Insights become available once at least one monthly review is recorded'}
                </p>
              </div>

              {reviews.length > 0 && !cachedAiSummary && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateInsights()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {aiLoading
                      ? 'Analyzing reviews...'
                      : 'Generate Next-Month Action Plan'}
                  </span>
                </button>
              )}

              {reviews.length > 0 && cachedAiSummary && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateInsights()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${aiLoading ? 'animate-spin' : ''}`}
                  />
                  <span>{aiLoading ? 'Refreshing...' : 'Refresh Insights'}</span>
                </button>
              )}
            </div>

            {aiError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{aiError}</span>
              </div>
            )}

            {cachedAiSummary && (
              <div className="mt-4 grid gap-4 border-t border-zinc-800 pt-4 sm:grid-cols-2">
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-medium text-emerald-300">
                      Strength trend
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-200">
                      {cachedAiSummary.strength_trend}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-amber-300">
                      Recurring bottleneck
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-200">
                      {cachedAiSummary.bottleneck}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-sky-300">
                    Concrete action items
                  </p>
                  <ul className="mt-1.5 space-y-2">
                    {cachedAiSummary.action_items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm leading-relaxed text-zinc-200"
                      >
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          {/* Vertical Monthly Score Timeline */}
          <section aria-label="Monthly review timeline" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-100">
                Monthly Score Timeline
              </h2>
              <span className="font-mono text-xs text-zinc-400">
                {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
              </span>
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center">
                <Calendar className="mx-auto h-6 w-6 text-zinc-500" />
                <p className="mt-3 text-sm text-zinc-300">
                  No monthly check-ins recorded yet. Once your manager submits your monthly review, your score timeline will appear here.
                </p>
              </div>
            ) : (
              <div className="relative space-y-5 pl-6">
                <div
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 left-2 w-px bg-zinc-800"
                />

                {reviews.map((review, index) => {
                  const monthAvg = computeReviewAverage(review)
                  const reviewerName =
                    review.reviewer?.name ?? 'Regional Operations Head'
                  const reviewerDesignation =
                    review.reviewer?.designation ?? 'Manager'

                  return (
                    <article
                      key={review.id}
                      className="relative rounded-xl border border-zinc-800 bg-zinc-900 p-5"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute top-6 -left-[21px] h-2.5 w-2.5 rounded-full border-2 bg-zinc-950 ${
                          index === 0 ? 'border-sky-400' : 'border-zinc-600'
                        }`}
                      />

                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-zinc-100">
                              {formatReviewMonth(review.review_month)}
                            </h3>
                            <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                              {review.review_month}
                            </span>
                            {index === 0 && (
                              <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                                Latest
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">
                            Reviewed by {reviewerName} ({reviewerDesignation}) on{' '}
                            {formatTimestamp(review.created_at)}
                          </p>
                        </div>

                        <span
                          className={`rounded-md border px-2.5 py-1 font-mono text-sm font-semibold ${getScoreBadgeClasses(monthAvg)}`}
                        >
                          {monthAvg.toFixed(1)} / 5.0
                        </span>
                      </div>

                      {/* 3 Dimension Mini-Bars */}
                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        {[
                          { label: 'Output Quality', score: review.output_quality },
                          { label: 'Attendance', score: review.attendance },
                          { label: 'Teamwork', score: review.teamwork },
                        ].map((dim) => (
                          <div
                            key={dim.label}
                            className="rounded-lg border border-zinc-800 bg-zinc-950 p-3"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-400">{dim.label}</span>
                              <span className="font-mono font-semibold text-zinc-100">
                                {dim.score}/5
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                              <div
                                className="h-full rounded-full bg-sky-500"
                                style={{ width: `${(dim.score / 5) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Manager Written Feedback */}
                      <div className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
                        <p className="text-xs font-medium text-zinc-400">
                          Manager written feedback
                        </p>
                        <blockquote className="mt-1.5 text-sm leading-relaxed text-zinc-200">
                          {review.comment}
                        </blockquote>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
