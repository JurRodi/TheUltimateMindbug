-- Standard games used to be logged with only a date (00:00 UTC). When entered on
-- that same UTC day, created_at is the best record of when it was played.
-- Backdated games (entered on a later day) and tournament games are left alone.
UPDATE games SET played_at = created_at
WHERE tournament_id IS NULL
  AND played_at = date_trunc('day', played_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
  AND (played_at AT TIME ZONE 'UTC')::date = (created_at AT TIME ZONE 'UTC')::date;
