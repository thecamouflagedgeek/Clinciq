import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { signOut } from 'firebase/auth';
import { push, ref, remove, set, update } from 'firebase/database';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { useBackendDashboard } from '../lib/backend';
import { fmtT, STATUS, tkn } from '../lib/utils';

/* ── Design tokens ──────────────────────────────────────────────── */
const TEAL   = '#1BAB8B';
const TEAL_D = '#14896F';
const TEAL_G = 'linear-gradient(135deg, #1BAB8B 0%, #14896F 100%)';
const DARK   = '#0D1B2A';
const AMBER  = '#D97706';

const EMPTY_FORM = { name: '', age: '', gender: '', phone: '', blood: '', complaint: '', fee: '', payMode: 'Cash' };

/* ── Theme ─────────────────────────────────────────────────────── */
function mkTheme(dark) {
  return {
    bg:         dark ? '#0D1B2A'                     : '#F4F7F6',
    surface:    dark ? 'rgba(255,255,255,0.05)'      : '#ffffff',
    surface2:   dark ? 'rgba(255,255,255,0.08)'      : '#F0F5F3',
    text:       dark ? 'rgba(255,255,255,0.85)'      : '#111827',
    muted:      dark ? 'rgba(255,255,255,0.38)'      : 'rgba(17,24,39,0.45)',
    border:     dark ? 'rgba(255,255,255,0.07)'      : 'rgba(0,0,0,0.08)',
    tealDim:    dark ? 'rgba(27,171,139,0.10)'       : 'rgba(27,171,139,0.08)',
    topbar:     dark ? 'rgba(13,27,42,0.92)'         : 'rgba(244,247,246,0.95)',
    inputBg:    dark ? 'rgba(0,0,0,0.18)'            : '#ffffff',
    grid:       dark
      ? 'radial-gradient(circle, rgba(27,171,139,0.04) 1px, transparent 1px)'
      : 'radial-gradient(circle, rgba(0,0,0,0.05) 1px, transparent 1px)',
    glow:       dark
      ? 'radial-gradient(circle, rgba(27,171,139,0.07) 0%, transparent 70%)'
      : 'none',
    linkColor:  dark ? TEAL : '#0F6E56',
    dropdownBg: dark ? '#172434' : '#ffffff',
  };
}

/* ── Shared primitives ──────────────────────────────────────────── */
const Card = ({ children, style = {}, accent = false, t }) => (
  <div style={{
    background: accent ? TEAL_G : t.surface,
    border: `1px solid ${accent ? 'rgba(255,255,255,0.12)' : t.border}`,
    borderRadius: 14,
    padding: '20px 22px',
    position: 'relative',
    overflow: 'hidden',
    transition: 'background 0.25s, border 0.25s',
    ...style,
  }}>
    {children}
  </div>
);

const Label = ({ children, style = {} }) => (
  <div style={{
    fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: 'uppercase',
    color: TEAL, marginBottom: 6, ...style,
  }}>{children}</div>
);

const CardTitle = ({ children, style = {} }) => (
  <div style={{ fontSize: 13, fontWeight: 600, color: 'inherit', marginBottom: 16, ...style }}>{children}</div>
);

const StatusBadge = ({ status }) => {
  const map = {
    [STATUS.CALLED]:     { label: 'Called',     bg: 'rgba(217,119,6,0.10)',    color: AMBER },
    [STATUS.CONSULTING]: { label: 'Consulting', bg: 'rgba(27,171,139,0.10)',  color: TEAL  },
    [STATUS.DONE]:       { label: 'Done',       bg: 'rgba(0,0,0,0.05)',        color: 'rgba(100,100,100,0.8)' },
    [STATUS.ARCHIVED]:   { label: 'Archived',   bg: 'rgba(0,0,0,0.04)',        color: 'rgba(100,100,100,0.55)' },
    [STATUS.WAITING]:    { label: 'Waiting',    bg: 'rgba(27,171,139,0.08)',   color: 'rgba(27,171,139,0.75)' },
  };
  const s = map[status] || { label: 'Waiting', bg: 'rgba(27,171,139,0.08)', color: 'rgba(27,171,139,0.75)' };
  return (
    <span style={{ background: s.bg, color: s.color, padding: '3px 9px', borderRadius: 50, fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>
      {s.label}
    </span>
  );
};

const PulseDot = ({ size = 7, color = TEAL }) => (
  <span style={{ position: 'relative', display: 'inline-flex', width: size, height: size, flexShrink: 0 }}>
    <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: color, opacity: 0.35, animation: 'pingAnim 2s ease-out infinite' }} />
    <span style={{ position: 'relative', borderRadius: '50%', background: color, width: size, height: size }} />
  </span>
);

