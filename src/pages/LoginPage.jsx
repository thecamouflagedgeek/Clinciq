import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { get, ref, set } from 'firebase/database';
import { auth, db } from '../lib/firebase';

const TEAL = "#1BAB8B";
const DARK = "#0D1B2A";
const BG = "#EAF5F3";

const ROLES = [
  { id: 'receptionist', label: 'Receptionist', icon: '🗂️' },
  { id: 'doctor',       label: 'Doctor',        icon: '👨‍⚕️' },
  { id: 'patient',      label: 'Patient',       icon: '🧑‍🤝‍🧑' },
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
    <main style={{ 
      minHeight: "100vh", 
      background: BG, 
      fontFamily: "'Inter', sans-serif", 
      display: "flex", 
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      padding: "40px 24px",
      position: "relative",
      backgroundImage: `linear-gradient(rgba(27,171,139,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(27,171,139,0.06) 1px, transparent 1px)`,
      backgroundSize: "40px 40px"
    }}>
      
      <div style={{ width: "100%", maxWidth: 460, position: "relative", zIndex: 2 }}>
        
        {/* Brand Header */}
        <header style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ background: TEAL, borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: 18 }}>P</div>
            <h1 style={{ fontWeight: 800, fontSize: 28, color: DARK, letterSpacing: -0.5, margin: 0 }}>Clinque<span style={{ color: TEAL }}>.</span></h1>
          </div>
          <p style={{ fontSize: 13, color: "#667", fontWeight: 500, margin: 0 }}>
            Clinic Management Console · System Authorization
          </p>
        </header>

        {/* Main Glass Shell Card */}
        <section style={{ 
          background: "#fff",
          borderRadius: 24,
          boxShadow: "0 12px 64px rgba(13,27,42,0.08)",
          padding: "36px 32px",
        }}>
          
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: DARK, margin: "0 0 6px 0", letterSpacing: -0.5 }}>Access System Console</h2>
            <p style={{ fontSize: 13, color: "#889", margin: 0 }}>Select your clinical workspace assignment category below</p>
          </div>

          {/* Role Switching Custom Tabs */}
          <div style={{ 
            display: "grid", 
            gridTemplateColumns: "repeat(3, 1fr)", 
            gap: 8, 
            background: "#F0F6F5", 
            padding: 5, 
            borderRadius: 14, 
            marginBottom: 24 
          }}>
            {ROLES.map((r) => (
              <button 
                key={r.id} 
                type="button"
                onClick={() => setSelectedRole(r.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  padding: "10px 4px",
                  border: "none",
                  borderRadius: 10,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  color: selectedRole === r.id ? "#fff" : "#556",
                  background: selectedRole === r.id ? TEAL : "transparent",
                  boxShadow: selectedRole === r.id ? "0 4px 12px rgba(27,171,139,0.25)" : "none",
                  transition: "all 0.2s ease"
                }}
              >
                <span style={{ fontSize: 16 }}>{r.icon}</span>
                {r.label}
              </button>
            ))}
          </div>

          {/* Dynamic Error Banner */}
          {error && (
            <div style={{ 
              background: "#FFF2F2", 
              border: "1px solid #FCAEAE", 
              color: "#D32F2F", 
              borderRadius: 12, 
              padding: "12px 16px", 
              fontSize: 13, 
              fontWeight: 600, 
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 8
            }}>
              <span>⚡</span> {error}
            </div>
          )}

          {/* Fields Stack */}
          <div style={{ display: "flex", flexDirection: "column", gap: 18, marginBottom: 24 }}>
            {selectedRole === 'patient' ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: TEAL, letterSpacing: 0.8, textTransform: "uppercase" }}>Patient Token Stream ID</label>
                <input 
                  type="number" 
                  value={tokenInput} 
                  placeholder="e.g. 12"
                  onChange={(e) => setTokenInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLogin(e);
                    }
                  }} 
                  style={{
                    width: "100%",
                    padding: "14px 16px",
                    borderRadius: 12,
                    border: "1.5px solid #D0DDD9",
                    background: "#FDFDFD",
                    fontSize: 15,
                    fontFamily: "inherit",
                    color: DARK,
                    outline: "none"
                  }}
                />
              </div>
            ) : (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: TEAL, letterSpacing: 0.8, textTransform: "uppercase" }}>Email Matrix Account</label>
                  <input 
                    type="email" 
                    value={email} 
                    placeholder="name@clinicq.com" 
                    autoComplete="email"
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLogin(e);
                      }
                    }} 
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      borderRadius: 12,
                      border: "1.5px solid #D0DDD9",
                      background: "#FDFDFD",
                      fontSize: 15,
                      fontFamily: "inherit",
                      color: DARK,
                      outline: "none"
                    }}
                  />
                </div>
                
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: TEAL, letterSpacing: 0.8, textTransform: "uppercase" }}>Secure System Password</label>
                  <input 
                    type="password" 
                    value={password} 
                    placeholder="••••••••"
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLogin(e);
                      }
                    }} 
                    style={{
                      width: "100%",
                      padding: "14px 16px",
                      borderRadius: 12,
                      border: "1.5px solid #D0DDD9",
                      background: "#FDFDFD",
                      fontSize: 15,
                      fontFamily: "inherit",
                      color: DARK,
                      outline: "none"
                    }}
                  />
                </div>
              </>
            )}
          </div>

          {/* Submission CTA Trigger */}
          <button 
            type="button" 
            onClick={handleLogin} 
            disabled={loading}
            style={{ 
              width: "100%",
              background: DARK, 
              color: "#fff", 
              border: "none", 
              borderRadius: 50, 
              padding: "16px 28px", 
              fontWeight: 700, 
              fontSize: 15, 
              cursor: loading ? "not-allowed" : "pointer", 
              letterSpacing: 0.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              opacity: loading ? 0.7 : 1,
              transition: "all 0.2s ease"
            }}
          >
            {loading && (
              <div style={{ 
                width: 18, 
                height: 18, 
                border: "2.5px solid rgba(255,255,255,0.2)", 
                borderTopColor: "#fff", 
                borderRadius: "50%",
                animation: "spinAnim 0.8s linear infinite"
              }} />
            )}
            {loading ? 'Initializing Stream Connection…' : 'Authenticate Session →'}
          </button>

          {/* Rapid Demo Deck Container */}
          <div style={{ marginTop: 32, paddingTop: 24, borderTop: "1px solid #F0F0F0" }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#AAB", letterSpacing: 1.5, marginBottom: 14, textTransform: "uppercase" }}>
              Rapid Demo Accelerators
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {DEMO.map((d) => {
                const currentRoleConfig = ROLES.find((r) => r.id === d.role);
                return (
                  <div key={d.role} style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    justifyContent: "space-between", 
                    background: "#F8FAF9", 
                    padding: "10px 14px", 
                    borderRadius: 12,
                    border: "1px solid #EAEAEA"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <span style={{ fontSize: 16, flexShrink: 0 }}>{currentRoleConfig?.icon}</span>
                      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 12, color: DARK }}>{currentRoleConfig?.label}</span>
                        <span style={{ fontSize: 11, color: "#778", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {d.role === 'patient' ? `Token: ${d.token}` : d.email}
                        </span>
                      </div>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => fill(d.email, d.pass, d.role, d.token)}
                      style={{ 
                        background: "#fff", 
                        color: DARK, 
                        border: "1.5px solid #D0DDD9", 
                        borderRadius: 50, 
                        padding: "6px 14px", 
                        fontWeight: 700, 
                        fontSize: 11, 
                        cursor: "pointer",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.02)"
                      }}
                    >
                      Fill
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

        </section>
      </div>

      {/* Embedded Global Theme Animation Overrides */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }
        @keyframes spinAnim {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        button:hover { opacity: 0.9; }
        input:focus { border-color: ${TEAL} !important; background: #fff !important; }
      `}</style>
    </main>
  );
}