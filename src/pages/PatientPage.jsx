import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { fmtD, fmtT, STATUS, tkn } from '../lib/utils';

/* ── Design tokens ───────────────────────────────────────────────── */
const TEAL   = '#1BAB8B';
const TEAL_G = 'linear-gradient(135deg, #1BAB8B 0%, #14896F 100%)';
const AMBER  = '#EF9F27';
const DARK   = '#0D1B2A';

const mkTheme = (dark) => ({
  bg:         dark ? '#0D1B2A'                     : '#F4F7F6',
  surface:    dark ? 'rgba(255,255,255,0.05)'      : '#ffffff',
  surface2:   dark ? 'rgba(255,255,255,0.08)'      : '#F0F5F3',
  text:       dark ? 'rgba(255,255,255,0.88)'      : '#111827',
  muted:      dark ? 'rgba(255,255,255,0.40)'      : 'rgba(17,24,39,0.45)',
  faint:      dark ? 'rgba(255,255,255,0.20)'      : 'rgba(17,24,39,0.20)',
  border:     dark ? 'rgba(255,255,255,0.07)'      : 'rgba(0,0,0,0.08)',
  tealDim:    dark ? 'rgba(27,171,139,0.10)'       : 'rgba(27,171,139,0.08)',
  topbar:     dark ? 'rgba(13,27,42,0.92)'         : 'rgba(244,247,246,0.95)',
  inputBg:    dark ? 'rgba(0,0,0,0.18)'            : 'rgba(0,0,0,0.03)',
  grid:       dark
    ? 'radial-gradient(circle, rgba(27,171,139,0.04) 1px, transparent 1px)'
    : 'radial-gradient(circle, rgba(0,0,0,0.05) 1px, transparent 1px)',
});

/* ── Status config ───────────────────────────────────────────────── */
const STATUS_CFG = {
  [STATUS.WAITING]: {
    label:    'Waiting',
    heroText: 'You are in the queue',
    gradient: 'linear-gradient(135deg, #0a1628 0%, #0f2235 100%)',
    accent:   TEAL,
    dotColor: 'rgba(255,255,255,0.4)',
    pulse:    false,
  },
  [STATUS.CALLED]: {
    label:    'Doctor is ready',
    heroText: 'Head to the consultation room now',
    gradient: 'linear-gradient(135deg, #7c2d12 0%, #92400e 100%)',
    accent:   AMBER,
    dotColor: AMBER,
    pulse:    true,
  },
  [STATUS.CONSULTING]: {
    label:    'In consultation',
    heroText: 'Your consultation is in progress',
    gradient: 'linear-gradient(135deg, #0f6e57 0%, #0a5141 100%)',
    accent:   '#6ee7b7',
    dotColor: '#6ee7b7',
    pulse:    true,
  },
  [STATUS.DONE]: {
    label:    'Consultation complete',
    heroText: 'Prescription is ready below',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)',
    accent:   '#6ee7b7',
    dotColor: '#6ee7b7',
    pulse:    false,
  },
  [STATUS.ARCHIVED]: {
    label:    'Visit closed',
    heroText: 'Your session has been closed',
    gradient: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    accent:   'rgba(255,255,255,0.4)',
    dotColor: 'rgba(255,255,255,0.3)',
    pulse:    false,
  },
};

/* ── Atoms ───────────────────────────────────────────────────────── */
const PulseDot = ({ color = TEAL, size = 8, animate = true }) => (
  <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size, flexShrink: 0 }}>
    {animate && (
      <span style={{
        position: 'absolute', inset: 0, borderRadius: '50%',
        background: color, opacity: 0.4,
        animation: 'pingAnim 1.8s ease-out infinite',
      }} />
    )}
    <span style={{ position: 'relative', borderRadius: '50%', background: color, width: size, height: size }} />
  </span>
);

const Card = ({ children, style = {}, t }) => (
  <div style={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: 16, padding: '20px', position: 'relative', zIndex: 1, ...style }}>
    {children}
  </div>
);

const SectionLabel = ({ children, t, style = {} }) => (
  <div style={{ fontSize: 11, fontWeight: 700, color: t.faint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 14, ...style }}>
    {children}
  </div>
);

const InfoRow = ({ label, value, last, t }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: last ? 'none' : `1px solid ${t.border}`, fontSize: 13 }}>
    <span style={{ color: t.muted, fontWeight: 500 }}>{label}</span>
    <span style={{ color: t.text, fontWeight: 600, textAlign: 'right' }}>{value}</span>
  </div>
);

