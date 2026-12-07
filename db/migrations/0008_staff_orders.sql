-- D42-D44: who did what. Events stay append-only; actor is the staff user (null for guest actions) and detail holds a reason.
ALTER TABLE order_events
  ADD COLUMN actor_id uuid REFERENCES users(id) ON DELETE RESTRICT,
  ADD COLUMN detail text CHECK (detail IS NULL OR length(detail) <= 140);
