import { useMemo } from 'react';
import { useClinicData, useClock } from '../lib/hooks';
import { fmtT, realAvg, STATUS, tkn } from '../lib/utils';

/* ── design tokens (identical to ReceptionistPage) ── */
const TEAL      = '#1BAB8B';
const DARK      = '#0D1B2A';
const TEAL_DIM  = 'rgba(27,171,139,0.12)';
const WHITE_10  = 'rgba(255,255,255,0.06)';
const WHITE_15  = 'rgba(255,255,255,0.10)';
const WHITE_TEXT = 'rgba(255,255,255,0.85)';
const MUTED     = 'rgba(255,255,255,0.42)';
const BORDER    = 'rgba(255,255,255,0.08)';
const AMBER     = '#EF9F27';

const formatFullDate = (date = new Date()) =>
  date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const isSameDay = (ts, refTs = Date.now()) => {
  if (!ts) return false;
  const d = new Date(Number(ts));
  const r = new Date(Number(refTs));
  return d.getFullYear() === r.getFullYear() &&
         d.getMonth()    === r.getMonth()    &&
         d.getDate()     === r.getDate();
};

/* ── shared primitives ── */
const Card = ({ children, style = {} }) => (
  <div style={{
    background: WHITE_10,
    border: `1px solid ${BORDER}`,
    borderRadius: 20,
    padding: '24px 28px',
    backdropFilter: 'blur(12px)',
    position: 'relative',
    overflow: 'hidden',
    ...style,
  }}>
    {children}
  </div>
);

const Label = ({ children, style = {} }) => (
  <div style={{
    fontSize: 11, fontWeight: 700, letterSpacing: 1.4,
    textTransform: 'uppercase', color: TEAL, marginBottom: 8,
    ...style,
  }}>{children}</div>
);

const PulseDot = ({ size = 8, color = TEAL }) => (
  <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size }}>
    <span style={{
      position: 'absolute', inset: 0, borderRadius: '50%',
      background: color, opacity: 0.4,
      animation: 'pingAnim 1.8s ease-out infinite',
    }} />
    <span style={{ position: 'relative', borderRadius: '50%', background: color, width: size, height: size }} />
  </span>
);

