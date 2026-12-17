import type { VercelRequest, VercelResponse } from '@vercel/node'

export interface RefineCommentPayload {
  employeeName: string
  designation: string
  department: string
  scores: {
    output_quality: number
    attendance: number
    teamwork: number
  }
  draftComment: string
}

export interface ReviewInputItem {
  review_month: string
  output_quality: number
  attendance: number
  teamwork: number
  comment: string
}

export interface GenerateTakeawaysPayload {
  employeeName: string
  designation: string
  department: string
  reviews: ReviewInputItem[]
}

type AIRequestBody =
  | { action: 'refine_comment'; payload: RefineCommentPayload }
  | { action: 'generate_takeaways'; payload: GenerateTakeawaysPayload }

export interface AIProcessResult {
  status: number
  body: Record<string, unknown>
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
  error?: {
    message?: string
  }
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim()
  }
  return trimmed
}

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503])

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isTransientErrorMessage(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes('high demand') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('rate limit')
  )
}

async function callGeminiJson<T>(
  apiKey: string,
  systemInstruction: string,
  userPrompt: string,
  responseSchema: Record<string, unknown>,
): Promise<T> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema,
      temperature: 0.3,
    },
  })

  const maxAttempts = 3
  let lastError: Error = new Error('Gemini API request failed.')

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      })

      const data = (await response.json()) as GeminiResponse

      if (!response.ok) {
        const msg =
          data.error?.message || `Gemini API failed with status ${response.status}`
        lastError = new Error(msg)
        const shouldRetry =
          attempt < maxAttempts &&
          (RETRYABLE_STATUS_CODES.has(response.status) ||
            isTransientErrorMessage(msg))
        if (shouldRetry) {
          await sleep(400 * attempt)
          continue
        }
        throw lastError
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text
      if (!rawText) {
        throw new Error('Gemini returned an empty response.')
      }

      return JSON.parse(stripJsonFences(rawText)) as T
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      if (attempt < maxAttempts && isTransientErrorMessage(lastError.message)) {
        await sleep(400 * attempt)
        continue
      }
      throw lastError
    }
  }

  throw lastError
}

export async function processAIRequest(
  rawBody: unknown,
  apiKey: string | undefined,
): Promise<AIProcessResult> {
  if (!apiKey || !apiKey.trim()) {
    return {
      status: 500,
      body: {
        error:
          'GEMINI_API_KEY is not configured. Add it to .env (local) or Vercel Environment Variables.',
      },
    }
  }

  const parsed = rawBody as Partial<AIRequestBody> | null
  if (!parsed || typeof parsed !== 'object' || !parsed.action || !parsed.payload) {
    return {
      status: 400,
      body: { error: 'Request body must include action and payload.' },
    }
  }

  try {
    if (parsed.action === 'refine_comment') {
      const payload = parsed.payload as RefineCommentPayload
      if (
        !payload.draftComment ||
        payload.draftComment.trim().length < 5 ||
        !payload.scores
      ) {
        return {
          status: 400,
          body: {
            error: 'Draft comment (at least 5 characters) and scores are required.',
          },
        }
      }

      const systemPrompt = [
        'You are an HR & Operations Coach for Crystal Group (Cold Chain Logistics).',
        'Compare the 1-5 scores against the manager draft comment.',
        'Rule 1 (alignment_warning): Check if any score is <= 2 without constructive explanation in the draft comment, or if any score is >= 4 while the draft text is overly harsh or contradictory. If aligned, return null; otherwise return a concise 1-sentence warning.',
        'Rule 2 (refined_comment): Rewrite draftComment into clear, constructive, SBI-style (Situation-Behavior-Impact) feedback in 2-4 sentences tailored to their cold-chain role. STRICTLY preserve only the factual observations present in draftComment—never invent specific incidents, metrics, or errors not mentioned in draftComment (if a low score has no explanation in draftComment, keep the feedback focused on the general dimension needing improvement without fabricating details).',
      ].join(' ')

      const userPrompt = JSON.stringify({
        employeeName: payload.employeeName,
        designation: payload.designation,
        department: payload.department,
        scores_out_of_5: payload.scores,
        draftComment: payload.draftComment.trim(),
      })

      const result = await callGeminiJson<{
        alignment_warning: string | null
        refined_comment: string
      }>(apiKey, systemPrompt, userPrompt, {
        type: 'OBJECT',
        properties: {
          alignment_warning: { type: 'STRING', nullable: true },
          refined_comment: { type: 'STRING' },
        },
        required: ['alignment_warning', 'refined_comment'],
      })

      return {
        status: 200,
        body: {
          alignment_warning:
            typeof result.alignment_warning === 'string' &&
            result.alignment_warning.trim().length > 0
              ? result.alignment_warning.trim()
              : null,
          refined_comment: (result.refined_comment ?? '').trim(),
        },
      }
    }

    if (parsed.action === 'generate_takeaways') {
      const payload = parsed.payload as GenerateTakeawaysPayload
      const recentReviews = Array.isArray(payload.reviews)
        ? payload.reviews.slice(0, 6)
        : []

      if (recentReviews.length === 0) {
        return {
          status: 400,
          body: { error: 'At least one review is required to generate takeaways.' },
        }
      }

      const systemPrompt = [
        'You are an HR & Operations Coach for Crystal Group (Cold Chain Logistics).',
        'Analyze up to the last 6 months of 1-5 scores (output_quality, attendance, teamwork) and manager comments.',
        'Return 1 specific strength_trend grounded in the reviews, 1 recurring bottleneck (or growth opportunity if all scores are 5), and exactly 2 concrete, actionable action_items for next month.',
        'Do not invent facts or incidents absent from the reviews.',
      ].join(' ')

      const userPrompt = JSON.stringify({
        employeeName: payload.employeeName,
        designation: payload.designation,
        department: payload.department,
        reviews_newest_first: recentReviews,
      })

      const result = await callGeminiJson<{
        strength_trend: string
        bottleneck: string
        action_items: string[]
      }>(apiKey, systemPrompt, userPrompt, {
        type: 'OBJECT',
        properties: {
          strength_trend: { type: 'STRING' },
          bottleneck: { type: 'STRING' },
          action_items: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: ['strength_trend', 'bottleneck', 'action_items'],
      })

      const cleanItems = (Array.isArray(result.action_items) ? result.action_items : [])
        .map((item) => String(item).trim())
        .filter(Boolean)
        .slice(0, 2)

      return {
        status: 200,
        body: {
          strength_trend: (result.strength_trend ?? '').trim(),
          bottleneck: (result.bottleneck ?? '').trim(),
          action_items: cleanItems,
          generated_at: new Date().toISOString(),
        },
      }
    }

    return {
      status: 400,
      body: { error: 'Unsupported action. Use refine_comment or generate_takeaways.' },
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unexpected AI processing error.'
    return {
      status: 502,
      body: { error: message },
    }
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim(),
      ),
    })
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let parsedBody: unknown = req.body
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody)
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body.' })
    }
  }

  const result = await processAIRequest(parsedBody, process.env.GEMINI_API_KEY)
  return res.status(result.status).json(result.body)
}
