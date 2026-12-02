-- Lets users turn off follow-up reminder emails (one-click unsubscribe).
alter table public.app_users
  add column if not exists email_reminders boolean not null default true;
