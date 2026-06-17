import { useCallback, useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import { push, ref, remove, set, update } from 'firebase/database';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { fmtT, realAvg, STATUS, tkn } from '../lib/utils';
 
const EMPTY_FORM = { name: '', age: '', gender: '', phone: '', blood: '', complaint: '', fee: '', payMode: 'Cash' };
 
export default function ReceptionistPage() {
  const navigate  = useNavigate();
  const clock     = useClock();
  const { toast, showToast } = useToast();
  const { status, queue, allPatients } = useClinicData();
 
  const [form, setForm]       = useState(EMPTY_FORM);
  const [activeTab, setTab]   = useState('overview');

  const [searchQuery, setSearchQuery] = useState('');
  const [existingPatientId, setExistingPatientId] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const filteredPastPatients = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return Object.entries(allPatients)
      .filter(([id, p]) => {
        if (!p.name) return false;
        const matches = p.name.toLowerCase().includes(q) || (p.phone && p.phone.includes(q));
        const inQueue = queue.some((qi) => qi.patientId === id);
        return matches && !inQueue && p.status !== STATUS.WAITING && p.status !== STATUS.CALLED && p.status !== STATUS.CONSULTING;
      })
      .slice(0, 5);
  }, [searchQuery, allPatients, queue]);

  const selectPastPatient = useCallback((id, p) => {
    setExistingPatientId(id);
    setSearchQuery('');
    setShowDropdown(false);
    setForm({
      name: p.name || '',
      age: p.age || '',
      gender: p.gender || '',
      phone: p.phone || '',
      blood: p.blood || '',
      complaint: '',
      fee: '',
      payMode: 'Cash'
    });
  }, []);

  const clearSelection = useCallback(() => {
    setExistingPatientId(null);
    setSearchQuery('');
    setForm(EMPTY_FORM);
  }, []);
 
  const ra = useMemo(() => realAvg(status.history, status.avgTime), [status.history, status.avgTime]);
 
  // ── All patients sorted by token ──────────────────────────────────────────
  const entries = useMemo(() =>
    Object.entries(allPatients)
      .filter(([, p]) => p && typeof p === 'object')
      .sort((a, b) => (a[1].token || 0) - (b[1].token || 0)),
    [allPatients],
  );
 
  const revenue = useMemo(() =>
    entries.filter(([, p]) => p.paid).reduce((s, [, p]) => s + (p.fee || 0), 0),
    [entries],
  );
 
  const sparkMax = useMemo(() => Math.max(...(status.history || [1]), 1), [status.history]);
 
  // ── REGISTER patient → status: WAITING ───────────────────────────────────
  const addPatient = useCallback(async () => {
    if (!form.name.trim()) { showToast('Name is required', 'warn'); return; }
    const token = status.nextToken;
    const patientData = {
      name:      form.name.trim(),
      token,
      age:       form.age       || '',
      gender:    form.gender    || '',
      phone:     form.phone.trim() || '',
      blood:     form.blood     || '',
      complaint: form.complaint.trim() || '',
      fee:       parseInt(form.fee, 10) || 0,
      payMode:   form.payMode   || 'Cash',
      paid:      false,
      addedAt:   Date.now(),
      // ── state machine ──
      status:    STATUS.WAITING,
      consulting: false,
      done:      false,
      archived:  false,
    };
    
    let patientId = existingPatientId;
    if (patientId) {
      // Clear out the previous visit's consultation details
      patientData.diagnosis = null;
      patientData.medicines = null;
      patientData.rxNotes   = null;
      patientData.followup  = null;
      patientData.vitals    = null;
      await update(ref(db, `clinic/patients/${patientId}`), patientData);
    } else {
      const newRef = push(ref(db, 'clinic/patients'));
      patientId = newRef.key;
      await set(newRef, patientData);
    }
    
    await push(ref(db, 'clinic/queue'), { token, name: patientData.name, patientId, addedAt: Date.now() });
    await update(ref(db, 'clinic/status'), { nextToken: token + 1 });
    
    setForm(EMPTY_FORM);
    setSearchQuery('');
    setExistingPatientId(null);
    showToast(`${tkn(token)} — ${patientData.name} added`);
  }, [form, status.nextToken, existingPatientId, showToast]);
 
  // ── ALLOW ENTRY → status: CONSULTING ─────────────────────────────────────
  // Only available when patient is CALLED (doctor summoned them)
  const allowEntry = useCallback(async (patientId) => {
    await update(ref(db, `clinic/patients/${patientId}`), {
      status:     STATUS.CONSULTING,
      consulting: true,
    });
    showToast('Patient admitted — consultation started');
  }, [showToast]);
 
  // ── COLLECT PAYMENT ───────────────────────────────────────────────────────
  const markPaid = useCallback(async (patientId) => {
    await update(ref(db, `clinic/patients/${patientId}`), { paid: true, paidAt: Date.now() });
    showToast('Payment recorded ✓');
  }, [showToast]);
 
  // ── ARCHIVE SESSION → status: ARCHIVED, update stats ─────────────────────
  // Only available when patient is DONE (doctor completed)
  const archiveSession = useCallback(async (patientId, patient) => {
    const now = Date.now();
    const duration = patient.consultedAt
      ? Math.max(1, Math.round((now - patient.consultedAt) / 60000))
      : status.avgTime;
    const newHistory = [...(status.history || []).slice(-9), duration];
    const newAvg     = Math.round(newHistory.reduce((a, b) => a + b, 0) / newHistory.length);
    const newDone    = [...(status.done || []), { token: patient.token, name: patient.name, duration, time: now }];
 
    await update(ref(db, `clinic/patients/${patientId}`), {
      status:   STATUS.ARCHIVED,
      archived: true,
    });
    await update(ref(db, 'clinic/status'), {
      done:      newDone,
      history:   newHistory,
      avgTime:   newAvg,
      seenCount: (status.seenCount || 0) + 1,
    });
    showToast(`Session archived — ${tkn(patient.token)} ${patient.name}`);
  }, [status, showToast]);
 
  // ── Remove from queue (cancel) ────────────────────────────────────────────
  const removeFromQueue = useCallback(async (queueId, patientId) => {
    await remove(ref(db, `clinic/queue/${queueId}`));
    if (patientId) {
      await update(ref(db, `clinic/patients/${patientId}`), { status: STATUS.ARCHIVED, archived: true });
    }
    showToast('Patient removed', 'warn');
  }, [showToast]);
 
  const updateAvg = useCallback(async (v) => {
    await update(ref(db, 'clinic/status'), { avgTime: parseInt(v, 10) });
  }, []);
 
  const doLogout = useCallback(async () => { await signOut(auth); navigate('/login'); }, [navigate]);
 
  // ── Status label helper ───────────────────────────────────────────────────
  const statusLabel = (p) => {
    switch (p.status) {
      case STATUS.CALLED:     return { text: 'Called',      css: 'called' };
      case STATUS.CONSULTING: return { text: 'Consulting',  css: 'consulting' };
      case STATUS.DONE:       return { text: 'Done',        css: 'done' };
      case STATUS.ARCHIVED:   return { text: 'Archived',    css: 'archived' };
      default:                return { text: 'Waiting',     css: 'waiting' };
    }
  };
 
  return (
    <div className="page-shell receptionist-page">
      <header className="topbar">
        <div className="topbar-logo">Clinic<span>Q</span></div>
        <div className="topbar-role">Receptionist</div>
        <div className="topbar-right">
          <div className="live-badge"><div className="live-dot" /></div>
          <div className="topbar-clock">{clock}</div>
          <a href="/patient-display" target="_blank" className="topbar-link">↗ Display</a>
          <button className="logout-btn" type="button" onClick={doLogout}>Sign out</button>
        </div>
      </header>
 
      <div className="layout">
        {/* ── LEFT ── */}
        <div className="left-panel">
 
          {/* Current status banner */}
          <div className="card current-card">
            <div className="card-title" style={{ color: 'rgba(255,255,255,.6)' }}>Now with doctor</div>
            <div className="current-num">
              {status.currentToken !== null ? tkn(status.currentToken) : '—'}
            </div>
            <div className="current-name">{status.currentName || 'No patient called yet'}</div>
            {status.currentSince && (
              <div className="current-since">Since {fmtT(status.currentSince)}</div>
            )}
            {/* Allow Entry button — shown when a patient is CALLED but not yet CONSULTING */}
            {(() => {
              const calledEntry = entries.find(([, p]) => p.status === STATUS.CALLED);
              if (!calledEntry) return null;
              const [id, p] = calledEntry;
              return (
                <button className="allow-entry-btn" type="button" onClick={() => allowEntry(id)}>
                  ✅ Allow entry — {tkn(p.token)} {p.name}
                </button>
              );
            })()}
          </div>
 
          {/* Register patient */}
          <div className="card">
            <div className="card-title">Register patient</div>
            
            <div className="search-past-patient" style={{ position: 'relative', marginBottom: 16 }}>
              <input 
                type="text" 
                placeholder="🔍 Search past patient by name or phone..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.2)', color: '#fff', fontSize: 14 }}
              />
              {showDropdown && filteredPastPatients.length > 0 && (
                <div className="dropdown-menu" style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#2A2D35', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, marginTop: 4, zIndex: 10, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', overflow: 'hidden' }}>
                  {filteredPastPatients.map(([id, p]) => (
                    <div key={id} 
                      style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                      onClick={() => selectPastPatient(id, p)}>
                      <div style={{ fontWeight: 500, fontSize: 14 }}>{p.name}</div>
                      <div style={{ fontSize: 12, opacity: 0.6, marginTop: 2 }}>{p.phone || 'No phone'} · {p.age ? `${p.age}y` : ''} {p.gender ? `· ${p.gender}` : ''}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {existingPatientId && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(29, 158, 117, 0.1)', border: '1px solid rgba(29, 158, 117, 0.3)', padding: '10px 14px', borderRadius: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 13, color: '#5DCAA5' }}>✓ Revisit mode active for <b style={{ color: '#fff' }}>{form.name}</b></span>
                <button type="button" onClick={clearSelection} style={{ background: 'none', border: 'none', color: '#EF9F27', cursor: 'pointer', fontSize: 13, padding: 0 }}>Cancel</button>
              </div>
            )}

            <div className="form-grid">
              <div className="field form-full">
                <label>Full name *</label>
                <input value={form.name} placeholder="e.g. Priya Nair"
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  onKeyDown={(e) => e.key === 'Enter' && addPatient()} />
              </div>
              <div className="field">
                <label>Age</label>
                <input type="number" value={form.age} placeholder="25" min="0" max="130"
                  onChange={(e) => setForm((f) => ({ ...f, age: e.target.value }))} />
              </div>
              <div className="field">
                <label>Gender</label>
                <select value={form.gender} onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}>
                  <option value="">Select</option>
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={form.phone} placeholder="98765 43210"
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="field">
                <label>Blood group</label>
                <select value={form.blood} onChange={(e) => setForm((f) => ({ ...f, blood: e.target.value }))}>
                  <option value="">Unknown</option>
                  {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map((g) => <option key={g}>{g}</option>)}
                </select>
              </div>
              <div className="field form-full">
                <label>Chief complaint</label>
                <textarea rows="2" value={form.complaint} placeholder="e.g. Fever and cough since 2 days"
                  onChange={(e) => setForm((f) => ({ ...f, complaint: e.target.value }))} />
              </div>
              <div className="field">
                <label>Fee (₹)</label>
                <input type="number" value={form.fee} placeholder="300" min="0"
                  onChange={(e) => setForm((f) => ({ ...f, fee: e.target.value }))} />
              </div>
              <div className="field">
                <label>Mode</label>
                <select value={form.payMode} onChange={(e) => setForm((f) => ({ ...f, payMode: e.target.value }))}>
                  <option>Cash</option><option>UPI</option><option>Card</option>
                </select>
              </div>
            </div>
            <button className="add-patient-btn" type="button" onClick={addPatient}>＋ Add to queue</button>
          </div>
 
          {/* Avg time */}
          <div className="card">
            <div className="card-title">Consultation time</div>
            <div className="slider-row">
              <label>Baseline</label>
              <input type="range" min="2" max="30" step="1" value={status.avgTime}
                onChange={(e) => updateAvg(e.target.value)} />
              <span className="slider-val">{status.avgTime} min</span>
            </div>
            <div className="spark-row">
              <div className="spark-meta">
                <span className="spark-label">Last 10 sessions</span>
                <span className="real-pill">Real avg: {ra} min</span>
              </div>
              <div className="spark">
                {status.history.map((v, i) => (
                  <div key={i}
                    className={`sbar${i === status.history.length - 1 ? ' latest' : ''}`}
                    style={{ height: Math.max(3, Math.round((v / sparkMax) * 24)) }}
                    title={`${v}min`} />
                ))}
              </div>
            </div>
          </div>
 
          {/* Queue */}
          <div className="card">
            <div className="queue-header">
              <div className="card-title" style={{ marginBottom: 0 }}>Waiting queue</div>
              <div className="q-badge">{queue.length} waiting</div>
            </div>
            {queue.length ? queue.map((p, i) => {
              const pat = allPatients[p.patientId] || {};
              return (
                <div key={p.id} className={`q-item${i === 0 ? ' next' : ''}`}>
                  <div className="token-circle">{tkn(p.token)}</div>
                  <div className="q-info">
                    <div className="q-name">{p.name}</div>
                    <div className="q-meta">
                      {i === 0 && <span className="next-pill">NEXT</span>}
                      {pat.age && <span className="age-pill">{pat.age}y {pat.gender || ''}</span>}
                      ~{(i + 1) * ra}min · {pat.complaint || 'No complaint'}
                    </div>
                  </div>
                  <button className="remove-btn" type="button"
                    onClick={() => removeFromQueue(p.id, p.patientId)}>✕</button>
                </div>
              );
            }) : <div className="empty-state">Queue is empty</div>}
          </div>
        </div>
 
        {/* ── RIGHT ── */}
        <div className="right-panel">
          <div className="panel-tabs">
            {['overview', 'payments', 'archive'].map((tab) => (
              <button key={tab} type="button"
                className={`panel-tab${activeTab === tab ? ' active' : ''}`}
                onClick={() => setTab(tab)}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
 
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-val teal">{status.seenCount}</div><div className="stat-label">Archived today</div></div>
                <div className="stat-card"><div className="stat-val">{queue.length}</div><div className="stat-label">Waiting</div></div>
                <div className="stat-card"><div className="stat-val amber">{queue.length ? `${queue.length * ra}m` : '—'}</div><div className="stat-label">Est. wait</div></div>
                <div className="stat-card"><div className="stat-val">₹{revenue}</div><div className="stat-label">Revenue</div></div>
              </div>
              <div className="card">
                <div className="card-title">Today's patients</div>
                {entries.length ? (
                  <table className="status-table">
                    <thead>
                      <tr>
                        {['Token','Name','Age/Sex','Complaint','Status','Payment','Actions'].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map(([id, p]) => {
                        const { text, css } = statusLabel(p);
                        return (
                          <tr key={id}>
                            <td>{tkn(p.token)}</td>
                            <td className="fw-500">{p.name}</td>
                            <td className="muted">{p.age || '—'}/{(p.gender || '—').charAt(0)}</td>
                            <td className="muted truncate">{p.complaint || '—'}</td>
                            <td><span className={`status-badge ${css}`}>{text}</span></td>
                            <td><span className={`status-badge ${p.paid ? 'paid' : 'pending'}`}>{p.paid ? 'Paid' : 'Pending'}</span></td>
                            <td>
                              {/* Allow Entry: only when CALLED */}
                              {p.status === STATUS.CALLED && (
                                <button className="action-btn admit" type="button" onClick={() => allowEntry(id)}>
                                  Allow Entry
                                </button>
                              )}
                              {/* Archive: only when DONE */}
                              {p.status === STATUS.DONE && (
                                <button className="action-btn archive" type="button" onClick={() => archiveSession(id, p)}>
                                  Finish Session
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : <div className="empty-state">No patients today</div>}
              </div>
            </>
          )}
 
          {/* PAYMENTS */}
          {activeTab === 'payments' && (
            <div className="card">
              <div className="card-title">Payment collection</div>
              {entries.length ? entries.map(([id, p]) => (
                <div key={id} className="payment-card">
                  <div className="payment-header">
                    <div>
                      <div className="payment-name">{p.name}</div>
                      <div className="payment-token">{tkn(p.token)} · {fmtT(p.addedAt)} · <span className={`status-badge ${statusLabel(p).css}`} style={{ fontSize: 10 }}>{statusLabel(p).text}</span></div>
                    </div>
                    <span className={`status-badge ${p.paid ? 'paid' : 'pending'}`}>{p.paid ? 'Paid' : 'Pending'}</span>
                  </div>
                  <div className="payment-body">
                    <div className="payment-row"><span>Fee</span><span>₹{p.fee || 0}</span></div>
                    <div className="payment-row"><span>Mode</span><span>{p.payMode || 'Cash'}</span></div>
                    <div className="payment-row total"><span>Total</span><span>₹{p.fee || 0}</span></div>
                    <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                      {p.paid
                        ? <button className="pay-btn already-paid" type="button" disabled>✓ Paid {p.paidAt ? `at ${fmtT(p.paidAt)}` : ''}</button>
                        : <button className="pay-btn mark-paid" type="button" onClick={() => markPaid(id)}>Mark as paid</button>}
                    </div>
                  </div>
                </div>
              )) : <div className="empty-state">No patients registered</div>}
            </div>
          )}
 
          {/* ARCHIVE LOG */}
          {activeTab === 'archive' && (
            <div className="card">
              <div className="card-title">Archived sessions today</div>
              {status.done?.length ? [...status.done].reverse().map((d) => (
                <div key={`${d.token}-${d.time}`} className="done-item">
                  <span className="done-token">{tkn(d.token)}</span>
                  <span className="done-name">{d.name}</span>
                  <span className="done-dur">{d.duration}min</span>
                  <span className="done-time">{fmtT(d.time)}</span>
                </div>
              )) : <div className="empty-state">No archived sessions yet</div>}
            </div>
          )}
        </div>
      </div>
 
      {toast && <div className="toast-wrap"><div className={`toast ${toast.type}`}>{toast.msg}</div></div>}
    </div>
  );
}