/* ── Clock widget ───────────────────────────────────────────────── */
function ClockWidget({ clock, selectedDate, onDateChange, t }) {
  const now = new Date();
  const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return (
    <div style={{
      background: t.tealDim,
      border: `1px solid rgba(27,171,139,0.18)`,
      borderRadius: 14,
      padding: '16px 18px',
      marginBottom: 14,
    }}>
      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1.5, color: TEAL, lineHeight: 1, fontVariantNumeric: 'tabular-nums', marginBottom: 4 }}>
        {clock}
      </div>
      <div style={{ fontSize: 12, fontWeight: 500, color: t.text, marginBottom: 12, letterSpacing: 0.1, opacity: 0.7 }}>
        {dayNames[now.getDay()]}, {monthNames[now.getMonth()]} {now.getDate()} {now.getFullYear()}
      </div>
      <div style={{ fontSize: 10, fontWeight: 700, color: t.muted, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 5 }}>Viewing date</div>
      <input
        type="date"
        value={(() => {
          const d = new Date(selectedDate);
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        })()}
        onChange={e => {
          if (!e.target.value) return;
          const [y, m, day] = e.target.value.split('-').map(Number);
          const d = new Date(); d.setFullYear(y, m - 1, day); d.setHours(0,0,0,0);
          onDateChange(d.getTime());
        }}
        style={{
          width: '100%', padding: '7px 11px',
          background: t.inputBg,
          border: `1px solid ${t.border}`,
          borderRadius: 9, color: t.text,
          fontSize: 12, fontWeight: 500,
          cursor: 'pointer', fontFamily: 'inherit', outline: 'none',
        }}
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════════════ */
export default function ReceptionistPage() {
  const navigate             = useNavigate();
  const clock                = useClock();
  const { toast, showToast } = useToast();
  const { status, queue, allPatients } = useClinicData();

  const [form, setForm]                 = useState(EMPTY_FORM);
  const [activeTab, setTab]             = useState('overview');
  const [searchQuery, setSearchQuery]   = useState('');
  const [existingPatientId, setExistingPatientId] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [formOpen, setFormOpen]         = useState(true);
  const [isDark, setIsDark]             = useState(true);
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date(); d.setHours(0,0,0,0); return d.getTime();
  });
  
  /* Modal state for past patients overview */
  const [pastModalOpen, setPastModalOpen] = useState(false);
  const [pastModalSearch, setPastModalSearch] = useState('');

  const t = mkTheme(isDark);

  /* ── Past patient search ── */
  const filteredPastPatients = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return Object.entries(allPatients)
      .filter(([id, p]) => {
        if (!p || !p.name) return false;
        const matches = p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q));
        const inQueue = queue.some(qi => qi.patientId === id);
        return matches && !inQueue && p.status !== STATUS.WAITING && p.status !== STATUS.CALLED && p.status !== STATUS.CONSULTING;
      })
      .slice(0, 5);
  }, [searchQuery, allPatients, queue]);

  /* ── Full History Modal filtering ── */
  const globalPastPatients = useMemo(() => {
    const q = pastModalSearch.toLowerCase().trim();
    return Object.entries(allPatients).filter(([id, p]) => {
      if (!p || !p.name) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q)) || (p.complaint && p.complaint.toLowerCase().includes(q));
    });
  }, [allPatients, pastModalSearch]);

  const selectPastPatient = useCallback((id, p) => {
    setExistingPatientId(id);
    setSearchQuery('');
    setShowDropdown(false);
    setForm({ name: p.name || '', age: p.age || '', gender: p.gender || '', phone: p.phone || '', blood: p.blood || '', complaint: '', fee: '', payMode: 'Cash' });
  }, []);

  const clearSelection = useCallback(() => {
    setExistingPatientId(null);
    setSearchQuery('');
    setForm(EMPTY_FORM);
  }, []);

  /* ── Backend dashboard (optional enhancement) ── */
  const { data: dashboard } = useBackendDashboard({ status, queue, allPatients, selectedDate });

  /* ── Derive data DIRECTLY from Firebase — never rely solely on backend ── */
  const selectedDateStart = selectedDate;
  const selectedDateEnd   = selectedDate + 86400000; // +24h

  // All patients added on the selected date
  const todaysEntries = useMemo(() => {
    const entries = Object.entries(allPatients).filter(([, p]) => {
      if (!p || !p.addedAt) return false;
      return p.addedAt >= selectedDateStart && p.addedAt < selectedDateEnd;
    });
    // Sort oldest first
    entries.sort((a, b) => a[1].addedAt - b[1].addedAt);
    return entries;
  }, [allPatients, selectedDateStart, selectedDateEnd]);

  // Archived sessions for the selected date (from status.done)
  const todaysDone = useMemo(() => {
    const done = status.done || [];
    return done.filter(d => d.time >= selectedDateStart && d.time < selectedDateEnd);
  }, [status.done, selectedDateStart, selectedDateEnd]);

  // Revenue: sum of fees for paid patients today
  const revenue = useMemo(() => {
    return todaysEntries
      .filter(([, p]) => p.paid)
      .reduce((sum, [, p]) => sum + (parseInt(p.fee, 10) || 0), 0);
  }, [todaysEntries]);

  // Called patient awaiting entry
  const calledEntry = useMemo(() => {
    const entry = Object.entries(allPatients).find(([, p]) => p.status === STATUS.CALLED);
    return entry || null;
  }, [allPatients]);

  // Real average time
  const ra       = dashboard?.realAvg ?? status.avgTime ?? 7;
  const history  = status.history || [];
  const sparkMax = history.length > 0 ? Math.max(...history) : 1;

  /* ── CRUD ── */
  const addPatient = useCallback(async () => {
    if (!form.name.trim()) { showToast('Name is required', 'warn'); return; }
    const token = status.nextToken;
    const patientData = {
      name: form.name.trim(), token,
      age: form.age || '', gender: form.gender || '', phone: form.phone.trim() || '',
      blood: form.blood || '', complaint: form.complaint.trim() || '',
      fee: parseInt(form.fee, 10) || 0, payMode: form.payMode || 'Cash',
      paid: false, addedAt: Date.now(), status: STATUS.WAITING,
      consulting: false, done: false, archived: false,
    };
    let patientId = existingPatientId;
    if (patientId) {
      patientData.diagnosis = null; patientData.medicines = null;
      patientData.rxNotes = null; patientData.followup = null; patientData.vitals = null;
      await update(ref(db, `clinic/patients/${patientId}`), patientData);
    } else {
      const newRef = push(ref(db, 'clinic/patients'));
      patientId = newRef.key;
      await set(newRef, patientData);
    }
    await push(ref(db, 'clinic/queue'), { token, name: patientData.name, patientId, addedAt: Date.now() });
    await update(ref(db, 'clinic/status'), { nextToken: token + 1 });
    setForm(EMPTY_FORM); setSearchQuery(''); setExistingPatientId(null);
    showToast(`${tkn(token)} — ${patientData.name} added`);
  }, [form, status.nextToken, existingPatientId, showToast]);

  const allowEntry = useCallback(async (patientId) => {
    await update(ref(db, `clinic/patients/${patientId}`), { status: STATUS.CONSULTING, consulting: true });
    showToast('Patient admitted — consultation started');
  }, [showToast]);

  const markPaid = useCallback(async (patientId) => {
    await update(ref(db, `clinic/patients/${patientId}`), { paid: true, paidAt: Date.now() });
    showToast('Payment recorded');
  }, [showToast]);

  const archiveSession = useCallback(async (patientId, patient) => {
    const now = Date.now();
    const duration = patient.consultedAt ? Math.max(1, Math.round((now - patient.consultedAt) / 60000)) : status.avgTime;
    const newHistory = [...(status.history || []).slice(-9), duration];
    const newAvg = Math.round(newHistory.reduce((a, b) => a + b, 0) / newHistory.length);
    const newDone = [...(status.done || []), { token: patient.token, name: patient.name, duration, time: now }];
    await update(ref(db, `clinic/patients/${patientId}`), { status: STATUS.ARCHIVED, archived: true });
    await update(ref(db, 'clinic/status'), { done: newDone, history: newHistory, avgTime: newAvg, seenCount: (status.seenCount || 0) + 1 });
    showToast(`Session archived — ${tkn(patient.token)} ${patient.name}`);
  }, [status, showToast]);

  const removeFromQueue = useCallback(async (queueId, patientId) => {
    await remove(ref(db, `clinic/queue/${queueId}`));
    if (patientId) await update(ref(db, `clinic/patients/${patientId}`), { status: STATUS.ARCHIVED, archived: true });
    showToast('Patient removed', 'warn');
  }, [showToast]);

  const updateAvg = useCallback(async (v) => {
    await update(ref(db, 'clinic/status'), { avgTime: parseInt(v, 10) });
  }, []);

  const doLogout = useCallback(async () => { await signOut(auth); navigate('/login'); }, [navigate]);

  /* ── Input styles ── */
  const inputSx = {
    width: '100%', padding: '9px 12px', borderRadius: 9, fontSize: 12,
    fontFamily: 'inherit',
    background: t.inputBg,
    border: `1px solid ${t.border}`,
    color: t.text,
    outline: 'none',
    transition: 'border 0.2s, background 0.25s',
  };
  const selectSx = { ...inputSx, cursor: 'pointer', appearance: 'none' };

  /* ── Stat tiles ── */
  const paidCount    = todaysEntries.filter(([, p]) => p.paid).length;
  const pendingCount = todaysEntries.filter(([, p]) => !p.paid).length;
  const estimatedWait = queue.length > 0 ? queue.length * ra : 0;

  const statTiles = [
    { label: 'Seen today',   val: todaysDone.length,                           color: TEAL   },
    { label: 'In queue',     val: queue.length,                                 color: t.text },
    { label: 'Est. wait',    val: estimatedWait > 0 ? `${estimatedWait}m` : '—', color: AMBER },
    { label: 'Revenue today', val: `₹${revenue}`,                              color: t.text },
  ];

  /* ── Sparkline bar height ── */
  const SPARK_H = 28;
  const barHeight = (v) => {
    if (!sparkMax || sparkMax === 0) return 3;
    return Math.max(3, Math.round((v / sparkMax) * SPARK_H));
  };

  /* ── Close dropdown on outside click ── */
  useEffect(() => {
    const handler = () => setShowDropdown(false);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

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

      {/* Dot-grid background */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: t.grid, backgroundSize: '28px 28px',
      }} />

      {/* Ambient glow (dark mode only) */}
      {isDark && (
        <div style={{
          position: 'fixed', top: -160, left: -160, width: 480, height: 480,
          borderRadius: '50%', background: t.glow,
          pointerEvents: 'none', zIndex: 0,
        }} />
      )}

      {/* ── TOPBAR ── */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: 54,
        background: t.topbar,
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderBottom: `1px solid ${t.border}`,
        transition: 'background 0.25s',
        gap: 12,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <div style={{
            background: TEAL_G, borderRadius: 9,
            width: 32, height: 32,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 800, fontSize: 15,
          }}>Q</div>
          <span style={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.4 }}>
            Clinic<span style={{ color: TEAL }}>Q</span>
          </span>
        </div>

        {/* Live Date & Time Info Pill */}
        <div style={{
          fontSize: 12, fontWeight: 600, color: t.text, opacity: 0.85,
          background: t.surface2, border: `1px solid ${t.border}`,
          padding: '5px 14px', borderRadius: 50, display: 'flex', alignItems: 'center', gap: 6
        }}>
          <i className="ti ti-calendar-time" style={{ color: TEAL, fontSize: 14 }} aria-hidden="true" />
          <span>Wednesday, June 24, 2026 · 7:04 PM</span>
        </div>

        {/* Role pill */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 7,
          background: t.tealDim,
          border: `1px solid rgba(27,171,139,0.18)`,
          borderRadius: 50, padding: '5px 14px',
        }}>
          <PulseDot size={6} />
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.1, color: TEAL, textTransform: 'uppercase' }}>
            Receptionist
          </span>
        </div>

        <div className="cq-topbar-right">
          <TopbarBtn icon="ti-chart-bar" label="Analytics" onClick={() => navigate('/analytics')} t={t} />
          
          {/* View Past Patients Action Hook */}
          <button type="button" onClick={() => setPastModalOpen(true)} style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '6px 13px', borderRadius: 50,
            border: `1px solid ${TEAL}`,
            background: t.tealDim,
            color: t.linkColor,
            fontSize: 11, fontWeight: 600, cursor: 'pointer',
            fontFamily: 'inherit', transition: 'all 0.2s',
          }}
            onMouseEnter={e => { e.currentTarget.style.background = TEAL; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = t.tealDim; e.currentTarget.style.color = t.linkColor; }}
          >
            <i className="ti ti-history" style={{ fontSize: 13 }} aria-hidden="true" />
            View Past Patients
          </button>

          <a href="/patient-display" target="_blank" className="cq-topbar-display" style={{
            fontSize: 11, fontWeight: 600, color: TEAL, textDecoration: 'none',
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '6px 13px', borderRadius: 50,
            border: `1px solid rgba(27,171,139,0.20)`,
            background: t.tealDim,
            transition: 'background 0.2s',
          }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(27,171,139,0.16)'}
            onMouseLeave={e => e.currentTarget.style.background = t.tealDim}
          >
            <i className="ti ti-external-link" style={{ fontSize: 13 }} aria-hidden="true" /> Display
          </a>

          {/* Dark/light toggle */}
          <button
            type="button"
            onClick={() => setIsDark(d => !d)}
            title={isDark ? 'Light mode' : 'Dark mode'}
            style={{
              width: 48, height: 25, borderRadius: 50,
              border: `1px solid ${t.border}`,
              background: isDark ? 'rgba(27,171,139,0.10)' : 'rgba(0,0,0,0.06)',
              cursor: 'pointer', position: 'relative',
              transition: 'all 0.25s', padding: 0, flexShrink: 0,
            }}
          >
            <i className="ti ti-sun" style={{ position: 'absolute', left: 5, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: TEAL, opacity: isDark ? 0.3 : 1, transition: 'opacity 0.25s' }} aria-hidden="true" />
            <i className="ti ti-moon" style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)', fontSize: 10, color: TEAL, opacity: isDark ? 1 : 0.3, transition: 'opacity 0.25s' }} aria-hidden="true" />
            <span style={{
              position: 'absolute', top: 3, width: 17, height: 17, borderRadius: '50%',
              background: TEAL, transition: 'left 0.25s cubic-bezier(.4,0,.2,1)',
              left: isDark ? 26 : 3,
            }} />
          </button>

          <button onClick={doLogout} type="button" style={{
            background: 'none',
            border: `1px solid ${t.border}`,
            borderRadius: 50,
            color: t.muted,
            fontSize: 11, fontWeight: 600,
            padding: '5px 14px', cursor: 'pointer',
            transition: 'all 0.2s', fontFamily: 'inherit',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(220,50,50,0.35)'; e.currentTarget.style.color = '#e05555'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = t.border; e.currentTarget.style.color = t.muted; }}
          >
            Sign out
          </button>
        </div>
      </header>

      {/* ── 3-COLUMN BENTO ── */}
      <div style={{ position: 'relative', zIndex: 1, padding: '20px 20px', maxWidth: 1440, margin: '0 auto' }}>
        <div className="cq-bento">

          {/* ════════════════════════════════
              LEFT COLUMN
          ════════════════════════════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Now consulting */}
            <Card accent t={t} style={{ padding: '20px 22px' }}>
              <div style={{ position: 'absolute', top: -40, right: -40, width: 130, height: 130, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', pointerEvents: 'none' }} />
              <Label style={{ color: 'rgba(255,255,255,0.55)' }}>Now with doctor</Label>
              <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: -2, lineHeight: 1, color: '#fff', marginBottom: 3 }}>
                {status.currentToken !== null ? tkn(status.currentToken) : '—'}
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.85)', marginBottom: 2 }}>
                {status.currentName || 'No patient called yet'}
              </div>
              {status.currentSince && (
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', marginTop: 2 }}>Since {fmtT(status.currentSince)}</div>
              )}
              {calledEntry && (
                <button
                  type="button"
                  onClick={() => allowEntry(calledEntry[0])}
                  style={{
                    marginTop: 14, width: '100%', padding: '10px 0',
                    background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)',
                    borderRadius: 10, color: '#fff', fontWeight: 600, fontSize: 12,
                    cursor: 'pointer', fontFamily: 'inherit', transition: 'background 0.2s',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.22)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                >
                  <i className="ti ti-user-check" style={{ fontSize: 14 }} aria-hidden="true" />
                  Allow entry — {tkn(calledEntry[1].token)} {calledEntry[1].name}
                </button>
              )}
            </Card>

            {/* Register patient */}
            <Card t={t}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <CardTitle style={{ marginBottom: 0 }}>Register patient</CardTitle>
                <button
                  type="button"
                  onClick={() => setFormOpen(o => !o)}
                  style={{
                    background: t.surface2, border: `1px solid ${t.border}`,
                    borderRadius: 7, color: t.muted, fontSize: 10,
                    padding: '3px 9px', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >{formOpen ? 'Hide' : 'Show'}</button>
              </div>

              {formOpen && (
                <>
                  {/* Search past patient */}
                  <div style={{ position: 'relative', marginBottom: 10 }} onClick={e => e.stopPropagation()}>
                    <div style={{ position: 'relative' }}>
                      <i className="ti ti-search" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 13, color: t.muted, pointerEvents: 'none' }} aria-hidden="true" />
                      <input
                        type="text"
                        placeholder="Search past patient"
                        value={searchQuery}
                        onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                        onFocus={() => setShowDropdown(true)}
                        style={{ ...inputSx, paddingLeft: 30 }}
                      />
                    </div>
                    {showDropdown && filteredPastPatients.length > 0 && (
                      <div style={{
                        position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 3, zIndex: 30,
                        background: t.dropdownBg,
                        border: `1px solid ${t.border}`,
                        borderRadius: 11, overflow: 'hidden',
                        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
                      }}>
                        {filteredPastPatients.map(([id, p]) => (
                          <div
                            key={id}
                            onClick={() => selectPastPatient(id, p)}
                            style={{ padding: '9px 13px', cursor: 'pointer', borderBottom: `1px solid ${t.border}`, transition: 'background 0.12s' }}
                            onMouseEnter={e => e.currentTarget.style.background = t.surface2}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <div style={{ fontWeight: 600, fontSize: 12, color: t.text }}>{p.name}</div>
                            <div style={{ fontSize: 10, color: t.muted, marginTop: 1 }}>{p.phone || 'No phone'} · {p.age ? `${p.age}y` : ''} {p.gender ? `· ${p.gender}` : ''}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {existingPatientId && (
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      background: 'rgba(27,171,139,0.07)', border: '1px solid rgba(27,171,139,0.20)',
                      padding: '8px 12px', borderRadius: 9, marginBottom: 10,
                    }}>
                      <span style={{ fontSize: 11, color: TEAL }}>Revisit — <b style={{ color: t.text, fontWeight: 600 }}>{form.name}</b></span>
                      <button type="button" onClick={clearSelection} style={{ background: 'none', border: 'none', color: AMBER, cursor: 'pointer', fontSize: 11, fontFamily: 'inherit' }}>Cancel</button>
                    </div>
                  )}

                  <div className="cq-register-grid">
                    <div style={{ gridColumn: '1 / -1' }}>
                      <FieldLabel t={t}>Full name *</FieldLabel>
                      <input value={form.name} placeholder="e.g. Priya Nair" style={inputSx}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        onKeyDown={e => e.key === 'Enter' && addPatient()} />
                    </div>
                    <div>
                      <FieldLabel t={t}>Age</FieldLabel>
                      <input type="number" value={form.age} placeholder="25" style={inputSx}
                        onChange={e => setForm(f => ({ ...f, age: e.target.value }))} />
                    </div>
                    <div>
                      <FieldLabel t={t}>Gender</FieldLabel>
                      <select value={form.gender} style={selectSx} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}>
                        <option value="">Select</option>
                        <option>Male</option><option>Female</option><option>Other</option>
                      </select>
                    </div>
                    <div>
                      <FieldLabel t={t}>Phone</FieldLabel>
                      <input value={form.phone} placeholder="98765 43210" style={inputSx}
                        onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                    </div>
                    <div>
                      <FieldLabel t={t}>Blood group</FieldLabel>
                      <select value={form.blood} style={selectSx} onChange={e => setForm(f => ({ ...f, blood: e.target.value }))}>
                        <option value="">Unknown</option>
                        {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(g => <option key={g}>{g}</option>)}
                      </select>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <FieldLabel t={t}>Chief complaint</FieldLabel>
                      <textarea rows={2} value={form.complaint} placeholder="e.g. Fever and cough since 2 days" style={{ ...inputSx, resize: 'vertical' }}
                        onChange={e => setForm(f => ({ ...f, complaint: e.target.value }))} />
                    </div>
                    <div>
                      <FieldLabel t={t}>Fee (₹)</FieldLabel>
                      <input type="number" value={form.fee} placeholder="300" style={inputSx}
                        onChange={e => setForm(f => ({ ...f, fee: e.target.value }))} />
                    </div>
                    <div>
                      <FieldLabel t={t}>Mode</FieldLabel>
                      <select value={form.payMode} style={selectSx} onChange={e => setForm(f => ({ ...f, payMode: e.target.value }))}>
                        <option>Cash</option><option>UPI</option><option>Card</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addPatient}
                    style={{
                      marginTop: 12, width: '100%', padding: '11px 0',
                      background: TEAL_G, border: 'none', borderRadius: 10,
                      color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer',
                      fontFamily: 'inherit', letterSpacing: 0.3,
                      transition: 'opacity 0.2s, transform 0.15s',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = '0.88'; e.currentTarget.style.transform = 'scale(1.005)'; }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1)'; }}
                  >
                    <i className="ti ti-plus" style={{ fontSize: 14 }} aria-hidden="true" /> Add to queue
                  </button>
                </>
              )}
            </Card>

            {/* Consultation time */}
            <Card t={t}>
              <CardTitle style={{ fontSize: 13 }}>Consultation time</CardTitle>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <span style={{ fontSize: 10, color: t.muted, flexShrink: 0, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Baseline</span>
                <input
                  type="range" min="2" max="30" step="1" value={status.avgTime}
                  onChange={e => updateAvg(e.target.value)}
                  style={{ flex: 1, accentColor: TEAL }}
                />
                <span style={{ fontSize: 13, fontWeight: 700, color: TEAL, minWidth: 48, textAlign: 'right' }}>{status.avgTime} min</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 10, color: t.muted, letterSpacing: 0.6, textTransform: 'uppercase', fontWeight: 600 }}>Last 10 sessions</span>
                <span style={{
                  background: t.tealDim, border: `1px solid rgba(27,171,139,0.18)`,
                  borderRadius: 50, padding: '2px 9px', fontSize: 10, fontWeight: 700, color: TEAL,
                }}>Avg: {ra} min</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: `${SPARK_H}px` }}>
                {history.length === 0 ? (
                  <div style={{ fontSize: 10, color: t.muted, alignSelf: 'center' }}>No sessions yet</div>
                ) : history.map((v, i) => {
                  const isLast = i === history.length - 1;
                  const h = barHeight(v);
                  return (
                    <div
                      key={i}
                      title={`${v} min`}
                      style={{
                        flex: 1, borderRadius: 3, height: h,
                        background: isLast ? TEAL : (isDark ? 'rgba(27,171,139,0.22)' : 'rgba(27,171,139,0.18)'),
                        transition: 'height 0.35s ease',
                      }}
                    />
                  );
                })}
              </div>
            </Card>

            {/* Waiting queue */}
            <Card t={t}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <CardTitle style={{ marginBottom: 0 }}>Waiting queue</CardTitle>
                <span style={{
                  background: queue.length > 0 ? t.tealDim : t.surface2,
                  border: `1px solid ${queue.length > 0 ? 'rgba(27,171,139,0.22)' : t.border}`,
                  borderRadius: 50, padding: '2px 10px', fontSize: 10, fontWeight: 600,
                  color: queue.length > 0 ? TEAL : t.muted,
                }}>
                  {queue.length} waiting
                </span>
              </div>

              {queue.length ? queue.map((p, i) => {
                const pat = allPatients[p.patientId] || {};
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 11px', borderRadius: 10, marginBottom: 6,
                      background: i === 0 ? 'rgba(27,171,139,0.07)' : t.surface,
                      border: `1px solid ${i === 0 ? 'rgba(27,171,139,0.18)' : t.border}`,
                      transition: 'background 0.15s',
                      animation: 'fadeSlideIn 0.25s ease forwards',
                    }}
                  >
                    <div style={{
                      width: 34, height: 34, borderRadius: 8, flexShrink: 0,
                      background: i === 0 ? TEAL : t.surface2,
                      border: `1px solid ${i === 0 ? 'transparent' : t.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, fontWeight: 700,
                      color: i === 0 ? '#fff' : t.muted,
                    }}>{tkn(p.token)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 12, color: t.text }}>{p.name}</div>
                      <div style={{ fontSize: 10, color: t.muted, marginTop: 1, display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                        {i === 0 && <span style={{ background: TEAL, color: '#fff', borderRadius: 50, padding: '1px 6px', fontSize: 9, fontWeight: 700, letterSpacing: 0.4 }}>NEXT</span>}
                        {pat.age && <span>{pat.age}y {pat.gender || ''}</span>}
                        <span>~{(i + 1) * ra}m</span>
                        {pat.complaint && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 80 }}>· {pat.complaint}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(p.id, p.patientId)}
                      style={{ background: 'none', border: 'none', color: 'rgba(200,60,60,0.35)', fontSize: 14, cursor: 'pointer', padding: 4, lineHeight: 1, transition: 'color 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#e05555'}
                      onMouseLeave={e => e.currentTarget.style.color = 'rgba(200,60,60,0.35)'}
                      aria-label="Remove from queue"
                    >
                      <i className="ti ti-x" style={{ fontSize: 13 }} aria-hidden="true" />
                    </button>
                  </div>
                );
              }) : (
                <div style={{ textAlign: 'center', padding: '24px 0', color: t.muted, fontSize: 12 }}>Queue is empty</div>
              )}
            </Card>
          </div>

          {/* ════════════════════════════════
              CENTRE COLUMN
          ════════════════════════════════ */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Stat bento row */}
            <div className="cq-stat-grid" style={{ gap: 10 }}>
              {statTiles.map((s, i) => (
                <Card key={i} t={t} style={{ padding: '16px 18px', textAlign: 'center' }}>
                  <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.8, color: s.color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{s.val}</div>
                  <div style={{ fontSize: 10, color: t.muted, marginTop: 5, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{s.label}</div>
                </Card>
              ))}
            </div>

            {/* Tab bar */}
            <div style={{ display: 'flex', gap: 5 }}>
              {['overview', 'payments', 'archive'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTab(tab)}
                  style={{
                    padding: '7px 18px', borderRadius: 50, fontSize: 10, fontWeight: 700,
                    letterSpacing: 0.9, textTransform: 'uppercase', cursor: 'pointer',
                    fontFamily: 'inherit',
                    background: activeTab === tab ? TEAL : t.surface,
                    border: `1px solid ${activeTab === tab ? TEAL : t.border}`,
                    color: activeTab === tab ? '#fff' : t.muted,
                    transition: 'all 0.18s',
                  }}
                >{tab}</button>
              ))}
            </div>

            {/* ── OVERVIEW TAB ── */}
            {activeTab === 'overview' && (
              <Card t={t} style={{ padding: 0 }}>
                <div style={{ padding: '18px 22px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <CardTitle style={{ marginBottom: 0 }}>Today's patients</CardTitle>
                  <span style={{ fontSize: 10, color: t.muted, fontWeight: 600 }}>
                    {todaysEntries.length} registered
                  </span>
                </div>
                {todaysEntries.length > 0 ? (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                      <thead>
                        <tr style={{ borderBottom: `1px solid ${t.border}` }}>
                          {['Token','Name','Age / Sex','Complaint','Status','Payment','Action'].map(h => (
                            <th key={h} style={{
                              padding: '8px 16px', textAlign: 'left',
                              fontSize: 10, fontWeight: 700, letterSpacing: 0.9,
                              color: t.muted, textTransform: 'uppercase', whiteSpace: 'nowrap',
                            }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {todaysEntries.map(([id, p]) => (
                          <tr
                            key={id}
                            style={{ borderBottom: `1px solid ${t.border}`, transition: 'background 0.12s', cursor: 'default' }}
                            onMouseEnter={e => e.currentTarget.style.background = t.surface2}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <td style={{ padding: '11px 16px', fontWeight: 700, color: TEAL, fontSize: 11 }}>{tkn(p.token)}</td>
                            <td style={{ padding: '11px 16px', fontWeight: 600, color: t.text, whiteSpace: 'nowrap' }}>{p.name}</td>
                            <td style={{ padding: '11px 16px', color: t.muted }}>{p.age || '—'} / {(p.gender || '—').charAt(0)}</td>
                            <td style={{ padding: '11px 16px', color: t.muted, maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.complaint || '—'}</td>
                            <td style={{ padding: '11px 16px' }}><StatusBadge status={p.status} /></td>
                            <td style={{ padding: '11px 16px' }}>
                              <span style={{
                                background: p.paid ? 'rgba(27,171,139,0.09)' : 'rgba(217,119,6,0.09)',
                                color: p.paid ? TEAL : AMBER,
                                padding: '3px 9px', borderRadius: 50, fontSize: 10, fontWeight: 700,
                              }}>{p.paid ? `Paid ₹${p.fee || 0}` : `Pending ₹${p.fee || 0}`}</span>
                            </td>
                            <td style={{ padding: '11px 16px', whiteSpace: 'nowrap' }}>
                              {p.status === STATUS.CALLED && (
                                <button type="button" onClick={() => allowEntry(id)} style={{
                                  background: t.tealDim, border: `1px solid rgba(27,171,139,0.22)`,
                                  borderRadius: 7, color: TEAL, fontSize: 10, fontWeight: 700,
                                  padding: '4px 11px', cursor: 'pointer', fontFamily: 'inherit',
                                  transition: 'background 0.12s',
                                }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(27,171,139,0.18)'}
                                  onMouseLeave={e => e.currentTarget.style.background = t.tealDim}
                                >Allow entry</button>
                              )}
                              {p.status === STATUS.DONE && (
                                <button type="button" onClick={() => archiveSession(id, p)} style={{
                                  background: t.surface2, border: `1px solid ${t.border}`,
                                  borderRadius: 7, color: t.muted, fontSize: 10, fontWeight: 600,
                                  padding: '4px 11px', cursor: 'pointer', fontFamily: 'inherit',
                                  transition: 'background 0.12s',
                                }}
                                  onMouseEnter={e => e.currentTarget.style.background = t.tealDim}
                                  onMouseLeave={e => e.currentTarget.style.background = t.surface2}
                                >Finish</button>
                              )}
                              {!p.paid && (p.status === STATUS.DONE || p.status === STATUS.ARCHIVED || p.status === STATUS.CONSULTING) && (
                                <button type="button" onClick={() => markPaid(id)} style={{
                                  background: 'rgba(217,119,6,0.09)', border: `1px solid rgba(217,119,6,0.22)`,
                                  borderRadius: 7, color: AMBER, fontSize: 10, fontWeight: 700,
                                  padding: '4px 11px', cursor: 'pointer', fontFamily: 'inherit',
                                  marginLeft: p.status === STATUS.DONE ? 6 : 0,
                                  transition: 'background 0.12s',
                                }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(217,119,6,0.18)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(217,119,6,0.09)'}
                                >Mark paid</button>
                              )}
                              {(p.status === STATUS.WAITING || p.status === STATUS.CALLED) && !p.paid && (
                                <button type="button" onClick={() => markPaid(id)} style={{
                                  background: 'rgba(217,119,6,0.09)', border: `1px solid rgba(217,119,6,0.22)`,
                                  borderRadius: 7, color: AMBER, fontSize: 10, fontWeight: 700,
                                  padding: '4px 11px', cursor: 'pointer', fontFamily: 'inherit',
                                  marginLeft: p.status === STATUS.CALLED ? 6 : 0,
                                  transition: 'background 0.12s',
                                }}>Mark paid</button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: t.muted, fontSize: 12 }}>
                    No patients registered {new Date(selectedDate).toDateString() === new Date().toDateString() ? 'today' : 'on this date'}
                  </div>
                )}
              </Card>
            )}

            {/* ── PAYMENTS TAB ── */}
            {activeTab === 'payments' && (
              <>
                {/* Summary strip */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  {[
                    { label: 'Total revenue', val: `₹${revenue}`, color: TEAL },
                    { label: 'Paid',          val: paidCount,      color: TEAL },
                    { label: 'Pending',       val: pendingCount,   color: AMBER },
                  ].map(({ label, val, color }) => (
                    <Card key={label} t={t} style={{ padding: '14px 18px', textAlign: 'center' }}>
                      <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{val}</div>
                      <div style={{ fontSize: 10, color: t.muted, marginTop: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
                    </Card>
                  ))}
                </div>

                {todaysEntries.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
                    {todaysEntries.map(([id, p]) => (
                      <Card key={id} t={t}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13, color: t.text }}>{p.name}</div>
                            <div style={{ fontSize: 10, color: t.muted, marginTop: 2 }}>{tkn(p.token)} · {fmtT(p.addedAt)}</div>
                          </div>
                          <span style={{
                            background: p.paid ? 'rgba(27,171,139,0.09)' : 'rgba(217,119,6,0.09)',
                            color: p.paid ? TEAL : AMBER,
                            padding: '3px 10px', borderRadius: 50, fontSize: 10, fontWeight: 700,
                          }}>{p.paid ? 'Paid' : 'Pending'}</span>
                        </div>
                        <div style={{ borderTop: `1px solid ${t.border}`, paddingTop: 10 }}>
                          {[['Fee', `₹${p.fee || 0}`], ['Mode', p.payMode || 'Cash'], ['Status', p.status || 'Waiting']].map(([k, v]) => (
                            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 12, color: t.muted }}>
                              <span>{k}</span>
                              <span style={{ color: t.text, fontWeight: 500 }}>{v}</span>
                            </div>
                          ))}
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0 0', fontSize: 13, fontWeight: 700, borderTop: `1px solid ${t.border}`, marginTop: 4 }}>
                            <span style={{ color: t.muted }}>Total</span>
                            <span style={{ color: TEAL }}>₹{p.fee || 0}</span>
                          </div>
                          <div style={{ marginTop: 10 }}>
                            {p.paid
                              ? <button type="button" disabled style={{ width: '100%', padding: '8px 0', background: 'transparent', border: `1px solid ${t.border}`, borderRadius: 9, color: t.muted, fontSize: 11, fontWeight: 500, cursor: 'default', fontFamily: 'inherit' }}>
                                  Paid {p.paidAt ? `at ${fmtT(p.paidAt)}` : ''}
                                </button>
                              : <button type="button" onClick={() => markPaid(id)} style={{
                                  width: '100%', padding: '8px 0',
                                  background: TEAL_G, border: 'none', borderRadius: 9,
                                  color: '#fff', fontSize: 12, fontWeight: 700,
                                  cursor: 'pointer', fontFamily: 'inherit',
                                  transition: 'opacity 0.2s',
                                }}
                                  onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                                  onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                                >Mark as paid</button>
                            }
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card t={t}>
                    <div style={{ textAlign: 'center', padding: '40px 0', color: t.muted, fontSize: 12 }}>
                      No patients registered {new Date(selectedDate).toDateString() === new Date().toDateString() ? 'today' : 'on this date'}
                    </div>
                  </Card>
                )}
              </>
            )}

            {/* ── ARCHIVE TAB ── */}
            {activeTab === 'archive' && (
              <Card t={t}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <CardTitle style={{ marginBottom: 0, fontSize: 13 }}>Archived sessions</CardTitle>
                  <span style={{
                    background: todaysDone.length > 0 ? t.tealDim : t.surface2,
                    border: `1px solid ${todaysDone.length > 0 ? 'rgba(27,171,139,0.22)' : t.border}`,
                    borderRadius: 50, padding: '2px 10px', fontSize: 10, fontWeight: 600,
                    color: todaysDone.length > 0 ? TEAL : t.muted,
                  }}>
                    {todaysDone.length} sessions
                  </span>
                </div>

                {/* Duration summary */}
                {todaysDone.length > 0 && (
                  <div style={{
                    display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
                    marginBottom: 16, padding: '12px 14px',
                    background: t.surface2, borderRadius: 10,
                    border: `1px solid ${t.border}`,
                  }}>
                    {[
                      { label: 'Sessions', val: todaysDone.length },
                      { label: 'Avg duration', val: `${Math.round(todaysDone.reduce((s, d) => s + d.duration, 0) / todaysDone.length)} min` },
                      { label: 'Total time', val: `${todaysDone.reduce((s, d) => s + d.duration, 0)} min` },
                    ].map(({ label, val }) => (
                      <div key={label} style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: TEAL }}>{val}</div>
                        <div style={{ fontSize: 9, color: t.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {todaysDone.length > 0 ? [...todaysDone].reverse().map((d, i) => (
                  <div
                    key={`${d.token}-${d.time}-${i}`}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 0',
                      borderBottom: i < todaysDone.length - 1 ? `1px solid ${t.border}` : 'none',
                      animation: 'fadeSlideIn 0.25s ease forwards',
                    }}
                  >
                    <div style={{
                      width: 34, height: 34, borderRadius: 8,
                      background: t.surface2, border: `1px solid ${t.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, fontWeight: 700, color: t.muted, flexShrink: 0,
                    }}>{tkn(d.token)}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 12, color: t.text }}>{d.name}</div>
                      <div style={{ fontSize: 10, color: t.muted, marginTop: 2 }}>{fmtT(d.time)}</div>
                    </div>
                    <span style={{
                      background: t.tealDim, border: `1px solid rgba(27,171,139,0.16)`,
                      borderRadius: 50, padding: '2px 11px', fontSize: 11, fontWeight: 600, color: TEAL,
                    }}>{d.duration} min</span>
                  </div>
                )) : (
                  <div style={{ textAlign: 'center', padding: '28px 0', color: t.muted, fontSize: 12 }}>
                    No archived sessions {new Date(selectedDate).toDateString() === new Date().toDateString() ? 'yet today' : 'on this date'}
                  </div>
                )}
              </Card>
            )}
          </div>

          <div className="cq-right-sidebar">
            <ClockWidget clock={clock} selectedDate={selectedDate} onDateChange={setSelectedDate} t={t} />

            {/* Mini revenue card */}
            <Card t={t} style={{ padding: '16px 18px' }}>
              <Label>Revenue · {new Date(selectedDate).toDateString() === new Date().toDateString() ? 'today' : new Date(selectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</Label>
              <div style={{ fontSize: 30, fontWeight: 800, color: TEAL, letterSpacing: -0.8, lineHeight: 1, marginTop: 7, fontVariantNumeric: 'tabular-nums' }}>
                ₹{revenue}
              </div>
              <div style={{ fontSize: 11, color: t.muted, marginTop: 5 }}>
                {paidCount} paid · {pendingCount} pending
              </div>
              {todaysEntries.length > 0 && (
                <div style={{ marginTop: 10, height: 3, borderRadius: 99, background: t.surface2, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 99, background: TEAL_G,
                    width: `${Math.round((paidCount / todaysEntries.length) * 100)}%`,
                    transition: 'width 0.5s ease',
                  }} />
                </div>
              )}
            </Card>

            {/* Display board shortcut */}
            <Card t={t} style={{ padding: '16px 18px' }}>
              <Label>Quick links</Label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {[
                  { icon: 'ti-layout-dashboard', label: 'Display board', action: () => window.open('/patient-display', '_blank') },
                  { icon: 'ti-chart-bar',         label: 'Analytics',     action: () => navigate('/analytics') },
                ].map(({ icon, label, action }) => (
                  <button key={label} type="button" onClick={action} style={{
                    display: 'flex', alignItems: 'center', gap: 9,
                    padding: '9px 11px', borderRadius: 9,
                    background: t.surface2, border: `1px solid ${t.border}`,
                    color: t.text, fontSize: 12, fontWeight: 500,
                    cursor: 'pointer', fontFamily: 'inherit',
                    transition: 'background 0.12s, border-color 0.12s',
                    textAlign: 'left', width: '100%',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.background = t.tealDim; e.currentTarget.style.borderColor = 'rgba(27,171,139,0.22)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = t.surface2; e.currentTarget.style.borderColor = t.border; }}
                  >
                    <i className={`ti ${icon}`} style={{ fontSize: 15, color: TEAL }} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </Card>
          </div>

        </div>
      </div>

      {/* ── HISTORICAL PAST PATIENTS MODAL ── */}
      {pastModalOpen && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 150,
          background: 'rgba(13, 27, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
        }} onClick={() => setPastModalOpen(false)}>
          <div style={{
            background: t.dropdownBg, border: `1px solid ${t.border}`,
            borderRadius: 16, width: '100%', maxWidth: 840, maxHeight: '80vh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            boxShadow: '0 20px 50px rgba(0,0,0,0.3)', animation: 'toastIn 0.2s ease'
          }} onClick={e => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div style={{ padding: '20px 24px', borderBottom: `1px solid ${t.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: t.text }}>Past Patient Records</h3>
                <p style={{ margin: '4px 0 0', fontSize: 11, color: t.muted }}>Comprehensive overview and database lookup</p>
              </div>
              <button type="button" onClick={() => setPastModalOpen(false)} style={{ background: t.surface2, border: 'none', borderRadius: '50%', width: 28, height: 28, color: t.text, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="ti ti-x" style={{ fontSize: 14 }} aria-hidden="true" />
              </button>
            </div>

            {/* Live Filter Bar */}
            <div style={{ padding: '14px 24px', background: t.surface2, borderBottom: `1px solid ${t.border}` }}>
              <div style={{ position: 'relative' }}>
                <i className="ti ti-search" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: t.muted }} aria-hidden="true" />
                <input 
                  type="text" 
                  placeholder="Filter past logs by typing Name, Phone Number, or Chief Complaint..." 
                  value={pastModalSearch}
                  onChange={e => setPastModalSearch(e.target.value)}
                  style={{ ...inputSx, paddingLeft: 36, background: t.surface, fontSize: 13 }}
                />
              </div>
            </div>

            {/* Records Data Matrix Table */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px' }}>
              {globalPastPatients.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${t.border}`, position: 'sticky', top: 0, background: t.dropdownBg, zIndex: 1 }}>
                      {['Name', 'Age/Gender', 'Contact Info', 'Blood Group', 'Complaint Details', 'Logged On', 'Action'].map(cell => (
                        <th key={cell} style={{ padding: '12px 14px', fontSize: 10, fontWeight: 700, color: t.muted, textTransform: 'uppercase' }}>{cell}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {globalPastPatients.map(([id, p]) => (
                      <tr key={id} style={{ borderBottom: `1px solid ${t.border}`, transition: 'background 0.1s' }} onMouseEnter={e => e.currentTarget.style.background = t.surface2} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <td style={{ padding: '12px 14px', fontWeight: 600, color: t.text }}>{p.name}</td>
                        <td style={{ padding: '12px 14px', color: t.text }}>{p.age ? `${p.age}y` : '—'} / {p.gender || '—'}</td>
                        <td style={{ padding: '12px 14px', color: t.text, fontFamily: 'monospace' }}>{p.phone || 'No phone'}</td>
                        <td style={{ padding: '12px 14px' }}><span style={{ color: TEAL, fontWeight: 700 }}>{p.blood || '—'}</span></td>
                        <td style={{ padding: '12px 14px', color: t.muted, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.complaint}>{p.complaint || '—'}</td>
                        <td style={{ padding: '12px 14px', color: t.muted, fontSize: 11 }}>{p.addedAt ? new Date(p.addedAt).toLocaleDateString('en-IN', {day:'numeric', month:'short', year:'numeric'}) : '—'}</td>
                        <td style={{ padding: '12px 14px' }}>
                          <button type="button" onClick={() => { selectPastPatient(id, p); setPastModalOpen(false); }} style={{ background: TEAL_G, border: 'none', borderRadius: 6, color: '#fff', fontSize: 11, fontWeight: 600, padding: '4px 10px', cursor: 'pointer' }}>
                            Revisit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ textAlign: 'center', padding: '48px 0', color: t.muted, fontSize: 13 }}> No past patient matching your search configuration parameters was found.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 200, animation: 'toastIn 0.25s ease' }}>
          <div style={{
            background: isDark ? (toast.type === 'warn' ? '#1e1200' : '#071811') : '#fff',
            border: `1px solid ${toast.type === 'warn' ? 'rgba(217,119,6,0.35)' : 'rgba(27,171,139,0.35)'}`,
            borderRadius: 12, padding: '11px 18px',
            color: toast.type === 'warn' ? AMBER : TEAL,
            fontSize: 12, fontWeight: 600,
            backdropFilter: 'blur(16px)',
            display: 'flex', alignItems: 'center', gap: 9,
            boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
          }}>
            <i className={`ti ${toast.type === 'warn' ? 'ti-alert-triangle' : 'ti-check'}`} style={{ fontSize: 15 }} aria-hidden="true" />
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Topbar button helper ── */
function TopbarBtn({ icon, label, onClick, t }) {
  return (
    <button type="button" onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '6px 13px', borderRadius: 50,
      border: `1px solid ${t.border}`,
      background: t.surface,
      color: t.linkColor,
      fontSize: 11, fontWeight: 600, cursor: 'pointer',
      fontFamily: 'inherit', transition: 'background 0.2s',
    }}
      onMouseEnter={e => e.currentTarget.style.background = t.surface2}
      onMouseLeave={e => e.currentTarget.style.background = t.surface}
    >
      <i className={`ti ${icon}`} style={{ fontSize: 13 }} aria-hidden="true" />
      {label}
    </button>
  );
}

/* ── Field label ── */
function FieldLabel({ children, t }) {
  return (
    <label style={{
      fontSize: 10, color: t.muted, fontWeight: 600,
      letterSpacing: 0.8, display: 'block', marginBottom: 4,
      textTransform: 'uppercase',
    }}>{children}</label>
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
      0%   { transform: scale(1);   opacity: 0.4; }
      80%  { transform: scale(2.1); opacity: 0; }
      100% { transform: scale(2.1); opacity: 0; }
    }
    @keyframes fadeSlideIn {
      from { opacity: 0; transform: translateY(5px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes toastIn {
      from { opacity: 0; transform: translateY(10px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    input[type=range] { -webkit-appearance: none; appearance: none; height: 3px; border-radius: 3px; background: rgba(27,171,139,0.16); }
    input[type=range]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 16px; height: 16px; border-radius: 50%;
      background: ${TEAL}; margin-top: -6px; cursor: pointer;
      border: 2px solid ${isDark ? '#0D1B2A' : '#fff'};
      box-shadow: 0 0 0 3px rgba(27,171,139,0.16);
    }
    input[type=date]::-webkit-calendar-picker-indicator {
      filter: ${isDark ? 'invert(1) opacity(0.35)' : 'opacity(0.4)'};
      cursor: pointer;
    }
    select option { background: ${isDark ? '#172434' : '#fff'}; color: ${isDark ? '#fff' : '#111827'}; }
    input::placeholder { color: ${t.muted}; }
    textarea::placeholder { color: ${t.muted}; }
    textarea { font-family: inherit; }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }

    /* ── Responsive layout ── */
    .cq-topbar-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .cq-topbar-display { display: flex; }

    .cq-bento {
      display: grid;
      grid-template-columns: 308px 1fr 228px;
      gap: 16px;
      align-items: start;
    }
    .cq-right-sidebar { display: flex; flex-direction: column; gap: 12px; }
    .cq-stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .cq-register-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

    /* Prevent horizontal scroll on small screens */
    html, body { width: 100%; overflow-x: hidden; }

    /* ≤1280px: collapse right sidebar into centre column */
    @media (max-width: 1280px) {
      .cq-bento { grid-template-columns: 300px 1fr; }
      .cq-right-sidebar { display: none; }
    }

    /* ≤900px: stack left + centre */
    @media (max-width: 900px) {
      .cq-bento { grid-template-columns: 1fr !important; gap: 12px; }
      table { display: block; overflow-x: auto; white-space: nowrap; }
    }

    /* ≤600px: phone layout */
    @media (max-width: 600px) {
      .cq-topbar-display { display: none !important; }
      .cq-right-sidebar { display: none !important; }

      header {
        flex-wrap: wrap;
        height: auto;
        padding: 10px 12px;
        gap: 8px;
      }

      .cq-topbar-right {
        width: 100%;
        justify-content: space-between;
        flex-wrap: wrap;
      }

      .cq-stat-grid { grid-template-columns: repeat(2, 1fr) !important; }
      .cq-register-grid { grid-template-columns: 1fr !important; }

      input, select, textarea, button {
        font-size: 14px !important;
      }
      button { min-height: 38px; }
    }

    /* ≤420px: very small phones */
    @media (max-width: 420px) {
      .cq-stat-grid { grid-template-columns: 1fr 1fr; gap: 8px; }
    }
  `;
}