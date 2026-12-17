ALTER TABLE step_run ADD COLUMN position integer;

UPDATE step_run
SET position = CASE step_name
  WHEN 'filter' THEN 1
  WHEN 'calendar' THEN 2
  WHEN 'gmail' THEN 3
END;

ALTER TABLE step_run
  ALTER COLUMN position SET NOT NULL,
  ADD CHECK (position > 0),
  ADD UNIQUE (run_id, position),
  DROP CONSTRAINT step_run_step_name_check,
  ADD CONSTRAINT step_run_step_name_check CHECK (step_name IN ('filter', 'calendar', 'gmail', 'sheets'));
