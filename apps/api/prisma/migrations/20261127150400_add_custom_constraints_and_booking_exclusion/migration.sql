-- Custom PostgreSQL constraints that Prisma DSL cannot express natively.
-- Applied as a dedicated Prisma SQL migration alongside the initial schema.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================================
-- 1. Partial Unique Indexes (Soft-Delete Aware & Idempotency)
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS users_email_active_uq
  ON users (LOWER(email))
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_phone_active_uq
  ON users (phone)
  WHERE phone IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS businesses_slug_active_uq
  ON businesses (slug)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS branches_business_slug_active_uq
  ON branches (business_id, slug)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS staff_business_user_active_uq
  ON staff (business_id, user_id)
  WHERE user_id IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_customer_idempotency_uq
  ON bookings (customer_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- ============================================================================
-- 2. Domain Check Constraints
-- ============================================================================

ALTER TABLE branches
  ADD CONSTRAINT branches_slot_interval_chk CHECK (slot_interval_minutes IN (5, 10, 15, 30, 60)),
  ADD CONSTRAINT branches_default_buffer_chk CHECK (default_buffer_minutes >= 0 AND default_buffer_minutes <= 120),
  ADD CONSTRAINT branches_min_advance_chk CHECK (min_advance_booking_minutes >= 0),
  ADD CONSTRAINT branches_max_advance_chk CHECK (max_advance_booking_days >= 1 AND max_advance_booking_days <= 365),
  ADD CONSTRAINT branches_cancel_deadline_chk CHECK (cancellation_deadline_minutes >= 0);

ALTER TABLE services
  ADD CONSTRAINT services_duration_chk CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  ADD CONSTRAINT services_buffer_chk CHECK (buffer_after_minutes IS NULL OR (buffer_after_minutes >= 0 AND buffer_after_minutes <= 120)),
  ADD CONSTRAINT services_price_chk CHECK (price_amount >= 0);

ALTER TABLE branch_services
  ADD CONSTRAINT branch_services_price_override_chk CHECK (price_override_amount IS NULL OR price_override_amount >= 0),
  ADD CONSTRAINT branch_services_duration_override_chk CHECK (duration_override_minutes IS NULL OR (duration_override_minutes > 0 AND duration_override_minutes <= 480));

ALTER TABLE staff_services
  ADD CONSTRAINT staff_services_price_override_chk CHECK (price_override_amount IS NULL OR price_override_amount >= 0),
  ADD CONSTRAINT staff_services_duration_override_chk CHECK (duration_override_minutes IS NULL OR (duration_override_minutes > 0 AND duration_override_minutes <= 480));

ALTER TABLE branch_operating_hours
  ADD CONSTRAINT branch_operating_hours_dow_chk CHECK (day_of_week >= 0 AND day_of_week <= 6),
  ADD CONSTRAINT branch_operating_hours_range_chk CHECK (
    is_closed = true OR (
      open_minute IS NOT NULL
      AND close_minute IS NOT NULL
      AND open_minute >= 0
      AND close_minute <= 1440
      AND open_minute < close_minute
    )
  );

ALTER TABLE branch_closures
  ADD CONSTRAINT branch_closures_range_chk CHECK (start_at < end_at);

ALTER TABLE staff_schedules
  ADD CONSTRAINT staff_schedules_dow_chk CHECK (day_of_week >= 0 AND day_of_week <= 6),
  ADD CONSTRAINT staff_schedules_shift_chk CHECK (
    is_working = false OR (
      start_minute IS NOT NULL
      AND end_minute IS NOT NULL
      AND start_minute >= 0
      AND end_minute <= 1440
      AND start_minute < end_minute
    )
  ),
  ADD CONSTRAINT staff_schedules_break_chk CHECK (
    (break_start_minute IS NULL AND break_end_minute IS NULL) OR (
      is_working = true
      AND break_start_minute IS NOT NULL
      AND break_end_minute IS NOT NULL
      AND start_minute < break_start_minute
      AND break_start_minute < break_end_minute
      AND break_end_minute < end_minute
    )
  );

ALTER TABLE staff_time_offs
  ADD CONSTRAINT staff_time_offs_range_chk CHECK (start_at < end_at);

ALTER TABLE bookings
  ADD CONSTRAINT bookings_time_range_chk CHECK (start_at < end_at AND end_at <= occupied_end_at),
  ADD CONSTRAINT bookings_duration_chk CHECK (total_duration_minutes > 0),
  ADD CONSTRAINT bookings_buffer_chk CHECK (buffer_after_minutes >= 0),
  ADD CONSTRAINT bookings_price_chk CHECK (total_price_amount >= 0);

ALTER TABLE booking_items
  ADD CONSTRAINT booking_items_duration_chk CHECK (duration_minutes_snapshot > 0),
  ADD CONSTRAINT booking_items_price_chk CHECK (unit_price_snapshot >= 0);

-- ============================================================================
-- 3. Anti-Double-Booking Exclusion Constraint (Defense Layer 3)
-- ============================================================================

ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlapping_staff_slot
  EXCLUDE USING gist (
    staff_id WITH =,
    tstzrange(start_at, occupied_end_at, '[)') WITH &&
  )
  WHERE (
    status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS')
    AND deleted_at IS NULL
  );
