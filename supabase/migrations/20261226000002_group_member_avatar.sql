-- Persist each member's chosen avatar URL on group_order_items so all teammates see the exact same avatar
ALTER TABLE public.group_order_items ADD COLUMN IF NOT EXISTS member_avatar_url TEXT;
