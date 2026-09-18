ALTER TABLE `items` ADD `position` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY list_id ORDER BY created_at ASC, id ASC) - 1 AS position
  FROM items
)
UPDATE items
SET position = (SELECT ranked.position FROM ranked WHERE ranked.id = items.id);