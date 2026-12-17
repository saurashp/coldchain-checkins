export type UserRole = 'manager' | 'employee'

export interface User {
  id: string
  employee_code: string
  name: string
  role: UserRole
  department: string
  designation: string
  created_at: string
}

export interface AISummaryPayload {
  strength_trend: string
  bottleneck: string
  action_items: string[]
  generated_at: string
}

export interface Review {
  id: string
  employee_id: string
  reviewer_id: string
  review_month: string
  output_quality: number
  attendance: number
  teamwork: number
  comment: string
  ai_summary: AISummaryPayload | null
  created_at: string
  employee?: User
  reviewer?: User
}

export interface RefineCommentResponse {
  alignment_warning: string | null
  refined_comment: string
}

export type AIResponse = RefineCommentResponse | AISummaryPayload
