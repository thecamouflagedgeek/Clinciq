import { useEffect, useState, createContext, useContext } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { get, ref } from 'firebase/database';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ReceptionistPage from './pages/ReceptionistPage';
import DoctorPage from './pages/DoctorPage';
import PatientPage from './pages/PatientPage';
import PatientDisplayPage from './pages/PatientDisplayPage';
import AnalyticsPage from './pages/AnalyticsPage';

const AuthContext = createContext({ user: null, role: null, loading: true });
export const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, role: null, loading: true });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({ user: null, role: null, loading: false });
        return;
      }
      try {
        const snap = await get(ref(db, `users/${user.uid}/role`));
        setState({ user, role: snap.exists() ? snap.val() : null, loading: false });
      } catch (error) {
        console.error(error);
        setState({ user, role: null, loading: false });
      }
    });
    return unsubscribe;
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

function RequireAuth({ children, role }) {
  const authState = useAuth();

  // Allow token-based access for patients
  if (role === 'patient' && localStorage.getItem('patientToken')) {
    return children;
  }

  if (authState.loading) {
    return <div className="page-shell"><div className="spinner-overlay">Loading…</div></div>;
  }
  if (!authState.user) {
    return <Navigate to="/login" replace />;
  }
  if (role && authState.role !== role) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/receptionist"
          element={
            <RequireAuth role="receptionist">
              <ReceptionistPage />
            </RequireAuth>
          }
        />
        <Route
          path="/analytics"
          element={
            <RequireAuth role="receptionist">
              <AnalyticsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/doctor"
          element={
            <RequireAuth role="doctor">
              <DoctorPage />
            </RequireAuth>
          }
        />
        <Route
          path="/patient"
          element={
            <RequireAuth role="patient">
              <PatientPage />
            </RequireAuth>
          }
        />
        <Route path="/display" element={<PatientDisplayPage />} />
        <Route path="/patient-display" element={<PatientDisplayPage />} />
        <Route path="/waiting-room" element={<PatientDisplayPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
