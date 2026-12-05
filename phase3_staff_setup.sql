-- ============================================================================
-- BOOKWISE — PHASE 3: STAFF PANEL & MANAGEMENT SYSTEM (ADDITIVE MIGRATION)
-- ============================================================================
-- Execution: Manual execution by Project Owner via Supabase SQL Editor
-- Prerequisites:
--   1. database_setup.sql (and phase2_customer_setup.sql) executed.
-- Safety:
--   - Strictly additive & non-destructive (no DROP TABLE, no column renames).
--   - Preserves all Admin Panel and Customer Website functionality.
--   - Hardens orders RLS, enforces order transition rules, supports per-staff
--     permission overrides (explicit deny wins), staff profiles, persistent
--     tasks, shipments & events, support tickets, and per-user notification
--     read state.
-- ============================================================================

-- ============================================================================
-- SECTION 1: NEW STAFF & OPERATIONS TABLES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_code TEXT,
  department TEXT,
  designation TEXT,
  joining_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS staff_profiles_code_unique_idx
  ON public.staff_profiles (staff_code)
  WHERE staff_code IS NOT NULL AND btrim(staff_code) <> '';

CREATE TABLE IF NOT EXISTS public.user_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  effect TEXT NOT NULL CHECK (effect IN ('grant', 'deny')),
  reason TEXT,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.staff_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked', 'cancelled')),
  due_date DATE,
  entity_type TEXT,
  entity_id UUID,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_task_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.staff_tasks(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  courier_name TEXT,
  tracking_number TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'packed', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned')
  ),
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  location TEXT,
  description TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 2: ADDITIVE ORDER ASSIGNMENT COLUMNS & INDEXES
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_assigned_staff_idx ON public.orders(assigned_staff_id, order_status);
CREATE INDEX IF NOT EXISTS user_permissions_user_id_idx ON public.user_permissions(user_id);
CREATE INDEX IF NOT EXISTS staff_tasks_assigned_to_idx ON public.staff_tasks(assigned_to, status, due_date);
CREATE INDEX IF NOT EXISTS shipments_status_idx ON public.shipments(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS shipment_events_shipment_idx ON public.shipment_events(shipment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_status_idx ON public.support_tickets(status, priority, updated_at DESC);

-- ============================================================================
-- SECTION 3: UPDATED_AT TRIGGERS FOR NEW TABLES
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['staff_profiles', 'user_permissions', 'staff_tasks', 'shipments', 'support_tickets']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- SECTION 4: EFFECTIVE RBAC RESOLUTION (ROLE + OVERRIDES; DENY PRECEDENCE)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.has_permission(p_permission_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
  v_role_code TEXT;
  v_override_effect TEXT;
  v_role_allowed BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Inactive accounts and non-staff accounts receive zero operational permissions
  SELECT p.role_id, r.code
  INTO v_role_id, v_role_code
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid()
    AND p.is_active = true
    AND r.is_staff = true
  LIMIT 1;

  IF v_role_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_role_code = 'admin' THEN
    RETURN true;
  END IF;

  -- Check individual staff permission override first (explicit deny takes precedence)
  SELECT up.effect
  INTO v_override_effect
  FROM public.user_permissions up
  JOIN public.permissions perm ON perm.id = up.permission_id
  WHERE up.user_id = auth.uid()
    AND perm.key = p_permission_key
  LIMIT 1;

  IF v_override_effect = 'deny' THEN
    RETURN false;
  ELSIF v_override_effect = 'grant' THEN
    RETURN true;
  END IF;

  -- Fall back to role-level grant
  SELECT EXISTS (
    SELECT 1
    FROM public.role_permissions rp
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE rp.role_id = v_role_id
      AND perm.key = p_permission_key
  ) INTO v_role_allowed;

  RETURN COALESCE(v_role_allowed, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_effective_permissions()
RETURNS TABLE (permission_key TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
  v_role_code TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  SELECT p.role_id, r.code
  INTO v_role_id, v_role_code
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid()
    AND p.is_active = true
    AND r.is_staff = true
  LIMIT 1;

  IF v_role_id IS NULL THEN
    RETURN;
  END IF;

  IF v_role_code = 'admin' THEN
    RETURN QUERY SELECT perm.key FROM public.permissions perm ORDER BY perm.key;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT perm.key
  FROM public.permissions perm
  LEFT JOIN public.role_permissions rp
    ON rp.permission_id = perm.id AND rp.role_id = v_role_id
  LEFT JOIN public.user_permissions up
    ON up.permission_id = perm.id AND up.user_id = auth.uid()
  WHERE COALESCE(up.effect, '') <> 'deny'
    AND (up.effect = 'grant' OR rp.id IS NOT NULL)
  ORDER BY perm.key;
END;
$$;

-- ============================================================================
-- SECTION 5: TRUSTED STAFF OPERATIONS RPCs
-- ============================================================================

-- 5.1 Own Staff Profile Update (only permitted profile fields; role/status protected)
CREATE OR REPLACE FUNCTION public.update_own_staff_profile(
  p_full_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_avatar_path TEXT DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff account required.';
  END IF;

  IF NOT (public.is_admin() OR public.has_permission('staff.profile.update')) THEN
    RAISE EXCEPTION 'Unauthorized: missing staff.profile.update permission.';
  END IF;

  IF btrim(COALESCE(p_full_name, '')) = '' THEN
    RAISE EXCEPTION 'Full name cannot be empty.';
  END IF;

  UPDATE public.profiles
  SET full_name = btrim(p_full_name),
      phone = NULLIF(btrim(COALESCE(p_phone, '')), ''),
      avatar_path = COALESCE(NULLIF(btrim(COALESCE(p_avatar_path, '')), ''), avatar_path)
  WHERE id = auth.uid()
  RETURNING * INTO v_profile;

  PERFORM public.log_admin_activity(
    'staff.profile_updated',
    'profile',
    auth.uid()::text,
    format('Updated own staff profile (%s)', v_profile.email),
    jsonb_build_object('full_name', v_profile.full_name, 'phone', v_profile.phone)
  );

  RETURN v_profile;
END;
$$;

-- 5.2 Admin Staff HR Profile Metadata Upsert
CREATE OR REPLACE FUNCTION public.upsert_staff_profile_admin(
  p_user_id UUID,
  p_staff_code TEXT DEFAULT NULL,
  p_department TEXT DEFAULT NULL,
  p_designation TEXT DEFAULT NULL,
  p_joining_date DATE DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.staff_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.staff_profiles;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('staff.manage')) THEN
    RAISE EXCEPTION 'Unauthorized: admin or staff.manage permission required.';
  END IF;

  INSERT INTO public.staff_profiles (user_id, staff_code, department, designation, joining_date, notes)
  VALUES (
    p_user_id,
    NULLIF(btrim(COALESCE(p_staff_code, '')), ''),
    NULLIF(btrim(COALESCE(p_department, '')), ''),
    NULLIF(btrim(COALESCE(p_designation, '')), ''),
    p_joining_date,
    NULLIF(btrim(COALESCE(p_notes, '')), '')
  )
  ON CONFLICT (user_id) DO UPDATE
  SET staff_code = EXCLUDED.staff_code,
      department = EXCLUDED.department,
      designation = EXCLUDED.designation,
      joining_date = EXCLUDED.joining_date,
      notes = EXCLUDED.notes
  RETURNING * INTO v_row;

  PERFORM public.log_admin_activity(
    'staff.metadata_updated',
    'staff_profiles',
    p_user_id::text,
    'Updated staff HR profile metadata',
    jsonb_build_object('staff_code', v_row.staff_code, 'department', v_row.department, 'designation', v_row.designation)
  );

  RETURN v_row;
END;
$$;

-- 5.3 Admin-only Per-Staff Permission Override
CREATE OR REPLACE FUNCTION public.set_user_permission_override(
  p_user_id UUID,
  p_permission_id UUID,
  p_effect TEXT, -- 'grant', 'deny', or 'clear'
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target_role TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only active Admin can manage individual staff permission overrides.';
  END IF;

  SELECT r.code INTO v_target_role
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF v_target_role = 'admin' THEN
    RAISE EXCEPTION 'Admin role already has full system access and cannot be overridden.';
  END IF;

  IF p_effect = 'clear' THEN
    DELETE FROM public.user_permissions
    WHERE user_id = p_user_id AND permission_id = p_permission_id;
  ELSIF p_effect IN ('grant', 'deny') THEN
    INSERT INTO public.user_permissions (user_id, permission_id, effect, reason, granted_by)
    VALUES (p_user_id, p_permission_id, p_effect, NULLIF(btrim(COALESCE(p_reason, '')), ''), auth.uid())
    ON CONFLICT (user_id, permission_id) DO UPDATE
    SET effect = EXCLUDED.effect,
        reason = EXCLUDED.reason,
        granted_by = auth.uid();
  ELSE
    RAISE EXCEPTION 'Invalid override effect: %. Use grant, deny, or clear.', p_effect;
  END IF;

  PERFORM public.log_admin_activity(
    'staff_override.updated',
    'user_permissions',
    format('%s:%s', p_user_id, p_permission_id),
    format('Set user permission override to %s', p_effect),
    jsonb_build_object('user_id', p_user_id, 'permission_id', p_permission_id, 'effect', p_effect, 'reason', p_reason)
  );
END;
$$;

-- 5.4 Hardened Order Status Transition RPC (enforces state machine + cancel/refund guard)
CREATE OR REPLACE FUNCTION public.update_order_status_with_history(
  p_order_id UUID,
  p_to_status public.order_status,
  p_note TEXT DEFAULT NULL,
  p_tracking_number TEXT DEFAULT NULL,
  p_courier_name TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_from_status public.order_status;
  v_allowed BOOLEAN := false;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('orders.update_status')) THEN
    RAISE EXCEPTION 'Unauthorized: missing orders.update_status permission.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found: %', p_order_id;
  END IF;

  v_from_status := v_order.order_status;

  IF p_to_status = 'refunded' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only Admin may mark an order as refunded.';
  END IF;

  IF p_to_status IN ('cancelled', 'returned')
     AND NOT (public.is_admin() OR public.has_permission('orders.cancel')) THEN
    RAISE EXCEPTION 'Unauthorized: missing orders.cancel permission for % transition.', p_to_status;
  END IF;

  IF v_from_status = p_to_status THEN
    v_allowed := true;
  ELSE
    v_allowed := CASE v_from_status
      WHEN 'pending' THEN p_to_status IN ('confirmed', 'processing', 'cancelled')
      WHEN 'confirmed' THEN p_to_status IN ('processing', 'packed', 'cancelled')
      WHEN 'processing' THEN p_to_status IN ('packed', 'cancelled')
      WHEN 'packed' THEN p_to_status IN ('shipped', 'cancelled')
      WHEN 'shipped' THEN p_to_status IN ('in_transit', 'out_for_delivery', 'delivered', 'returned')
      WHEN 'in_transit' THEN p_to_status IN ('out_for_delivery', 'delivered', 'returned')
      WHEN 'out_for_delivery' THEN p_to_status IN ('delivered', 'returned')
      WHEN 'delivered' THEN p_to_status IN ('returned')
      WHEN 'returned' THEN p_to_status IN ('refunded')
      ELSE false
    END;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Invalid order status transition from "%" to "%".', v_from_status, p_to_status;
  END IF;

  UPDATE public.orders
  SET order_status = p_to_status,
      tracking_number = COALESCE(NULLIF(btrim(COALESCE(p_tracking_number, '')), ''), tracking_number),
      courier_name = COALESCE(NULLIF(btrim(COALESCE(p_courier_name, '')), ''), courier_name)
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note, changed_by)
  VALUES (p_order_id, v_from_status, p_to_status, NULLIF(btrim(COALESCE(p_note, '')), ''), auth.uid());

  -- Keep shipment record aligned when order enters packed/shipped/transit/delivered
  IF p_to_status IN ('packed', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'returned') THEN
    INSERT INTO public.shipments (
      order_id, courier_name, tracking_number, status, dispatched_at, delivered_at, updated_by
    ) VALUES (
      p_order_id,
      v_order.courier_name,
      v_order.tracking_number,
      CASE WHEN p_to_status = 'shipped' THEN 'dispatched' ELSE p_to_status::text END,
      CASE WHEN p_to_status = 'shipped' THEN now() ELSE NULL END,
      CASE WHEN p_to_status = 'delivered' THEN now() ELSE NULL END,
      auth.uid()
    )
    ON CONFLICT (order_id) DO UPDATE
    SET courier_name = COALESCE(EXCLUDED.courier_name, public.shipments.courier_name),
        tracking_number = COALESCE(EXCLUDED.tracking_number, public.shipments.tracking_number),
        status = EXCLUDED.status,
        dispatched_at = COALESCE(public.shipments.dispatched_at, EXCLUDED.dispatched_at),
        delivered_at = COALESCE(EXCLUDED.delivered_at, public.shipments.delivered_at),
        updated_by = auth.uid();
  END IF;

  PERFORM public.log_admin_activity(
    'order.status_updated',
    'order',
    v_order.id::text,
    format('Updated order %s from %s to %s', v_order.order_number, v_from_status, p_to_status),
    jsonb_build_object('order_number', v_order.order_number, 'from_status', v_from_status, 'to_status', p_to_status, 'note', p_note)
  );

  RETURN v_order;
END;
$$;

-- 5.5 Order Assignment to Active Order Staff / Manager
CREATE OR REPLACE FUNCTION public.assign_order_to_staff(
  p_order_id UUID,
  p_staff_id UUID,
  p_note TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_staff_name TEXT;
  v_staff_email TEXT;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('orders.assign')) THEN
    RAISE EXCEPTION 'Unauthorized: missing orders.assign permission.';
  END IF;

  IF p_staff_id IS NOT NULL THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.email), p.email
    INTO v_staff_name, v_staff_email
    FROM public.profiles p
    JOIN public.roles r ON r.id = p.role_id
    WHERE p.id = p_staff_id
      AND p.is_active = true
      AND r.is_staff = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Target assignee must be an active staff account.';
    END IF;
  END IF;

  UPDATE public.orders
  SET assigned_staff_id = p_staff_id,
      assigned_at = CASE WHEN p_staff_id IS NULL THEN NULL ELSE now() END,
      assigned_by = CASE WHEN p_staff_id IS NULL THEN NULL ELSE auth.uid() END
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF p_staff_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      recipient_user_id, type, severity, title, message, entity_type, entity_id
    ) VALUES (
      p_staff_id, 'order_assigned', 'info',
      'Order Assigned to You',
      format('Order %s has been assigned to you for fulfilment.', v_order.order_number),
      'order', v_order.id
    );
  END IF;

  PERFORM public.log_admin_activity(
    'order.assigned',
    'order',
    v_order.id::text,
    CASE
      WHEN p_staff_id IS NULL THEN format('Unassigned order %s', v_order.order_number)
      ELSE format('Assigned order %s to %s', v_order.order_number, v_staff_name)
    END,
    jsonb_build_object('order_number', v_order.order_number, 'assigned_to', p_staff_id, 'note', p_note)
  );

  RETURN v_order;
END;
$$;

-- 5.6 Shipment & Tracking Event Update RPC
CREATE OR REPLACE FUNCTION public.upsert_shipment_update(
  p_order_id UUID,
  p_status TEXT,
  p_courier_name TEXT DEFAULT NULL,
  p_tracking_number TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL
)
RETURNS public.shipments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_shipment public.shipments;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('shipments.update')) THEN
    RAISE EXCEPTION 'Unauthorized: missing shipments.update permission.';
  END IF;

  IF p_status NOT IN ('pending', 'packed', 'dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned') THEN
    RAISE EXCEPTION 'Invalid shipment status: %', p_status;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  INSERT INTO public.shipments (
    order_id, courier_name, tracking_number, status,
    dispatched_at, delivered_at, notes, updated_by
  ) VALUES (
    p_order_id,
    NULLIF(btrim(COALESCE(p_courier_name, '')), ''),
    NULLIF(btrim(COALESCE(p_tracking_number, '')), ''),
    p_status,
    CASE WHEN p_status IN ('dispatched', 'in_transit', 'out_for_delivery') THEN now() ELSE NULL END,
    CASE WHEN p_status = 'delivered' THEN now() ELSE NULL END,
    NULLIF(btrim(COALESCE(p_description, '')), ''),
    auth.uid()
  )
  ON CONFLICT (order_id) DO UPDATE
  SET courier_name = COALESCE(NULLIF(btrim(COALESCE(p_courier_name, '')), ''), public.shipments.courier_name),
      tracking_number = COALESCE(NULLIF(btrim(COALESCE(p_tracking_number, '')), ''), public.shipments.tracking_number),
      status = p_status,
      dispatched_at = CASE
        WHEN p_status IN ('dispatched', 'in_transit', 'out_for_delivery') THEN COALESCE(public.shipments.dispatched_at, now())
        ELSE public.shipments.dispatched_at
      END,
      delivered_at = CASE
        WHEN p_status = 'delivered' THEN COALESCE(public.shipments.delivered_at, now())
        ELSE public.shipments.delivered_at
      END,
      notes = COALESCE(NULLIF(btrim(COALESCE(p_description, '')), ''), public.shipments.notes),
      updated_by = auth.uid()
  RETURNING * INTO v_shipment;

  INSERT INTO public.shipment_events (shipment_id, status, location, description, recorded_by)
  VALUES (
    v_shipment.id,
    p_status,
    NULLIF(btrim(COALESCE(p_location, '')), ''),
    COALESCE(NULLIF(btrim(COALESCE(p_description, '')), ''), format('Shipment marked as %s', replace(p_status, '_', ' '))),
    auth.uid()
  );

  -- Mirror courier & tracking onto parent order without relaxing order RLS
  UPDATE public.orders
  SET courier_name = COALESCE(v_shipment.courier_name, courier_name),
      tracking_number = COALESCE(v_shipment.tracking_number, tracking_number)
  WHERE id = p_order_id;

  PERFORM public.log_admin_activity(
    'shipment.updated',
    'shipment',
    v_shipment.id::text,
    format('Updated shipment for %s to %s', v_order.order_number, p_status),
    jsonb_build_object(
      'order_id', p_order_id,
      'order_number', v_order.order_number,
      'status', p_status,
      'courier_name', v_shipment.courier_name,
      'tracking_number', v_shipment.tracking_number
    )
  );

  RETURN v_shipment;
END;
$$;

-- 5.7 Staff Task Management RPCs
CREATE OR REPLACE FUNCTION public.create_staff_task(
  p_title TEXT,
  p_description TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_priority TEXT DEFAULT 'medium',
  p_due_date DATE DEFAULT NULL,
  p_entity_type TEXT DEFAULT NULL,
  p_entity_id UUID DEFAULT NULL
)
RETURNS public.staff_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.staff_tasks;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('tasks.manage')) THEN
    RAISE EXCEPTION 'Unauthorized: missing tasks.manage permission.';
  END IF;

  IF btrim(COALESCE(p_title, '')) = '' THEN
    RAISE EXCEPTION 'Task title is required.';
  END IF;

  IF p_assigned_to IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p
      JOIN public.roles r ON r.id = p.role_id
      WHERE p.id = p_assigned_to AND p.is_active = true AND r.is_staff = true
    ) THEN
      RAISE EXCEPTION 'Task assignee must be an active staff member.';
    END IF;
  END IF;

  INSERT INTO public.staff_tasks (
    title, description, assigned_to, created_by, priority, status, due_date, entity_type, entity_id
  ) VALUES (
    btrim(p_title),
    NULLIF(btrim(COALESCE(p_description, '')), ''),
    p_assigned_to,
    auth.uid(),
    COALESCE(NULLIF(p_priority, ''), 'medium'),
    'pending',
    p_due_date,
    NULLIF(btrim(COALESCE(p_entity_type, '')), ''),
    p_entity_id
  )
  RETURNING * INTO v_task;

  INSERT INTO public.staff_task_history (task_id, from_status, to_status, note, changed_by)
  VALUES (v_task.id, NULL, 'pending', 'Task created', auth.uid());

  IF p_assigned_to IS NOT NULL AND p_assigned_to <> auth.uid() THEN
    INSERT INTO public.notifications (
      recipient_user_id, type, severity, title, message, entity_type, entity_id
    ) VALUES (
      p_assigned_to, 'task_assigned', 'info',
      'New Task Assigned',
      format('Task "%s" has been assigned to you.', v_task.title),
      'staff_task', v_task.id
    );
  END IF;

  PERFORM public.log_admin_activity(
    'task.created',
    'staff_task',
    v_task.id::text,
    format('Created task "%s"', v_task.title),
    jsonb_build_object('assigned_to', p_assigned_to, 'priority', v_task.priority, 'due_date', v_task.due_date)
  );

  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_staff_task_status(
  p_task_id UUID,
  p_to_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.staff_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.staff_tasks;
  v_from TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff account required.';
  END IF;

  IF p_to_status NOT IN ('pending', 'in_progress', 'completed', 'blocked', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid task status: %', p_to_status;
  END IF;

  SELECT * INTO v_task FROM public.staff_tasks WHERE id = p_task_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found.';
  END IF;

  IF NOT (
    public.is_admin()
    OR public.has_permission('tasks.manage')
    OR (v_task.assigned_to = auth.uid() AND public.has_permission('tasks.view'))
  ) THEN
    RAISE EXCEPTION 'Unauthorized: you may only update tasks assigned to you.';
  END IF;

  IF p_to_status = 'cancelled' AND NOT (public.is_admin() OR public.has_permission('tasks.manage')) THEN
    RAISE EXCEPTION 'Unauthorized: only Manager or Admin may cancel tasks.';
  END IF;

  v_from := v_task.status;

  UPDATE public.staff_tasks
  SET status = p_to_status,
      completed_at = CASE WHEN p_to_status = 'completed' THEN now() ELSE NULL END
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  INSERT INTO public.staff_task_history (task_id, from_status, to_status, note, changed_by)
  VALUES (p_task_id, v_from, p_to_status, NULLIF(btrim(COALESCE(p_note, '')), ''), auth.uid());

  PERFORM public.log_admin_activity(
    'task.status_updated',
    'staff_task',
    v_task.id::text,
    format('Task "%s" moved from %s to %s', v_task.title, v_from, p_to_status),
    jsonb_build_object('from_status', v_from, 'to_status', p_to_status, 'note', p_note)
  );

  RETURN v_task;
END;
$$;

-- 5.8 Staff Notification Read Tracking RPCs
CREATE OR REPLACE FUNCTION public.mark_staff_notification_read(p_notification_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff account required.';
  END IF;

  INSERT INTO public.notification_reads (notification_id, user_id)
  VALUES (p_notification_id, auth.uid())
  ON CONFLICT (notification_id, user_id) DO NOTHING;

  UPDATE public.notifications
  SET is_read = true, read_at = now()
  WHERE id = p_notification_id
    AND recipient_user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_staff_notifications_read()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
  v_role_code TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff() THEN
    RAISE EXCEPTION 'Unauthorized: active staff account required.';
  END IF;

  v_role_code := public.get_my_role_code();

  WITH inserted AS (
    INSERT INTO public.notification_reads (notification_id, user_id)
    SELECT n.id, auth.uid()
    FROM public.notifications n
    WHERE (
      n.recipient_user_id = auth.uid()
      OR public.is_admin()
      OR (n.recipient_role_code IS NOT NULL AND n.recipient_role_code = v_role_code)
      OR (n.type IN ('low_stock', 'out_of_stock') AND public.has_permission('inventory.view'))
      OR (n.type IN ('new_order', 'order_assigned', 'order_status') AND public.has_permission('orders.view'))
    )
    ON CONFLICT (notification_id, user_id) DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_count FROM inserted;

  UPDATE public.notifications
  SET is_read = true, read_at = now()
  WHERE recipient_user_id = auth.uid() AND is_read = false;

  RETURN v_count;
END;
$$;

-- 5.9 Support Ticket RPCs
CREATE OR REPLACE FUNCTION public.create_support_ticket(
  p_subject TEXT,
  p_message TEXT,
  p_customer_id UUID DEFAULT NULL,
  p_order_id UUID DEFAULT NULL,
  p_priority TEXT DEFAULT 'medium'
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket public.support_tickets;
  v_number TEXT;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('support.manage') OR public.has_permission('support.view')) THEN
    RAISE EXCEPTION 'Unauthorized: missing support permission.';
  END IF;

  IF btrim(COALESCE(p_subject, '')) = '' OR btrim(COALESCE(p_message, '')) = '' THEN
    RAISE EXCEPTION 'Subject and message are required.';
  END IF;

  v_number := 'TKT-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.support_tickets (
    ticket_number, customer_id, order_id, subject, priority, status, assigned_to, created_by
  ) VALUES (
    v_number,
    p_customer_id,
    p_order_id,
    btrim(p_subject),
    COALESCE(NULLIF(p_priority, ''), 'medium'),
    'open',
    auth.uid(),
    auth.uid()
  )
  RETURNING * INTO v_ticket;

  INSERT INTO public.support_ticket_messages (ticket_id, sender_id, message, is_internal)
  VALUES (v_ticket.id, auth.uid(), btrim(p_message), true);

  PERFORM public.log_admin_activity(
    'support_ticket.created',
    'support_ticket',
    v_ticket.id::text,
    format('Created support ticket %s: %s', v_ticket.ticket_number, v_ticket.subject),
    jsonb_build_object('order_id', p_order_id, 'customer_id', p_customer_id)
  );

  RETURN v_ticket;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_support_ticket_and_reply(
  p_ticket_id UUID,
  p_status TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_message TEXT DEFAULT NULL,
  p_is_internal BOOLEAN DEFAULT true
)
RETURNS public.support_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket public.support_tickets;
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('support.manage')) THEN
    RAISE EXCEPTION 'Unauthorized: missing support.manage permission.';
  END IF;

  IF p_status IS NOT NULL AND p_status NOT IN ('open', 'in_progress', 'resolved', 'closed') THEN
    RAISE EXCEPTION 'Invalid ticket status: %', p_status;
  END IF;

  UPDATE public.support_tickets
  SET status = COALESCE(p_status, status),
      assigned_to = COALESCE(p_assigned_to, assigned_to)
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support ticket not found.';
  END IF;

  IF btrim(COALESCE(p_message, '')) <> '' THEN
    INSERT INTO public.support_ticket_messages (ticket_id, sender_id, message, is_internal)
    VALUES (v_ticket.id, auth.uid(), btrim(p_message), COALESCE(p_is_internal, true));
  END IF;

  PERFORM public.log_admin_activity(
    'support_ticket.updated',
    'support_ticket',
    v_ticket.id::text,
    format('Updated ticket %s (%s)', v_ticket.ticket_number, v_ticket.status),
    jsonb_build_object('status', v_ticket.status, 'assigned_to', v_ticket.assigned_to)
  );

  RETURN v_ticket;
END;
$$;

-- 5.10 Admin-Only Permanent Book Deletion (removes non-ordered books + stock movements safely)
CREATE OR REPLACE FUNCTION public.delete_books_permanently(
  p_book_ids UUID[]
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ordered_titles TEXT;
  v_deleted_count INTEGER := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only active Administrator accounts can permanently delete books.';
  END IF;

  IF p_book_ids IS NULL OR COALESCE(array_length(p_book_ids, 1), 0) = 0 THEN
    RETURN 0;
  END IF;

  -- Block deleting books referenced by customer orders (preserve financial & order history)
  SELECT string_agg(DISTINCT b.title, ', ')
  INTO v_ordered_titles
  FROM public.books b
  WHERE b.id = ANY(p_book_ids)
    AND (
      EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.book_id = b.id)
      OR EXISTS (
        SELECT 1
        FROM public.order_items oi
        JOIN public.book_variants bv ON bv.id = oi.variant_id
        WHERE bv.book_id = b.id
      )
    );

  IF v_ordered_titles IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot permanently delete ordered book(s): %. Archive them instead to preserve order history.', v_ordered_titles;
  END IF;

  -- Clean up restricted stock movement audit rows for those books/variants first
  DELETE FROM public.stock_movements
  WHERE book_id = ANY(p_book_ids)
     OR variant_id IN (SELECT id FROM public.book_variants WHERE book_id = ANY(p_book_ids));

  -- Deleting books cascades to book_authors, book_variants, book_images, inventory,
  -- cart_items, wishlists, reviews, coupon_books, coupon_excluded_books, and homepage_section_books.
  WITH deleted AS (
    DELETE FROM public.books
    WHERE id = ANY(p_book_ids)
    RETURNING id, title
  )
  SELECT COUNT(*) INTO v_deleted_count FROM deleted;

  PERFORM public.log_admin_activity(
    'book.deleted_permanently',
    'book',
    NULL,
    format('Permanently deleted %s book(s)', v_deleted_count),
    jsonb_build_object('book_ids', p_book_ids, 'deleted_count', v_deleted_count)
  );

  RETURN v_deleted_count;
END;
$$;

-- ============================================================================
-- SECTION 6: RLS ENABLEMENT, HARDENED POLICIES & GRANTS
-- ============================================================================
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_task_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;

-- Harden existing profiles read: customers.view sees only customers unless staff.manage / admin
DROP POLICY IF EXISTS profiles_staff_read ON public.profiles;
CREATE POLICY profiles_staff_read ON public.profiles FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.has_permission('staff.manage')
    OR public.has_permission('tasks.manage')
    OR public.has_permission('orders.assign')
    OR (
      public.has_permission('customers.view')
      AND EXISTS (SELECT 1 FROM public.roles r WHERE r.id = role_id AND r.code = 'customer')
    )
  );

-- Harden orders_admin_write: direct table INSERT/UPDATE/DELETE restricted to Admin only;
-- operational staff must use validated SECURITY DEFINER RPCs.
DROP POLICY IF EXISTS orders_admin_write ON public.orders;
CREATE POLICY orders_admin_write ON public.orders FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Allow active staff to view their OWN activity logs + Managers/Admins with logs.view
DROP POLICY IF EXISTS activity_logs_own_read ON public.activity_logs;
CREATE POLICY activity_logs_own_read ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_staff() AND actor_id = auth.uid());

-- Expand notifications_staff_read so Inventory Staff & Order Staff see operational alerts
DROP POLICY IF EXISTS notifications_staff_read ON public.notifications;
CREATE POLICY notifications_staff_read ON public.notifications FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR public.is_admin()
    OR (recipient_role_code IS NOT NULL AND recipient_role_code = public.get_my_role_code())
    OR (type IN ('low_stock', 'out_of_stock') AND public.has_permission('inventory.view'))
    OR (type IN ('new_order', 'order_assigned', 'order_status') AND public.has_permission('orders.view'))
  );

