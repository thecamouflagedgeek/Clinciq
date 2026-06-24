import { useMemo, useState, useEffect } from 'react';
import { useClinicData, useClock } from '../lib/hooks';
import { fmtT, realAvg, STATUS, tkn } from '../lib/utils';

/* ── PREMIUM DESIGN TOKENS ── */
const TEAL        = '#1BAB8B';
const ACCENT_NEON = '#00F5D4';
const DARK        = '#030712'; // Ultra dark cinema slate
const WHITE_10    = 'rgba(255, 255, 255, 0.04)';
const WHITE_15    = 'rgba(255, 255, 255, 0.08)';
const BORDER      = 'rgba(255, 255, 255, 0.06)';
const MUTED       = '#9CA3AF';
const AMBER       = '#F59E0B';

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

/* ── COOL TELEVISION HEALTH TRIVIA REPOSITORY ── */
const HEALTH_TIPS = [
  { icon: '💧', category: 'Hydration', text: 'Drinking water first thing in the morning fires up your metabolism and clears toxins rapidly.' },
  { icon: '🚶‍♂️', category: 'Activity', text: 'Just 30 minutes of brisk walking every day can reduce chronic cardiovascular issues by up to 40%.' },
  { icon: '💤', category: 'Sleep Science', text: 'Keep screens away 40 minutes before bedtime. Blue light tricks your brain into stopping melatonin synthesis.' },
  { icon: '👁', category: 'Ergonomics', text: 'Follow the 20-20-20 rule: Every 20 minutes, look at something 20 feet away for at least 20 seconds.' },
  { icon: '🥗', category: 'Nutrition', text: 'Incorporate vibrant colored vegetables into your lunch stack. Diverse pigments equal diverse protective antioxidants!' },
  { icon: '🧘‍♀️', category: 'Stress Deck', text: 'Deep diaphragmatic breathing lowers cortisol levels instantly, signaling safety to your central nervous system.' }
];

/* ── GLASS CONTAINER COMPONENT ── */
const PremiumCard = ({ children, style = {} }) => (
  <div style={{
    background: 'rgba(17, 24, 39, 0.65)',
    border: `1px solid ${BORDER}`,
    borderRadius: '24px',
    padding: '28px 32px',
    backdropFilter: 'blur(20px)',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 4px 30px rgba(0, 0, 0, 0.4)',
    ...style,
  }}>
    {children}
  </div>
);

const SectionLabel = ({ children, style = {} }) => (
  <div style={{
    fontSize: '11px', fontWeight: 800, letterSpacing: '1.6px',
    textTransform: 'uppercase', color: TEAL, marginBottom: '10px',
    display: 'flex', alignItems: 'center', gap: '6px',
    ...style,
  }}>{children}</div>
);

const PulseDot = ({ size = 8, color = ACCENT_NEON }) => (
  <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size }}>
    <span style={{
      position: 'absolute', inset: 0, borderRadius: '50%',
      background: color, opacity: 0.6,
      animation: 'pingAnim 2s cubic-bezier(0, 0, 0.2, 1) infinite',
    }} />
    <span style={{ position: 'relative', borderRadius: '50%', background: color, width: size, height: size }} />
  </span>
);

