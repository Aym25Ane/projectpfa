-- Add unique constraint on User.phone
-- Step 1: Find duplicate phones and append a suffix to make them unique
-- instead of deleting users. This preserves all user data.
-- Duplicates get a "-dup-<id_suffix>" suffix appended to their phone.

UPDATE "User" u
SET phone = u.phone || '-dup-' || SUBSTRING(u.id, 1, 8)
FROM (
    SELECT id, phone,
           ROW_NUMBER() OVER (PARTITION BY phone ORDER BY id ASC) AS rn
    FROM "User"
) dup
WHERE u.id = dup.id
  AND dup.rn > 1;

-- Step 2: Create unique index
CREATE UNIQUE INDEX IF NOT EXISTS "User_phone_key" ON "User"("phone");
