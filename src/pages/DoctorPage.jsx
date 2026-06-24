import { useCallback, useEffect, useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import { ref, update } from 'firebase/database';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { fmtD, realAvg, STATUS, tkn } from '../lib/utils';

const EMPTY_MED    = { name: '', freq: '', dur: '' };
const EMPTY_RX     = { diagnosis: '', notes: '', followup: '', medicines: [{ ...EMPTY_MED }] };
const EMPTY_VITALS = { bp: '', pulse: '', temp: '', spo2: '', weight: '', height: '' };

/* date helpers */
const isSameDay = (ts, ref = Date.now()) => {
  if (!ts) return false;
  const d = new Date(Number(ts));
  const r = new Date(Number(ref));
  return d.getFullYear() === r.getFullYear() && d.getMonth() === r.getMonth() && d.getDate() === r.getDate();
};

/* ── Theme tokens ────────────────────────────────────────────────────────── */
const mkTheme = (dark) => ({
  bg:          dark ? '#0D1B2A'                    : '#EAF5F3',
  surface:     dark ? 'rgba(255,255,255,0.06)'     : 'rgba(255,255,255,0.85)',
  surfaceHov:  dark ? 'rgba(255,255,255,0.09)'     : 'rgba(255,255,255,0.95)',
  border:      dark ? 'rgba(255,255,255,0.08)'     : 'rgba(27,171,139,0.15)',
  borderMed:   dark ? 'rgba(255,255,255,0.14)'     : 'rgba(27,171,139,0.28)',
  text:        dark ? 'rgba(255,255,255,0.88)'     : '#0D1B2A',
  textMuted:   dark ? 'rgba(255,255,255,0.42)'     : '#5a7a70',
  textFaint:   dark ? 'rgba(255,255,255,0.22)'     : '#93b3a8',
  inputBg:     dark ? 'rgba(0,0,0,0.25)'           : 'rgba(255,255,255,0.7)',
  inputBorder: dark ? 'rgba(255,255,255,0.1)'      : 'rgba(27,171,139,0.2)',
  toastBg:     dark ? '#0a2218'                    : '#d6f5ec',
  toastWarn:   dark ? '#2a1a00'                    : '#fff5e0',
  topbar:      dark ? 'rgba(13,27,42,0.88)'        : 'rgba(234,245,243,0.92)',
  gridBg:      dark
    ? `radial-gradient(circle, rgba(27,171,139,0.06) 1px, transparent 1px)`
    : `radial-gradient(circle, rgba(27,171,139,0.12) 1px, transparent 1px)`,
  glow:        dark
    ? 'radial-gradient(circle, rgba(27,171,139,0.12) 0%, transparent 70%)'
    : 'radial-gradient(circle, rgba(27,171,139,0.10) 0%, transparent 70%)',
});

const TEAL      = '#1BAB8B';
const DARK_BLUE = '#0D1B2A';

/* ── Tiny shared atoms ───────────────────────────────────────────────────── */
const PulseDot = ({ size = 8, color = TEAL }) => (
  <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size }}>
    <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: color, opacity: 0.4, animation: 'pingAnim 1.8s ease-out infinite' }} />
    <span style={{ position: 'relative', borderRadius: '50%', background: color, width: size, height: size }} />
  </span>
);

const Label = ({ children, style = {} }) => (
  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase', color: TEAL, marginBottom: 6, ...style }}>{children}</div>
);

function Card({ children, style = {}, t }) {
  return (
    <div style={{
      background: t.surface, border: `1px solid ${t.border}`,
      borderRadius: 20, padding: '22px 26px',
      backdropFilter: 'blur(12px)', position: 'relative', overflow: 'hidden',
      transition: 'background 0.3s, border 0.3s',
      ...style,
    }}>{children}</div>
  );
}

const CardTitle = ({ children, t, style = {} }) => (
  <div style={{ fontSize: 14, fontWeight: 800, color: t.text, marginBottom: 18, letterSpacing: -0.2, ...style }}>{children}</div>
);