export default function PatientPage() {
  const clock = useClock();
  const { status, queue, allPatients } = useClinicData();
  const [tipIndex, setTipIndex] = useState(0);

  // Auto-rotating television carousel engine for medical tips
  useEffect(() => {
    const timer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % HEALTH_TIPS.length);
    }, 8000); // Transitions every 8 seconds
    return () => clearInterval(timer);
  }, []);

  const ra = useMemo(() => realAvg(status.history, status.avgTime), [status.history, status.avgTime]);

  const todayStart = useMemo(() => {
    const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime();
  }, []);

  /* Extract waiting profiles */
  const waitingList = useMemo(() =>
    queue
      .map(q => ({ ...q, patient: allPatients[q.patientId] || {} }))
      .filter(q => {
        const s = q.patient.status;
        return s === STATUS.WAITING || s === STATUS.CALLED;
      }),
    [queue, allPatients],
  );

  const seenToday = useMemo(() =>
    (status.done || []).filter(d => isSameDay(d.time, todayStart)).length,
    [status.done, todayStart],
  );

  const totalWaiting = waitingList.length;
  const estWaitAll   = totalWaiting * ra;

  const calledPatient = useMemo(() =>
    waitingList.find(q => q.patient.status === STATUS.CALLED),
    [waitingList],
  );

  const pureWaiting = useMemo(() =>
    waitingList.filter(q => q.patient.status === STATUS.WAITING),
    [waitingList],
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: DARK,
      fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
      color: '#fff',
      position: 'relative',
      overflowX: 'hidden'
    }}>
      {/* Cinematic Digital Grid Matrix */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: `linear-gradient(rgba(255,255,255,0.01) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.01) 1px, transparent 1px)`,
        backgroundSize: '40px 40px',
      }} />

      {/* Cyber Glow Points */}
      <div style={{ position: 'fixed', bottom: '-10%', right: '-5%', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(27,171,139,0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />
      <div style={{ position: 'fixed', top: '-10%', left: '-5%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,245,212,0.04) 0%, transparent 70%)', pointerEvents: 'none' }} />

      {/* ── BROADCAST TOPBAR PANEL ── */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 40px', height: 80,
        background: 'rgba(3, 7, 18, 0.85)',
        backdropFilter: 'blur(24px)',
        borderBottom: `1px solid ${BORDER}`,
      }}>
        {/* Core Identity */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            background: `linear-gradient(135deg, ${TEAL} 0%, #14896F 100%)`, borderRadius: '12px', width: 38, height: 38,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 900, fontSize: '18px', boxShadow: '0 0 15px rgba(27,171,139,0.3)'
          }}>C</div>
          <span style={{ Logan: 'sans-serif', fontWeight: 800, fontSize: '22px', letterSpacing: '-0.8px' }}>
            Clinic<span style={{ color: TEAL }}>Q</span> <span style={{ fontSize: '12px', color: MUTED, letterSpacing: '1px', marginLeft: '6px', fontWeight: 500 }}>BROADCAST</span>
          </span>
        </div>

        {/* Dynamic Studio Clock */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PulseDot />
            <span style={{
              fontSize: '26px', fontWeight: 800, color: '#fff',
              letterSpacing: '-0.5px', fontVariantNumeric: 'tabular-nums',
            }}>
              {clock}
            </span>
          </div>
          <div style={{ fontSize: '11px', fontWeight: 700, color: TEAL, letterSpacing: '0.8px', marginTop: '2px', textTransform: 'uppercase' }}>
            {formatFullDate()}
          </div>
        </div>

        {/* Display Environment Tag */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'rgba(255,255,255,0.03)', border: `1px solid ${BORDER}`,
          borderRadius: '100px', padding: '6px 16px',
        }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#EF4444', animation: 'pulse 1.5s infinite' }} />
          <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '1.2px', color: '#FFF' }}>
            LIVE FEED
          </span>
        </div>
      </header>

      {/* ── BROADCAST MAIN FRAME ── */}
      <div style={{
        position: 'relative', zIndex: 1,
        padding: '40px',
        maxWidth: 1300, margin: '0 auto',
        display: 'flex', flexDirection: 'column', gap: '24px',
      }}>

        {/* ── HERO STAT MONITOR MATRIX ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
          {[
            { label: 'Active Token Session', val: status.currentToken !== null ? tkn(status.currentToken) : '—', color: ACCENT_NEON, sub: 'Currently inside clinic room' },
            { label: 'Lounge Queue Backlog', val: totalWaiting, color: '#FFF', sub: 'Patients waiting for allocation' },
            { label: 'Consultations Settled Today', val: seenToday, color: '#FFF', sub: 'Completed cycles' },
          ].map((s, i) => (
            <PremiumCard key={i} style={{ padding: '24px', textAlign: 'center', border: i === 0 ? `1px solid rgba(0,245,212,0.25)` : `1px solid ${BORDER}` }}>
              <div style={{
                fontSize: i === 0 ? '54px' : '44px', fontWeight: 900,
                letterSpacing: '-1.5px', color: s.color, lineHeight: 1, marginBottom: '6px'
              }}>
                {s.val}
              </div>
              <div style={{ fontSize: '12px', color: '#FFF', fontWeight: 700, letterSpacing: '0.5px' }}>
                {s.label}
              </div>
              <div style={{ fontSize: '11px', color: MUTED, marginTop: '4px' }}>{s.sub}</div>
            </PremiumCard>
          ))}
        </div>

        {/* ── TWO-COLUMN MULTIMEDIA INTERFACE ── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', alignItems: 'start' }} className="tv-layout-grid">

          {/* LEFT COMMAND: CORE QUEUE SEQUENCES */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

            {/* Cinematic Hero: Now Consulting Screen */}
            <PremiumCard style={{
              background: `linear-gradient(135deg, rgba(27,171,139,0.15) 0%, rgba(15,34,53,0.6) 100%)`,
              border: '1px solid rgba(27,171,139,0.3)',
              padding: '44px',
            }}>
              <SectionLabel style={{ color: ACCENT_NEON }}><i className="ti ti-device-tv" /> Processing Token</SectionLabel>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px' }}>
                <div>
                  <div style={{ fontSize: '102px', fontWeight: 900, letterSpacing: '-5px', lineHeight: 0.9, color: '#fff' }}>
                    {status.currentToken !== null ? tkn(status.currentToken) : '—'}
                  </div>
                  <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#FFF', margin: '14px 0 4px' }}>
                    {status.currentName || 'Awaiting Next Token Call'}
                  </h2>
                  {status.currentSince && (
                    <div style={{ fontSize: '13px', color: MUTED }}>
                      Consultation initiated at {fmtT(status.currentSince)}
                    </div>
                  )}
                </div>
                
                {/* Visual Status Indicator Icon */}
                <div style={{ width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(27,171,139,0.1)', border: `2px dashed ${TEAL}`, display: 'flex', alignItems: 'center', justifyContext: 'center', animation: 'spin 20s linear infinite' }}>
                  <span style={{ fontSize: '32px', margin: 'auto' }}>🩺</span>
                </div>
              </div>
            </PremiumCard>

            {/* Urgent Audio-Visual Flash Alarm Banner */}
            {calledPatient && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 18, padding: '20px 28px',
                background: 'rgba(245,158,11,0.06)', border: `1px solid ${AMBER}`,
                borderRadius: '20px', animation: 'flashGlow 2s infinite alternate',
              }}>
                <span style={{ fontSize: '28px', animation: 'bounce 1s infinite' }}>🔔</span>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 900, color: AMBER, letterSpacing: '0.4px' }}>
                    TOKEN {tkn(calledPatient.token)} — PLEASE INTERSECT TO THE CONSULTING ROOM
                  </div>
                  <div style={{ fontSize: '12px', color: '#E5E7EB', marginTop: '3px' }}>
                    Patient: <b>{calledPatient.name}</b> · Ready for checkup sequence.
                  </div>
                </div>
              </div>
            )}

            {/* Detailed Line Sequence Allocation Grid */}
            <PremiumCard>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <SectionLabel>Timeline Timeline Flow</SectionLabel>
                  <div style={{ fontSize: '12px', color: MUTED }}>Estimated pacing is benchmarked at <span style={{ color: TEAL, fontWeight: 700 }}>{ra} min / session</span></div>
                </div>
                <span style={{ background: 'rgba(27,171,139,0.12)', border: `1px solid ${TEAL}`, borderRadius: '100px', padding: '6px 14px', fontSize: '12px', fontWeight: 700, color: TEAL }}>
                  {totalWaiting > 0 ? `~${estWaitAll} Mins Remaining` : 'Queue Empty'}
                </span>
              </div>

              {/* Graphical Segment Tracker Bar */}
              {totalWaiting > 0 && (
                <div style={{ marginBottom: '24px', background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: '14px', border: `1px solid ${BORDER}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: MUTED, marginBottom: '6px' }}>
                    <span>Lounge Flow Metrics</span>
                    <span>{seenToday} Completed · {totalWaiting} Active</span>
                  </div>
                  <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '100px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      background: `linear-gradient(90deg, ${TEAL} 0%, ${ACCENT_NEON} 100%)`,
                      width: `${(seenToday / Math.max(seenToday + totalWaiting, 1)) * 100}%`,
                      transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                    }} />
                  </div>
                </div>
              )}

              {/* Linear upcoming listings rows */}
              {pureWaiting.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {pureWaiting.slice(0, 5).map((q, i) => (
                    <div
                      key={q.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '12px 18px', borderRadius: '14px',
                        background: i === 0 ? 'rgba(27,171,139,0.06)' : WHITE_10,
                        border: i === 0 ? `1px solid ${TEAL}` : `1px solid ${BORDER}`,
                        animation: 'fadeSlideIn 0.4s ease forwards',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{
                          width: '36px', height: '36px', borderRadius: '10px',
                          background: i === 0 ? `linear-gradient(135deg, ${TEAL}, #14896F)` : WHITE_15,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '12px', fontWeight: 900, color: '#FFF'
                        }}>
                          {tkn(q.token)}
                        </div>
                        <div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFF' }}>{q.name}</div>
                          {i === 0 && <span style={{ fontSize: '10px', fontWeight: 800, color: ACCENT_NEON, letterSpacing: '0.5px', textTransform: 'uppercase' }}>NEXT PROFILE IN QUEUE</span>}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: i === 0 ? ACCENT_NEON : '#FFF' }}>
                          ~{(i + 1) * ra} mins
                        </div>
                        <div style={{ fontSize: '11px', color: MUTED }}>estimated delay</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '32px 0', color: MUTED, fontSize: '13px' }}>
                  <i className="ti ti-user-check" style={{ fontSize: '20px', display: 'block', marginBottom: '6px' }} /> All patients processed! No active backlogs.
                </div>
              )}
            </PremiumCard>
          </div>

          {/* RIGHT SIDEBAR: HEALTH TIPS TELEVISION DISPLAY CHANNEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* TV MULTIMEDIA CONTENT CAROUSEL BOX */}
            <PremiumCard style={{
              background: 'linear-gradient(145deg, #022329 0%, #030712 100%)',
              border: `1px solid rgba(0, 245, 212, 0.2)`,
              padding: '40px 32px',
              minHeight: '260px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}>
              {/* Spinning visual radar backdrop */}
              <div style={{ position: 'absolute', top: '-20px', right: '-20px', fontSize: '120px', opacity: 0.04, pointerEvents: 'none' }}>📺</div>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                  <SectionLabel style={{ color: ACCENT_NEON, margin: 0 }}>
                    <i className="ti ti-clapper-board" /> Lounge Wellness TV Channel
                  </SectionLabel>
                  <span style={{ fontSize: '10px', background: 'rgba(0, 245, 212, 0.1)', color: ACCENT_NEON, padding: '3px 8px', borderRadius: '4px', fontWeight: 700, letterSpacing: '0.5px' }}>
                    AUTO CYCLING
                  </span>
                </div>

                {/* Animated Tip Entry Frame */}
                <div key={tipIndex} style={{ animation: 'fadeSlideIn 0.5s ease', minHeight: '120px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                    <span style={{ fontSize: '28px' }}>{HEALTH_TIPS[tipIndex].icon}</span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#FFF', letterSpacing: '-0.2px' }}>
                      {HEALTH_TIPS[tipIndex].category}
                    </span>
                  </div>
                  <p style={{ fontSize: '14px', color: '#D1D5DB', lineHeight: 1.6, margin: 0, fontWeight: 500 }}>
                    "{HEALTH_TIPS[tipIndex].text}"
                  </p>
                </div>
              </div>

              {/* Progress Bullet Indicators */}
              <div style={{ display: 'flex', gap: '6px', marginTop: '20px' }}>
                {HEALTH_TIPS.map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      height: '4px', flex: 1, borderRadius: '2px',
                      background: idx === tipIndex ? ACCENT_NEON : 'rgba(255,255,255,0.1)',
                      transition: 'background 0.3s'
                    }}
                  />
                ))}
              </div>
            </PremiumCard>

            {/* Quick Informational Index Rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[
                { icon: '🛡️', title: 'Sanitized Space', desc: 'Our clinic rooms undergo systematic microbial filter disinfection sweeps every 120 minutes.' },
                { icon: '📶', title: 'Lounge Wireless network', desc: 'Connect freely to high-speed wifi: select "ClinicQ-Guest" on your portable handset terminals.' },
              ].map((item, idx) => (
                <PremiumCard key={idx} style={{ padding: '16px 20px' }}>
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                    <span style={{ fontSize: '20px' }}>{item.icon}</span>
                    <div>
                      <h4 style={{ margin: '0 0 2px', fontSize: '13px', fontWeight: 800, color: '#FFF' }}>{item.title}</h4>
                      <p style={{ margin: 0, fontSize: '11px', color: MUTED, lineHeight: 1.5 }}>{item.desc}</p>
                    </div>
                  </div>
                </PremiumCard>
              ))}
            </div>

            {/* Auto Refresh Footer Notice */}
            <div style={{
              textAlign: 'center', padding: '16px 0 0',
              fontSize: '11px', color: MUTED, lineHeight: 1.6,
              borderTop: `1px solid ${BORDER}`,
              marginTop: 'auto'
            }}>
              🖥️ This dashboard uses high-speed persistent event stream connections.<br />
              Screen updates instantly. For assistance, contact reception console.
            </div>
          </div>
        </div>
      </div>

      {/* ── KEYFRAMES & TV COMPONENT INTERACTIVE STYLES ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;600;800&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }

        @keyframes pingAnim {
          0%   { transform: scale(1); opacity: 0.8; }
          100% { transform: scale(2.5); opacity: 0; }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes flashGlow {
          from { box-shadow: 0 0 4px rgba(245,158,11,0.1); }
          to   { box-shadow: 0 0 20px rgba(245,158,11,0.3); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @media (max-width: 960px) {
          .tv-layout-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}