import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { RefineCommentResponse, Review, User } from '../types'
import { RatingSelector } from './RatingSelector'

interface ReviewModalProps {
  isOpen: boolean
  employee: User | null
  reviewerId: string
  reviewMonth: string
  existingReview?: Review | null
  onClose: () => void
  onSaved: (savedReview: Review) => void
}

const MIN_COMMENT_LENGTH = 10
const MIN_AI_DRAFT_LENGTH = 5

export function ReviewModal({
  isOpen,
  employee,
  reviewerId,
  reviewMonth,
  existingReview,
  onClose,
  onSaved,
}: ReviewModalProps) {
  const [outputQuality, setOutputQuality] = useState(
    existingReview?.output_quality ?? 3,
  )
  const [attendance, setAttendance] = useState(
    existingReview?.attendance ?? 3,
  )
  const [teamwork, setTeamwork] = useState(existingReview?.teamwork ?? 3)
  const [comment, setComment] = useState(existingReview?.comment ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiResult, setAiResult] = useState<RefineCommentResponse | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !aiLoading) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose, saving, aiLoading])

  if (!isOpen || !employee) return null

  const overallScore = ((outputQuality + attendance + teamwork) / 3).toFixed(1)
  const trimmedLength = comment.trim().length
  const canRunAi =
    trimmedLength >= MIN_AI_DRAFT_LENGTH && !aiLoading && !saving

  const handleRefineComment = async () => {
    if (!canRunAi) return
    setAiError(null)
    setAiLoading(true)

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'refine_comment',
          payload: {
            employeeName: employee.name,
            designation: employee.designation,
            department: employee.department,
            scores: {
              output_quality: outputQuality,
              attendance,
              teamwork,
            },
            draftComment: comment.trim(),
          },
        }),
      })

      const data = (await response.json()) as Partial<RefineCommentResponse> & {
        error?: string
      }

      if (!response.ok || typeof data.refined_comment !== 'string') {
        throw new Error(
          data.error ?? 'Could not refine feedback. Check your Gemini API setup.',
        )
      }

      setAiResult({
        alignment_warning: data.alignment_warning ?? null,
        refined_comment: data.refined_comment,
      })
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to reach AI co-pilot.',
      )
    } finally {
      setAiLoading(false)
    }
  }

  const handleApplySuggestion = () => {
    if (!aiResult?.refined_comment) return
    setComment(aiResult.refined_comment)
    setAiResult(null)
    setError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanedComment = comment.trim()
    if (cleanedComment.length < MIN_COMMENT_LENGTH) {
      setError(
        `Please write at least ${MIN_COMMENT_LENGTH} characters of feedback before submitting.`,
      )
      return
    }

    setSaving(true)
    const { data, error: upsertError } = await supabase
      .from('reviews')
      .upsert(
        {
          employee_id: employee.id,
          reviewer_id: reviewerId,
          review_month: reviewMonth,
          output_quality: outputQuality,
          attendance,
          teamwork,
          comment: cleanedComment,
          ai_summary: null,
        },
        { onConflict: 'employee_id,review_month' },
      )
      .select()
      .single()

    setSaving(false)

    if (upsertError || !data) {
      setError(
        upsertError?.message ?? 'Could not save review. Please try again.',
      )
      return
    }

    onSaved(data as Review)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-6 py-4">
          <div>
            <h2
              id="review-modal-title"
              className="text-base font-semibold text-zinc-100"
            >
              {existingReview ? 'Edit monthly review' : 'Write monthly review'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {employee.name} ({employee.employee_code}), {employee.designation} in{' '}
              {employee.department} | Cycle: {reviewMonth}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-right">
              <span className="block text-[10px] text-zinc-400">
                Overall score
              </span>
              <span className="font-mono text-sm font-semibold text-sky-400">
                {overallScore} / 5.0
              </span>
            </div>
            <button
              type="button"
              disabled={saving || aiLoading}
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="space-y-4">
            <RatingSelector
              label="Output Quality"
              description="Cold-chain accuracy, turnaround speed & SOP adherence"
              value={outputQuality}
              onChange={setOutputQuality}
            />

            <RatingSelector
              label="Attendance"
              description="Shift punctuality, handover readiness & schedule reliability"
              value={attendance}
              onChange={setAttendance}
            />

            <RatingSelector
              label="Teamwork"
              description="Cross-shift coordination, fleet communication & dock support"
              value={teamwork}
              onChange={setTeamwork}
            />
          </div>

          <div className="space-y-2.5 border-t border-zinc-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="review-comment"
                className="text-sm font-medium text-zinc-100"
              >
                Manager feedback
              </label>
              <button
                type="button"
                disabled={!canRunAi}
                onClick={() => void handleRefineComment()}
                className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:border-zinc-800 disabled:bg-zinc-950 disabled:text-zinc-500"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                )}
                <span>
                  {aiLoading
                    ? 'Checking alignment...'
                    : 'Refine & Check Alignment'}
                </span>
              </button>
            </div>

            <textarea
              id="review-comment"
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Write rough notes or specific observations from this month's operations (minimum 10 characters to submit)..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />

            <div className="flex items-center justify-between text-xs">
              <span
                className={
                  trimmedLength < MIN_COMMENT_LENGTH
                    ? 'text-zinc-500'
                    : 'text-emerald-400'
                }
              >
                {trimmedLength} / {MIN_COMMENT_LENGTH} minimum characters
              </span>
              {existingReview && (
                <span className="text-zinc-500">
                  Updating existing {reviewMonth} entry
                </span>
              )}
            </div>

            {/* AI Co-Pilot Error */}
            {aiError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{aiError}</span>
              </div>
            )}

            {/* AI Co-Pilot Output */}
            {aiResult && (
              <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                {aiResult.alignment_warning && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      <strong className="font-semibold">
                        Score-Comment Alignment Note:
                      </strong>{' '}
                      {aiResult.alignment_warning}
                    </span>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium text-sky-300">
                    Suggested SBI feedback
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-200">
                    {aiResult.refined_comment}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApplySuggestion}
                    className="rounded-md bg-sky-500 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-sky-400"
                  >
                    Apply Suggested Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiResult(null)}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-800 pt-4">
            <button
              type="button"
              disabled={saving || aiLoading}
              onClick={onClose}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || aiLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {saving
                  ? 'Saving review...'
                  : existingReview
                    ? 'Update review'
                    : 'Submit review'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
