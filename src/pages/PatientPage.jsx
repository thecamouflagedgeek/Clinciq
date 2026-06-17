import { useCallback, useMemo } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { useClinicData, useClock, useToast } from '../lib/hooks';
import { fmtD, fmtT, STATUS, tkn } from '../lib/utils';
 
// ── Status → display config ───────────────────────────────────────────────────
const STATUS_DISPLAY = {
  [STATUS.WAITING]: {
    pill:    'waiting',
    pillText:'Waiting',
    heroText: 'You are in the queue',
    heroClass: '',
  },
  [STATUS.CALLED]: {
    pill:    'next',
    pillText:'🔔 Doctor is ready for you',
    heroText: 'Please proceed to the consultation room now',
    heroClass: 'calling',
  },
  [STATUS.CONSULTING]: {
    pill:    'consulting',
    pillText:'In consultation',
    heroText: 'Your consultation is in progress',
    heroClass: 'yours',
  },
  [STATUS.DONE]: {
    pill:    'done',
    pillText:'✓ Consultation complete',
    heroText: 'Prescription is ready below',
    heroClass: '',
  },
  [STATUS.ARCHIVED]: {
    pill:    'archived',
    pillText:'Visit closed',
    heroText: 'Your session has been closed',
    heroClass: '',
  },
};
 
