import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  checkAddressServiceability,
  type AddressServiceabilityResponse,
} from "../services/api/addressService";

export type DeliveryServiceabilityStatus =
  | "idle"
  | "checking"
  | "serviceable"
  | "unserviceable"
  | "error";

interface DeliveryServiceabilityState {
  postalCode: string | null;
  status: DeliveryServiceabilityStatus;
  result: AddressServiceabilityResponse | null;
  error: string | null;
}

export interface UseDeliveryServiceabilityOptions {
  postalCode?: string | null;
  enabled?: boolean;
}

export interface UseDeliveryServiceabilityResult {
  postalCode: string | null;
  status: DeliveryServiceabilityStatus;
  result: AddressServiceabilityResponse | null;
  error: string | null;

  loading: boolean;
  checked: boolean;
  serviceable: boolean;
  cashOnDeliveryAvailable: boolean;
  estimatedDeliveryDays: number | null;
  canContinue: boolean;

  message: string;

  refresh: () => void;
}

const INITIAL_STATE: DeliveryServiceabilityState = {
  postalCode: null,
  status: "idle",
  result: null,
  error: null,
};

const POSTAL_CODE_PATTERN =
  /^[1-9][0-9]{5}$/;

function getErrorMessage(
  error: unknown
): string {
  if (
    error instanceof Error &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }

  return (
    "Unable to verify delivery availability. " +
    "Please try again."
  );
}

export function useDeliveryServiceability({
  postalCode,
  enabled = true,
}: UseDeliveryServiceabilityOptions):
  UseDeliveryServiceabilityResult {

  const normalizedPostalCode =
    typeof postalCode === "string"
      ? postalCode.trim()
      : "";

  const validPostalCode =
    POSTAL_CODE_PATTERN.test(
      normalizedPostalCode
    );

  const requestVersion = useRef(0);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [state, setState] =
    useState<DeliveryServiceabilityState>(
      INITIAL_STATE
    );

  const refresh = useCallback(() => {
    requestVersion.current += 1;

    setState({
      postalCode:
        normalizedPostalCode || null,

      status:
        enabled && validPostalCode
          ? "checking"
          : "idle",

      result: null,
      error: null,
    });

    setRefreshVersion(
      (previous) => previous + 1
    );
  }, [
    enabled,
    normalizedPostalCode,
    validPostalCode,
  ]);

  useEffect(() => {
    const version =
      ++requestVersion.current;

    let cancelled = false;

    function isCurrentRequest(): boolean {
      return (
        !cancelled &&
        requestVersion.current === version
      );
    }

    if (
      !enabled ||
      !normalizedPostalCode
    ) {
      setState(INITIAL_STATE);

      return () => {
        cancelled = true;
      };
    }

    if (!validPostalCode) {
      setState({
        postalCode: normalizedPostalCode,
        status: "unserviceable",
        result: null,
        error:
          "Please enter a valid six-digit Indian PIN code.",
      });

      return () => {
        cancelled = true;
      };
    }

    setState({
      postalCode: normalizedPostalCode,
      status: "checking",
      result: null,
      error: null,
    });

    async function verifyDelivery() {
      try {
        const result =
          await checkAddressServiceability(
            normalizedPostalCode
          );

        if (!isCurrentRequest()) {
          return;
        }

        if (
          result.postalCode !==
          normalizedPostalCode
        ) {
          throw new Error(
            "Delivery verification reference mismatch."
          );
        }

        setState({
          postalCode: normalizedPostalCode,

          status: result.serviceable
            ? "serviceable"
            : "unserviceable",

          result,
          error: null,
        });

      } catch (error) {
        if (!isCurrentRequest()) {
          return;
        }

        setState({
          postalCode: normalizedPostalCode,
          status: "error",
          result: null,
          error: getErrorMessage(error),
        });
      }
    }

    void verifyDelivery();

    return () => {
      cancelled = true;
    };

  }, [
    enabled,
    normalizedPostalCode,
    validPostalCode,
    refreshVersion,
  ]);

  const matchesCurrentPostalCode =
    state.postalCode === normalizedPostalCode;

  const currentState:
    DeliveryServiceabilityState =
      !enabled || !normalizedPostalCode
        ? INITIAL_STATE
        : !validPostalCode
          ? {
              postalCode: normalizedPostalCode,
              status: "unserviceable",
              result: null,
              error:
                "Please enter a valid six-digit Indian PIN code.",
            }
          : matchesCurrentPostalCode
            ? state
            : {
                postalCode: normalizedPostalCode,
                status: "checking",
                result: null,
                error: null,
              };

  const loading =
    currentState.status === "checking";

  const checked =
    currentState.status === "serviceable" ||
    currentState.status === "unserviceable";

  const serviceable =
    currentState.status === "serviceable" &&
    currentState.result?.serviceable === true;

  const cashOnDeliveryAvailable =
    serviceable &&
    currentState.result
      ?.cashOnDeliveryAvailable === true;

  const estimatedDeliveryDays =
    serviceable
      ? currentState.result
          ?.estimatedDeliveryDays ?? null
      : null;

  let message = "";

  switch (currentState.status) {
    case "idle":
      message =
        "Select a delivery address to check availability.";
      break;

    case "checking":
      message =
        "Checking delivery availability...";
      break;

    case "serviceable":
      message =
        currentState.result?.message ??
        "Delivery is available at this address.";
      break;

    case "unserviceable":
      message =
        currentState.result?.message ??
        currentState.error ??
        "Delivery is unavailable at this address.";
      break;

    case "error":
      message =
        currentState.error ??
        "Delivery verification failed. Please try again.";
      break;
  }

  return {
    postalCode: currentState.postalCode,
    status: currentState.status,
    result: currentState.result,
    error: currentState.error,

    loading,
    checked,
    serviceable,
    cashOnDeliveryAvailable,
    estimatedDeliveryDays,

    canContinue:
      enabled &&
      validPostalCode &&
      serviceable &&
      !loading,

    message,
    refresh,
  };
}

export default useDeliveryServiceability;