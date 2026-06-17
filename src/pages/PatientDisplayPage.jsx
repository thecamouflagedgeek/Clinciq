import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { onValue, ref } from 'firebase/database';
import { auth, db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';

const tkn = (n) => 'T' + String(n).padStart(2, '0');
const fmtT = (ts) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

export default function PatientDisplayPage() {
  const navigate = useNavigate();
  const [state, setState] = useState({ queue: [], currentToken: null, avgTime: 7, history: [], allPatients: {}, done: [] });

  useEffect(() => {
    const statusRef = ref(db, 'clinic/status');
    const queueRef = ref(db, 'clinic/queue');
    const patientsRef = ref(db, 'clinic/patients');

    const unsub1 = onValue(statusRef, (snap) => {
      const d = snap.val() || {};
      setState((prev) => ({ ...prev, currentToken: d.currentToken ?? null, avgTime: d.avgTime ?? 7, history: d.history ?? [], done: d.done ?? [] }));
    });
    const unsub2 = onValue(queueRef, (snap) => {
      const raw = snap.val() || {};
      const queue = Object.entries(raw).map(([id, v]) => ({ id, ...v })).sort((a, b) => a.token - b.token);
      setState((prev) => ({ ...prev, queue }));
    });
    const unsub3 = onValue(patientsRef, (snap) => {
      setState((prev) => ({ ...prev, allPatients: snap.val() || {} }));
    });
    return () => [unsub1, unsub2, unsub3].forEach((fn) => fn());
  }, []);

  const entries = Object.entries(state.allPatients).sort((a, b) => a[1].token - b[1].token);
  const myPatient = entries.find(([, p]) => p.token === state.currentToken)?.[1] || null;
  const ra = state.history.length ? Math.round(state.history.reduce((a, b) => a + b, 0) / state.history.length) : state.avgTime;

  return (
    <div className="page-shell patient-display-page">
      <header className="topbar">
        <div className="topbar-logo">Clinic<span>Q</span></div>
        <div className="topbar-right">
          <div className="live-badge"><div className="live-dot" /></div>
          <div className="topbar-clock">{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
          <button className="logout-btn" type="button" onClick={() => { signOut(auth); navigate('/login'); }}>Sign out</button>
        </div>
      </header>
      <main className="main patient-display-main">
        <div className="hero">
          <div className="hero-eyebrow">New arrivals</div>
          <div className="token-big">{myPatient ? tkn(myPatient.token) : '—'}</div>
          <div className="hero-status">{myPatient ? `Now seeing ${myPatient.name}` : 'Waiting room status'}</div>
        </div>
        <div className="info-grid">
          <div className="info-cell"><div className="info-val">{state.queue.length}</div><div className="info-label">In queue</div></div>
          <div className="info-cell"><div className="info-val">{ra}m</div><div className="info-label">Avg time</div></div>
        </div>
        <div className="runway-wrap">
          <div className="runway-title">Queue line</div>
          <div className="runway">
            {state.queue.length ? state.queue.map((item) => (
              <div key={item.id} className="r-chip">
                <div className={`r-circle ${item.token === state.currentToken ? 'current' : 'waiting'}`}>{tkn(item.token)}</div>
                <div className="r-lbl">{item.name}</div>
              </div>
            )) : <span style={{ opacity: .4, fontSize: 13 }}>No patients waiting</span>}
          </div>
        </div>
        <div className="rx-card">
          <div className="rx-title">Patient details</div>
          {myPatient ? (
            <>
              <div className="rx-diag">{myPatient.complaint || 'No complaint recorded'}</div>
              <div className="rx-meds-title">Prescription details will show after consultation</div>
            </>
          ) : <div className="no-rx">Your token and prescription will appear once the doctor starts consultation.</div>}
        </div>
      </main>
    </div>
  );
}