export default function PatientPage() {
  const navigate = useNavigate();
  const clock    = useClock();
  const { toast, showToast } = useToast();
  const { status: clinicStatus, queue, allPatients } = useClinicData();
 
  // ── Find this patient's record by local token ───────────────────────────────
  const [myPatientId, myPatient] = useMemo(() => {
    const tokenStr = localStorage.getItem('patientToken');
    if (!tokenStr) return [null, null];
    const tokenNum = parseInt(tokenStr, 10);
    const byToken = Object.entries(allPatients).find(([, p]) => p.token === tokenNum);
    if (byToken) return byToken;
    return [null, null];
  }, [allPatients]);
 
  // ── Status display — derived from explicit patient.status field ───────────
  const display = useMemo(() => {
    if (!myPatient) return null;
    return STATUS_DISPLAY[myPatient.status] || STATUS_DISPLAY[STATUS.WAITING];
  }, [myPatient]);
 
  // ── Queue position (only relevant while WAITING) ──────────────────────────
  const myPos = useMemo(() => {
    if (!myPatient || myPatient.status !== STATUS.WAITING) return -1;
    return queue.findIndex((q) => q.token === myPatient.token);
  }, [myPatient, queue]);
 
  const ra = useMemo(() =>
    clinicStatus.history?.length
      ? Math.round(clinicStatus.history.reduce((a, b) => a + b, 0) / clinicStatus.history.length)
      : clinicStatus.avgTime,
    [clinicStatus],
  );
 
  const waitMins = myPos >= 0 ? (myPos + 1) * ra : null;
 
  // ── Runway chips (last 3 done + current + next 6 waiting) ────────────────
  const chips = useMemo(() => {
    const done    = (clinicStatus.done || []).slice(-3).map((d) => ({ token: d.token, type: 'done' }));
    const current = clinicStatus.currentToken !== null ? [{ token: clinicStatus.currentToken, type: 'current' }] : [];
    const waiting = queue.slice(0, 7).map((q) => ({
      token: q.token,
      type:  q.token === myPatient?.token ? 'yours' : 'waiting',
    }));
    return [...done, ...current, ...waiting];
  }, [clinicStatus, queue, myPatient]);
 
  const doLogout = useCallback(() => { 
    localStorage.removeItem('patientToken'); 
    navigate('/login'); 
  }, [navigate]);
 
  return (
    <div className="page-shell patient-page">
      <header className="topbar">
        <div className="topbar-logo">Clinic<span>Q</span></div>
        <div className="topbar-right">
          <div className="live-badge"><div className="live-dot" /></div>
          <div className="topbar-clock">{clock}</div>
          <button className="logout-btn" type="button" onClick={doLogout}>Sign out</button>
        </div>
      </header>
 
      <main className="main">
 
        {/* Hero */}
        <div className="hero">
          <div className="hero-eyebrow">Your token</div>
          <div className={`token-big ${display?.heroClass || ''}`}>
            {myPatient ? tkn(myPatient.token) : '—'}
          </div>
          <div className="hero-status">
            {display ? display.heroText : 'No token found for your account today'}
          </div>
          {display && (
            <div className={`status-pill ${display.pill}`}>
              <div className="live-dot" style={{
                background: myPatient?.status === STATUS.CALLED ? '#EF9F27'
                  : myPatient?.status === STATUS.DONE ? '#5DCAA5'
                  : '#888',
                animation: myPatient?.status === STATUS.CALLED ? undefined : 'none',
              }} />
              <span>{display.pillText}</span>
            </div>
          )}
        </div>
 
        {/* Info grid */}
        <div className="info-grid">
          <div className="info-cell">
            <div className="info-val">
              {clinicStatus.currentToken !== null ? tkn(clinicStatus.currentToken) : '—'}
            </div>
            <div className="info-label">Now seeing</div>
          </div>
          <div className="info-cell">
            <div className="info-val">
              {myPatient?.status === STATUS.DONE || myPatient?.status === STATUS.ARCHIVED
                ? 'Done'
                : waitMins !== null ? `${waitMins}m` : '—'}
            </div>
            <div className="info-label">Your est. wait</div>
          </div>
        </div>
 
        {/* Queue runway */}
        <div className="runway-wrap">
          <div className="runway-title">Queue position</div>
          <div className="runway">
            {chips.length ? chips.map((c, i) => (
              <div key={`${c.token}-${i}`} className="r-chip">
                <div className={`r-circle ${c.type}`}>{tkn(c.token)}</div>
                <div className={`r-lbl ${c.type === 'current' ? 'current-l' : c.type === 'yours' ? 'yours-l' : ''}`}>
                  {c.type === 'current' ? 'Now' : c.type === 'done' ? 'Done' : c.type === 'yours' ? 'You' : ''}
                </div>
              </div>
            )) : <span style={{ opacity: 0.4, fontSize: 13 }}>No active queue</span>}
          </div>
        </div>
 
        {/* Prescription */}
        <div className="rx-card">
          {myPatient ? (
            myPatient.status === STATUS.DONE || myPatient.status === STATUS.ARCHIVED
              ? (
                <>
                  <div className="rx-header">
                    <div className="rx-title">📋 Prescription</div>
                    <div className="rx-date">{myPatient.lastVisit ? fmtD(myPatient.lastVisit) : ''}</div>
                  </div>
 
                  {myPatient.diagnosis
                    ? <div className="rx-diag">Diagnosis: {myPatient.diagnosis}</div>
                    : <div className="rx-diag" style={{ opacity: 0.4 }}>No diagnosis recorded</div>}
 
                  {myPatient.medicines?.length > 0 ? (
                    <>
                      <div className="rx-meds-title">Medicines</div>
                      {myPatient.medicines.map((m, i) => (
                        <div key={i} className="rx-med-item">
                          <div className="med-name">{m.name}</div>
                          <div className="med-freq">{m.freq}</div>
                          <div className="med-dur">{m.dur}</div>
                        </div>
                      ))}
                    </>
                  ) : <div className="no-rx" style={{ margin: '12px 0' }}>No medicines prescribed</div>}
 
                  {myPatient.rxNotes  && <div className="rx-notes-block">{myPatient.rxNotes}</div>}
                  {myPatient.followup && <div className="rx-followup">🔄 Follow-up: {myPatient.followup}</div>}
 
                  {/* Previous visits collapsible */}
                  {myPatient.visits && Object.values(myPatient.visits).length > 1 && (
                    <details style={{ marginTop: 16 }}>
                      <summary style={{ fontSize: 13, cursor: 'pointer', color: 'var(--teal-400)', marginBottom: 8 }}>
                        Previous visits ({Object.values(myPatient.visits).length - 1})
                      </summary>
                      {Object.values(myPatient.visits)
                        .sort((a, b) => b.date - a.date)
                        .slice(1)
                        .map((v, i) => (
                          <div key={i} style={{ padding: '10px 0', borderTop: '1px solid rgba(255,255,255,.08)' }}>
                            <div style={{ fontSize: 12, opacity: 0.5 }}>{fmtD(v.date)}</div>
                            {v.diagnosis && <div style={{ fontSize: 14, marginTop: 4 }}>🔍 {v.diagnosis}</div>}
                            {v.medicines?.map((m, j) => (
                              <div key={j} style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>• {m.name} — {m.freq} × {m.dur}</div>
                            ))}
                          </div>
                        ))}
                    </details>
                  )}
 
                  <button type="button" onClick={() => window.print()}
                    style={{ marginTop: 16, width: '100%', padding: 10, background: 'rgba(29,158,117,.15)', border: '1px solid rgba(29,158,117,.3)', borderRadius: 10, color: '#5DCAA5', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                    🖨️ Print prescription
                  </button>
                </>
              ) : (
                <div className="no-rx">
                  {myPatient.status === STATUS.WAITING   && 'Your prescription will appear here after your consultation.'}
                  {myPatient.status === STATUS.CALLED    && 'Please proceed to the doctor\'s room — your slot is ready.'}
                  {myPatient.status === STATUS.CONSULTING && 'Consultation in progress — prescription will appear once complete.'}
                </div>
              )
          ) : (
            <div className="no-rx">
              Your visit details will appear here once the receptionist registers you.
            </div>
          )}
        </div>
 
        {/* My registration card */}
        {myPatient && (
          <div className="details-card">
            <div className="details-title">My registration</div>
            {[
              ['Token',       tkn(myPatient.token)],
              ['Name',        myPatient.name],
              ['Age',         myPatient.age    || '—'],
              ['Gender',      myPatient.gender || '—'],
              ['Blood group', myPatient.blood  || '—'],
              ['Phone',       myPatient.phone  || '—'],
              ['Fee',         `₹${myPatient.fee || 0} (${myPatient.payMode || 'Cash'}) — ${myPatient.paid ? '✓ Paid' : '⏳ Pending'}`],
              ['Registered',  fmtT(myPatient.addedAt)],
            ].map(([k, v]) => (
              <div key={k} className="detail-row">
                <span className="detail-key">{k}</span>
                <span className="detail-val">{v}</span>
              </div>
            ))}
          </div>
        )}
      </main>
 
      {toast && <div className="toast-wrap"><div className={`toast ${toast.type}`}>{toast.msg}</div></div>}
    </div>
  );
}