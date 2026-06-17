// ── Patient status constants ──────────────────────────────────────────────────
export const STATUS = {
  WAITING:    'WAITING',
  CALLED:     'CALLED',
  CONSULTING: 'CONSULTING',
  DONE:       'DONE',
  ARCHIVED:   'ARCHIVED',
};

// ── Formatters ────────────────────────────────────────────────────────────────
export const tkn  = (n) => 'T' + String(n).padStart(2, '0');
export const fmtT = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
export const fmtD = (ts) => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const realAvg = (history, fallback = 7) =>
  history?.length ? Math.round(history.reduce((a, b) => a + b, 0) / history.length) : fallback;