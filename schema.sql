-- =============================================================================
-- PERSONAL LEARNING TRACKER — DATABASE SCHEMA
-- =============================================================================
-- HOW TO RUN THIS FILE:
--   1. Go to https://supabase.com and open your project.
--   2. Click "SQL Editor" in the left sidebar.
--   3. Click "New query".
--   4. Copy and paste the entire contents of this file into the editor.
--   5. Click "Run" (or press Ctrl+Enter).
--   6. You should see "Success. No rows returned" for each statement.
--
-- You only need to run this once. Running it again is safe — all statements
-- use "IF NOT EXISTS" or "CREATE OR REPLACE" to avoid errors.
-- =============================================================================


-- =============================================================================
-- EXTENSIONS
-- =============================================================================

-- Enable UUID generation (usually already enabled in Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- =============================================================================
-- TABLE: daily_tasks
-- Purpose: Tracks daily learning tasks across all categories.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.daily_tasks (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title         TEXT          NOT NULL,
  category      TEXT          NOT NULL CHECK (category IN (
                                'DSA', 'Java', 'Spring Boot', 'LLD', 'HLD',
                                'Microservices', 'Cloud / DevOps', 'AI Engineering', 'Projects'
                              )),
  task_date     DATE          NOT NULL DEFAULT CURRENT_DATE,
  estimated_min INTEGER       NOT NULL CHECK (estimated_min > 0),
  actual_min    INTEGER       CHECK (actual_min >= 0),
  status        TEXT          NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  notes         TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Index for fast queries by user + date (the most common filter)
CREATE INDEX IF NOT EXISTS idx_daily_tasks_user_date
  ON public.daily_tasks (user_id, task_date DESC);

-- Index for category filtering
CREATE INDEX IF NOT EXISTS idx_daily_tasks_user_category
  ON public.daily_tasks (user_id, category);


-- =============================================================================
-- TABLE: dsa_problems
-- Purpose: Tracks coding problems solved on LeetCode, GFG, etc.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.dsa_problems (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  problem_name  TEXT          NOT NULL,
  platform      TEXT          NOT NULL,
  problem_url   TEXT,
  topic         TEXT          NOT NULL CHECK (topic IN (
                                'Arrays', 'Strings', 'Linked List', 'Stacks & Queues',
                                'Trees', 'Graphs', 'DP', 'Recursion & Backtracking',
                                'Binary Search', 'Sorting', 'Hashing', 'Heaps',
                                'Tries', 'Bit Manipulation', 'Math', 'Other'
                              )),
  difficulty    TEXT          NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  date_solved   DATE,
  status        TEXT          NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'Attempted', 'Solved')),
  notes         TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dsa_problems_user_topic
  ON public.dsa_problems (user_id, topic);

CREATE INDEX IF NOT EXISTS idx_dsa_problems_user_status
  ON public.dsa_problems (user_id, status);

CREATE INDEX IF NOT EXISTS idx_dsa_problems_user_difficulty
  ON public.dsa_problems (user_id, difficulty);


-- =============================================================================
-- TABLE: system_design_topics
-- Purpose: Tracks LLD and HLD preparation topics.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.system_design_topics (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_name    TEXT          NOT NULL,
  type          TEXT          NOT NULL CHECK (type IN ('LLD', 'HLD')),
  status        TEXT          NOT NULL DEFAULT 'Not Started' CHECK (status IN (
                                'Not Started', 'Learning', 'Practiced', 'Completed'
                              )),
  topic_date    DATE          DEFAULT CURRENT_DATE,
  notes         TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_design_user_type
  ON public.system_design_topics (user_id, type);

CREATE INDEX IF NOT EXISTS idx_system_design_user_status
  ON public.system_design_topics (user_id, status);


-- =============================================================================
-- TABLE: backend_topics
-- Purpose: Tracks learning progress for Java, Spring Boot, Cloud, AI, etc.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.backend_topics (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_name    TEXT          NOT NULL,
  category      TEXT          NOT NULL CHECK (category IN (
                                'Advanced Java', 'Spring Boot', 'Spring Security',
                                'Hibernate & JPA', 'REST APIs', 'Microservices',
                                'Kafka', 'Redis', 'Docker', 'AWS', 'CI/CD',
                                'AI Engineering', 'RAG', 'Agentic AI'
                              )),
  status        TEXT          NOT NULL DEFAULT 'Not Started' CHECK (status IN (
                                'Not Started', 'Learning', 'Practiced', 'Completed'
                              )),
  notes         TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_backend_topics_user_category
  ON public.backend_topics (user_id, category);

CREATE INDEX IF NOT EXISTS idx_backend_topics_user_status
  ON public.backend_topics (user_id, status);


-- =============================================================================
-- TABLE: monthly_roadmap
-- Purpose: Stores the 12-month learning roadmap with status per month.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.monthly_roadmap (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month_number  INTEGER       NOT NULL CHECK (month_number BETWEEN 1 AND 12),
  month_label   TEXT          NOT NULL,
  goals         TEXT          NOT NULL,
  status        TEXT          NOT NULL DEFAULT 'Not Started' CHECK (status IN (
                                'Not Started', 'In Progress', 'Completed'
                              )),
  notes         TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  -- Each user can have only one row per month
  UNIQUE (user_id, month_number)
);

CREATE INDEX IF NOT EXISTS idx_monthly_roadmap_user
  ON public.monthly_roadmap (user_id, month_number);


-- =============================================================================
-- AUTOMATIC updated_at TRIGGER
-- Every time a row is updated, the updated_at column is set to the current time.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach the trigger to each table

DROP TRIGGER IF EXISTS trg_daily_tasks_updated_at ON public.daily_tasks;
CREATE TRIGGER trg_daily_tasks_updated_at
  BEFORE UPDATE ON public.daily_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_dsa_problems_updated_at ON public.dsa_problems;
CREATE TRIGGER trg_dsa_problems_updated_at
  BEFORE UPDATE ON public.dsa_problems
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_system_design_updated_at ON public.system_design_topics;
CREATE TRIGGER trg_system_design_updated_at
  BEFORE UPDATE ON public.system_design_topics
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_backend_topics_updated_at ON public.backend_topics;
CREATE TRIGGER trg_backend_topics_updated_at
  BEFORE UPDATE ON public.backend_topics
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_monthly_roadmap_updated_at ON public.monthly_roadmap;
CREATE TRIGGER trg_monthly_roadmap_updated_at
  BEFORE UPDATE ON public.monthly_roadmap
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- This ensures every user can ONLY see and modify their own data.
-- Even if someone obtained your anon key, they cannot read another user's rows.
-- =============================================================================

ALTER TABLE public.daily_tasks          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dsa_problems         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_design_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backend_topics       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_roadmap      ENABLE ROW LEVEL SECURITY;


-- -----------------------------------------------------------------------------
-- RLS POLICIES: daily_tasks
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "daily_tasks: users select own rows"  ON public.daily_tasks;
DROP POLICY IF EXISTS "daily_tasks: users insert own rows"  ON public.daily_tasks;
DROP POLICY IF EXISTS "daily_tasks: users update own rows"  ON public.daily_tasks;
DROP POLICY IF EXISTS "daily_tasks: users delete own rows"  ON public.daily_tasks;

CREATE POLICY "daily_tasks: users select own rows"
  ON public.daily_tasks FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "daily_tasks: users insert own rows"
  ON public.daily_tasks FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "daily_tasks: users update own rows"
  ON public.daily_tasks FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "daily_tasks: users delete own rows"
  ON public.daily_tasks FOR DELETE
  USING (auth.uid() = user_id);


-- -----------------------------------------------------------------------------
-- RLS POLICIES: dsa_problems
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "dsa_problems: users select own rows"  ON public.dsa_problems;
DROP POLICY IF EXISTS "dsa_problems: users insert own rows"  ON public.dsa_problems;
DROP POLICY IF EXISTS "dsa_problems: users update own rows"  ON public.dsa_problems;
DROP POLICY IF EXISTS "dsa_problems: users delete own rows"  ON public.dsa_problems;

CREATE POLICY "dsa_problems: users select own rows"
  ON public.dsa_problems FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "dsa_problems: users insert own rows"
  ON public.dsa_problems FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "dsa_problems: users update own rows"
  ON public.dsa_problems FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "dsa_problems: users delete own rows"
  ON public.dsa_problems FOR DELETE
  USING (auth.uid() = user_id);


-- -----------------------------------------------------------------------------
-- RLS POLICIES: system_design_topics
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "system_design: users select own rows"  ON public.system_design_topics;
DROP POLICY IF EXISTS "system_design: users insert own rows"  ON public.system_design_topics;
DROP POLICY IF EXISTS "system_design: users update own rows"  ON public.system_design_topics;
DROP POLICY IF EXISTS "system_design: users delete own rows"  ON public.system_design_topics;

CREATE POLICY "system_design: users select own rows"
  ON public.system_design_topics FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "system_design: users insert own rows"
  ON public.system_design_topics FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "system_design: users update own rows"
  ON public.system_design_topics FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "system_design: users delete own rows"
  ON public.system_design_topics FOR DELETE
  USING (auth.uid() = user_id);


-- -----------------------------------------------------------------------------
-- RLS POLICIES: backend_topics
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "backend_topics: users select own rows"  ON public.backend_topics;
DROP POLICY IF EXISTS "backend_topics: users insert own rows"  ON public.backend_topics;
DROP POLICY IF EXISTS "backend_topics: users update own rows"  ON public.backend_topics;
DROP POLICY IF EXISTS "backend_topics: users delete own rows"  ON public.backend_topics;

CREATE POLICY "backend_topics: users select own rows"
  ON public.backend_topics FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "backend_topics: users insert own rows"
  ON public.backend_topics FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "backend_topics: users update own rows"
  ON public.backend_topics FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "backend_topics: users delete own rows"
  ON public.backend_topics FOR DELETE
  USING (auth.uid() = user_id);


-- -----------------------------------------------------------------------------
-- RLS POLICIES: monthly_roadmap
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "monthly_roadmap: users select own rows"  ON public.monthly_roadmap;
DROP POLICY IF EXISTS "monthly_roadmap: users insert own rows"  ON public.monthly_roadmap;
DROP POLICY IF EXISTS "monthly_roadmap: users update own rows"  ON public.monthly_roadmap;
DROP POLICY IF EXISTS "monthly_roadmap: users delete own rows"  ON public.monthly_roadmap;

CREATE POLICY "monthly_roadmap: users select own rows"
  ON public.monthly_roadmap FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "monthly_roadmap: users insert own rows"
  ON public.monthly_roadmap FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "monthly_roadmap: users update own rows"
  ON public.monthly_roadmap FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "monthly_roadmap: users delete own rows"
  ON public.monthly_roadmap FOR DELETE
  USING (auth.uid() = user_id);


-- =============================================================================
-- SCHEMA COMPLETE
-- =============================================================================
-- After running this file, your database has:
--   ✓ 5 tables: daily_tasks, dsa_problems, system_design_topics,
--               backend_topics, monthly_roadmap
--   ✓ Automatic updated_at timestamps on all tables
--   ✓ Row Level Security enabled on all tables
--   ✓ Secure SELECT / INSERT / UPDATE / DELETE policies on all tables
--   ✓ Indexes for fast filtering by user, date, category, and status
-- =============================================================================