-- Staff Profiles
DROP POLICY IF EXISTS staff_profiles_self_read ON public.staff_profiles;
CREATE POLICY staff_profiles_self_read ON public.staff_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_staff());

DROP POLICY IF EXISTS staff_profiles_admin_manage ON public.staff_profiles;
CREATE POLICY staff_profiles_admin_manage ON public.staff_profiles FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('staff.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('staff.manage'));

-- User Permissions (Self read + Admin only write)
DROP POLICY IF EXISTS user_permissions_self_read ON public.user_permissions;
CREATE POLICY user_permissions_self_read ON public.user_permissions FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_staff());

DROP POLICY IF EXISTS user_permissions_admin_manage ON public.user_permissions;
CREATE POLICY user_permissions_admin_manage ON public.user_permissions FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Staff Tasks & History
DROP POLICY IF EXISTS staff_tasks_read ON public.staff_tasks;
CREATE POLICY staff_tasks_read ON public.staff_tasks FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.has_permission('tasks.manage')
    OR (assigned_to = auth.uid() AND public.has_permission('tasks.view'))
  );

DROP POLICY IF EXISTS staff_tasks_admin_write ON public.staff_tasks;
CREATE POLICY staff_tasks_admin_write ON public.staff_tasks FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('tasks.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('tasks.manage'));

DROP POLICY IF EXISTS staff_task_history_read ON public.staff_task_history;
CREATE POLICY staff_task_history_read ON public.staff_task_history FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.staff_tasks st
      WHERE st.id = task_id
        AND (public.is_admin() OR public.has_permission('tasks.manage') OR (st.assigned_to = auth.uid() AND public.has_permission('tasks.view')))
    )
  );