/* ════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════ */
export default function PatientPage() {
  const clock = useClock();
  const { status, queue, allPatients } = useClinicData();

  const ra = useMemo(() => realAvg(status.history, status.avgTime), [status.history, status.avgTime]);

  const todayStart = useMemo(() => {
    const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime();
  }, []);

  /* waiting patients today, in token order */
  const waitingList = useMemo(() =>
    queue
      .map(q => ({ ...q, patient: allPatients[q.patientId] || {} }))
      .filter(q => {
        const s = q.patient.status;
        return s === STATUS.WAITING || s === STATUS.CALLED;
      }),
    [queue, allPatients],
  );

  /* stat: seen today */
  const seenToday = useMemo(() =>
    (status.done || []).filter(d => isSameDay(d.time, todayStart)).length,
    [status.done, todayStart],
  );

  const totalWaiting = waitingList.length;
  const estWaitAll   = totalWaiting * ra;

  /* called-but-not-yet-consulting patient (announced, walking in) */
  const calledPatient = useMemo(() =>
    waitingList.find(q => q.patient.status === STATUS.CALLED),
    [waitingList],
  );

  /* purely waiting (not yet called) */
  const pureWaiting = useMemo(() =>
    waitingList.filter(q => q.patient.status === STATUS.WAITING),
    [waitingList],
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: DARK,
      fontFamily: "'Inter', sans-serif",
      color: '#fff',
      position: 'relative',
    }}>

      {/* dot-grid background */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: `radial-gradient(circle, rgba(27,171,139,0.06) 1px, transparent 1px)`,
        backgroundSize: '32px 32px',
      }} />

      {/* ambient glow — bottom-right for variety */}
      <div style={{
        position: 'fixed', bottom: -160, right: -160,
        width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(27,171,139,0.10) 0%, transparent 70%)',
        pointerEvents: 'none', zIndex: 0,
      }} />

      {/* ════════════════════════════════════════
          TOPBAR
      ════════════════════════════════════════ */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 32px', height: 64,
        background: 'rgba(13,27,42,0.92)',
        backdropFilter: 'blur(16px)',
        borderBottom: `1px solid ${BORDER}`,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            background: TEAL, borderRadius: 10, width: 34, height: 34,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 900, fontSize: 16,
          }}>C</div>
          <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: -0.5 }}>
            Clinic<span style={{ color: TEAL }}>Q</span>
          </span>
        </div>

        {/* Centre: live clock + date */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PulseDot />
            <span style={{
              fontSize: 22, fontWeight: 900, color: '#fff',
              letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums',
            }}>
              {clock}
            </span>
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: TEAL, letterSpacing: 0.3 }}>
            {formatFullDate()}
          </div>
        </div>

        {/* Role pill */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: WHITE_10, border: `1px solid ${BORDER}`,
          borderRadius: 50, padding: '5px 14px',
        }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: MUTED }}>
            WAITING ROOM
          </span>
        </div>
      </header>

      {/* ════════════════════════════════════════
          MAIN CONTENT
      ════════════════════════════════════════ */}
      <div style={{
        position: 'relative', zIndex: 1,
        padding: '32px 28px',
        maxWidth: 1100, margin: '0 auto',
        display: 'flex', flexDirection: 'column', gap: 20,
      }}>

        {/* ── TOP STAT ROW ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {[
            { label: 'Now consulting', val: status.currentToken !== null ? tkn(status.currentToken) : '—', color: TEAL },
            { label: 'Patients waiting', val: totalWaiting, color: WHITE_TEXT },
            { label: 'Seen today',      val: seenToday,    color: WHITE_TEXT },
          ].map((s, i) => (
            <Card key={i} style={{ padding: '20px 24px', textAlign: 'center' }}>
              <div style={{
                fontSize: i === 0 ? 40 : 32, fontWeight: 900,
                letterSpacing: i === 0 ? -2 : -1,
                color: s.color, lineHeight: 1.1,
              }}>
                {s.val}
              </div>
              <div style={{ fontSize: 11, color: MUTED, marginTop: 8, fontWeight: 600, letterSpacing: 0.5 }}>
                {s.label}
              </div>
            </Card>
          ))}
        </div>

        {/* ── TWO-COLUMN GRID ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 20, alignItems: 'start' }}>

          {/* ══ LEFT: NOW CONSULTING hero card ══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Hero: now consulting */}
            <Card style={{
              background: `linear-gradient(135deg, ${TEAL} 0%, #0f7a5f 100%)`,
              border: '1px solid rgba(27,171,139,0.4)',
              padding: '36px 40px',
            }}>
              {/* decorative circles */}
              <div style={{ position: 'absolute', top: -50, right: -50, width: 180, height: 180, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
              <div style={{ position: 'absolute', bottom: -30, left: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

              <Label style={{ color: 'rgba(255,255,255,0.7)', marginBottom: 12 }}>Now with doctor</Label>
              <div style={{
                fontSize: 96, fontWeight: 900, letterSpacing: -4,
                lineHeight: 1, color: '#fff', marginBottom: 8,
              }}>
                {status.currentToken !== null ? tkn(status.currentToken) : '—'}
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginBottom: 4 }}>
                {status.currentName || 'No patient called yet'}
              </div>
              {status.currentSince && (
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                  Since {fmtT(status.currentSince)}
                </div>
              )}
            </Card>

            {/* Called / walking in banner */}
            {calledPatient && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '16px 22px',
                background: 'rgba(239,159,39,0.08)',
                border: `1px solid rgba(239,159,39,0.25)`,
                borderRadius: 16,
                animation: 'fadeSlideIn 0.4s ease',
              }}>
                <span style={{ fontSize: 22 }}>🔔</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: AMBER, letterSpacing: 0.3 }}>
                    TOKEN {tkn(calledPatient.token)} — PLEASE PROCEED TO THE DOCTOR'S ROOM
                  </div>
                  <div style={{ fontSize: 11, color: MUTED, marginTop: 3 }}>
                    {calledPatient.name} · Called just now
                  </div>
                </div>
              </div>
            )}

            {/* ETA summary card */}
            <Card style={{ padding: '22px 28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <div>
                  <Label>Queue status</Label>
                  <div style={{ fontSize: 13, color: MUTED }}>
                    Avg consultation · <span style={{ color: TEAL, fontWeight: 700 }}>{ra} min</span>
                  </div>
                </div>
                <span style={{
                  background: TEAL_DIM, border: `1px solid rgba(27,171,139,0.25)`,
                  borderRadius: 50, padding: '4px 14px',
                  fontSize: 12, fontWeight: 700, color: TEAL,
                }}>
                  {totalWaiting > 0 ? `~${estWaitAll} min total` : 'Queue clear'}
                </span>
              </div>

              {/* Progress bar: slots filled */}
              {totalWaiting > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: MUTED }}>Queue progress</span>
                    <span style={{ fontSize: 11, color: MUTED }}>{totalWaiting} remaining</span>
                  </div>
                  <div style={{
                    height: 6, borderRadius: 3,
                    background: 'rgba(255,255,255,0.08)',
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%', borderRadius: 3,
                      background: `linear-gradient(90deg, ${TEAL}, rgba(27,171,139,0.5))`,
                      width: `${Math.min(100, (seenToday / Math.max(seenToday + totalWaiting, 1)) * 100)}%`,
                      transition: 'width 0.6s ease',
                    }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
                    <span style={{ fontSize: 10, color: MUTED }}>{seenToday} seen</span>
                    <span style={{ fontSize: 10, color: MUTED }}>{seenToday + totalWaiting} total</span>
                  </div>
                </div>
              )}

              {/* Per-slot ETA rows */}
              {pureWaiting.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {pureWaiting.map((q, i) => (
                    <div
                      key={q.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '9px 12px', borderRadius: 10,
                        background: i === 0 ? 'rgba(27,171,139,0.08)' : WHITE_10,
                        border: `1px solid ${i === 0 ? 'rgba(27,171,139,0.2)' : BORDER}`,
                        animation: 'fadeSlideIn 0.3s ease forwards',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 34, height: 34, borderRadius: 8, flexShrink: 0,
                          background: i === 0 ? TEAL : WHITE_15,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 11, fontWeight: 800,
                          color: i === 0 ? '#fff' : MUTED,
                        }}>
                          {tkn(q.token)}
                        </div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: WHITE_TEXT }}>{q.name}</div>
                          {i === 0 && (
                            <span style={{
                              fontSize: 10, fontWeight: 800, color: TEAL,
                              letterSpacing: 0.5, textTransform: 'uppercase',
                            }}>Next up</span>
                          )}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: i === 0 ? TEAL : WHITE_TEXT }}>
                          ~{(i + 1) * ra} min
                        </div>
                        <div style={{ fontSize: 10, color: MUTED, marginTop: 2 }}>est. wait</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '24px 0', color: MUTED, fontSize: 13 }}>
                  No patients currently waiting
                </div>
              )}
            </Card>
          </div>

          {/* ══ RIGHT: notices + info ══ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Please wait notice */}
            <Card style={{
              background: `linear-gradient(135deg, ${DARK} 0%, #0f2235 100%)`,
              border: '1px solid rgba(27,171,139,0.2)',
              textAlign: 'center', padding: '32px 24px',
            }}>
              <div style={{ fontSize: 40, marginBottom: 14 }}>🏥</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: WHITE_TEXT, marginBottom: 8, letterSpacing: -0.3 }}>
                Please wait comfortably
              </div>
              <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.7 }}>
                Your token will be called when the doctor is ready. This display updates live — no need to check with reception.
              </div>
            </Card>

            {/* Quick info tiles */}
            {[
              {
                icon: '⏱',
                label: 'Avg consultation',
                val: `${ra} min`,
                sub: 'Based on last 10 sessions',
              },
              {
                icon: '👥',
                label: 'Ahead of you',
                val: totalWaiting > 0 ? `${totalWaiting} patient${totalWaiting > 1 ? 's' : ''}` : 'None',
                sub: totalWaiting > 0 ? `~${estWaitAll} min estimated` : 'You may be called next',
              },
              {
                icon: '✅',
                label: 'Seen today',
                val: seenToday,
                sub: 'Patients completed',
              },
            ].map((item, i) => (
              <Card key={i} style={{ padding: '18px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: TEAL_DIM, border: `1px solid rgba(27,171,139,0.2)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 20,
                  }}>
                    {item.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 3 }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: TEAL, letterSpacing: -0.5 }}>
                      {item.val}
                    </div>
                    <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>{item.sub}</div>
                  </div>
                </div>
              </Card>
            ))}

            {/* Footer note */}
            <div style={{
              textAlign: 'center', padding: '16px',
              fontSize: 11, color: MUTED, lineHeight: 1.7,
              borderTop: `1px solid ${BORDER}`,
            }}>
              This screen refreshes automatically.<br />
              For assistance, please speak to the receptionist.
            </div>
          </div>
        </div>
      </div>

      {/* ── KEYFRAMES ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }

        @keyframes pingAnim {
          0%   { transform: scale(1); opacity: 0.5; }
          80%  { transform: scale(2.2); opacity: 0; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}