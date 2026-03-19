-- Store the Telegram channel post message id for each contestant so we can update the Vote(x) button live
ALTER TABLE public.contestants
ADD COLUMN IF NOT EXISTS channel_message_id bigint;