/* ═══════════════════════════════════════════════════════════════════
MAIN
═══════════════════════════════════════════════════════════════════ */
export default function PatientPage() {
  const navigate = useNavigate();
  const clock    = useClock();
  const { toast } = useToast();
  const { status: clinicStatus, queue, allPatients } = useClinicData();
  const [isDark, setIsDark] = useState(true);
  const t = useMemo(() => mkTheme(isDark), [isDark]);

  /* ── Find patient record from localStorage token ── */
  const [myPatientId, myPatient] = useMemo(() => {
    const tokenStr = localStorage.getItem('patientToken');
    if (!tokenStr) return [null, null];
    const tokenNum = parseInt(tokenStr, 10);
    const entry = Object.entries(allPatients).find(([, p]) => p.token === tokenNum);
    return entry || [null, null];
  }, [allPatients]);

  const cfg = useMemo(() =>
    myPatient ? (STATUS_CFG[myPatient.status] || STATUS_CFG[STATUS.WAITING]) : null,
    [myPatient]);

  /* ── Queue position & wait estimate ── */
  const myPos = useMemo(() => {
    if (!myPatient || myPatient.status !== STATUS.WAITING) return -1;
    return queue.findIndex(q => q.token === myPatient.token);
  }, [myPatient, queue]);

  const ra = useMemo(() =>
    clinicStatus.history?.length
      ? Math.round(clinicStatus.history.reduce((a, b) => a + b, 0) / clinicStatus.history.length)
      : (clinicStatus.avgTime || 7),
    [clinicStatus]);

  const waitMins = myPos >= 0 ? (myPos + 1) * ra : null;
  const isDone   = myPatient?.status === STATUS.DONE || myPatient?.status === STATUS.ARCHIVED;

  /* ── Queue runway chips ── */
  const chips = useMemo(() => {
    const done    = (clinicStatus.done || []).slice(-3).map(d => ({ token: d.token, type: 'done' }));
    const current = clinicStatus.currentToken !== null
      ? [{ token: clinicStatus.currentToken, type: 'current' }]
      : [];
    const waiting = queue.slice(0, 8).map(q => ({
      token: q.token,
      type: q.token === myPatient?.token ? 'yours' : 'waiting',
    }));
    return [...done, ...current, ...waiting];
  }, [clinicStatus, queue, myPatient]);

  /* ── Visit history ── */
  const visitHistory = useMemo(() => {
    if (!myPatient?.visits) return [];
    return Object.values(myPatient.visits).sort((a, b) => b.date - a.date);
  }, [myPatient]);

  const doLogout = useCallback(() => {
    localStorage.removeItem('patientToken');
    navigate('/login');
  }, [navigate]);

  /* Redirect to PatientDisplayPage.jsx interface */
  const goToWaitingRoom = useCallback(() => {
    navigate('/waiting-room'); 
  }, [navigate]);

  const chipStyle = (type) => {
    if (type === 'current') return { bg: TEAL,                        color: '#fff',                        border: TEAL };
    if (type === 'yours')   return { bg: 'rgba(27,171,139,0.15)',     color: TEAL,                          border: 'rgba(27,171,139,0.4)' };
    if (type === 'done')    return { bg: 'rgba(255,255,255,0.04)',    color: 'rgba(255,255,255,0.22)',       border: 'rgba(255,255,255,0.07)' };
    return                         { bg: 'rgba(255,255,255,0.06)',    color: 'rgba(255,255,255,0.45)',       border: 'rgba(255,255,255,0.09)' };
  };

  /* ── Stat tiles ── */
  const statTiles = [
    {
      label: 'Now seeing',
      value: clinicStatus.currentToken !== null ? tkn(clinicStatus.currentToken) : '—',
      color: TEAL,
    },
    {
      label: 'Your token',
      value: myPatient ? tkn(myPatient.token) : '—',
      color: cfg ? cfg.accent : t.text,
    },
    {
      label: myPos >= 0 ? 'Position in queue' : 'Queue position',
      value: myPos >= 0 ? `#${myPos + 1}` : isDone ? 'Done' : '—',
      color: myPos >= 0 ? AMBER : isDone ? '#6ee7b7' : t.text,
    },
    {
      label: 'Est. wait',
      value: isDone ? 'Done' : waitMins !== null ? `${waitMins} min` : '—',
      color: isDone ? '#6ee7b7' : t.text,
    },
  ];

  return (
    <div style={{
      minHeight: '100vh',
      background: t.bg,
      fontFamily: "'Inter', -apple-system, sans-serif",
      color: t.text,
      position: 'relative',
      transition: 'background 0.25s, color 0.25s',
    }}>
      <style>{globalCSS(isDark, t)}</style>

      {/* Dot grid */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, backgroundImage: t.grid, backgroundSize: '28px 28px' }} />

      {/* Ambient glow */}
      {isDark && <>
        <div style={{ position: 'fixed', top: -160, right: -160, width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(27,171,139,0.07) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />
        <div style={{ position: 'fixed', bottom: -120, left: -120, width: 380, height: 380, borderRadius: '50%', background: 'radial-gradient(circle, rgba(27,171,139,0.05) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />
      </>}

      {/* ════ TOPBAR ════ */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px', height: 54,
        background: t.topbar,
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderBottom: `1px solid ${t.border}`,
        transition: 'background 0.25s',
        gap: 8,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <div style={{ background: TEAL_G, borderRadius: 9, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 15 }}>Q</div>
          <span className="pt-logo-text" style={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.4 }}>Clinic<span style={{ color: TEAL }}>Q</span></span>
        </div>

        {/* Status pill */}
        {cfg && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 7,
            background: t.tealDim, border: `1px solid rgba(27,171,139,0.18)`,
            borderRadius: 50, padding: '5px 12px',
            whiteSpace: 'nowrap'
          }}>
            <PulseDot size={6} color={cfg.dotColor} animate={cfg.pulse} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.1, color: TEAL, textTransform: 'uppercase' }}>
              {cfg.label}
            </span>
          </div>
        )}

        {/* Right cluster */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <span className="pt-clock-text" style={{ fontSize: 12, fontWeight: 600, color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{clock}</span>

          {/* Action Button: View Waiting Room TV Screen */}
          <button 
            type="button" 
            onClick={goToWaitingRoom} 
            style={{
              background: isDark ? 'rgba(27,171,139,0.12)' : 'rgba(27,171,139,0.06)',
              border: `1px solid ${TEAL}40`, 
              borderRadius: 50,
              color: TEAL, 
              fontSize: 11, 
              fontWeight: 700, 
              padding: '5px 12px',
              cursor: 'pointer', 
              transition: 'all 0.2s', 
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}
            onMouseEnter={e => { e.currentTarget.style.background = TEAL; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = isDark ? 'rgba(27,171,139,0.12)' : 'rgba(27,171,139,0.06)'; e.currentTarget.style.color = TEAL; }}
          >
            <i className="ti ti-device-tv" style={{ fontSize: 13 }} />
            Waiting Room
          </button>

          {/* Theme toggle */}
          <button type="button" onClick={() => setIsDark(d => !d)}
            style={{ width: 48, height: 25, borderRadius: 50, border: `1px solid ${t.border}`, background: isDark ? 'rgba(27,171,139,0.10)' : 'rgba(0,0,0,0.06)', cursor: 'pointer', position: 'relative', transition: 'all 0.25s', padding: 0, flexShrink: 0 }}
          >
            <i className="ti ti-sun"  style={{ position: 'absolute', left: 5,  top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: TEAL, opacity: isDark ? 0.3 : 1, transition: 'opacity 0.25s' }} />
            <i className="ti ti-moon" style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)', fontSize: 10, color: TEAL, opacity: isDark ? 1 : 0.3, transition: 'opacity 0.25s' }} />
            <span style={{ position: 'absolute', top: 3, width: 17, height: 17, borderRadius: '50%', background: TEAL, transition: 'left 0.25s cubic-bezier(.4,0,.2,1)', left: isDark ? 26 : 3 }} />
          </button>

          <button type="button" onClick={doLogout} style={{
            background: 'none', border: `1px solid ${t.border}`, borderRadius: 50,
            color: t.muted, fontSize: 11, fontWeight: 600, padding: '5px 10px',
            cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(220,50,50,0.35)'; e.currentTarget.style.color = '#e05555'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = t.border; e.currentTarget.style.color = t.muted; }}
          >Sign out</button>
        </div>
      </header>

      {/* ════ BENTO BODY ════ */}
      <div style={{ position: 'relative', zIndex: 1, padding: '16px', maxWidth: 1200, margin: '0 auto' }}>

        {/* ── STAT ROW ── */}
        <div className="pt-stat-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
          {statTiles.map((s, i) => (
            <Card key={i} t={t} style={{ padding: '14px 10px', textAlign: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.8, color: s.color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{s.value}</div>
              <div style={{ fontSize: 9, color: t.muted, marginTop: 5, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</div>
            </Card>
          ))}
        </div>

        {/* ── MAIN 2-COL GRID ── */}
        <div className="pt-bento">

          {/* ══ LEFT COLUMN ══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Hero token card */}
            <div style={{
              borderRadius: 18, padding: '28px 26px', position: 'relative', overflow: 'hidden',
              background: cfg ? cfg.gradient : 'linear-gradient(135deg, #0a1628 0%, #0f2235 100%)',
              border: `1px solid ${cfg ? cfg.accent + '30' : 'rgba(255,255,255,0.07)'}`,
              transition: 'background 0.5s, border 0.5s',
              animation: 'fadeSlideIn 0.4s ease forwards',
            }}>
              {/* Decorative circles */}
              <div style={{ position: 'absolute', top: -50, right: -50, width: 180, height: 180, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', bottom: -40, left: -40, width: 130, height: 130, borderRadius: '50%', background: 'rgba(255,255,255,0.03)', pointerEvents: 'none' }} />

              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(255,255,255,0.45)', marginBottom: 8 }}>Your token</div>

              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, marginBottom: 12 }}>
                <div style={{ fontSize: 80, fontWeight: 900, letterSpacing: -4, lineHeight: 1, color: '#fff' }}>
                  {myPatient ? tkn(myPatient.token) : '—'}
                </div>
                {/* Live badge */}
                {cfg?.pulse && (
                  <div style={{ marginBottom: 12 }}>
                    <PulseDot color={cfg.dotColor} size={10} animate />
                  </div>
                )}
              </div>

              <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.70)', marginBottom: 16, lineHeight: 1.5 }}>
                {cfg ? cfg.heroText : 'Register at the reception to get a token'}
              </div>

              {cfg && (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.18)',
                  borderRadius: 50, padding: '7px 16px',
                }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', letterSpacing: 0.3 }}>{cfg.label}</span>
                </div>
              )}

              {/* Urgent CALLED alert */}
              {myPatient?.status === STATUS.CALLED && (
                <div style={{
                  marginTop: 16, background: 'rgba(239,159,39,0.18)',
                  border: '1px solid rgba(239,159,39,0.38)', borderRadius: 12,
                  padding: '11px 15px', display: 'flex', alignItems: 'center', gap: 10,
                  animation: 'urgentPulse 2s ease infinite',
                }}>
                  <span style={{ fontSize: 18 }}>🚶</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: AMBER }}>Please proceed to the consultation room now</span>
                </div>
              )}
            </div>

            {/* Queue runway */}
            <Card t={t}>
              <SectionLabel t={t}>Queue runway</SectionLabel>
              {chips.length > 0 ? (
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
                  {chips.map((c, i) => {
                    const s = chipStyle(c.type);
                    const isYours   = c.type === 'yours';
                    const isCurrent = c.type === 'current';
                    return (
                      <div key={`${c.token}-${i}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        <div style={{
                          width: 44, height: 44, borderRadius: 10,
                          background: s.bg, border: `1px solid ${s.border}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 11, fontWeight: 800, color: s.color,
                          boxShadow: isYours ? '0 0 0 3px rgba(27,171,139,0.18)' : isCurrent ? `0 0 0 3px ${TEAL}30` : 'none',
                          position: 'relative', transition: 'all 0.3s',
                        }}>
                          {tkn(c.token)}
                          {isCurrent && (
                            <span style={{ position: 'absolute', top: -4, right: -4, width: 10, height: 10, borderRadius: '50%', background: TEAL, border: `2px solid ${isDark ? DARK : '#F4F7F6'}`, animation: 'pingAnim 1.8s ease-out infinite' }} />
                          )}
                        </div>
                        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.4, color: isCurrent ? TEAL : isYours ? TEAL : t.faint, textTransform: 'uppercase' }}>
                          {c.type === 'current' ? 'Now' : c.type === 'done' ? 'Done' : c.type === 'yours' ? 'You' : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ color: t.muted, fontSize: 12, textAlign: 'center', padding: '16px 0' }}>No active queue</div>
              )}
            </Card>

            {/* My registration details */}
            {myPatient && (
              <Card t={t}>
                <SectionLabel t={t}>My registration</SectionLabel>
                {[
                  ['Token',       tkn(myPatient.token)],
                  ['Name',        myPatient.name],
                  ['Age',         myPatient.age    || '—'],
                  ['Gender',      myPatient.gender || '—'],
                  ['Blood group', myPatient.blood  || '—'],
                  ['Phone',       myPatient.phone  || '—'],
                  ['Fee',         `₹${myPatient.fee || 0} · ${myPatient.payMode || 'Cash'} · ${myPatient.paid ? '✓ Paid' : '⏳ Pending'}`],
                  ['Registered',  fmtT(myPatient.addedAt)],
                ].map(([k, v], i, arr) => (
                  <InfoRow key={k} label={k} value={v} last={i === arr.length - 1} t={t} />
                ))}
              </Card>
            )}
          </div>

          {/* ══ RIGHT COLUMN ══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Prescription card */}
            <Card t={t} style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <SectionLabel t={t} style={{ marginBottom: 0 }}>Prescription</SectionLabel>
                {myPatient?.lastVisit && (
                  <span style={{ fontSize: 11, color: t.muted, fontWeight: 500 }}>{fmtD(myPatient.lastVisit)}</span>
                )}
              </div>

              {myPatient ? (
                isDone ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

                    {/* Diagnosis */}
                    <div style={{ background: t.inputBg, border: `1px solid ${t.border}`, borderRadius: 12, padding: '14px 16px' }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: t.faint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>Diagnosis</div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: myPatient.diagnosis ? t.text : t.muted }}>
                        {myPatient.diagnosis || 'No diagnosis recorded'}
                      </div>
                    </div>

                    {/* Medicines */}
                    {myPatient.medicines?.length > 0 && (
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: t.faint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 }}>Medicines</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {myPatient.medicines.map((m, i) => (
                            <div key={i} style={{
                              display: 'flex', alignItems: 'center', gap: 12,
                              background: t.inputBg, border: `1px solid ${t.border}`,
                              borderRadius: 12, padding: '12px 14px',
                              animation: `fadeSlideIn 0.3s ease ${i * 0.06}s both`,
                            }}>
                              <div style={{ width: 32, height: 32, borderRadius: 8, background: t.tealDim, border: `1px solid rgba(27,171,139,0.20)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>💊</div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: 13, color: t.text }}>{m.name}</div>
                                <div style={{ fontSize: 11, color: t.muted, marginTop: 2 }}>{m.freq} · {m.dur}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Instructions */}
                    {myPatient.rxNotes && (
                      <div style={{ background: t.tealDim, border: '1px solid rgba(27,171,139,0.18)', borderRadius: 12, padding: '12px 14px' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: TEAL, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>Instructions</div>
                        <div style={{ fontSize: 13, color: t.text, lineHeight: 1.65 }}>{myPatient.rxNotes}</div>
                      </div>
                    )}

                    {/* Follow-up */}
                    {myPatient.followup && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: t.tealDim, border: '1px solid rgba(27,171,139,0.18)', borderRadius: 12, padding: '12px 14px' }}>
                        <span style={{ fontSize: 18 }}>🔄</span>
                        <div>
                          <div style={{ fontSize: 10, fontWeight: 700, color: TEAL, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 2 }}>Follow-up</div>
                          <div style={{ fontSize: 13, color: t.text, fontWeight: 600 }}>{myPatient.followup}</div>
                        </div>
                      </div>
                    )}

                    {/* Print */}
                    <button type="button" onClick={() => window.print()} style={{
                      width: '100%', padding: '12px 0', borderRadius: 12, marginTop: 4,
                      background: TEAL_G, border: 'none',
                      color: '#fff', fontSize: 13, fontWeight: 700,
                      cursor: 'pointer', fontFamily: 'inherit', transition: 'opacity 0.2s',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    }}
                      onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
                      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                    >
                      <i className="ti ti-printer" style={{ fontSize: 15 }} />
                      Print prescription
                    </button>
                  </div>
                ) : (
                  /* Waiting / in-progress state */
                  <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                    <div style={{ fontSize: 44, marginBottom: 16 }}>
                      {myPatient.status === STATUS.WAITING     ? '⏳'
                       : myPatient.status === STATUS.CALLED    ? '🚶'
                       : myPatient.status === STATUS.CONSULTING ? '🩺'
                       : '📋'}
                    </div>
                    <div style={{ fontSize: 15, color: t.muted, lineHeight: 1.7, maxWidth: 280, margin: '0 auto' }}>
                      {myPatient.status === STATUS.WAITING     && 'Your prescription will appear here once the doctor completes your consultation.'}
                      {myPatient.status === STATUS.CALLED      && "Your slot is ready — head to the consultation room. Your prescription will appear here shortly."}
                      {myPatient.status === STATUS.CONSULTING  && 'Consultation is in progress. Prescription will appear here once complete.'}
                    </div>
                  </div>
                )
              ) : (
                <div style={{ textAlign: 'center', padding: '48px 20px', color: t.muted, fontSize: 14, lineHeight: 1.7 }}>
                  Your visit details will appear here once the receptionist registers you.
                </div>
              )}
            </Card>

            {/* Previous visits */}
            {visitHistory.length > 1 && (
              <Card t={t}>
                <SectionLabel t={t}>Previous visits</SectionLabel>
                {visitHistory.slice(1).map((v, i) => (
                  <div key={i} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: i < visitHistory.length - 2 ? `1px solid ${t.border}` : 'none' }}>
                    <div style={{ fontSize: 11, color: t.muted, marginBottom: 6, fontWeight: 600 }}>{fmtD(v.date)}</div>
                    {v.diagnosis && <div style={{ fontSize: 13, fontWeight: 600, color: t.text, marginBottom: 6 }}>🔍 {v.diagnosis}</div>}
                    {v.medicines?.map((m, j) => (
                      <div key={j} style={{ fontSize: 12, color: t.muted, marginBottom: 2 }}>💊 {m.name} — {m.freq} · {m.dur}</div>
                    ))}
                    {v.rxNotes  && <div style={{ fontSize: 12, color: t.muted, marginTop: 4 }}>📝 {v.rxNotes}</div>}
                    {v.followup && <div style={{ fontSize: 12, color: TEAL,   marginTop: 4 }}>🔄 {v.followup}</div>}
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* ── TOAST ── */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 200, animation: 'toastIn 0.25s ease' }}>
          <div style={{
            background: isDark ? (toast.type === 'warn' ? '#1e1200' : '#071811') : '#fff',
            border: `1px solid ${toast.type === 'warn' ? 'rgba(239,159,39,0.38)' : 'rgba(27,171,139,0.38)'}`,
            borderRadius: 12, padding: '11px 18px',
            color: toast.type === 'warn' ? AMBER : TEAL,
            fontSize: 12, fontWeight: 600, backdropFilter: 'blur(16px)',
            display: 'flex', alignItems: 'center', gap: 9,
            boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
          }}>
            <span style={{ fontSize: 15 }}>{toast.type === 'warn' ? '⚠️' : '✓'}</span>
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Global CSS ── */
function globalCSS(isDark, t) {
  return `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
@import url('https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css');
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; }
@keyframes pingAnim {
  0%   { transform: scale(1);   opacity: 0.45; }
  80%  { transform: scale(2.2); opacity: 0; }
  100% { transform: scale(2.2); opacity: 0; }
}
@keyframes fadeSlideIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes toastIn {
  from { opacity: 0; transform: translateY(10px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes urgentPulse {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.65; }
}

::-webkit-scrollbar { display: none; }
details summary::-webkit-details-marker { display: none; }

/* ── Main bento grid ── */
.pt-bento {
  display: grid;
  grid-template-columns: 420px 1fr;
  gap: 14px;
  align-items: start;
}

/* ≤1100px: slightly narrower left */
@media (max-width: 1100px) {
  .pt-bento { grid-template-columns: 360px 1fr; }
}

/* ≤800px: stack to single column */
@media (max-width: 800px) {
  .pt-bento { grid-template-columns: 1fr; }
  .pt-stat-row { grid-template-columns: repeat(2, 1fr) !important; }
  .pt-logo-text { display: none; }
  .pt-clock-text { display: none; }
}

@media (max-width: 400px) {
  .pt-stat-row { grid-template-columns: 1fr !important; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
`;
}