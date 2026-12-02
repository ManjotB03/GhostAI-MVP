-- Link to the original job ad on each tracked application.
alter table public.job_applications
  add column if not exists job_url text;
