import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClinicData } from '../lib/hooks';

const mkTheme = (dark) => ({
  BG: dark ? '#030712' : '#F8FAFC',
  SURFACE: dark ? 'rgba(17, 24, 39, 0.7)' : 'rgba(255, 255, 255, 0.8)',
  CARD_BG: dark ? 'rgba(31, 41, 55, 0.4)' : '#FFFFFF',
  BORDER: dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.08)',
  TEXT: dark ? '#F3F4F6' : '#0F172A',
  MUTED: dark ? '#9CA3AF' : '#64748B',
  TEAL: '#1BAB8B',
  ACCENT_GLOW: dark ? 'rgba(27, 171, 139, 0.15)' : 'rgba(27, 171, 139, 0.06)',
  ACCENT_NEON: '#00F5D4',
  PURPLE: '#8B5CF6',
  AMBER: '#F59E0B',
  INPUT_BG: dark ? 'rgba(15, 23, 42, 0.6)' : '#F1F5F9',
  GRID: dark
    ? 'linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)'
    : 'linear-gradient(rgba(15,23,42,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.015) 1px, transparent 1px)',
});

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const { allPatients } = useClinicData();
  const [isDark, setIsDark] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDayFilter, setSelectedDayFilter] = useState('ALL');
  const theme = useMemo(() => mkTheme(isDark), [isDark]);

  /* ── 1. REAL-TIME AI-GRADE DATA CRUNCHING ENGINE ── */
  const analytics = useMemo(() => {
    const dayWise = {};
    const drugCounts = {};
    let totalRevenue = 0;
    let totalPrescriptionsCount = 0;

    Object.values(allPatients || {}).forEach((p) => {
      if (!p) return;

      // Calculate total revenue pipelines
      const patientFee = parseInt(p.fee, 10) || 0;
      if (p.paid) totalRevenue += patientFee;

      // Chronological Day-Wise Snapshot Aggregation
      if (p.addedAt) {
        const dateKey = new Date(p.addedAt).toLocaleDateString('en-US', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        
        if (!dayWise[dateKey]) {
          dayWise[dateKey] = { date: dateKey, cases: 0, revenue: 0, drugsCount: 0 };
        }
        dayWise[dateKey].cases += 1;
        if (p.paid) dayWise[dateKey].revenue += patientFee;

        // Count medicines inside this specific day
        const dayMeds = p.medicines || p.prescription;
        if (dayMeds) {
          const count = Array.isArray(dayMeds) ? dayMeds.length : (typeof dayMeds === 'string' ? dayMeds.split(/[,\n]/).length : 0);
          dayWise[dateKey].drugsCount += count;
        }
      }

      // Deep Prescription Frequency Parsing
      const meds = p.medicines || p.prescription;
      if (meds) {
        let cleanMedsList = [];
        if (Array.isArray(meds)) {
          cleanMedsList = meds.map(m => typeof m === 'string' ? m : m.name || m.drugName || '');
        } else if (typeof meds === 'string') {
          cleanMedsList = meds.split(/[,\n]/);
        }

        cleanMedsList.forEach((m) => {
          if (!m) return;
          const normalName = m.trim().replace(/[.⋮\d]/g, '').toUpperCase();
          if (normalName.length > 2) {
            drugCounts[normalName] = (drugCounts[normalName] || 0) + 1;
            totalPrescriptionsCount++;
          }
        });
      }
    });

    const sortedDrugs = Object.entries(drugCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const sortedDays = Object.values(dayWise).sort((a, b) => new Date(b.date) - new Date(a.date));
    const maxCasesInADay = Math.max(...sortedDays.map(d => d.cases), 1);

    return {
      totalRevenue,
      totalPrescriptionsCount,
      topDrugs: sortedDrugs,
      dayWiseMetrics: sortedDays,
      maxCasesInADay,
      highestPrescribedDrug: sortedDrugs[0]?.name || 'N/A'
    };
  }, [allPatients]);

  /* ── 2. HIGH-PERFORMANCE SEARCH & DYNAMIC INTERACTIVE FILTER ── */
  const filteredPatients = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return Object.entries(allPatients || {}).filter(([_, p]) => {
      if (!p) return false;

      // Apply calendar selection filtering if active
      if (selectedDayFilter !== 'ALL' && p.addedAt) {
        const pDate = new Date(p.addedAt).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
        if (pDate !== selectedDayFilter) return false;
      }

      if (!query) return true;

      const matchesName = p.name?.toLowerCase().includes(query);
      const matchesPhone = p.phone?.includes(query);
      const matchesComplaint = p.complaint?.toLowerCase().includes(query);
      const matchesMeds = JSON.stringify(p.medicines || p.prescription || '').toLowerCase().includes(query);

      return matchesName || matchesPhone || matchesComplaint || matchesMeds;
    });
  }, [allPatients, searchQuery, selectedDayFilter]);

  return (
    <div style={{
      minHeight: '100vh',
      background: theme.BG,
      color: theme.TEXT,
      fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
      padding: '32px',
      position: 'relative',
      overflowX: 'hidden',
      transition: 'background 0.3s ease'
    }}>
      {/* Premium Digital Canvas Cyber Grid Gridlines */}
      <div style={{ position: 'absolute', inset: 0, backgroundImage: theme.GRID, backgroundSize: '32px 32px', opacity: 0.7, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: '-10%', left: '30%', width: '500px', height: '500px', background: theme.ACCENT_GLOW, filter: 'blur(120px)', borderRadius: '50%', pointerEvents: 'none' }} />

      {/* ── METADATA HEADER CONSOLE ── */}
      <header style={{ position: 'relative', zIndex: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32, background: theme.SURFACE, backdropFilter: 'blur(16px)', border: `1px solid ${theme.BORDER}`, borderRadius: '20px', padding: '16px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <button
            type="button"
            onClick={() => navigate('/receptionist')}
            className="premium-btn"
            style={{
              background: 'rgba(27, 171, 139, 0.1)', border: `1px solid ${theme.TEAL}`, borderRadius: '12px',
              color: theme.TEAL, padding: '10px 18px', cursor: 'pointer', fontWeight: 700, fontSize: '13px',
              display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s'
            }}
          >
            <i className="ti ti-arrow-left-dashed" style={{ fontSize: '16px' }} /> Return to Deck
          </button>
          <div style={{ height: '30px', width: '1px', background: theme.BORDER }} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, letterSpacing: '-0.5px' }}>Command Analytics</h1>
              <span style={{ background: 'linear-gradient(45deg, #1BAB8B, #00F5D4)', width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block', animation: 'pulse 2s infinite' }} />
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: theme.MUTED, fontWeight: 500 }}>Live transactional metrics and telemetry from patient records</p>
          </div>
        </div>

        {/* Custom Glass Theme Switcher Toggle */}
        <button
          type="button"
          onClick={() => setIsDark(!isDark)}
          style={{
            width: '60px', height: '30px', borderRadius: '100px', border: `1px solid ${theme.BORDER}`,
            background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
            cursor: 'pointer', position: 'relative', padding: 0
          }}
        >
          <span style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px' }}>☀️</span>
          <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px' }}>🌙</span>
          <div style={{
            position: 'absolute', top: '3px', width: '22px', height: '22px', borderRadius: '50%', background: theme.TEAL,
            left: isDark ? '33px' : '3px', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 2px 8px rgba(27,171,139,0.4)'
          }} />
        </button>
      </header>

      {/* ── HIGH LEVEL KPI PERFORMANCE HERO BLOCKS ── */}
      <section style={{ position: 'relative', zIndex: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '28px' }}>
        {[
          { title: 'Gross Clinic Intake', value: `₹${analytics.totalRevenue.toLocaleString('en-IN')}`, icon: 'ti-activity-heartbeat', color: theme.TEAL, sub: 'Cleared invoice settlement volume' },
          { title: 'Top-Volume Drug', value: analytics.highestPrescribedDrug, icon: 'ti-pill', color: theme.PURPLE, sub: 'Highest frequency molecule profile' },
          { title: 'Prescription Volume', value: `${analytics.totalPrescriptionsCount} Meds`, icon: 'ti-report-medical', color: theme.AMBER, sub: 'Total drug capsule allocations' },
          { title: 'Timeline Samples', value: `${analytics.dayWiseMetrics.length} Active Days`, icon: 'ti-calendar-stats', color: '#3B82F6', sub: 'Chronological timeline groups' }
        ].map((card, idx) => (
          <div key={idx} style={{ background: theme.SURFACE, backdropFilter: 'blur(20px)', border: `1px solid ${theme.BORDER}`, borderRadius: '18px', padding: '24px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: theme.MUTED, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{card.title}</span>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: `${card.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className={`ti ${card.icon}`} style={{ fontSize: '18px', color: card.color }} />
              </div>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 800, color: theme.TEXT, letterSpacing: '-0.5px', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.value}</div>
            <div style={{ fontSize: '11px', color: theme.MUTED, fontWeight: 500 }}>{card.sub}</div>
          </div>
        ))}
      </section>

      {/* ── CORE SYSTEM WORKBENCH SPLIT GRID ── */}
      <main style={{ position: 'relative', zIndex: 10, display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }} className="analytics-core-layout">
        
        {/* LEFT RUNTIME OPERATIONAL LABS PANEL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* LAB 1: PRESCRIPTION DATA MINING INSIGHTS */}
          <div style={{ background: theme.SURFACE, backdropFilter: 'blur(20px)', border: `1px solid ${theme.BORDER}`, borderRadius: '20px', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <i className="ti ti-chart-bar" style={{ color: theme.PURPLE }} /> Highest Number of Drugs Prescribed
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '11px', color: theme.MUTED }}>Algorithmic distribution of the most heavily prescribed molecules</p>
              </div>
              <span style={{ fontSize: '11px', fontWeight: 700, color: theme.PURPLE, background: `${theme.PURPLE}15`, padding: '4px 10px', borderRadius: '20px' }}>Live Ranking Matrix</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {analytics.topDrugs.length > 0 ? (
                analytics.topDrugs.slice(0, 5).map((drug, idx) => {
                  const percentageOfMax = Math.round((drug.count / analytics.topDrugs[0].count) * 100);
                  return (
                    <div key={drug.name} className="interactive-row" style={{ padding: '14px', background: theme.CARD_BG, border: `1px solid ${theme.BORDER}`, borderRadius: '12px', position: 'relative', transition: 'transform 0.2s' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', position: 'relative', zIndex: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontStyle: 'normal', fontWeight: 800, fontSize: '11px', background: idx === 0 ? 'linear-gradient(45deg, #F59E0B, #D97706)' : theme.BORDER, color: idx === 0 ? '#FFF' : theme.TEXT, width: '22px', height: '22px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {idx + 1}
                          </span>
                          <span style={{ fontSize: '13px', fontWeight: 700, letterSpacing: '-0.2px' }}>{drug.name}</span>
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: theme.TEXT }}>{drug.count} times Given</span>
                      </div>
                      {/* Premium Fluid Progress Bar Indicator */}
                      <div style={{ height: '6px', background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)', borderRadius: '100px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${percentageOfMax}%`, background: idx === 0 ? 'linear-gradient(90deg, #8B5CF6, #1BAB8B)' : theme.TEAL, borderRadius: '100px', transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }} />
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ textAlign: 'center', padding: '32px', color: theme.MUTED, fontSize: '13px' }}>No medical logs parsed yet.</div>
              )}
            </div>
          </div>

          {/* LAB 2: DAY-WISE CHRONOLOGICAL PERFORMANCE STATS */}
          <div style={{ background: theme.SURFACE, backdropFilter: 'blur(20px)', border: `1px solid ${theme.BORDER}`, borderRadius: '20px', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <i className="ti ti-calendar-event" style={{ color: theme.TEAL }} /> Day-Wise Telemetry Insights
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '11px', color: theme.MUTED }}>Click any record block to lock the engine filters to that target calendar day</p>
              </div>
              {selectedDayFilter !== 'ALL' && (
                <button onClick={() => setSelectedDayFilter('ALL')} style={{ border: 'none', background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444', fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '8px', cursor: 'pointer' }}>
                  Clear Filter [X]
                </button>
              )}
            </div>

            {/* Custom SVG/HTML Micro-Chart Bar visualization */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '100px', marginBottom: '24px', padding: '10px 0', borderBottom: `1px solid ${theme.BORDER}` }}>
              {analytics.dayWiseMetrics.slice(0, 10).reverse().map((day) => {
                const pct = (day.cases / analytics.maxCasesInADay) * 100;
                const isSelected = selectedDayFilter === day.date;
                return (
                  <div
                    key={day.date}
                    onClick={() => setSelectedDayFilter(day.date)}
                    title={`${day.date}: ${day.cases} cases, ₹${day.revenue}`}
                    style={{
                      flex: 1, height: `${pct}%`, background: isSelected ? 'linear-gradient(135deg, #00F5D4 0%, #1BAB8B 100%)' : `rgba(27, 171, 139, ${isSelected ? 0.9 : 0.25})`,
                      borderRadius: '4px 4px 0 0', cursor: 'pointer', transition: 'all 0.2s', position: 'relative'
                    }}
                    className="chart-bar-glow"
                  />
                );
              })}
            </div>

            {/* Calendar Data Rows List */}
            <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
              {analytics.dayWiseMetrics.map((day) => {
                const isSelected = selectedDayFilter === day.date;
                return (
                  <div
                    key={day.date}
                    onClick={() => setSelectedDayFilter(isSelected ? 'ALL' : day.date)}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px',
                      background: isSelected ? 'rgba(27,171,139,0.12)' : theme.CARD_BG,
                      border: isSelected ? `1px solid ${theme.TEAL}` : `1px solid ${theme.BORDER}`,
                      borderRadius: '12px', cursor: 'pointer', transition: 'all 0.15s'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <i className="ti ti-calendar" style={{ color: isSelected ? theme.TEAL : theme.MUTED, fontSize: '15px' }} />
                      <span style={{ fontSize: '13px', fontWeight: 700 }}>{day.date}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <span style={{ fontSize: '12px', color: theme.MUTED }}><b style={{ color: theme.TEXT }}>{day.cases}</b> Visits</span>
                      <span style={{ fontSize: '12px', color: theme.MUTED }}><b style={{ color: theme.PURPLE }}>{day.drugsCount}</b> Drugs</span>
                      <span style={{ fontSize: '13px', fontWeight: 800, color: theme.TEAL }}>₹{day.revenue.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT ENGINE MATRIX: REALTIME FILTER AND PATIENT EXPLORER */}
        <div style={{ background: theme.SURFACE, backdropFilter: 'blur(20px)', border: `1px solid ${theme.BORDER}`, borderRadius: '20px', padding: '24px', display: 'flex', flexDirection: 'column' }}>
          
          {/* SEARCH CONTROLS HEADER */}
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <i className="ti ti-adjustments-horizontal" style={{ color: theme.TEAL }} /> Global Ledger Explorer
            </h3>
            <p style={{ margin: '2px 0 16px', fontSize: '11px', color: theme.MUTED }}>Instant fuzzy indexing across fields, diagnostics, and prescription items</p>
            
            <div style={{ position: 'relative' }}>
              <i className="ti ti-search" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: theme.MUTED, fontSize: '16px' }} />
              <input
                type="text"
                placeholder="Fuzzy Search name, contact, phone, medicines, logs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', padding: '14px 14px 14px 42px', borderRadius: '12px', fontSize: '13px',
                  background: theme.INPUT_BG, border: `1px solid ${theme.BORDER}`, color: theme.TEXT,
                  outline: 'none', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                }}
              />
              {searchQuery && (
                <i className="ti ti-x" onClick={() => setSearchQuery('')} style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: theme.MUTED, cursor: 'pointer' }} />
              )}
            </div>

            {/* Current Active Filter Indicator Chips */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '6px', background: theme.BORDER, color: theme.TEXT }}>
                Total Filter Results: {filteredPatients.length}
              </span>
              {selectedDayFilter !== 'ALL' && (
                <span style={{ fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '6px', background: `${theme.TEAL}20`, color: theme.TEAL }}>
                  Day Locked: {selectedDayFilter}
                </span>
              )}
            </div>
          </div>

          {/* PATIENT PROFILE ITERATION STREAM */}
          <div style={{ flex: 1, maxHeight: '540px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingRight: '4px' }}>
            {filteredPatients.length > 0 ? (
              filteredPatients.map(([id, p]) => (
                <div key={id} style={{ padding: '16px', background: theme.CARD_BG, border: `1px solid ${theme.BORDER}`, borderRadius: '14px', position: 'relative' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: theme.TEXT }}>{p.name}</h4>
                      <p style={{ margin: '2px 0 0', fontSize: '11px', color: theme.MUTED }}>{p.phone || 'No Phone Record'} · Age: {p.age || 'N/A'}</p>
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 800, color: theme.TEAL, background: 'rgba(27,171,139,0.08)', padding: '4px 10px', borderRadius: '8px' }}>
                      ₹{p.fee || 0}
                    </span>
                  </div>

                  {p.complaint && (
                    <div style={{ fontSize: '11px', color: theme.MUTED, background: theme.INPUT_BG, padding: '6px 10px', borderRadius: '6px', marginBottom: '8px' }}>
                      <b>Reason:</b> {p.complaint}
                    </div>
                  )}

                  {/* High Quality Prescription Badges Allocation Mapping */}
                  {(p.medicines || p.prescription) && (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: theme.MUTED, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <i className="ti ti-pill" /> Prescribed Formula Stack
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {(Array.isArray(p.medicines || p.prescription)
                          ? (p.medicines || p.prescription)
                          : String(p.medicines || p.prescription || '').split(/[,\n]/)
                        ).map((med, i) => {
                          const name = typeof med === 'string' ? med.trim() : (med?.name || med?.drugName || '').trim();
                          if (!name) return null;
                          return (
                            <span key={i} style={{ fontSize: '10px', fontWeight: 700, background: isDark ? 'rgba(255,255,255,0.04)' : '#EFF6F5', border: `1px solid ${theme.BORDER}`, color: theme.TEXT, padding: '2px 8px', borderRadius: '4px' }}>
                              {name.toUpperCase()}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: '48px 0', color: theme.MUTED, fontSize: '12px' }}>
                <i className="ti ti-database-off" style={{ fontSize: '24px', display: 'block', marginBottom: '8px', opacity: 0.5 }} />
                No matching telemetry sequences located.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Global CSS Injectable Keyframes & Component Animation Classes */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.2); }
        }
        .interactive-row:hover {
          transform: translateX(4px);
        }
        .chart-bar-glow:hover {
          filter: brightness(1.3);
          box-shadow: 0 0 12px #1BAB8B;
        }
        @media (max-width: 1024px) {
          .analytics-core-layout { grid-template-columns: 1fr !important; }
        }
        /* Premium custom scrollbar configurations */
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${theme.BORDER}; borderRadius: 100px; }
        ::-webkit-scrollbar-thumb:hover { background: ${theme.TEAL}; }
      `}</style>
    </div>
  );
}