import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { get, ref, set, update } from 'firebase/database';
import { auth, db } from '../lib/firebase';

const ROLES = [
  { id: 'receptionist', label: 'Receptionist', icon: '🗂️' },
  { id: 'doctor',       label: 'Doctor',        icon: '👨‍⚕️' },
  { id: 'patient',      label: 'Patient',        icon: '🧑‍🤝‍🧑' },
];

const DEMO = [
  { role: 'receptionist', email: 'receptionist@test.com', pass: 'demo1234' },
  { role: 'doctor',       email: 'doctor@test.com',       pass: 'demo1234' },
  { role: 'patient',      token: '12' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState('receptionist');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const fill = useCallback((e, p, r, t) => { 
    setSelectedRole(r);
    if (r === 'patient') {
      setTokenInput(t || '');
    } else {
      setEmail(e || ''); 
      setPassword(p || ''); 
    }
  }, []);

  const handleLogin = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    if (selectedRole === 'patient') {
      const tStr = String(tokenInput || '').trim();
      const tNum = parseInt(tStr, 10);
      if (!tStr || isNaN(tNum)) {
        setError('Please enter a valid token number.');
        return;
      }
      localStorage.setItem('patientToken', tNum.toString());
      navigate('/patient');
      return;
    }

    if (!email.trim() || !password) { setError('Please enter email and password.'); return; }
    setLoading(true);
    try {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
      const snap = await get(ref(db, `users/${user.uid}`));

      if (!snap.exists()) {
        // First login — seed the user record
        await set(ref(db, `users/${user.uid}`), { role: selectedRole, email: email.trim(), name: email.split('@')[0] });
      } else {
        const stored = snap.val();
        if (stored.role !== selectedRole) {
          setError(`This account is registered as "${stored.role}", not "${selectedRole}".`);
          setLoading(false);
          return;
        }
      }

      navigate(`/${selectedRole}`);
    } catch (e) {
      const known = ['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential'];
      setError(known.includes(e.code) ? 'Incorrect email or password.' : e.message);
      setLoading(false);
    }
  }, [email, password, tokenInput, selectedRole, navigate]);

  return (
    <div className="page-shell login-page">
      <div className="login-wrap">
        <div className="brand">
          <div className="brand-logo">Clinic<span>Q</span></div>
          <div className="brand-sub">Dr. Sharma's Clinic · Bandra West, Mumbai</div>
        </div>
        <div className="card">
          <div className="card-title">Sign in</div>
          <div className="card-sub">Select your role to continue</div>
          <div className="role-tabs">
            {ROLES.map((r) => (
              <button key={r.id} type="button"
                className={`role-tab${selectedRole === r.id ? ' active' : ''}`}
                onClick={() => setSelectedRole(r.id)}>
                <span className="role-icon">{r.icon}</span>{r.label}
              </button>
            ))}
          </div>
          {error && <div className="error-msg">{error}</div>}
          {selectedRole === 'patient' ? (
            <div className="field">
              <label>Token Number</label>
              <input type="number" value={tokenInput} placeholder="e.g. 12"
                onChange={(e) => setTokenInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleLogin(e);
                  }
                }} />
            </div>
          ) : (
            <>
              <div className="field">
                <label>Email</label>
                <input type="email" value={email} placeholder="Enter your email" autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLogin(e);
                    }
                  }} />
              </div>
              <div className="field">
                <label>Password</label>
                <input type="password" value={password} placeholder="Enter password"
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLogin(e);
                    }
                  }} />
              </div>
            </>
          )}
          <button className="login-btn" type="button" onClick={handleLogin} disabled={loading}>
            {loading && <span className="spinner" />}
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
          <div className="demo-hint">
            <div className="demo-hint-title">Demo credentials</div>
            {DEMO.map((d) => (
              <div key={d.role} className="demo-credential">
                <span>{ROLES.find((r) => r.id === d.role)?.icon} {d.role}</span>
                <span style={{ fontSize: 11, opacity: 0.5 }}>{d.role === 'patient' ? `Token: ${d.token}` : d.email}</span>
                <button className="fill-btn" type="button" onClick={() => fill(d.email, d.pass, d.role, d.token)}>Fill</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}