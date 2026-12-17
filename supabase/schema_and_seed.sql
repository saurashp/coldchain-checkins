-- ============================================================================
-- Crystal Group — Crystal People (Lite)
-- Supabase Schema & Cold Chain Seed Data
-- ============================================================================

-- 1. Tables
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code text UNIQUE NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('manager', 'employee')),
  department text NOT NULL,
  designation text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.users(id),
  review_month text NOT NULL, -- Format: 'YYYY-MM', e.g. '2026-12'
  output_quality int2 NOT NULL CHECK (output_quality BETWEEN 1 AND 5),
  attendance int2 NOT NULL CHECK (attendance BETWEEN 1 AND 5),
  teamwork int2 NOT NULL CHECK (teamwork BETWEEN 1 AND 5),
  comment text NOT NULL,
  ai_summary jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_employee_month_unique UNIQUE (employee_id, review_month)
);

-- Indexes for common lookup patterns
CREATE INDEX IF NOT EXISTS idx_reviews_employee_month
  ON public.reviews (employee_id, review_month DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_month
  ON public.reviews (review_month);

-- 2. Prototype Permissions (disable RLS for simple hardcoded role switcher)
ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews DISABLE ROW LEVEL SECURITY;

-- 3. Seed Users (1 Manager + 20 Cold Chain Employees)
INSERT INTO public.users (employee_code, name, role, department, designation)
VALUES
  ('CG-MGR-01', 'Vikramaditya Singh', 'manager', 'Cold Chain Operations', 'Regional Operations Head — Cold Chain'),

  ('CG-EMP-01', 'Aarav Sharma', 'employee', 'Cold Storage Ops', 'Cold Storage Supervisor'),
  ('CG-EMP-02', 'Priya Nair', 'employee', 'Reefer Fleet', 'Reefer Fleet Coordinator'),
  ('CG-EMP-03', 'Rohan Deshmukh', 'employee', 'QA & Compliance', 'QA & Temperature Compliance Officer'),
  ('CG-EMP-04', 'Sneha Kulkarni', 'employee', 'Dispatch & Inventory', 'Warehouse Shift Lead'),
  ('CG-EMP-05', 'Karanveer Gill', 'employee', 'Cold Storage Ops', 'Blast Freezer Operator'),
  ('CG-EMP-06', 'Meera Iyer', 'employee', 'QA & Compliance', 'Food Safety & GDP Auditor'),
  ('CG-EMP-07', 'Arjun Verma', 'employee', 'Reefer Fleet', 'GPS & Telemetry Specialist'),
  ('CG-EMP-08', 'Neha Joshi', 'employee', 'Dispatch & Inventory', 'Cold Dock Dispatcher'),
  ('CG-EMP-09', 'Siddharth Rao', 'employee', 'Cold Storage Ops', 'Refrigeration Maintenance Tech'),
  ('CG-EMP-10', 'Ananya Chatterjee', 'employee', 'QA & Compliance', 'Thermal Calibration Analyst'),
  ('CG-EMP-11', 'Devansh Patel', 'employee', 'Reefer Fleet', 'Senior Reefer Driver Lead'),
  ('CG-EMP-12', 'Pooja Menon', 'employee', 'Dispatch & Inventory', 'Inventory Control Executive'),
  ('CG-EMP-13', 'Harshvardhan Tiwari', 'employee', 'Cold Storage Ops', 'Pallet Racking & Forklift Lead'),
  ('CG-EMP-14', 'Ritika Kapoor', 'employee', 'QA & Compliance', 'Pharma Cold Chain Specialist'),
  ('CG-EMP-15', 'Manish Yadav', 'employee', 'Reefer Fleet', 'Fleet Route Planner'),
  ('CG-EMP-16', 'Divya Krishnan', 'employee', 'Dispatch & Inventory', 'Order Fulfillment Coordinator'),
  ('CG-EMP-17', 'Nikhil Bansal', 'employee', 'Cold Storage Ops', 'Night Shift Storage Supervisor'),
  ('CG-EMP-18', 'Tanvi Deshpande', 'employee', 'QA & Compliance', 'Packaging & Insulation QA'),
  ('CG-EMP-19', 'Farhan Siddiqui', 'employee', 'Reefer Fleet', 'Preventive Maintenance Coordinator'),
  ('CG-EMP-20', 'Komal Choudhary', 'employee', 'Dispatch & Inventory', 'Dock Scheduling Executive')
ON CONFLICT (employee_code) DO NOTHING;

-- 4. Seed Historical & Current-Month Reviews
-- Historical 3 months (2026-09, 2026-10, 2026-11) for CG-EMP-01, CG-EMP-02, CG-EMP-03
-- Plus 3 completed reviews for 2026-12 (leaving 17 pending for manager demo)
WITH mgr AS (
  SELECT id FROM public.users WHERE employee_code = 'CG-MGR-01' LIMIT 1
),
seed_rows (emp_code, review_month, output_quality, attendance, teamwork, comment, created_at) AS (
  VALUES
    -- CG-EMP-01: Aarav Sharma (improving trajectory)
    ('CG-EMP-01', '2026-09', 3, 4, 4, 'Managed routine -20C chamber audits reliably, though pallet turnaround during peak dairy intake took longer than target.', '2026-09-28T10:30:00Z'::timestamptz),
    ('CG-EMP-01', '2026-10', 4, 4, 5, 'Cut chamber door-open dwell time by 18% and stepped up to train two new night-shift loaders.', '2026-10-29T11:15:00Z'::timestamptz),
    ('CG-EMP-01', '2026-11', 5, 5, 5, 'Zero temperature excursions across all four chambers during festive surge. Proactive handovers with dispatch.', '2026-11-28T14:20:00Z'::timestamptz),
    ('CG-EMP-01', '2026-12', 5, 5, 4, 'Maintained 99.8% thermal compliance in early December. Keep mentoring junior operators on rapid staging.', '2026-12-14T09:45:00Z'::timestamptz),

    -- CG-EMP-02: Priya Nair (strong attendance/teamwork, dispatch bottleneck)
    ('CG-EMP-02', '2026-09', 4, 5, 4, 'Strong route coordination for Pune-Mumbai reefer lanes; pre-cooling checklists submitted on time.', '2026-09-29T16:00:00Z'::timestamptz),
    ('CG-EMP-02', '2026-10', 3, 5, 4, 'Always punctual and supportive with drivers, but two multi-drop reefer dispatches departed 45 minutes late due to manifest mismatches.', '2026-10-30T15:10:00Z'::timestamptz),
    ('CG-EMP-02', '2026-11', 3, 4, 5, 'Collaborated well with dock leads during breakdown recovery, yet pre-dispatch telemetry sign-offs still slip under rush.', '2026-11-29T12:00:00Z'::timestamptz),

    -- CG-EMP-03: Rohan Deshmukh (consistent high performer in QA, occasional communication gaps)
    ('CG-EMP-03', '2026-09', 5, 4, 3, 'Spot-on data logger calibration and GDP audit readiness. Needs quicker escalation to fleet coordinators when probes drift.', '2026-09-27T13:40:00Z'::timestamptz),
    ('CG-EMP-03', '2026-10', 4, 5, 4, 'Zero missed compliance logs and clearer daily excursion summaries shared with ops.', '2026-10-28T17:05:00Z'::timestamptz),
    ('CG-EMP-03', '2026-11', 5, 5, 4, 'Led the mock pharma cold-chain audit cleanly with zero major non-conformities.', '2026-11-30T10:50:00Z'::timestamptz),

    -- Additional 2026-12 completed reviews so Manager progress bar starts partially filled (3/20)
    ('CG-EMP-04', '2026-12', 4, 5, 5, 'Smooth dock-to-freezer staging all month and great cross-shift coordination with QA.', '2026-12-12T11:30:00Z'::timestamptz),
    ('CG-EMP-05', '2026-12', 4, 4, 4, 'Consistent blast-freezing cycle times; keep logging defrost cycles promptly at shift close.', '2026-12-13T16:20:00Z'::timestamptz)
)
INSERT INTO public.reviews (
  employee_id,
  reviewer_id,
  review_month,
  output_quality,
  attendance,
  teamwork,
  comment,
  created_at
)
SELECT
  u.id,
  mgr.id,
  s.review_month,
  s.output_quality,
  s.attendance,
  s.teamwork,
  s.comment,
  s.created_at
FROM seed_rows s
JOIN public.users u ON u.employee_code = s.emp_code
CROSS JOIN mgr
ON CONFLICT (employee_id, review_month) DO NOTHING;
