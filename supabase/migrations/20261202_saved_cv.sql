-- Opt-in: a user can save their CV text to their account to use it on any device.
-- Empty unless the user ticks "Save to my account"; deleted with one click.
alter table public.app_users
  add column if not exists saved_cv_text text,
  add column if not exists saved_cv_name text,
  add column if not exists saved_cv_at timestamptz;
