-- Add avatar_url to profiles and ready_members to group_orders for green-signal group readiness
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.group_orders ADD COLUMN IF NOT EXISTS ready_members TEXT[] DEFAULT '{}';
