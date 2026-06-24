import { useEffect, useMemo, useRef, useState } from 'react';
const API_BASE = import.meta.env.VITE_API_BASE || '';
const postJson = async (path, payload, signal) => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error || `Request failed: ${response.status}`);
  }

  return response.json();
};

/* ── Shared hook factory ────────────────────────────────────────────
   - Stable JSON serialization so object reference churn doesn't
     re-fire the effect on every Firebase tick.
   - Circuit breaker: once the backend is unreachable, stop retrying
     until the page reloads. No more console spam.
   - 400 ms debounce so burst updates (e.g. bulk Firebase writes)
     collapse into a single request.
──────────────────────────────────────────────────────────────────── */
function useBackendPost(path, payload) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  // Serialize to JSON so primitive equality check works in the effect dep
  const stableKey = useMemo(() => {
    try { return JSON.stringify(payload); } catch { return ''; }
  }, [payload]);

  // Circuit breaker — once we get ECONNREFUSED / network error, give up
  const dead = useRef(false);
  // Debounce timer
  const timer = useRef(null);

  useEffect(() => {
    if (dead.current) return; // backend already known-dead, skip

    const controller = new AbortController();

    // Debounce: wait 400 ms before actually firing
    timer.current = setTimeout(() => {
      setState((s) => ({ ...s, loading: true, error: null }));

      postJson(path, JSON.parse(stableKey), controller.signal)
        .then((data) => setState({ data, loading: false, error: null }))
        .catch((error) => {
          if (error.name === 'AbortError') return;
          // Mark circuit as open — no more retries this session
          dead.current = true;
          setState({ data: null, loading: false, error });
        });
    }, 400);

    return () => {
      clearTimeout(timer.current);
      controller.abort();
    };
  }, [path, stableKey]); // stableKey changes only when data actually differs

  return state;
}

export function useBackendDashboard({ status, queue, allPatients, selectedDate }) {
  const payload = useMemo(
    () => ({ status, queue, allPatients, selectedDate }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify({ status, queue, allPatients, selectedDate })]
  );
  return useBackendPost(`${API_BASE}/api/clinic/dashboard`, payload);
}

export function useBackendAnalytics({ allPatients, filters, medSort }) {
  const payload = useMemo(
    () => ({ allPatients, filters, medSort }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify({ allPatients, filters, medSort })]
  );
  return useBackendPost(`${API_BASE}/api/clinic/analytics`, payload);
}