-- Shipments & Events
DROP POLICY IF EXISTS shipments_read ON public.shipments;
CREATE POLICY shipments_read ON public.shipments FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR public.is_admin()
    OR public.has_permission('shipments.view')
    OR public.has_permission('orders.view')
  );

DROP POLICY IF EXISTS shipments_admin_write ON public.shipments;
CREATE POLICY shipments_admin_write ON public.shipments FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS shipment_events_read ON public.shipment_events;
CREATE POLICY shipment_events_read ON public.shipment_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shipments s
      JOIN public.orders o ON o.id = s.order_id
      WHERE s.id = shipment_id
        AND (
          o.customer_id = auth.uid()
          OR public.is_admin()
          OR public.has_permission('shipments.view')
          OR public.has_permission('orders.view')
        )
    )
  );

-- Notification Reads (Self)
DROP POLICY IF EXISTS notification_reads_self_all ON public.notification_reads;
CREATE POLICY notification_reads_self_all ON public.notification_reads FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_staff())
  WITH CHECK (user_id = auth.uid() AND public.is_staff());

-- Support Tickets & Messages
DROP POLICY IF EXISTS support_tickets_read ON public.support_tickets;
CREATE POLICY support_tickets_read ON public.support_tickets FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.has_permission('support.view')
    OR public.has_permission('support.manage')
  );

