import { useState, useCallback } from 'react';
import { useBackendAnalytics } from '../lib/backend';
import { STATUS, tkn } from '../lib/utils';

/* ══════════════════════════════════════════════════════════════════
   STATUS BADGE (self-contained — no dependency on parent file)
══════════════════════════════════════════════════════════════════ */
function StatusBadge({ status, t }) {
  const map = {
    [STATUS.CALLED]:     { label: 'Called',     bg: 'rgba(239,159,39,0.15)', color: '#EF9F27' },
    [STATUS.CONSULTING]: { label: 'Consulting', bg: 'rgba(27,171,139,0.15)', color: '#1BAB8B' },
    [STATUS.DONE]:       { label: 'Done',       bg: t.SURFACE2,              color: t.MUTED },
    [STATUS.ARCHIVED]:   { label: 'Archived',   bg: t.SURFACE,               color: t.MUTED },
  };
  const s = map[status] || { label: 'Waiting', bg: 'rgba(27,171,139,0.08)', color: 'rgba(27,171,139,0.7)' };
  return (
    <span style={{ background: s.bg, color: s.color, padding: '3px 10px', borderRadius: 50, fontSize: 11, fontWeight: 700, letterSpacing: 0.6 }}>
      {s.label}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════════════
   SVG BAR CHART
══════════════════════════════════════════════════════════════════ */
function BarChart({ data, t, color = '#1BAB8B', height = 160, prefix = '', suffix = '' }) {
  if (!data.length) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.MUTED, fontSize: 13 }}>
        No data yet
      </div>
    );
  }
  const max = Math.max(...data.map(d => d.value), 1);
  const W = 560, H = height, PAD_L = 44, PAD_B = 28, PAD_T = 12, PAD_R = 8;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_B - PAD_T;
  const barW = Math.max(8, Math.floor(plotW / data.length) - 4);
  const gap  = Math.floor(plotW / data.length);
  const yTicks = 4;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height, display: 'block' }}>
      {Array.from({ length: yTicks + 1 }, (_, i) => {
        const y = PAD_T + (plotH * (yTicks - i) / yTicks);
        const val = Math.round(max * i / yTicks);
        return (
          <g key={i}>
            <line x1={PAD_L} x2={W - PAD_R} y1={y} y2={y} stroke={t.BORDER} strokeWidth={1} />
            <text x={PAD_L - 6} y={y + 4} textAnchor="end" fontSize={9} fill={t.MUTED}>{prefix}{val}{suffix}</text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const bh = Math.max(2, (d.value / max) * plotH);
        const x  = PAD_L + i * gap + (gap - barW) / 2;
        const y  = PAD_T + plotH - bh;
        const isLast = i === data.length - 1;
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={bh} fill={isLast ? color : t.CHART_FILL} rx={3} style={{ transition: 'height 0.4s ease' }} />
            {(isLast || data.length <= 14) && (
              <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize={9} fill={isLast ? color : t.MUTED} fontWeight={700}>
                {prefix}{d.value > 999 ? `${(d.value / 1000).toFixed(1)}k` : d.value}{suffix}
              </text>
            )}
            <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize={9} fill={t.MUTED}>{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════
   SUMMARY CARD
══════════════════════════════════════════════════════════════════ */
function SummaryCard({ label, value, sub, color, t }) {
  return (
    <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '18px 20px', textAlign: 'center' }}>
      <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: -1, color: color || t.TEAL, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 11, color: t.MUTED, marginTop: 5, fontWeight: 600, letterSpacing: 0.4 }}>{label}</div>
      {sub && <div style={{ fontSize: 10, color: t.MUTED, marginTop: 3, opacity: 0.7 }}>{sub}</div>}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   ANALYTICS MODAL — main export
   Props:
     allPatients : object keyed by patientId, same shape used elsewhere in the app
     theme       : the theme object produced by mkTheme(isDark) in the parent
     onClose     : () => void
══════════════════════════════════════════════════════════════════ */
export default function AnalyticsModal({ allPatients, theme: t, onClose }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [medSort, setMedSort] = useState('count'); // 'count' | 'qty'

  // Ledger filters
  const [filterName,   setFilterName]   = useState('');
  const [filterFrom,   setFilterFrom]   = useState('');
  const [filterTo,     setFilterTo]     = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAge,    setFilterAge]    = useState('');
  const filters = { filterName, filterFrom, filterTo, filterStatus, filterAge };
  const { data: analytics } = useBackendAnalytics({ allPatients, filters, medSort });
  const allEntries = analytics?.entries ?? [];
  const byDay = analytics?.byDay ?? [];
  const revenueChart = analytics?.revenueChart ?? [];
  const patientChart = analytics?.patientChart ?? [];
  const ageBuckets = analytics?.ageBuckets ?? [];
  const sortedMeds = analytics?.sortedMeds ?? [];
  const topMedByCount = analytics?.topMedByCount ?? null;
  const topMedByQty = analytics?.topMedByQty ?? null;
  const genderCounts = analytics?.genderCounts ?? {};
  const totalRevenue = analytics?.totalRevenue ?? 0;
  const totalPatients = analytics?.totalPatients ?? 0;
  const pendingPayment = analytics?.pendingPayment ?? 0;
  const pendingRevenue = analytics?.pendingRevenue ?? 0;
  const avgPerDay = analytics?.avgPerDay ?? 0;
  const avgRevenuePerDay = analytics?.avgRevenuePerDay ?? 0;
  const bestDay = analytics?.bestDay ?? null;
  const ledger = analytics?.ledger ?? [];

  const clearFilters = useCallback(() => {
    setFilterName(''); setFilterStatus(''); setFilterAge(''); setFilterFrom(''); setFilterTo('');
  }, []);

  const exportCSV = useCallback(() => {
    const headers = ['Token', 'Name', 'Date', 'Age', 'Gender', 'Phone', 'Complaint', 'Fee', 'Paid', 'Status'];
    const rows = ledger.map(([, p]) => [
      tkn(p.token), p.name,
      p.addedAt ? new Date(p.addedAt).toLocaleDateString('en-IN') : '',
      p.age || '', p.gender || '', p.phone || '', p.complaint || '',
      p.fee || 0, p.paid ? 'Yes' : 'No', p.status || 'Waiting',
    ]);
    const csv = [headers, ...rows]
      .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `patients_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [ledger]);

  const inputSx = {
    padding: '9px 13px', borderRadius: 10, fontSize: 12, fontFamily: 'inherit',
    background: t.INPUT_BG, border: `1px solid ${t.BORDER}`, color: t.TEXT, outline: 'none',
  };

  const sections = ['overview', 'revenue', 'patients', 'medicines', 'ledger'];

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        padding: '32px 20px', overflowY: 'auto',
      }}
    >
      <div style={{
        background: t.MODAL_BG, border: '1px solid rgba(27,171,139,0.22)',
        borderRadius: 24, width: '100%', maxWidth: 1020,
        padding: '32px', boxShadow: '0 32px 80px rgba(0,0,0,0.5)',
        animation: 'modalIn 0.25s ease',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: -0.6, color: t.TEXT }}>Analytics</div>
            <div style={{ fontSize: 13, color: t.MUTED, marginTop: 3 }}>{totalPatients} patients · All time</div>
          </div>
          <button type="button" onClick={onClose}
            style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 12, color: t.MUTED, fontSize: 20, width: 42, height: 42, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}
          >×</button>
        </div>

        {/* Section tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 28, flexWrap: 'wrap' }}>
          {sections.map(s => (
            <button key={s} type="button" onClick={() => setActiveSection(s)}
              style={{
                padding: '8px 18px', borderRadius: 50, fontSize: 11, fontWeight: 700,
                letterSpacing: 0.8, textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit',
                background: activeSection === s ? '#1BAB8B' : t.SURFACE,
                border: `1px solid ${activeSection === s ? '#1BAB8B' : t.BORDER}`,
                color: activeSection === s ? '#fff' : t.MUTED,
                transition: 'all 0.18s',
              }}
            >{s}</button>
          ))}
        </div>

        {/* ── OVERVIEW ── */}
        {activeSection === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 14 }}>
              <SummaryCard t={t} label="Total revenue" value={`₹${totalRevenue.toLocaleString('en-IN')}`} sub="All paid visits" color="#1BAB8B" />
              <SummaryCard t={t} label="Total patients" value={totalPatients} sub={`T001–${tkn(totalPatients)}`} color={t.TEXT} />
              <SummaryCard t={t} label="Avg patients / day" value={avgPerDay} sub={`Over ${byDay.length} days`} color={t.TEXT} />
              <SummaryCard t={t} label="Avg revenue / day" value={`₹${avgRevenuePerDay.toLocaleString('en-IN')}`} sub="Across active days" color={t.TEXT} />
              <SummaryCard t={t} label="Pending dues" value={`₹${pendingRevenue.toLocaleString('en-IN')}`} sub={`${pendingPayment} unpaid`} color="#EF9F27" />
              <SummaryCard t={t} label="Best day" value={bestDay ? `₹${bestDay[1].revenue.toLocaleString('en-IN')}` : '—'} sub={bestDay ? new Date(bestDay[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''} color="#1BAB8B" />
              <SummaryCard t={t} label="Most prescribed" value={topMedByCount?.name || '—'} sub={topMedByCount ? `${topMedByCount.count}× prescribed` : ''} color="#1BAB8B" />
              <SummaryCard t={t} label="Highest qty dispensed" value={topMedByQty?.name || '—'} sub={topMedByQty ? `${topMedByQty.totalQty} units total` : ''} color="#1BAB8B" />
            </div>

            <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '20px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 14 }}>Revenue by day (last 20)</div>
              <BarChart t={t} data={revenueChart.slice(-20)} prefix="₹" height={140} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '20px 24px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 14 }}>Age distribution</div>
                <BarChart t={t} data={ageBuckets} height={130} />
              </div>
              <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '20px 24px' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 14 }}>Top 5 medicines</div>
                {sortedMeds.slice(0, 5).map((m, i) => {
                  const pct = sortedMeds[0] ? (m.count / sortedMeds[0].count) * 100 : 0;
                  return (
                    <div key={i} style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: t.TEXT }}>{m.name}</span>
                        <span style={{ fontSize: 11, color: '#1BAB8B', fontWeight: 700 }}>{m.count}× · {m.totalQty} units</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 3, background: t.BORDER, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: '#1BAB8B', borderRadius: 3, transition: 'width 0.6s ease' }} />
                      </div>
                    </div>
                  );
                })}
                {!sortedMeds.length && <div style={{ color: t.MUTED, fontSize: 13 }}>No prescriptions recorded</div>}
              </div>
            </div>
          </div>
        )}

        {/* ── REVENUE ── */}
        {activeSection === 'revenue' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '22px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 16 }}>Daily revenue (all time)</div>
              <BarChart t={t} data={revenueChart} prefix="₹" height={200} />
            </div>
            <div style={{ overflowX: 'auto', borderRadius: 14, border: `1px solid ${t.BORDER}` }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'rgba(27,171,139,0.07)', borderBottom: `1px solid ${t.BORDER}` }}>
                    {['Date', 'Patients', 'Revenue', 'Paid', 'Pending'].map(h => (
                      <th key={h} style={{ padding: '11px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, letterSpacing: 0.8, color: t.MUTED, textTransform: 'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...byDay].reverse().map(([key, v]) => {
                    const paid = v.paid || 0;
                    const pending = v.pending || 0;
                    return (
                      <tr key={key} style={{ borderBottom: `1px solid ${t.BORDER}` }}
                        onMouseEnter={e => e.currentTarget.style.background = t.SURFACE}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={{ padding: '11px 16px', fontWeight: 600, color: t.TEXT }}>
                          {new Date(key).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                        </td>
                        <td style={{ padding: '11px 16px', color: t.MUTED }}>{v.patients}</td>
                        <td style={{ padding: '11px 16px', fontWeight: 700, color: '#1BAB8B' }}>₹{v.revenue.toLocaleString('en-IN')}</td>
                        <td style={{ padding: '11px 16px', color: '#1BAB8B' }}>{paid}</td>
                        <td style={{ padding: '11px 16px', color: pending > 0 ? '#EF9F27' : t.MUTED }}>{pending}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!byDay.length && <div style={{ textAlign: 'center', padding: '48px 0', color: t.MUTED, fontSize: 13 }}>No revenue recorded yet</div>}
            </div>
          </div>
        )}

        {/* ── PATIENTS VOLUME ── */}
        {activeSection === 'patients' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '22px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 16 }}>Patient volume by day</div>
              <BarChart t={t} data={patientChart} height={200} />
            </div>
            <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '22px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 16 }}>Age distribution</div>
              <BarChart t={t} data={ageBuckets} height={180} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap', gap: 8 }}>
                {ageBuckets.map(b => (
                  <div key={b.label} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#1BAB8B' }}>{b.value}</div>
                    <div style={{ fontSize: 10, color: t.MUTED }}>{b.label}</div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '22px 24px' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT, marginBottom: 16 }}>Gender split</div>
              {(() => {
                const total = allEntries.length || 1;
                const colors = { Male: '#1BAB8B', Female: '#a78bfa', Other: '#EF9F27', Unknown: 'rgba(150,150,150,0.4)' };
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {Object.entries(genderCounts).filter(([, v]) => v > 0).map(([g, v]) => (
                      <div key={g}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: t.TEXT }}>{g}</span>
                          <span style={{ fontSize: 12, color: colors[g] || '#1BAB8B', fontWeight: 700 }}>{v} ({Math.round(v / total * 100)}%)</span>
                        </div>
                        <div style={{ height: 7, borderRadius: 4, background: t.BORDER, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${v / total * 100}%`, background: colors[g] || '#1BAB8B', borderRadius: 4, transition: 'width 0.6s ease' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* ── MEDICINES ── */}
        {activeSection === 'medicines' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {sortedMeds.length ? (
              <>
                <div style={{ background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 16, padding: '22px 24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: t.TEXT }}>
                      {medSort === 'qty' ? 'Highest quantity dispensed (top 15)' : 'Prescription frequency (top 15)'}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {[{ k: 'count', l: 'By frequency' }, { k: 'qty', l: 'By quantity' }].map(opt => (
                        <button key={opt.k} type="button" onClick={() => setMedSort(opt.k)}
                          style={{
                            padding: '6px 14px', borderRadius: 50, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                            background: medSort === opt.k ? '#1BAB8B' : t.SURFACE2,
                            border: `1px solid ${medSort === opt.k ? '#1BAB8B' : t.BORDER}`,
                            color: medSort === opt.k ? '#fff' : t.MUTED,
                          }}
                        >{opt.l}</button>
                      ))}
                    </div>
                  </div>
                  <BarChart
                    t={t}
                    data={sortedMeds.slice(0, 15).map(m => ({ label: m.name.split(' ')[0], value: medSort === 'qty' ? m.totalQty : m.count }))}
                    height={180}
                  />
                </div>
                <div style={{ overflowX: 'auto', borderRadius: 14, border: `1px solid ${t.BORDER}` }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'rgba(27,171,139,0.07)', borderBottom: `1px solid ${t.BORDER}` }}>
                        {['#', 'Medicine', 'Times Prescribed', 'Total Qty', 'Avg Qty/Rx'].map(h => (
                          <th key={h} style={{ padding: '11px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, letterSpacing: 0.7, color: t.MUTED, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedMeds.map((m, i) => (
                        <tr key={i} style={{ borderBottom: `1px solid ${t.BORDER}` }}
                          onMouseEnter={e => e.currentTarget.style.background = t.SURFACE}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          <td style={{ padding: '11px 16px', fontWeight: 800, color: i < 3 ? '#1BAB8B' : t.MUTED, fontSize: 12 }}>#{i + 1}</td>
                          <td style={{ padding: '11px 16px', fontWeight: 600, color: t.TEXT }}>{m.name}</td>
                          <td style={{ padding: '11px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ height: 6, width: `${Math.round((m.count / sortedMeds[0].count) * 80)}px`, minWidth: 4, background: '#1BAB8B', borderRadius: 3, opacity: 0.7 }} />
                              <span style={{ color: '#1BAB8B', fontWeight: 700 }}>{m.count}</span>
                            </div>
                          </td>
                          <td style={{ padding: '11px 16px', color: t.TEXT, fontWeight: 600 }}>{m.totalQty}</td>
                          <td style={{ padding: '11px 16px', color: t.MUTED }}>{(m.totalQty / m.count).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 0', color: t.MUTED, fontSize: 14 }}>
                No prescription data found.<br />
                <span style={{ fontSize: 12, opacity: 0.6 }}>Medicines appear here once doctors save prescriptions.</span>
              </div>
            )}
          </div>
        )}

        {/* ── LEDGER ── */}
        {activeSection === 'ledger' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', background: t.SURFACE, border: `1px solid ${t.BORDER}`, borderRadius: 14, padding: '16px 18px' }}>
              <input type="text" placeholder="🔍 Name…" value={filterName} onChange={e => setFilterName(e.target.value)} style={{ ...inputSx, flex: '1 1 160px' }} />
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputSx, cursor: 'pointer' }}>
                <option value="">All statuses</option>
                <option value={STATUS.WAITING}>Waiting</option>
                <option value={STATUS.CALLED}>Called</option>
                <option value={STATUS.CONSULTING}>Consulting</option>
                <option value={STATUS.DONE}>Done</option>
                <option value={STATUS.ARCHIVED}>Archived</option>
              </select>
              <select value={filterAge} onChange={e => setFilterAge(e.target.value)} style={{ ...inputSx, cursor: 'pointer' }}>
                <option value="">All ages</option>
                <option value="0-10">0–10</option>
                <option value="11-20">11–20</option>
                <option value="21-30">21–30</option>
                <option value="31-40">31–40</option>
                <option value="41-50">41–50</option>
                <option value="51-60">51–60</option>
                <option value="61-70">61–70</option>
                <option value="71-999">71+</option>
              </select>
              <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} style={inputSx} title="From date" />
              <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} style={inputSx} title="To date" />
              {(filterName || filterStatus || filterAge || filterFrom || filterTo) && (
                <button type="button" onClick={clearFilters}
                  style={{ ...inputSx, cursor: 'pointer', color: '#EF9F27', border: '1px solid rgba(239,159,39,0.35)', background: 'rgba(239,159,39,0.08)', whiteSpace: 'nowrap' }}
                >Clear all</button>
              )}
              <button type="button" onClick={exportCSV}
                style={{ ...inputSx, cursor: 'pointer', color: '#1BAB8B', border: '1px solid rgba(27,171,139,0.35)', background: 'rgba(27,171,139,0.08)', whiteSpace: 'nowrap', fontWeight: 700, marginLeft: 'auto' }}
              >⬇ Export CSV</button>
            </div>
            <div style={{ fontSize: 12, color: t.MUTED }}>
              Showing <span style={{ color: '#1BAB8B', fontWeight: 700 }}>{ledger.length}</span> of {allEntries.length} patients
            </div>
            <div style={{ overflowX: 'auto', borderRadius: 14, border: `1px solid ${t.BORDER}` }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'rgba(27,171,139,0.07)', borderBottom: `1px solid ${t.BORDER}` }}>
                    {['Token', 'Name', 'Date', 'Age/Sex', 'Phone', 'Complaint', 'Fee', 'Paid', 'Status'].map(h => (
                      <th key={h} style={{ padding: '11px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, letterSpacing: 0.7, color: t.MUTED, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ledger.map(([id, p]) => (
                    <tr key={id} style={{ borderBottom: `1px solid ${t.BORDER}` }}
                      onMouseEnter={e => e.currentTarget.style.background = t.SURFACE}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '11px 14px', fontWeight: 800, color: '#1BAB8B', fontSize: 12 }}>{tkn(p.token)}</td>
                      <td style={{ padding: '11px 14px', fontWeight: 600, color: t.TEXT, whiteSpace: 'nowrap' }}>{p.name}</td>
                      <td style={{ padding: '11px 14px', color: t.MUTED, fontSize: 12, whiteSpace: 'nowrap' }}>{p.addedAt ? new Date(p.addedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</td>
                      <td style={{ padding: '11px 14px', color: t.MUTED }}>{p.age || '—'}/{(p.gender || '—').charAt(0)}</td>
                      <td style={{ padding: '11px 14px', color: t.MUTED, fontSize: 12 }}>{p.phone || '—'}</td>
                      <td style={{ padding: '11px 14px', color: t.MUTED, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.complaint || '—'}</td>
                      <td style={{ padding: '11px 14px', fontWeight: 600, color: t.TEXT }}>₹{p.fee || 0}</td>
                      <td style={{ padding: '11px 14px' }}>
                        <span style={{ color: p.paid ? '#1BAB8B' : '#EF9F27', fontWeight: 700, fontSize: 11 }}>{p.paid ? '✓' : '○'}</span>
                      </td>
                      <td style={{ padding: '11px 14px' }}><StatusBadge status={p.status} t={t} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!ledger.length && <div style={{ textAlign: 'center', padding: '48px 0', color: t.MUTED, fontSize: 13 }}>No patients match</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
