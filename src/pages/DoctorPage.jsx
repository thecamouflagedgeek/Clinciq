import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { ref, update } from 'firebase/database';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { fmtD, realAvg, STATUS, tkn } from '../lib/utils';
 
const EMPTY_MED    = { name: '', freq: '', dur: '' };
const EMPTY_RX     = { diagnosis: '', notes: '', followup: '', medicines: [{ ...EMPTY_MED }] };
const EMPTY_VITALS = { bp: '', pulse: '', temp: '', spo2: '', weight: '', height: '' };
 
// ── Controlled medicine row ───────────────────────────────────────────────────
function MedRow({ index, med, onChange, onRemove }) {
  return (
    <div className="med-row">
      <input placeholder="Medicine name" value={med.name}
        onChange={(e) => onChange(index, 'name', e.target.value)} />
      <input className="freq" placeholder="1-0-1" value={med.freq}
        onChange={(e) => onChange(index, 'freq', e.target.value)} />
      <input className="dur" placeholder="5 days" value={med.dur}
        onChange={(e) => onChange(index, 'dur', e.target.value)} />
      <button type="button" className="remove-med-btn" onClick={() => onRemove(index)}>✕</button>
    </div>
  );
}
 
export default function DoctorPage() {
  const navigate = useNavigate();
  const clock    = useClock();
  const { toast, showToast } = useToast();
  const { status, queue, allPatients } = useClinicData();
 
  const [selectedId, setSelectedId] = useState(null);
  const [rx, setRx]       = useState(EMPTY_RX);
  const [vitals, setVitals] = useState(EMPTY_VITALS);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy]     = useState(false);
 
  // ── Auto-populate form when the current patient changes ───────────────────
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
 
  // ── Derived ───────────────────────────────────────────────────────────────
  const ra              = useMemo(() => realAvg(status.history, status.avgTime), [status.history, status.avgTime]);
  const selectedPatient = useMemo(() => (selectedId ? allPatients[selectedId] : null), [selectedId, allPatients]);
  const visitHistory    = useMemo(() => {
    if (!selectedPatient?.visits) return [];
    return Object.values(selectedPatient.visits).sort((a, b) => b.date - a.date);
  }, [selectedPatient]);
 
  // Waiting patients = those with status WAITING (queue is source of truth for order)
  const waitingPatients = useMemo(() =>
    queue.filter((q) => {
      const p = allPatients[q.patientId];
      return !p || p.status === STATUS.WAITING;
    }),
    [queue, allPatients],
  );
 
  const { toast: _, showToast: __ } = useToast(); // avoid double destructure
  const { toast: toastData, showToast: toast2 } = { toast, showToast };
 
  // ── CALL NEXT → status: CALLED ───────────────────────────────────────────
  const callNext = useCallback(async () => {
    if (status.currentToken !== null) {
      showToast('Complete current consultation first', 'warn');
      return;
    }
    if (!waitingPatients.length) {
      showToast('No patients waiting', 'warn');
      return;
    }
    setBusy(true);
    try {
      const next = waitingPatients[0];
      const now  = Date.now();
      // Update patient status → CALLED
      if (next.patientId) {
        await update(ref(db, `clinic/patients/${next.patientId}`), {
          status:   STATUS.CALLED,
          calledAt: now,
        });
      }
      // Set clinic current token (patient display + receptionist see this)
      await update(ref(db, 'clinic/status'), {
        currentToken: next.token,
        currentName:  next.name,
        currentSince: now,
      });
      showToast(`Called ${tkn(next.token)} — ${next.name}`);
    } catch (e) {
      showToast(`Error: ${e.message}`, 'warn');
    } finally {
      setBusy(false);
    }
  }, [status.currentToken, waitingPatients, showToast]);
 
  // ── MARK DONE → status: DONE, clear current slot ─────────────────────────
  const markDone = useCallback(async () => {
    if (status.currentToken === null) {
      showToast('No current patient', 'warn');
      return;
    }
    setBusy(true);
    try {
      const now = Date.now();
      // Find the queue entry for current patient and remove it
      const qEntry = queue.find((q) => q.token === status.currentToken);
      if (qEntry) {
        const { remove } = await import('firebase/database');
        await remove(ref(db, `clinic/queue/${qEntry.id}`));
      }
      // Mark patient DONE
      const patEntry = Object.entries(allPatients).find(([, p]) => p.token === status.currentToken);
      if (patEntry) {
        await update(ref(db, `clinic/patients/${patEntry[0]}`), {
          status:      STATUS.DONE,
          done:        true,
          consulting:  false,
          completedAt: now,
        });
      }
      // Clear clinic current token → receptionist can now archive
      await update(ref(db, 'clinic/status'), {
        currentToken: null,
        currentName:  '',
        currentSince: null,
      });
      setSelectedId(null);
      setRx(EMPTY_RX);
      setVitals(EMPTY_VITALS);
      showToast(`Consultation complete — ${tkn(status.currentToken)} marked done`);
    } catch (e) {
      showToast(`Error: ${e.message}`, 'warn');
    } finally {
      setBusy(false);
    }
  }, [status, queue, allPatients, showToast]);
 
  // ── Medicine handlers ─────────────────────────────────────────────────────
  const handleMedChange = useCallback((idx, field, val) => {
    setRx((prev) => {
      const meds = [...prev.medicines];
      meds[idx] = { ...meds[idx], [field]: val };
      return { ...prev, medicines: meds };
    });
  }, []);
  const addMedRow    = useCallback(() => setRx((p) => ({ ...p, medicines: [...p.medicines, { ...EMPTY_MED }] })), []);
  const removeMedRow = useCallback((idx) => setRx((p) => ({ ...p, medicines: p.medicines.filter((_, i) => i !== idx) })), []);
 
  // ── SAVE Rx ───────────────────────────────────────────────────────────────
  const saveRx = useCallback(async () => {
    if (!selectedId) return;
    setSaving(true);
    const validMeds  = rx.medicines.filter((m) => m.name.trim());
    const visitKey   = `visit_${Date.now()}`;
    const visitRecord = {
      date: Date.now(), token: selectedPatient?.token,
      diagnosis: rx.diagnosis, medicines: validMeds,
      notes: rx.notes, followup: rx.followup, vitals,
    };
    try {
      await update(ref(db, `clinic/patients/${selectedId}`), {
        diagnosis: rx.diagnosis, rxNotes: rx.notes,
        followup: rx.followup, medicines: validMeds,
        vitals, lastVisit: Date.now(),
        [`visits/${visitKey}`]: visitRecord,
      });
      showToast('Prescription saved ✓');
    } catch (e) {
      showToast(`Error: ${e.message}`, 'warn');
    } finally {
      setSaving(false);
    }
  }, [selectedId, rx, vitals, selectedPatient, showToast]);
 
  // ── Select patient from queue (view ahead) ────────────────────────────────
  const handleSelect = useCallback((patientId) => {
    const p = allPatients[patientId];
    if (!p) return;
    setSelectedId(patientId);
    setRx({ diagnosis: p.diagnosis || '', notes: p.rxNotes || '', followup: p.followup || '', medicines: p.medicines?.length ? p.medicines : [{ ...EMPTY_MED }] });
    setVitals(p.vitals || EMPTY_VITALS);
  }, [allPatients]);
 
  const doLogout = useCallback(async () => { await signOut(auth); navigate('/login'); }, [navigate]);
 
  // ── What action button to show ────────────────────────────────────────────
  const consultingPatient = Object.entries(allPatients).find(([, p]) => p.status === STATUS.CONSULTING);
 
  return (
    <div className="page-shell doctor-page">
      <header className="topbar">
        <div className="topbar-logo">Clinic<span>Q</span></div>
        <div className="topbar-role">Doctor</div>
        <div className="topbar-right">
          <div className="live-badge"><div className="live-dot" /></div>
          <div className="topbar-clock">{clock}</div>
          <button className="logout-btn" type="button" onClick={doLogout}>Sign out</button>
        </div>
      </header>
 
      <div className="layout">
        {/* ── LEFT ── */}
        <div className="left-panel">
 
          {/* Patient hero */}
          <div className="patient-hero">
            <div className="hero-eyebrow">
              {consultingPatient ? 'In consultation' : status.currentToken !== null ? 'Called — awaiting entry' : 'No active patient'}
            </div>
            <div className="hero-token">
              {status.currentToken !== null ? tkn(status.currentToken) : '—'}
            </div>
            <div className="hero-name">
              {status.currentName || 'Waiting for next patient'}
            </div>
            {selectedPatient?.complaint && (
              <div className="hero-complaint">
                <span>Chief complaint</span>
                {selectedPatient.complaint}
              </div>
            )}
 
            {/* ── Action buttons: single responsibility per state ── */}
            <div className="hero-actions">
              {/* State: idle — can call next */}
              {status.currentToken === null && (
                <button className="hero-action-btn call" type="button"
                  onClick={callNext} disabled={busy || !waitingPatients.length}>
                  {busy ? 'Calling…' : waitingPatients.length ? `▶ Call next — ${waitingPatients.length} waiting` : 'No patients waiting'}
                </button>
              )}
              {/* State: called — waiting for receptionist to admit */}
              {status.currentToken !== null && !consultingPatient && (
                <div className="hero-status-pill called" style={{ marginBottom: '12px' }}>
                  🔔 Token {tkn(status.currentToken)} called — receptionist admitting patient
                </div>
              )}
              {/* State: active patient — can mark done */}
              {status.currentToken !== null && (
                <button className="hero-action-btn done" type="button"
                  onClick={markDone} disabled={busy}>
                  {busy ? 'Saving…' : '✓ Complete consultation'}
                </button>
              )}
            </div>
          </div>
 
          {/* Vitals */}
          <div className="card">
            <div className="card-title">Vitals</div>
            <div className="vitals-grid">
              {[
                { id: 'bp',     label: 'BP (mmHg)',   placeholder: '120/80', type: 'text' },
                { id: 'pulse',  label: 'Pulse (bpm)', placeholder: '72',     type: 'number' },
                { id: 'temp',   label: 'Temp (°F)',   placeholder: '98.6',   type: 'number', step: '0.1' },
                { id: 'spo2',   label: 'SpO₂ (%)',    placeholder: '99',     type: 'number' },
                { id: 'weight', label: 'Weight (kg)', placeholder: '65',     type: 'number' },
                { id: 'height', label: 'Height (cm)', placeholder: '165',    type: 'number' },
              ].map(({ id, label, placeholder, type, step }) => (
                <div key={id} className="vital-field">
                  <label>{label}</label>
                  <input type={type} step={step} placeholder={placeholder} value={vitals[id]}
                    onChange={(e) => setVitals((v) => ({ ...v, [id]: e.target.value }))} />
                </div>
              ))}
            </div>
          </div>
 
          {/* Queue */}
          <div className="card">
            <div className="card-title">Queue ({waitingPatients.length} waiting)</div>
            {waitingPatients.length ? waitingPatients.map((item, i) => {
              const pat = allPatients[item.patientId] || {};
              return (
                <div key={item.id}
                  className={`queue-mini-item${selectedId === item.patientId ? ' selected' : ''}`}
                  onClick={() => item.patientId && handleSelect(item.patientId)}
                  style={{ cursor: item.patientId ? 'pointer' : 'default' }}>
                  <div className={`qm-dot${i === 0 ? ' next' : ''}`}>{tkn(item.token)}</div>
                  <div className="qm-info">
                    <div className="qm-name">{item.name}</div>
                    <div className="qm-meta">{pat.age ? `${pat.age}y · ` : ''}{pat.complaint || 'No complaint'}</div>
                  </div>
                </div>
              );
            }) : <div className="empty-state">No patients waiting</div>}
          </div>
        </div>
 
        {/* ── RIGHT ── */}
        <div className="right-panel">
 
          {/* Stats */}
          <div className="stats-row">
            <div className="stat-card"><div className="stat-val teal">{status.seenCount}</div><div className="stat-label">Seen today</div></div>
            <div className="stat-card"><div className="stat-val">{waitingPatients.length}</div><div className="stat-label">Waiting</div></div>
            <div className="stat-card"><div className="stat-val purple">{ra}min</div><div className="stat-label">Real avg</div></div>
            <div className="stat-card"><div className="stat-val" style={{ fontSize: 18 }}>{clock.slice(0, 5)}</div><div className="stat-label">Time</div></div>
          </div>
 
          {/* Patient profile */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">
                {selectedPatient ? `${selectedPatient.name} — ${tkn(selectedPatient.token)}` : 'Select a patient'}
              </div>
              {selectedPatient && (
                <span className={`status-badge ${selectedPatient.status?.toLowerCase() || 'waiting'}`}>
                  {selectedPatient.status || 'WAITING'}
                </span>
              )}
            </div>
            <div className="profile-grid">
              {selectedPatient ? (
                <>
                  {[
                    ['Age',     selectedPatient.age     || '—'],
                    ['Gender',  selectedPatient.gender  || '—'],
                    ['Blood',   selectedPatient.blood   || '—'],
                    ['Phone',   selectedPatient.phone   || '—'],
                    ['Fee',     `₹${selectedPatient.fee || 0} (${selectedPatient.payMode || 'Cash'})`],
                    ['Payment', selectedPatient.paid ? '✓ Paid' : '⏳ Pending'],
                  ].map(([k, v]) => (
                    <div key={k} className="profile-field"><span>{k}</span><div>{v}</div></div>
                  ))}
                  <div className="profile-field" style={{ gridColumn: '1 / -1' }}>
                    <span>Chief complaint</span>
                    <div>{selectedPatient.complaint || '—'}</div>
                  </div>
                  {selectedPatient.vitals && Object.values(selectedPatient.vitals).some(Boolean) && (
                    <div className="profile-field" style={{ gridColumn: '1 / -1' }}>
                      <span>Vitals on record</span>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4, fontSize: 13 }}>
                        {selectedPatient.vitals.bp     && <span>BP: <b>{selectedPatient.vitals.bp}</b></span>}
                        {selectedPatient.vitals.pulse  && <span>Pulse: <b>{selectedPatient.vitals.pulse}</b> bpm</span>}
                        {selectedPatient.vitals.temp   && <span>Temp: <b>{selectedPatient.vitals.temp}</b>°F</span>}
                        {selectedPatient.vitals.spo2   && <span>SpO₂: <b>{selectedPatient.vitals.spo2}</b>%</span>}
                        {selectedPatient.vitals.weight && <span>Wt: <b>{selectedPatient.vitals.weight}</b> kg</span>}
                        {selectedPatient.vitals.height && <span>Ht: <b>{selectedPatient.vitals.height}</b> cm</span>}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                  Select a patient from the queue or press "Call next"
                </div>
              )}
            </div>
          </div>
 
          {/* Visit history */}
          <div className="card">
            <div className="section-header">
              <div className="section-title">Visit history</div>
              {visitHistory.length > 0 && (
                <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                  {visitHistory.length} visit{visitHistory.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {visitHistory.length ? visitHistory.map((v, idx) => (
              <div key={idx} className="visit-item">
                <div className="visit-header">
                  <div className="visit-date">{fmtD(v.date)}</div>
                  <span className="visit-token-badge">{tkn(v.token)}</span>
                </div>
                <div className="visit-diag">🔍 {v.diagnosis || 'No diagnosis recorded'}</div>
                {v.medicines?.length > 0 && (
                  <div className="visit-rx" style={{ marginTop: 6 }}>
                    {v.medicines.map((m, i) => <div key={i}>• {m.name} — {m.freq} × {m.dur}</div>)}
                  </div>
                )}
                {v.notes    && <div style={{ marginTop: 6, fontSize: 12, color: 'var(--gray-400)' }}>📝 {v.notes}</div>}
                {v.followup && <div style={{ marginTop: 4, fontSize: 12, color: 'var(--teal-600)' }}>🔄 Follow-up: {v.followup}</div>}
              </div>
            )) : <div className="no-history">No previous visits</div>}
          </div>
 
          {/* Prescription */}
          <div className="rx-card">
            <div className="rx-title">📋 Prescription</div>
            <div className="rx-field">
              <label>Diagnosis</label>
              <input value={rx.diagnosis} placeholder="e.g. Acute pharyngitis, URTI"
                onChange={(e) => setRx((r) => ({ ...r, diagnosis: e.target.value }))} />
            </div>
            <div className="rx-field">
              <label>Medicines</label>
              <div className="med-cols">
                <div className="med-col-label">Drug name</div>
                <div className="med-col-label">Frequency</div>
                <div className="med-col-label">Duration</div>
                <div />
              </div>
              {rx.medicines.map((med, idx) => (
                <MedRow key={idx} index={idx} med={med} onChange={handleMedChange} onRemove={removeMedRow} />
              ))}
              <button type="button" className="add-med-btn" onClick={addMedRow}>＋ Add medicine</button>
            </div>
            <div className="rx-field">
              <label>Instructions</label>
              <textarea value={rx.notes} placeholder="e.g. Take after food. Rest for 2 days."
                onChange={(e) => setRx((r) => ({ ...r, notes: e.target.value }))} />
            </div>
            <div className="rx-field">
              <label>Follow-up</label>
              <input value={rx.followup} placeholder="e.g. After 5 days if no improvement"
                onChange={(e) => setRx((r) => ({ ...r, followup: e.target.value }))} />
            </div>
            <button type="button" className="save-rx-btn" disabled={!selectedId || saving} onClick={saveRx}>
              {saving ? 'Saving…' : 'Save prescription'}
            </button>
          </div>
        </div>
      </div>
 
      {toast && <div className="toast-wrap"><div className={`toast ${toast.type}`}>{toast.msg}</div></div>}
    </div>
  );
}