DROP POLICY IF EXISTS support_tickets_manage ON public.support_tickets;
CREATE POLICY support_tickets_manage ON public.support_tickets FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_permission('support.manage'))
  WITH CHECK (public.is_admin() OR public.has_permission('support.manage'));

DROP POLICY IF EXISTS support_ticket_messages_read ON public.support_ticket_messages;
CREATE POLICY support_ticket_messages_read ON public.support_ticket_messages FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.has_permission('support.view')
    OR public.has_permission('support.manage')
  );

DROP POLICY IF EXISTS support_ticket_messages_write ON public.support_ticket_messages;
CREATE POLICY support_ticket_messages_write ON public.support_ticket_messages FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.has_permission('support.manage'));

-- Table SQL Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.staff_profiles,
  public.user_permissions,
  public.staff_tasks,
  public.shipments,
  public.notification_reads,
  public.support_tickets
TO authenticated;

GRANT SELECT, INSERT ON
  public.staff_task_history,
  public.shipment_events,
  public.support_ticket_messages
TO authenticated;

-- RPC Execute Grants
REVOKE ALL ON FUNCTION public.get_my_effective_permissions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_own_staff_profile(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_staff_profile_admin(UUID, TEXT, TEXT, TEXT, DATE, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_permission_override(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.assign_order_to_staff(UUID, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_shipment_update(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staff_task(TEXT, TEXT, UUID, TEXT, DATE, TEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_staff_task_status(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_staff_notification_read(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_staff_notifications_read() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_support_ticket(TEXT, TEXT, UUID, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_support_ticket_and_reply(UUID, TEXT, UUID, TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_books_permanently(UUID[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_my_effective_permissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_own_staff_profile(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_staff_profile_admin(UUID, TEXT, TEXT, TEXT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_permission_override(UUID, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_order_to_staff(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_shipment_update(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_staff_task(TEXT, TEXT, UUID, TEXT, DATE, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_staff_task_status(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_staff_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_staff_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(TEXT, TEXT, UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_support_ticket_and_reply(UUID, TEXT, UUID, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_books_permanently(UUID[]) TO authenticated;

-- Service Role grants (required for server-side Edge Functions such as admin-staff-manage)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ============================================================================
-- SECTION 7: PHASE 3 PERMISSIONS CATALOG & LEAST-PRIVILEGE ROLE SEEDS
-- ============================================================================
INSERT INTO public.permissions (key, module, name, description)
VALUES
  ('staff.profile.view', 'Staff Portal', 'View Own Staff Profile', 'View own staff profile and HR details'),
  ('staff.profile.update', 'Staff Portal', 'Update Own Staff Profile', 'Update own full name, phone, and avatar'),
  ('tasks.view', 'Tasks', 'View Assigned Tasks', 'View assigned operational tasks and task history'),
  ('tasks.manage', 'Tasks', 'Assign & Manage Tasks', 'Create, assign, and manage staff operational tasks'),
  ('notifications.view', 'Notifications', 'View Staff Notifications', 'View operational alerts and notifications'),
  ('orders.assign', 'Orders', 'Assign Orders', 'Assign or reassign orders to Order Staff'),
  ('orders.cancel', 'Orders', 'Cancel / Return Orders', 'Cancel or mark returned authorized orders'),
  ('shipments.view', 'Shipments', 'View Shipments', 'View dispatch and shipment tracking records'),
  ('shipments.update', 'Shipments', 'Update Shipments', 'Record courier, tracking number, and shipment events'),
  ('support.view', 'Customer Support', 'View Support Tickets', 'View customer support tickets and notes'),
  ('support.manage', 'Customer Support', 'Manage Support Tickets', 'Create, update, and respond to support tickets'),
  ('activity.view_own', 'Activity Logs', 'View Own Work History', 'View personal staff activity log entries')
ON CONFLICT (key) DO NOTHING;

-- Ensure Admin holds every permission
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Manager (Operational Oversight — excludes Admin-only staff/role/tax/shipping/settings/payment control)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.key IN (
  'dashboard.view',
  'staff.profile.view',
  'staff.profile.update',
  'tasks.view',
  'tasks.manage',
  'notifications.view',
  'catalogue.view',
  'inventory.view',
  'orders.view',
  'orders.update_status',
  'orders.assign',
  'shipments.view',
  'shipments.update',
  'customers.view',
  'support.view',
  'support.manage',
  'reports.view',
  'logs.view',
  'activity.view_own'
)
WHERE r.code = 'manager'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Inventory Staff (Stock & Catalogue Identification only — no customer/order/admin mutation access)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.key IN (
  'dashboard.view',
  'staff.profile.view',
  'staff.profile.update',
  'tasks.view',
  'notifications.view',
  'catalogue.view',
  'inventory.view',
  'inventory.adjust',
  'reports.view',
  'activity.view_own'
)
WHERE r.code = 'inventory_staff'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Order Staff (Order Fulfilment, Dispatch & Support — no stock adjustments or admin config)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.key IN (
  'dashboard.view',
  'staff.profile.view',
  'staff.profile.update',
  'tasks.view',
  'notifications.view',
  'orders.view',
  'orders.update_status',
  'shipments.view',
  'shipments.update',
  'customers.view',
  'support.view',
  'support.manage',
  'reports.view',
  'activity.view_own'
)
WHERE r.code = 'order_staff'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ============================================================================
-- SECTION 8: VERIFICATION QUERIES
-- ============================================================================
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'staff_profiles', 'user_permissions', 'staff_tasks', 'staff_task_history',
    'shipments', 'shipment_events', 'notification_reads',
    'support_tickets', 'support_ticket_messages'
  )
ORDER BY tablename;

SELECT r.code AS role_code, COUNT(rp.permission_id) AS assigned_permissions
FROM public.roles r
LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
WHERE r.is_staff = true
GROUP BY r.code
ORDER BY r.code;
