import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AnalyticsModal from './Analytics';
import { useClinicData, useToast } from '../lib/hooks';
import { STATUS } from '../lib/utils';

const mkTheme = (dark) => ({
  SURFACE: dark ? 'rgba(255,255,255,0.06)' : '#ffffff',
  SURFACE2: dark ? 'rgba(255,255,255,0.09)' : '#f4fbf7',
  MODAL_BG: dark ? 'rgba(14, 24, 39, 0.95)' : '#f9fffb',
  BORDER: dark ? 'rgba(255,255,255,0.08)' : 'rgba(27,171,139,0.15)',
  TEXT: dark ? 'rgba(255,255,255,0.92)' : '#0D1B2A',
  MUTED: dark ? 'rgba(255,255,255,0.55)' : 'rgba(13,27,42,0.52)',
  INPUT_BG: dark ? 'rgba(0,0,0,0.15)' : '#eef9ef',
  CHART_FILL: dark ? 'rgba(27,171,139,0.24)' : 'rgba(27,171,139,0.18)',
  TEAL: '#1BAB8B',
});

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const { status, queue, allPatients } = useClinicData();
  const [isDark, setIsDark] = useState(true);
  const theme = useMemo(() => mkTheme(isDark), [isDark]);

  return (
    <div style={{ minHeight: '100vh', background: isDark ? '#0D1B2A' : '#ECF8F1', color: theme.TEXT, fontFamily: "'Inter', sans-serif", padding: 0 }}>
      <div style={{ position: 'fixed', top: 16, left: 16, zIndex: 100 }}>
        <button
          type="button"
          onClick={() => navigate('/receptionist')}
          style={{
            background: theme.SURFACE, border: `1px solid ${theme.BORDER}`, borderRadius: 999,
            color: theme.TEXT, padding: '10px 16px', cursor: 'pointer', fontWeight: 700,
          }}
        >
          ← Back to reception
        </button>
      </div>
      <div style={{ padding: '28px 24px 24px', display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => setIsDark((flag) => !flag)}
          style={{
            width: 52, height: 28, borderRadius: 50, border: `1px solid ${theme.BORDER}`,
            background: isDark ? 'rgba(27,171,139,0.15)' : 'rgba(27,171,139,0.1)',
            cursor: 'pointer', position: 'relative', padding: 0,
          }}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <span style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', opacity: isDark ? 0.4 : 1 }}>☀️</span>
          <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', opacity: isDark ? 1 : 0.4 }}>🌙</span>
          <span style={{
            position: 'absolute', top: 4, width: 20, height: 20, borderRadius: '50%', background: theme.TEAL,
            left: isDark ? 28 : 4, transition: 'left 0.3s',
          }} />
        </button>
      </div>
      <AnalyticsModal allPatients={allPatients} theme={theme} onClose={() => navigate('/receptionist')} />
    </div>
  );
}
