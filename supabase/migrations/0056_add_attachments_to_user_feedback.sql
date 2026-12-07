-- ============================================================================
-- Migration 0055: Add attachments column to user_feedback table
-- ============================================================================
-- Allows users to attach multiple images (screenshots, error captures)
-- or documents (PDF, Excel, Word) when submitting feedback or reporting issues.
-- Safe, additive, and idempotent.
-- ============================================================================

BEGIN;

-- Add attachments jsonb column to public.user_feedback
ALTER TABLE IF EXISTS public.user_feedback
  ADD COLUMN IF NOT EXISTS attachments jsonb DEFAULT '[]'::jsonb;

-- Add GIN index for attachments querying if needed
CREATE INDEX IF NOT EXISTS idx_user_feedback_attachments_gin 
  ON public.user_feedback USING gin (attachments)
  WHERE attachments IS NOT NULL AND attachments <> '[]'::jsonb;

COMMIT;