function StatusBadge({ status, t }) {
  const map = {
    [STATUS.CALLED]:     { label: 'Called',     bg: 'rgba(239,159,39,0.15)',  color: '#EF9F27' },
    [STATUS.CONSULTING]: { label: 'Consulting', bg: 'rgba(27,171,139,0.15)', color: TEAL },
    [STATUS.DONE]:       { label: 'Done',       bg: 'rgba(100,180,150,0.1)', color: '#4aaa80' },
    [STATUS.ARCHIVED]:   { label: 'Archived',   bg: t.surface,               color: t.textMuted },
  };
  const s = map[status] || { label: 'Waiting', bg: 'rgba(27,171,139,0.08)', color: 'rgba(27,171,139,0.7)' };
  return (
    <span style={{ background: s.bg, color: s.color, padding: '3px 11px', borderRadius: 50, fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>
      {s.label}
    </span>
  );
}

/* ── Medicine row ────────────────────────────────────────────────────────── */
function MedRow({ index, med, onChange, onRemove, t }) {
  const inSx = {
    flex: 1, padding: '9px 12px', borderRadius: 10, fontSize: 13, fontFamily: 'inherit',
    background: t.inputBg, border: `1px solid ${t.inputBorder}`, color: t.text,
    outline: 'none', transition: 'border 0.2s, background 0.3s',
    minWidth: 0,
  };
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
      <input placeholder="Medicine name" value={med.name} style={{ ...inSx, flex: 3 }}
        onChange={e => onChange(index, 'name', e.target.value)} />
      <input placeholder="1-0-1" value={med.freq} style={{ ...inSx, flex: 1, minWidth: 60 }}
        onChange={e => onChange(index, 'freq', e.target.value)} />
      <input placeholder="5 days" value={med.dur} style={{ ...inSx, flex: 1, minWidth: 60 }}
        onChange={e => onChange(index, 'dur', e.target.value)} />
      <button type="button" onClick={() => onRemove(index)} style={{ background: 'none', border: 'none', color: 'rgba(255,80,80,0.5)', fontSize: 16, cursor: 'pointer', padding: '4px 6px', transition: 'color 0.2s', flexShrink: 0 }}
        onMouseEnter={e => e.currentTarget.style.color = '#ff5050'}
        onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,80,80,0.5)'}
      >✕</button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════════ */
export default function DoctorPage() {
  const navigate = useNavigate();
  const clock    = useClock();
  const { toast, showToast } = useToast();
  const { status, queue, allPatients } = useClinicData();

  const [isDark, setIsDark]       = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(() => { const d = new Date(); d.setHours(0,0,0,0); return d.getTime(); });
  const [rx, setRx]               = useState(EMPTY_RX);
  const [vitals, setVitals]       = useState(EMPTY_VITALS);
  const [saving, setSaving]       = useState(false);
  const [busy, setBusy]           = useState(false);
  const [activeRxTab, setRxTab]   = useState('rx');   // 'rx' | 'history'

  const t = useMemo(() => mkTheme(isDark), [isDark]);

  /* ── Auto-populate on currentToken change ── */
  useEffect(() => {
    if (status.currentToken === null) return;
    const entry = Object.entries(allPatients).find(([, p]) => p.token === status.currentToken);
    if (!entry) return;
    const [id, patient] = entry;
    setSelectedId(id);
    setRx({
      diagnosis: patient.diagnosis || '',
      notes:     patient.rxNotes   || '',
      followup:  patient.followup  || '',
      medicines: patient.medicines?.length ? patient.medicines : [{ ...EMPTY_MED }],
    });
    setVitals(patient.vitals || EMPTY_VITALS);
  }, [status.currentToken, allPatients]);

  /* ── Derived ── */
  const ra              = useMemo(() => realAvg(status.history, status.avgTime), [status.history, status.avgTime]);
  const selectedPatient = useMemo(() => (selectedId ? allPatients[selectedId] : null), [selectedId, allPatients]);
  const visitHistory    = useMemo(() => {
    if (!selectedPatient?.visits) return [];
    return Object.values(selectedPatient.visits).sort((a, b) => b.date - a.date);
  }, [selectedPatient]);

  const waitingPatients = useMemo(() =>
    queue.filter(q => { const p = allPatients[q.patientId]; return !p || p.status === STATUS.WAITING; }),
    [queue, allPatients],
  );

  const patientsForDate = useMemo(() =>
    Object.entries(allPatients).filter(([, p]) => isSameDay(p.addedAt, selectedDate)).sort((a,b) => (a[1].token||0)-(b[1].token||0)),
    [allPatients, selectedDate],
  );

  const todaysDoneDoctor = useMemo(() => (status.done || []).filter(d => isSameDay(d.time, selectedDate)), [status.done, selectedDate]);

  const consultingPatient = Object.entries(allPatients).find(([, p]) => p.status === STATUS.CONSULTING);

  /* ── Actions ── */
  const callNext = useCallback(async () => {
    if (status.currentToken !== null) { showToast('Complete current consultation first', 'warn'); return; }
    if (!waitingPatients.length) { showToast('No patients waiting', 'warn'); return; }
    setBusy(true);
    try {
      const next = waitingPatients[0];
      const now  = Date.now();
      if (next.patientId) await update(ref(db, `clinic/patients/${next.patientId}`), { status: STATUS.CALLED, calledAt: now });
      await update(ref(db, 'clinic/status'), { currentToken: next.token, currentName: next.name, currentSince: now });
      showToast(`Called ${tkn(next.token)} — ${next.name}`);
    } catch (e) { showToast(`Error: ${e.message}`, 'warn'); }
    finally { setBusy(false); }
  }, [status.currentToken, waitingPatients, showToast]);

  const markDone = useCallback(async () => {
    if (status.currentToken === null) { showToast('No current patient', 'warn'); return; }
    setBusy(true);
    try {
      const now = Date.now();
      const qEntry = queue.find(q => q.token === status.currentToken);
      if (qEntry) { const { remove } = await import('firebase/database'); await remove(ref(db, `clinic/queue/${qEntry.id}`)); }
      const patEntry = Object.entries(allPatients).find(([, p]) => p.token === status.currentToken);
      if (patEntry) await update(ref(db, `clinic/patients/${patEntry[0]}`), { status: STATUS.DONE, done: true, consulting: false, completedAt: now });
      await update(ref(db, 'clinic/status'), { currentToken: null, currentName: '', currentSince: null });
      setSelectedId(null); setRx(EMPTY_RX); setVitals(EMPTY_VITALS);
      showToast(`Consultation complete — ${tkn(status.currentToken)} marked done`);
    } catch (e) { showToast(`Error: ${e.message}`, 'warn'); }
    finally { setBusy(false); }
  }, [status, queue, allPatients, showToast]);

  const handleMedChange = useCallback((idx, field, val) => {
    setRx(prev => { const meds = [...prev.medicines]; meds[idx] = { ...meds[idx], [field]: val }; return { ...prev, medicines: meds }; });
  }, []);
  const addMedRow    = useCallback(() => setRx(p => ({ ...p, medicines: [...p.medicines, { ...EMPTY_MED }] })), []);
  const removeMedRow = useCallback((idx) => setRx(p => ({ ...p, medicines: p.medicines.filter((_, i) => i !== idx) })), []);

  const saveRx = useCallback(async () => {
    if (!selectedId) return;
    setSaving(true);
    const validMeds = rx.medicines.filter(m => m.name.trim());
    const visitKey  = `visit_${Date.now()}`;
    const visitRecord = { date: Date.now(), token: selectedPatient?.token, diagnosis: rx.diagnosis, medicines: validMeds, notes: rx.notes, followup: rx.followup, vitals };
    try {
      await update(ref(db, `clinic/patients/${selectedId}`), { diagnosis: rx.diagnosis, rxNotes: rx.notes, followup: rx.followup, medicines: validMeds, vitals, lastVisit: Date.now(), [`visits/${visitKey}`]: visitRecord });
      showToast('Prescription saved ✓');
    } catch (e) { showToast(`Error: ${e.message}`, 'warn'); }
    finally { setSaving(false); }
  }, [selectedId, rx, vitals, selectedPatient, showToast]);

  const handleSelect = useCallback((patientId) => {
    const p = allPatients[patientId];
    if (!p) return;
    setSelectedId(patientId);
    setRx({ diagnosis: p.diagnosis || '', notes: p.rxNotes || '', followup: p.followup || '', medicines: p.medicines?.length ? p.medicines : [{ ...EMPTY_MED }] });
    setVitals(p.vitals || EMPTY_VITALS);
  }, [allPatients]);

  const doLogout = useCallback(async () => { await signOut(auth); navigate('/login'); }, [navigate]);

  /* ── Shared input style (theme-aware) ── */
  const inSx = {
    width: '100%', padding: '10px 14px', borderRadius: 10, fontSize: 13, fontFamily: 'inherit',
    background: t.inputBg, border: `1px solid ${t.inputBorder}`, color: t.text,
    outline: 'none', transition: 'border 0.2s, background 0.3s',
  };

  /* ── Stat tiles ── */
  const stats = [
    { label: 'Seen', val: todaysDoneDoctor.length, color: TEAL },
    { label: 'Waiting',    val: waitingPatients.length, color: t.text },
    { label: 'Real avg',   val: `${ra}m`,               color: '#A78BFA' },
    { label: 'Time',       val: clock.slice(0, 5),      color: t.text },
  ];

  /* ── Vitals config ── */
  const vitalsConfig = [
    { id: 'bp',     label: 'BP',     unit: 'mmHg', placeholder: '120/80', type: 'text' },
    { id: 'pulse',  label: 'Pulse',  unit: 'bpm',  placeholder: '72',     type: 'number' },
    { id: 'temp',   label: 'Temp',   unit: '°F',   placeholder: '98.6',   type: 'number', step: '0.1' },
    { id: 'spo2',   label: 'SpO₂',  unit: '%',    placeholder: '99',     type: 'number' },
    { id: 'weight', label: 'Weight', unit: 'kg',   placeholder: '65',     type: 'number' },
    { id: 'height', label: 'Height', unit: 'cm',   placeholder: '165',    type: 'number' },
  ];

  const heroState = consultingPatient ? 'consulting'
    : status.currentToken !== null    ? 'called'
    : 'idle';

  return (
    <div style={{ minHeight: '100vh', background: t.bg, fontFamily: "'Inter', sans-serif", color: t.text, position: 'relative', transition: 'background 0.3s, color 0.3s' }}>

      {/* Dot-grid bg */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, backgroundImage: t.gridBg, backgroundSize: '32px 32px', transition: 'opacity 0.3s' }} />

      {/* Ambient glow */}
      <div style={{ position: 'fixed', top: -160, left: -160, width: 500, height: 500, borderRadius: '50%', background: t.glow, pointerEvents: 'none', zIndex: 0 }} />
      <div style={{ position: 'fixed', bottom: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: isDark ? 'radial-gradient(circle, rgba(167,139,250,0.05) 0%, transparent 70%)' : 'radial-gradient(circle, rgba(27,171,139,0.06) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

      {/* ════════ TOPBAR ════════ */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 32px', height: 60,
        background: t.topbar, backdropFilter: 'blur(16px)',
        borderBottom: `1px solid ${t.border}`,
        transition: 'background 0.3s, border 0.3s',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ background: TEAL, borderRadius: 10, width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900, fontSize: 16 }}>C</div>
          <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: -0.5, color: t.text }}>
            Clinic<span style={{ color: TEAL }}>Q</span>
          </span>
        </div>

        {/* Centre pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 50, padding: '6px 16px', transition: 'background 0.3s' }}>
          <PulseDot />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.1, color: t.text }}>DOCTOR DASHBOARD</span>
        </div>

        {/* Right controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: t.textMuted, fontVariantNumeric: 'tabular-nums' }}>{clock}</span>
          <div style={{ color: t.textMuted, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{new Date(selectedDate).toLocaleDateString()}</span>
            <input
              type="date"
              value={new Date(selectedDate).toISOString().slice(0,10)}
              onChange={e => { const d = new Date(e.target.value); d.setHours(0,0,0,0); setSelectedDate(d.getTime()); }}
              style={{ background: 'transparent', border: `1px solid ${t.border}`, padding: '6px 8px', borderRadius: 8, color: t.text, cursor: 'pointer' }}
            />
          </div>

          {/* ── THEME TOGGLE ── */}
          <button
            type="button"
            onClick={() => setIsDark(d => !d)}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{
              width: 52, height: 28, borderRadius: 50, border: `1px solid ${t.borderMed}`,
              background: isDark ? 'rgba(27,171,139,0.15)' : 'rgba(27,171,139,0.1)',
              cursor: 'pointer', position: 'relative', transition: 'all 0.3s', flexShrink: 0,
              padding: 0,
            }}
          >
            {/* track icons */}
            <span style={{ position: 'absolute', left: 7, top: '50%', transform: 'translateY(-50%)', fontSize: 12, opacity: isDark ? 0.4 : 1, transition: 'opacity 0.3s' }}>☀️</span>
            <span style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', fontSize: 11, opacity: isDark ? 1 : 0.4, transition: 'opacity 0.3s' }}>🌙</span>
            {/* thumb */}
            <span style={{
              position: 'absolute', top: 3, width: 20, height: 20, borderRadius: '50%',
              background: TEAL, transition: 'left 0.3s cubic-bezier(.4,0,.2,1)',
              left: isDark ? 28 : 4,
              boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
            }} />
          </button>

          <button type="button" onClick={doLogout} style={{
            background: 'none', border: `1px solid ${t.border}`, borderRadius: 50,
            color: t.textMuted, fontSize: 12, fontWeight: 600, padding: '6px 16px',
            cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = t.borderMed; e.currentTarget.style.color = t.text; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = t.border; e.currentTarget.style.color = t.textMuted; }}
          >Sign out</button>
        </div>
      </header>

      {/* ════════ BODY ════════ */}
      <div style={{ position: 'relative', zIndex: 1, padding: '24px 28px', maxWidth: 1440, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 20, alignItems: 'start' }}>

          {/* ══════ LEFT ══════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* ── PATIENT HERO CARD ── */}
            <div style={{
              borderRadius: 20, padding: '26px 26px', position: 'relative', overflow: 'hidden',
              background: heroState === 'consulting'
                ? `linear-gradient(135deg, ${TEAL} 0%, #0f7a5f 100%)`
                : heroState === 'called'
                ? `linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%)`
                : `linear-gradient(135deg, ${DARK_BLUE} 0%, #0f2235 100%)`,
              border: `1px solid ${heroState === 'consulting' ? 'rgba(27,171,139,0.4)' : heroState === 'called' ? 'rgba(167,139,250,0.4)' : t.border}`,
              transition: 'background 0.5s, border 0.5s',
            }}>
              <div style={{ position: 'absolute', top: -40, right: -40, width: 140, height: 140, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
              <div style={{ position: 'absolute', bottom: -30, left: -30, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

              <Label style={{ color: 'rgba(255,255,255,0.65)' }}>
                {heroState === 'consulting' ? 'In consultation' : heroState === 'called' ? 'Called — awaiting entry' : 'No active patient'}
              </Label>

              <div style={{ fontSize: 52, fontWeight: 900, letterSpacing: -2, lineHeight: 1, color: '#fff', marginBottom: 4 }}>
                {status.currentToken !== null ? tkn(status.currentToken) : '—'}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginBottom: 6 }}>
                {status.currentName || 'Waiting for next patient'}
              </div>

              {selectedPatient?.complaint && (
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', background: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: '7px 12px', marginTop: 8 }}>
                  <span style={{ fontWeight: 700, marginRight: 6 }}>Chief complaint</span>{selectedPatient.complaint}
                </div>
              )}

              {/* Action buttons */}
              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {status.currentToken === null && (
                  <button type="button" onClick={callNext} disabled={busy || !waitingPatients.length}
                    style={{
                      width: '100%', padding: '13px 0', borderRadius: 12, border: 'none',
                      background: waitingPatients.length ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)',
                      color: waitingPatients.length ? '#fff' : 'rgba(255,255,255,0.4)',
                      fontWeight: 800, fontSize: 13, cursor: waitingPatients.length ? 'pointer' : 'not-allowed',
                      fontFamily: 'inherit', letterSpacing: 0.3, transition: 'background 0.2s',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                    onMouseEnter={e => { if (waitingPatients.length) e.currentTarget.style.background = 'rgba(255,255,255,0.28)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = waitingPatients.length ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)'; }}
                  >
                    {busy ? 'Calling…' : waitingPatients.length ? `▶ Call next — ${waitingPatients.length} waiting` : 'No patients waiting'}
                  </button>
                )}
                {status.currentToken !== null && !consultingPatient && (
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 10, padding: '9px 14px', textAlign: 'center', fontWeight: 600 }}>
                    🔔 {tkn(status.currentToken)} called — receptionist admitting
                  </div>
                )}
                {status.currentToken !== null && (
                  <button type="button" onClick={markDone} disabled={busy}
                    style={{
                      width: '100%', padding: '13px 0', borderRadius: 12,
                      background: 'rgba(255,255,255,0.92)', border: 'none',
                      color: DARK_BLUE, fontWeight: 800, fontSize: 13, cursor: busy ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit', letterSpacing: 0.3, transition: 'opacity 0.2s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                  >
                    {busy ? 'Saving…' : '✓ Complete consultation'}
                  </button>
                )}
              </div>
            </div>

            {/* ── VITALS BENTO ── */}
            <Card t={t}>
              <CardTitle t={t}>Vitals</CardTitle>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {vitalsConfig.map(({ id, label, unit, placeholder, type, step }) => (
                  <div key={id} style={{ background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: 12, padding: '10px 12px', transition: 'background 0.3s' }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: TEAL, letterSpacing: 1, marginBottom: 4, textTransform: 'uppercase' }}>
                      {label} <span style={{ color: t.textFaint, fontWeight: 500 }}>({unit})</span>
                    </div>
                    <input
                      type={type} step={step} placeholder={placeholder} value={vitals[id]}
                      onChange={e => setVitals(v => ({ ...v, [id]: e.target.value }))}
                      style={{ width: '100%', background: 'none', border: 'none', outline: 'none', fontSize: 18, fontWeight: 800, color: t.text, fontFamily: 'inherit', padding: 0 }}
                    />
                  </div>
                ))}
              </div>
            </Card>

            {/* ── Patients for selected date ── */}
            <Card t={t}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <CardTitle t={t} style={{ marginBottom: 0 }}>Patients on {new Date(selectedDate).toLocaleDateString()}</CardTitle>
                <span style={{ fontSize: 12, color: t.textMuted }}>{patientsForDate.length}</span>
              </div>
              {patientsForDate.length ? patientsForDate.map(([id, p]) => (
                <div key={id} onClick={() => handleSelect(id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, marginBottom: 8, background: selectedId === id ? 'rgba(27,171,139,0.08)' : t.surface, border: `1px solid ${selectedId === id ? 'rgba(27,171,139,0.18)' : t.border}`, cursor: 'pointer' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: t.inputBg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: t.text }}>{tkn(p.token)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: t.text }}>{p.name}</div>
                    <div style={{ fontSize: 12, color: t.textMuted }}>{p.age ? `${p.age}y · ` : ''}{p.complaint || ''}</div>
                  </div>
                </div>
              )) : <div style={{ textAlign: 'center', padding: '18px 0', color: t.textMuted }}>No patients for this date</div>}
            </Card>

            {/* ── QUEUE MINI ── */}
            <Card t={t}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <CardTitle t={t} style={{ marginBottom: 0 }}>Queue</CardTitle>
                <span style={{ background: waitingPatients.length ? 'rgba(27,171,139,0.12)' : t.surface, border: `1px solid ${waitingPatients.length ? 'rgba(27,171,139,0.3)' : t.border}`, borderRadius: 50, padding: '3px 12px', fontSize: 12, fontWeight: 700, color: waitingPatients.length ? TEAL : t.textMuted }}>
                  {waitingPatients.length} waiting
                </span>
              </div>
              {waitingPatients.length ? waitingPatients.map((item, i) => {
                const pat = allPatients[item.patientId] || {};
                const isSelected = selectedId === item.patientId;
                return (
                  <div key={item.id}
                    onClick={() => item.patientId && handleSelect(item.patientId)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '11px 12px', borderRadius: 12, marginBottom: 8,
                      background: isSelected ? 'rgba(27,171,139,0.10)' : t.surface,
                      border: `1px solid ${isSelected ? 'rgba(27,171,139,0.3)' : t.border}`,
                      cursor: item.patientId ? 'pointer' : 'default',
                      transition: 'all 0.18s',
                      animation: 'fadeSlideIn 0.3s ease forwards',
                    }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = t.surfaceHov; }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = t.surface; }}
                  >
                    <div style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, background: i === 0 ? TEAL : t.inputBg, border: `1px solid ${i === 0 ? TEAL : t.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, color: i === 0 ? '#fff' : t.textMuted }}>
                      {tkn(item.token)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: t.text }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: t.textMuted, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {pat.age ? `${pat.age}y · ` : ''}{pat.complaint || 'No complaint'}
                      </div>
                    </div>
                    {i === 0 && <span style={{ background: TEAL, color: '#fff', borderRadius: 50, padding: '2px 8px', fontSize: 10, fontWeight: 800, flexShrink: 0 }}>NEXT</span>}
                  </div>
                );
              }) : <div style={{ textAlign: 'center', padding: '24px 0', color: t.textMuted, fontSize: 13 }}>No patients waiting</div>}
            </Card>
          </div>

          {/* ══════ RIGHT ══════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* ── STAT BENTO ROW ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              {stats.map((s, i) => (
                <Card key={i} t={t} style={{ padding: '18px 20px', textAlign: 'center' }}>
                  <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: -1, color: s.color, lineHeight: 1.15, transition: 'color 0.3s' }}>{s.val}</div>
                  <div style={{ fontSize: 11, color: t.textMuted, marginTop: 5, fontWeight: 600, letterSpacing: 0.5 }}>{s.label}</div>
                </Card>
              ))}
            </div>

            {/* ── PATIENT PROFILE + Rx tabs ── */}
            <Card t={t} style={{ padding: 0 }}>
              {/* Profile header */}
              <div style={{ padding: '20px 26px 0', borderBottom: `1px solid ${t.border}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: t.text, letterSpacing: -0.3 }}>
                    {selectedPatient ? `${selectedPatient.name}` : 'Select a patient'}
                    {selectedPatient && <span style={{ fontSize: 13, fontWeight: 600, color: TEAL, marginLeft: 8 }}>{tkn(selectedPatient.token)}</span>}
                  </div>
                  {selectedPatient && <StatusBadge status={selectedPatient.status} t={t} />}
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 4, marginBottom: -1 }}>
                  {[['rx', '📋 Prescription'], ['profile', '👤 Profile'], ['history', '🕐 History']].map(([tab, label]) => (
                    <button key={tab} type="button" onClick={() => setRxTab(tab)} style={{
                      padding: '8px 16px', border: 'none', background: 'none', cursor: 'pointer',
                      fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
                      color: activeRxTab === tab ? TEAL : t.textMuted,
                      borderBottom: `2px solid ${activeRxTab === tab ? TEAL : 'transparent'}`,
                      transition: 'all 0.2s',
                    }}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ padding: '20px 26px' }}>

                {/* ── PROFILE tab ── */}
                {activeRxTab === 'profile' && (
                  selectedPatient ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {[
                        ['Age',     selectedPatient.age     || '—'],
                        ['Gender',  selectedPatient.gender  || '—'],
                        ['Blood',   selectedPatient.blood   || '—'],
                        ['Phone',   selectedPatient.phone   || '—'],
                        ['Fee',     `₹${selectedPatient.fee || 0} · ${selectedPatient.payMode || 'Cash'}`],
                        ['Payment', selectedPatient.paid ? '✓ Paid' : '⏳ Pending'],
                      ].map(([k, v]) => (
                        <div key={k} style={{ background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: 12, padding: '12px 14px', transition: 'background 0.3s' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: t.textFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>{k}</div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: t.text }}>{v}</div>
                        </div>
                      ))}
                      <div style={{ gridColumn: '1 / -1', background: t.inputBg, border: `1px solid ${t.inputBorder}`, borderRadius: 12, padding: '12px 14px', transition: 'background 0.3s' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: t.textFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>Chief complaint</div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: t.text }}>{selectedPatient.complaint || '—'}</div>
                      </div>
                      {selectedPatient.vitals && Object.values(selectedPatient.vitals).some(Boolean) && (
                        <div style={{ gridColumn: '1 / -1', background: 'rgba(27,171,139,0.06)', border: '1px solid rgba(27,171,139,0.15)', borderRadius: 12, padding: '12px 14px' }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: TEAL, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>Vitals on record</div>
                          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13 }}>
                            {selectedPatient.vitals.bp     && <span style={{ color: t.textMuted }}>BP <b style={{ color: t.text }}>{selectedPatient.vitals.bp}</b></span>}
                            {selectedPatient.vitals.pulse  && <span style={{ color: t.textMuted }}>Pulse <b style={{ color: t.text }}>{selectedPatient.vitals.pulse}</b> bpm</span>}
                            {selectedPatient.vitals.temp   && <span style={{ color: t.textMuted }}>Temp <b style={{ color: t.text }}>{selectedPatient.vitals.temp}</b>°F</span>}
                            {selectedPatient.vitals.spo2   && <span style={{ color: t.textMuted }}>SpO₂ <b style={{ color: t.text }}>{selectedPatient.vitals.spo2}</b>%</span>}
                            {selectedPatient.vitals.weight && <span style={{ color: t.textMuted }}>Wt <b style={{ color: t.text }}>{selectedPatient.vitals.weight}</b> kg</span>}
                            {selectedPatient.vitals.height && <span style={{ color: t.textMuted }}>Ht <b style={{ color: t.text }}>{selectedPatient.vitals.height}</b> cm</span>}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : <div style={{ textAlign: 'center', padding: '32px 0', color: t.textMuted, fontSize: 13 }}>Select a patient from the queue</div>
                )}

                {/* ── HISTORY tab ── */}
                {activeRxTab === 'history' && (
                  visitHistory.length ? visitHistory.map((v, idx) => (
                    <div key={idx} style={{
                      borderBottom: idx < visitHistory.length - 1 ? `1px solid ${t.border}` : 'none',
                      paddingBottom: 18, marginBottom: 18, animation: 'fadeSlideIn 0.3s ease forwards',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: t.text }}>{fmtD(v.date)}</span>
                        <span style={{ background: 'rgba(27,171,139,0.1)', border: '1px solid rgba(27,171,139,0.2)', borderRadius: 50, padding: '2px 10px', fontSize: 11, fontWeight: 700, color: TEAL }}>{tkn(v.token)}</span>
                      </div>
                      <div style={{ fontSize: 13, color: t.text, fontWeight: 600, marginBottom: 6 }}>🔍 {v.diagnosis || 'No diagnosis recorded'}</div>
                      {v.medicines?.length > 0 && (
                        <div style={{ fontSize: 12, color: t.textMuted, marginBottom: 6 }}>
                          {v.medicines.map((m, i) => <div key={i} style={{ marginBottom: 2 }}>· {m.name} — {m.freq} × {m.dur}</div>)}
                        </div>
                      )}
                      {v.notes    && <div style={{ fontSize: 12, color: t.textMuted }}>📝 {v.notes}</div>}
                      {v.followup && <div style={{ fontSize: 12, color: TEAL, marginTop: 4 }}>🔄 Follow-up: {v.followup}</div>}
                    </div>
                  )) : <div style={{ textAlign: 'center', padding: '32px 0', color: t.textMuted, fontSize: 13 }}>No previous visits</div>
                )}

                {/* ── PRESCRIPTION tab ── */}
                {activeRxTab === 'rx' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* Diagnosis */}
                    <div>
                      <label style={{ fontSize: 11, color: t.textMuted, fontWeight: 700, letterSpacing: 0.8, display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>Diagnosis</label>
                      <input value={rx.diagnosis} placeholder="e.g. Acute pharyngitis, URTI" style={inSx}
                        onChange={e => setRx(r => ({ ...r, diagnosis: e.target.value }))} />
                    </div>

                    {/* Medicines */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <label style={{ fontSize: 11, color: t.textMuted, fontWeight: 700, letterSpacing: 0.8, textTransform: 'uppercase' }}>Medicines</label>
                        <button type="button" onClick={addMedRow} style={{ background: 'rgba(27,171,139,0.1)', border: '1px solid rgba(27,171,139,0.25)', borderRadius: 8, color: TEAL, fontSize: 11, fontWeight: 700, padding: '4px 12px', cursor: 'pointer', fontFamily: 'inherit' }}>
                          ＋ Add
                        </button>
                      </div>
                      {/* Column headers */}
                      <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 1fr 28px', gap: 8, marginBottom: 6 }}>
                        {['Drug name', 'Frequency', 'Duration', ''].map(h => (
                          <div key={h} style={{ fontSize: 10, fontWeight: 700, color: t.textFaint, letterSpacing: 0.8, textTransform: 'uppercase' }}>{h}</div>
                        ))}
                      </div>
                      {rx.medicines.map((med, idx) => (
                        <MedRow key={idx} index={idx} med={med} onChange={handleMedChange} onRemove={removeMedRow} t={t} />
                      ))}
                    </div>

                    {/* Instructions */}
                    <div>
                      <label style={{ fontSize: 11, color: t.textMuted, fontWeight: 700, letterSpacing: 0.8, display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>Instructions</label>
                      <textarea rows={2} value={rx.notes} placeholder="e.g. Take after food. Rest for 2 days."
                        style={{ ...inSx, resize: 'vertical', fontFamily: 'inherit' }}
                        onChange={e => setRx(r => ({ ...r, notes: e.target.value }))} />
                    </div>

                    {/* Follow-up */}
                    <div>
                      <label style={{ fontSize: 11, color: t.textMuted, fontWeight: 700, letterSpacing: 0.8, display: 'block', marginBottom: 6, textTransform: 'uppercase' }}>Follow-up</label>
                      <input value={rx.followup} placeholder="e.g. After 5 days if no improvement" style={inSx}
                        onChange={e => setRx(r => ({ ...r, followup: e.target.value }))} />
                    </div>

                    {/* Save */}
                    <button type="button" onClick={saveRx} disabled={!selectedId || saving}
                      style={{
                        width: '100%', padding: '14px 0', borderRadius: 12, border: 'none',
                        background: selectedId ? TEAL : t.inputBg,
                        color: selectedId ? '#fff' : t.textMuted,
                        fontWeight: 800, fontSize: 14, cursor: selectedId ? 'pointer' : 'not-allowed',
                        fontFamily: 'inherit', letterSpacing: 0.4, transition: 'all 0.2s',
                      }}
                      onMouseEnter={e => { if (selectedId) e.currentTarget.style.opacity = '0.85'; }}
                      onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
                    >
                      {saving ? 'Saving…' : 'Save prescription'}
                    </button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ── TOAST ── */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 100, animation: 'toastIn 0.3s ease' }}>
          <div style={{
            background: toast.type === 'warn' ? t.toastWarn : t.toastBg,
            border: `1px solid ${toast.type === 'warn' ? 'rgba(239,159,39,0.4)' : 'rgba(27,171,139,0.4)'}`,
            borderRadius: 14, padding: '14px 22px',
            color: toast.type === 'warn' ? '#EF9F27' : TEAL,
            fontSize: 13, fontWeight: 700, backdropFilter: 'blur(16px)',
            display: 'flex', alignItems: 'center', gap: 10,
            boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
          }}>
            <span style={{ fontSize: 18 }}>{toast.type === 'warn' ? '⚠️' : '✓'}</span>
            {toast.msg}
          </div>
        </div>
      )}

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
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        input::placeholder, textarea::placeholder { color: rgba(128,160,148,0.5); }
        textarea { font-family: inherit; }
        select option { background: #172434; color: #fff; }
      `}</style>
    </div>
  );
}