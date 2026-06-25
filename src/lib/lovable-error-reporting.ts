type LovableErrorOptions = {
  mechanism?: "manual" | "onerror" | "unhandledrejection" | "react_error_boundary";
  handled?: boolean;
  severity?: "error" | "warning" | "info";
};

type LovableEvents = {
  captureException?: (
    error: unknown,
    context?: Record<string, unknown>,
    options?: LovableErrorOptions,
  ) => void;
};

declare global {
  interface Window {
    __lovableEvents?: LovableEvents;
  }
}

// This hands the error to Lovable's host-injected telemetry hook
// (window.__lovableEvents), which sends data off-device. To honor the project's
// "no telemetry / no servers" promise, it is OFF by default and only runs when
// VITE_ENABLE_LOVABLE_ERROR_REPORTING is explicitly set to "true" or "1".
// With the flag unset, reportLovableError is a no-op.
const REPORTING_ENABLED =
  import.meta.env.VITE_ENABLE_LOVABLE_ERROR_REPORTING === "true" ||
  import.meta.env.VITE_ENABLE_LOVABLE_ERROR_REPORTING === "1";

export function reportLovableError(error: unknown, context: Record<string, unknown> = {}) {
  if (!REPORTING_ENABLED) return;
  if (typeof window === "undefined") return;
  window.__lovableEvents?.captureException?.(
    error,
    {
      source: "react_error_boundary",
      route: window.location.pathname,
      ...context,
    },
    {
      mechanism: "react_error_boundary",
      handled: false,
      severity: "error",
    },
  );
}
