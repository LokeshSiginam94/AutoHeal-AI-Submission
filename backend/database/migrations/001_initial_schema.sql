--
-- AutoHeal AI 3.0
-- Initial Application Database Schema
--
-- Target: Fresh Supabase PostgreSQL 17+ project.
-- Requires: PostgreSQL 18-compatible psql client.
--
-- WARNING:
-- Install only into a fresh, dedicated project.
-- Do not execute against an existing AutoHeal database.
--
-- Supabase-managed objects are intentionally preserved.
-- Application object permissions are normalized before grants.
-- Auth triggers, storage setup and seeds are separate steps.
--
-- Fresh installation verification is required.
--

--
-- PostgreSQL database dump
--

\restrict IZQn5V9BrgegSGjHbb75qKjHu7Y8Vth9hQjtokmbVJoZJKxt9rmMPEJkKNFHpWh

-- Dumped from database version 17.12
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: acquire_checkout_lease(uuid, uuid, bigint, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer DEFAULT 120) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_now TIMESTAMPTZ;

    v_token UUID;

BEGIN

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_expected_version IS NULL
        OR p_expected_version < 1
        OR p_lease_seconds IS NULL
        OR p_lease_seconds NOT BETWEEN 15 AND 300

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_LEASE_REQUEST'
            USING ERRCODE = '22023';

    END IF;


    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.status NOT IN (

        'processing',

        'recovering',

        'reconciliation_required'

    )

    THEN

        RETURN jsonb_build_object(

            'acquired', FALSE,

            'reason', 'terminal_transaction',

            'checkoutId', v_checkout.id,

            'status', v_checkout.status,

            'version', v_checkout.version

        );

    END IF;


    IF v_checkout.version <> p_expected_version

    THEN

        RETURN jsonb_build_object(

            'acquired', FALSE,

            'reason', 'version_conflict',

            'checkoutId', v_checkout.id,

            'version', v_checkout.version

        );

    END IF;


    IF v_checkout.lease_token IS NOT NULL

        AND v_checkout.lease_expires_at > v_now

    THEN

        RETURN jsonb_build_object(

            'acquired', FALSE,

            'reason', 'lease_already_held',

            'checkoutId', v_checkout.id,

            'leaseExpiresAt',
                v_checkout.lease_expires_at,

            'version', v_checkout.version

        );

    END IF;


    IF v_checkout.next_attempt_at IS NOT NULL

        AND v_checkout.next_attempt_at > v_now

    THEN

        RETURN jsonb_build_object(

            'acquired', FALSE,

            'reason', 'retry_not_due',

            'checkoutId', v_checkout.id,

            'nextAttemptAt',
                v_checkout.next_attempt_at,

            'version', v_checkout.version

        );

    END IF;


    v_token := gen_random_uuid();


    UPDATE public.checkout_transactions

    SET

        lease_token = v_token,

        lease_expires_at =
            v_now + make_interval(
                secs => p_lease_seconds
            ),

        attempt_count = attempt_count + 1,

        last_attempt_at = v_now,

        next_attempt_at = NULL,

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    RETURN jsonb_build_object(

        'acquired', TRUE,

        'checkoutId', v_checkout.id,

        'userId', v_checkout.user_id,

        'leaseToken', v_checkout.lease_token,

        'leaseExpiresAt',
            v_checkout.lease_expires_at,

        'status', v_checkout.status,

        'workflowStage',
            v_checkout.workflow_stage,

        'attemptCount',
            v_checkout.attempt_count,

        'version', v_checkout.version

    );

END;

$$;


--
-- Name: FUNCTION acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer) IS 'Acquires exclusive time-limited checkout execution ownership.';


--
-- Name: advance_recovery_stage(uuid, uuid, bigint, uuid, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.advance_recovery_stage(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_target_stage text, p_stage_data jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_checkout public.checkout_transactions%ROWTYPE;

    v_checkout_id UUID;

    v_target_status TEXT;

    v_event_type TEXT;

    v_event_source TEXT;

    v_sequence BIGINT;

    v_now TIMESTAMPTZ;

BEGIN

    IF p_expected_version IS NULL

       OR p_expected_version < 1

       OR p_checkout_lease_token IS NULL

       OR p_target_stage IS NULL

       OR p_stage_data IS NULL

       OR jsonb_typeof(p_stage_data) <> 'object'

       OR octet_length(p_stage_data::TEXT) > 262144

    THEN

        RAISE EXCEPTION

            'Invalid recovery transition request.'

            USING ERRCODE = '22023';

    END IF;


    SELECT checkout_id

    INTO v_checkout_id

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Recovery incident not found.'

        USING ERRCODE = 'P0002';

    END IF;


    -- Consistent lock order:
    -- Checkout first, recovery incident second.

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = v_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Checkout not found.'

        USING ERRCODE = 'P0002';

    END IF;


    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Recovery incident not found.'

        USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.recovery_id
        IS DISTINCT FROM p_recovery_id

       OR v_checkout.lease_token
        IS DISTINCT FROM p_checkout_lease_token

       OR v_checkout.lease_expires_at IS NULL

       OR v_checkout.lease_expires_at <= v_now

       OR v_checkout.customer_action_required

       OR v_checkout.status NOT IN (

           'processing',

           'recovering',

           'reconciliation_required'

       )

    THEN

        RAISE EXCEPTION

            'Recovery checkout lease is invalid.'

            USING ERRCODE = '55000';

    END IF;


    IF v_incident.version

        IS DISTINCT FROM p_expected_version

    THEN

        RAISE EXCEPTION

            'Recovery incident version conflict.'

            USING ERRCODE = '40001';

    END IF;


    IF v_incident.status IN (

        'resolved',

        'failed',

        'manual_review'

    )

    THEN

        RAISE EXCEPTION

            'Incident is no longer active.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- ALLOWED TRANSITION MATRIX
    -- ==============================================

    IF v_incident.recovery_stage = 'detection'

       AND v_incident.status IN (

           'detected',

           'retry_scheduled'

       )

       AND p_target_stage = 'evidence_collection'

    THEN

        IF v_incident.attempt_count
            >= v_incident.max_attempts

        THEN

            RAISE EXCEPTION

                'Recovery attempt limit reached.'

                USING ERRCODE = '55000';

        END IF;


        IF v_incident.next_attempt_at IS NOT NULL

           AND v_incident.next_attempt_at > v_now

        THEN

            RAISE EXCEPTION

                'Recovery attempt is not yet due.'

                USING ERRCODE = '55000';

        END IF;


        v_target_status := 'diagnosing';

        v_event_type := 'evidence_collection_started';

        v_event_source := 'evidence_collector';


    ELSIF v_incident.recovery_stage = 'evidence_collection'

       AND v_incident.status = 'diagnosing'

       AND p_target_stage = 'diagnosis'

    THEN

        v_target_status := 'diagnosing';

        v_event_type := 'evidence_collected';

        v_event_source := 'evidence_collector';


    ELSIF v_incident.recovery_stage = 'diagnosis'

       AND v_incident.status = 'diagnosing'

       AND p_target_stage = 'planning'

    THEN

        v_target_status := 'planning';

        v_event_type := 'diagnosis_completed';

        v_event_source := 'diagnosis_agent';


    ELSIF v_incident.recovery_stage = 'planning'

       AND v_incident.status = 'planning'

       AND p_target_stage = 'simulation'

    THEN

        v_target_status := 'simulating';

        v_event_type := 'plan_generated';

        v_event_source := 'recovery_planner';


    ELSIF v_incident.recovery_stage = 'simulation'

       AND v_incident.status = 'simulating'

       AND p_target_stage = 'guardian'

    THEN

        v_target_status := 'awaiting_approval';

        v_event_type := 'simulation_started';

        v_event_source := 'simulator';


    ELSE

        RAISE EXCEPTION

            'Recovery transition is not permitted.'

            USING ERRCODE = '55000';

    END IF;


    -- Stage data must exist for completed analysis.

    IF p_target_stage <> 'evidence_collection'

       AND p_stage_data = '{}'::JSONB

    THEN

        RAISE EXCEPTION

            'Recovery stage data is required.'

            USING ERRCODE = '22023';

    END IF;


    -- ==============================================
    -- UPDATE INCIDENT ATOMICALLY
    -- ==============================================

    UPDATE public.recovery_incidents

    SET

        status = v_target_status,

        recovery_stage = p_target_stage,

        version = version + 1,

        attempt_count = CASE

            WHEN p_target_stage = 'evidence_collection'

            THEN attempt_count + 1

            ELSE attempt_count

        END,

        recovery_started_at = COALESCE(

            recovery_started_at,

            v_now

        ),

        last_attempt_at = CASE

            WHEN p_target_stage = 'evidence_collection'

            THEN v_now

            ELSE last_attempt_at

        END,

        next_attempt_at = NULL,

        evidence_snapshot = CASE

            WHEN p_target_stage = 'diagnosis'

            THEN p_stage_data

            ELSE evidence_snapshot

        END,

        diagnosis = CASE

            WHEN p_target_stage = 'planning'

            THEN p_stage_data

            ELSE diagnosis

        END,

        recovery_plan = CASE

            WHEN p_target_stage = 'simulation'

            THEN p_stage_data

            ELSE recovery_plan

        END,

        simulation_result = CASE

            WHEN p_target_stage = 'guardian'

            THEN p_stage_data

            ELSE simulation_result

        END

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    RETURNING *

    INTO v_incident;


    -- ==============================================
    -- ATOMIC LIFECYCLE AUDIT EVENT
    -- ==============================================

    SELECT COALESCE(MAX(sequence_number), 0) + 1

    INTO v_sequence

    FROM public.recovery_events

    WHERE recovery_id = p_recovery_id;


    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':version:' ||

            v_incident.version::TEXT,

        v_event_type,
        p_target_stage,
        v_event_source,
        'info',
        'Recovery workflow advanced',
        'The recovery workflow advanced to its next analysis stage.',
        CASE
            WHEN v_event_type IN (
                'evidence_collection_started',
                'evidence_collected',
                'diagnosis_completed',
                'plan_generated',
                'simulation_started'
            )
            THEN TRUE
            ELSE FALSE
        END,
        v_incident.attempt_count,

        jsonb_build_object(

            'stage', p_target_stage,

            'status', v_target_status,

            'version', v_incident.version,

            'checkoutVersion', v_checkout.version

        ),

        TRUE

    );


    RETURN jsonb_build_object(

        'success', TRUE,

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'status', v_target_status,

        'recoveryStage', p_target_stage,

        'version', v_incident.version,

        'attemptCount', v_incident.attempt_count,

        'guardianDecision', v_incident.guardian_decision,

        'executionAuthorized', FALSE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: append_recovery_event(uuid, uuid, text, text, text, text, text, text, text, boolean, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.append_recovery_event(p_recovery_id uuid, p_user_id uuid, p_idempotency_key text, p_event_type text, p_recovery_stage text, p_event_source text, p_severity text, p_title text, p_description text, p_customer_visible boolean, p_metadata jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_event public.recovery_events%ROWTYPE;

    v_sequence BIGINT;

BEGIN

    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Recovery incident not found.'

        USING ERRCODE = 'P0002';

    END IF;


    SELECT *

    INTO v_event

    FROM public.recovery_events

    WHERE idempotency_key = p_idempotency_key;


    IF FOUND THEN

        IF v_event.recovery_id
            IS DISTINCT FROM p_recovery_id

           OR v_event.user_id
            IS DISTINCT FROM p_user_id

           OR v_event.event_type
            IS DISTINCT FROM p_event_type

           OR v_event.recovery_stage
            IS DISTINCT FROM p_recovery_stage

           OR v_event.event_source
            IS DISTINCT FROM p_event_source

           OR v_event.severity
            IS DISTINCT FROM p_severity

           OR v_event.title
            IS DISTINCT FROM p_title

           OR v_event.description
            IS DISTINCT FROM p_description

           OR v_event.customer_visible
            IS DISTINCT FROM p_customer_visible

           OR v_event.metadata
            IS DISTINCT FROM p_metadata

        THEN

            RAISE EXCEPTION

                'Recovery event idempotency conflict.'

                USING ERRCODE = '23505';

        END IF;


        RETURN jsonb_build_object(

            'success', TRUE,

            'eventId', v_event.id,

            'recoveryId', p_recovery_id,

            'sequenceNumber', v_event.sequence_number,

            'replayed', TRUE

        );

    END IF;


    IF v_incident.status IN (

        'resolved',

        'failed',

        'manual_review'

    )

    THEN

        RAISE EXCEPTION

            'Incident is no longer active.'

            USING ERRCODE = '55000';

    END IF;


    IF p_event_type IN (

        'guardian_approved',

        'execution_completed',

        'verification_passed',

        'recovery_resolved',

        'passport_generated'

    )

    THEN

        RAISE EXCEPTION

            'Reserved event requires a dedicated RPC.'

            USING ERRCODE = '55000';

    END IF;


    IF p_recovery_stage

        IS DISTINCT FROM v_incident.recovery_stage

    THEN

        RAISE EXCEPTION

            'Recovery event stage mismatch.'

            USING ERRCODE = '55000';

    END IF;


    -- Generic events are internal only.
    -- Customer-visible events use dedicated RPCs.

    IF p_customer_visible IS DISTINCT FROM FALSE

    THEN

        RAISE EXCEPTION

            'Generic events must remain internal.'

            USING ERRCODE = '22023';

    END IF;


    IF p_metadata IS NULL

       OR jsonb_typeof(p_metadata) <> 'object'

       OR octet_length(p_metadata::TEXT) > 32768

    THEN

        RAISE EXCEPTION 'Invalid event metadata.'

        USING ERRCODE = '22023';

    END IF;


    SELECT COALESCE(MAX(sequence_number), 0) + 1

    INTO v_sequence

    FROM public.recovery_events

    WHERE recovery_id = p_recovery_id;


    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence,
        v_incident.correlation_id,
        p_idempotency_key,
        p_event_type,
        p_recovery_stage,
        p_event_source,
        p_severity,
        p_title,
        p_description,
        FALSE,
        v_incident.attempt_count,
        p_metadata,
        TRUE

    )

    RETURNING *

    INTO v_event;


    RETURN jsonb_build_object(

        'success', TRUE,

        'eventId', v_event.id,

        'recoveryId', p_recovery_id,

        'sequenceNumber', v_sequence,

        'replayed', FALSE

    );

END;

$$;


--
-- Name: append_recovery_evidence(uuid, uuid, uuid, text, text, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.append_recovery_evidence(p_recovery_id uuid, p_user_id uuid, p_event_id uuid, p_idempotency_key text, p_evidence_type text, p_evidence_source text, p_evidence_payload jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_evidence public.recovery_evidence%ROWTYPE;

    v_hash TEXT;

BEGIN

    IF p_evidence_payload IS NULL

       OR jsonb_typeof(p_evidence_payload) <> 'object'

       OR p_evidence_payload = '{}'::JSONB

       OR octet_length(p_evidence_payload::TEXT)
            > 262144

    THEN

        RAISE EXCEPTION 'Invalid evidence payload.'

        USING ERRCODE = '22023';

    END IF;


    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Recovery incident not found.'

        USING ERRCODE = 'P0002';

    END IF;


    -- PostgreSQL built-in SHA-256.
    -- No external extension is required.

    v_hash := encode(

        sha256(

            convert_to(

                p_evidence_payload::TEXT,

                'UTF8'

            )

        ),

        'hex'

    );


    SELECT *

    INTO v_evidence

    FROM public.recovery_evidence

    WHERE idempotency_key = p_idempotency_key;


    IF FOUND THEN

        IF v_evidence.recovery_id
            IS DISTINCT FROM p_recovery_id

           OR v_evidence.user_id
            IS DISTINCT FROM p_user_id

           OR v_evidence.event_id
            IS DISTINCT FROM p_event_id

           OR v_evidence.evidence_type
            IS DISTINCT FROM p_evidence_type

           OR v_evidence.evidence_source
            IS DISTINCT FROM p_evidence_source

           OR v_evidence.evidence_hash
            IS DISTINCT FROM v_hash

           OR v_evidence.evidence_payload
            IS DISTINCT FROM p_evidence_payload

        THEN

            RAISE EXCEPTION

                'Recovery evidence idempotency conflict.'

                USING ERRCODE = '23505';

        END IF;


        RETURN jsonb_build_object(

            'success', TRUE,

            'evidenceId', v_evidence.id,

            'recoveryId', p_recovery_id,

            'evidenceHash', v_hash,

            'replayed', TRUE

        );

    END IF;


    IF v_incident.status IN (

        'resolved',

        'failed',

        'manual_review'

    )

    THEN

        RAISE EXCEPTION

            'Incident is no longer active.'

            USING ERRCODE = '55000';

    END IF;


    -- These records must be produced by dedicated
    -- safety and verification RPCs.

    IF p_evidence_type IN (

        'guardian_decision',

        'execution_result',

        'verification_result'

    )

    THEN

        RAISE EXCEPTION

            'Reserved evidence requires a dedicated RPC.'

            USING ERRCODE = '55000';

    END IF;


    IF p_event_id IS NOT NULL THEN

        PERFORM 1

        FROM public.recovery_events

        WHERE id = p_event_id

          AND recovery_id = p_recovery_id

          AND user_id = p_user_id

          AND attempt_number = v_incident.attempt_count;


        IF NOT FOUND THEN

            RAISE EXCEPTION

                'Evidence event identity mismatch.'

                USING ERRCODE = '23514';

        END IF;

    END IF;


    INSERT INTO public.recovery_evidence (

        recovery_id,
        user_id,
        event_id,
        correlation_id,
        idempotency_key,
        evidence_type,
        evidence_source,
        attempt_number,
        evidence_payload,
        evidence_hash,
        schema_version,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        p_event_id,
        v_incident.correlation_id,
        p_idempotency_key,
        p_evidence_type,
        p_evidence_source,
        v_incident.attempt_count,
        p_evidence_payload,
        v_hash,
        1,
        TRUE

    )

    RETURNING *

    INTO v_evidence;


    RETURN jsonb_build_object(

        'success', TRUE,

        'evidenceId', v_evidence.id,

        'recoveryId', p_recovery_id,

        'evidenceHash', v_hash,

        'replayed', FALSE

    );

END;

$$;


--
-- Name: arm_chaos_injection(uuid, uuid, text, integer, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.arm_chaos_injection(p_staff_id uuid, p_target_user_id uuid, p_scenario text, p_expires_in_seconds integer, p_confirmation boolean, p_reason text DEFAULT 'Controlled demo failure'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_injection public.chaos_injections%ROWTYPE;

    v_now TIMESTAMPTZ;

BEGIN

    IF p_confirmation IS DISTINCT FROM TRUE THEN

        RAISE EXCEPTION
            'Explicit confirmation is required'
            USING ERRCODE = '22023';

    END IF;


    IF p_scenario IS DISTINCT FROM
        'payment_success_order_failure'

    THEN

        RAISE EXCEPTION
            'Failure scenario is not implemented'
            USING ERRCODE = '22023';

    END IF;


    IF p_expires_in_seconds IS NULL

        OR p_expires_in_seconds NOT BETWEEN 30 AND 900

    THEN

        RAISE EXCEPTION
            'Invalid expiration duration'
            USING ERRCODE = '22023';

    END IF;


    IF p_reason IS NULL

        OR char_length(btrim(p_reason))
            NOT BETWEEN 1 AND 500

    THEN

        RAISE EXCEPTION
            'Invalid injection reason'
            USING ERRCODE = '22023';

    END IF;


    -- Verify active administrator.

    PERFORM 1

    FROM public.profiles

    WHERE id = p_staff_id

      AND role = 'admin'

      AND status = 'active'

    FOR SHARE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Administrator authorization required'
            USING ERRCODE = '42501';

    END IF;


    -- Serialize arming operations per customer.

    PERFORM pg_catalog.pg_advisory_xact_lock(

        pg_catalog.hashtextextended(

            'autoheal:chaos:'
            || p_target_user_id::TEXT,

            0

        )

    );


    PERFORM 1

    FROM public.profiles

    WHERE id = p_target_user_id

      AND role = 'customer'

      AND status = 'active'

    FOR SHARE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Active target customer not found'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    -- Expire stale injections before arming.

    UPDATE public.chaos_injections

    SET status = 'expired'

    WHERE target_user_id = p_target_user_id

      AND status = 'armed'

      AND expires_at <= v_now;


    -- Reject another active injection.

    IF EXISTS (

        SELECT 1

        FROM public.chaos_injections

        WHERE target_user_id = p_target_user_id

          AND status = 'armed'

    ) THEN

        RAISE EXCEPTION
            'Customer already has an armed injection'
            USING ERRCODE = '23505';

    END IF;


    INSERT INTO public.chaos_injections (

        scenario,

        injection_point,

        status,

        target_user_id,

        armed_by,

        reason,

        is_simulated,

        created_at,

        expires_at

    )

    VALUES (

        p_scenario,

        'after_payment',

        'armed',

        p_target_user_id,

        p_staff_id,

        btrim(p_reason),

        TRUE,

        v_now,

        v_now + make_interval(
            secs => p_expires_in_seconds
        )

    )

    RETURNING *

    INTO v_injection;


    RETURN jsonb_build_object(

        'success', TRUE,

        'injectionId', v_injection.id,

        'scenario', v_injection.scenario,

        'injectionPoint',
            v_injection.injection_point,

        'status', v_injection.status,

        'targetUserId',
            v_injection.target_user_id,

        'armedBy', v_injection.armed_by,

        'createdAt', v_injection.created_at,

        'expiresAt', v_injection.expires_at,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: auto_generate_recovery_passport(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_generate_recovery_passport() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

BEGIN

    IF NEW.event_type = 'recovery_resolved'

       AND NEW.event_source = 'independent_verifier'

       AND NEW.recovery_stage = 'completed'

       AND NEW.metadata -> 'verified'
           = 'true'::JSONB

       AND NEW.is_simulated IS TRUE

    THEN

        BEGIN

            PERFORM public.generate_recovery_passport(
                NEW.recovery_id,
                NEW.user_id
            );

        EXCEPTION WHEN OTHERS THEN

            -- Preserve successful order recovery even
            -- if Passport generation encounters an error.

            RAISE WARNING
                'Passport generation deferred for recovery %, SQLSTATE %',
                NEW.recovery_id,
                SQLSTATE;

        END;

    END IF;

    RETURN NEW;

END;

$$;


--
-- Name: calculate_passport_hash(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_passport_hash(p_payload jsonb) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT
    SET search_path TO ''
    AS $$

    SELECT pg_catalog.encode(
        pg_catalog.sha256(
            pg_catalog.convert_to(
                (p_payload - 'content_hash')::TEXT,
                'UTF8'
            )
        ),
        'hex'
    );

$$;


--
-- Name: FUNCTION calculate_passport_hash(p_payload jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.calculate_passport_hash(p_payload jsonb) IS 'Calculates SHA-256 over the PostgreSQL JSONB representation of a Passport excluding its content_hash field. Use UTC when serializing Passport timestamps.';


--
-- Name: cancel_chaos_injection(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_chaos_injection(p_staff_id uuid, p_injection_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_injection public.chaos_injections%ROWTYPE;

BEGIN

    PERFORM 1

    FROM public.profiles

    WHERE id = p_staff_id

      AND role = 'admin'

      AND status = 'active'

    FOR SHARE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Administrator authorization required'
            USING ERRCODE = '42501';

    END IF;


    SELECT *

    INTO v_injection

    FROM public.chaos_injections

    WHERE id = p_injection_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Failure injection not found'
            USING ERRCODE = 'P0002';

    END IF;


    IF v_injection.status = 'armed' THEN

        UPDATE public.chaos_injections

        SET

            status = CASE

                WHEN expires_at <= clock_timestamp()

                THEN 'expired'

                ELSE 'cancelled'

            END,

            cancelled_at = CASE

                WHEN expires_at <= clock_timestamp()

                THEN NULL

                ELSE clock_timestamp()

            END

        WHERE id = p_injection_id

        RETURNING *

        INTO v_injection;

    END IF;


    RETURN jsonb_build_object(

        'success', TRUE,

        'injectionId', v_injection.id,

        'status', v_injection.status,

        'cancelledAt', v_injection.cancelled_at,

        'isSimulated', TRUE

    );

END;

$$;


--
-- Name: capture_checkout_payment(uuid, uuid, uuid, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_now TIMESTAMPTZ;

    v_payment_id UUID;

    v_payment_key TEXT;

    v_operation_key TEXT;

    v_provider_reference TEXT;

    v_payment_status TEXT;

    v_event_type TEXT;

    v_request JSONB;

    v_request_hash TEXT;

    v_result JSONB;

    v_reservation_count INTEGER;

    v_expected_count INTEGER;

    v_replayed BOOLEAN := FALSE;

BEGIN

    -- ==================================================
    -- 1. VALIDATE REQUEST
    -- ==================================================

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_lease_token IS NULL
        OR p_expected_version IS NULL
        OR p_expected_version < 1

    THEN

        RAISE EXCEPTION 'INVALID_PAYMENT_REQUEST'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 2. LOCK CHECKOUT TRANSACTION
    -- ==================================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    -- ==================================================
    -- 3. VERIFY EXECUTION LEASE
    -- ==================================================

    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.version <> p_expected_version

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_CONFLICT'
            USING ERRCODE = '40001';

    END IF;


    IF v_checkout.status NOT IN (

        'processing',

        'recovering',

        'reconciliation_required'

    )

        OR v_checkout.customer_action_required

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_EXECUTABLE'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 4. VERIFY AUTHORITATIVE PRICING
    -- ==================================================

    IF v_checkout.authoritative_total_minor IS NULL

        OR v_checkout.authoritative_total_minor <= 0

        OR v_checkout.authoritative_total_minor
            <> v_checkout.expected_total_minor

        OR v_checkout.pricing_summary IS NULL

        OR v_checkout.currency <> 'INR'

    THEN

        RAISE EXCEPTION 'PAYMENT_PRICING_UNVERIFIED'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 5. GENERATE DETERMINISTIC PAYMENT IDENTITIES
    -- ==================================================

    v_payment_key :=

        'payment:create:' ||

        encode(

            sha256(

                convert_to(

                    'autoheal:payment:v1:'

                    || p_checkout_id::TEXT

                    || ':create',

                    'UTF8'

                )

            ),

            'hex'

        );


    v_operation_key :=

        'payment:execute:' ||

        encode(

            sha256(

                convert_to(

                    'autoheal:payment:v1:'

                    || p_checkout_id::TEXT

                    || ':execute',

                    'UTF8'

                )

            ),

            'hex'

        );


    v_request := jsonb_build_object(

        'checkoutId', p_checkout_id,

        'userId', p_user_id,

        'method', v_checkout.payment_method,

        'amountMinor',
            v_checkout.authoritative_total_minor,

        'currency', 'INR',

        'provider', 'autoheal_simulator',

        'isSimulated', TRUE

    );


    v_request_hash := encode(

        sha256(

            convert_to(

                v_request::TEXT,

                'UTF8'

            )

        ),

        'hex'

    );


    -- ==================================================
    -- 6. CHECK EXISTING PAYMENT
    -- ==================================================

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE checkout_id = p_checkout_id

    FOR UPDATE;


    IF FOUND

    THEN

        -- Never execute a second payment.

        IF v_payment.user_id <> p_user_id

            OR v_payment.amount_minor <>
                v_checkout.authoritative_total_minor

            OR v_payment.method <>
                v_checkout.payment_method

            OR v_payment.currency <> 'INR'

            OR v_payment.is_simulated
                IS DISTINCT FROM TRUE

            OR v_payment.provider <>
                'autoheal_simulator'

            OR v_payment.idempotency_key <>
                v_payment_key

            OR v_checkout.payment_id
                IS DISTINCT FROM v_payment.id

            OR v_checkout.payment_status
                IS DISTINCT FROM v_payment.status

        THEN

            RAISE EXCEPTION 'PAYMENT_IDENTITY_CONFLICT'
                USING ERRCODE = '23514';

        END IF;


        IF NOT EXISTS (

            SELECT 1

            FROM public.payment_operations

            WHERE payment_id = v_payment.id

                AND checkout_id = p_checkout_id

                AND user_id = p_user_id

                AND idempotency_key =
                    v_operation_key

                AND request_hash =
                    v_request_hash

                AND request_payload =
                    v_request

        )

        THEN

            RAISE EXCEPTION 'PAYMENT_EVIDENCE_MISSING'
                USING ERRCODE = '23514';

        END IF;


        IF v_payment.status = 'paid'

            AND v_payment.paid_at IS NOT NULL

            AND v_payment.provider_transaction_id
                IS NOT NULL

            AND v_payment.refunded_amount_minor = 0

        THEN

            v_replayed := TRUE;


        ELSIF v_payment.method = 'cash_on_delivery'

            AND v_payment.status = 'pending'

            AND v_payment.refunded_amount_minor = 0

        THEN

            v_replayed := TRUE;


        ELSE

            RAISE EXCEPTION
                'EXISTING_PAYMENT_REQUIRES_RECONCILIATION'

                USING ERRCODE = '23514';

        END IF;


        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', p_checkout_id,

            'paymentId', v_payment.id,

            'paymentStatus', v_payment.status,

            'paymentMethod', v_payment.method,

            'amountMinor', v_payment.amount_minor,

            'currency', v_payment.currency,

            'providerTransactionId',
                v_payment.provider_transaction_id,

            'isSimulated', TRUE,

            'workflowStage',
                v_checkout.workflow_stage,

            'version', v_checkout.version,

            'replayed', TRUE,

            'newChargeCreated', FALSE

        );

    END IF;


    -- ==================================================
    -- 7. VERIFY NEW PAYMENT ELIGIBILITY
    -- ==================================================

    IF v_checkout.status <> 'processing'

        OR v_checkout.workflow_stage <>
            'inventory_reserved'

        OR v_checkout.inventory_status <>
            'reserved'

        OR v_checkout.payment_status <>
            'pending'

        OR v_checkout.payment_id IS NOT NULL

        OR v_checkout.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION 'INVALID_PAYMENT_STAGE'
            USING ERRCODE = '23514';

    END IF;


    PERFORM 1

    FROM public.profiles

    WHERE id = p_user_id

        AND role = 'customer'

        AND status = 'active'

    FOR SHARE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'PAYMENT_CUSTOMER_NOT_ALLOWED'
            USING ERRCODE = '42501';

    END IF;


    -- ==================================================
    -- 8. VERIFY INVENTORY RESERVATION
    -- ==================================================

    -- Serialize against inventory operations.

    PERFORM pg_advisory_xact_lock(

        hashtextextended(

            'autoheal:inventory:checkout:'

            || p_checkout_id::TEXT,

            0

        )

    );


    -- Lock all existing reservations.

    PERFORM 1

    FROM public.inventory_reservations

    WHERE checkout_id = p_checkout_id

    ORDER BY product_id COLLATE "C"

    FOR UPDATE;


    v_now := clock_timestamp();


    v_expected_count := jsonb_array_length(

        v_checkout.request_payload -> 'items'

    );


    SELECT COUNT(*)

    INTO v_reservation_count

    FROM public.inventory_reservations

    WHERE checkout_id = p_checkout_id

        AND user_id = p_user_id

        AND status = 'reserved'

        AND expires_at > v_now;


    IF v_reservation_count <> v_expected_count

    THEN

        RAISE EXCEPTION
            'PAYMENT_INVENTORY_RESERVATION_INVALID'

            USING ERRCODE = '23514';

    END IF;


    IF EXISTS (

        SELECT 1

        FROM jsonb_array_elements(

            v_checkout.request_payload -> 'items'

        ) AS item(value)

        WHERE NOT EXISTS (

            SELECT 1

            FROM public.inventory_reservations r

            WHERE r.checkout_id = p_checkout_id

                AND r.user_id = p_user_id

                AND r.product_id =
                    item.value ->> 'productId'

                AND r.quantity =

                    (
                        item.value ->> 'quantity'
                    )::INTEGER

                AND r.status = 'reserved'

                AND r.expires_at > v_now

        )

    )

    THEN

        RAISE EXCEPTION
            'PAYMENT_INVENTORY_QUANTITY_MISMATCH'

            USING ERRCODE = '23514';

    END IF;


    IF EXISTS (

        SELECT 1

        FROM public.inventory_reservations

        WHERE checkout_id = p_checkout_id

            AND (

                user_id <> p_user_id

                OR status <> 'reserved'

                OR expires_at <= v_now

            )

    )

    THEN

        RAISE EXCEPTION
            'PAYMENT_RESERVATION_STATE_CONFLICT'

            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 9. SIMULATE PAYMENT OUTCOME
    -- ==================================================

    v_payment_id := gen_random_uuid();


    IF v_checkout.payment_method =
        'cash_on_delivery'

    THEN

        v_payment_status := 'pending';

        v_event_type := 'cod_registered';

        v_provider_reference := NULL;


    ELSE

        v_payment_status := 'paid';

        v_event_type := 'payment_succeeded';

        v_provider_reference :=

            'SIM-' ||

            upper(

                replace(

                    v_payment_id::TEXT,

                    '-',

                    ''

                )

            );

    END IF;


    -- Recheck execution lease immediately before mutation.

    v_now := clock_timestamp();


    IF v_checkout.lease_expires_at <= v_now

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_EXPIRED'
            USING ERRCODE = '40001';

    END IF;


    IF EXISTS (

        SELECT 1

        FROM public.inventory_reservations

        WHERE checkout_id = p_checkout_id

            AND expires_at <= v_now

    )

    THEN

        RAISE EXCEPTION 'PAYMENT_RESERVATION_EXPIRED'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 10. CREATE DURABLE PAYMENT RECORD
    -- ==================================================

    INSERT INTO public.payment_transactions (

        id,

        checkout_id,

        user_id,

        idempotency_key,

        correlation_id,

        provider,

        provider_transaction_id,

        method,

        status,

        amount_minor,

        currency,

        is_simulated,

        attempt_count,

        paid_at,

        last_verified_at,

        metadata

    )

    VALUES (

        v_payment_id,

        p_checkout_id,

        p_user_id,

        v_payment_key,

        v_checkout.correlation_id,

        'autoheal_simulator',

        v_provider_reference,

        v_checkout.payment_method,

        v_payment_status,

        v_checkout.authoritative_total_minor,

        'INR',

        TRUE,

        CASE

            WHEN v_payment_status = 'paid'

            THEN 1

            ELSE 0

        END,

        CASE

            WHEN v_payment_status = 'paid'

            THEN v_now

            ELSE NULL

        END,

        v_now,

        jsonb_build_object(

            'engineVersion', '1.0.0',

            'simulationMode', TRUE,

            'realMoneyMoved', FALSE,

            'executionSource', 'checkout_rpc'

        )

    )

    RETURNING *

    INTO v_payment;


    -- ==================================================
    -- 11. RECORD PAYMENT CREATION EVENT
    -- ==================================================

    INSERT INTO public.payment_events (

        payment_id,

        checkout_id,

        user_id,

        event_type,

        previous_status,

        current_status,

        idempotency_key,

        correlation_id,

        amount_minor,

        currency,

        event_source,

        evidence

    )

    VALUES (

        v_payment.id,

        p_checkout_id,

        p_user_id,

        'payment_created',

        NULL,

        'pending',

        'event:create:' || v_payment.id::TEXT,

        v_checkout.correlation_id,

        v_payment.amount_minor,

        'INR',

        'payment_simulator',

        jsonb_build_object(

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        )

    );


    -- ==================================================
    -- 12. RECORD PAYMENT OUTCOME EVIDENCE
    -- ==================================================

    INSERT INTO public.payment_events (

        payment_id,

        checkout_id,

        user_id,

        event_type,

        previous_status,

        current_status,

        idempotency_key,

        correlation_id,

        provider_event_id,

        amount_minor,

        currency,

        event_source,

        evidence

    )

    VALUES (

        v_payment.id,

        p_checkout_id,

        p_user_id,

        v_event_type,

        'pending',

        v_payment.status,

        'event:execute:' || v_payment.id::TEXT,

        v_checkout.correlation_id,

        'SIM-EVENT-' || v_payment.id::TEXT,

        CASE

            WHEN v_payment.status = 'paid'

            THEN v_payment.amount_minor

            ELSE 0

        END,

        'INR',

        'payment_simulator',

        jsonb_build_object(

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE,

            'providerTransactionId',
                v_provider_reference,

            'verifiedAt', v_now,

            'paymentMethod', v_payment.method,

            'amountMinor', v_payment.amount_minor,

            'paymentStatus', v_payment.status

        )

    );


    -- ==================================================
    -- 13. RECORD IDEMPOTENT OPERATION RESULT
    -- ==================================================

    v_result := jsonb_build_object(

        'success', TRUE,

        'paymentId', v_payment.id,

        'checkoutId', p_checkout_id,

        'userId', p_user_id,

        'paymentStatus', v_payment.status,

        'amountMinor', v_payment.amount_minor,

        'currency', 'INR',

        'providerTransactionId',
            v_provider_reference,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE,

        'processedAt', v_now

    );


    INSERT INTO public.payment_operations (

        payment_id,

        checkout_id,

        user_id,

        operation,

        idempotency_key,

        correlation_id,

        request_hash,

        request_payload,

        result_payload

    )

    VALUES (

        v_payment.id,

        p_checkout_id,

        p_user_id,

        CASE

            WHEN v_payment.method =
                'cash_on_delivery'

            THEN 'register_cod'

            ELSE 'capture'

        END,

        v_operation_key,

        v_checkout.correlation_id,

        v_request_hash,

        v_request,

        v_result

    );


    -- ==================================================
    -- 14. COMMIT PAYMENT CHECKPOINT
    -- ==================================================

    UPDATE public.checkout_transactions

    SET

        payment_id = v_payment.id,

        payment_status = v_payment.status,

        workflow_stage = 'payment_confirmed',

        failure_code = NULL,

        failure_message = NULL,

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    -- ==================================================
    -- 15. RETURN AUTHORITATIVE RESULT
    -- ==================================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'checkoutId', p_checkout_id,

        'paymentId', v_payment.id,

        'paymentStatus', v_payment.status,

        'paymentMethod', v_payment.method,

        'amountMinor', v_payment.amount_minor,

        'currency', v_payment.currency,

        'providerTransactionId',
            v_payment.provider_transaction_id,

        'isSimulated', TRUE,

        'workflowStage',
            v_checkout.workflow_stage,

        'version', v_checkout.version,

        'replayed', FALSE,

        'newChargeCreated',
            v_payment.status = 'paid'

    );

END;

$$;


--
-- Name: FUNCTION capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) IS 'Atomically records a simulated payment or COD registration, with inventory verification, execution lease enforcement and duplicate payment protection.';


--
-- Name: confirm_checkout_order(uuid, uuid, uuid, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_order public.orders%ROWTYPE;

    v_pricing JSONB;

    v_item JSONB;

    v_items JSONB;

    v_inventory_items JSONB;

    v_inventory_result JSONB;

    v_inventory_key TEXT;

    v_payment_operation_key TEXT;

    v_order_id UUID;

    v_now TIMESTAMPTZ;

    v_item_count INTEGER;

    v_total_quantity INTEGER;

    v_subtotal BIGINT;

    v_discount BIGINT;

    v_coupon_discount BIGINT;

    v_shipping BIGINT;

    v_tax BIGINT;

    v_total BIGINT;

    v_calculated_subtotal BIGINT;

    v_calculated_quantity BIGINT;

    v_calculated_discount BIGINT;

    v_delivery_days INTEGER;

    v_is_recovered BOOLEAN;

BEGIN

    -- ==================================================
    -- 1. VALIDATE REQUEST
    -- ==================================================

    IF p_checkout_id IS NULL

        OR p_user_id IS NULL

        OR p_lease_token IS NULL

        OR p_expected_version IS NULL

        OR p_expected_version < 1

    THEN

        RAISE EXCEPTION 'INVALID_ORDER_CONFIRMATION_REQUEST'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 2. LOCK CHECKOUT TRANSACTION
    -- ==================================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    -- ==================================================
    -- 3. HANDLE COMPLETED TRANSACTION REPLAY
    -- ==================================================

    IF v_checkout.status = 'completed'

    THEN

        SELECT *

        INTO v_order

        FROM public.orders

        WHERE id = v_checkout.order_id

            AND checkout_id = p_checkout_id

            AND user_id = p_user_id;


        IF NOT FOUND

        THEN

            RAISE EXCEPTION 'COMPLETED_ORDER_MISSING'
                USING ERRCODE = '23514';

        END IF;


        SELECT *

        INTO v_payment

        FROM public.payment_transactions

        WHERE id = v_checkout.payment_id

            AND checkout_id = p_checkout_id

            AND user_id = p_user_id

            AND order_id = v_order.id;


        IF NOT FOUND

        THEN

            RAISE EXCEPTION 'COMPLETED_PAYMENT_MISSING'
                USING ERRCODE = '23514';

        END IF;


        IF v_order.total_minor <> v_payment.amount_minor

            OR v_order.total_minor IS DISTINCT FROM
                v_checkout.authoritative_total_minor

            OR v_checkout.inventory_status <> 'consumed'

        THEN

            RAISE EXCEPTION 'COMPLETED_CHECKOUT_INTEGRITY_ERROR'
                USING ERRCODE = '23514';

        END IF;


        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', p_checkout_id,

            'orderId', v_order.id,

            'orderNumber', v_order.order_number,

            'paymentId', v_payment.id,

            'paymentStatus', v_payment.status,

            'orderStatus', v_order.status,

            'status', 'completed',

            'inventoryStatus', v_checkout.inventory_status,

            'totalMinor', v_order.total_minor,

            'currency', v_order.currency,

            'version', v_checkout.version,

            'replayed', TRUE,

            'newOrderCreated', FALSE,

            'newChargeCreated', FALSE

        );

    END IF;


    -- ==================================================
    -- 4. VERIFY EXECUTION LEASE
    -- ==================================================

    v_now := clock_timestamp();


    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.version <> p_expected_version

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_CONFLICT'
            USING ERRCODE = '40001';

    END IF;


    IF v_checkout.status NOT IN (

        'processing',

        'recovering',

        'reconciliation_required'

    )

        OR v_checkout.customer_action_required

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_EXECUTABLE'
            USING ERRCODE = '23514';

    END IF;


    IF v_checkout.workflow_stage <> 'payment_confirmed'

        OR v_checkout.inventory_status <> 'reserved'

        OR v_checkout.payment_id IS NULL

        OR v_checkout.order_id IS NOT NULL

        OR v_checkout.pricing_summary IS NULL

    THEN

        RAISE EXCEPTION 'INVALID_ORDER_CONFIRMATION_STAGE'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 5. VERIFY EXISTING PAYMENT
    -- ==================================================

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE id = v_checkout.payment_id

        AND checkout_id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'ORDER_PAYMENT_NOT_FOUND'
            USING ERRCODE = '23514';

    END IF;


    IF v_payment.amount_minor IS DISTINCT FROM
            v_checkout.authoritative_total_minor

        OR v_payment.amount_minor <>
            v_checkout.expected_total_minor

        OR v_payment.currency <> 'INR'

        OR v_payment.method <> v_checkout.payment_method

        OR v_payment.status <> v_checkout.payment_status

        OR v_payment.provider <> 'autoheal_simulator'

        OR v_payment.is_simulated IS DISTINCT FROM TRUE

        OR v_payment.refunded_amount_minor <> 0

        OR v_payment.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION 'ORDER_PAYMENT_INTEGRITY_ERROR'
            USING ERRCODE = '23514';

    END IF;


    IF v_payment.method = 'cash_on_delivery'

    THEN

        IF v_payment.status <> 'pending'

        THEN

            RAISE EXCEPTION 'INVALID_COD_PAYMENT_STATE'
                USING ERRCODE = '23514';

        END IF;

    ELSE

        IF v_payment.status <> 'paid'

            OR v_payment.paid_at IS NULL

            OR v_payment.provider_transaction_id IS NULL

        THEN

            RAISE EXCEPTION 'PAYMENT_NOT_CONFIRMED'
                USING ERRCODE = '23514';

        END IF;

    END IF;


    -- ==================================================
    -- 6. VERIFY DURABLE PAYMENT EVIDENCE
    -- ==================================================

    v_payment_operation_key :=

        'payment:execute:' ||

        encode(

            sha256(

                convert_to(

                    'autoheal:payment:v1:'

                    || p_checkout_id::TEXT

                    || ':execute',

                    'UTF8'

                )

            ),

            'hex'

        );


    IF NOT EXISTS (

        SELECT 1

        FROM public.payment_operations op

        WHERE op.payment_id = v_payment.id

            AND op.checkout_id = p_checkout_id

            AND op.user_id = p_user_id

            AND op.idempotency_key =
                v_payment_operation_key

            AND op.operation =

                CASE

                    WHEN v_payment.method =
                        'cash_on_delivery'

                    THEN 'register_cod'

                    ELSE 'capture'

                END

            AND op.result_payload -> 'success' =
                'true'::JSONB

            AND op.result_payload ->> 'paymentId' =
                v_payment.id::TEXT

            AND op.result_payload ->> 'checkoutId' =
                p_checkout_id::TEXT

            AND op.result_payload ->> 'userId' =
                p_user_id::TEXT

            AND op.result_payload ->> 'paymentStatus' =
                v_payment.status

            AND op.result_payload -> 'amountMinor' =
                to_jsonb(v_payment.amount_minor)

            AND op.result_payload ->> 'currency' = 'INR'

            AND op.result_payload -> 'isSimulated' =
                'true'::JSONB

            AND op.result_payload -> 'realMoneyMoved' =
                'false'::JSONB

    )

    THEN

        RAISE EXCEPTION 'ORDER_PAYMENT_EVIDENCE_MISSING'
            USING ERRCODE = '23514';

    END IF;


    IF NOT EXISTS (

        SELECT 1

        FROM public.payment_events e

        WHERE e.payment_id = v_payment.id

            AND e.checkout_id = p_checkout_id

            AND e.user_id = p_user_id

            AND e.current_status = v_payment.status

            AND e.event_type =

                CASE

                    WHEN v_payment.method =
                        'cash_on_delivery'

                    THEN 'cod_registered'

                    ELSE 'payment_succeeded'

                END

            AND e.amount_minor =

                CASE

                    WHEN v_payment.method =
                        'cash_on_delivery'

                    THEN 0

                    ELSE v_payment.amount_minor

                END

    )

    THEN

        RAISE EXCEPTION 'PAYMENT_EVENT_EVIDENCE_MISSING'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 7. VERIFY AUTHORITATIVE PRICING SNAPSHOT
    -- ==================================================

    v_pricing := v_checkout.pricing_summary;

    v_items := v_pricing -> 'items';


    IF jsonb_typeof(v_items)
            IS DISTINCT FROM 'array'

    THEN

        RAISE EXCEPTION 'INVALID_ORDER_PRICING_ITEMS'
            USING ERRCODE = '23514';

    END IF;


    v_item_count :=
        (v_pricing ->> 'itemCount')::INTEGER;

    v_total_quantity :=
        (v_pricing ->> 'totalQuantity')::INTEGER;

    v_subtotal :=
        (v_pricing ->> 'subtotalMinor')::BIGINT;

    v_discount :=
        (v_pricing ->> 'discountMinor')::BIGINT;

    v_coupon_discount :=
        (v_pricing ->> 'couponDiscountMinor')::BIGINT;

    v_shipping :=

        (v_pricing ->> 'shippingFeeMinor')::BIGINT

        +

        (v_pricing ->> 'cashOnDeliveryFeeMinor')::BIGINT;

    v_tax :=
        (v_pricing ->> 'taxMinor')::BIGINT;

    v_total :=
        (v_pricing ->> 'totalMinor')::BIGINT;

    v_delivery_days :=

        (
            v_pricing -> 'delivery'
                ->> 'estimatedDeliveryDays'
        )::INTEGER;


    IF v_item_count IS NULL

        OR v_total_quantity IS NULL

        OR v_subtotal IS NULL

        OR v_discount IS NULL

        OR v_coupon_discount IS NULL

        OR v_shipping IS NULL

        OR v_tax IS NULL

        OR v_total IS NULL

        OR v_delivery_days IS NULL

        OR v_item_count NOT BETWEEN 1 AND 50

        OR v_item_count <> jsonb_array_length(v_items)

        OR v_item_count <> jsonb_array_length(
            v_checkout.request_payload -> 'items'
        )

        OR v_total_quantity < v_item_count

        OR v_total_quantity > v_item_count * 10

        OR v_total <= 0

        OR v_total <> v_payment.amount_minor

        OR v_total <>

            v_subtotal

            - v_coupon_discount

            + v_shipping

            + v_tax

        OR v_delivery_days NOT BETWEEN 1 AND 30

        OR v_pricing ->> 'currency'
            IS DISTINCT FROM 'INR'

        OR v_pricing ->> 'couponCode'
            IS DISTINCT FROM v_checkout.coupon_code

    THEN

        RAISE EXCEPTION 'ORDER_PRICING_INTEGRITY_ERROR'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 8. VERIFY INDIVIDUAL PURCHASED ITEMS
    -- ==================================================

    FOR v_item IN

        SELECT value

        FROM jsonb_array_elements(v_items)

    LOOP

        IF v_item ->> 'productId' IS NULL

            OR (v_item ->> 'quantity')::INTEGER IS NULL

            OR (v_item ->> 'quantity')::INTEGER
                NOT BETWEEN 1 AND 10

            OR (v_item ->> 'unitPriceMinor')::BIGINT
                IS NULL

            OR (v_item ->> 'unitPriceMinor')::BIGINT < 0

            OR (v_item ->> 'originalUnitPriceMinor')::BIGINT
                IS NULL

            OR (v_item ->> 'originalUnitPriceMinor')::BIGINT
                < (v_item ->> 'unitPriceMinor')::BIGINT

            OR (v_item ->> 'totalPriceMinor')::BIGINT
                IS DISTINCT FROM (

                    (v_item ->> 'unitPriceMinor')::BIGINT

                    *

                    (v_item ->> 'quantity')::INTEGER

                )

            OR jsonb_typeof(v_item -> 'productSnapshot')
                IS DISTINCT FROM 'object'

            OR v_item -> 'productSnapshot' ->> 'id'
                IS DISTINCT FROM v_item ->> 'productId'

        THEN

            RAISE EXCEPTION 'INVALID_ORDER_ITEM_SNAPSHOT'
                USING ERRCODE = '23514';

        END IF;


        IF NOT EXISTS (

            SELECT 1

            FROM jsonb_array_elements(

                v_checkout.request_payload -> 'items'

            ) AS requested(value)

            WHERE requested.value ->> 'productId' =
                v_item ->> 'productId'

                AND requested.value -> 'quantity' =
                    v_item -> 'quantity'

                AND (

                    (
                        requested.value
                            ->> 'expectedUnitPrice'
                    )::NUMERIC * 100

                )::BIGINT =

                    (v_item ->> 'unitPriceMinor')::BIGINT

        )

        THEN

            RAISE EXCEPTION 'ORDER_REQUEST_ITEM_MISMATCH'
                USING ERRCODE = '23514';

        END IF;

    END LOOP;


    SELECT

        SUM((value ->> 'totalPriceMinor')::BIGINT),

        SUM((value ->> 'quantity')::INTEGER),

        SUM(

            (

                (value ->> 'originalUnitPriceMinor')::BIGINT

                -

                (value ->> 'unitPriceMinor')::BIGINT

            )

            *

            (value ->> 'quantity')::INTEGER

        )

    INTO

        v_calculated_subtotal,

        v_calculated_quantity,

        v_calculated_discount

    FROM jsonb_array_elements(v_items);


    IF v_calculated_subtotal IS DISTINCT FROM v_subtotal

        OR v_calculated_quantity
            IS DISTINCT FROM v_total_quantity::BIGINT

        OR v_calculated_discount
            IS DISTINCT FROM v_discount

    THEN

        RAISE EXCEPTION 'ORDER_ITEM_TOTAL_MISMATCH'
            USING ERRCODE = '23514';

    END IF;


    IF (

        SELECT COUNT(DISTINCT value ->> 'productId')

        FROM jsonb_array_elements(v_items)

    ) <> v_item_count

    THEN

        RAISE EXCEPTION 'DUPLICATE_ORDER_PRODUCT'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 9. PREPARE ATOMIC INVENTORY CONSUMPTION
    -- ==================================================

    SELECT jsonb_agg(

        jsonb_build_object(

            'productId', value ->> 'productId',

            'quantity',
                (value ->> 'quantity')::INTEGER

        )

        ORDER BY

            (value ->> 'productId') COLLATE "C"

    )

    INTO v_inventory_items

    FROM jsonb_array_elements(v_items);


    v_inventory_key :=

        'inventory:consume:' ||

        encode(

            sha256(

                convert_to(

                    'autoheal:inventory:v1:'

                    || p_checkout_id::TEXT

                    || ':consume',

                    'UTF8'

                )

            ),

            'hex'

        );


    IF EXISTS (

        SELECT 1

        FROM public.orders

        WHERE checkout_id = p_checkout_id

    )

    THEN

        RAISE EXCEPTION 'UNLINKED_ORDER_REQUIRES_RECONCILIATION'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 10. CONSUME RESERVED INVENTORY
    -- ==================================================

    IF v_checkout.lease_expires_at <= clock_timestamp()

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_EXPIRED'
            USING ERRCODE = '40001';

    END IF;


    v_inventory_result :=

        public.execute_inventory_batch(

            'consume',

            p_checkout_id,

            p_user_id,

            v_inventory_items,

            v_inventory_key,

            v_checkout.correlation_id,

            NULL::TEXT

        );


    IF v_inventory_result -> 'success'
            IS DISTINCT FROM 'true'::JSONB

        OR v_inventory_result ->> 'checkoutId'
            IS DISTINCT FROM p_checkout_id::TEXT

        OR v_inventory_result ->> 'userId'
            IS DISTINCT FROM p_user_id::TEXT

        OR v_inventory_result ->> 'operation'
            IS DISTINCT FROM 'consume'

        OR v_inventory_result -> 'replayed'
            IS DISTINCT FROM 'false'::JSONB

        OR v_inventory_result -> 'itemCount'
            IS DISTINCT FROM to_jsonb(v_item_count)

        OR v_inventory_result -> 'totalQuantity'
            IS DISTINCT FROM to_jsonb(v_total_quantity)

    THEN

        RAISE EXCEPTION 'ORDER_INVENTORY_CONSUMPTION_UNVERIFIED'
            USING ERRCODE = '23514';

    END IF;


    IF EXISTS (

        SELECT 1

        FROM public.inventory_reservations

        WHERE checkout_id = p_checkout_id

            AND (

                user_id <> p_user_id

                OR status <> 'consumed'

            )

    )

    THEN

        RAISE EXCEPTION 'ORDER_INVENTORY_STATE_CONFLICT'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 11. CREATE DURABLE CUSTOMER ORDER
    -- ==================================================

    v_order_id := gen_random_uuid();

    v_now := clock_timestamp();


    IF v_checkout.lease_expires_at <= v_now

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_EXPIRED'
            USING ERRCODE = '40001';

    END IF;


    v_is_recovered :=

        v_checkout.recovery_id IS NOT NULL;


    INSERT INTO public.orders (

        id,

        checkout_id,

        user_id,

        cart_id,

        status,

        currency,

        subtotal_minor,

        discount_minor,

        coupon_discount_minor,

        shipping_fee_minor,

        tax_minor,

        total_minor,

        item_count,

        total_quantity,

        coupon_code,

        pricing_summary,

        shipping_address,

        customer_note,

        estimated_delivery,

        recovery_id,

        recovery_count,

        metadata

    )

    VALUES (

        v_order_id,

        p_checkout_id,

        p_user_id,

        'cart-' || p_checkout_id::TEXT,

        'confirmed',

        'INR',

        v_subtotal,

        v_discount,

        v_coupon_discount,

        v_shipping,

        v_tax,

        v_total,

        v_item_count,

        v_total_quantity,

        v_checkout.coupon_code,

        v_pricing,

        v_checkout.shipping_address,

        v_checkout.customer_note,

        v_now + make_interval(days => v_delivery_days),

        v_checkout.recovery_id,

        v_checkout.recovery_count,

        jsonb_build_object(

            'engineVersion', '1.0.0',

            'isSimulated', TRUE,

            'recovered', v_is_recovered,

            'paymentId', v_payment.id,

            'inventoryOperationKey', v_inventory_key,

            'correlationId', v_checkout.correlation_id

        )

    )

    RETURNING *

    INTO v_order;


    -- ==================================================
    -- 12. CREATE HISTORICAL ORDER ITEMS
    -- ==================================================

    FOR v_item IN

        SELECT value

        FROM jsonb_array_elements(v_items)

    LOOP

        INSERT INTO public.order_items (

            order_id,

            user_id,

            product_id,

            quantity,

            unit_price_minor,

            total_price_minor,

            original_unit_price_minor,

            product_snapshot,

            metadata

        )

        VALUES (

            v_order.id,

            p_user_id,

            v_item ->> 'productId',

            (v_item ->> 'quantity')::INTEGER,

            (v_item ->> 'unitPriceMinor')::BIGINT,

            (v_item ->> 'totalPriceMinor')::BIGINT,

            (v_item ->> 'originalUnitPriceMinor')::BIGINT,

            v_item -> 'productSnapshot',

            jsonb_build_object(

                'pricingVersion', '1.0.0',

                'snapshotSource', 'checkout_pricing'

            )

        );

    END LOOP;


    -- ==================================================
    -- 13. LINK EXISTING PAYMENT TO ORDER
    -- ==================================================

    UPDATE public.payment_transactions

    SET

        order_id = v_order.id,

        version = version + 1,

        last_verified_at = v_now

    WHERE id = v_payment.id

        AND checkout_id = p_checkout_id

        AND user_id = p_user_id

        AND order_id IS NULL

    RETURNING *

    INTO v_payment;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'ORDER_PAYMENT_LINK_FAILED'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 14. RECORD ORDER CONFIRMATION TIMELINE
    -- ==================================================

    INSERT INTO public.order_timeline_events (

        order_id,

        user_id,

        status,

        event_type,

        title,

        description,

        event_source,

        idempotency_key,

        correlation_id,

        recovery_id,

        metadata

    )

    VALUES (

        v_order.id,

        p_user_id,

        'confirmed',

        'order_confirmed',

        'Order confirmed',

        CASE

            WHEN v_payment.method = 'cash_on_delivery'

            THEN

                'Your order has been confirmed with cash on delivery.'

            ELSE

                'Your simulated payment has been verified and your order confirmed.'

        END,

        'system',

        'order:confirmed:' || p_checkout_id::TEXT,

        v_checkout.correlation_id,

        v_checkout.recovery_id,

        jsonb_build_object(

            'paymentId', v_payment.id,

            'paymentStatus', v_payment.status,

            'inventoryStatus', 'consumed',

            'isSimulated', TRUE,

            'recovered', v_is_recovered

        )

    );


    -- ==================================================
    -- 15. RECORD RECOVERY-LINKED ORDER EVENT
    -- ==================================================

    IF v_is_recovered

    THEN

        INSERT INTO public.order_timeline_events (

            order_id,

            user_id,

            status,

            event_type,

            title,

            description,

            event_source,

            idempotency_key,

            correlation_id,

            recovery_id,

            metadata

        )

        VALUES (

            v_order.id,

            p_user_id,

            'confirmed',

            'recovery_order_created',

            'Order recovered',

            'The order was created using the existing payment record without executing another payment.',

            'system',

            'order:recovered:' || p_checkout_id::TEXT,

            v_checkout.correlation_id,

            v_checkout.recovery_id,

            jsonb_build_object(

                'paymentId', v_payment.id,

                'newChargeCreated', FALSE,

                'requiresRecoveryVerification', TRUE

            )

        );

    END IF;


    -- ==================================================
    -- 16. COMPLETE CHECKOUT TRANSACTION
    -- ==================================================

    UPDATE public.checkout_transactions

    SET

        order_id = v_order.id,

        status = 'completed',

        workflow_stage = 'completed',

        inventory_status = 'consumed',

        payment_status = v_payment.status,

        completed_at = v_now,

        failure_code = NULL,

        failure_message = NULL,

        customer_action_required = FALSE,

        lease_token = NULL,

        lease_expires_at = NULL,

        next_attempt_at = NULL,

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    -- ==================================================
    -- 17. RETURN COMPLETED TRANSACTION
    -- ==================================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'checkoutId', p_checkout_id,

        'orderId', v_order.id,

        'orderNumber', v_order.order_number,

        'paymentId', v_payment.id,

        'paymentStatus', v_payment.status,

        'paymentMethod', v_payment.method,

        'orderStatus', v_order.status,

        'status', v_checkout.status,

        'workflowStage', v_checkout.workflow_stage,

        'inventoryStatus', v_checkout.inventory_status,

        'totalMinor', v_order.total_minor,

        'currency', v_order.currency,

        'itemCount', v_order.item_count,

        'totalQuantity', v_order.total_quantity,

        'recoveryId', v_checkout.recovery_id,

        'recovered', v_is_recovered,

        'isSimulated', TRUE,

        'version', v_checkout.version,

        'replayed', FALSE,

        'newOrderCreated', TRUE,

        'newChargeCreated', FALSE,

        'completedAt', v_now

    );

END;

$$;


--
-- Name: FUNCTION confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) IS 'Atomically confirms an order using existing simulated payment evidence, consumes reserved inventory, creates order snapshots and completes checkout without another payment.';


--
-- Name: consume_chaos_injection(uuid, uuid, uuid, bigint, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_chaos_injection(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_injection_point text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_injection public.chaos_injections%ROWTYPE;

    v_now TIMESTAMPTZ;

BEGIN

    IF p_injection_point IS DISTINCT FROM
        'after_payment'

    THEN

        RAISE EXCEPTION
            'Unsupported injection point'
            USING ERRCODE = '22023';

    END IF;


    -- Lock the checkout and verify ownership.

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Checkout not found'
            USING ERRCODE = 'P0002';

    END IF;


    -- Only interrupt a valid paid checkpoint.

    IF v_checkout.status IS DISTINCT FROM
        'processing'

        OR v_checkout.workflow_stage
            IS DISTINCT FROM 'payment_confirmed'

        OR v_checkout.payment_status
            IS DISTINCT FROM 'paid'

        OR v_checkout.inventory_status
            IS DISTINCT FROM 'reserved'

        OR v_checkout.customer_action_required
            IS DISTINCT FROM FALSE

        OR v_checkout.payment_id IS NULL

        OR v_checkout.order_id IS NOT NULL

        OR v_checkout.recovery_id IS NOT NULL

        OR v_checkout.payment_method =
            'cash_on_delivery'

        OR v_checkout.authoritative_total_minor
            IS DISTINCT FROM
            v_checkout.expected_total_minor

    THEN

        RETURN jsonb_build_object(

            'injected', FALSE,

            'checkoutId', p_checkout_id,

            'message',
                'Checkout is not at an eligible checkpoint.',

            'requiresRecovery', FALSE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    IF p_lease_token IS NULL

        OR v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.version
            IS DISTINCT FROM p_expected_version

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at
            <= clock_timestamp()

    THEN

        RAISE EXCEPTION
            'Invalid checkout execution lease'
            USING ERRCODE = '40001';

    END IF;


    -- Verify simulated payment evidence.

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE id = v_checkout.payment_id

      AND checkout_id = p_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Payment evidence not found'
            USING ERRCODE = 'P0002';

    END IF;


    IF v_payment.is_simulated
        IS DISTINCT FROM TRUE

        OR v_payment.provider
            IS DISTINCT FROM 'autoheal_simulator'

        OR v_payment.status
            IS DISTINCT FROM 'paid'

        OR v_payment.amount_minor
            IS DISTINCT FROM
            v_checkout.authoritative_total_minor

        OR v_payment.currency
            IS DISTINCT FROM v_checkout.currency

        OR v_payment.method
            IS DISTINCT FROM v_checkout.payment_method

        OR v_payment.paid_at IS NULL

        OR v_payment.provider_transaction_id IS NULL

        OR v_payment.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION
            'Invalid simulated payment evidence'
            USING ERRCODE = '23514';

    END IF;


    -- Serialize consumption with arming.

    PERFORM pg_catalog.pg_advisory_xact_lock(

        pg_catalog.hashtextextended(

            'autoheal:chaos:'
            || p_user_id::TEXT,

            0

        )

    );


    -- Replay an existing injection for the same
    -- checkout without creating another record.

    SELECT *

    INTO v_injection

    FROM public.chaos_injections

    WHERE checkout_id = p_checkout_id

      AND target_user_id = p_user_id

      AND status = 'triggered';


    IF FOUND THEN

        RETURN jsonb_build_object(

            'injected', TRUE,

            'injectionId', v_injection.id,

            'scenario', v_injection.scenario,

            'checkoutId', p_checkout_id,

            'failureCode',
                'SIMULATED_ORDER_CREATION_FAILURE',

            'message',
                'Previously triggered simulated failure.',

            'requiresRecovery', TRUE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    -- Lock the armed injection.

    SELECT *

    INTO v_injection

    FROM public.chaos_injections

    WHERE target_user_id = p_user_id

      AND status = 'armed'

      AND scenario =
          'payment_success_order_failure'

      AND injection_point = p_injection_point

    FOR UPDATE;


    IF NOT FOUND THEN

        RETURN jsonb_build_object(

            'injected', FALSE,

            'checkoutId', p_checkout_id,

            'message',
                'No armed failure injection.',

            'requiresRecovery', FALSE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    -- Verify that the arming administrator
    -- remains authorized.

    PERFORM 1

    FROM public.profiles

    WHERE id = v_injection.armed_by

      AND role = 'admin'

      AND status = 'active'

    FOR SHARE;


    IF NOT FOUND THEN

        UPDATE public.chaos_injections

        SET

            status = 'cancelled',

            cancelled_at = clock_timestamp()

        WHERE id = v_injection.id;


        RETURN jsonb_build_object(

            'injected', FALSE,

            'checkoutId', p_checkout_id,

            'message',
                'Injection authorization revoked.',

            'requiresRecovery', FALSE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.lease_expires_at <= v_now THEN

        RAISE EXCEPTION
            'Checkout execution lease expired'
            USING ERRCODE = '40001';

    END IF;


    IF v_injection.expires_at <= v_now THEN

        UPDATE public.chaos_injections

        SET status = 'expired'

        WHERE id = v_injection.id;


        RETURN jsonb_build_object(

            'injected', FALSE,

            'checkoutId', p_checkout_id,

            'message',
                'Failure injection expired.',

            'requiresRecovery', FALSE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    -- Consume exactly once.

    UPDATE public.chaos_injections

    SET

        status = 'triggered',

        checkout_id = p_checkout_id,

        correlation_id =
            v_checkout.correlation_id,

        triggered_at = v_now

    WHERE id = v_injection.id

      AND status = 'armed'

    RETURNING *

    INTO v_injection;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Injection consumption conflict'
            USING ERRCODE = '40001';

    END IF;


    RETURN jsonb_build_object(

        'injected', TRUE,

        'injectionId', v_injection.id,

        'scenario', v_injection.scenario,

        'checkoutId', p_checkout_id,

        'failureCode',
            'SIMULATED_ORDER_CREATION_FAILURE',

        'message',
            'Payment succeeded but order creation was interrupted.',

        'requiresRecovery', TRUE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: create_customer_address(uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_customer_address(p_customer_id uuid, p_address jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_address_count INTEGER;

    v_make_default BOOLEAN;

    v_address public.addresses%ROWTYPE;

    v_key TEXT;

BEGIN

    -- ========================================
    -- 2. VALIDATE CUSTOMER IDENTITY
    -- ========================================

    IF p_customer_id IS NULL

        OR p_customer_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid customer identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 3. VALIDATE ADDRESS PAYLOAD
    -- ========================================

    IF p_address IS NULL

        OR jsonb_typeof(p_address) <> 'object'

        OR p_address = '{}'::JSONB

    THEN

        RAISE EXCEPTION
            'Invalid address payload.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 4. ADDRESS FIELD ALLOWLIST
    -- ========================================

    FOR v_key IN

        SELECT jsonb_object_keys(p_address)

    LOOP

        IF v_key NOT IN (

            'fullName',

            'phone',

            'email',

            'addressLine1',

            'addressLine2',

            'landmark',

            'city',

            'state',

            'postalCode',

            'country',

            'type',

            'isDefault'

        )

        THEN

            RAISE EXCEPTION
                'Unsupported address field.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 5. VALIDATE REQUIRED STRING FIELDS
    -- ========================================

    FOREACH v_key IN ARRAY ARRAY[

        'fullName',

        'phone',

        'addressLine1',

        'city',

        'state',

        'postalCode'

    ]

    LOOP

        IF jsonb_typeof(
            p_address -> v_key
        ) IS DISTINCT FROM 'string'

        THEN

            RAISE EXCEPTION
                'Missing or invalid required address field.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 6. VALIDATE OPTIONAL STRING FIELDS
    -- ========================================

    FOREACH v_key IN ARRAY ARRAY[

        'email',

        'addressLine2',

        'landmark'

    ]

    LOOP

        IF p_address ? v_key

            AND jsonb_typeof(
                p_address -> v_key
            ) NOT IN ('string', 'null')

        THEN

            RAISE EXCEPTION
                'Invalid optional address field.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 7. VALIDATE COUNTRY AND ADDRESS TYPE
    -- ========================================

    FOREACH v_key IN ARRAY ARRAY[

        'country',

        'type'

    ]

    LOOP

        IF p_address ? v_key

            AND jsonb_typeof(
                p_address -> v_key
            ) IS DISTINCT FROM 'string'

        THEN

            RAISE EXCEPTION
                'Invalid country or address type.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 8. VALIDATE DEFAULT ADDRESS FLAG
    -- ========================================

    IF p_address ? 'isDefault'

        AND jsonb_typeof(
            p_address -> 'isDefault'
        ) IS DISTINCT FROM 'boolean'

    THEN

        RAISE EXCEPTION
            'Invalid default address flag.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 9. LOCK AND VERIFY CUSTOMER ACCOUNT
    -- ========================================
    --
    -- All address mutation functions must
    -- acquire this same customer profile lock.
    --
    -- This serializes address changes belonging
    -- to the same customer.
    -- ========================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_customer_id

        AND role = 'customer'

        AND status = 'active'

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Active customer account unavailable.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 10. ENFORCE MAXIMUM ADDRESS CAPACITY
    -- ========================================

    SELECT COUNT(*)::INTEGER

    INTO v_address_count

    FROM public.addresses

    WHERE user_id = p_customer_id;


    IF v_address_count >= 10 THEN

        RAISE EXCEPTION
            'Maximum saved address limit reached.'

            USING ERRCODE = '23514';

    END IF;


    -- ========================================
    -- 11. DETERMINE DEFAULT ADDRESS
    -- ========================================

    v_make_default :=

        COALESCE(

            (p_address ->> 'isDefault')::BOOLEAN,

            FALSE

        )

        OR NOT EXISTS (

            SELECT 1

            FROM public.addresses

            WHERE user_id = p_customer_id

                AND is_default = TRUE

        );


    -- ========================================
    -- 12. CLEAR PREVIOUS DEFAULT ADDRESS
    -- ========================================

    IF v_make_default THEN

        UPDATE public.addresses

        SET is_default = FALSE

        WHERE user_id = p_customer_id

            AND is_default = TRUE;

    END IF;


    -- ========================================
    -- 13. INSERT CUSTOMER ADDRESS
    -- ========================================

    INSERT INTO public.addresses (

        user_id,

        full_name,

        phone,

        email,

        address_line_1,

        address_line_2,

        landmark,

        city,

        state,

        postal_code,

        country,

        type,

        is_default

    )

    VALUES (

        p_customer_id,

        btrim(
            p_address ->> 'fullName'
        ),

        btrim(
            p_address ->> 'phone'
        ),

        NULLIF(
            lower(
                btrim(
                    p_address ->> 'email'
                )
            ),
            ''
        ),

        btrim(
            p_address ->> 'addressLine1'
        ),

        NULLIF(
            btrim(
                p_address ->> 'addressLine2'
            ),
            ''
        ),

        NULLIF(
            btrim(
                p_address ->> 'landmark'
            ),
            ''
        ),

        btrim(
            p_address ->> 'city'
        ),

        btrim(
            p_address ->> 'state'
        ),

        btrim(
            p_address ->> 'postalCode'
        ),

        COALESCE(
            p_address ->> 'country',
            'India'
        ),

        COALESCE(
            p_address ->> 'type',
            'home'
        ),

        v_make_default

    )

    RETURNING *

    INTO v_address;


    -- ========================================
    -- 14. RETURN CREATED ADDRESS
    -- ========================================

    RETURN to_jsonb(v_address);

END;

$$;


--
-- Name: FUNCTION create_customer_address(p_customer_id uuid, p_address jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.create_customer_address(p_customer_id uuid, p_address jsonb) IS 'Atomically creates a customer-owned address, enforces the ten-address limit and manages default address selection. Backend execution only.';


--
-- Name: delete_customer_address(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_customer_address(p_customer_id uuid, p_address_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_deleted_address public.addresses%ROWTYPE;

    v_default_address_id UUID;

    v_remaining_count INTEGER;

BEGIN

    -- ========================================
    -- 2. VALIDATE CUSTOMER IDENTITY
    -- ========================================

    IF p_customer_id IS NULL

        OR p_customer_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid customer identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 3. VALIDATE ADDRESS IDENTITY
    -- ========================================

    IF p_address_id IS NULL

        OR p_address_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid address identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 4. LOCK ACTIVE CUSTOMER ACCOUNT
    -- ========================================
    --
    -- Use the same customer profile lock as
    -- the creation and update functions.
    -- ========================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_customer_id

        AND role = 'customer'

        AND status = 'active'

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Active customer account unavailable.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 5. VERIFY ADDRESS OWNERSHIP
    -- ========================================

    SELECT *

    INTO v_deleted_address

    FROM public.addresses

    WHERE id = p_address_id

        AND user_id = p_customer_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer address not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 6. DELETE CUSTOMER ADDRESS
    -- ========================================

    DELETE FROM public.addresses

    WHERE id = p_address_id

        AND user_id = p_customer_id

    RETURNING *

    INTO v_deleted_address;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer address deletion failed.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 7. COUNT REMAINING ADDRESSES
    -- ========================================

    SELECT COUNT(*)::INTEGER

    INTO v_remaining_count

    FROM public.addresses

    WHERE user_id = p_customer_id;


    -- ========================================
    -- 8. FIND EXISTING DEFAULT ADDRESS
    -- ========================================

    SELECT id

    INTO v_default_address_id

    FROM public.addresses

    WHERE user_id = p_customer_id

        AND is_default = TRUE;


    -- ========================================
    -- 9. AUTOMATIC DEFAULT REASSIGNMENT
    -- ========================================
    --
    -- If saved addresses remain but no default
    -- exists, promote the newest address.
    --
    -- UUID ordering provides a deterministic
    -- tie-breaker for identical timestamps.
    -- ========================================

    IF v_remaining_count > 0

        AND v_default_address_id IS NULL

    THEN

        SELECT id

        INTO v_default_address_id

        FROM public.addresses

        WHERE user_id = p_customer_id

        ORDER BY

            created_at DESC,

            id ASC

        LIMIT 1;


        UPDATE public.addresses

        SET is_default = TRUE

        WHERE id = v_default_address_id

            AND user_id = p_customer_id;


        IF NOT FOUND THEN

            RAISE EXCEPTION
                'Default address reassignment failed.'

                USING ERRCODE = 'P0002';

        END IF;

    END IF;


    -- ========================================
    -- 10. VERIFY DEFAULT ADDRESS INTEGRITY
    -- ========================================

    IF v_remaining_count > 0

        AND NOT EXISTS (

            SELECT 1

            FROM public.addresses

            WHERE user_id = p_customer_id

                AND id = v_default_address_id

                AND is_default = TRUE

        )

    THEN

        RAISE EXCEPTION
            'Default address integrity check failed.'

            USING ERRCODE = '23514';

    END IF;


    -- ========================================
    -- 11. RETURN DELETION RESULT
    -- ========================================

    RETURN jsonb_build_object(

        'success',

        TRUE,

        'deletedAddressId',

        v_deleted_address.id,

        'defaultAddressId',

        v_default_address_id,

        'remainingAddressCount',

        v_remaining_count

    );

END;

$$;


--
-- Name: FUNCTION delete_customer_address(p_customer_id uuid, p_address_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.delete_customer_address(p_customer_id uuid, p_address_id uuid) IS 'Atomically deletes a customer-owned saved address and automatically reassigns the default address when necessary. Backend execution only.';


--
-- Name: discover_pending_checkouts(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.discover_pending_checkouts(p_limit integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_result JSONB;

    v_now TIMESTAMPTZ := clock_timestamp();

BEGIN

    IF p_limit IS NULL

        OR p_limit NOT BETWEEN 1 AND 100

    THEN

        RAISE EXCEPTION 'INVALID_DISCOVERY_LIMIT'
            USING ERRCODE = '22023';

    END IF;


    SELECT COALESCE(

        jsonb_agg(

            jsonb_build_object(

                'checkoutId', candidate.id,

                'userId', candidate.user_id,

                'status', candidate.status,

                'workflowStage',
                    candidate.workflow_stage,

                'paymentStatus',
                    candidate.payment_status,

                'inventoryStatus',
                    candidate.inventory_status,

                'attemptCount',
                    candidate.attempt_count,

                'recoveryCount',
                    candidate.recovery_count,

                'version', candidate.version,

                'nextAttemptAt',
                    candidate.next_attempt_at,

                'createdAt', candidate.created_at

            )

            ORDER BY

                candidate.created_at,

                candidate.id

        ),

        '[]'::JSONB

    )

    INTO v_result

    FROM (

        SELECT *

        FROM public.checkout_transactions

        WHERE status IN (

            'processing',

            'recovering',

            'reconciliation_required'

        )

        AND customer_action_required = FALSE

        AND (

            lease_token IS NULL

            OR lease_expires_at <= v_now

        )

        AND (

            next_attempt_at IS NULL

            OR next_attempt_at <= v_now

        )

        ORDER BY created_at, id

        LIMIT p_limit

    ) AS candidate;


    RETURN jsonb_build_object(

        'success', TRUE,

        'count', jsonb_array_length(v_result),

        'checkouts', v_result,

        'discoveredAt', v_now,

        'requiresLeaseAcquisition', TRUE

    );

END;

$$;


--
-- Name: FUNCTION discover_pending_checkouts(p_limit integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.discover_pending_checkouts(p_limit integer) IS 'Discovers eligible checkout candidates without claiming execution ownership.';


--
-- Name: enforce_recovery_order_authorization(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_recovery_order_authorization() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_incident public.recovery_incidents%ROWTYPE;

    v_guardian JSONB;

    v_now TIMESTAMPTZ;

    v_evidence_count BIGINT;

BEGIN

    -- ==============================================
    -- 1. LOCK AUTHORITATIVE CHECKOUT
    -- ==============================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = NEW.checkout_id

      AND user_id = NEW.user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Order checkout identity mismatch.'

            USING ERRCODE = '23514';

    END IF;


    -- ==============================================
    -- 2. VERIFY ORDER AND CHECKOUT IDENTITY
    -- ==============================================

    IF NEW.recovery_id

        IS DISTINCT FROM v_checkout.recovery_id

    THEN

        RAISE EXCEPTION

            'Order recovery identity mismatch.'

            USING ERRCODE = '23514';

    END IF;


    IF NEW.total_minor

        IS DISTINCT FROM v_checkout.authoritative_total_minor

       OR NEW.currency

        IS DISTINCT FROM v_checkout.currency

    THEN

        RAISE EXCEPTION

            'Order financial identity mismatch.'

            USING ERRCODE = '23514';

    END IF;


    -- ==============================================
    -- 3. ALLOW NORMAL CHECKOUT
    -- ==============================================

    IF v_checkout.recovery_id IS NULL

    THEN

        IF v_checkout.status <> 'processing'

           OR v_checkout.recovery_count <> 0

           OR v_checkout.workflow_stage
                <> 'payment_confirmed'

           OR EXISTS (

                SELECT 1

                FROM public.chaos_injections

                WHERE checkout_id = v_checkout.id

                  AND status = 'triggered'

           )

           OR EXISTS (

                SELECT 1

                FROM public.recovery_incidents

                WHERE checkout_id = v_checkout.id

           )

        THEN

            RAISE EXCEPTION

                'Recovery authorization is required.'

                USING ERRCODE = '55000';

        END IF;


        RETURN NEW;

    END IF;


    -- ==============================================
    -- 4. LOCK RECOVERY INCIDENT
    -- ==============================================

    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = v_checkout.recovery_id

      AND checkout_id = v_checkout.id

      AND user_id = NEW.user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident authorization missing.'

            USING ERRCODE = '55000';

    END IF;


    v_now := clock_timestamp();


    -- ==============================================
    -- 5. VERIFY CHECKOUT EXECUTION CONTEXT
    -- ==============================================

    IF v_checkout.lease_token IS NULL

       OR v_checkout.lease_expires_at IS NULL

       OR v_checkout.lease_expires_at <= v_now

       OR v_checkout.customer_action_required

       OR v_checkout.status NOT IN (

           'processing',

           'recovering',

           'reconciliation_required'

       )

       OR v_checkout.workflow_stage
            <> 'payment_confirmed'

       OR v_checkout.payment_status <> 'paid'

       OR v_checkout.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION

            'Recovery checkout execution context invalid.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 6. VERIFY INCIDENT AUTHORIZATION
    -- ==============================================

    IF v_incident.status <> 'recovering'

       OR v_incident.recovery_stage <> 'execution'

       OR v_incident.guardian_decision <> 'approved'

       OR v_incident.proposed_action

            IS DISTINCT FROM 'complete_missing_order'

       OR v_incident.manual_review_required

       OR v_incident.customer_action_required

       OR v_incident.is_simulated IS NOT TRUE

       OR v_incident.real_money_moved IS NOT FALSE

       OR v_incident.payment_id

            IS DISTINCT FROM v_checkout.payment_id

       OR v_incident.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION

            'Recovery execution has not been authorized.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 7. VERIFY GUARDIAN DECISION
    -- ==============================================

    v_guardian := v_incident.guardian_result;


    IF v_guardian -> 'approved'

            IS DISTINCT FROM 'true'::JSONB

       OR v_guardian ->> 'action'

            IS DISTINCT FROM 'complete_missing_order'

       OR v_guardian ->> 'policyVersion'

            IS DISTINCT FROM 'guardian-v1'

       OR v_guardian ->> 'recoveryId'

            IS DISTINCT FROM v_incident.id::TEXT

       OR v_guardian ->> 'checkoutId'

            IS DISTINCT FROM v_checkout.id::TEXT

       OR v_guardian ->> 'checkoutVersion'

            IS DISTINCT FROM v_checkout.version::TEXT

       OR v_guardian ->> 'incidentVersion'

            IS DISTINCT FROM v_incident.version::TEXT

       OR v_guardian ->> 'attemptNumber'

            IS DISTINCT FROM v_incident.attempt_count::TEXT

       OR v_guardian -> 'newChargeAllowed'

            IS DISTINCT FROM 'false'::JSONB

       OR v_guardian -> 'isSimulated'

            IS DISTINCT FROM 'true'::JSONB

       OR v_guardian -> 'realMoneyMoved'

            IS DISTINCT FROM 'false'::JSONB

    THEN

        RAISE EXCEPTION

            'Guardian authorization evidence invalid.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 8. VERIFY AUTHORIZATION EXPIRATION
    -- ==============================================

    IF v_guardian ->> 'expiresAt' IS NULL

       OR (v_guardian ->> 'expiresAt')::TIMESTAMPTZ

            IS DISTINCT FROM v_checkout.lease_expires_at

       OR (v_guardian ->> 'expiresAt')::TIMESTAMPTZ

            <= v_now

    THEN

        RAISE EXCEPTION

            'Guardian authorization has expired.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 9. VERIFY ALL MANDATORY SAFETY CHECKS
    -- ==============================================

    IF jsonb_typeof(v_guardian -> 'checks')

        IS DISTINCT FROM 'object'

    THEN

        RAISE EXCEPTION

            'Guardian safety checks missing.'

            USING ERRCODE = '55000';

    END IF;


    IF EXISTS (

        SELECT 1

        FROM unnest(ARRAY[

            'supportedAction',

            'supportedIncident',

            'simulationPassed',

            'simulatedOnly',

            'checkoutEligible',

            'paymentVerified',

            'paymentOperationVerified',

            'paymentEventVerified',

            'noExistingOrder',

            'inventoryReservationsVerified'

        ]) AS required_check(check_name)

        WHERE

            (v_guardian -> 'checks')

                -> required_check.check_name

            IS DISTINCT FROM 'true'::JSONB

    )

    THEN

        RAISE EXCEPTION

            'Mandatory guardian safety check failed.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 10. VERIFY PERSISTENT GUARDIAN EVIDENCE
    -- ==============================================

    SELECT COUNT(*)

    INTO v_evidence_count

    FROM public.recovery_evidence

    WHERE recovery_id = v_incident.id

      AND user_id = NEW.user_id

      AND attempt_number = v_incident.attempt_count

      AND evidence_type = 'guardian_decision'

      AND evidence_source = 'safety_guardian'

      AND evidence_payload = v_guardian

      AND is_simulated IS TRUE

      AND evidence_hash = encode(

          sha256(

              convert_to(

                  evidence_payload::TEXT,

                  'UTF8'

              )

          ),

          'hex'

      );


    IF v_evidence_count <> 1

    THEN

        RAISE EXCEPTION

            'Persistent guardian evidence invalid.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 11. FINAL AUTHORIZATION
    -- ==============================================

    IF v_checkout.lease_expires_at <= clock_timestamp()

    THEN

        RAISE EXCEPTION

            'Recovery authorization expired.'

            USING ERRCODE = '55000';

    END IF;


    RETURN NEW;

END;

$$;


--
-- Name: FUNCTION enforce_recovery_order_authorization(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.enforce_recovery_order_authorization() IS 'Prevents recovery order creation without current
deterministic guardian approval, matching transaction
versions and persistent hashed authorization evidence.';


--
-- Name: evaluate_recovery_guardian(uuid, uuid, bigint, uuid, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_checkout_id UUID;

    v_payment_found BOOLEAN := FALSE;

    v_order_count BIGINT;

    v_reservation_count BIGINT;

    v_invalid_reservation_count BIGINT;

    v_expected_item_count BIGINT;

    v_matching_item_count BIGINT;

    v_operation_count BIGINT;

    v_event_count BIGINT;

    v_sequence BIGINT;

    v_event_id UUID;

    v_checks JSONB;

    v_result JSONB;

    v_approved BOOLEAN;

    v_now TIMESTAMPTZ;

BEGIN

    -- ==============================================
    -- 1. VALIDATE REQUEST
    -- ==============================================

    IF p_recovery_id IS NULL

       OR p_user_id IS NULL

       OR p_expected_version IS NULL

       OR p_expected_version < 1

       OR p_expected_checkout_version IS NULL

       OR p_expected_checkout_version < 1

       OR p_checkout_lease_token IS NULL

    THEN

        RAISE EXCEPTION

            'Invalid guardian request.'

            USING ERRCODE = '22023';

    END IF;


    SELECT checkout_id

    INTO v_checkout_id

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ==============================================
    -- 2. LOCK AUTHORITATIVE RECORDS
    -- ==============================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = v_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Checkout not found.'

            USING ERRCODE = 'P0002';

    END IF;


    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    -- ==============================================
    -- 3. VERIFY LEASE AND VERSION
    -- ==============================================

    IF v_checkout.recovery_id

        IS DISTINCT FROM p_recovery_id

       OR v_checkout.version

        IS DISTINCT FROM p_expected_checkout_version

       OR v_incident.version

        IS DISTINCT FROM p_expected_version

       OR v_checkout.lease_token

        IS DISTINCT FROM p_checkout_lease_token

       OR v_checkout.lease_expires_at IS NULL

       OR v_checkout.lease_expires_at <= v_now

    THEN

        RAISE EXCEPTION

            'Guardian execution context is stale.'

            USING ERRCODE = '40001';

    END IF;


    IF v_incident.status <> 'awaiting_approval'

       OR v_incident.recovery_stage <> 'guardian'

       OR v_incident.guardian_decision <> 'pending'

       OR v_incident.attempt_count < 1

       OR v_incident.attempt_count >

            v_incident.max_attempts

    THEN

        RAISE EXCEPTION

            'Incident is not eligible for guardian evaluation.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 4. VERIFY PAYMENT EVIDENCE
    -- ==============================================

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE id = v_checkout.payment_id

      AND checkout_id = v_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    v_payment_found := FOUND;


    SELECT COUNT(*)

    INTO v_operation_count

    FROM public.payment_operations

    WHERE payment_id = v_checkout.payment_id

      AND checkout_id = v_checkout_id

      AND user_id = p_user_id

      AND operation = 'capture'

      AND result_payload -> 'success' = 'true'::JSONB

      AND result_payload -> 'isSimulated' = 'true'::JSONB

      AND result_payload -> 'realMoneyMoved' = 'false'::JSONB

      AND result_payload ->> 'paymentStatus' = 'paid'

      AND result_payload ->> 'paymentId' =

            v_checkout.payment_id::TEXT

      AND result_payload ->> 'checkoutId' =

            v_checkout_id::TEXT

      AND result_payload ->> 'amountMinor' =

            v_checkout.authoritative_total_minor::TEXT;


    SELECT COUNT(*)

    INTO v_event_count

    FROM public.payment_events

    WHERE payment_id = v_checkout.payment_id

      AND checkout_id = v_checkout_id

      AND user_id = p_user_id

      AND event_type = 'payment_succeeded'

      AND current_status = 'paid'

      AND amount_minor =

            v_checkout.authoritative_total_minor

      AND currency = v_checkout.currency;


    -- ==============================================
    -- 5. VERIFY NO EXISTING ORDER
    -- ==============================================

    SELECT COUNT(*)

    INTO v_order_count

    FROM public.orders

    WHERE checkout_id = v_checkout_id;


    -- ==============================================
    -- 6. LOCK AND VERIFY INVENTORY RESERVATIONS
    -- ==============================================

    PERFORM 1

    FROM public.inventory_reservations

    WHERE checkout_id = v_checkout_id

    ORDER BY product_id

    FOR UPDATE;


    v_now := clock_timestamp();


    SELECT

        COUNT(*),

        COUNT(*) FILTER (

            WHERE user_id IS DISTINCT FROM p_user_id

               OR status <> 'reserved'

               OR expires_at IS NULL

               OR expires_at <= v_now

        )

    INTO

        v_reservation_count,

        v_invalid_reservation_count

    FROM public.inventory_reservations

    WHERE checkout_id = v_checkout_id;


    v_expected_item_count := 0;

    v_matching_item_count := 0;


    IF jsonb_typeof(

        v_checkout.request_payload -> 'items'

    ) = 'array'

    THEN

        v_expected_item_count := jsonb_array_length(

            v_checkout.request_payload -> 'items'

        );


        SELECT COUNT(DISTINCT r.product_id)

        INTO v_matching_item_count

        FROM public.inventory_reservations r

        JOIN LATERAL jsonb_array_elements(

            v_checkout.request_payload -> 'items'

        ) AS item(value)

        ON item.value ->> 'productId' = r.product_id

        AND item.value ->> 'quantity' = r.quantity::TEXT

        WHERE r.checkout_id = v_checkout_id

          AND r.user_id = p_user_id

          AND r.status = 'reserved'

          AND r.expires_at > v_now;

    END IF;


    -- ==============================================
    -- 7. RECHECK LEASE AFTER LOCK ACQUISITION
    -- ==============================================

    IF v_checkout.lease_expires_at <= v_now

    THEN

        RAISE EXCEPTION

            'Checkout lease expired during evaluation.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 8. DETERMINISTIC SAFETY CHECKS
    -- ==============================================

    v_checks := jsonb_build_object(

        'supportedAction',

            COALESCE(

                v_incident.recovery_plan ->> 'action'

                    = 'complete_missing_order',

                FALSE

            ),

        'supportedIncident',

            v_incident.incident_type

                = 'payment_success_order_missing',

        'simulationPassed',

            COALESCE(

                v_incident.simulation_result -> 'passed'

                    = 'true'::JSONB,

                FALSE

            ),

        'simulatedOnly',

            v_incident.is_simulated IS TRUE

            AND v_incident.real_money_moved IS FALSE

            AND v_payment_found

            AND v_payment.is_simulated IS TRUE

            AND v_payment.provider = 'autoheal_simulator',

        'checkoutEligible',

            v_checkout.status IN (

                'processing',

                'recovering',

                'reconciliation_required'

            )

            AND v_checkout.workflow_stage =

                'payment_confirmed'

            AND v_checkout.payment_status = 'paid'

            AND v_checkout.inventory_status = 'reserved'

            AND v_checkout.customer_action_required

                IS FALSE,

        'paymentVerified',

            v_payment_found

            AND v_payment.status = 'paid'

            AND v_payment.paid_at IS NOT NULL

            AND NULLIF(

                btrim(v_payment.provider_transaction_id),

                ''

            ) IS NOT NULL

            AND v_payment.refunded_amount_minor = 0

            AND v_payment.method = v_checkout.payment_method

            AND v_payment.method <> 'cash_on_delivery'

            AND v_payment.currency = v_checkout.currency

            AND v_payment.amount_minor =

                v_checkout.authoritative_total_minor

            AND v_checkout.authoritative_total_minor =

                v_checkout.expected_total_minor

            AND v_incident.payment_id = v_payment.id,

        'paymentOperationVerified',

            v_operation_count = 1,

        'paymentEventVerified',

            v_event_count = 1,

        'noExistingOrder',

            v_order_count = 0

            AND v_checkout.order_id IS NULL

            AND v_incident.order_id IS NULL

            AND v_payment.order_id IS NULL,

        'inventoryReservationsVerified',

            v_expected_item_count BETWEEN 1 AND 50

            AND v_reservation_count = v_expected_item_count

            AND v_matching_item_count = v_expected_item_count

            AND v_invalid_reservation_count = 0

    );


    -- Every check must explicitly be true.
    -- NULL and FALSE both cause rejection.

    SELECT NOT EXISTS (

        SELECT 1

        FROM jsonb_each(v_checks) AS check_result

        WHERE check_result.value

            IS DISTINCT FROM 'true'::JSONB

    )

    INTO v_approved;


    -- ==============================================
    -- 9. BUILD GUARDIAN DECISION
    -- ==============================================

    v_result := jsonb_build_object(

        'approved', v_approved,

        'action', 'complete_missing_order',

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'checkoutVersion', v_checkout.version,

        'incidentVersion', v_incident.version + 1,

        'attemptNumber', v_incident.attempt_count,

        'checks', v_checks,

        'policyVersion', 'guardian-v1',

        'evaluatedAt', v_now,

        'expiresAt', v_checkout.lease_expires_at,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE,

        'newChargeAllowed', FALSE

    );


    -- ==============================================
    -- 10. PERSIST GUARDIAN DECISION
    -- ==============================================

    UPDATE public.recovery_incidents

    SET

        guardian_decision = CASE

            WHEN v_approved THEN 'approved'

            ELSE 'rejected'

        END,

        proposed_action = CASE

            WHEN v_approved THEN 'complete_missing_order'

            ELSE 'escalate_manual_review'

        END,

        guardian_result = v_result,

        status = CASE

            WHEN v_approved THEN 'recovering'

            ELSE 'manual_review'

        END,

        recovery_stage = CASE

            WHEN v_approved THEN 'execution'

            ELSE 'escalation'

        END,

        manual_review_required = NOT v_approved,

        next_attempt_at = NULL,

        version = version + 1

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    RETURNING *

    INTO v_incident;


    -- ==============================================
    -- 11. RECORD GUARDIAN AUDIT EVENT
    -- ==============================================

    SELECT COALESCE(MAX(sequence_number), 0) + 1

    INTO v_sequence

    FROM public.recovery_events

    WHERE recovery_id = p_recovery_id;


    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':guardian:' ||

            v_incident.version::TEXT,

        CASE

            WHEN v_approved THEN 'guardian_approved'

            ELSE 'guardian_rejected'

        END,

        'guardian',

        'safety_guardian',

        CASE

            WHEN v_approved THEN 'success'

            ELSE 'warning'

        END,

        CASE

            WHEN v_approved THEN 'Recovery safety checks passed'

            ELSE 'Recovery requires manual review'

        END,

        CASE

            WHEN v_approved THEN

                'The proposed recovery passed deterministic safety checks.'

            ELSE

                'Automatic recovery was blocked by safety checks.'

        END,

        TRUE,

        v_incident.attempt_count,

        jsonb_build_object(

            'approved', v_approved,

            'policyVersion', 'guardian-v1'

        ),

        TRUE

    )

    RETURNING id

    INTO v_event_id;


    -- ==============================================
    -- 12. STORE HASHED GUARDIAN EVIDENCE
    -- ==============================================

    INSERT INTO public.recovery_evidence (

        recovery_id,
        user_id,
        event_id,
        correlation_id,
        idempotency_key,
        evidence_type,
        evidence_source,
        attempt_number,
        evidence_payload,
        evidence_hash,
        schema_version,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_event_id,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':guardian-evidence:' ||

            v_incident.version::TEXT,

        'guardian_decision',

        'safety_guardian',

        v_incident.attempt_count,

        v_result,

        encode(

            sha256(

                convert_to(v_result::TEXT, 'UTF8')

            ),

            'hex'

        ),

        1,

        TRUE

    );


    -- ==============================================
    -- 13. RETURN GUARDIAN DECISION
    -- ==============================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'approved', v_approved,

        'guardianDecision', v_incident.guardian_decision,

        'status', v_incident.status,

        'recoveryStage', v_incident.recovery_stage,

        'version', v_incident.version,

        'checkoutVersion', v_checkout.version,

        'guardianResult', v_result,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: FUNCTION evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint) IS 'Deterministic safety evaluation for simulated missing
order recovery. Records approval or rejection and
hashed evidence without executing an order or payment.';


--
-- Name: execute_inventory_batch(text, uuid, uuid, jsonb, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.execute_inventory_batch(p_operation text, p_checkout_id uuid, p_user_id uuid, p_items jsonb, p_idempotency_key text, p_correlation_id text, p_reason text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_item JSONB;
    v_items JSONB;

    v_product_id TEXT;
    v_quantity INTEGER;

    v_item_key TEXT;
    v_item_result JSONB;

    v_results JSONB := '[]'::jsonb;

    v_item_count INTEGER;
    v_total_quantity INTEGER := 0;
    v_replayed_count INTEGER := 0;

    v_existing_count INTEGER;
    v_request JSONB;
    v_existing_request JSONB;

    v_reason TEXT;

BEGIN

    -- ============================================
    -- 1. VALIDATE BATCH REQUEST
    -- ============================================

    IF p_operation IS NULL
        OR p_operation NOT IN (
            'reserve',
            'release',
            'consume',
            'expire'
        )
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_OPERATION'
            USING ERRCODE = '22023';
    END IF;

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_checkout_id =
            '00000000-0000-0000-0000-000000000000'::uuid
        OR p_user_id =
            '00000000-0000-0000-0000-000000000000'::uuid
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_OWNER'
            USING ERRCODE = '22023';
    END IF;

    IF p_idempotency_key IS NULL
        OR char_length(p_idempotency_key)
            NOT BETWEEN 1 AND 128
        OR p_idempotency_key
            <> btrim(p_idempotency_key)
        OR p_idempotency_key ~ '[[:cntrl:]]'
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_IDEMPOTENCY_KEY'
            USING ERRCODE = '22023';
    END IF;

    IF p_correlation_id IS NULL
        OR char_length(p_correlation_id)
            NOT BETWEEN 1 AND 200
        OR p_correlation_id
            <> btrim(p_correlation_id)
        OR p_correlation_id ~ '[[:cntrl:]]'
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_CORRELATION_ID'
            USING ERRCODE = '22023';
    END IF;

    v_reason := NULLIF(btrim(p_reason), '');

    IF v_reason IS NOT NULL
        AND char_length(v_reason) > 500
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_REASON'
            USING ERRCODE = '22023';
    END IF;

    IF p_operation = 'release'
        AND v_reason IS NULL
    THEN
        RAISE EXCEPTION 'RELEASE_REASON_REQUIRED'
            USING ERRCODE = '22023';
    END IF;

    -- ============================================
    -- 2. VALIDATE SHOPPING CART
    -- ============================================

    IF p_items IS NULL
        OR jsonb_typeof(p_items)
            IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'INVALID_BATCH_ITEMS'
            USING ERRCODE = '22023';
    END IF;

    v_item_count := jsonb_array_length(p_items);

    IF v_item_count NOT BETWEEN 1 AND 50 THEN
        RAISE EXCEPTION 'INVALID_BATCH_SIZE'
            USING ERRCODE = '22023';
    END IF;

    FOR v_item IN

        SELECT value
        FROM jsonb_array_elements(p_items)

    LOOP

        IF jsonb_typeof(v_item)
            IS DISTINCT FROM 'object'
        THEN
            RAISE EXCEPTION 'INVALID_BATCH_ITEM'
                USING ERRCODE = '22023';
        END IF;

        IF NOT (
            v_item ? 'productId'
            AND v_item ? 'quantity'
        )
        OR (
            SELECT COUNT(*)
            FROM jsonb_object_keys(v_item)
        ) <> 2
        THEN
            RAISE EXCEPTION 'INVALID_BATCH_ITEM_FIELDS'
                USING ERRCODE = '22023';
        END IF;

        IF jsonb_typeof(v_item->'productId')
            IS DISTINCT FROM 'string'
        OR (v_item->>'productId')
            !~ '^[A-Za-z0-9_-]{1,128}$'
        THEN
            RAISE EXCEPTION 'INVALID_BATCH_PRODUCT_ID'
                USING ERRCODE = '22023';
        END IF;

        IF jsonb_typeof(v_item->'quantity')
            IS DISTINCT FROM 'number'
        OR (v_item->>'quantity')
            !~ '^[1-9][0-9]{0,4}$'
        THEN
            RAISE EXCEPTION 'INVALID_BATCH_QUANTITY'
                USING ERRCODE = '22023';
        END IF;

        v_quantity :=
            (v_item->>'quantity')::INTEGER;

        IF v_quantity NOT BETWEEN 1 AND 10000 THEN
            RAISE EXCEPTION 'INVALID_BATCH_QUANTITY'
                USING ERRCODE = '22023';
        END IF;

        v_total_quantity :=
            v_total_quantity + v_quantity;

    END LOOP;

    -- Duplicate product IDs are not allowed.

    IF (
        SELECT COUNT(
            DISTINCT value->>'productId'
        )
        FROM jsonb_array_elements(p_items)
    ) <> v_item_count
    THEN
        RAISE EXCEPTION 'DUPLICATE_BATCH_PRODUCT'
            USING ERRCODE = '22023';
    END IF;

    -- Normalize item ordering for deterministic
    -- locking and idempotency fingerprints.

    SELECT jsonb_agg(
        value
        ORDER BY (value->>'productId') COLLATE "C"
    )
    INTO v_items
    FROM jsonb_array_elements(p_items);

    v_request := jsonb_build_object(
        'operation', p_operation,
        'checkoutId', p_checkout_id,
        'userId', p_user_id,
        'items', v_items,
        'reason', v_reason
    );

    -- ============================================
    -- 3. BATCH IDEMPOTENCY LOCK
    -- ============================================

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'autoheal:inventory:batch:'
            || p_idempotency_key,
            0
        )
    );

    SELECT
        request,
        result
    INTO
        v_existing_request,
        v_item_result
    FROM public.inventory_batch_operations
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN

        IF v_existing_request
            IS DISTINCT FROM v_request
        THEN
            RAISE EXCEPTION 'BATCH_IDEMPOTENCY_CONFLICT'
                USING ERRCODE = '23505';
        END IF;

        RETURN v_item_result
            || jsonb_build_object('replayed', true);

    END IF;

    -- ============================================
    -- 4. LOCK CHECKOUT
    -- ============================================

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'autoheal:inventory:checkout:'
            || p_checkout_id::TEXT,
            0
        )
    );

    IF EXISTS (
        SELECT 1
        FROM public.inventory_reservations
        WHERE checkout_id = p_checkout_id
        AND user_id <> p_user_id
    ) THEN
        RAISE EXCEPTION 'CHECKOUT_OWNER_MISMATCH'
            USING ERRCODE = '42501';
    END IF;

    -- New batch reservations must begin with
    -- an unused checkout identifier.

    IF p_operation = 'reserve'
        AND EXISTS (
            SELECT 1
            FROM public.inventory_reservations
            WHERE checkout_id = p_checkout_id
        )
    THEN
        RAISE EXCEPTION 'CHECKOUT_ALREADY_RESERVED'
            USING ERRCODE = '23505';
    END IF;

    -- Finalization must cover the entire active cart.

    IF p_operation <> 'reserve' THEN

        SELECT COUNT(*)
        INTO v_existing_count
        FROM public.inventory_reservations
        WHERE checkout_id = p_checkout_id
        AND user_id = p_user_id
        AND status = 'reserved';

        IF v_existing_count <> v_item_count THEN
            RAISE EXCEPTION 'BATCH_RESERVATION_COUNT_MISMATCH'
                USING ERRCODE = '23514';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM jsonb_array_elements(v_items) item
            WHERE NOT EXISTS (
                SELECT 1
                FROM public.inventory_reservations r
                WHERE r.checkout_id = p_checkout_id
                AND r.user_id = p_user_id
                AND r.product_id = item->>'productId'
                AND r.quantity =
                    (item->>'quantity')::INTEGER
                AND r.status = 'reserved'
            )
        ) THEN
            RAISE EXCEPTION 'BATCH_RESERVATION_ITEM_MISMATCH'
                USING ERRCODE = '23514';
        END IF;

    END IF;

    -- ============================================
    -- 5. EXECUTE ALL INVENTORY OPERATIONS
    -- ============================================

    FOR v_item IN

        SELECT value
        FROM jsonb_array_elements(v_items)

    LOOP

        v_product_id := v_item->>'productId';

        v_quantity :=
            (v_item->>'quantity')::INTEGER;

        -- Fixed-length deterministic item key.

        v_item_key :=
            'batch-item:' ||
            encode(
                sha256(
                    convert_to(
                        jsonb_build_array(
                            p_idempotency_key,
                            v_product_id
                        )::TEXT,
                        'UTF8'
                    )
                ),
                'hex'
            );

        v_item_result :=
            public.execute_inventory_operation(
                p_operation,
                p_checkout_id,
                p_user_id,
                v_product_id,
                v_quantity,
                v_item_key,
                p_correlation_id,
                v_reason
            );

        IF (v_item_result->>'success')::BOOLEAN
            IS DISTINCT FROM true
        THEN
            RAISE EXCEPTION 'BATCH_ITEM_OPERATION_FAILED'
                USING ERRCODE = '23514';
        END IF;

        IF (v_item_result->>'replayed')::BOOLEAN
            IS TRUE
        THEN
            v_replayed_count :=
                v_replayed_count + 1;
        END IF;

        v_results :=
            v_results || jsonb_build_array(
                v_item_result
            );

    END LOOP;

    -- A new batch must never adopt previously
    -- executed individual operations.

    IF v_replayed_count <> 0 THEN
        RAISE EXCEPTION 'UNEXPECTED_BATCH_ITEM_REPLAY'
            USING ERRCODE = '23514';
    END IF;

    -- ============================================
    -- 6. STORE COMPLETE BATCH RESULT
    -- ============================================

    v_item_result := jsonb_build_object(
        'success', true,
        'operation', p_operation,
        'checkoutId', p_checkout_id,
        'userId', p_user_id,
        'itemCount', v_item_count,
        'totalQuantity', v_total_quantity,
        'items', v_results,
        'idempotencyKey', p_idempotency_key,
        'correlationId', p_correlation_id,
        'processedAt', clock_timestamp(),
        'replayed', false
    );

    INSERT INTO public.inventory_batch_operations (
        idempotency_key,
        checkout_id,
        user_id,
        operation,
        correlation_id,
        request,
        result
    )
    VALUES (
        p_idempotency_key,
        p_checkout_id,
        p_user_id,
        p_operation,
        p_correlation_id,
        v_request,
        v_item_result
    );

    RETURN v_item_result;

END;

$_$;


--
-- Name: FUNCTION execute_inventory_batch(p_operation text, p_checkout_id uuid, p_user_id uuid, p_items jsonb, p_idempotency_key text, p_correlation_id text, p_reason text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.execute_inventory_batch(p_operation text, p_checkout_id uuid, p_user_id uuid, p_items jsonb, p_idempotency_key text, p_correlation_id text, p_reason text) IS 'Atomic multi-product inventory transactions with deterministic ordering and batch-level idempotency.';


--
-- Name: execute_inventory_operation(text, uuid, uuid, text, integer, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.execute_inventory_operation(p_operation text, p_checkout_id uuid, p_user_id uuid, p_product_id text, p_quantity integer, p_idempotency_key text, p_correlation_id text, p_reason text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_inventory public.inventory%ROWTYPE;
    v_reservation public.inventory_reservations%ROWTYPE;
    v_movement public.inventory_movements%ROWTYPE;

    v_stock_delta INTEGER := 0;
    v_reserved_delta INTEGER := 0;

    v_stock_before INTEGER;
    v_reserved_before INTEGER;

    v_movement_type TEXT;
    v_product_status TEXT;

    v_request JSONB;
    v_result JSONB;

    v_now TIMESTAMPTZ;
    v_reason TEXT;

BEGIN

    -- ============================================
    -- 1. INPUT VALIDATION
    -- ============================================

    IF p_operation IS NULL
        OR p_operation NOT IN (
            'reserve',
            'release',
            'consume',
            'expire'
        )
    THEN
        RAISE EXCEPTION 'INVALID_INVENTORY_OPERATION'
            USING ERRCODE = '22023';
    END IF;

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_checkout_id =
            '00000000-0000-0000-0000-000000000000'::uuid
        OR p_user_id =
            '00000000-0000-0000-0000-000000000000'::uuid
    THEN
        RAISE EXCEPTION 'INVALID_INVENTORY_OWNER'
            USING ERRCODE = '22023';
    END IF;

    IF p_product_id IS NULL
        OR p_product_id !~ '^[A-Za-z0-9_-]{1,128}$'
    THEN
        RAISE EXCEPTION 'INVALID_PRODUCT_ID'
            USING ERRCODE = '22023';
    END IF;

    IF p_quantity IS NULL
        OR p_quantity < 1
        OR p_quantity > 10000
    THEN
        RAISE EXCEPTION 'INVALID_INVENTORY_QUANTITY'
            USING ERRCODE = '22023';
    END IF;

    IF p_idempotency_key IS NULL
        OR char_length(p_idempotency_key)
            NOT BETWEEN 1 AND 200
        OR p_idempotency_key <> btrim(p_idempotency_key)
        OR p_idempotency_key ~ '[[:cntrl:]]'
    THEN
        RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY'
            USING ERRCODE = '22023';
    END IF;

    IF p_correlation_id IS NULL
        OR char_length(p_correlation_id)
            NOT BETWEEN 1 AND 200
        OR p_correlation_id <> btrim(p_correlation_id)
        OR p_correlation_id ~ '[[:cntrl:]]'
    THEN
        RAISE EXCEPTION 'INVALID_CORRELATION_ID'
            USING ERRCODE = '22023';
    END IF;

    v_reason := NULLIF(btrim(p_reason), '');

    IF v_reason IS NOT NULL
        AND char_length(v_reason) > 500
    THEN
        RAISE EXCEPTION 'INVALID_OPERATION_REASON'
            USING ERRCODE = '22023';
    END IF;

    IF p_operation = 'release'
        AND v_reason IS NULL
    THEN
        RAISE EXCEPTION 'RELEASE_REASON_REQUIRED'
            USING ERRCODE = '22023';
    END IF;

    -- ============================================
    -- 2. REQUEST FINGERPRINT
    -- ============================================

    v_request := jsonb_build_object(
        'operation', p_operation,
        'checkoutId', p_checkout_id,
        'userId', p_user_id,
        'productId', p_product_id,
        'quantity', p_quantity,
        'reason', v_reason
    );

    -- Serialize retries using the same key.

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'autoheal:inventory:key:' || p_idempotency_key,
            0
        )
    );

    -- ============================================
    -- 3. IDEMPOTENCY REPLAY
    -- ============================================

    SELECT *
    INTO v_movement
    FROM public.inventory_movements
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN

        IF v_movement.metadata -> 'request'
            IS DISTINCT FROM v_request
        THEN
            RAISE EXCEPTION 'IDEMPOTENCY_KEY_CONFLICT'
                USING ERRCODE = '23505';
        END IF;

        IF jsonb_typeof(
            v_movement.metadata -> 'result'
        ) IS DISTINCT FROM 'object'
        THEN
            RAISE EXCEPTION 'INVALID_REPLAY_RECORD'
                USING ERRCODE = '23514';
        END IF;

        RETURN
            (v_movement.metadata -> 'result')
            || jsonb_build_object('replayed', true);

    END IF;

    -- ============================================
    -- 4. CHECKOUT OWNERSHIP LOCK
    -- ============================================

    PERFORM pg_advisory_xact_lock(
        hashtextextended(
            'autoheal:inventory:checkout:'
            || p_checkout_id::TEXT,
            0
        )
    );

    IF EXISTS (
        SELECT 1
        FROM public.inventory_reservations
        WHERE checkout_id = p_checkout_id
        AND user_id <> p_user_id
    ) THEN
        RAISE EXCEPTION 'CHECKOUT_OWNER_MISMATCH'
            USING ERRCODE = '42501';
    END IF;

    -- Only active customers can reserve new stock.
    -- Existing reservations may still be released
    -- if the customer becomes inactive.

    IF p_operation = 'reserve' THEN

        PERFORM 1
        FROM public.profiles
        WHERE id = p_user_id
        AND role = 'customer'
        AND status = 'active'
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'CUSTOMER_NOT_ELIGIBLE'
                USING ERRCODE = '42501';
        END IF;

    END IF;

    -- ============================================
    -- 5. LOCK INVENTORY ROW
    -- ============================================

    SELECT *
    INTO v_inventory
    FROM public.inventory
    WHERE product_id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'INVENTORY_NOT_FOUND'
            USING ERRCODE = 'P0002';
    END IF;

    v_stock_before := v_inventory.stock_quantity;
    v_reserved_before := v_inventory.reserved_quantity;

    -- Lock the existing checkout reservation.

    SELECT *
    INTO v_reservation
    FROM public.inventory_reservations
    WHERE checkout_id = p_checkout_id
    AND product_id = p_product_id
    FOR UPDATE;

    v_now := clock_timestamp();

    -- ============================================
    -- 6. RESERVE STOCK
    -- ============================================

    IF p_operation = 'reserve' THEN

        IF v_reservation.id IS NOT NULL THEN
            RAISE EXCEPTION 'RESERVATION_ALREADY_EXISTS'
                USING ERRCODE = '23505';
        END IF;

        SELECT status
        INTO v_product_status
        FROM public.products
        WHERE id = p_product_id
        FOR SHARE;

        IF v_product_status IS DISTINCT FROM 'active' THEN
            RAISE EXCEPTION 'PRODUCT_NOT_AVAILABLE'
                USING ERRCODE = '23514';
        END IF;

        IF v_inventory.available_quantity < p_quantity THEN
            RAISE EXCEPTION 'INSUFFICIENT_AVAILABLE_STOCK'
                USING ERRCODE = '23514';
        END IF;

        INSERT INTO public.inventory_reservations (
            checkout_id,
            user_id,
            product_id,
            quantity,
            status,
            reservation_key,
            correlation_id,
            expires_at
        )
        VALUES (
            p_checkout_id,
            p_user_id,
            p_product_id,
            p_quantity,
            'reserved',
            p_idempotency_key,
            p_correlation_id,
            v_now + INTERVAL '15 minutes'
        )
        RETURNING *
        INTO v_reservation;

        v_reserved_delta := p_quantity;
        v_movement_type := 'reservation';

    ELSE

        -- ========================================
        -- 7. VALIDATE EXISTING RESERVATION
        -- ========================================

        IF v_reservation.id IS NULL THEN
            RAISE EXCEPTION 'RESERVATION_NOT_FOUND'
                USING ERRCODE = 'P0002';
        END IF;

        IF v_reservation.user_id <> p_user_id THEN
            RAISE EXCEPTION 'RESERVATION_OWNER_MISMATCH'
                USING ERRCODE = '42501';
        END IF;

        IF v_reservation.quantity <> p_quantity THEN
            RAISE EXCEPTION 'RESERVATION_QUANTITY_MISMATCH'
                USING ERRCODE = '22023';
        END IF;

        IF v_reservation.status <> 'reserved' THEN
            RAISE EXCEPTION 'RESERVATION_ALREADY_FINALIZED'
                USING ERRCODE = '23505';
        END IF;

        IF v_inventory.reserved_quantity < p_quantity THEN
            RAISE EXCEPTION 'INVENTORY_RECONCILIATION_REQUIRED'
                USING ERRCODE = '23514';
        END IF;

        -- ========================================
        -- 8. CONSUME RESERVED STOCK
        -- ========================================

        IF p_operation = 'consume' THEN

            IF v_reservation.expires_at <= v_now THEN
                RAISE EXCEPTION 'RESERVATION_EXPIRED'
                    USING ERRCODE = '23514';
            END IF;

            IF v_inventory.stock_quantity < p_quantity THEN
                RAISE EXCEPTION 'INSUFFICIENT_PHYSICAL_STOCK'
                    USING ERRCODE = '23514';
            END IF;

            UPDATE public.inventory_reservations
            SET
                status = 'consumed',
                consumed_at = v_now
            WHERE id = v_reservation.id
            RETURNING *
            INTO v_reservation;

            v_stock_delta := -p_quantity;
            v_reserved_delta := -p_quantity;
            v_movement_type := 'sale';

        -- ========================================
        -- 9. RELEASE RESERVED STOCK
        -- ========================================

        ELSIF p_operation = 'release' THEN

            UPDATE public.inventory_reservations
            SET
                status = 'released',
                released_at = v_now,
                release_reason = v_reason
            WHERE id = v_reservation.id
            RETURNING *
            INTO v_reservation;

            v_reserved_delta := -p_quantity;
            v_movement_type := 'release';

        -- ========================================
        -- 10. EXPIRE RESERVATION
        -- ========================================

        ELSIF p_operation = 'expire' THEN

            IF v_reservation.expires_at > v_now THEN
                RAISE EXCEPTION 'RESERVATION_NOT_EXPIRED'
                    USING ERRCODE = '23514';
            END IF;

            UPDATE public.inventory_reservations
            SET
                status = 'expired',
                released_at = v_now,
                release_reason = COALESCE(
                    v_reason,
                    'Reservation expiration deadline reached'
                )
            WHERE id = v_reservation.id
            RETURNING *
            INTO v_reservation;

            v_reserved_delta := -p_quantity;
            v_movement_type := 'release';

        END IF;

    END IF;

    -- ============================================
    -- 11. ATOMIC INVENTORY UPDATE
    -- ============================================

    UPDATE public.inventory
    SET
        stock_quantity =
            stock_quantity + v_stock_delta,

        reserved_quantity =
            reserved_quantity + v_reserved_delta,

        version = version + 1

    WHERE product_id = p_product_id

    RETURNING *
    INTO v_inventory;

    -- ============================================
    -- 12. VERIFY RESERVATION CONSISTENCY
    -- ============================================

    IF v_inventory.reserved_quantity IS DISTINCT FROM (
        SELECT COALESCE(SUM(quantity), 0)
        FROM public.inventory_reservations
        WHERE product_id = p_product_id
        AND status = 'reserved'
    ) THEN
        RAISE EXCEPTION 'INVENTORY_RESERVATION_INCONSISTENCY'
            USING ERRCODE = '23514';
    END IF;

    -- ============================================
    -- 13. BUILD OPERATION RESULT
    -- ============================================

    v_result := jsonb_build_object(

        'success', true,
        'operation', p_operation,
        'checkoutId', p_checkout_id,
        'userId', p_user_id,
        'productId', p_product_id,
        'reservationId', v_reservation.id,
        'reservationStatus', v_reservation.status,
        'quantity', p_quantity,

        'stockBefore', v_stock_before,
        'stockAfter', v_inventory.stock_quantity,

        'reservedBefore', v_reserved_before,
        'reservedAfter', v_inventory.reserved_quantity,

        'availableQuantity',
            v_inventory.available_quantity,

        'inventoryVersion', v_inventory.version,
        'expiresAt', v_reservation.expires_at,

        'idempotencyKey', p_idempotency_key,
        'correlationId', p_correlation_id,

        'processedAt', v_now,
        'replayed', false

    );

    -- ============================================
    -- 14. IMMUTABLE MOVEMENT EVIDENCE
    -- ============================================

    INSERT INTO public.inventory_movements (

        product_id,
        movement_type,

        stock_delta,
        reserved_delta,

        stock_before,
        stock_after,

        reserved_before,
        reserved_after,

        reference_type,
        reference_id,

        correlation_id,
        idempotency_key,

        reason,
        metadata

    )
    VALUES (

        p_product_id,
        v_movement_type,

        v_stock_delta,
        v_reserved_delta,

        v_stock_before,
        v_inventory.stock_quantity,

        v_reserved_before,
        v_inventory.reserved_quantity,

        'checkout',
        p_checkout_id::TEXT,

        p_correlation_id,
        p_idempotency_key,

        COALESCE(
            v_reason,
            'Inventory operation: ' || p_operation
        ),

        jsonb_build_object(
            'request', v_request,
            'result', v_result,
            'reservationId', v_reservation.id,
            'userId', p_user_id,
            'engineVersion', '1.0.0'
        )

    );

    RETURN v_result;

END;

$_$;


--
-- Name: FUNCTION execute_inventory_operation(p_operation text, p_checkout_id uuid, p_user_id uuid, p_product_id text, p_quantity integer, p_idempotency_key text, p_correlation_id text, p_reason text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.execute_inventory_operation(p_operation text, p_checkout_id uuid, p_user_id uuid, p_product_id text, p_quantity integer, p_idempotency_key text, p_correlation_id text, p_reason text) IS 'Atomic checkout-owned inventory operations with locking, idempotency, lifecycle validation and movement evidence. Backend execution only.';


--
-- Name: expire_chaos_injections(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.expire_chaos_injections() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_count INTEGER;

BEGIN

    UPDATE public.chaos_injections

    SET status = 'expired'

    WHERE status = 'armed'

      AND expires_at <= clock_timestamp();


    GET DIAGNOSTICS v_count = ROW_COUNT;


    RETURN jsonb_build_object(

        'success', TRUE,

        'expiredCount', v_count

    );

END;

$$;


--
-- Name: generate_recovery_passport(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_recovery_passport(p_recovery_id uuid, p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET "TimeZone" TO 'UTC'
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;
    v_checkout public.checkout_transactions%ROWTYPE;
    v_payment public.payment_transactions%ROWTYPE;
    v_order public.orders%ROWTYPE;

    v_passport public.recovery_passports%ROWTYPE;

    v_checkout_id UUID;

    v_payment_count BIGINT;
    v_capture_count BIGINT;
    v_order_count BIGINT;

    v_guardian_count BIGINT;
    v_verification_count BIGINT;
    v_resolution_count BIGINT;

    v_reservation_count BIGINT;
    v_consumed_count BIGINT;

    v_timeline JSONB;
    v_evidence JSONB;
    v_execution JSONB;

    v_checks JSONB;
    v_verified_at TIMESTAMPTZ;

    v_required_checks TEXT[] := ARRAY[
        'checkoutCompleted',
        'singlePayment',
        'singleCapture',
        'paymentVerified',
        'singleOrder',
        'orderConfirmed',
        'paymentOrderLinked',
        'financialConsistency',
        'orderItemsVerified',
        'inventoryConsumed',
        'recoveryIdentityVerified',
        'guardianEvidenceVerified',
        'simulatedOnly'
    ];

BEGIN

    -- ========================================
    -- VALIDATE REQUEST
    -- ========================================

    IF p_recovery_id IS NULL
       OR p_user_id IS NULL
    THEN

        RAISE EXCEPTION
            'Invalid Passport generation request'
            USING ERRCODE = '22023';

    END IF;


    SELECT checkout_id
    INTO v_checkout_id
    FROM public.recovery_incidents
    WHERE id = p_recovery_id
      AND user_id = p_user_id;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Recovery incident not found'
            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- LOCK AUTHORITATIVE RECORDS
    -- SAME LOCK ORDER AS EXISTING VERIFIER
    -- ========================================

    SELECT *
    INTO v_checkout
    FROM public.checkout_transactions
    WHERE id = v_checkout_id
      AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Checkout identity mismatch';

    END IF;


    SELECT *
    INTO v_incident
    FROM public.recovery_incidents
    WHERE id = p_recovery_id
      AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Recovery incident identity mismatch';

    END IF;


    -- ========================================
    -- IDEMPOTENT PASSPORT REPLAY
    -- ========================================

    SELECT *
    INTO v_passport
    FROM public.recovery_passports
    WHERE recovery_id = p_recovery_id
      AND user_id = p_user_id;

    IF FOUND THEN

        IF v_passport.content_hash
           IS DISTINCT FROM
           public.calculate_passport_hash(
               to_jsonb(v_passport)
           )
        THEN

            RAISE EXCEPTION
                'Existing Passport integrity check failed';

        END IF;

        RETURN jsonb_build_object(
            'success', TRUE,
            'passportId', v_passport.id,
            'passportNumber',
                v_passport.passport_number,
            'recoveryId', p_recovery_id,
            'status', v_passport.status,
            'contentHash', v_passport.content_hash,
            'replayed', TRUE,
            'isSimulated', TRUE,
            'realMoneyMoved', FALSE
        );

    END IF;


    -- ========================================
    -- VERIFY INCIDENT ELIGIBILITY
    -- ========================================

    IF v_incident.status
            IS DISTINCT FROM 'resolved'

       OR v_incident.recovery_stage
            IS DISTINCT FROM 'completed'

       OR v_incident.verification_status
            IS DISTINCT FROM 'passed'

       OR v_incident.guardian_decision
            IS DISTINCT FROM 'approved'

       OR v_incident.proposed_action
            IS DISTINCT FROM 'complete_missing_order'

       OR v_incident.manual_review_required
            IS DISTINCT FROM FALSE

       OR v_incident.customer_action_required
            IS DISTINCT FROM FALSE

       OR v_incident.is_simulated
            IS DISTINCT FROM TRUE

       OR v_incident.real_money_moved
            IS DISTINCT FROM FALSE

       OR v_incident.resolved_at IS NULL

       OR v_incident.detected_at IS NULL

       OR v_incident.resolved_at <
            v_incident.detected_at

    THEN

        RAISE EXCEPTION
            'Recovery is not eligible for a verified Passport';

    END IF;


    -- ========================================
    -- VERIFY CHECKOUT COMPLETION
    -- ========================================

    IF v_checkout.status
            IS DISTINCT FROM 'completed'

       OR v_checkout.workflow_stage
            IS DISTINCT FROM 'completed'

       OR v_checkout.payment_status
            IS DISTINCT FROM 'paid'

       OR v_checkout.inventory_status
            IS DISTINCT FROM 'consumed'

       OR v_checkout.customer_action_required
            IS DISTINCT FROM FALSE

       OR v_checkout.recovery_id
            IS DISTINCT FROM p_recovery_id

       OR v_checkout.payment_id
            IS DISTINCT FROM v_incident.payment_id

       OR v_checkout.order_id
            IS DISTINCT FROM v_incident.order_id

       OR v_checkout.completed_at IS NULL

       OR v_checkout.lease_token IS NOT NULL

       OR v_checkout.currency
            IS DISTINCT FROM 'INR'

    THEN

        RAISE EXCEPTION
            'Checkout verification failed';

    END IF;


    -- ========================================
    -- VERIFY INDEPENDENT VERIFIER REPORT
    -- ========================================

    IF v_incident.verification_result -> 'passed'
            IS DISTINCT FROM 'true'::JSONB

       OR v_incident.verification_result
            ->> 'policyVersion'
            IS DISTINCT FROM 'verifier-v1'

       OR v_incident.verification_result
            ->> 'recoveryId'
            IS DISTINCT FROM p_recovery_id::TEXT

       OR v_incident.verification_result
            ->> 'checkoutId'
            IS DISTINCT FROM v_checkout.id::TEXT

       OR v_incident.verification_result
            ->> 'paymentId'
            IS DISTINCT FROM v_checkout.payment_id::TEXT

       OR v_incident.verification_result
            ->> 'orderId'
            IS DISTINCT FROM v_checkout.order_id::TEXT

       OR v_incident.verification_result
            -> 'incidentVersion'
            IS DISTINCT FROM to_jsonb(v_incident.version)

       OR v_incident.verification_result
            -> 'attemptNumber'
            IS DISTINCT FROM
                to_jsonb(v_incident.attempt_count)

       OR v_incident.verification_result
            -> 'paymentCount'
            IS DISTINCT FROM '1'::JSONB

       OR v_incident.verification_result
            -> 'captureCount'
            IS DISTINCT FROM '1'::JSONB

       OR v_incident.verification_result
            -> 'orderCount'
            IS DISTINCT FROM '1'::JSONB

       OR v_incident.verification_result
            -> 'isSimulated'
            IS DISTINCT FROM 'true'::JSONB

       OR v_incident.verification_result
            -> 'realMoneyMoved'
            IS DISTINCT FROM 'false'::JSONB

    THEN

        RAISE EXCEPTION
            'Independent verification report is invalid';

    END IF;


    v_checks :=
        v_incident.verification_result -> 'checks';

    IF jsonb_typeof(v_checks)
        IS DISTINCT FROM 'object'
    THEN

        RAISE EXCEPTION
            'Verification checks are missing';

    END IF;


    IF NOT (v_checks ?& v_required_checks)

       OR EXISTS (
           SELECT 1
           FROM jsonb_each(v_checks) AS c
           WHERE c.value
               IS DISTINCT FROM 'true'::JSONB
       )

    THEN

        RAISE EXCEPTION
            'One or more verification checks failed';

    END IF;


    v_verified_at := (
        v_incident.verification_result
            ->> 'verifiedAt'
    )::TIMESTAMPTZ;


    IF v_verified_at
        IS DISTINCT FROM v_incident.resolved_at
    THEN

        RAISE EXCEPTION
            'Verification timestamp mismatch';

    END IF;


    -- ========================================
    -- VERIFY ORIGINAL PAYMENT
    -- ========================================

    SELECT *
    INTO v_payment
    FROM public.payment_transactions
    WHERE id = v_checkout.payment_id
      AND checkout_id = v_checkout.id
      AND user_id = p_user_id
    FOR SHARE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Original payment not found';

    END IF;


    IF v_payment.status
            IS DISTINCT FROM 'paid'

       OR v_payment.provider
            IS DISTINCT FROM 'autoheal_simulator'

       OR v_payment.is_simulated
            IS DISTINCT FROM TRUE

       OR v_payment.refunded_amount_minor
            IS DISTINCT FROM 0

       OR v_payment.order_id
            IS DISTINCT FROM v_checkout.order_id

       OR v_payment.method
            IS DISTINCT FROM v_checkout.payment_method

       OR v_payment.method = 'cash_on_delivery'

       OR v_payment.paid_at IS NULL

       OR NULLIF(
           btrim(v_payment.provider_transaction_id),
           ''
       ) IS NULL

       OR v_payment.currency
            IS DISTINCT FROM 'INR'

       OR v_payment.amount_minor IS NULL

       OR v_payment.amount_minor <= 0

       OR v_payment.amount_minor
            IS DISTINCT FROM
                v_checkout.authoritative_total_minor

       OR v_payment.amount_minor
            IS DISTINCT FROM
                v_checkout.expected_total_minor

    THEN

        RAISE EXCEPTION
            'Original payment integrity check failed';

    END IF;


    -- ========================================
    -- VERIFY RECOVERED ORDER
    -- ========================================

    SELECT *
    INTO v_order
    FROM public.orders
    WHERE id = v_checkout.order_id
      AND checkout_id = v_checkout.id
      AND user_id = p_user_id
    FOR SHARE;

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Recovered order not found';

    END IF;


    IF v_order.recovery_id
            IS DISTINCT FROM p_recovery_id

       OR v_order.total_minor
            IS DISTINCT FROM v_payment.amount_minor

       OR v_order.currency
            IS DISTINCT FROM v_payment.currency

       OR v_order.status IS NULL

       OR v_order.status NOT IN (
           'confirmed',
           'processing',
           'packed',
           'shipped',
           'out_for_delivery',
           'delivered'
       )

    THEN

        RAISE EXCEPTION
            'Recovered order integrity check failed';

    END IF;


    -- ========================================
    -- DUPLICATE PAYMENT AND ORDER PREVENTION
    -- ========================================

    SELECT COUNT(*)
    INTO v_payment_count
    FROM public.payment_transactions
    WHERE checkout_id = v_checkout.id;


    SELECT COUNT(*)
    INTO v_capture_count
    FROM public.payment_operations
    WHERE checkout_id = v_checkout.id
      AND operation = 'capture';


    SELECT COUNT(*)
    INTO v_order_count
    FROM public.orders
    WHERE checkout_id = v_checkout.id;


    IF v_payment_count <> 1
       OR v_capture_count <> 1
       OR v_order_count <> 1
    THEN

        RAISE EXCEPTION
            'Duplicate payment, capture or order detected';

    END IF;


    IF NOT EXISTS (

        SELECT 1
        FROM public.payment_operations
        WHERE checkout_id = v_checkout.id
          AND payment_id = v_payment.id
          AND user_id = p_user_id
          AND operation = 'capture'
          AND result_payload -> 'success'
              = 'true'::JSONB
          AND result_payload -> 'realMoneyMoved'
              = 'false'::JSONB

    )
    THEN

        RAISE EXCEPTION
            'Successful original capture evidence missing';

    END IF;


    -- ========================================
    -- INVENTORY CONSUMPTION
    -- ========================================

    SELECT

        COUNT(*),

        COUNT(*) FILTER (
            WHERE status = 'consumed'
              AND user_id = p_user_id
              AND consumed_at IS NOT NULL
        )

    INTO

        v_reservation_count,
        v_consumed_count

    FROM public.inventory_reservations
    WHERE checkout_id = v_checkout.id;


    IF v_reservation_count = 0

       OR v_reservation_count <> v_consumed_count

       OR to_jsonb(v_consumed_count)
          IS DISTINCT FROM
          v_incident.verification_result
              -> 'consumedReservationCount'

    THEN

        RAISE EXCEPTION
            'Inventory consumption verification failed';

    END IF;


    -- ========================================
    -- VALIDATE HASHED GUARDIAN EVIDENCE
    -- ========================================

    SELECT COUNT(*)
    INTO v_guardian_count
    FROM public.recovery_evidence
    WHERE recovery_id = p_recovery_id
      AND user_id = p_user_id
      AND evidence_type = 'guardian_decision'
      AND evidence_source = 'safety_guardian'
      AND attempt_number = v_incident.attempt_count
      AND is_simulated IS TRUE
      AND evidence_payload = v_incident.guardian_result
      AND evidence_payload -> 'approved'
          = 'true'::JSONB
      AND evidence_hash = encode(
          sha256(
              convert_to(
                  evidence_payload::TEXT,
                  'UTF8'
              )
          ),
          'hex'
      );


    IF v_guardian_count <> 1 THEN

        RAISE EXCEPTION
            'Guardian evidence integrity check failed';

    END IF;


    -- ========================================
    -- VALIDATE HASHED VERIFIER EVIDENCE
    -- ========================================

    SELECT COUNT(*)
    INTO v_verification_count

    FROM public.recovery_evidence e

    JOIN public.recovery_events ev
      ON ev.id = e.event_id
     AND ev.recovery_id = e.recovery_id
     AND ev.user_id = e.user_id

    WHERE e.recovery_id = p_recovery_id
      AND e.user_id = p_user_id
      AND e.evidence_type = 'verification_result'
      AND e.evidence_source = 'independent_verifier'
      AND e.attempt_number = v_incident.attempt_count
      AND e.is_simulated IS TRUE

      AND e.evidence_payload =
          v_incident.verification_result

      AND ev.event_type = 'verification_passed'
      AND ev.event_source = 'independent_verifier'
      AND ev.is_simulated IS TRUE

      AND e.evidence_hash = encode(
          sha256(
              convert_to(
                  e.evidence_payload::TEXT,
                  'UTF8'
              )
          ),
          'hex'
      );


    IF v_verification_count <> 1 THEN

        RAISE EXCEPTION
            'Independent verifier evidence integrity failed';

    END IF;


    -- ========================================
    -- VERIFY FINAL RESOLUTION EVENT
    -- ========================================

    SELECT COUNT(*)
    INTO v_resolution_count
    FROM public.recovery_events
    WHERE recovery_id = p_recovery_id
      AND user_id = p_user_id
      AND event_type = 'recovery_resolved'
      AND event_source = 'independent_verifier'
      AND recovery_stage = 'completed'
      AND attempt_number = v_incident.attempt_count
      AND metadata -> 'verified' = 'true'::JSONB
      AND is_simulated IS TRUE;


    IF v_resolution_count <> 1 THEN

        RAISE EXCEPTION
            'Final resolution event missing or duplicated';

    END IF;


    -- ========================================
    -- BUILD RECOVERY TIMELINE
    -- ========================================

    SELECT COALESCE(

        jsonb_agg(

            jsonb_build_object(
                'id', id,
                'sequenceNumber', sequence_number,
                'eventType', event_type,
                'stage', recovery_stage,
                'source', event_source,
                'severity', severity,
                'title', title,
                'description', description,
                'customerVisible', customer_visible,
                'attemptNumber', attempt_number,
                'timestamp', created_at
            )

            ORDER BY sequence_number

        ),

        '[]'::JSONB

    )

    INTO v_timeline

    FROM public.recovery_events
    WHERE recovery_id = p_recovery_id
      AND user_id = p_user_id
      AND is_simulated IS TRUE;


    -- ========================================
    -- BUILD VERIFIED EVIDENCE REFERENCES
    -- ========================================

    SELECT COALESCE(

        jsonb_agg(

            jsonb_build_object(
                'id', id,
                'eventId', event_id,
                'type', evidence_type,
                'source', evidence_source,
                'hash', evidence_hash,
                'schemaVersion', schema_version,
                'attemptNumber', attempt_number,
                'collectedAt', collected_at
            )

            ORDER BY collected_at, id

        ),

        '[]'::JSONB

    )

    INTO v_evidence

    FROM public.recovery_evidence

    WHERE recovery_id = p_recovery_id
      AND user_id = p_user_id
      AND is_simulated IS TRUE

      AND evidence_hash = encode(
          sha256(
              convert_to(
                  evidence_payload::TEXT,
                  'UTF8'
              )
          ),
          'hex'
      );


    IF jsonb_array_length(v_timeline) = 0
       OR jsonb_array_length(v_evidence) < 2
    THEN

        RAISE EXCEPTION
            'Passport evidence is incomplete';

    END IF;


    -- ========================================
    -- BUILD EXECUTION SNAPSHOT
    -- ========================================

    v_execution := jsonb_build_object(

        'action', v_incident.proposed_action,
        'status', 'completed',

        'checkoutId', v_checkout.id,
        'paymentId', v_payment.id,
        'orderId', v_order.id,
        'orderNumber', v_order.order_number,

        'originalPaymentPreserved', TRUE,
        'additionalPaymentCreated', FALSE,

        'paymentCount', v_payment_count,
        'captureCount', v_capture_count,
        'orderCount', v_order_count,

        'inventoryConsumed', TRUE,
        'consumedReservationCount', v_consumed_count,

        'completedAt', v_checkout.completed_at,

        'isSimulated', TRUE,
        'realMoneyMoved', FALSE

    );


    -- ========================================
    -- ASSEMBLE IMMUTABLE PASSPORT
    -- ========================================

    v_passport.id := gen_random_uuid();

    v_passport.recovery_id := p_recovery_id;
    v_passport.checkout_id := v_checkout.id;
    v_passport.user_id := p_user_id;

    v_passport.order_id := v_order.id;
    v_passport.payment_id := v_payment.id;

    v_passport.passport_number :=
        'AHP-' || upper(
            replace(
                v_passport.id::TEXT,
                '-',
                ''
            )
        );

    v_passport.schema_version := 1;
    v_passport.status := 'verified';

    v_passport.incident_version :=
        v_incident.version;

    v_passport.incident_type :=
        v_incident.incident_type;

    

        v_passport.root_cause := COALESCE(

            NULLIF(
                btrim(v_incident.root_cause),
                ''
            ),

            NULLIF(
                btrim(
                    v_incident.diagnosis
                        ->> 'rootCause'
                ),
                ''
            ),

            NULLIF(
                btrim(
                    v_incident.diagnosis
                        ->> 'root_cause'
                ),
                ''
            ),

            'Simulated payment succeeded but the order was missing. The underlying root cause was not recorded.'

        );

        

    v_passport.diagnosis :=
        v_incident.diagnosis;

    v_passport.recovery_plan :=
        v_incident.recovery_plan;

    v_passport.simulation :=
        v_incident.simulation_result;

    v_passport.guardian :=
        v_incident.guardian_result;

    v_passport.execution :=
        v_execution;

    v_passport.verification :=
        v_incident.verification_result;

    v_passport.timeline :=
        v_timeline;

    v_passport.evidence_references :=
        v_evidence;

    v_passport.customer_summary :=
        'Your simulated payment was preserved and '
        || 'your missing order was recovered. '
        || 'Independent verification confirmed one '
        || 'payment, one capture and one order. '
        || 'No additional payment was created. '
        || 'No real money was moved.';

    v_passport.currency :=
        v_payment.currency;

    v_passport.recovered_amount_minor :=
        v_payment.amount_minor;

    v_passport.payment_count :=
        v_payment_count;

    v_passport.capture_count :=
        v_capture_count;

    v_passport.order_count :=
        v_order_count;

    v_passport.recovery_duration_ms :=
        floor(
            extract(
                epoch FROM (
                    v_incident.resolved_at
                    - v_incident.detected_at
                )
            ) * 1000
        )::BIGINT;

    v_passport.is_simulated := TRUE;
    v_passport.real_money_moved := FALSE;

    v_passport.hash_algorithm := 'SHA-256';

    v_passport.verified_at := v_verified_at;
    v_passport.created_at := clock_timestamp();


    -- ========================================
    -- CALCULATE CONTENT INTEGRITY HASH
    -- ========================================

    v_passport.content_hash :=
        public.calculate_passport_hash(
            to_jsonb(v_passport)
        );


    -- ========================================
    -- PERSIST PASSPORT
    -- ========================================

    INSERT INTO public.recovery_passports
    SELECT (v_passport).*;


    -- ========================================
    -- RETURN GENERATION RESULT
    -- ========================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'passportId', v_passport.id,

        'passportNumber',
            v_passport.passport_number,

        'recoveryId', p_recovery_id,

        'orderId', v_order.id,

        'status', 'verified',

        'contentHash',
            v_passport.content_hash,

        'hashAlgorithm', 'SHA-256',

        'replayed', FALSE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: FUNCTION generate_recovery_passport(p_recovery_id uuid, p_user_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.generate_recovery_passport(p_recovery_id uuid, p_user_id uuid) IS 'Creates one immutable Passport for an independently verified simulated recovery. Repeated requests return the existing Passport.';


--
-- Name: handle_checkout_failure(uuid, uuid, uuid, bigint, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_payment_exists BOOLEAN;

    v_order_exists BOOLEAN;

    v_inventory_items JSONB;

    v_inventory_result JSONB;

    v_inventory_key TEXT;

    v_reservation_count INTEGER;

    v_reserved_count INTEGER;

    v_expected_count INTEGER;

    v_inventory_status TEXT;

    v_recovery_id UUID;

    v_now TIMESTAMPTZ;

    v_failure_code TEXT;

    v_failure_message TEXT;

    v_safe_failure BOOLEAN := FALSE;

BEGIN

    -- ==================================================
    -- 1. VALIDATE INPUT
    -- ==================================================

    IF p_checkout_id IS NULL

        OR p_user_id IS NULL

        OR p_lease_token IS NULL

        OR p_expected_version IS NULL

        OR p_expected_version < 1

    THEN

        RAISE EXCEPTION 'INVALID_FAILURE_REQUEST'
            USING ERRCODE = '22023';

    END IF;


    v_failure_code := btrim(p_failure_code);

    v_failure_message := btrim(p_failure_message);


    IF v_failure_code IS NULL

        OR v_failure_code
            !~ '^[A-Z0-9_]{1,100}$'

        OR v_failure_message IS NULL

        OR char_length(v_failure_message)
            NOT BETWEEN 1 AND 1000

    THEN

        RAISE EXCEPTION 'INVALID_FAILURE_DETAILS'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 2. LOCK CHECKOUT
    -- ==================================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    -- Terminal transactions cannot be modified.

    IF v_checkout.status IN ('completed', 'failed')

    THEN

        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', v_checkout.id,

            'status', v_checkout.status,

            'orderId', v_checkout.order_id,

            'paymentId', v_checkout.payment_id,

            'recoveryId', v_checkout.recovery_id,

            'version', v_checkout.version,

            'terminal', TRUE,

            'mutationPerformed', FALSE

        );

    END IF;


    -- ==================================================
    -- 3. VERIFY EXECUTION OWNERSHIP
    -- ==================================================

    v_now := clock_timestamp();


    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.version <> p_expected_version

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_CONFLICT'
            USING ERRCODE = '40001';

    END IF;


    -- ==================================================
    -- 4. INSPECT ACTUAL PAYMENT STATE
    -- ==================================================

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE checkout_id = p_checkout_id

    FOR UPDATE;


    v_payment_exists := FOUND;


    SELECT EXISTS (

        SELECT 1

        FROM public.orders

        WHERE checkout_id = p_checkout_id

    )

    INTO v_order_exists;


    -- ==================================================
    -- 5. LOCK INVENTORY RESERVATION STATE
    -- ==================================================

    PERFORM pg_advisory_xact_lock(

        hashtextextended(

            'autoheal:inventory:checkout:'

            || p_checkout_id::TEXT,

            0

        )

    );


    PERFORM 1

    FROM public.inventory_reservations

    WHERE checkout_id = p_checkout_id

    ORDER BY product_id COLLATE "C"

    FOR UPDATE;


    SELECT

        COUNT(*),

        COUNT(*) FILTER (

            WHERE status = 'reserved'

        )

    INTO

        v_reservation_count,

        v_reserved_count

    FROM public.inventory_reservations

    WHERE checkout_id = p_checkout_id;


    v_expected_count := jsonb_array_length(

        v_checkout.request_payload -> 'items'

    );


    -- ==================================================
    -- 6. IDENTIFY SAFE PRE-PAYMENT FAILURE
    -- ==================================================

    IF NOT v_payment_exists

        AND NOT v_order_exists

        AND v_checkout.payment_id IS NULL

        AND v_checkout.order_id IS NULL

        AND v_checkout.payment_status = 'pending'

        AND v_checkout.recovery_id IS NULL

        AND v_checkout.status = 'processing'

        AND v_checkout.workflow_stage IN (

            'received',

            'validated',

            'inventory_reserved'

        )

        AND NOT EXISTS (

            SELECT 1

            FROM public.inventory_reservations

            WHERE checkout_id = p_checkout_id

                AND (

                    user_id <> p_user_id

                    OR status = 'consumed'

                )

        )

    THEN

        IF v_reservation_count = 0

            AND v_checkout.inventory_status =
                'not_reserved'

        THEN

            v_safe_failure := TRUE;

            v_inventory_status := 'not_reserved';


        ELSIF v_reserved_count = v_expected_count

            AND v_reservation_count = v_expected_count

            AND v_checkout.inventory_status =
                'reserved'

            AND NOT EXISTS (

                SELECT 1

                FROM jsonb_array_elements(

                    v_checkout.request_payload -> 'items'

                ) AS item(value)

                WHERE NOT EXISTS (

                    SELECT 1

                    FROM public.inventory_reservations r

                    WHERE r.checkout_id = p_checkout_id

                        AND r.user_id = p_user_id

                        AND r.product_id =
                            item.value ->> 'productId'

                        AND r.quantity =

                            (
                                item.value ->> 'quantity'
                            )::INTEGER

                        AND r.status = 'reserved'

                )

            )

        THEN

            v_safe_failure := TRUE;

            v_inventory_status := 'released';

        END IF;

    END IF;


    -- ==================================================
    -- 7. SAFELY RELEASE UNPAID INVENTORY
    -- ==================================================

    IF v_safe_failure

        AND v_reserved_count > 0

    THEN

        SELECT jsonb_agg(

            jsonb_build_object(

                'productId', product_id,

                'quantity', quantity

            )

            ORDER BY product_id COLLATE "C"

        )

        INTO v_inventory_items

        FROM public.inventory_reservations

        WHERE checkout_id = p_checkout_id

            AND user_id = p_user_id

            AND status = 'reserved';


        v_inventory_key :=

            'inventory:release:' ||

            encode(

                sha256(

                    convert_to(

                        'autoheal:inventory:v1:'

                        || p_checkout_id::TEXT

                        || ':release',

                        'UTF8'

                    )

                ),

                'hex'

            );


        IF v_checkout.lease_expires_at
            <= clock_timestamp()

        THEN

            RAISE EXCEPTION 'CHECKOUT_LEASE_EXPIRED'
                USING ERRCODE = '40001';

        END IF;


        v_inventory_result :=

            public.execute_inventory_batch(

                'release',

                p_checkout_id,

                p_user_id,

                v_inventory_items,

                v_inventory_key,

                v_checkout.correlation_id,

                'Checkout failed before payment execution'

            );


        IF v_inventory_result -> 'success'
                IS DISTINCT FROM 'true'::JSONB

            OR v_inventory_result ->> 'operation'
                IS DISTINCT FROM 'release'

            OR v_inventory_result ->> 'checkoutId'
                IS DISTINCT FROM p_checkout_id::TEXT

            OR v_inventory_result ->> 'userId'
                IS DISTINCT FROM p_user_id::TEXT

            OR v_inventory_result -> 'replayed'
                IS DISTINCT FROM 'false'::JSONB

            OR v_inventory_result -> 'itemCount'
                IS DISTINCT FROM to_jsonb(v_expected_count)

        THEN

            RAISE EXCEPTION 'INVENTORY_RELEASE_UNVERIFIED'
                USING ERRCODE = '23514';

        END IF;


        IF EXISTS (

            SELECT 1

            FROM public.inventory_reservations

            WHERE checkout_id = p_checkout_id

                AND (

                    user_id <> p_user_id

                    OR status <> 'released'

                )

        )

        THEN

            RAISE EXCEPTION 'INVENTORY_COMPENSATION_INCOMPLETE'
                USING ERRCODE = '23514';

        END IF;

    END IF;


    -- ==================================================
    -- 8. FINALIZE SAFE FAILED CHECKOUT
    -- ==================================================

    IF v_safe_failure

    THEN

        UPDATE public.checkout_transactions

        SET

            status = 'failed',

            workflow_stage = 'failed',

            inventory_status = v_inventory_status,

            failure_code = v_failure_code,

            failure_message = v_failure_message,

            failed_at = clock_timestamp(),

            customer_action_required = TRUE,

            lease_token = NULL,

            lease_expires_at = NULL,

            next_attempt_at = NULL,

            version = version + 1

        WHERE id = p_checkout_id

            AND user_id = p_user_id

        RETURNING *

        INTO v_checkout;


        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', v_checkout.id,

            'status', 'failed',

            'workflowStage', 'failed',

            'paymentStatus', v_checkout.payment_status,

            'inventoryStatus', v_checkout.inventory_status,

            'failureCode', v_failure_code,

            'requiresRecovery', FALSE,

            'safeToRetryWithNewCheckout', TRUE,

            'mutationPerformed', TRUE,

            'version', v_checkout.version

        );

    END IF;


    -- ==================================================
    -- 9. PRESERVE PAYMENT AND REQUEST RECOVERY
    -- ==================================================

    v_recovery_id := COALESCE(

        v_checkout.recovery_id,

        gen_random_uuid()

    );


    -- Only a verified paid or COD checkpoint is eligible
    -- for the missing-order recovery path.

    IF v_payment_exists

        AND NOT v_order_exists

        AND v_checkout.order_id IS NULL

        AND v_checkout.payment_id = v_payment.id

        AND v_payment.user_id = p_user_id

        AND v_payment.order_id IS NULL

        AND v_payment.is_simulated = TRUE

        AND v_payment.provider = 'autoheal_simulator'

        AND v_payment.currency = 'INR'

        AND v_payment.method = v_checkout.payment_method

        AND v_payment.amount_minor =
            v_checkout.authoritative_total_minor

        AND v_payment.amount_minor =
            v_checkout.expected_total_minor

        AND v_payment.status =
            v_checkout.payment_status

        AND v_payment.refunded_amount_minor = 0

        AND v_checkout.workflow_stage =
            'payment_confirmed'

        AND v_checkout.inventory_status = 'reserved'

        AND (

            (

                v_payment.status = 'paid'

                AND v_payment.paid_at IS NOT NULL

                AND v_payment.provider_transaction_id
                    IS NOT NULL

            )

            OR

            (

                v_payment.method = 'cash_on_delivery'

                AND v_payment.status = 'pending'

            )

        )

        AND v_reservation_count = v_expected_count

        AND v_reserved_count = v_expected_count

        AND NOT EXISTS (

            SELECT 1

            FROM public.inventory_reservations

            WHERE checkout_id = p_checkout_id

                AND (

                    user_id <> p_user_id

                    OR expires_at <= clock_timestamp()

                )

        )

    THEN

        UPDATE public.checkout_transactions

        SET

            status = 'recovering',

            recovery_id = v_recovery_id,

            recovery_count = recovery_count +

                CASE

                    WHEN recovery_id IS NULL THEN 1

                    ELSE 0

                END,

            failure_code = v_failure_code,

            failure_message = v_failure_message,

            customer_action_required = FALSE,

            lease_token = NULL,

            lease_expires_at = NULL,

            next_attempt_at =

                clock_timestamp()

                + make_interval(secs => 2),

            version = version + 1

        WHERE id = p_checkout_id

            AND user_id = p_user_id

        RETURNING *

        INTO v_checkout;


        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', v_checkout.id,

            'status', 'recovering',

            'workflowStage', v_checkout.workflow_stage,

            'recoveryId', v_recovery_id,

            'paymentId', v_payment.id,

            'paymentStatus', v_payment.status,

            'inventoryStatus', v_checkout.inventory_status,

            'requiresRecovery', TRUE,

            'requiresIndependentVerification', TRUE,

            'safeToRetryWithNewCheckout', FALSE,

            'nextAttemptAt', v_checkout.next_attempt_at,

            'version', v_checkout.version

        );

    END IF;


    -- ==================================================
    -- 10. FAIL CLOSED FOR UNCERTAIN TRANSACTIONS
    -- ==================================================

    UPDATE public.checkout_transactions

    SET

        status = 'reconciliation_required',

        workflow_stage = 'reconciling',

        recovery_id = v_recovery_id,

        recovery_count = recovery_count +

            CASE

                WHEN recovery_id IS NULL THEN 1

                ELSE 0

            END,

        failure_code = v_failure_code,

        failure_message = v_failure_message,

        customer_action_required = FALSE,

        lease_token = NULL,

        lease_expires_at = NULL,

        next_attempt_at =

            clock_timestamp()

            + make_interval(secs => 30),

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    RETURN jsonb_build_object(

        'success', TRUE,

        'checkoutId', v_checkout.id,

        'status', 'reconciliation_required',

        'workflowStage', 'reconciling',

        'recoveryId', v_recovery_id,

        'paymentId', v_checkout.payment_id,

        'paymentStatus', v_checkout.payment_status,

        'inventoryStatus', v_checkout.inventory_status,

        'requiresRecovery', TRUE,

        'requiresIndependentVerification', TRUE,

        'safeToRetryWithNewCheckout', FALSE,

        'nextAttemptAt', v_checkout.next_attempt_at,

        'version', v_checkout.version

    );

END;

$_$;


--
-- Name: FUNCTION handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text) IS 'Safely compensates unpaid checkout failures or preserves unresolved payment and inventory evidence for recovery and reconciliation.';


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        phone,
        role,
        status
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.email, ''),
        COALESCE(
            NEW.raw_user_meta_data ->> 'full_name',
            NEW.raw_user_meta_data ->> 'fullName',
            ''
        ),
        COALESCE(
            NEW.phone,
            NEW.raw_user_meta_data ->> 'phone'
        ),
        'customer',
        'active'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;


--
-- Name: prepare_checkout_transaction(uuid, uuid, uuid, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_product RECORD;

    v_item JSONB;

    v_product_id TEXT;

    v_quantity INTEGER;

    v_unit_price BIGINT;

    v_original_price BIGINT;

    v_expected_price BIGINT;

    v_subtotal BIGINT := 0;

    v_discount BIGINT := 0;

    v_coupon_discount BIGINT := 0;

    v_shipping BIGINT := 0;

    v_cod_fee BIGINT := 0;

    v_tax BIGINT := 0;

    v_total BIGINT := 0;

    v_total_quantity INTEGER := 0;

    v_coupon_percentage INTEGER := 0;

    v_postal_code TEXT;

    v_postal_prefix TEXT;

    v_delivery_days INTEGER;

    v_cod_available BOOLEAN;

    v_priced_items JSONB := '[]'::JSONB;

    v_inventory_items JSONB := '[]'::JSONB;

    v_pricing JSONB;

    v_inventory_result JSONB;

    v_inventory_key TEXT;

    v_failure_code TEXT;

    v_failure_message TEXT;

    v_now TIMESTAMPTZ;

BEGIN

    -- ==================================================
    -- 1. VALIDATE EXECUTION REQUEST
    -- ==================================================

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_lease_token IS NULL
        OR p_expected_version IS NULL
        OR p_expected_version < 1

    THEN

        RAISE EXCEPTION 'INVALID_PREPARATION_REQUEST'
            USING ERRCODE = '22023';

    END IF;


    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    -- ==================================================
    -- 2. VERIFY EXECUTION OWNERSHIP
    -- ==================================================

    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.version <> p_expected_version

    THEN

        RAISE EXCEPTION 'CHECKOUT_LEASE_CONFLICT'
            USING ERRCODE = '40001';

    END IF;


    IF v_checkout.status <> 'processing'

        OR v_checkout.customer_action_required

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_EXECUTABLE'
            USING ERRCODE = '23514';

    END IF;


    -- Return existing preparation without reserving again.

    IF v_checkout.workflow_stage = 'inventory_reserved'

        AND v_checkout.inventory_status = 'reserved'

        AND v_checkout.pricing_summary IS NOT NULL

    THEN

        RETURN jsonb_build_object(

            'success', TRUE,

            'checkoutId', v_checkout.id,

            'status', v_checkout.status,

            'workflowStage', v_checkout.workflow_stage,

            'inventoryStatus', v_checkout.inventory_status,

            'pricing', v_checkout.pricing_summary,

            'version', v_checkout.version,

            'replayed', TRUE

        );

    END IF;


    IF v_checkout.workflow_stage <> 'received'

        OR v_checkout.inventory_status <> 'not_reserved'

        OR v_checkout.payment_status <> 'pending'

        OR v_checkout.payment_id IS NOT NULL

        OR v_checkout.order_id IS NOT NULL

    THEN

        RAISE EXCEPTION 'INVALID_PREPARATION_STAGE'
            USING ERRCODE = '23514';

    END IF;


    -- ==================================================
    -- 3. VERIFY ACTIVE CUSTOMER
    -- ==================================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_user_id

        AND role = 'customer'

        AND status = 'active'

    FOR SHARE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_CUSTOMER_NOT_ALLOWED'
            USING ERRCODE = '42501';

    END IF;


    -- ==================================================
    -- 4. AUTHORITATIVE DELIVERY VALIDATION
    -- ==================================================

    v_postal_code :=
        v_checkout.shipping_address ->> 'postalCode';


    IF v_postal_code IS NULL

        OR v_postal_code !~ '^[1-9][0-9]{5}$'

        OR v_checkout.shipping_address ->> 'country'
            IS DISTINCT FROM 'India'

    THEN

        v_failure_code := 'INVALID_DELIVERY_ADDRESS';

        v_failure_message :=
            'The selected delivery address is invalid.';

    ELSE

        v_postal_prefix := left(v_postal_code, 2);


        IF v_postal_prefix IN (

            '90', '91', '92', '93', '94',

            '95', '96', '97', '98', '99'

        )

        THEN

            v_failure_code := 'DELIVERY_UNAVAILABLE';

            v_failure_message :=
                'Delivery is unavailable for this PIN code.';


        ELSIF v_postal_prefix IN ('52', '53')

        THEN

            v_delivery_days := 2;

            v_cod_available := TRUE;


        ELSIF v_postal_prefix IN (

            '11', '40', '50', '56', '60', '70'

        )

        THEN

            v_delivery_days := 3;

            v_cod_available := TRUE;


        ELSE

            v_delivery_days := 5;

            v_cod_available := FALSE;

        END IF;

    END IF;


    IF v_failure_code IS NULL

        AND v_checkout.payment_method = 'cash_on_delivery'

        AND v_cod_available IS DISTINCT FROM TRUE

    THEN

        v_failure_code := 'COD_UNAVAILABLE';

        v_failure_message :=
            'Cash on delivery is unavailable for this address.';

    END IF;


    -- ==================================================
    -- 5. AUTHORITATIVE PRODUCT PRICING
    -- ==================================================

    IF v_failure_code IS NULL

    THEN

        FOR v_item IN

            SELECT value

            FROM jsonb_array_elements(
                v_checkout.request_payload -> 'items'
            )

            ORDER BY
                (value ->> 'productId') COLLATE "C"

        LOOP

            v_product_id :=
                v_item ->> 'productId';

            v_quantity :=
                (v_item ->> 'quantity')::INTEGER;

            v_expected_price := (

                (v_item ->> 'expectedUnitPrice')::NUMERIC
                    * 100

            )::BIGINT;


            SELECT

                p.id,

                p.name,

                p.sku,

                p.slug,

                p.brand,

                p.price,

                p.original_price,

                p.currency,

                p.status,

                c.is_active AS category_active

            INTO v_product

            FROM public.products p

            JOIN public.categories c

                ON c.id = p.category_id

            WHERE p.id = v_product_id

            FOR SHARE OF p, c;


            IF NOT FOUND

            THEN

                v_failure_code := 'PRODUCT_NOT_FOUND';

                v_failure_message :=
                    'A product in your cart no longer exists.';

                EXIT;

            END IF;


            IF v_product.status <> 'active'

                OR v_product.category_active
                    IS DISTINCT FROM TRUE

            THEN

                v_failure_code := 'PRODUCT_UNAVAILABLE';

                v_failure_message :=
                    'A product in your cart is unavailable.';

                EXIT;

            END IF;


            IF v_product.currency <> 'INR'

            THEN

                RAISE EXCEPTION 'PRODUCT_CURRENCY_INTEGRITY_ERROR'
                    USING ERRCODE = '23514';

            END IF;


            v_unit_price :=
                (v_product.price * 100)::BIGINT;


            v_original_price := (

                COALESCE(

                    v_product.original_price,

                    v_product.price

                ) * 100

            )::BIGINT;


            IF v_unit_price <> v_expected_price

            THEN

                v_failure_code := 'PRICE_CHANGED';

                v_failure_message :=
                    'Product pricing has changed. Review your cart.';

                EXIT;

            END IF;


            v_subtotal :=

                v_subtotal

                + (v_unit_price * v_quantity);


            v_discount :=

                v_discount

                + (

                    (v_original_price - v_unit_price)

                    * v_quantity

                );


            v_total_quantity :=

                v_total_quantity + v_quantity;


            v_priced_items :=

                v_priced_items ||

                jsonb_build_array(

                    jsonb_build_object(

                        'productId', v_product.id,

                        'quantity', v_quantity,

                        'unitPriceMinor', v_unit_price,

                        'originalUnitPriceMinor',
                            v_original_price,

                        'totalPriceMinor',
                            v_unit_price * v_quantity,

                        'productSnapshot',

                            jsonb_build_object(

                                'id', v_product.id,

                                'name', v_product.name,

                                'sku', v_product.sku,

                                'slug', v_product.slug,

                                'brand', v_product.brand,

                                'price', v_product.price,

                                'originalPrice',
                                    v_product.original_price,

                                'currency', 'INR'

                            )

                    )

                );


            v_inventory_items :=

                v_inventory_items ||

                jsonb_build_array(

                    jsonb_build_object(

                        'productId', v_product_id,

                        'quantity', v_quantity

                    )

                );

        END LOOP;

    END IF;


    -- ==================================================
    -- 6. SERVER-SIDE COUPON CALCULATION
    -- ==================================================

    IF v_failure_code IS NULL

    THEN

        v_coupon_percentage :=

            CASE v_checkout.coupon_code

                WHEN 'PHOENIX' THEN 25

                WHEN 'MNDSPIRIT' THEN
            CASE
                WHEN v_total_quantity >= 2 THEN 50
                ELSE 0
            END

                WHEN 'BRAINOVISION' THEN 75

                ELSE 0

            END;


        v_coupon_discount := round(

            v_subtotal::NUMERIC

            * v_coupon_percentage

            / 100

        )::BIGINT;


        -- Free shipping for subtotal >= Rs. 999.

        v_shipping :=

            CASE

                WHEN v_subtotal >= 99900

                THEN 0

                ELSE 7900

            END;


        -- COD handling fee: Rs. 30.

        v_cod_fee :=

            CASE

                WHEN v_checkout.payment_method =
                    'cash_on_delivery'

                THEN 3000

                ELSE 0

            END;


        -- Prototype tax policy.

        v_tax := 0;


        v_total :=

            v_subtotal

            - v_coupon_discount

            + v_shipping

            + v_cod_fee

            + v_tax;


        IF v_total <= 0

        THEN

            v_failure_code := 'INVALID_ORDER_TOTAL';

            v_failure_message :=
                'The order total must be greater than zero.';


        ELSIF v_total <>
            v_checkout.expected_total_minor

        THEN

            v_failure_code := 'CHECKOUT_TOTAL_CHANGED';

            v_failure_message :=
                'The order total has changed. Review your cart.';

        END IF;


        v_pricing := jsonb_build_object(

            'currency', 'INR',

            'subtotalMinor', v_subtotal,

            'discountMinor', v_discount,

            'couponCode', v_checkout.coupon_code,

            'couponPercentage', v_coupon_percentage,

            'couponDiscountMinor', v_coupon_discount,

            'shippingFeeMinor', v_shipping,

            'cashOnDeliveryFeeMinor', v_cod_fee,

            'taxMinor', v_tax,

            'totalMinor', v_total,

            'itemCount',
                jsonb_array_length(v_priced_items),

            'totalQuantity', v_total_quantity,

            'items', v_priced_items,

            'delivery',

                jsonb_build_object(

                    'postalCode', v_postal_code,

                    'serviceable', TRUE,

                    'cashOnDeliveryAvailable',
                        v_cod_available,

                    'estimatedDeliveryDays',
                        v_delivery_days,

                    'policyVersion', 'demo-v1'

                ),

            'pricingVersion', '1.0.0',

            'calculatedAt', clock_timestamp()

        );

    END IF;


    -- ==================================================
    -- 7. ATOMIC INVENTORY RESERVATION
    -- ==================================================

    IF v_failure_code IS NULL

    THEN

        v_inventory_key :=

            'inventory:reserve:' ||

            encode(

                sha256(

                    convert_to(

                        'autoheal:inventory:v1:'

                        || p_checkout_id::TEXT

                        || ':reserve',

                        'UTF8'

                    )

                ),

                'hex'

            );


        -- Recheck lease before inventory mutation.

        IF v_checkout.lease_expires_at
            <= clock_timestamp()

        THEN

            RAISE EXCEPTION 'CHECKOUT_LEASE_EXPIRED'
                USING ERRCODE = '40001';

        END IF;


        -- Lock inventory rows in deterministic order.
        -- Reject ordinary stock shortages without AI recovery.

        FOR v_item IN

            SELECT value

            FROM jsonb_array_elements(v_inventory_items)

            ORDER BY
                (value ->> 'productId') COLLATE "C"

        LOOP

            SELECT

                i.available_quantity

            INTO v_product

            FROM public.inventory i

            WHERE i.product_id =
                v_item ->> 'productId'

            FOR UPDATE;


            IF NOT FOUND

            THEN

                RAISE EXCEPTION 'INVENTORY_RECORD_MISSING'
                    USING ERRCODE = '23514';

            END IF;


            IF v_product.available_quantity <

                (v_item ->> 'quantity')::INTEGER

            THEN

                v_failure_code := 'INSUFFICIENT_STOCK';

                v_failure_message :=
                    'Requested product quantities are unavailable.';

                EXIT;

            END IF;

        END LOOP;


        IF v_failure_code IS NULL

        THEN

            v_inventory_result :=

                public.execute_inventory_batch(

                    'reserve',

                    p_checkout_id,

                    p_user_id,

                    v_inventory_items,

                    v_inventory_key,

                    v_checkout.correlation_id,

                    NULL::TEXT

                );


            IF v_inventory_result -> 'success'

                IS DISTINCT FROM 'true'::JSONB

            THEN

                RAISE EXCEPTION 'INVENTORY_RESERVATION_UNVERIFIED'
                    USING ERRCODE = '23514';

            END IF;


            IF v_inventory_result ->> 'checkoutId'

                IS DISTINCT FROM p_checkout_id::TEXT

                OR v_inventory_result ->> 'userId'

                    IS DISTINCT FROM p_user_id::TEXT

                OR v_inventory_result ->> 'operation'

                    IS DISTINCT FROM 'reserve'

                OR v_inventory_result -> 'replayed'

                    IS DISTINCT FROM 'false'::JSONB

            THEN

                RAISE EXCEPTION 'INVENTORY_RESULT_CONFLICT'
                    USING ERRCODE = '23514';

            END IF;

        END IF;

    END IF;


    -- ==================================================
    -- 8. HANDLE SAFE BUSINESS REJECTIONS
    -- ==================================================

    IF v_failure_code IS NOT NULL

    THEN

        UPDATE public.checkout_transactions

        SET

            status = 'failed',

            workflow_stage = 'failed',

            failure_code = v_failure_code,

            failure_message = v_failure_message,

            failed_at = clock_timestamp(),

            customer_action_required = TRUE,

            lease_token = NULL,

            lease_expires_at = NULL,

            next_attempt_at = NULL,

            version = version + 1

        WHERE id = p_checkout_id

            AND user_id = p_user_id

        RETURNING *

        INTO v_checkout;


        RETURN jsonb_build_object(

            'success', FALSE,

            'checkoutId', v_checkout.id,

            'status', v_checkout.status,

            'workflowStage', v_checkout.workflow_stage,

            'failureCode', v_failure_code,

            'failureMessage', v_failure_message,

            'paymentStatus', v_checkout.payment_status,

            'inventoryStatus', v_checkout.inventory_status,

            'safeToRetryWithNewCheckout', TRUE,

            'requiresRecovery', FALSE,

            'version', v_checkout.version

        );

    END IF;


    -- ==================================================
    -- 9. COMMIT PREPARED CHECKOUT CHECKPOINT
    -- ==================================================

    UPDATE public.checkout_transactions

    SET

        workflow_stage = 'inventory_reserved',

        inventory_status = 'reserved',

        authoritative_total_minor = v_total,

        pricing_summary = v_pricing,

        failure_code = NULL,

        failure_message = NULL,

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    RETURN jsonb_build_object(

        'success', TRUE,

        'checkoutId', v_checkout.id,

        'status', v_checkout.status,

        'workflowStage', v_checkout.workflow_stage,

        'inventoryStatus', v_checkout.inventory_status,

        'paymentStatus', v_checkout.payment_status,

        'pricing', v_checkout.pricing_summary,

        'inventory', v_inventory_result,

        'version', v_checkout.version,

        'replayed', FALSE

    );

END;

$_$;


--
-- Name: FUNCTION prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) IS 'Validates authoritative checkout pricing and delivery, then atomically reserves inventory under an execution lease.';


--
-- Name: prevent_passport_mutation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_passport_mutation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN

    RAISE EXCEPTION
        'Recovery Passport records are immutable'
        USING ERRCODE = '55000';

END;
$$;


--
-- Name: prevent_recovery_ledger_mutation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_recovery_ledger_mutation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$

BEGIN

    RAISE EXCEPTION

        'Recovery ledger records are append-only.'

        USING ERRCODE = '55000';

    RETURN NULL;

END;

$$;


--
-- Name: register_checkout_transaction(uuid, text, text, text, jsonb, jsonb, text, bigint, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text DEFAULT NULL::text, p_customer_note text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_request JSONB;

    v_request_hash TEXT;

    v_coupon_code TEXT;

    v_customer_note TEXT;

    v_address_id UUID;

    v_address public.addresses%ROWTYPE;

    v_address_snapshot JSONB;

    v_item JSONB;

    v_product_id TEXT;

    v_quantity NUMERIC;

    v_price NUMERIC;

    v_product_ids TEXT[] := ARRAY[]::TEXT[];

    v_items JSONB;

    v_replayed BOOLEAN := FALSE;

BEGIN

    -- ==================================================
    -- 1. VALIDATE TRANSACTION IDENTITY
    -- ==================================================

    IF p_user_id IS NULL

        OR p_user_id =
            '00000000-0000-0000-0000-000000000000'

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_USER'
            USING ERRCODE = '22023';

    END IF;


    IF p_idempotency_key IS NULL

        OR p_idempotency_key
            !~ '^[A-Za-z0-9_-]{1,200}$'

    THEN

        RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY'
            USING ERRCODE = '22023';

    END IF;


    IF p_correlation_id IS NULL

        OR char_length(p_correlation_id)
            NOT BETWEEN 1 AND 200

        OR p_correlation_id <>
            btrim(p_correlation_id)

        OR p_correlation_id ~ '[[:cntrl:]]'

    THEN

        RAISE EXCEPTION 'INVALID_CORRELATION_ID'
            USING ERRCODE = '22023';

    END IF;


    IF p_fingerprint IS NULL

        OR char_length(p_fingerprint)
            NOT BETWEEN 1 AND 512

        OR p_fingerprint ~ '[[:cntrl:]]'

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_FINGERPRINT'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 2. VALIDATE PAYMENT AND PRICING INPUT
    -- ==================================================

    IF p_payment_method IS NULL

        OR p_payment_method NOT IN (

            'upi',

            'card',

            'net_banking',

            'wallet',

            'cash_on_delivery'

        )

    THEN

        RAISE EXCEPTION 'INVALID_PAYMENT_METHOD'
            USING ERRCODE = '22023';

    END IF;


    IF p_expected_total_minor IS NULL

        OR p_expected_total_minor <= 0

        OR p_expected_total_minor >
            9007199254740991

    THEN

        RAISE EXCEPTION 'INVALID_EXPECTED_TOTAL'
            USING ERRCODE = '22023';

    END IF;


    v_coupon_code := NULLIF(

        upper(btrim(p_coupon_code)),

        ''

    );


    IF v_coupon_code IS NOT NULL

        AND v_coupon_code NOT IN (

            'PHOENIX',

            'MNDSPIRIT',

            'BRAINOVISION'

        )

    THEN

        RAISE EXCEPTION 'INVALID_COUPON_CODE'
            USING ERRCODE = '22023';

    END IF;


    v_customer_note := NULLIF(

        btrim(p_customer_note),

        ''

    );


    IF v_customer_note IS NOT NULL

        AND char_length(v_customer_note) > 500

    THEN

        RAISE EXCEPTION 'INVALID_CUSTOMER_NOTE'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 3. VALIDATE REQUEST STRUCTURE
    -- ==================================================

    IF p_request_payload IS NULL

        OR jsonb_typeof(p_request_payload)
            <> 'object'

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_PAYLOAD'
            USING ERRCODE = '22023';

    END IF;


    IF octet_length(p_request_payload::TEXT)
        > 131072

    THEN

        RAISE EXCEPTION 'CHECKOUT_PAYLOAD_TOO_LARGE'
            USING ERRCODE = '22023';

    END IF;


    IF p_request_payload ->> 'currency'
        IS DISTINCT FROM 'INR'

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_CURRENCY'
            USING ERRCODE = '22023';

    END IF;


    v_items := p_request_payload -> 'items';


    IF v_items IS NULL

        OR jsonb_typeof(v_items) <> 'array'

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_ITEMS'
            USING ERRCODE = '22023';

    END IF;


    IF jsonb_array_length(v_items)
        NOT BETWEEN 1 AND 50

    THEN

        RAISE EXCEPTION 'INVALID_CHECKOUT_ITEM_COUNT'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 4. VALIDATE INDIVIDUAL CART ITEMS
    -- ==================================================

    FOR v_item IN

        SELECT value

        FROM jsonb_array_elements(v_items)

    LOOP

        IF jsonb_typeof(v_item) <> 'object'

        THEN

            RAISE EXCEPTION 'INVALID_CHECKOUT_ITEM'
                USING ERRCODE = '22023';

        END IF;


        v_product_id := v_item ->> 'productId';


        IF jsonb_typeof(v_item -> 'productId')
            IS DISTINCT FROM 'string'

            OR v_product_id IS NULL

            OR v_product_id
                !~ '^[A-Za-z0-9_-]{1,128}$'

        THEN

            RAISE EXCEPTION 'INVALID_PRODUCT_ID'
                USING ERRCODE = '22023';

        END IF;


        IF v_product_id = ANY(v_product_ids)

        THEN

            RAISE EXCEPTION 'DUPLICATE_CHECKOUT_PRODUCT'
                USING ERRCODE = '22023';

        END IF;


        v_product_ids := array_append(

            v_product_ids,

            v_product_id

        );


        -- Variants are not supported by the current
        -- inventory engine.

        IF v_item -> 'variantId' IS NOT NULL

            AND v_item -> 'variantId'
                <> 'null'::JSONB

        THEN

            RAISE EXCEPTION 'VARIANT_NOT_SUPPORTED'
                USING ERRCODE = '22023';

        END IF;


        IF jsonb_typeof(v_item -> 'quantity')
            IS DISTINCT FROM 'number'

        THEN

            RAISE EXCEPTION 'INVALID_PRODUCT_QUANTITY'
                USING ERRCODE = '22023';

        END IF;


        v_quantity :=
            (v_item ->> 'quantity')::NUMERIC;


        IF v_quantity <> trunc(v_quantity)

            OR v_quantity NOT BETWEEN 1 AND 10

        THEN

            RAISE EXCEPTION 'INVALID_PRODUCT_QUANTITY'
                USING ERRCODE = '22023';

        END IF;


        IF jsonb_typeof(
            v_item -> 'expectedUnitPrice'
        ) IS DISTINCT FROM 'number'

        THEN

            RAISE EXCEPTION 'INVALID_EXPECTED_PRICE'
                USING ERRCODE = '22023';

        END IF;


        v_price :=
            (v_item ->> 'expectedUnitPrice')::NUMERIC;


        IF v_price < 0

            OR v_price > 9999999999.99

            OR v_price <> round(v_price, 2)

        THEN

            RAISE EXCEPTION 'INVALID_EXPECTED_PRICE'
                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ==================================================
    -- 5. VALIDATE ADDRESS REFERENCE
    -- ==================================================

    IF p_shipping_address IS NULL

        OR jsonb_typeof(p_shipping_address)
            <> 'object'

        OR jsonb_typeof(
            p_shipping_address -> 'id'
        ) IS DISTINCT FROM 'string'

    THEN

        RAISE EXCEPTION 'INVALID_SHIPPING_ADDRESS'
            USING ERRCODE = '22023';

    END IF;


    BEGIN

        v_address_id :=
            (p_shipping_address ->> 'id')::UUID;

    EXCEPTION

        WHEN invalid_text_representation THEN

            RAISE EXCEPTION 'INVALID_ADDRESS_ID'
                USING ERRCODE = '22023';

    END;


    IF v_address_id IS NULL

        OR v_address_id =
            '00000000-0000-0000-0000-000000000000'

    THEN

        RAISE EXCEPTION 'INVALID_ADDRESS_ID'
            USING ERRCODE = '22023';

    END IF;


    -- ==================================================
    -- 6. BUILD CANONICAL REQUEST
    -- ==================================================

    SELECT jsonb_agg(

        jsonb_build_object(

            'productId',
                value ->> 'productId',

            'variantId',
                NULL::TEXT,

            'quantity',
                (value ->> 'quantity')::INTEGER,

            'expectedUnitPrice',
                round(
                    (value ->> 'expectedUnitPrice')::NUMERIC,
                    2
                )

        )

        ORDER BY
            (value ->> 'productId') COLLATE "C"

    )

    INTO v_items

    FROM jsonb_array_elements(v_items);


    v_request := jsonb_build_object(

        'userId', p_user_id,

        'items', v_items,

        'shippingAddressId', v_address_id,

        'paymentMethod', p_payment_method,

        'expectedTotalMinor', p_expected_total_minor,

        'couponCode', v_coupon_code,

        'customerNote', v_customer_note,

        'currency', 'INR',

        'fingerprint', p_fingerprint

    );


    v_request_hash := encode(

        sha256(

            convert_to(
                v_request::TEXT,
                'UTF8'
            )

        ),

        'hex'

    );


    -- ==================================================
    -- 7. SERIALIZE IDEMPOTENCY KEY
    -- ==================================================

    PERFORM pg_advisory_xact_lock(

        hashtextextended(

            'autoheal:checkout:key:'
                || p_idempotency_key,

            0

        )

    );


    -- ==================================================
    -- 8. VERIFY ACTIVE CUSTOMER
    -- ==================================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_user_id

        AND role = 'customer'

        AND status = 'active'

    FOR SHARE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_CUSTOMER_NOT_ALLOWED'
            USING ERRCODE = '42501';

    END IF;


    -- ==================================================
    -- 9. CHECK EXISTING TRANSACTION
    -- ==================================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE idempotency_key = p_idempotency_key;


    IF FOUND

    THEN

        IF v_checkout.user_id <> p_user_id

        THEN

            RAISE EXCEPTION 'CHECKOUT_ACCESS_DENIED'
                USING ERRCODE = '42501';

        END IF;


        IF v_checkout.request_hash
            <> v_request_hash

            OR v_checkout.request_payload
                IS DISTINCT FROM v_request

            OR v_checkout.correlation_id
                <> p_correlation_id

        THEN

            RAISE EXCEPTION 'CHECKOUT_IDEMPOTENCY_CONFLICT'
                USING ERRCODE = '23505';

        END IF;


        v_replayed := TRUE;


    ELSE

        -- ==================================================
        -- 10. SERIALIZE NEW CHECKOUTS PER CUSTOMER
        -- ==================================================

        PERFORM pg_advisory_xact_lock(

            hashtextextended(

                'autoheal:checkout:user:'
                    || p_user_id::TEXT,

                0

            )

        );


        IF EXISTS (

            SELECT 1

            FROM public.checkout_transactions

            WHERE user_id = p_user_id

                AND status IN (

                    'processing',

                    'recovering',

                    'reconciliation_required'

                )

        )

        THEN

            RAISE EXCEPTION 'UNRESOLVED_CHECKOUT_EXISTS'
                USING ERRCODE = '23505';

        END IF;


        -- ==================================================
        -- 11. VERIFY ADDRESS OWNERSHIP
        -- ==================================================

        SELECT *

        INTO v_address

        FROM public.addresses

        WHERE id = v_address_id

            AND user_id = p_user_id

        FOR SHARE;


        IF NOT FOUND

        THEN

            RAISE EXCEPTION 'SHIPPING_ADDRESS_NOT_FOUND'
                USING ERRCODE = 'P0002';

        END IF;


        -- Never trust customer-supplied address fields.

        v_address_snapshot := jsonb_strip_nulls(

            jsonb_build_object(

                'id', v_address.id,

                'userId', v_address.user_id,

                'fullName', v_address.full_name,

                'phone', v_address.phone,

                'email', v_address.email,

                'addressLine1',
                    v_address.address_line_1,

                'addressLine2',
                    v_address.address_line_2,

                'landmark', v_address.landmark,

                'city', v_address.city,

                'state', v_address.state,

                'postalCode', v_address.postal_code,

                'country', v_address.country,

                'type', v_address.type,

                'isDefault', v_address.is_default

            )

        );


        -- ==================================================
        -- 12. CREATE DURABLE CHECKOUT RECORD
        -- ==================================================

        INSERT INTO public.checkout_transactions (

            user_id,

            idempotency_key,

            correlation_id,

            fingerprint,

            request_hash,

            status,

            workflow_stage,

            payment_method,

            payment_status,

            inventory_status,

            currency,

            expected_total_minor,

            coupon_code,

            customer_note,

            request_payload,

            shipping_address,

            metadata

        )

        VALUES (

            p_user_id,

            p_idempotency_key,

            p_correlation_id,

            p_fingerprint,

            v_request_hash,

            'processing',

            'received',

            p_payment_method,

            'pending',

            'not_reserved',

            'INR',

            p_expected_total_minor,

            v_coupon_code,

            v_customer_note,

            v_request,

            v_address_snapshot,

            jsonb_build_object(

                'engineVersion', '1.0.0',

                'paymentMode', 'simulation',

                'registrationSource', 'checkout_api'

            )

        )

        RETURNING *

        INTO v_checkout;

    END IF;


    -- ==================================================
    -- 13. RETURN TRANSACTION IDENTITY
    -- ==================================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'checkoutId', v_checkout.id,

        'userId', v_checkout.user_id,

        'idempotencyKey',
            v_checkout.idempotency_key,

        'correlationId',
            v_checkout.correlation_id,

        'fingerprint',
            v_checkout.fingerprint,

        'status',
            v_checkout.status,

        'workflowStage',
            v_checkout.workflow_stage,

        'paymentStatus',
            v_checkout.payment_status,

        'inventoryStatus',
            v_checkout.inventory_status,

        'expectedTotalMinor',
            v_checkout.expected_total_minor,

        'authoritativeTotalMinor',
            v_checkout.authoritative_total_minor,

        'orderId',
            v_checkout.order_id,

        'paymentId',
            v_checkout.payment_id,

        'recoveryId',
            v_checkout.recovery_id,

        'version',
            v_checkout.version,

        'createdAt',
            v_checkout.created_at,

        'updatedAt',
            v_checkout.updated_at,

        'replayed',
            v_replayed

    );

END;

$_$;


--
-- Name: FUNCTION register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text, p_customer_note text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text, p_customer_note text) IS 'Atomically registers or replays an owned checkout transaction without executing payment or inventory mutations.';


--
-- Name: register_recovery_incident(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_recovery_incident(p_checkout_id uuid, p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_incident public.recovery_incidents%ROWTYPE;

    v_injection_id UUID;

    v_incident_type TEXT;

    v_severity TEXT;

    v_failure_code TEXT;

    v_failure_message TEXT;

    v_now TIMESTAMPTZ;

BEGIN

    -- ==============================================
    -- 1. VALIDATE REQUEST
    -- ==============================================

    IF p_checkout_id IS NULL

       OR p_user_id IS NULL

    THEN

        RAISE EXCEPTION 'Invalid recovery identity.'

        USING ERRCODE = '22023';

    END IF;


    -- ==============================================
    -- 2. LOCK AUTHORITATIVE CHECKOUT
    -- ==============================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION 'Checkout not found.'

        USING ERRCODE = 'P0002';

    END IF;


    -- ==============================================
    -- 3. IDEMPOTENT INCIDENT REPLAY
    -- ==============================================

    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE checkout_id = p_checkout_id;


    IF FOUND THEN

        IF v_incident.user_id

            IS DISTINCT FROM p_user_id

           OR v_incident.id

            IS DISTINCT FROM v_checkout.recovery_id

           OR v_incident.correlation_id

            IS DISTINCT FROM v_checkout.correlation_id

        THEN

            RAISE EXCEPTION

                'Recovery incident identity mismatch.'

                USING ERRCODE = '23514';

        END IF;


        RETURN jsonb_build_object(

            'success', TRUE,

            'recoveryId', v_incident.id,

            'checkoutId', v_incident.checkout_id,

            'userId', v_incident.user_id,

            'status', v_incident.status,

            'incidentType', v_incident.incident_type,

            'version', v_incident.version,

            'replayed', TRUE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    -- ==============================================
    -- 4. VERIFY RECOVERY ELIGIBILITY
    -- ==============================================

    IF v_checkout.status NOT IN (

        'recovering',

        'reconciliation_required'

    )

    THEN

        RAISE EXCEPTION

            'Checkout is not eligible for recovery.'

            USING ERRCODE = '55000';

    END IF;


    IF v_checkout.customer_action_required IS TRUE

    THEN

        RAISE EXCEPTION

            'Customer action is required.'

            USING ERRCODE = '55000';

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.lease_token IS NOT NULL

       AND v_checkout.lease_expires_at > v_now

    THEN

        RAISE EXCEPTION

            'Checkout execution lease is active.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 5. VERIFY PAYMENT OWNERSHIP
    -- ==============================================

    IF v_checkout.payment_id IS NOT NULL

    THEN

        PERFORM 1

        FROM public.payment_transactions p

        WHERE p.id = v_checkout.payment_id

          AND p.checkout_id = p_checkout_id

          AND p.user_id = p_user_id

          AND p.is_simulated IS TRUE

          AND p.provider = 'autoheal_simulator'

        FOR SHARE;


        IF NOT FOUND THEN

            RAISE EXCEPTION

                'Payment evidence identity mismatch.'

                USING ERRCODE = '23514';

        END IF;

    END IF;


    -- ==============================================
    -- 6. VERIFY ORDER OWNERSHIP
    -- ==============================================

    IF v_checkout.order_id IS NOT NULL

    THEN

        PERFORM 1

        FROM public.orders o

        WHERE o.id = v_checkout.order_id

          AND o.checkout_id = p_checkout_id

          AND o.user_id = p_user_id

        FOR SHARE;


        IF NOT FOUND THEN

            RAISE EXCEPTION

                'Order evidence identity mismatch.'

                USING ERRCODE = '23514';

        END IF;

    END IF;


    -- ==============================================
    -- 7. FIND CONTROLLED FAILURE EVIDENCE
    -- ==============================================

    SELECT id

    INTO v_injection_id

    FROM public.chaos_injections

    WHERE checkout_id = p_checkout_id

      AND target_user_id = p_user_id

      AND correlation_id = v_checkout.correlation_id

      AND status = 'triggered'

      AND is_simulated IS TRUE;


    -- ==============================================
    -- 8. CLASSIFY INCIDENT
    -- ==============================================

    IF v_checkout.payment_status = 'paid'

       AND v_checkout.payment_id IS NOT NULL

       AND v_checkout.order_id IS NULL

    THEN

        v_incident_type :=

            'payment_success_order_missing';

        v_severity := 'critical';


    ELSIF v_checkout.payment_status IN (

        'processing',

        'authorized',

        'recovering'

    )

    THEN

        v_incident_type :=

            'payment_outcome_unknown';

        v_severity := 'critical';


    ELSIF v_checkout.inventory_status IN (

        'unknown',

        'expired'

    )

    THEN

        v_incident_type :=

            'inventory_inconsistency';

        v_severity := 'high';


    ELSIF v_checkout.order_id IS NOT NULL

    THEN

        v_incident_type :=

            'order_outcome_unknown';

        v_severity := 'high';


    ELSE

        v_incident_type :=

            'interrupted_checkout';

        v_severity := 'high';

    END IF;


    v_failure_code := LEFT(

        COALESCE(

            NULLIF(

                btrim(v_checkout.failure_code),

                ''

            ),

            'RECOVERY_REQUIRED'

        ),

        100

    );


    -- Use a sanitized message rather than exposing
    -- arbitrary internal exception information.

    v_failure_message :=

        'Checkout requires controlled recovery analysis.';


    -- ==============================================
    -- 9. ASSIGN DURABLE RECOVERY ID
    -- ==============================================

    IF v_checkout.recovery_id IS NULL

    THEN

        UPDATE public.checkout_transactions

        SET

            recovery_id = gen_random_uuid(),

            recovery_count = recovery_count + 1,

            version = version + 1

        WHERE id = p_checkout_id

          AND user_id = p_user_id

        RETURNING *

        INTO v_checkout;

    END IF;


    -- ==============================================
    -- 10. REGISTER RECOVERY INCIDENT
    -- ==============================================

    INSERT INTO public.recovery_incidents (

        id,

        checkout_id,

        user_id,

        correlation_id,

        payment_id,

        order_id,

        injection_id,

        incident_type,

        severity,

        status,

        failure_code,

        failure_message,

        recovery_stage,

        guardian_decision,

        verification_status,

        attempt_count,

        max_attempts,

        customer_action_required,

        manual_review_required,

        is_simulated,

        real_money_moved,

        next_attempt_at,

        detected_at

    )

    VALUES (

        v_checkout.recovery_id,

        p_checkout_id,

        p_user_id,

        v_checkout.correlation_id,

        v_checkout.payment_id,

        v_checkout.order_id,

        v_injection_id,

        v_incident_type,

        v_severity,

        'detected',

        v_failure_code,

        v_failure_message,

        'detection',

        'pending',

        'pending',

        0,

        3,

        FALSE,

        FALSE,

        TRUE,

        FALSE,

        GREATEST(

            v_now,

            COALESCE(

                v_checkout.next_attempt_at,

                v_now

            )

        ),

        v_now

    )

    RETURNING *

    INTO v_incident;


    -- ==============================================
    -- 11. ATOMIC FIRST AUDIT EVENT
    -- ==============================================

    INSERT INTO public.recovery_events (

        recovery_id,

        user_id,

        sequence_number,

        correlation_id,

        idempotency_key,

        event_type,

        recovery_stage,

        event_source,

        severity,

        title,

        description,

        customer_visible,

        attempt_number,

        metadata,

        is_simulated

    )

    VALUES (

        v_incident.id,

        p_user_id,

        1,

        v_checkout.correlation_id,

        'recovery:' ||

            v_incident.id::TEXT ||

            ':incident-detected',

        'incident_detected',

        'detection',

        'failure_detector',

        'warning',

        'Checkout interruption detected',

        'The transaction has been identified for safe recovery analysis.',

        TRUE,

        0,

        jsonb_build_object(

            'checkoutId', p_checkout_id,

            'incidentType', v_incident_type,

            'paymentStatus', v_checkout.payment_status,

            'inventoryStatus', v_checkout.inventory_status,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        ),

        TRUE

    );


    -- ==============================================
    -- 12. RETURN REGISTERED INCIDENT
    -- ==============================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'recoveryId', v_incident.id,

        'checkoutId', p_checkout_id,

        'userId', p_user_id,

        'correlationId', v_checkout.correlation_id,

        'incidentType', v_incident_type,

        'severity', v_severity,

        'status', v_incident.status,

        'recoveryStage', v_incident.recovery_stage,

        'version', v_incident.version,

        'checkoutVersion', v_checkout.version,

        'nextAttemptAt', v_incident.next_attempt_at,

        'replayed', FALSE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: FUNCTION register_recovery_incident(p_checkout_id uuid, p_user_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.register_recovery_incident(p_checkout_id uuid, p_user_id uuid) IS 'Registers an eligible checkout recovery incident
and its initial audit event atomically, without
executing recovery or creating another payment.';


--
-- Name: release_checkout_lease(uuid, uuid, uuid, bigint, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_now TIMESTAMPTZ;

BEGIN

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_lease_token IS NULL
        OR p_expected_version IS NULL
        OR p_expected_version < 1
        OR p_retry_delay_seconds IS NULL
        OR p_retry_delay_seconds NOT BETWEEN 0 AND 3600

    THEN

        RAISE EXCEPTION 'INVALID_LEASE_RELEASE'
            USING ERRCODE = '22023';

    END IF;


    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.version <> p_expected_version

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.status NOT IN (

            'processing',

            'recovering',

            'reconciliation_required'

        )

    THEN

        RETURN jsonb_build_object(

            'released', FALSE,

            'reason', 'lease_or_version_conflict',

            'checkoutId', v_checkout.id,

            'version', v_checkout.version

        );

    END IF;


    UPDATE public.checkout_transactions

    SET

        lease_token = NULL,

        lease_expires_at = NULL,

        next_attempt_at =

            CASE

                WHEN p_retry_delay_seconds > 0

                THEN v_now + make_interval(

                    secs => p_retry_delay_seconds

                )

                ELSE NULL

            END,

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    RETURN jsonb_build_object(

        'released', TRUE,

        'checkoutId', v_checkout.id,

        'status', v_checkout.status,

        'nextAttemptAt',
            v_checkout.next_attempt_at,

        'version', v_checkout.version

    );

END;

$$;


--
-- Name: FUNCTION release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer) IS 'Releases checkout execution ownership and optionally schedules retry.';


--
-- Name: renew_checkout_lease(uuid, uuid, uuid, bigint, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer DEFAULT 120) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_checkout public.checkout_transactions%ROWTYPE;

    v_now TIMESTAMPTZ;

BEGIN

    IF p_checkout_id IS NULL
        OR p_user_id IS NULL
        OR p_lease_token IS NULL
        OR p_expected_version IS NULL
        OR p_expected_version < 1
        OR p_lease_seconds IS NULL
        OR p_lease_seconds NOT BETWEEN 15 AND 300

    THEN

        RAISE EXCEPTION 'INVALID_LEASE_RENEWAL'
            USING ERRCODE = '22023';

    END IF;


    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND

    THEN

        RAISE EXCEPTION 'CHECKOUT_NOT_FOUND'
            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    IF v_checkout.lease_token
            IS DISTINCT FROM p_lease_token

        OR v_checkout.lease_expires_at IS NULL

        OR v_checkout.lease_expires_at <= v_now

        OR v_checkout.version <> p_expected_version

        OR v_checkout.status NOT IN (

            'processing',

            'recovering',

            'reconciliation_required'

        )

    THEN

        RETURN jsonb_build_object(

            'renewed', FALSE,

            'reason', 'lease_or_version_conflict',

            'checkoutId', v_checkout.id,

            'version', v_checkout.version

        );

    END IF;


    UPDATE public.checkout_transactions

    SET

        lease_expires_at = GREATEST(

            lease_expires_at,

            v_now + make_interval(
                secs => p_lease_seconds
            )

        ),

        version = version + 1

    WHERE id = p_checkout_id

        AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    RETURN jsonb_build_object(

        'renewed', TRUE,

        'checkoutId', v_checkout.id,

        'leaseToken', v_checkout.lease_token,

        'leaseExpiresAt',
            v_checkout.lease_expires_at,

        'version', v_checkout.version

    );

END;

$$;


--
-- Name: FUNCTION renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer) IS 'Renews a valid checkout execution lease using optimistic concurrency.';


--
-- Name: retry_missing_recovery_passports(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.retry_missing_recovery_passports(p_limit integer DEFAULT 20) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET "TimeZone" TO 'UTC'
    AS $$
DECLARE
    v_incident RECORD;
    v_result JSONB;

    v_processed INTEGER := 0;
    v_generated INTEGER := 0;
    v_replayed INTEGER := 0;
    v_failed INTEGER := 0;

    v_errors JSONB := '[]'::JSONB;
BEGIN

    IF p_limit IS NULL
       OR p_limit < 1
       OR p_limit > 100 THEN

        RAISE EXCEPTION
            'Retry limit must be between 1 and 100';

    END IF;

    IF NOT pg_try_advisory_xact_lock(
        hashtext('autoheal-passport-retry')::BIGINT
    ) THEN

        RETURN jsonb_build_object(
            'success', TRUE,
            'skipped', TRUE,
            'reason', 'RETRY_ALREADY_RUNNING',
            'isSimulated', TRUE,
            'realMoneyMoved', FALSE
        );

    END IF;

    FOR v_incident IN

        SELECT
            r.id,
            r.user_id

        FROM public.recovery_incidents AS r

        WHERE r.status = 'resolved'
          AND r.recovery_stage = 'completed'
          AND r.verification_status = 'passed'
          AND r.guardian_decision = 'approved'
          AND r.proposed_action = 'complete_missing_order'
          AND r.manual_review_required IS FALSE
          AND r.customer_action_required IS FALSE
          AND r.is_simulated IS TRUE
          AND r.real_money_moved IS FALSE

          AND NOT EXISTS (
              SELECT 1
              FROM public.recovery_passports AS p
              WHERE p.recovery_id = r.id
          )

        ORDER BY r.resolved_at ASC, r.id ASC

        LIMIT p_limit

    LOOP

        v_processed := v_processed + 1;

        BEGIN

            v_result :=
                public.generate_recovery_passport(
                    v_incident.id,
                    v_incident.user_id
                );

            IF (v_result->>'success')::BOOLEAN
                IS DISTINCT FROM TRUE THEN

                RAISE EXCEPTION
                    'Passport generation unsuccessful';

            END IF;

            IF (v_result->>'replayed')::BOOLEAN
                IS TRUE THEN

                v_replayed := v_replayed + 1;

            ELSE

                v_generated := v_generated + 1;

            END IF;

        EXCEPTION WHEN OTHERS THEN

            v_failed := v_failed + 1;

            v_errors := v_errors ||
                jsonb_build_array(
                    jsonb_build_object(
                        'recoveryId', v_incident.id,
                        'errorCode', SQLSTATE
                    )
                );

        END;

    END LOOP;

    RETURN jsonb_build_object(
        'success', v_failed = 0,
        'skipped', FALSE,
        'processed', v_processed,
        'generated', v_generated,
        'replayed', v_replayed,
        'failed', v_failed,
        'errors', v_errors,
        'isSimulated', TRUE,
        'realMoneyMoved', FALSE,
        'completedAt', clock_timestamp()
    );

END;
$$;


--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

-- Supabase-managed RLS function intentionally excluded.


--
-- Name: schedule_recovery_retry(uuid, uuid, bigint, bigint, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_checkout public.checkout_transactions%ROWTYPE;

    v_checkout_id UUID;

    v_now TIMESTAMPTZ;

    v_next_attempt TIMESTAMPTZ;

    v_retry_allowed BOOLEAN;

    v_delay_seconds INTEGER;

    v_sequence BIGINT;

    v_failure_code TEXT;

    v_status TEXT;

BEGIN

    -- ==============================================
    -- 1. VALIDATE REQUEST
    -- ==============================================

    IF p_recovery_id IS NULL

       OR p_user_id IS NULL

       OR p_expected_version IS NULL

       OR p_expected_version < 1

       OR p_expected_checkout_version IS NULL

       OR p_expected_checkout_version < 1

       OR p_failure_code IS NULL

       OR p_failure_code !~ '^[A-Z0-9_]{1,100}$'

    THEN

        RAISE EXCEPTION

            'Invalid recovery retry request.'

            USING ERRCODE = '22023';

    END IF;


    v_failure_code := p_failure_code;


    SELECT checkout_id

    INTO v_checkout_id

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ==============================================
    -- 2. LOCK CHECKOUT AND INCIDENT
    -- ==============================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = v_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Checkout not found.'

            USING ERRCODE = 'P0002';

    END IF;


    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    v_now := clock_timestamp();


    -- ==============================================
    -- 3. VERIFY IDENTITY AND VERSION
    -- ==============================================

    IF v_checkout.recovery_id

        IS DISTINCT FROM p_recovery_id

       OR v_checkout.version

        IS DISTINCT FROM p_expected_checkout_version

       OR v_incident.version

        IS DISTINCT FROM p_expected_version

    THEN

        RAISE EXCEPTION

            'Recovery retry context is stale.'

            USING ERRCODE = '40001';

    END IF;


    -- ==============================================
    -- 4. PROTECT TERMINAL INCIDENTS
    -- ==============================================

    IF v_incident.status IN (

        'resolved',

        'failed',

        'manual_review'

    )

    THEN

        RAISE EXCEPTION

            'Terminal recovery incident cannot be retried.'

            USING ERRCODE = '55000';

    END IF;


    -- Completed orders must go directly to
    -- independent verification, never re-execution.

    IF v_checkout.status = 'completed'

       OR v_checkout.order_id IS NOT NULL

       OR EXISTS (

           SELECT 1

           FROM public.orders

           WHERE checkout_id = v_checkout_id

       )

    THEN

        RAISE EXCEPTION

            'Existing order requires verification, not retry.'

            USING ERRCODE = '55000';

    END IF;


    IF v_checkout.status NOT IN (

        'processing',

        'recovering',

        'reconciliation_required'

    )

    THEN

        RAISE EXCEPTION

            'Checkout is not eligible for recovery retry.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 5. VERIFY WORKER LEASE
    -- ==============================================

    IF v_checkout.lease_token IS NOT NULL

       AND v_checkout.lease_expires_at > v_now

    THEN

        IF p_checkout_lease_token

            IS DISTINCT FROM v_checkout.lease_token

        THEN

            RAISE EXCEPTION

                'Another worker owns the checkout lease.'

                USING ERRCODE = '55000';

        END IF;

    ELSE

        -- Expired or absent leases may only be
        -- recovered through the interruption path.

        IF p_checkout_lease_token IS NOT NULL

           OR v_failure_code <> 'WORKER_INTERRUPTED'

        THEN

            RAISE EXCEPTION

                'Interrupted worker recovery required.'

                USING ERRCODE = '55000';

        END IF;

    END IF;


    -- Prevent repeated scheduling of an attempt
    -- that has already been reset.

    IF v_incident.recovery_stage = 'detection'

       AND v_incident.status IN (

           'detected',

           'retry_scheduled'

       )

    THEN

        RAISE EXCEPTION

            'Recovery attempt is already scheduled.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 6. DETERMINE RETRY ELIGIBILITY
    -- ==============================================

    v_retry_allowed := COALESCE(

        v_incident.attempt_count

            < v_incident.max_attempts

        AND v_incident.attempt_count >= 1

        AND v_incident.incident_type =

            'payment_success_order_missing'

        AND v_checkout.workflow_stage =

            'payment_confirmed'

        AND v_checkout.payment_status = 'paid'

        AND v_checkout.inventory_status = 'reserved'

        AND v_checkout.customer_action_required

            IS FALSE

        AND v_incident.customer_action_required

            IS FALSE

        AND v_incident.manual_review_required

            IS FALSE

        AND v_incident.guardian_decision <> 'rejected'

        AND v_checkout.payment_id IS NOT NULL

        AND v_checkout.payment_id = v_incident.payment_id

        AND v_checkout.authoritative_total_minor =

            v_checkout.expected_total_minor

        AND v_incident.is_simulated IS TRUE

        AND v_incident.real_money_moved IS FALSE

        AND v_failure_code IN (

            'WORKER_INTERRUPTED',

            'AI_SERVICE_TIMEOUT',

            'AI_SERVICE_UNAVAILABLE',

            'DATABASE_TEMPORARY_UNAVAILABLE',

            'RECOVERY_EXECUTION_TIMEOUT',

            'RECOVERY_OUTCOME_UNKNOWN'

        )

        AND EXISTS (

            SELECT 1

            FROM public.payment_transactions p

            WHERE p.id = v_checkout.payment_id

              AND p.checkout_id = v_checkout_id

              AND p.user_id = p_user_id

              AND p.status = 'paid'

              AND p.provider = 'autoheal_simulator'

              AND p.is_simulated IS TRUE

              AND p.refunded_amount_minor = 0

              AND p.order_id IS NULL

              AND p.paid_at IS NOT NULL

              AND p.method = v_checkout.payment_method

              AND p.method <> 'cash_on_delivery'

              AND p.currency = v_checkout.currency

              AND p.amount_minor =

                  v_checkout.authoritative_total_minor

        )

        AND EXISTS (

            SELECT 1

            FROM public.inventory_reservations r

            WHERE r.checkout_id = v_checkout_id

              AND r.user_id = p_user_id

              AND r.status = 'reserved'

              AND r.expires_at > v_now

        )

        AND NOT EXISTS (

            SELECT 1

            FROM public.inventory_reservations r

            WHERE r.checkout_id = v_checkout_id

              AND (

                  r.user_id IS DISTINCT FROM p_user_id

                  OR r.status <> 'reserved'

                  OR r.expires_at IS NULL

                  OR r.expires_at <= v_now

              )

        ),

        FALSE

    );


    -- ==============================================
    -- 7. EXPONENTIAL RETRY BACKOFF
    -- ==============================================

    IF v_retry_allowed THEN

        v_delay_seconds := LEAST(

            60,

            5 * (

                2 ^ GREATEST(

                    v_incident.attempt_count - 1,

                    0

                )

            )::INTEGER

        );


        v_next_attempt :=

            v_now + make_interval(

                secs => v_delay_seconds

            );


        -- Do not schedule recovery beyond the
        -- reservation expiration boundary.

        IF EXISTS (

            SELECT 1

            FROM public.inventory_reservations

            WHERE checkout_id = v_checkout_id

              AND expires_at <= v_next_attempt

        )

        THEN

            v_retry_allowed := FALSE;

        END IF;

    END IF;


    IF NOT v_retry_allowed THEN

        v_next_attempt := NULL;

        v_delay_seconds := NULL;

    END IF;


    v_status := CASE

        WHEN v_retry_allowed THEN 'retry_scheduled'

        ELSE 'manual_review'

    END;


    -- ==============================================
    -- 8. RESET INCIDENT SAFELY
    -- ==============================================

    UPDATE public.recovery_incidents

    SET

        status = v_status,

        recovery_stage = CASE

            WHEN v_retry_allowed THEN 'detection'

            ELSE 'escalation'

        END,

        guardian_decision = 'pending',

        verification_status = 'pending',

        proposed_action = NULL,

        root_cause = NULL,

        diagnosis_confidence = NULL,

        evidence_snapshot = '{}'::JSONB,

        diagnosis = '{}'::JSONB,

        recovery_plan = '{}'::JSONB,

        simulation_result = '{}'::JSONB,

        guardian_result = '{}'::JSONB,

        verification_result = '{}'::JSONB,

        manual_review_required = NOT v_retry_allowed,

        next_attempt_at = v_next_attempt,

        version = version + 1

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    RETURNING *

    INTO v_incident;


    -- ==============================================
    -- 9. RELEASE CHECKOUT LEASE
    -- ==============================================

    UPDATE public.checkout_transactions

    SET

        status = CASE

            WHEN v_retry_allowed THEN 'recovering'

            ELSE 'reconciliation_required'

        END,

        lease_token = NULL,

        lease_expires_at = NULL,

        next_attempt_at = v_next_attempt,

        failure_code = v_failure_code,

        failure_message = CASE

            WHEN v_retry_allowed THEN

                'Recovery retry scheduled.'

            ELSE

                'Transaction requires manual review.'

        END,

        version = version + 1

    WHERE id = v_checkout_id

      AND user_id = p_user_id

    RETURNING *

    INTO v_checkout;


    -- ==============================================
    -- 10. RECORD RECOVERY AUDIT EVENT
    -- ==============================================

    SELECT COALESCE(MAX(sequence_number), 0) + 1

    INTO v_sequence

    FROM public.recovery_events

    WHERE recovery_id = p_recovery_id;


    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':retry:' ||

            v_incident.version::TEXT,

        CASE

            WHEN v_retry_allowed THEN 'retry_scheduled'

            ELSE 'manual_review_required'

        END,

        v_incident.recovery_stage,

        'worker',

        'warning',

        CASE

            WHEN v_retry_allowed THEN

                'Recovery retry scheduled'

            ELSE

                'Manual review required'

        END,

        CASE

            WHEN v_retry_allowed THEN

                'Recovery will resume after a controlled delay.'

            ELSE

                'Automatic recovery stopped to protect transaction integrity.'

        END,

        TRUE,

        v_incident.attempt_count,

        jsonb_build_object(

            'failureCode', v_failure_code,

            'retryAllowed', v_retry_allowed,

            'attemptCount', v_incident.attempt_count,

            'maxAttempts', v_incident.max_attempts,

            'nextAttemptAt', v_next_attempt,

            'delaySeconds', v_delay_seconds,

            'previousAuthorizationInvalidated', TRUE

        ),

        TRUE

    );


    -- ==============================================
    -- 11. RETURN RECOVERY SCHEDULING RESULT
    -- ==============================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'status', v_incident.status,

        'recoveryStage', v_incident.recovery_stage,

        'retryScheduled', v_retry_allowed,

        'manualReviewRequired', NOT v_retry_allowed,

        'attemptCount', v_incident.attempt_count,

        'maxAttempts', v_incident.max_attempts,

        'nextAttemptAt', v_next_attempt,

        'delaySeconds', v_delay_seconds,

        'version', v_incident.version,

        'checkoutVersion', v_checkout.version,

        'executionAuthorized', FALSE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$_$;


--
-- Name: FUNCTION schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text) IS 'Invalidates stale recovery authorization, schedules
controlled retries and escalates unsafe or exhausted
recovery attempts without creating another payment.';


--
-- Name: set_default_customer_address(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_default_customer_address(p_customer_id uuid, p_address_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_address public.addresses%ROWTYPE;

    v_default_count INTEGER;

BEGIN

    -- ========================================
    -- 2. VALIDATE CUSTOMER IDENTITY
    -- ========================================

    IF p_customer_id IS NULL

        OR p_customer_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid customer identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 3. VALIDATE ADDRESS IDENTITY
    -- ========================================

    IF p_address_id IS NULL

        OR p_address_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid address identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 4. LOCK ACTIVE CUSTOMER ACCOUNT
    -- ========================================
    --
    -- All four address mutation functions
    -- use the same customer profile lock.
    -- ========================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_customer_id

        AND role = 'customer'

        AND status = 'active'

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Active customer account unavailable.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 5. VERIFY ADDRESS OWNERSHIP
    -- ========================================

    SELECT *

    INTO v_address

    FROM public.addresses

    WHERE id = p_address_id

        AND user_id = p_customer_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer address not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 6. SWITCH DEFAULT ADDRESS
    -- ========================================
    --
    -- Avoid unnecessary database updates
    -- when the selected address is already
    -- the default.
    -- ========================================

    IF NOT v_address.is_default THEN

        -- Clear the previous default.

        UPDATE public.addresses

        SET is_default = FALSE

        WHERE user_id = p_customer_id

            AND id <> p_address_id

            AND is_default = TRUE;


        -- Promote the selected address.

        UPDATE public.addresses

        SET is_default = TRUE

        WHERE id = p_address_id

            AND user_id = p_customer_id

        RETURNING *

        INTO v_address;


        IF NOT FOUND THEN

            RAISE EXCEPTION
                'Default address update failed.'

                USING ERRCODE = 'P0002';

        END IF;

    END IF;


    -- ========================================
    -- 7. VERIFY DEFAULT ADDRESS INTEGRITY
    -- ========================================

    SELECT COUNT(*)::INTEGER

    INTO v_default_count

    FROM public.addresses

    WHERE user_id = p_customer_id

        AND is_default = TRUE;


    IF v_default_count <> 1 THEN

        RAISE EXCEPTION
            'Default address integrity check failed.'

            USING ERRCODE = '23514';

    END IF;


    IF v_address.is_default IS DISTINCT FROM TRUE

    THEN

        RAISE EXCEPTION
            'Selected address is not the default.'

            USING ERRCODE = '23514';

    END IF;


    -- ========================================
    -- 8. RETURN UPDATED DEFAULT ADDRESS
    -- ========================================

    RETURN to_jsonb(v_address);

END;

$$;


--
-- Name: FUNCTION set_default_customer_address(p_customer_id uuid, p_address_id uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.set_default_customer_address(p_customer_id uuid, p_address_id uuid) IS 'Atomically switches the default delivery address for an active customer, verifies ownership and prevents duplicate default addresses. Backend execution only.';


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


--
-- Name: sync_profile_email(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_profile_email() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
    UPDATE public.profiles
    SET email = COALESCE(NEW.email, '')
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;


--
-- Name: update_customer_address(uuid, uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_address public.addresses%ROWTYPE;

    v_make_default BOOLEAN;

    v_key TEXT;

BEGIN

    -- ========================================
    -- 2. VALIDATE CUSTOMER IDENTITY
    -- ========================================

    IF p_customer_id IS NULL

        OR p_customer_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid customer identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 3. VALIDATE ADDRESS IDENTITY
    -- ========================================

    IF p_address_id IS NULL

        OR p_address_id =
            '00000000-0000-0000-0000-000000000000'::UUID

    THEN

        RAISE EXCEPTION
            'Invalid address identity.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 4. VALIDATE UPDATE PAYLOAD
    -- ========================================

    IF p_address IS NULL

        OR jsonb_typeof(p_address) <> 'object'

        OR p_address = '{}'::JSONB

    THEN

        RAISE EXCEPTION
            'Invalid address update payload.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 5. ADDRESS FIELD ALLOWLIST
    -- ========================================

    FOR v_key IN

        SELECT jsonb_object_keys(p_address)

    LOOP

        IF v_key NOT IN (

            'fullName',

            'phone',

            'email',

            'addressLine1',

            'addressLine2',

            'landmark',

            'city',

            'state',

            'postalCode',

            'country',

            'type',

            'isDefault'

        )

        THEN

            RAISE EXCEPTION
                'Unsupported address update field.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 6. VALIDATE NON-NULL STRING FIELDS
    -- ========================================

    FOREACH v_key IN ARRAY ARRAY[

        'fullName',

        'phone',

        'addressLine1',

        'city',

        'state',

        'postalCode',

        'country',

        'type'

    ]

    LOOP

        IF p_address ? v_key

            AND jsonb_typeof(
                p_address -> v_key
            ) IS DISTINCT FROM 'string'

        THEN

            RAISE EXCEPTION
                'Invalid address field value.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 7. VALIDATE OPTIONAL STRING FIELDS
    -- ========================================

    FOREACH v_key IN ARRAY ARRAY[

        'email',

        'addressLine2',

        'landmark'

    ]

    LOOP

        IF p_address ? v_key

            AND jsonb_typeof(
                p_address -> v_key
            ) NOT IN ('string', 'null')

        THEN

            RAISE EXCEPTION
                'Invalid optional address field.'

                USING ERRCODE = '22023';

        END IF;

    END LOOP;


    -- ========================================
    -- 8. VALIDATE DEFAULT ADDRESS FLAG
    -- ========================================

    IF p_address ? 'isDefault'

        AND jsonb_typeof(
            p_address -> 'isDefault'
        ) IS DISTINCT FROM 'boolean'

    THEN

        RAISE EXCEPTION
            'Invalid default address flag.'

            USING ERRCODE = '22023';

    END IF;


    -- ========================================
    -- 9. LOCK ACTIVE CUSTOMER ACCOUNT
    -- ========================================

    PERFORM 1

    FROM public.profiles

    WHERE id = p_customer_id

        AND role = 'customer'

        AND status = 'active'

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Active customer account unavailable.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 10. VERIFY ADDRESS OWNERSHIP
    -- ========================================

    SELECT *

    INTO v_address

    FROM public.addresses

    WHERE id = p_address_id

        AND user_id = p_customer_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer address not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 11. DETERMINE DEFAULT ADDRESS STATUS
    -- ========================================
    --
    -- Preserve the existing default address
    -- unless another address is explicitly
    -- selected as the new default.
    --
    -- A customer with saved addresses should
    -- always retain one default address.
    -- ========================================

    v_make_default :=

        v_address.is_default

        OR COALESCE(

            (p_address ->> 'isDefault')::BOOLEAN,

            FALSE

        )

        OR NOT EXISTS (

            SELECT 1

            FROM public.addresses

            WHERE user_id = p_customer_id

                AND is_default = TRUE

        );


    -- ========================================
    -- 12. CLEAR OTHER DEFAULT ADDRESSES
    -- ========================================

    IF v_make_default THEN

        UPDATE public.addresses

        SET is_default = FALSE

        WHERE user_id = p_customer_id

            AND id <> p_address_id

            AND is_default = TRUE;

    END IF;


    -- ========================================
    -- 13. ATOMIC PARTIAL ADDRESS UPDATE
    -- ========================================

    UPDATE public.addresses

    SET

        full_name = CASE

            WHEN p_address ? 'fullName'

            THEN btrim(
                p_address ->> 'fullName'
            )

            ELSE full_name

        END,


        phone = CASE

            WHEN p_address ? 'phone'

            THEN btrim(
                p_address ->> 'phone'
            )

            ELSE phone

        END,


        email = CASE

            WHEN p_address ? 'email'

            THEN NULLIF(

                lower(
                    btrim(
                        p_address ->> 'email'
                    )
                ),

                ''

            )

            ELSE email

        END,


        address_line_1 = CASE

            WHEN p_address ? 'addressLine1'

            THEN btrim(
                p_address ->> 'addressLine1'
            )

            ELSE address_line_1

        END,


        address_line_2 = CASE

            WHEN p_address ? 'addressLine2'

            THEN NULLIF(

                btrim(
                    p_address ->> 'addressLine2'
                ),

                ''

            )

            ELSE address_line_2

        END,


        landmark = CASE

            WHEN p_address ? 'landmark'

            THEN NULLIF(

                btrim(
                    p_address ->> 'landmark'
                ),

                ''

            )

            ELSE landmark

        END,


        city = CASE

            WHEN p_address ? 'city'

            THEN btrim(
                p_address ->> 'city'
            )

            ELSE city

        END,


        state = CASE

            WHEN p_address ? 'state'

            THEN btrim(
                p_address ->> 'state'
            )

            ELSE state

        END,


        postal_code = CASE

            WHEN p_address ? 'postalCode'

            THEN btrim(
                p_address ->> 'postalCode'
            )

            ELSE postal_code

        END,


        country = CASE

            WHEN p_address ? 'country'

            THEN btrim(
                p_address ->> 'country'
            )

            ELSE country

        END,


        type = CASE

            WHEN p_address ? 'type'

            THEN btrim(
                p_address ->> 'type'
            )

            ELSE type

        END,


        is_default = v_make_default


    WHERE id = p_address_id

        AND user_id = p_customer_id


    RETURNING *

    INTO v_address;


    -- ========================================
    -- 14. VERIFY UPDATE RESULT
    -- ========================================

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer address update failed.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ========================================
    -- 15. RETURN UPDATED ADDRESS
    -- ========================================

    RETURN to_jsonb(v_address);

END;

$$;


--
-- Name: FUNCTION update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb) IS 'Atomically updates a customer-owned address, preserves omitted fields, supports optional field clearing and manages default address selection. Backend execution only.';


--
-- Name: update_customer_preferences(uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_customer_preferences(p_customer_id uuid, p_preferences jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$

DECLARE

    v_key TEXT;

    v_value JSONB;

    v_preferences JSONB;

    v_allowed_keys CONSTANT TEXT[] := ARRAY[
        'language',
        'currency',
        'emailNotifications',
        'pushNotifications',
        'orderUpdates',
        'recoveryUpdates',
        'promotionalEmails'
    ];

BEGIN

    -- ========================================
    -- VALIDATE CUSTOMER IDENTITY
    -- ========================================

    IF p_customer_id IS NULL
        OR p_customer_id =
            '00000000-0000-0000-0000-000000000000'::UUID
    THEN

        RAISE EXCEPTION
            'Invalid customer identifier.'
            USING ERRCODE = '22023';

    END IF;

    -- ========================================
    -- VALIDATE PREFERENCE PAYLOAD
    -- ========================================

    IF p_preferences IS NULL
        OR jsonb_typeof(p_preferences) <> 'object'
        OR p_preferences = '{}'::JSONB
    THEN

        RAISE EXCEPTION
            'A non-empty preference object is required.'
            USING ERRCODE = '22023';

    END IF;

    -- ========================================
    -- VALIDATE EACH PREFERENCE
    -- ========================================

    FOR v_key, v_value IN

        SELECT key, value
        FROM jsonb_each(p_preferences)

    LOOP

        -- Reject unknown or protected fields.

        IF NOT (v_key = ANY(v_allowed_keys))
        THEN

            RAISE EXCEPTION
                'Unsupported customer preference.'
                USING ERRCODE = '22023';

        END IF;

        -- Validate language.

        IF v_key = 'language' THEN

            IF jsonb_typeof(v_value) <> 'string'
                OR char_length(
                    v_value #>> '{}'
                ) > 16
                OR (v_value #>> '{}')
                    !~ '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$'
            THEN

                RAISE EXCEPTION
                    'Invalid language identifier.'
                    USING ERRCODE = '22023';

            END IF;

        -- Validate currency.

        ELSIF v_key = 'currency' THEN

            IF jsonb_typeof(v_value) <> 'string'
                OR (v_value #>> '{}') <> 'INR'
            THEN

                RAISE EXCEPTION
                    'Unsupported currency.'
                    USING ERRCODE = '22023';

            END IF;

        -- Validate notification preferences.

        ELSE

            IF jsonb_typeof(v_value) <> 'boolean'
            THEN

                RAISE EXCEPTION
                    'Notification preferences must be boolean.'
                    USING ERRCODE = '22023';

            END IF;

        END IF;

    END LOOP;

    -- ========================================
    -- ATOMIC DATABASE UPDATE
    -- ========================================
    --
    -- PostgreSQL merges the submitted fields
    -- with the current preferences in a
    -- single UPDATE statement.
    --
    -- Unrelated preferences are preserved.
    -- Only active customer profiles qualify.
    -- ========================================

    UPDATE public.profiles

    SET

        preferences =
            COALESCE(
                preferences,
                '{}'::JSONB
            ) || p_preferences,

        updated_at = now()

    WHERE

        id = p_customer_id

        AND status = 'active'

        AND role = 'customer'

    RETURNING preferences

    INTO v_preferences;

    -- ========================================
    -- VERIFY UPDATE RESULT
    -- ========================================

    IF NOT FOUND THEN

        RAISE EXCEPTION
            'Customer profile is unavailable.'
            USING ERRCODE = 'P0002';

    END IF;

    RETURN v_preferences;

END;

$_$;


--
-- Name: FUNCTION update_customer_preferences(p_customer_id uuid, p_preferences jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.update_customer_preferences(p_customer_id uuid, p_preferences jsonb) IS 'Atomically merges validated preferences for an active customer. Execution restricted to the trusted backend service role.';


--
-- Name: verify_and_resolve_recovery(uuid, uuid, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$

DECLARE

    v_incident public.recovery_incidents%ROWTYPE;

    v_checkout public.checkout_transactions%ROWTYPE;

    v_payment public.payment_transactions%ROWTYPE;

    v_order public.orders%ROWTYPE;

    v_checkout_id UUID;

    v_payment_found BOOLEAN;

    v_order_found BOOLEAN;

    v_payment_count BIGINT;

    v_order_count BIGINT;

    v_capture_count BIGINT;

    v_item_count BIGINT;

    v_quantity BIGINT;

    v_subtotal BIGINT;

    v_matching_items BIGINT := 0;

    v_expected_items BIGINT := 0;

    v_reservation_count BIGINT;

    v_consumed_count BIGINT;

    v_matching_reservations BIGINT;

    v_guardian_count BIGINT;

    v_checks JSONB;

    v_result JSONB;

    v_passed BOOLEAN;

    v_sequence BIGINT;

    v_event_id UUID;

    v_now TIMESTAMPTZ;

BEGIN

    -- ==============================================
    -- 1. VALIDATE REQUEST
    -- ==============================================

    IF p_recovery_id IS NULL

       OR p_user_id IS NULL

       OR p_expected_version IS NULL

       OR p_expected_version < 1

    THEN

        RAISE EXCEPTION

            'Invalid verification request.'

            USING ERRCODE = '22023';

    END IF;


    SELECT checkout_id

    INTO v_checkout_id

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    -- ==============================================
    -- 2. LOCK AUTHORITATIVE RECORDS
    -- ==============================================

    SELECT *

    INTO v_checkout

    FROM public.checkout_transactions

    WHERE id = v_checkout_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Checkout identity mismatch.'

            USING ERRCODE = '23514';

    END IF;


    SELECT *

    INTO v_incident

    FROM public.recovery_incidents

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    FOR UPDATE;


    IF NOT FOUND THEN

        RAISE EXCEPTION

            'Recovery incident not found.'

            USING ERRCODE = 'P0002';

    END IF;


    IF v_checkout.recovery_id

        IS DISTINCT FROM p_recovery_id

    THEN

        RAISE EXCEPTION

            'Recovery identity mismatch.'

            USING ERRCODE = '23514';

    END IF;


    -- ==============================================
    -- 3. IDEMPOTENT VERIFICATION REPLAY
    -- ==============================================

    IF v_incident.status = 'resolved'

    THEN

        RETURN jsonb_build_object(

            'success', TRUE,

            'verified', TRUE,

            'recoveryId', p_recovery_id,

            'checkoutId', v_checkout_id,

            'orderId', v_incident.order_id,

            'paymentId', v_incident.payment_id,

            'status', v_incident.status,

            'version', v_incident.version,

            'verificationResult',

                v_incident.verification_result,

            'replayed', TRUE,

            'isSimulated', TRUE,

            'realMoneyMoved', FALSE

        );

    END IF;


    IF v_incident.version

        IS DISTINCT FROM p_expected_version

    THEN

        RAISE EXCEPTION

            'Recovery incident version conflict.'

            USING ERRCODE = '40001';

    END IF;


    -- ==============================================
    -- 4. VERIFY EXECUTION COMPLETION
    -- ==============================================

    IF v_incident.status NOT IN (

        'recovering',

        'verifying'

    )

       OR v_incident.recovery_stage NOT IN (

           'execution',

           'verification'

       )

       OR v_incident.guardian_decision <> 'approved'

       OR v_incident.proposed_action

            IS DISTINCT FROM 'complete_missing_order'

       OR v_incident.manual_review_required

    THEN

        RAISE EXCEPTION

            'Incident is not eligible for verification.'

            USING ERRCODE = '55000';

    END IF;


    IF v_checkout.status <> 'completed'

       OR v_checkout.workflow_stage <> 'completed'

    THEN

        RAISE EXCEPTION

            'Recovery execution has not completed.'

            USING ERRCODE = '55000';

    END IF;


    -- ==============================================
    -- 5. READ PAYMENT RECORD
    -- ==============================================

    SELECT *

    INTO v_payment

    FROM public.payment_transactions

    WHERE id = v_checkout.payment_id

      AND checkout_id = v_checkout_id

      AND user_id = p_user_id

    FOR SHARE;


    v_payment_found := FOUND;


    SELECT COUNT(*)

    INTO v_payment_count

    FROM public.payment_transactions

    WHERE checkout_id = v_checkout_id;


    SELECT COUNT(*)

    INTO v_capture_count

    FROM public.payment_operations

    WHERE checkout_id = v_checkout_id

      AND operation = 'capture';


    -- ==============================================
    -- 6. READ RECOVERED ORDER
    -- ==============================================

    SELECT *

    INTO v_order

    FROM public.orders

    WHERE id = v_checkout.order_id

      AND checkout_id = v_checkout_id

      AND user_id = p_user_id

    FOR SHARE;


    v_order_found := FOUND;


    SELECT COUNT(*)

    INTO v_order_count

    FROM public.orders

    WHERE checkout_id = v_checkout_id;


    -- ==============================================
    -- 7. VERIFY ORDER ITEMS
    -- ==============================================

    SELECT

        COUNT(*),

        COALESCE(SUM(quantity), 0),

        COALESCE(SUM(total_price_minor), 0)

    INTO

        v_item_count,

        v_quantity,

        v_subtotal

    FROM public.order_items

    WHERE order_id = v_checkout.order_id

      AND user_id = p_user_id;


    IF jsonb_typeof(

        v_checkout.request_payload -> 'items'

    ) = 'array'

    THEN

        v_expected_items := jsonb_array_length(

            v_checkout.request_payload -> 'items'

        );


        SELECT COUNT(DISTINCT oi.product_id)

        INTO v_matching_items

        FROM public.order_items oi

        JOIN LATERAL jsonb_array_elements(

            v_checkout.request_payload -> 'items'

        ) AS item(value)

        ON item.value ->> 'productId' = oi.product_id

        AND item.value ->> 'quantity' = oi.quantity::TEXT

        WHERE oi.order_id = v_checkout.order_id

          AND oi.user_id = p_user_id

          AND oi.total_price_minor =

              oi.unit_price_minor * oi.quantity

          AND oi.unit_price_minor::NUMERIC =

              (item.value ->> 'expectedUnitPrice')::NUMERIC

              * 100;

    END IF;


    -- ==============================================
    -- 8. VERIFY INVENTORY CONSUMPTION
    -- ==============================================

    SELECT

        COUNT(*),

        COUNT(*) FILTER (

            WHERE status = 'consumed'

              AND user_id = p_user_id

              AND consumed_at IS NOT NULL

        )

    INTO

        v_reservation_count,

        v_consumed_count

    FROM public.inventory_reservations

    WHERE checkout_id = v_checkout_id;


    SELECT COUNT(DISTINCT r.product_id)

    INTO v_matching_reservations

    FROM public.inventory_reservations r

    JOIN public.order_items oi

      ON oi.product_id = r.product_id

     AND oi.quantity = r.quantity

     AND oi.user_id = r.user_id

    WHERE r.checkout_id = v_checkout_id

      AND r.user_id = p_user_id

      AND r.status = 'consumed'

      AND oi.order_id = v_checkout.order_id;


    -- ==============================================
    -- 9. VERIFY PERSISTENT GUARDIAN EVIDENCE
    -- ==============================================

    SELECT COUNT(*)

    INTO v_guardian_count

    FROM public.recovery_evidence

    WHERE recovery_id = p_recovery_id

      AND user_id = p_user_id

      AND evidence_type = 'guardian_decision'

      AND evidence_source = 'safety_guardian'

      AND attempt_number = v_incident.attempt_count

      AND evidence_payload = v_incident.guardian_result

      AND evidence_payload -> 'approved' = 'true'::JSONB

      AND evidence_hash = encode(

          sha256(

              convert_to(

                  evidence_payload::TEXT,

                  'UTF8'

              )

          ),

          'hex'

      );


    -- ==============================================
    -- 10. INDEPENDENT VERIFICATION CHECKS
    -- ==============================================

    v_checks := jsonb_build_object(

        'checkoutCompleted',

            v_checkout.status = 'completed'

            AND v_checkout.workflow_stage = 'completed'

            AND v_checkout.completed_at IS NOT NULL

            AND v_checkout.lease_token IS NULL

            AND v_checkout.customer_action_required

                IS FALSE,


        'singlePayment',

            v_payment_found

            AND v_payment_count = 1,


        'singleCapture',

            v_capture_count = 1

            AND EXISTS (

                SELECT 1

                FROM public.payment_operations

                WHERE checkout_id = v_checkout_id

                  AND payment_id = v_checkout.payment_id

                  AND user_id = p_user_id

                  AND operation = 'capture'

                  AND result_payload -> 'success'

                      = 'true'::JSONB

                  AND result_payload -> 'realMoneyMoved'

                      = 'false'::JSONB

            ),


        'paymentVerified',

            v_payment_found

            AND v_payment.status = 'paid'

            AND v_checkout.payment_status = 'paid'

            AND v_payment.paid_at IS NOT NULL

            AND v_payment.refunded_amount_minor = 0

            AND v_payment.method = v_checkout.payment_method

            AND v_payment.method <> 'cash_on_delivery'

            AND v_payment.provider = 'autoheal_simulator'

            AND v_payment.is_simulated IS TRUE

            AND NULLIF(

                btrim(v_payment.provider_transaction_id),

                ''

            ) IS NOT NULL,


        'singleOrder',

            v_order_found

            AND v_order_count = 1,


        'orderConfirmed',

            v_order_found

            AND v_order.status IN (

                'confirmed',

                'processing',

                'packed',

                'shipped',

                'out_for_delivery',

                'delivered'

            ),


        'paymentOrderLinked',

            v_payment_found

            AND v_order_found

            AND v_payment.order_id = v_order.id

            AND v_checkout.order_id = v_order.id

            AND v_incident.payment_id = v_payment.id,


        'financialConsistency',

            v_payment.amount_minor = v_order.total_minor

            AND v_order.total_minor =

                v_checkout.authoritative_total_minor

            AND v_checkout.authoritative_total_minor =

                v_checkout.expected_total_minor

            AND v_payment.currency = v_order.currency

            AND v_order.currency = v_checkout.currency

            AND v_order.total_minor =

                v_order.subtotal_minor

                - v_order.coupon_discount_minor

                + v_order.shipping_fee_minor

                + v_order.tax_minor,


        'orderItemsVerified',

            v_expected_items BETWEEN 1 AND 50

            AND v_item_count = v_expected_items

            AND v_item_count = v_order.item_count

            AND v_matching_items = v_expected_items

            AND v_quantity = v_order.total_quantity

            AND v_subtotal = v_order.subtotal_minor,


        'inventoryConsumed',

            v_checkout.inventory_status = 'consumed'

            AND v_reservation_count = v_expected_items

            AND v_consumed_count = v_expected_items

            AND v_matching_reservations = v_expected_items,


        'recoveryIdentityVerified',

            v_order.recovery_id = p_recovery_id

            AND v_checkout.recovery_id = p_recovery_id

            AND v_incident.checkout_id = v_checkout_id,


        'guardianEvidenceVerified',

            v_guardian_count = 1,


        'simulatedOnly',

            v_incident.is_simulated IS TRUE

            AND v_incident.real_money_moved IS FALSE

            AND v_payment.is_simulated IS TRUE

    );


    SELECT NOT EXISTS (

        SELECT 1

        FROM jsonb_each(v_checks) AS check_result

        WHERE check_result.value

            IS DISTINCT FROM 'true'::JSONB

    )

    INTO v_passed;


    v_now := clock_timestamp();


    -- ==============================================
    -- 11. BUILD VERIFICATION REPORT
    -- ==============================================

    v_result := jsonb_build_object(

        'passed', v_passed,

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'paymentId', v_checkout.payment_id,

        'orderId', v_checkout.order_id,

        'checkoutVersion', v_checkout.version,

        'incidentVersion', v_incident.version + 1,

        'attemptNumber', v_incident.attempt_count,

        'checks', v_checks,

        'paymentCount', v_payment_count,

        'captureCount', v_capture_count,

        'orderCount', v_order_count,

        'orderItemCount', v_item_count,

        'consumedReservationCount', v_consumed_count,

        'policyVersion', 'verifier-v1',

        'verifiedAt', v_now,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );


    -- ==============================================
    -- 12. ATOMIC INCIDENT RESOLUTION
    -- ==============================================

    UPDATE public.recovery_incidents

    SET

        status = CASE

            WHEN v_passed THEN 'resolved'

            ELSE 'manual_review'

        END,

        recovery_stage = CASE

            WHEN v_passed THEN 'completed'

            ELSE 'escalation'

        END,

        verification_status = CASE

            WHEN v_passed THEN 'passed'

            ELSE 'failed'

        END,

        verification_result = v_result,

        order_id = CASE

            WHEN v_order_found THEN v_order.id

            ELSE order_id

        END,

        resolved_at = CASE

            WHEN v_passed THEN v_now

            ELSE NULL

        END,

        manual_review_required = NOT v_passed,

        next_attempt_at = NULL,

        version = version + 1

    WHERE id = p_recovery_id

      AND user_id = p_user_id

    RETURNING *

    INTO v_incident;


    -- ==============================================
    -- 13. RECORD VERIFICATION EVENT
    -- ==============================================

    SELECT COALESCE(MAX(sequence_number), 0) + 1

    INTO v_sequence

    FROM public.recovery_events

    WHERE recovery_id = p_recovery_id;


    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':verification:' ||

            v_incident.version::TEXT,

        CASE

            WHEN v_passed THEN 'verification_passed'

            ELSE 'verification_failed'

        END,

        'verification',

        'independent_verifier',

        CASE

            WHEN v_passed THEN 'success'

            ELSE 'error'

        END,

        CASE

            WHEN v_passed THEN 'Recovery verified'

            ELSE 'Recovery verification requires review'

        END,

        CASE

            WHEN v_passed THEN

                'Payment, order and reservation records passed recovery verification.'

            ELSE

                'The recovered transaction requires additional review.'

        END,

        TRUE,

        v_incident.attempt_count,

        jsonb_build_object(

            'passed', v_passed,

            'policyVersion', 'verifier-v1'

        ),

        TRUE

    )

    RETURNING id

    INTO v_event_id;


    -- ==============================================
    -- 14. STORE HASHED VERIFICATION EVIDENCE
    -- ==============================================

    INSERT INTO public.recovery_evidence (

        recovery_id,
        user_id,
        event_id,
        correlation_id,
        idempotency_key,
        evidence_type,
        evidence_source,
        attempt_number,
        evidence_payload,
        evidence_hash,
        schema_version,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_event_id,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':verification-evidence:' ||

            v_incident.version::TEXT,

        'verification_result',

        'independent_verifier',

        v_incident.attempt_count,

        v_result,

        encode(

            sha256(

                convert_to(v_result::TEXT, 'UTF8')

            ),

            'hex'

        ),

        1,

        TRUE

    );


    -- ==============================================
    -- 15. RECORD FINAL RESOLUTION EVENT
    -- ==============================================

    INSERT INTO public.recovery_events (

        recovery_id,
        user_id,
        sequence_number,
        correlation_id,
        idempotency_key,
        event_type,
        recovery_stage,
        event_source,
        severity,
        title,
        description,
        customer_visible,
        attempt_number,
        metadata,
        is_simulated

    )

    VALUES (

        p_recovery_id,
        p_user_id,
        v_sequence + 1,
        v_incident.correlation_id,

        'recovery:' ||

            p_recovery_id::TEXT ||

            ':resolution:' ||

            v_incident.version::TEXT,

        CASE

            WHEN v_passed THEN 'recovery_resolved'

            ELSE 'manual_review_required'

        END,

        v_incident.recovery_stage,

        'independent_verifier',

        CASE

            WHEN v_passed THEN 'success'

            ELSE 'warning'

        END,

        CASE

            WHEN v_passed THEN 'Recovery completed'

            ELSE 'Manual review required'

        END,

        CASE

            WHEN v_passed THEN

                'Your order was recovered and independently verified.'

            ELSE

                'Automatic recovery verification requires further review.'

        END,

        TRUE,

        v_incident.attempt_count,

        jsonb_build_object(

            'verified', v_passed,

            'status', v_incident.status

        ),

        TRUE

    );


    -- ==============================================
    -- 16. RETURN FINAL VERIFICATION RESULT
    -- ==============================================

    RETURN jsonb_build_object(

        'success', TRUE,

        'verified', v_passed,

        'recoveryId', p_recovery_id,

        'checkoutId', v_checkout_id,

        'orderId', v_incident.order_id,

        'paymentId', v_incident.payment_id,

        'status', v_incident.status,

        'recoveryStage', v_incident.recovery_stage,

        'version', v_incident.version,

        'verificationResult', v_result,

        'replayed', FALSE,

        'isSimulated', TRUE,

        'realMoneyMoved', FALSE

    );

END;

$$;


--
-- Name: FUNCTION verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint) IS 'Independently verifies persisted checkout, payment,
order, reservation and guardian evidence before
atomically resolving or escalating a recovery incident.';


--
-- Name: verify_recovery_passport_integrity(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_recovery_passport_integrity(p_passport_id uuid, p_user_id uuid DEFAULT NULL::uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET "TimeZone" TO 'UTC'
    AS $$
DECLARE
    v_passport public.recovery_passports%ROWTYPE;
    v_calculated_hash TEXT;
    v_integrity_verified BOOLEAN;
BEGIN

    SELECT *
    INTO v_passport
    FROM public.recovery_passports
    WHERE id = p_passport_id
      AND (
          p_user_id IS NULL
          OR user_id = p_user_id
      );

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'code', 'PASSPORT_NOT_FOUND'
        );
    END IF;

    v_calculated_hash :=
        public.calculate_passport_hash(
            to_jsonb(v_passport)
        );

    v_integrity_verified := COALESCE(
        v_calculated_hash = v_passport.content_hash
        AND v_passport.hash_algorithm = 'SHA-256'
        AND v_passport.status = 'verified'
        AND v_passport.schema_version = 1
        AND v_passport.payment_count = 1
        AND v_passport.capture_count = 1
        AND v_passport.order_count = 1
        AND v_passport.is_simulated IS TRUE
        AND v_passport.real_money_moved IS FALSE,
        FALSE
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'passportId', v_passport.id,
        'passportNumber', v_passport.passport_number,
        'recoveryId', v_passport.recovery_id,
        'integrityVerified', v_integrity_verified,
        'algorithm', v_passport.hash_algorithm,
        'contentHash', v_passport.content_hash,
        'checkedAt', clock_timestamp(),
        'isSimulated', v_passport.is_simulated,
        'realMoneyMoved', v_passport.real_money_moved
    );

END;
$$;


SET default_table_access_method = heap;

--
-- Name: addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    full_name text NOT NULL,
    phone text NOT NULL,
    email text,
    address_line_1 text NOT NULL,
    address_line_2 text,
    landmark text,
    city text NOT NULL,
    state text NOT NULL,
    postal_code text NOT NULL,
    country text DEFAULT 'India'::text NOT NULL,
    type text DEFAULT 'home'::text NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT addresses_city_length CHECK (((char_length(city) >= 2) AND (char_length(city) <= 80))),
    CONSTRAINT addresses_city_no_control CHECK ((city !~ '[[:cntrl:]]'::text)),
    CONSTRAINT addresses_city_trimmed CHECK ((city = btrim(city))),
    CONSTRAINT addresses_email_format CHECK (((email IS NULL) OR ((char_length(email) <= 254) AND (email = lower(btrim(email))) AND (email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'::text) AND (email !~ '[[:cntrl:]]'::text)))),
    CONSTRAINT addresses_full_name_length CHECK (((char_length(full_name) >= 2) AND (char_length(full_name) <= 80))),
    CONSTRAINT addresses_full_name_no_control CHECK ((full_name !~ '[[:cntrl:]]'::text)),
    CONSTRAINT addresses_full_name_trimmed CHECK ((full_name = btrim(full_name))),
    CONSTRAINT addresses_landmark_valid CHECK (((landmark IS NULL) OR (((char_length(landmark) >= 1) AND (char_length(landmark) <= 100)) AND (landmark = btrim(landmark)) AND (landmark !~ '[[:cntrl:]]'::text)))),
    CONSTRAINT addresses_line_1_length CHECK (((char_length(address_line_1) >= 5) AND (char_length(address_line_1) <= 150))),
    CONSTRAINT addresses_line_1_no_control CHECK ((address_line_1 !~ '[[:cntrl:]]'::text)),
    CONSTRAINT addresses_line_1_trimmed CHECK ((address_line_1 = btrim(address_line_1))),
    CONSTRAINT addresses_line_2_valid CHECK (((address_line_2 IS NULL) OR (((char_length(address_line_2) >= 1) AND (char_length(address_line_2) <= 150)) AND (address_line_2 = btrim(address_line_2)) AND (address_line_2 !~ '[[:cntrl:]]'::text)))),
    CONSTRAINT addresses_phone_format CHECK ((phone ~ '^[+]91[6-9][0-9]{9}$'::text)),
    CONSTRAINT addresses_postal_code_format CHECK ((postal_code ~ '^[1-9][0-9]{5}$'::text)),
    CONSTRAINT addresses_supported_country CHECK ((country = 'India'::text)),
    CONSTRAINT addresses_valid_id CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT addresses_valid_indian_state CHECK ((state = ANY (ARRAY['Andaman and Nicobar Islands'::text, 'Andhra Pradesh'::text, 'Arunachal Pradesh'::text, 'Assam'::text, 'Bihar'::text, 'Chandigarh'::text, 'Chhattisgarh'::text, 'Dadra and Nagar Haveli and Daman and Diu'::text, 'Delhi'::text, 'Goa'::text, 'Gujarat'::text, 'Haryana'::text, 'Himachal Pradesh'::text, 'Jammu and Kashmir'::text, 'Jharkhand'::text, 'Karnataka'::text, 'Kerala'::text, 'Ladakh'::text, 'Lakshadweep'::text, 'Madhya Pradesh'::text, 'Maharashtra'::text, 'Manipur'::text, 'Meghalaya'::text, 'Mizoram'::text, 'Nagaland'::text, 'Odisha'::text, 'Puducherry'::text, 'Punjab'::text, 'Rajasthan'::text, 'Sikkim'::text, 'Tamil Nadu'::text, 'Telangana'::text, 'Tripura'::text, 'Uttar Pradesh'::text, 'Uttarakhand'::text, 'West Bengal'::text]))),
    CONSTRAINT addresses_valid_type CHECK ((type = ANY (ARRAY['home'::text, 'work'::text, 'other'::text])))
);

ALTER TABLE ONLY public.addresses FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE addresses; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.addresses IS 'Backend-managed customer delivery addresses. Direct client access is prohibited. Address mutations must use controlled database functions.';


--
-- Name: COLUMN addresses.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.addresses.user_id IS 'Owner of the saved delivery address.';


--
-- Name: COLUMN addresses.phone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.addresses.phone IS 'Normalized Indian mobile number in +91XXXXXXXXXX format.';


--
-- Name: COLUMN addresses.postal_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.addresses.postal_code IS 'Six-digit Indian postal PIN code.';


--
-- Name: COLUMN addresses.is_default; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.addresses.is_default IS 'Default delivery address for the owning customer.';


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    image_url text,
    icon text,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chaos_injections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chaos_injections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scenario text NOT NULL,
    injection_point text NOT NULL,
    status text DEFAULT 'armed'::text NOT NULL,
    target_user_id uuid NOT NULL,
    armed_by uuid NOT NULL,
    checkout_id uuid,
    correlation_id text,
    reason text DEFAULT 'Controlled demo failure'::text NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    triggered_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chaos_simulated_only CHECK ((is_simulated IS TRUE)),
    CONSTRAINT chaos_valid_cancel_time CHECK (((cancelled_at IS NULL) OR (cancelled_at >= created_at))),
    CONSTRAINT chaos_valid_correlation CHECK (((correlation_id IS NULL) OR ((char_length(btrim(correlation_id)) >= 1) AND (char_length(btrim(correlation_id)) <= 200)))),
    CONSTRAINT chaos_valid_expiration CHECK (((expires_at >= (created_at + '00:00:30'::interval)) AND (expires_at <= (created_at + '00:15:00'::interval)))),
    CONSTRAINT chaos_valid_injection_point CHECK ((injection_point = ANY (ARRAY['before_payment'::text, 'after_payment'::text, 'before_order_creation'::text, 'after_order_creation'::text, 'before_inventory_consumption'::text, 'before_response'::text]))),
    CONSTRAINT chaos_valid_reason CHECK (((char_length(btrim(reason)) >= 1) AND (char_length(btrim(reason)) <= 500))),
    CONSTRAINT chaos_valid_scenario CHECK ((scenario = ANY (ARRAY['payment_success_order_failure'::text, 'payment_response_timeout'::text, 'order_creation_timeout'::text, 'inventory_consumption_failure'::text, 'duplicate_payment_callback'::text, 'worker_interruption'::text, 'database_temporary_unavailable'::text]))),
    CONSTRAINT chaos_valid_state CHECK ((((status = 'armed'::text) AND (checkout_id IS NULL) AND (correlation_id IS NULL) AND (triggered_at IS NULL) AND (cancelled_at IS NULL)) OR ((status = 'triggered'::text) AND (checkout_id IS NOT NULL) AND (correlation_id IS NOT NULL) AND (triggered_at IS NOT NULL) AND (cancelled_at IS NULL)) OR ((status = 'expired'::text) AND (checkout_id IS NULL) AND (correlation_id IS NULL) AND (triggered_at IS NULL) AND (cancelled_at IS NULL)) OR ((status = 'cancelled'::text) AND (checkout_id IS NULL) AND (correlation_id IS NULL) AND (triggered_at IS NULL) AND (cancelled_at IS NOT NULL)))),
    CONSTRAINT chaos_valid_status CHECK ((status = ANY (ARRAY['armed'::text, 'triggered'::text, 'expired'::text, 'cancelled'::text]))),
    CONSTRAINT chaos_valid_trigger_time CHECK (((triggered_at IS NULL) OR ((triggered_at >= created_at) AND (triggered_at < expires_at))))
);

ALTER TABLE ONLY public.chaos_injections FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE chaos_injections; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.chaos_injections IS 'Persistent, customer-scoped, single-use simulated
failure injections for AutoHeal AI.';


--
-- Name: COLUMN chaos_injections.armed_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.chaos_injections.armed_by IS 'Authorized staff member responsible for arming
the controlled failure.';


--
-- Name: COLUMN chaos_injections.checkout_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.chaos_injections.checkout_id IS 'Checkout transaction that consumed the
single-use failure injection.';


--
-- Name: COLUMN chaos_injections.is_simulated; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.chaos_injections.is_simulated IS 'Always true. Chaos injection is restricted
to simulated workflows.';


--
-- Name: COLUMN chaos_injections.expires_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.chaos_injections.expires_at IS 'Time after which the injection cannot be consumed.';


--
-- Name: checkout_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.checkout_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    idempotency_key text NOT NULL,
    correlation_id text NOT NULL,
    fingerprint text NOT NULL,
    request_hash text NOT NULL,
    status text DEFAULT 'processing'::text NOT NULL,
    workflow_stage text DEFAULT 'received'::text NOT NULL,
    payment_method text NOT NULL,
    payment_status text DEFAULT 'pending'::text NOT NULL,
    inventory_status text DEFAULT 'not_reserved'::text NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    expected_total_minor bigint NOT NULL,
    authoritative_total_minor bigint,
    coupon_code text,
    customer_note text,
    request_payload jsonb NOT NULL,
    shipping_address jsonb NOT NULL,
    pricing_summary jsonb,
    order_id uuid,
    payment_id uuid,
    recovery_id uuid,
    attempt_count integer DEFAULT 0 NOT NULL,
    recovery_count integer DEFAULT 0 NOT NULL,
    customer_action_required boolean DEFAULT false NOT NULL,
    failure_code text,
    failure_message text,
    version bigint DEFAULT 1 NOT NULL,
    lease_token uuid,
    lease_expires_at timestamp with time zone,
    next_attempt_at timestamp with time zone,
    last_attempt_at timestamp with time zone,
    completed_at timestamp with time zone,
    failed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT checkout_completed_integrity CHECK (((status <> 'completed'::text) OR ((workflow_stage = 'completed'::text) AND (order_id IS NOT NULL) AND (payment_id IS NOT NULL) AND (completed_at IS NOT NULL) AND (failed_at IS NULL) AND (authoritative_total_minor IS NOT NULL) AND (authoritative_total_minor = expected_total_minor) AND (pricing_summary IS NOT NULL) AND (inventory_status = 'consumed'::text) AND (customer_action_required = false) AND (lease_token IS NULL) AND (lease_expires_at IS NULL) AND (next_attempt_at IS NULL) AND (((payment_method = 'cash_on_delivery'::text) AND (payment_status = ANY (ARRAY['pending'::text, 'paid'::text]))) OR ((payment_method <> 'cash_on_delivery'::text) AND (payment_status = 'paid'::text)))))),
    CONSTRAINT checkout_completed_timestamp CHECK (((status = 'completed'::text) = (completed_at IS NOT NULL))),
    CONSTRAINT checkout_failed_timestamp CHECK (((status = 'failed'::text) = (failed_at IS NOT NULL))),
    CONSTRAINT checkout_recovery_reference_required CHECK (((status <> 'recovering'::text) OR (recovery_id IS NOT NULL))),
    CONSTRAINT checkout_valid_attempt_count CHECK ((attempt_count >= 0)),
    CONSTRAINT checkout_valid_authoritative_total CHECK (((authoritative_total_minor IS NULL) OR (authoritative_total_minor > 0))),
    CONSTRAINT checkout_valid_correlation_id CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)) AND (correlation_id !~ '[[:cntrl:]]'::text))),
    CONSTRAINT checkout_valid_coupon CHECK (((coupon_code IS NULL) OR (coupon_code = ANY (ARRAY['PHOENIX'::text, 'MNDSPIRIT'::text, 'BRAINOVISION'::text])))),
    CONSTRAINT checkout_valid_currency CHECK ((currency = 'INR'::text)),
    CONSTRAINT checkout_valid_customer_note CHECK (((customer_note IS NULL) OR (char_length(customer_note) <= 500))),
    CONSTRAINT checkout_valid_expected_total CHECK ((expected_total_minor > 0)),
    CONSTRAINT checkout_valid_failure_code CHECK (((failure_code IS NULL) OR ((char_length(failure_code) >= 1) AND (char_length(failure_code) <= 100)))),
    CONSTRAINT checkout_valid_failure_message CHECK (((failure_message IS NULL) OR (char_length(failure_message) <= 1000))),
    CONSTRAINT checkout_valid_fingerprint CHECK ((((char_length(fingerprint) >= 1) AND (char_length(fingerprint) <= 512)) AND (fingerprint !~ '[[:cntrl:]]'::text))),
    CONSTRAINT checkout_valid_id CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT checkout_valid_idempotency_key CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 200)) AND (idempotency_key ~ '^[A-Za-z0-9_-]+$'::text))),
    CONSTRAINT checkout_valid_inventory_status CHECK ((inventory_status = ANY (ARRAY['not_reserved'::text, 'reserved'::text, 'consumed'::text, 'released'::text, 'expired'::text, 'unknown'::text]))),
    CONSTRAINT checkout_valid_lease CHECK ((((lease_token IS NULL) AND (lease_expires_at IS NULL)) OR ((lease_token IS NOT NULL) AND (lease_expires_at IS NOT NULL)))),
    CONSTRAINT checkout_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT checkout_valid_payment_method CHECK ((payment_method = ANY (ARRAY['upi'::text, 'card'::text, 'net_banking'::text, 'wallet'::text, 'cash_on_delivery'::text]))),
    CONSTRAINT checkout_valid_payment_status CHECK ((payment_status = ANY (ARRAY['pending'::text, 'processing'::text, 'authorized'::text, 'paid'::text, 'failed'::text, 'recovering'::text, 'refunded'::text, 'partially_refunded'::text]))),
    CONSTRAINT checkout_valid_pricing_summary CHECK (((pricing_summary IS NULL) OR (jsonb_typeof(pricing_summary) = 'object'::text))),
    CONSTRAINT checkout_valid_recovery_count CHECK ((recovery_count >= 0)),
    CONSTRAINT checkout_valid_request_hash CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT checkout_valid_request_payload CHECK ((jsonb_typeof(request_payload) = 'object'::text)),
    CONSTRAINT checkout_valid_shipping_address CHECK ((jsonb_typeof(shipping_address) = 'object'::text)),
    CONSTRAINT checkout_valid_status CHECK ((status = ANY (ARRAY['processing'::text, 'completed'::text, 'recovering'::text, 'failed'::text, 'reconciliation_required'::text]))),
    CONSTRAINT checkout_valid_timestamps CHECK (((updated_at >= created_at) AND ((completed_at IS NULL) OR (completed_at >= created_at)) AND ((failed_at IS NULL) OR (failed_at >= created_at)) AND ((last_attempt_at IS NULL) OR (last_attempt_at >= created_at)))),
    CONSTRAINT checkout_valid_user CHECK ((user_id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT checkout_valid_version CHECK ((version >= 1)),
    CONSTRAINT checkout_valid_workflow_stage CHECK ((workflow_stage = ANY (ARRAY['received'::text, 'validated'::text, 'inventory_reserved'::text, 'payment_pending'::text, 'payment_confirmed'::text, 'order_pending'::text, 'inventory_consumed'::text, 'order_confirmed'::text, 'recovery_pending'::text, 'reconciling'::text, 'compensating'::text, 'completed'::text, 'failed'::text])))
);

ALTER TABLE ONLY public.checkout_transactions FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE checkout_transactions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.checkout_transactions IS 'Durable AutoHeal checkout transaction ledger.';


--
-- Name: COLUMN checkout_transactions.id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.id IS 'Server-generated checkout UUID shared with inventory operations.';


--
-- Name: COLUMN checkout_transactions.fingerprint; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.fingerprint IS 'Original frontend checkout fingerprint used for client reconciliation.';


--
-- Name: COLUMN checkout_transactions.request_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.request_hash IS 'Server-generated SHA-256 hash of the canonical checkout request.';


--
-- Name: COLUMN checkout_transactions.authoritative_total_minor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.authoritative_total_minor IS 'Server-calculated checkout total in integer paise.';


--
-- Name: COLUMN checkout_transactions.version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.version IS 'Optimistic concurrency version for controlled workflow transitions.';


--
-- Name: COLUMN checkout_transactions.lease_token; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.checkout_transactions.lease_token IS 'Temporary worker ownership token for coordinated execution.';


--
-- Name: inventory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory (
    product_id text NOT NULL,
    stock_quantity integer DEFAULT 0 NOT NULL,
    reserved_quantity integer DEFAULT 0 NOT NULL,
    available_quantity integer GENERATED ALWAYS AS ((stock_quantity - reserved_quantity)) STORED,
    low_stock_threshold integer DEFAULT 5 NOT NULL,
    version bigint DEFAULT 1 NOT NULL,
    last_reconciled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_check CHECK ((reserved_quantity <= stock_quantity)),
    CONSTRAINT inventory_low_stock_threshold_check CHECK ((low_stock_threshold >= 0)),
    CONSTRAINT inventory_reserved_quantity_check CHECK ((reserved_quantity >= 0)),
    CONSTRAINT inventory_stock_quantity_check CHECK ((stock_quantity >= 0)),
    CONSTRAINT inventory_version_check CHECK ((version >= 1))
);

ALTER TABLE ONLY public.inventory FORCE ROW LEVEL SECURITY;


--
-- Name: inventory_batch_operations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_batch_operations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    idempotency_key text NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    operation text NOT NULL,
    correlation_id text NOT NULL,
    request jsonb NOT NULL,
    result jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_batch_correlation_check CHECK (((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200))),
    CONSTRAINT inventory_batch_key_check CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 128)) AND (idempotency_key = btrim(idempotency_key)))),
    CONSTRAINT inventory_batch_operations_operation_check CHECK ((operation = ANY (ARRAY['reserve'::text, 'release'::text, 'consume'::text, 'expire'::text]))),
    CONSTRAINT inventory_batch_operations_request_check CHECK ((jsonb_typeof(request) = 'object'::text)),
    CONSTRAINT inventory_batch_operations_result_check CHECK ((jsonb_typeof(result) = 'object'::text))
);

ALTER TABLE ONLY public.inventory_batch_operations FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE inventory_batch_operations; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.inventory_batch_operations IS 'Immutable batch request and result evidence for inventory idempotency and recovery.';


--
-- Name: inventory_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id text NOT NULL,
    movement_type text NOT NULL,
    stock_delta integer DEFAULT 0 NOT NULL,
    reserved_delta integer DEFAULT 0 NOT NULL,
    stock_before integer NOT NULL,
    stock_after integer NOT NULL,
    reserved_before integer NOT NULL,
    reserved_after integer NOT NULL,
    reference_type text,
    reference_id text,
    correlation_id text,
    idempotency_key text NOT NULL,
    reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_movements_check CHECK ((stock_after = (stock_before + stock_delta))),
    CONSTRAINT inventory_movements_check1 CHECK ((reserved_after = (reserved_before + reserved_delta))),
    CONSTRAINT inventory_movements_check2 CHECK ((reserved_before <= stock_before)),
    CONSTRAINT inventory_movements_check3 CHECK ((reserved_after <= stock_after)),
    CONSTRAINT inventory_movements_movement_type_check CHECK ((movement_type = ANY (ARRAY['initial_stock'::text, 'restock'::text, 'reservation'::text, 'release'::text, 'sale'::text, 'return'::text, 'adjustment'::text, 'recovery'::text]))),
    CONSTRAINT inventory_movements_reserved_after_check CHECK ((reserved_after >= 0)),
    CONSTRAINT inventory_movements_reserved_before_check CHECK ((reserved_before >= 0)),
    CONSTRAINT inventory_movements_stock_after_check CHECK ((stock_after >= 0)),
    CONSTRAINT inventory_movements_stock_before_check CHECK ((stock_before >= 0))
);

ALTER TABLE ONLY public.inventory_movements FORCE ROW LEVEL SECURITY;


--
-- Name: inventory_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_reservations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    product_id text NOT NULL,
    quantity integer NOT NULL,
    status text DEFAULT 'reserved'::text NOT NULL,
    reservation_key text NOT NULL,
    correlation_id text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    released_at timestamp with time zone,
    release_reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_reservation_correlation_check CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)))),
    CONSTRAINT inventory_reservation_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT inventory_reservation_ids_check CHECK (((id <> '00000000-0000-0000-0000-000000000000'::uuid) AND (checkout_id <> '00000000-0000-0000-0000-000000000000'::uuid) AND (user_id <> '00000000-0000-0000-0000-000000000000'::uuid))),
    CONSTRAINT inventory_reservation_key_check CHECK ((((char_length(reservation_key) >= 1) AND (char_length(reservation_key) <= 200)) AND (reservation_key = btrim(reservation_key)))),
    CONSTRAINT inventory_reservation_lifecycle_check CHECK ((((status = 'reserved'::text) AND (consumed_at IS NULL) AND (released_at IS NULL) AND (release_reason IS NULL)) OR ((status = 'consumed'::text) AND (consumed_at IS NOT NULL) AND (released_at IS NULL) AND (release_reason IS NULL)) OR ((status = ANY (ARRAY['released'::text, 'expired'::text])) AND (released_at IS NOT NULL) AND (consumed_at IS NULL) AND (release_reason IS NOT NULL) AND ((char_length(btrim(release_reason)) >= 1) AND (char_length(btrim(release_reason)) <= 500))))),
    CONSTRAINT inventory_reservation_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT inventory_reservation_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT inventory_reservation_status_check CHECK ((status = ANY (ARRAY['reserved'::text, 'consumed'::text, 'released'::text, 'expired'::text]))),
    CONSTRAINT inventory_reservation_timestamp_check CHECK (((updated_at >= created_at) AND ((consumed_at IS NULL) OR (consumed_at >= created_at)) AND ((released_at IS NULL) OR (released_at >= created_at))))
);

ALTER TABLE ONLY public.inventory_reservations FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE inventory_reservations; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.inventory_reservations IS 'Checkout-owned stock reservations managed through atomic inventory operations.';


--
-- Name: COLUMN inventory_reservations.checkout_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.inventory_reservations.checkout_id IS 'Unique checkout transaction identifier.';


--
-- Name: COLUMN inventory_reservations.reservation_key; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.inventory_reservations.reservation_key IS 'Unique idempotency key preventing duplicate reservations.';


--
-- Name: COLUMN inventory_reservations.expires_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.inventory_reservations.expires_at IS 'Reservation expiration deadline evaluated by controlled recovery operations.';


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    user_id uuid NOT NULL,
    product_id text NOT NULL,
    variant_id text,
    variant_name text,
    quantity integer NOT NULL,
    unit_price_minor bigint NOT NULL,
    total_price_minor bigint NOT NULL,
    original_unit_price_minor bigint,
    product_snapshot jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT order_items_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT order_items_valid_original_price CHECK (((original_unit_price_minor IS NULL) OR (original_unit_price_minor >= unit_price_minor))),
    CONSTRAINT order_items_valid_price CHECK (((unit_price_minor >= 0) AND (total_price_minor >= 0))),
    CONSTRAINT order_items_valid_quantity CHECK (((quantity >= 1) AND (quantity <= 10))),
    CONSTRAINT order_items_valid_snapshot CHECK (((jsonb_typeof(product_snapshot) = 'object'::text) AND (product_snapshot ? 'id'::text) AND ((product_snapshot ->> 'id'::text) IS NOT NULL) AND ((product_snapshot ->> 'id'::text) = product_id))),
    CONSTRAINT order_items_valid_total CHECK ((total_price_minor = (unit_price_minor * quantity))),
    CONSTRAINT order_items_valid_variant CHECK ((((variant_id IS NULL) AND (variant_name IS NULL)) OR ((variant_id IS NOT NULL) AND (variant_name IS NOT NULL) AND ((char_length(btrim(variant_id)) >= 1) AND (char_length(btrim(variant_id)) <= 128)) AND ((char_length(btrim(variant_name)) >= 1) AND (char_length(btrim(variant_name)) <= 200)))))
);

ALTER TABLE ONLY public.order_items FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE order_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.order_items IS 'Historical purchased product and price snapshots.';


--
-- Name: COLUMN order_items.product_snapshot; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.product_snapshot IS 'Server-generated product snapshot preserved at order creation.';


--
-- Name: order_timeline_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_timeline_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    user_id uuid NOT NULL,
    status text NOT NULL,
    event_type text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    event_source text DEFAULT 'system'::text NOT NULL,
    idempotency_key text NOT NULL,
    correlation_id text NOT NULL,
    recovery_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT order_timeline_valid_correlation CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)) AND (correlation_id !~ '[[:cntrl:]]'::text))),
    CONSTRAINT order_timeline_valid_description CHECK (((char_length(btrim(description)) >= 1) AND (char_length(btrim(description)) <= 2000))),
    CONSTRAINT order_timeline_valid_event_type CHECK ((((char_length(event_type) >= 1) AND (char_length(event_type) <= 100)) AND (event_type ~ '^[a-z0-9_]+$'::text))),
    CONSTRAINT order_timeline_valid_key CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 200)) AND (idempotency_key = btrim(idempotency_key)) AND (idempotency_key !~ '[[:cntrl:]]'::text))),
    CONSTRAINT order_timeline_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT order_timeline_valid_source CHECK ((event_source = ANY (ARRAY['system'::text, 'customer'::text, 'admin'::text, 'operator'::text, 'payment_simulator'::text, 'recovery_agent'::text, 'worker'::text]))),
    CONSTRAINT order_timeline_valid_status CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'processing'::text, 'packed'::text, 'shipped'::text, 'out_for_delivery'::text, 'delivered'::text, 'cancelled'::text, 'failed'::text, 'recovering'::text, 'refunded'::text]))),
    CONSTRAINT order_timeline_valid_title CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)))
);

ALTER TABLE ONLY public.order_timeline_events FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE order_timeline_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.order_timeline_events IS 'Order lifecycle and recovery timeline events.';


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number text DEFAULT ('AH-'::text || upper(replace((gen_random_uuid())::text, '-'::text, ''::text))) NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    cart_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    subtotal_minor bigint NOT NULL,
    discount_minor bigint DEFAULT 0 NOT NULL,
    coupon_discount_minor bigint DEFAULT 0 NOT NULL,
    shipping_fee_minor bigint DEFAULT 0 NOT NULL,
    tax_minor bigint DEFAULT 0 NOT NULL,
    total_minor bigint NOT NULL,
    item_count integer NOT NULL,
    total_quantity integer NOT NULL,
    coupon_code text,
    pricing_summary jsonb NOT NULL,
    shipping_address jsonb NOT NULL,
    customer_note text,
    cancellation_reason text,
    tracking_number text,
    tracking_url text,
    estimated_delivery timestamp with time zone,
    delivered_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    recovery_id uuid,
    recovery_count integer DEFAULT 0 NOT NULL,
    version bigint DEFAULT 1 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT orders_delivery_timestamp_required CHECK (((status <> 'delivered'::text) OR (delivered_at IS NOT NULL))),
    CONSTRAINT orders_recovery_reference_required CHECK (((status <> 'recovering'::text) OR (recovery_id IS NOT NULL))),
    CONSTRAINT orders_valid_amounts CHECK (((subtotal_minor >= 0) AND (discount_minor >= 0) AND (coupon_discount_minor >= 0) AND (shipping_fee_minor >= 0) AND (tax_minor >= 0) AND (total_minor > 0))),
    CONSTRAINT orders_valid_cancellation CHECK (((status <> 'cancelled'::text) OR ((cancelled_at IS NOT NULL) AND (cancellation_reason IS NOT NULL) AND ((char_length(btrim(cancellation_reason)) >= 1) AND (char_length(btrim(cancellation_reason)) <= 500))))),
    CONSTRAINT orders_valid_cancellation_reason CHECK (((cancellation_reason IS NULL) OR (char_length(cancellation_reason) <= 500))),
    CONSTRAINT orders_valid_cart_id CHECK (((char_length(cart_id) >= 1) AND (char_length(cart_id) <= 200))),
    CONSTRAINT orders_valid_coupon CHECK ((((coupon_code IS NULL) AND (coupon_discount_minor = 0)) OR ((coupon_code IS NOT NULL) AND (coupon_code = ANY (ARRAY['PHOENIX'::text, 'MNDSPIRIT'::text, 'BRAINOVISION'::text]))))),
    CONSTRAINT orders_valid_coupon_discount CHECK ((coupon_discount_minor <= subtotal_minor)),
    CONSTRAINT orders_valid_currency CHECK ((currency = 'INR'::text)),
    CONSTRAINT orders_valid_customer_note CHECK (((customer_note IS NULL) OR (char_length(customer_note) <= 500))),
    CONSTRAINT orders_valid_id CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT orders_valid_item_count CHECK (((item_count >= 1) AND (item_count <= 50))),
    CONSTRAINT orders_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT orders_valid_number CHECK ((order_number ~ '^[A-Z0-9_-]{1,100}$'::text)),
    CONSTRAINT orders_valid_pricing_summary CHECK ((jsonb_typeof(pricing_summary) = 'object'::text)),
    CONSTRAINT orders_valid_quantity CHECK (((total_quantity >= item_count) AND (total_quantity <= (item_count * 10)))),
    CONSTRAINT orders_valid_recovery_count CHECK ((recovery_count >= 0)),
    CONSTRAINT orders_valid_shipping_address CHECK ((jsonb_typeof(shipping_address) = 'object'::text)),
    CONSTRAINT orders_valid_status CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'processing'::text, 'packed'::text, 'shipped'::text, 'out_for_delivery'::text, 'delivered'::text, 'cancelled'::text, 'failed'::text, 'recovering'::text, 'refunded'::text]))),
    CONSTRAINT orders_valid_timestamps CHECK (((updated_at >= created_at) AND ((delivered_at IS NULL) OR (delivered_at >= created_at)) AND ((cancelled_at IS NULL) OR (cancelled_at >= created_at)))),
    CONSTRAINT orders_valid_total CHECK ((total_minor = (((subtotal_minor - coupon_discount_minor) + shipping_fee_minor) + tax_minor))),
    CONSTRAINT orders_valid_tracking_number CHECK (((tracking_number IS NULL) OR ((char_length(tracking_number) >= 1) AND (char_length(tracking_number) <= 200)))),
    CONSTRAINT orders_valid_tracking_url CHECK (((tracking_url IS NULL) OR ((tracking_url ~ '^https://'::text) AND (char_length(tracking_url) <= 2048)))),
    CONSTRAINT orders_valid_version CHECK ((version >= 1))
);

ALTER TABLE ONLY public.orders FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE orders; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.orders IS 'Durable customer orders associated with checkout transactions.';


--
-- Name: COLUMN orders.cart_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.cart_id IS 'Server-assigned cart reference for frontend order compatibility.';


--
-- Name: COLUMN orders.discount_minor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.discount_minor IS 'Informational savings from original list prices; not deducted twice from merchandise subtotal.';


--
-- Name: COLUMN orders.shipping_fee_minor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.shipping_fee_minor IS 'Total shipping and applicable cash-on-delivery charges.';


--
-- Name: payment_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    event_type text NOT NULL,
    previous_status text,
    current_status text NOT NULL,
    idempotency_key text NOT NULL,
    correlation_id text NOT NULL,
    provider_event_id text,
    amount_minor bigint DEFAULT 0 NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    event_source text DEFAULT 'system'::text NOT NULL,
    recovery_id uuid,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_events_valid_amount CHECK ((amount_minor >= 0)),
    CONSTRAINT payment_events_valid_correlation CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)) AND (correlation_id !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_events_valid_currency CHECK ((currency = 'INR'::text)),
    CONSTRAINT payment_events_valid_current_status CHECK ((current_status = ANY (ARRAY['pending'::text, 'processing'::text, 'authorized'::text, 'paid'::text, 'failed'::text, 'recovering'::text, 'refunded'::text, 'partially_refunded'::text]))),
    CONSTRAINT payment_events_valid_evidence CHECK ((jsonb_typeof(evidence) = 'object'::text)),
    CONSTRAINT payment_events_valid_key CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 200)) AND (idempotency_key = btrim(idempotency_key)) AND (idempotency_key !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_events_valid_previous_status CHECK (((previous_status IS NULL) OR (previous_status = ANY (ARRAY['pending'::text, 'processing'::text, 'authorized'::text, 'paid'::text, 'failed'::text, 'recovering'::text, 'refunded'::text, 'partially_refunded'::text])))),
    CONSTRAINT payment_events_valid_provider_event CHECK (((provider_event_id IS NULL) OR (((char_length(provider_event_id) >= 1) AND (char_length(provider_event_id) <= 200)) AND (provider_event_id = btrim(provider_event_id)) AND (provider_event_id !~ '[[:cntrl:]]'::text)))),
    CONSTRAINT payment_events_valid_source CHECK ((event_source = ANY (ARRAY['system'::text, 'payment_simulator'::text, 'recovery_agent'::text, 'worker'::text, 'admin'::text, 'operator'::text]))),
    CONSTRAINT payment_events_valid_type CHECK ((event_type = ANY (ARRAY['payment_created'::text, 'payment_started'::text, 'payment_authorized'::text, 'payment_succeeded'::text, 'payment_failed'::text, 'payment_verified'::text, 'payment_reconciliation_required'::text, 'payment_recovery_started'::text, 'payment_recovery_completed'::text, 'payment_refunded'::text, 'payment_partially_refunded'::text, 'cod_registered'::text])))
);

ALTER TABLE ONLY public.payment_events FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE payment_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payment_events IS 'Payment lifecycle and verification evidence.';


--
-- Name: COLUMN payment_events.evidence; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payment_events.evidence IS 'Structured simulator evidence without card numbers, CVV, OTP or banking credentials.';


--
-- Name: payment_operations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_operations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    operation text NOT NULL,
    idempotency_key text NOT NULL,
    correlation_id text NOT NULL,
    request_hash text NOT NULL,
    request_payload jsonb NOT NULL,
    result_payload jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_operations_valid_correlation CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)) AND (correlation_id !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_operations_valid_hash CHECK ((request_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT payment_operations_valid_key CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 200)) AND (idempotency_key = btrim(idempotency_key)) AND (idempotency_key !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_operations_valid_request CHECK ((jsonb_typeof(request_payload) = 'object'::text)),
    CONSTRAINT payment_operations_valid_result CHECK ((jsonb_typeof(result_payload) = 'object'::text)),
    CONSTRAINT payment_operations_valid_type CHECK ((operation = ANY (ARRAY['create'::text, 'authorize'::text, 'capture'::text, 'verify'::text, 'refund'::text, 'reconcile'::text, 'register_cod'::text])))
);

ALTER TABLE ONLY public.payment_operations FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE payment_operations; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payment_operations IS 'Idempotent payment operation requests and results.';


--
-- Name: payment_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    order_id uuid,
    idempotency_key text NOT NULL,
    correlation_id text NOT NULL,
    provider text DEFAULT 'autoheal_simulator'::text NOT NULL,
    provider_transaction_id text,
    method text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    amount_minor bigint NOT NULL,
    refunded_amount_minor bigint DEFAULT 0 NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    failure_code text,
    failure_reason text,
    recovery_id uuid,
    authorized_at timestamp with time zone,
    paid_at timestamp with time zone,
    failed_at timestamp with time zone,
    refunded_at timestamp with time zone,
    last_verified_at timestamp with time zone,
    version bigint DEFAULT 1 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_authorization_evidence_required CHECK (((status <> 'authorized'::text) OR ((authorized_at IS NOT NULL) AND (provider_transaction_id IS NOT NULL)))),
    CONSTRAINT payment_failure_evidence_required CHECK (((status <> 'failed'::text) OR ((failed_at IS NOT NULL) AND (failure_code IS NOT NULL) AND (char_length(btrim(failure_code)) > 0)))),
    CONSTRAINT payment_paid_evidence_required CHECK (((status <> ALL (ARRAY['paid'::text, 'refunded'::text, 'partially_refunded'::text])) OR ((paid_at IS NOT NULL) AND (provider_transaction_id IS NOT NULL)))),
    CONSTRAINT payment_recovery_reference_required CHECK (((status <> 'recovering'::text) OR (recovery_id IS NOT NULL))),
    CONSTRAINT payment_refund_status_integrity CHECK ((((status = 'refunded'::text) AND (refunded_amount_minor = amount_minor) AND (refunded_at IS NOT NULL)) OR ((status = 'partially_refunded'::text) AND (refunded_amount_minor > 0) AND (refunded_amount_minor < amount_minor) AND (refunded_at IS NOT NULL)) OR ((status <> ALL (ARRAY['refunded'::text, 'partially_refunded'::text])) AND (refunded_amount_minor = 0) AND (refunded_at IS NULL)))),
    CONSTRAINT payment_simulator_only CHECK (((is_simulated = true) AND (provider = 'autoheal_simulator'::text))),
    CONSTRAINT payment_valid_amount CHECK ((amount_minor > 0)),
    CONSTRAINT payment_valid_attempt_count CHECK ((attempt_count >= 0)),
    CONSTRAINT payment_valid_correlation_id CHECK ((((char_length(correlation_id) >= 1) AND (char_length(correlation_id) <= 200)) AND (correlation_id = btrim(correlation_id)) AND (correlation_id !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_valid_currency CHECK ((currency = 'INR'::text)),
    CONSTRAINT payment_valid_failure_code CHECK (((failure_code IS NULL) OR ((char_length(failure_code) >= 1) AND (char_length(failure_code) <= 100)))),
    CONSTRAINT payment_valid_failure_reason CHECK (((failure_reason IS NULL) OR (char_length(failure_reason) <= 1000))),
    CONSTRAINT payment_valid_id CHECK ((id <> '00000000-0000-0000-0000-000000000000'::uuid)),
    CONSTRAINT payment_valid_idempotency_key CHECK ((((char_length(idempotency_key) >= 1) AND (char_length(idempotency_key) <= 200)) AND (idempotency_key = btrim(idempotency_key)) AND (idempotency_key !~ '[[:cntrl:]]'::text))),
    CONSTRAINT payment_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT payment_valid_method CHECK ((method = ANY (ARRAY['upi'::text, 'card'::text, 'net_banking'::text, 'wallet'::text, 'cash_on_delivery'::text]))),
    CONSTRAINT payment_valid_provider_reference CHECK (((provider_transaction_id IS NULL) OR (((char_length(provider_transaction_id) >= 1) AND (char_length(provider_transaction_id) <= 200)) AND (provider_transaction_id = btrim(provider_transaction_id)) AND (provider_transaction_id !~ '[[:cntrl:]]'::text)))),
    CONSTRAINT payment_valid_refund_amount CHECK (((refunded_amount_minor >= 0) AND (refunded_amount_minor <= amount_minor))),
    CONSTRAINT payment_valid_status CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'authorized'::text, 'paid'::text, 'failed'::text, 'recovering'::text, 'refunded'::text, 'partially_refunded'::text]))),
    CONSTRAINT payment_valid_timestamps CHECK (((updated_at >= created_at) AND ((authorized_at IS NULL) OR (authorized_at >= created_at)) AND ((paid_at IS NULL) OR (paid_at >= created_at)) AND ((failed_at IS NULL) OR (failed_at >= created_at)) AND ((last_verified_at IS NULL) OR (last_verified_at >= created_at)) AND ((refunded_at IS NULL) OR ((paid_at IS NOT NULL) AND (refunded_at >= paid_at))))),
    CONSTRAINT payment_valid_version CHECK ((version >= 1))
);

ALTER TABLE ONLY public.payment_transactions FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE payment_transactions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payment_transactions IS 'Durable simulated payment transaction ledger.';


--
-- Name: COLUMN payment_transactions.provider_transaction_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payment_transactions.provider_transaction_id IS 'Unique simulated payment provider reference used for reconciliation.';


--
-- Name: COLUMN payment_transactions.is_simulated; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payment_transactions.is_simulated IS 'Always true. Real financial transactions are prohibited in this prototype.';


--
-- Name: product_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_images (
    id text NOT NULL,
    product_id text NOT NULL,
    url text NOT NULL,
    storage_path text,
    alt text DEFAULT ''::text NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    attribution jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: COLUMN product_images.attribution; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.product_images.attribution IS 'Original image source, license, credit and content hash';


--
-- Name: product_variants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_variants (
    id text NOT NULL,
    product_id text NOT NULL,
    name text NOT NULL,
    value text NOT NULL,
    price_adjustment numeric(12,2) DEFAULT 0 NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_variants_stock_check CHECK ((stock >= 0))
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id text NOT NULL,
    sku text NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    brand text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    short_description text DEFAULT ''::text NOT NULL,
    category_id text NOT NULL,
    price numeric(12,2) NOT NULL,
    original_price numeric(12,2),
    currency text DEFAULT 'INR'::text NOT NULL,
    rating numeric(3,2) DEFAULT 0 NOT NULL,
    review_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    bestseller boolean DEFAULT false NOT NULL,
    new_arrival boolean DEFAULT false NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    specifications jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT products_check CHECK (((original_price IS NULL) OR (original_price >= price))),
    CONSTRAINT products_currency_check CHECK ((currency = 'INR'::text)),
    CONSTRAINT products_price_check CHECK ((price >= (0)::numeric)),
    CONSTRAINT products_rating_check CHECK (((rating >= (0)::numeric) AND (rating <= (5)::numeric))),
    CONSTRAINT products_review_count_check CHECK ((review_count >= 0)),
    CONSTRAINT products_specifications_check CHECK ((jsonb_typeof(specifications) = 'array'::text)),
    CONSTRAINT products_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text, 'out_of_stock'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text NOT NULL,
    full_name text DEFAULT ''::text NOT NULL,
    phone text,
    avatar_url text,
    role text DEFAULT 'customer'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    preferences jsonb DEFAULT '{"currency": "INR", "language": "en", "orderUpdates": true, "recoveryUpdates": true, "promotionalEmails": false, "pushNotifications": true, "emailNotifications": true}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['customer'::text, 'admin'::text, 'operator'::text]))),
    CONSTRAINT profiles_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text, 'suspended'::text])))
);


--
-- Name: recovery_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recovery_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recovery_id uuid NOT NULL,
    user_id uuid NOT NULL,
    sequence_number bigint NOT NULL,
    correlation_id text NOT NULL,
    idempotency_key text NOT NULL,
    event_type text NOT NULL,
    recovery_stage text NOT NULL,
    event_source text NOT NULL,
    severity text DEFAULT 'info'::text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    customer_visible boolean DEFAULT false NOT NULL,
    attempt_number integer DEFAULT 0 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recovery_events_simulated_only CHECK ((is_simulated IS TRUE)),
    CONSTRAINT recovery_events_valid_attempt CHECK (((attempt_number >= 0) AND (attempt_number <= 5))),
    CONSTRAINT recovery_events_valid_correlation CHECK (((char_length(btrim(correlation_id)) >= 1) AND (char_length(btrim(correlation_id)) <= 200))),
    CONSTRAINT recovery_events_valid_description CHECK (((char_length(btrim(description)) >= 1) AND (char_length(btrim(description)) <= 2000))),
    CONSTRAINT recovery_events_valid_key CHECK (((char_length(btrim(idempotency_key)) >= 1) AND (char_length(btrim(idempotency_key)) <= 200))),
    CONSTRAINT recovery_events_valid_metadata CHECK ((jsonb_typeof(metadata) = 'object'::text)),
    CONSTRAINT recovery_events_valid_sequence CHECK ((sequence_number >= 1)),
    CONSTRAINT recovery_events_valid_severity CHECK ((severity = ANY (ARRAY['info'::text, 'success'::text, 'warning'::text, 'error'::text, 'critical'::text]))),
    CONSTRAINT recovery_events_valid_source CHECK ((event_source = ANY (ARRAY['system'::text, 'worker'::text, 'failure_detector'::text, 'evidence_collector'::text, 'diagnosis_agent'::text, 'recovery_planner'::text, 'simulator'::text, 'safety_guardian'::text, 'recovery_executor'::text, 'independent_verifier'::text, 'passport_service'::text, 'admin'::text, 'operator'::text]))),
    CONSTRAINT recovery_events_valid_stage CHECK ((recovery_stage = ANY (ARRAY['detection'::text, 'evidence_collection'::text, 'diagnosis'::text, 'planning'::text, 'simulation'::text, 'guardian'::text, 'execution'::text, 'verification'::text, 'completed'::text, 'escalation'::text]))),
    CONSTRAINT recovery_events_valid_title CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 150))),
    CONSTRAINT recovery_events_valid_type CHECK ((event_type = ANY (ARRAY['incident_detected'::text, 'evidence_collection_started'::text, 'evidence_collected'::text, 'diagnosis_started'::text, 'diagnosis_completed'::text, 'diagnosis_failed'::text, 'plan_generated'::text, 'simulation_started'::text, 'simulation_passed'::text, 'simulation_failed'::text, 'guardian_approved'::text, 'guardian_rejected'::text, 'execution_started'::text, 'execution_completed'::text, 'execution_failed'::text, 'verification_started'::text, 'verification_passed'::text, 'verification_failed'::text, 'retry_scheduled'::text, 'worker_interrupted'::text, 'recovery_resumed'::text, 'manual_review_required'::text, 'recovery_resolved'::text, 'recovery_failed'::text, 'passport_generated'::text])))
);

ALTER TABLE ONLY public.recovery_events FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE recovery_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.recovery_events IS 'Append-only chronological audit trail of autonomous
recovery operations and safety decisions.';


--
-- Name: COLUMN recovery_events.sequence_number; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_events.sequence_number IS 'Incident-local event sequence allocated atomically
by the trusted event insertion RPC.';


--
-- Name: COLUMN recovery_events.customer_visible; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_events.customer_visible IS 'Marks events eligible for sanitized customer-facing
timeline serialization.';


--
-- Name: recovery_evidence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recovery_evidence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recovery_id uuid NOT NULL,
    user_id uuid NOT NULL,
    event_id uuid,
    correlation_id text NOT NULL,
    idempotency_key text NOT NULL,
    evidence_type text NOT NULL,
    evidence_source text NOT NULL,
    attempt_number integer DEFAULT 0 NOT NULL,
    evidence_payload jsonb NOT NULL,
    evidence_hash text NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    collected_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recovery_evidence_simulated_only CHECK ((is_simulated IS TRUE)),
    CONSTRAINT recovery_evidence_valid_attempt CHECK (((attempt_number >= 0) AND (attempt_number <= 5))),
    CONSTRAINT recovery_evidence_valid_correlation CHECK (((char_length(btrim(correlation_id)) >= 1) AND (char_length(btrim(correlation_id)) <= 200))),
    CONSTRAINT recovery_evidence_valid_hash CHECK ((evidence_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT recovery_evidence_valid_key CHECK (((char_length(btrim(idempotency_key)) >= 1) AND (char_length(btrim(idempotency_key)) <= 200))),
    CONSTRAINT recovery_evidence_valid_payload CHECK (((jsonb_typeof(evidence_payload) = 'object'::text) AND (evidence_payload <> '{}'::jsonb) AND (octet_length((evidence_payload)::text) <= 262144))),
    CONSTRAINT recovery_evidence_valid_source CHECK ((evidence_source = ANY (ARRAY['database'::text, 'payment_simulator'::text, 'failure_detector'::text, 'evidence_collector'::text, 'diagnosis_agent'::text, 'recovery_planner'::text, 'simulator'::text, 'safety_guardian'::text, 'recovery_executor'::text, 'independent_verifier'::text, 'worker'::text, 'system'::text]))),
    CONSTRAINT recovery_evidence_valid_type CHECK ((evidence_type = ANY (ARRAY['checkout_snapshot'::text, 'payment_snapshot'::text, 'payment_operation_snapshot'::text, 'payment_event_snapshot'::text, 'order_snapshot'::text, 'inventory_snapshot'::text, 'reservation_snapshot'::text, 'chaos_injection_snapshot'::text, 'failure_analysis'::text, 'ai_diagnosis'::text, 'recovery_plan'::text, 'simulation_result'::text, 'guardian_decision'::text, 'execution_result'::text, 'verification_result'::text, 'recovery_metrics'::text, 'escalation_report'::text]))),
    CONSTRAINT recovery_evidence_valid_version CHECK ((schema_version >= 1))
);

ALTER TABLE ONLY public.recovery_evidence FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE recovery_evidence; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.recovery_evidence IS 'Append-only structured evidence supporting diagnosis,
simulation, authorization and independent verification.';


--
-- Name: COLUMN recovery_evidence.evidence_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_evidence.evidence_hash IS 'SHA-256 digest of the canonical evidence payload,
to be calculated and validated by the trusted
evidence insertion RPC.';


--
-- Name: recovery_incidents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recovery_incidents (
    id uuid NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    correlation_id text NOT NULL,
    payment_id uuid,
    order_id uuid,
    injection_id uuid,
    incident_type text NOT NULL,
    severity text DEFAULT 'high'::text NOT NULL,
    status text DEFAULT 'detected'::text NOT NULL,
    failure_code text NOT NULL,
    failure_message text NOT NULL,
    root_cause text,
    diagnosis_confidence numeric(5,4),
    recovery_stage text DEFAULT 'detection'::text NOT NULL,
    proposed_action text,
    guardian_decision text DEFAULT 'pending'::text NOT NULL,
    verification_status text DEFAULT 'pending'::text NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    max_attempts integer DEFAULT 3 NOT NULL,
    customer_action_required boolean DEFAULT false NOT NULL,
    manual_review_required boolean DEFAULT false NOT NULL,
    evidence_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    diagnosis jsonb DEFAULT '{}'::jsonb NOT NULL,
    recovery_plan jsonb DEFAULT '{}'::jsonb NOT NULL,
    simulation_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    guardian_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    verification_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    real_money_moved boolean DEFAULT false NOT NULL,
    version bigint DEFAULT 1 NOT NULL,
    next_attempt_at timestamp with time zone,
    last_attempt_at timestamp with time zone,
    detected_at timestamp with time zone DEFAULT now() NOT NULL,
    recovery_started_at timestamp with time zone,
    resolved_at timestamp with time zone,
    failed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recovery_failed_integrity CHECK (((status <> 'failed'::text) OR ((failed_at IS NOT NULL) AND (resolved_at IS NULL) AND (next_attempt_at IS NULL)))),
    CONSTRAINT recovery_manual_review_integrity CHECK (((status <> 'manual_review'::text) OR ((manual_review_required IS TRUE) AND (next_attempt_at IS NULL)))),
    CONSTRAINT recovery_resolved_integrity CHECK (((status <> 'resolved'::text) OR ((recovery_stage = 'completed'::text) AND (guardian_decision = 'approved'::text) AND (verification_status = 'passed'::text) AND (payment_id IS NOT NULL) AND (order_id IS NOT NULL) AND (resolved_at IS NOT NULL) AND (failed_at IS NULL) AND (customer_action_required IS FALSE) AND (manual_review_required IS FALSE) AND (next_attempt_at IS NULL)))),
    CONSTRAINT recovery_simulated_only CHECK (((is_simulated IS TRUE) AND (real_money_moved IS FALSE))),
    CONSTRAINT recovery_valid_action CHECK (((proposed_action IS NULL) OR (proposed_action = ANY (ARRAY['complete_missing_order'::text, 'reconcile_transaction'::text, 'verify_existing_order'::text, 'escalate_manual_review'::text])))),
    CONSTRAINT recovery_valid_attempts CHECK ((((max_attempts >= 1) AND (max_attempts <= 5)) AND ((attempt_count >= 0) AND (attempt_count <= max_attempts)))),
    CONSTRAINT recovery_valid_confidence CHECK (((diagnosis_confidence IS NULL) OR ((diagnosis_confidence >= (0)::numeric) AND (diagnosis_confidence <= (1)::numeric)))),
    CONSTRAINT recovery_valid_correlation CHECK (((char_length(btrim(correlation_id)) >= 1) AND (char_length(btrim(correlation_id)) <= 200))),
    CONSTRAINT recovery_valid_evidence CHECK (((jsonb_typeof(evidence_snapshot) = 'object'::text) AND (jsonb_typeof(diagnosis) = 'object'::text) AND (jsonb_typeof(recovery_plan) = 'object'::text) AND (jsonb_typeof(simulation_result) = 'object'::text) AND (jsonb_typeof(guardian_result) = 'object'::text) AND (jsonb_typeof(verification_result) = 'object'::text))),
    CONSTRAINT recovery_valid_failure_code CHECK (((char_length(btrim(failure_code)) >= 1) AND (char_length(btrim(failure_code)) <= 100))),
    CONSTRAINT recovery_valid_failure_message CHECK (((char_length(btrim(failure_message)) >= 1) AND (char_length(btrim(failure_message)) <= 1000))),
    CONSTRAINT recovery_valid_guardian CHECK ((guardian_decision = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))),
    CONSTRAINT recovery_valid_severity CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT recovery_valid_stage CHECK ((recovery_stage = ANY (ARRAY['detection'::text, 'evidence_collection'::text, 'diagnosis'::text, 'planning'::text, 'simulation'::text, 'guardian'::text, 'execution'::text, 'verification'::text, 'completed'::text, 'escalation'::text]))),
    CONSTRAINT recovery_valid_status CHECK ((status = ANY (ARRAY['detected'::text, 'diagnosing'::text, 'planning'::text, 'simulating'::text, 'awaiting_approval'::text, 'recovering'::text, 'verifying'::text, 'resolved'::text, 'retry_scheduled'::text, 'manual_review'::text, 'failed'::text]))),
    CONSTRAINT recovery_valid_type CHECK ((incident_type = ANY (ARRAY['payment_success_order_missing'::text, 'payment_outcome_unknown'::text, 'order_outcome_unknown'::text, 'inventory_inconsistency'::text, 'interrupted_checkout'::text, 'unknown_failure'::text]))),
    CONSTRAINT recovery_valid_verification CHECK ((verification_status = ANY (ARRAY['pending'::text, 'passed'::text, 'failed'::text]))),
    CONSTRAINT recovery_valid_version CHECK ((version >= 1))
);

ALTER TABLE ONLY public.recovery_incidents FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE recovery_incidents; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.recovery_incidents IS 'Persistent autonomous recovery incidents containing
diagnosis, recovery plans, safety decisions and
independent verification evidence.';


--
-- Name: COLUMN recovery_incidents.id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_incidents.id IS 'Existing recovery_id assigned by the checkout
failure handling workflow.';


--
-- Name: COLUMN recovery_incidents.guardian_decision; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_incidents.guardian_decision IS 'Deterministic safety decision, not an unrestricted
AI model authorization.';


--
-- Name: COLUMN recovery_incidents.verification_result; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_incidents.verification_result IS 'Independent evidence collected after execution
to establish recovery correctness.';


--
-- Name: recovery_passports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recovery_passports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recovery_id uuid NOT NULL,
    checkout_id uuid NOT NULL,
    user_id uuid NOT NULL,
    order_id uuid NOT NULL,
    payment_id uuid NOT NULL,
    passport_number text DEFAULT ('AHP-'::text || upper(replace((gen_random_uuid())::text, '-'::text, ''::text))) NOT NULL,
    schema_version integer DEFAULT 1 NOT NULL,
    status text DEFAULT 'verified'::text NOT NULL,
    incident_version bigint NOT NULL,
    incident_type text NOT NULL,
    root_cause text NOT NULL,
    diagnosis jsonb NOT NULL,
    recovery_plan jsonb NOT NULL,
    simulation jsonb NOT NULL,
    guardian jsonb NOT NULL,
    execution jsonb NOT NULL,
    verification jsonb NOT NULL,
    timeline jsonb NOT NULL,
    evidence_references jsonb NOT NULL,
    customer_summary text NOT NULL,
    currency text DEFAULT 'INR'::text NOT NULL,
    recovered_amount_minor bigint NOT NULL,
    payment_count integer NOT NULL,
    capture_count integer NOT NULL,
    order_count integer NOT NULL,
    recovery_duration_ms bigint NOT NULL,
    is_simulated boolean DEFAULT true NOT NULL,
    real_money_moved boolean DEFAULT false NOT NULL,
    content_hash text NOT NULL,
    hash_algorithm text DEFAULT 'SHA-256'::text NOT NULL,
    verified_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT recovery_passport_timestamp_check CHECK ((created_at >= verified_at)),
    CONSTRAINT recovery_passports_capture_count_check CHECK ((capture_count = 1)),
    CONSTRAINT recovery_passports_content_hash_check CHECK ((content_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT recovery_passports_currency_check CHECK ((currency = 'INR'::text)),
    CONSTRAINT recovery_passports_customer_summary_check CHECK (((length(TRIM(BOTH FROM customer_summary)) >= 1) AND (length(TRIM(BOTH FROM customer_summary)) <= 2000))),
    CONSTRAINT recovery_passports_diagnosis_check CHECK ((jsonb_typeof(diagnosis) = 'object'::text)),
    CONSTRAINT recovery_passports_evidence_references_check CHECK (((jsonb_typeof(evidence_references) = 'array'::text) AND (jsonb_array_length(evidence_references) > 0))),
    CONSTRAINT recovery_passports_execution_check CHECK ((jsonb_typeof(execution) = 'object'::text)),
    CONSTRAINT recovery_passports_guardian_check CHECK ((jsonb_typeof(guardian) = 'object'::text)),
    CONSTRAINT recovery_passports_hash_algorithm_check CHECK ((hash_algorithm = 'SHA-256'::text)),
    CONSTRAINT recovery_passports_incident_type_check CHECK ((length(TRIM(BOTH FROM incident_type)) > 0)),
    CONSTRAINT recovery_passports_incident_version_check CHECK ((incident_version >= 1)),
    CONSTRAINT recovery_passports_is_simulated_check CHECK ((is_simulated IS TRUE)),
    CONSTRAINT recovery_passports_order_count_check CHECK ((order_count = 1)),
    CONSTRAINT recovery_passports_payment_count_check CHECK ((payment_count = 1)),
    CONSTRAINT recovery_passports_real_money_moved_check CHECK ((real_money_moved IS FALSE)),
    CONSTRAINT recovery_passports_recovered_amount_minor_check CHECK ((recovered_amount_minor > 0)),
    CONSTRAINT recovery_passports_recovery_duration_ms_check CHECK ((recovery_duration_ms >= 0)),
    CONSTRAINT recovery_passports_recovery_plan_check CHECK ((jsonb_typeof(recovery_plan) = 'object'::text)),
    CONSTRAINT recovery_passports_root_cause_check CHECK ((length(TRIM(BOTH FROM root_cause)) > 0)),
    CONSTRAINT recovery_passports_schema_version_check CHECK ((schema_version = 1)),
    CONSTRAINT recovery_passports_simulation_check CHECK ((jsonb_typeof(simulation) = 'object'::text)),
    CONSTRAINT recovery_passports_status_check CHECK ((status = 'verified'::text)),
    CONSTRAINT recovery_passports_timeline_check CHECK (((jsonb_typeof(timeline) = 'array'::text) AND (jsonb_array_length(timeline) > 0))),
    CONSTRAINT recovery_passports_verification_check CHECK ((jsonb_typeof(verification) = 'object'::text))
);

ALTER TABLE ONLY public.recovery_passports FORCE ROW LEVEL SECURITY;


--
-- Name: TABLE recovery_passports; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.recovery_passports IS 'Immutable evidence-linked reports for independently verified simulated recoveries.';


--
-- Name: COLUMN recovery_passports.payment_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_passports.payment_id IS 'Original simulated payment reference protected by a foreign key to payment_transactions.';


--
-- Name: COLUMN recovery_passports.guardian; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_passports.guardian IS 'Snapshot of recovery authorization and Guardian safety checks.';


--
-- Name: COLUMN recovery_passports.verification; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_passports.verification IS 'Snapshot of independent recovery verification results.';


--
-- Name: COLUMN recovery_passports.evidence_references; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_passports.evidence_references IS 'References to existing recovery evidence ledger records.';


--
-- Name: COLUMN recovery_passports.content_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.recovery_passports.content_hash IS 'SHA-256 integrity digest. Not a digital signature or independent proof against privileged tampering.';


--
-- Name: addresses addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT addresses_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);


--
-- Name: chaos_injections chaos_injections_checkout_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chaos_injections
    ADD CONSTRAINT chaos_injections_checkout_id_key UNIQUE (checkout_id);


--
-- Name: chaos_injections chaos_injections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chaos_injections
    ADD CONSTRAINT chaos_injections_pkey PRIMARY KEY (id);


--
-- Name: checkout_transactions checkout_owner_identity_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_owner_identity_unique UNIQUE (id, user_id);


--
-- Name: checkout_transactions checkout_transactions_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_transactions_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: checkout_transactions checkout_transactions_order_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_transactions_order_id_key UNIQUE (order_id);


--
-- Name: checkout_transactions checkout_transactions_payment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_transactions_payment_id_key UNIQUE (payment_id);


--
-- Name: checkout_transactions checkout_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_transactions_pkey PRIMARY KEY (id);


--
-- Name: inventory_batch_operations inventory_batch_operations_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_batch_operations
    ADD CONSTRAINT inventory_batch_operations_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: inventory_batch_operations inventory_batch_operations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_batch_operations
    ADD CONSTRAINT inventory_batch_operations_pkey PRIMARY KEY (id);


--
-- Name: inventory_movements inventory_movements_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: inventory_movements inventory_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);


--
-- Name: inventory inventory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_pkey PRIMARY KEY (product_id);


--
-- Name: inventory_reservations inventory_reservation_checkout_product_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservation_checkout_product_unique UNIQUE (checkout_id, product_id);


--
-- Name: inventory_reservations inventory_reservation_key_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservation_key_unique UNIQUE (reservation_key);


--
-- Name: inventory_reservations inventory_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservations_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_unique_product; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_unique_product UNIQUE (order_id, product_id);


--
-- Name: order_timeline_events order_timeline_events_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_timeline_events
    ADD CONSTRAINT order_timeline_events_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: order_timeline_events order_timeline_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_timeline_events
    ADD CONSTRAINT order_timeline_events_pkey PRIMARY KEY (id);


--
-- Name: orders orders_checkout_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_checkout_id_key UNIQUE (checkout_id);


--
-- Name: orders orders_checkout_identity_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_checkout_identity_unique UNIQUE (id, checkout_id, user_id);


--
-- Name: orders orders_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_order_number_key UNIQUE (order_number);


--
-- Name: orders orders_owner_identity_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_owner_identity_unique UNIQUE (id, user_id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: payment_transactions payment_checkout_identity_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_checkout_identity_unique UNIQUE (id, checkout_id, user_id);


--
-- Name: payment_events payment_events_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: payment_events payment_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_pkey PRIMARY KEY (id);


--
-- Name: payment_events payment_events_provider_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_provider_event_id_key UNIQUE (provider_event_id);


--
-- Name: payment_operations payment_operations_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_operations
    ADD CONSTRAINT payment_operations_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: payment_operations payment_operations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_operations
    ADD CONSTRAINT payment_operations_pkey PRIMARY KEY (id);


--
-- Name: payment_transactions payment_transactions_checkout_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_checkout_id_key UNIQUE (checkout_id);


--
-- Name: payment_transactions payment_transactions_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: payment_transactions payment_transactions_order_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_order_id_key UNIQUE (order_id);


--
-- Name: payment_transactions payment_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_pkey PRIMARY KEY (id);


--
-- Name: payment_transactions payment_transactions_provider_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_transactions_provider_transaction_id_key UNIQUE (provider_transaction_id);


--
-- Name: product_images product_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_pkey PRIMARY KEY (id);


--
-- Name: product_variants product_variants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_pkey PRIMARY KEY (id);


--
-- Name: product_variants product_variants_product_id_name_value_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_name_value_key UNIQUE (product_id, name, value);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sku_key UNIQUE (sku);


--
-- Name: products products_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_slug_key UNIQUE (slug);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: recovery_events recovery_events_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_events
    ADD CONSTRAINT recovery_events_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: recovery_events recovery_events_owner_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_events
    ADD CONSTRAINT recovery_events_owner_unique UNIQUE (id, recovery_id, user_id);


--
-- Name: recovery_events recovery_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_events
    ADD CONSTRAINT recovery_events_pkey PRIMARY KEY (id);


--
-- Name: recovery_events recovery_events_sequence_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_events
    ADD CONSTRAINT recovery_events_sequence_unique UNIQUE (recovery_id, sequence_number);


--
-- Name: recovery_evidence recovery_evidence_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_evidence
    ADD CONSTRAINT recovery_evidence_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: recovery_evidence recovery_evidence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_evidence
    ADD CONSTRAINT recovery_evidence_pkey PRIMARY KEY (id);


--
-- Name: recovery_incidents recovery_incidents_checkout_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_checkout_id_key UNIQUE (checkout_id);


--
-- Name: recovery_incidents recovery_incidents_injection_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_injection_id_key UNIQUE (injection_id);


--
-- Name: recovery_incidents recovery_incidents_owner_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_owner_unique UNIQUE (id, user_id);


--
-- Name: recovery_incidents recovery_incidents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_pkey PRIMARY KEY (id);


--
-- Name: recovery_passports recovery_passports_passport_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_passport_number_key UNIQUE (passport_number);


--
-- Name: recovery_passports recovery_passports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_pkey PRIMARY KEY (id);


--
-- Name: recovery_passports recovery_passports_recovery_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_recovery_id_key UNIQUE (recovery_id);


--
-- Name: chaos_active_expiration_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chaos_active_expiration_idx ON public.chaos_injections USING btree (expires_at) WHERE (status = 'armed'::text);


--
-- Name: chaos_customer_history_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chaos_customer_history_idx ON public.chaos_injections USING btree (target_user_id, created_at DESC);


--
-- Name: chaos_one_armed_per_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX chaos_one_armed_per_customer ON public.chaos_injections USING btree (target_user_id) WHERE (status = 'armed'::text);


--
-- Name: chaos_staff_history_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chaos_staff_history_idx ON public.chaos_injections USING btree (armed_by, created_at DESC);


--
-- Name: chaos_status_history_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chaos_status_history_idx ON public.chaos_injections USING btree (status, created_at DESC);


--
-- Name: checkout_one_unresolved_per_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX checkout_one_unresolved_per_user_idx ON public.checkout_transactions USING btree (user_id) WHERE (status = ANY (ARRAY['processing'::text, 'recovering'::text, 'reconciliation_required'::text]));


--
-- Name: checkout_transactions_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_transactions_correlation_idx ON public.checkout_transactions USING btree (correlation_id);


--
-- Name: checkout_transactions_lease_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_transactions_lease_idx ON public.checkout_transactions USING btree (lease_expires_at) WHERE (lease_token IS NOT NULL);


--
-- Name: checkout_transactions_recovery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_transactions_recovery_idx ON public.checkout_transactions USING btree (recovery_id) WHERE (recovery_id IS NOT NULL);


--
-- Name: checkout_transactions_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_transactions_user_created_idx ON public.checkout_transactions USING btree (user_id, created_at DESC);


--
-- Name: checkout_transactions_worker_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX checkout_transactions_worker_idx ON public.checkout_transactions USING btree (next_attempt_at, created_at) WHERE (status = ANY (ARRAY['processing'::text, 'recovering'::text, 'reconciliation_required'::text]));


--
-- Name: idx_addresses_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_addresses_user_id ON public.addresses USING btree (user_id);


--
-- Name: idx_addresses_user_sort; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_addresses_user_sort ON public.addresses USING btree (user_id, is_default DESC, created_at DESC, id);


--
-- Name: idx_inventory_available; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_available ON public.inventory USING btree (available_quantity);


--
-- Name: idx_inventory_batch_checkout; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_batch_checkout ON public.inventory_batch_operations USING btree (checkout_id, created_at DESC);


--
-- Name: idx_inventory_batch_correlation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_batch_correlation ON public.inventory_batch_operations USING btree (correlation_id);


--
-- Name: idx_inventory_movements_correlation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_movements_correlation ON public.inventory_movements USING btree (correlation_id);


--
-- Name: idx_inventory_movements_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_movements_product ON public.inventory_movements USING btree (product_id, created_at DESC);


--
-- Name: idx_inventory_reservations_correlation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_reservations_correlation ON public.inventory_reservations USING btree (correlation_id);


--
-- Name: idx_inventory_reservations_expiry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_reservations_expiry ON public.inventory_reservations USING btree (expires_at) WHERE (status = 'reserved'::text);


--
-- Name: idx_inventory_reservations_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_reservations_product ON public.inventory_reservations USING btree (product_id, status);


--
-- Name: idx_inventory_reservations_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inventory_reservations_user ON public.inventory_reservations USING btree (user_id, created_at DESC);


--
-- Name: idx_product_images_primary; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_product_images_primary ON public.product_images USING btree (product_id) WHERE (is_primary = true);


--
-- Name: idx_product_images_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_images_product ON public.product_images USING btree (product_id);


--
-- Name: idx_product_variants_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_variants_product ON public.product_variants USING btree (product_id);


--
-- Name: idx_products_bestseller; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_bestseller ON public.products USING btree (bestseller) WHERE (bestseller = true);


--
-- Name: idx_products_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_brand ON public.products USING btree (brand);


--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (category_id);


--
-- Name: idx_products_featured; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_featured ON public.products USING btree (featured) WHERE (featured = true);


--
-- Name: idx_products_new_arrival; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_new_arrival ON public.products USING btree (new_arrival) WHERE (new_arrival = true);


--
-- Name: idx_products_price; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_price ON public.products USING btree (price);


--
-- Name: idx_products_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_search ON public.products USING gin (to_tsvector('simple'::regconfig, ((((name || ' '::text) || brand) || ' '::text) || description)));


--
-- Name: idx_products_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_status ON public.products USING btree (status);


--
-- Name: idx_profiles_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_email ON public.profiles USING btree (email);


--
-- Name: idx_profiles_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_role ON public.profiles USING btree (role);


--
-- Name: idx_profiles_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_status ON public.profiles USING btree (status);


--
-- Name: idx_recovery_passports_checkout; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recovery_passports_checkout ON public.recovery_passports USING btree (checkout_id);


--
-- Name: idx_recovery_passports_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recovery_passports_order ON public.recovery_passports USING btree (order_id);


--
-- Name: idx_recovery_passports_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recovery_passports_payment ON public.recovery_passports USING btree (payment_id);


--
-- Name: idx_recovery_passports_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recovery_passports_user_created ON public.recovery_passports USING btree (user_id, created_at DESC);


--
-- Name: idx_recovery_passports_verified; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recovery_passports_verified ON public.recovery_passports USING btree (verified_at DESC);


--
-- Name: order_items_owner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_owner_idx ON public.order_items USING btree (user_id, order_id);


--
-- Name: order_items_product_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_product_idx ON public.order_items USING btree (product_id);


--
-- Name: order_timeline_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_timeline_correlation_idx ON public.order_timeline_events USING btree (correlation_id);


--
-- Name: order_timeline_order_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_timeline_order_created_idx ON public.order_timeline_events USING btree (order_id, created_at, id);


--
-- Name: order_timeline_recovery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_timeline_recovery_idx ON public.order_timeline_events USING btree (recovery_id) WHERE (recovery_id IS NOT NULL);


--
-- Name: orders_recovery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_recovery_idx ON public.orders USING btree (recovery_id) WHERE (recovery_id IS NOT NULL);


--
-- Name: orders_status_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_status_created_idx ON public.orders USING btree (status, created_at DESC);


--
-- Name: orders_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_user_created_idx ON public.orders USING btree (user_id, created_at DESC, id);


--
-- Name: orders_user_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_user_status_idx ON public.orders USING btree (user_id, status, created_at DESC);


--
-- Name: payment_events_checkout_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_events_checkout_idx ON public.payment_events USING btree (checkout_id, created_at);


--
-- Name: payment_events_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_events_correlation_idx ON public.payment_events USING btree (correlation_id);


--
-- Name: payment_events_payment_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_events_payment_created_idx ON public.payment_events USING btree (payment_id, created_at, id);


--
-- Name: payment_operations_checkout_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_operations_checkout_idx ON public.payment_operations USING btree (checkout_id, created_at);


--
-- Name: payment_operations_payment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_operations_payment_idx ON public.payment_operations USING btree (payment_id, created_at);


--
-- Name: payment_transactions_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_transactions_correlation_idx ON public.payment_transactions USING btree (correlation_id);


--
-- Name: payment_transactions_recovery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_transactions_recovery_idx ON public.payment_transactions USING btree (recovery_id) WHERE (recovery_id IS NOT NULL);


--
-- Name: payment_transactions_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_transactions_status_idx ON public.payment_transactions USING btree (status, updated_at);


--
-- Name: payment_transactions_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_transactions_user_created_idx ON public.payment_transactions USING btree (user_id, created_at DESC);


--
-- Name: recovery_events_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_events_correlation_idx ON public.recovery_events USING btree (correlation_id);


--
-- Name: recovery_events_customer_timeline_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_events_customer_timeline_idx ON public.recovery_events USING btree (user_id, recovery_id, sequence_number) WHERE (customer_visible IS TRUE);


--
-- Name: recovery_events_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_events_type_idx ON public.recovery_events USING btree (recovery_id, event_type, created_at DESC);


--
-- Name: recovery_evidence_event_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_evidence_event_idx ON public.recovery_evidence USING btree (event_id) WHERE (event_id IS NOT NULL);


--
-- Name: recovery_evidence_hash_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_evidence_hash_idx ON public.recovery_evidence USING btree (evidence_hash);


--
-- Name: recovery_evidence_incident_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_evidence_incident_idx ON public.recovery_evidence USING btree (recovery_id, collected_at DESC);


--
-- Name: recovery_evidence_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_evidence_type_idx ON public.recovery_evidence USING btree (recovery_id, evidence_type, attempt_number);


--
-- Name: recovery_incidents_correlation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_correlation_idx ON public.recovery_incidents USING btree (correlation_id);


--
-- Name: recovery_incidents_due_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_due_idx ON public.recovery_incidents USING btree (next_attempt_at) WHERE (status = ANY (ARRAY['detected'::text, 'retry_scheduled'::text]));


--
-- Name: recovery_incidents_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_order_idx ON public.recovery_incidents USING btree (order_id) WHERE (order_id IS NOT NULL);


--
-- Name: recovery_incidents_payment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_payment_idx ON public.recovery_incidents USING btree (payment_id) WHERE (payment_id IS NOT NULL);


--
-- Name: recovery_incidents_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_status_idx ON public.recovery_incidents USING btree (status, created_at DESC);


--
-- Name: recovery_incidents_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_incidents_user_idx ON public.recovery_incidents USING btree (user_id, created_at DESC);


--
-- Name: uq_addresses_one_default; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_addresses_one_default ON public.addresses USING btree (user_id) WHERE (is_default = true);


--
-- Name: recovery_events auto_generate_verified_recovery_passport; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER auto_generate_verified_recovery_passport AFTER INSERT ON public.recovery_events FOR EACH ROW WHEN ((new.event_type = 'recovery_resolved'::text)) EXECUTE FUNCTION public.auto_generate_recovery_passport();


--
-- Name: categories categories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: chaos_injections chaos_injections_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER chaos_injections_updated_at BEFORE UPDATE ON public.chaos_injections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: checkout_transactions checkout_transactions_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER checkout_transactions_set_updated_at BEFORE UPDATE ON public.checkout_transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: orders enforce_recovery_order_authorization; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_recovery_order_authorization BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.enforce_recovery_order_authorization();


--
-- Name: inventory_reservations inventory_reservations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER inventory_reservations_updated_at BEFORE UPDATE ON public.inventory_reservations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: inventory inventory_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER inventory_updated_at BEFORE UPDATE ON public.inventory FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: orders orders_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: payment_transactions payment_transactions_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER payment_transactions_set_updated_at BEFORE UPDATE ON public.payment_transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: recovery_passports prevent_recovery_passport_mutation; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER prevent_recovery_passport_mutation BEFORE DELETE OR UPDATE OR TRUNCATE ON public.recovery_passports FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_passport_mutation();


--
-- Name: product_variants product_variants_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER product_variants_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: products products_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: profiles profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: recovery_events recovery_events_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER recovery_events_immutable BEFORE DELETE OR UPDATE ON public.recovery_events FOR EACH ROW EXECUTE FUNCTION public.prevent_recovery_ledger_mutation();


--
-- Name: recovery_evidence recovery_evidence_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER recovery_evidence_immutable BEFORE DELETE OR UPDATE ON public.recovery_evidence FOR EACH ROW EXECUTE FUNCTION public.prevent_recovery_ledger_mutation();


--
-- Name: recovery_incidents recovery_incidents_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER recovery_incidents_updated_at BEFORE UPDATE ON public.recovery_incidents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: addresses set_addresses_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_addresses_updated_at BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: addresses addresses_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT addresses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: chaos_injections chaos_injections_armed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chaos_injections
    ADD CONSTRAINT chaos_injections_armed_by_fkey FOREIGN KEY (armed_by) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: chaos_injections chaos_injections_checkout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chaos_injections
    ADD CONSTRAINT chaos_injections_checkout_id_fkey FOREIGN KEY (checkout_id) REFERENCES public.checkout_transactions(id) ON DELETE RESTRICT;


--
-- Name: chaos_injections chaos_injections_target_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chaos_injections
    ADD CONSTRAINT chaos_injections_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: checkout_transactions checkout_order_identity_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_order_identity_fk FOREIGN KEY (order_id, id, user_id) REFERENCES public.orders(id, checkout_id, user_id) ON DELETE RESTRICT;


--
-- Name: checkout_transactions checkout_payment_identity_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_payment_identity_fk FOREIGN KEY (payment_id, id, user_id) REFERENCES public.payment_transactions(id, checkout_id, user_id) ON DELETE RESTRICT;


--
-- Name: checkout_transactions checkout_transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.checkout_transactions
    ADD CONSTRAINT checkout_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: inventory_batch_operations inventory_batch_operations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_batch_operations
    ADD CONSTRAINT inventory_batch_operations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: inventory_movements inventory_movements_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;


--
-- Name: inventory inventory_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory
    ADD CONSTRAINT inventory_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;


--
-- Name: inventory_reservations inventory_reservations_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservations_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.inventory(product_id) ON DELETE RESTRICT;


--
-- Name: inventory_reservations inventory_reservations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_reservations
    ADD CONSTRAINT inventory_reservations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: order_items order_items_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_owner_fk FOREIGN KEY (order_id, user_id) REFERENCES public.orders(id, user_id) ON DELETE RESTRICT;


--
-- Name: order_items order_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;


--
-- Name: order_timeline_events order_timeline_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_timeline_events
    ADD CONSTRAINT order_timeline_owner_fk FOREIGN KEY (order_id, user_id) REFERENCES public.orders(id, user_id) ON DELETE RESTRICT;


--
-- Name: orders orders_checkout_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_checkout_owner_fk FOREIGN KEY (checkout_id, user_id) REFERENCES public.checkout_transactions(id, user_id) ON DELETE RESTRICT;


--
-- Name: orders orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: payment_transactions payment_checkout_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_checkout_owner_fk FOREIGN KEY (checkout_id, user_id) REFERENCES public.checkout_transactions(id, user_id) ON DELETE RESTRICT;


--
-- Name: payment_events payment_events_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_owner_fk FOREIGN KEY (payment_id, checkout_id, user_id) REFERENCES public.payment_transactions(id, checkout_id, user_id) ON DELETE RESTRICT;


--
-- Name: payment_operations payment_operations_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_operations
    ADD CONSTRAINT payment_operations_owner_fk FOREIGN KEY (payment_id, checkout_id, user_id) REFERENCES public.payment_transactions(id, checkout_id, user_id) ON DELETE RESTRICT;


--
-- Name: payment_transactions payment_order_identity_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_transactions
    ADD CONSTRAINT payment_order_identity_fk FOREIGN KEY (order_id, checkout_id, user_id) REFERENCES public.orders(id, checkout_id, user_id) ON DELETE RESTRICT;


--
-- Name: product_images product_images_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: product_variants product_variants_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: recovery_events recovery_events_incident_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_events
    ADD CONSTRAINT recovery_events_incident_owner_fk FOREIGN KEY (recovery_id, user_id) REFERENCES public.recovery_incidents(id, user_id) ON DELETE RESTRICT;


--
-- Name: recovery_evidence recovery_evidence_event_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_evidence
    ADD CONSTRAINT recovery_evidence_event_owner_fk FOREIGN KEY (event_id, recovery_id, user_id) REFERENCES public.recovery_events(id, recovery_id, user_id) ON DELETE RESTRICT;


--
-- Name: recovery_evidence recovery_evidence_incident_owner_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_evidence
    ADD CONSTRAINT recovery_evidence_incident_owner_fk FOREIGN KEY (recovery_id, user_id) REFERENCES public.recovery_incidents(id, user_id) ON DELETE RESTRICT;


--
-- Name: recovery_incidents recovery_incidents_checkout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_checkout_id_fkey FOREIGN KEY (checkout_id) REFERENCES public.checkout_transactions(id) ON DELETE RESTRICT;


--
-- Name: recovery_incidents recovery_incidents_injection_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_injection_id_fkey FOREIGN KEY (injection_id) REFERENCES public.chaos_injections(id) ON DELETE RESTRICT;


--
-- Name: recovery_incidents recovery_incidents_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;


--
-- Name: recovery_incidents recovery_incidents_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payment_transactions(id) ON DELETE RESTRICT;


--
-- Name: recovery_incidents recovery_incidents_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_incidents
    ADD CONSTRAINT recovery_incidents_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: recovery_passports recovery_passports_checkout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_checkout_id_fkey FOREIGN KEY (checkout_id) REFERENCES public.checkout_transactions(id) ON DELETE RESTRICT;


--
-- Name: recovery_passports recovery_passports_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT;


--
-- Name: recovery_passports recovery_passports_payment_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_payment_fk FOREIGN KEY (payment_id) REFERENCES public.payment_transactions(id) ON DELETE RESTRICT;


--
-- Name: recovery_passports recovery_passports_recovery_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_recovery_id_fkey FOREIGN KEY (recovery_id) REFERENCES public.recovery_incidents(id) ON DELETE RESTRICT;


--
-- Name: recovery_passports recovery_passports_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_passports
    ADD CONSTRAINT recovery_passports_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- Name: addresses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

--
-- Name: addresses addresses_deny_anonymous; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY addresses_deny_anonymous ON public.addresses AS RESTRICTIVE TO anon USING (false) WITH CHECK (false);


--
-- Name: POLICY addresses_deny_anonymous ON addresses; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON POLICY addresses_deny_anonymous ON public.addresses IS 'Prevents anonymous direct access to customer addresses.';


--
-- Name: addresses addresses_deny_direct_customer; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY addresses_deny_direct_customer ON public.addresses AS RESTRICTIVE TO authenticated USING (false) WITH CHECK (false);


--
-- Name: POLICY addresses_deny_direct_customer ON addresses; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON POLICY addresses_deny_direct_customer ON public.addresses IS 'Requires authenticated customers to use the AutoHeal backend API.';


--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: categories categories_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY categories_public_read ON public.categories FOR SELECT TO authenticated, anon USING ((is_active = true));


--
-- Name: chaos_injections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chaos_injections ENABLE ROW LEVEL SECURITY;

--
-- Name: checkout_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.checkout_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: checkout_transactions checkout_transactions_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY checkout_transactions_deny_client_access ON public.checkout_transactions AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: inventory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory_batch_operations inventory_batch_deny_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY inventory_batch_deny_public ON public.inventory_batch_operations AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: inventory_batch_operations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory_batch_operations ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory_reservations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;

--
-- Name: inventory_reservations inventory_reservations_deny_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY inventory_reservations_deny_public ON public.inventory_reservations AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: order_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

--
-- Name: order_items order_items_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY order_items_deny_client_access ON public.order_items AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: order_timeline_events order_timeline_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY order_timeline_deny_client_access ON public.order_timeline_events AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: order_timeline_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_timeline_events ENABLE ROW LEVEL SECURITY;

--
-- Name: orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

--
-- Name: orders orders_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY orders_deny_client_access ON public.orders AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: payment_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_events payment_events_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY payment_events_deny_client_access ON public.payment_events AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: payment_operations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_operations ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_operations payment_operations_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY payment_operations_deny_client_access ON public.payment_operations AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: payment_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_transactions payment_transactions_deny_client_access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY payment_transactions_deny_client_access ON public.payment_transactions AS RESTRICTIVE TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: product_images; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

--
-- Name: product_images product_images_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY product_images_public_read ON public.product_images FOR SELECT TO authenticated, anon USING ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_images.product_id) AND (p.status = ANY (ARRAY['active'::text, 'out_of_stock'::text]))))));


--
-- Name: product_variants; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

--
-- Name: product_variants product_variants_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY product_variants_public_read ON public.product_variants FOR SELECT TO authenticated, anon USING (((is_active = true) AND (EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_variants.product_id) AND (p.status = ANY (ARRAY['active'::text, 'out_of_stock'::text])))))));


--
-- Name: products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

--
-- Name: products products_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY products_public_read ON public.products FOR SELECT TO authenticated, anon USING (((status = ANY (ARRAY['active'::text, 'out_of_stock'::text])) AND (EXISTS ( SELECT 1
   FROM public.categories c
  WHERE ((c.id = products.category_id) AND (c.is_active = true))))));


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = id));


--
-- Name: profiles profiles_update_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (((( SELECT auth.uid() AS uid) = id) AND (status = 'active'::text))) WITH CHECK (((( SELECT auth.uid() AS uid) = id) AND (status = 'active'::text)));


--
-- Name: recovery_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recovery_events ENABLE ROW LEVEL SECURITY;

--
-- Name: recovery_evidence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recovery_evidence ENABLE ROW LEVEL SECURITY;

--
-- Name: recovery_incidents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recovery_incidents ENABLE ROW LEVEL SECURITY;

--
-- Name: recovery_passports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recovery_passports ENABLE ROW LEVEL SECURITY;

--

-- =============================================
-- AUTOHEAL AI APPLICATION PERMISSION BASELINE
-- =============================================

REVOKE ALL PRIVILEGES ON TABLE public.addresses FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.categories FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.chaos_injections FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.checkout_transactions FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.inventory FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.inventory_batch_operations FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.inventory_movements FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.inventory_reservations FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.order_items FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.order_timeline_events FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.orders FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.payment_events FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.payment_operations FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.payment_transactions FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.product_images FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.product_variants FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.products FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.recovery_events FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.recovery_evidence FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.recovery_incidents FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.recovery_passports FROM PUBLIC, anon, authenticated, service_role;

DO $autoheal_acl$
DECLARE
    fn record;
BEGIN
    FOR fn IN
        SELECT p.oid::regprocedure AS signature
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n
          ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname IN ('acquire_checkout_lease', 'advance_recovery_stage', 'append_recovery_event', 'append_recovery_evidence', 'arm_chaos_injection', 'auto_generate_recovery_passport', 'calculate_passport_hash', 'cancel_chaos_injection', 'capture_checkout_payment', 'confirm_checkout_order', 'consume_chaos_injection', 'create_customer_address', 'delete_customer_address', 'discover_pending_checkouts', 'enforce_recovery_order_authorization', 'evaluate_recovery_guardian', 'execute_inventory_batch', 'execute_inventory_operation', 'expire_chaos_injections', 'generate_recovery_passport', 'handle_checkout_failure', 'handle_new_user', 'prepare_checkout_transaction', 'prevent_passport_mutation', 'prevent_recovery_ledger_mutation', 'register_checkout_transaction', 'register_recovery_incident', 'release_checkout_lease', 'renew_checkout_lease', 'retry_missing_recovery_passports', 'schedule_recovery_retry', 'set_default_customer_address', 'set_updated_at', 'sync_profile_email', 'update_customer_address', 'update_customer_preferences', 'verify_and_resolve_recovery', 'verify_recovery_passport_integrity')
    LOOP
        EXECUTE format(
            'REVOKE ALL PRIVILEGES ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role',
            fn.signature
        );
    END LOOP;
END;
$autoheal_acl$;

-- Restore explicit application grants below.

-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.acquire_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_expected_version bigint, p_lease_seconds integer) TO service_role;


--
-- Name: FUNCTION advance_recovery_stage(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_target_stage text, p_stage_data jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.advance_recovery_stage(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_target_stage text, p_stage_data jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.advance_recovery_stage(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_target_stage text, p_stage_data jsonb) TO service_role;


--
-- Name: FUNCTION append_recovery_event(p_recovery_id uuid, p_user_id uuid, p_idempotency_key text, p_event_type text, p_recovery_stage text, p_event_source text, p_severity text, p_title text, p_description text, p_customer_visible boolean, p_metadata jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.append_recovery_event(p_recovery_id uuid, p_user_id uuid, p_idempotency_key text, p_event_type text, p_recovery_stage text, p_event_source text, p_severity text, p_title text, p_description text, p_customer_visible boolean, p_metadata jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.append_recovery_event(p_recovery_id uuid, p_user_id uuid, p_idempotency_key text, p_event_type text, p_recovery_stage text, p_event_source text, p_severity text, p_title text, p_description text, p_customer_visible boolean, p_metadata jsonb) TO service_role;


--
-- Name: FUNCTION append_recovery_evidence(p_recovery_id uuid, p_user_id uuid, p_event_id uuid, p_idempotency_key text, p_evidence_type text, p_evidence_source text, p_evidence_payload jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.append_recovery_evidence(p_recovery_id uuid, p_user_id uuid, p_event_id uuid, p_idempotency_key text, p_evidence_type text, p_evidence_source text, p_evidence_payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.append_recovery_evidence(p_recovery_id uuid, p_user_id uuid, p_event_id uuid, p_idempotency_key text, p_evidence_type text, p_evidence_source text, p_evidence_payload jsonb) TO service_role;


--
-- Name: FUNCTION arm_chaos_injection(p_staff_id uuid, p_target_user_id uuid, p_scenario text, p_expires_in_seconds integer, p_confirmation boolean, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.arm_chaos_injection(p_staff_id uuid, p_target_user_id uuid, p_scenario text, p_expires_in_seconds integer, p_confirmation boolean, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.arm_chaos_injection(p_staff_id uuid, p_target_user_id uuid, p_scenario text, p_expires_in_seconds integer, p_confirmation boolean, p_reason text) TO service_role;


--
-- Name: FUNCTION auto_generate_recovery_passport(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.auto_generate_recovery_passport() FROM PUBLIC;


--
-- Name: FUNCTION calculate_passport_hash(p_payload jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.calculate_passport_hash(p_payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.calculate_passport_hash(p_payload jsonb) TO service_role;


--
-- Name: FUNCTION cancel_chaos_injection(p_staff_id uuid, p_injection_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_chaos_injection(p_staff_id uuid, p_injection_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_chaos_injection(p_staff_id uuid, p_injection_id uuid) TO service_role;


--
-- Name: FUNCTION capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.capture_checkout_payment(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) TO service_role;


--
-- Name: FUNCTION confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.confirm_checkout_order(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) TO service_role;


--
-- Name: FUNCTION consume_chaos_injection(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_injection_point text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consume_chaos_injection(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_injection_point text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consume_chaos_injection(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_injection_point text) TO service_role;


--
-- Name: FUNCTION create_customer_address(p_customer_id uuid, p_address jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.create_customer_address(p_customer_id uuid, p_address jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_customer_address(p_customer_id uuid, p_address jsonb) TO service_role;


--
-- Name: FUNCTION delete_customer_address(p_customer_id uuid, p_address_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.delete_customer_address(p_customer_id uuid, p_address_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_customer_address(p_customer_id uuid, p_address_id uuid) TO service_role;


--
-- Name: FUNCTION discover_pending_checkouts(p_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.discover_pending_checkouts(p_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.discover_pending_checkouts(p_limit integer) TO service_role;


--
-- Name: FUNCTION enforce_recovery_order_authorization(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enforce_recovery_order_authorization() FROM PUBLIC;


--
-- Name: FUNCTION evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.evaluate_recovery_guardian(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_checkout_lease_token uuid, p_expected_checkout_version bigint) TO service_role;


--
-- Name: FUNCTION execute_inventory_batch(p_operation text, p_checkout_id uuid, p_user_id uuid, p_items jsonb, p_idempotency_key text, p_correlation_id text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.execute_inventory_batch(p_operation text, p_checkout_id uuid, p_user_id uuid, p_items jsonb, p_idempotency_key text, p_correlation_id text, p_reason text) FROM PUBLIC;


--
-- Name: FUNCTION execute_inventory_operation(p_operation text, p_checkout_id uuid, p_user_id uuid, p_product_id text, p_quantity integer, p_idempotency_key text, p_correlation_id text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.execute_inventory_operation(p_operation text, p_checkout_id uuid, p_user_id uuid, p_product_id text, p_quantity integer, p_idempotency_key text, p_correlation_id text, p_reason text) FROM PUBLIC;


--
-- Name: FUNCTION expire_chaos_injections(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.expire_chaos_injections() FROM PUBLIC;
GRANT ALL ON FUNCTION public.expire_chaos_injections() TO service_role;


--
-- Name: FUNCTION generate_recovery_passport(p_recovery_id uuid, p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.generate_recovery_passport(p_recovery_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.generate_recovery_passport(p_recovery_id uuid, p_user_id uuid) TO service_role;


--
-- Name: FUNCTION handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_checkout_failure(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_failure_code text, p_failure_message text) TO service_role;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;


--
-- Name: FUNCTION prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.prepare_checkout_transaction(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint) TO service_role;


--
-- Name: FUNCTION prevent_passport_mutation(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.prevent_passport_mutation() FROM PUBLIC;


--
-- Name: FUNCTION prevent_recovery_ledger_mutation(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.prevent_recovery_ledger_mutation() FROM PUBLIC;


--
-- Name: FUNCTION register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text, p_customer_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text, p_customer_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_checkout_transaction(p_user_id uuid, p_idempotency_key text, p_correlation_id text, p_fingerprint text, p_request_payload jsonb, p_shipping_address jsonb, p_payment_method text, p_expected_total_minor bigint, p_coupon_code text, p_customer_note text) TO service_role;


--
-- Name: FUNCTION register_recovery_incident(p_checkout_id uuid, p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_recovery_incident(p_checkout_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_recovery_incident(p_checkout_id uuid, p_user_id uuid) TO service_role;


--
-- Name: FUNCTION release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.release_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_retry_delay_seconds integer) TO service_role;


--
-- Name: FUNCTION renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.renew_checkout_lease(p_checkout_id uuid, p_user_id uuid, p_lease_token uuid, p_expected_version bigint, p_lease_seconds integer) TO service_role;


--
-- Name: FUNCTION retry_missing_recovery_passports(p_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.retry_missing_recovery_passports(p_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.retry_missing_recovery_passports(p_limit integer) TO service_role;


--
-- Name: FUNCTION rls_auto_enable(); Type: ACL; Schema: public; Owner: -
--



--
-- Name: FUNCTION schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.schedule_recovery_retry(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint, p_expected_checkout_version bigint, p_checkout_lease_token uuid, p_failure_code text) TO service_role;


--
-- Name: FUNCTION set_default_customer_address(p_customer_id uuid, p_address_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.set_default_customer_address(p_customer_id uuid, p_address_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_default_customer_address(p_customer_id uuid, p_address_id uuid) TO service_role;


--
-- Name: FUNCTION set_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.set_updated_at() TO anon;
GRANT ALL ON FUNCTION public.set_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.set_updated_at() TO service_role;


--
-- Name: FUNCTION sync_profile_email(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.sync_profile_email() FROM PUBLIC;
GRANT ALL ON FUNCTION public.sync_profile_email() TO service_role;


--
-- Name: FUNCTION update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_customer_address(p_customer_id uuid, p_address_id uuid, p_address jsonb) TO service_role;


--
-- Name: FUNCTION update_customer_preferences(p_customer_id uuid, p_preferences jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.update_customer_preferences(p_customer_id uuid, p_preferences jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_customer_preferences(p_customer_id uuid, p_preferences jsonb) TO service_role;


--
-- Name: FUNCTION verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.verify_and_resolve_recovery(p_recovery_id uuid, p_user_id uuid, p_expected_version bigint) TO service_role;


--
-- Name: FUNCTION verify_recovery_passport_integrity(p_passport_id uuid, p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.verify_recovery_passport_integrity(p_passport_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.verify_recovery_passport_integrity(p_passport_id uuid, p_user_id uuid) TO service_role;


--
-- Name: TABLE addresses; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.addresses TO service_role;


--
-- Name: TABLE categories; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.categories TO service_role;
GRANT SELECT ON TABLE public.categories TO anon;
GRANT SELECT ON TABLE public.categories TO authenticated;


--
-- Name: TABLE chaos_injections; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.chaos_injections TO service_role;


--
-- Name: TABLE checkout_transactions; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.checkout_transactions TO service_role;


--
-- Name: TABLE inventory; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.inventory TO service_role;


--
-- Name: TABLE inventory_batch_operations; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.inventory_batch_operations TO service_role;


--
-- Name: TABLE inventory_movements; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.inventory_movements TO service_role;


--
-- Name: TABLE inventory_reservations; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.inventory_reservations TO service_role;


--
-- Name: TABLE order_items; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.order_items TO service_role;


--
-- Name: TABLE order_timeline_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.order_timeline_events TO service_role;


--
-- Name: TABLE orders; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.orders TO service_role;


--
-- Name: TABLE payment_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.payment_events TO service_role;


--
-- Name: TABLE payment_operations; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.payment_operations TO service_role;


--
-- Name: TABLE payment_transactions; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.payment_transactions TO service_role;


--
-- Name: TABLE product_images; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.product_images TO service_role;
GRANT SELECT ON TABLE public.product_images TO anon;
GRANT SELECT ON TABLE public.product_images TO authenticated;


--
-- Name: TABLE product_variants; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.product_variants TO service_role;
GRANT SELECT ON TABLE public.product_variants TO anon;
GRANT SELECT ON TABLE public.product_variants TO authenticated;


--
-- Name: TABLE products; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.products TO service_role;
GRANT SELECT ON TABLE public.products TO anon;
GRANT SELECT ON TABLE public.products TO authenticated;


--
-- Name: TABLE profiles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.profiles TO service_role;
GRANT SELECT ON TABLE public.profiles TO authenticated;


--
-- Name: COLUMN profiles.full_name; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(full_name) ON TABLE public.profiles TO authenticated;


--
-- Name: COLUMN profiles.phone; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(phone) ON TABLE public.profiles TO authenticated;


--
-- Name: COLUMN profiles.avatar_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(avatar_url) ON TABLE public.profiles TO authenticated;


--
-- Name: COLUMN profiles.preferences; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(preferences) ON TABLE public.profiles TO authenticated;


--
-- Name: TABLE recovery_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.recovery_events TO service_role;


--
-- Name: TABLE recovery_evidence; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.recovery_evidence TO service_role;


--
-- Name: TABLE recovery_incidents; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.recovery_incidents TO service_role;


--
-- Name: TABLE recovery_passports; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.recovery_passports TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- PostgreSQL database dump complete
--

\unrestrict IZQn5V9BrgegSGjHbb75qKjHu7Y8Vth9hQjtokmbVJoZJKxt9rmMPEJkKNFHpWh

