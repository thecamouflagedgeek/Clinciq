export const STATUS = {
  WAITING: 'WAITING',
  CALLED: 'CALLED',
  CONSULTING: 'CONSULTING',
  DONE: 'DONE',
  ARCHIVED: 'ARCHIVED',
};

const DAY_MS = 86400000;

const asNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const toArray = (val) => {
  if (Array.isArray(val)) return val;
  if (val && typeof val === 'object') return Object.values(val);
  return [];
};

export const isSameDay = (ts, refTs = Date.now()) => {
  if (!ts) return false;
  const d = new Date(Number(ts));
  const r = new Date(Number(refTs));
  return d.getFullYear() === r.getFullYear() &&
    d.getMonth() === r.getMonth() &&
    d.getDate() === r.getDate();
};

const toDateKey = (ts) => new Date(Number(ts)).toISOString().slice(0, 10);

const dateLabel = (key) => {
  const d = new Date(key);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const patientEntries = (allPatients = {}, requireName = false) =>
  Object.entries(allPatients || {})
    .filter(([, p]) => p && typeof p === 'object' && (!requireName || p.name))
    .sort((a, b) => asNumber(a[1].token) - asNumber(b[1].token));

export const realAvg = (history = [], fallback = 7) => {
  const arr = toArray(history);
  return arr.length ? Math.round(arr.reduce((a, b) => a + asNumber(b), 0) / arr.length) : fallback;
};

export function buildDashboard({ status = {}, queue = [], allPatients = {}, selectedDate = Date.now() }) {
  const entries = patientEntries(allPatients);
  const selectedTs = asNumber(selectedDate, Date.now());
  const historyArr = toArray(status.history).filter(v => v != null);
  const doneArr = toArray(status.done).filter(v => v != null);
  const queueArr = toArray(queue).filter(v => v != null);
  
  const avg = realAvg(historyArr, status.avgTime || 7);
  const todaysEntries = entries.filter(([, p]) => {
    const isToday = isSameDay(p.addedAt, selectedTs);
    const isViewingToday = isSameDay(selectedTs, Date.now());
    const isActive = p.status !== STATUS.ARCHIVED && p.status !== STATUS.DONE;
    
    // If viewing 'today', show anyone added today PLUS anyone still active from previous days
    if (isViewingToday) return isToday || isActive;
    
    // If viewing a past date, only show patients added on that specific date
    return isToday;
  });

  const revenue = entries
    .filter(([, p]) => p.paid && isSameDay(p.paidAt || p.addedAt, selectedTs))
    .reduce((sum, [, p]) => sum + asNumber(p.fee), 0);

  const todaysDone = doneArr.filter((d) => d && typeof d === 'object' && isSameDay(d.time, selectedTs));

  return {
    realAvg: avg,
    sparkMax: Math.max(...(historyArr.length ? historyArr : [1]).map((v) => asNumber(v, 1)), 1),
    todaysEntries,
    revenue,
    calledEntry: todaysEntries.find(([, p]) => p.status === STATUS.CALLED) || null,
    todaysDone,
    archivedToday: todaysDone.length,
    queueCount: queueArr.length,
    estimatedWaitMinutes: queueArr.length ? queueArr.length * avg : 0,
  };
}

export function buildAnalytics({ allPatients = {}, filters = {}, medSort = 'count' }) {
  const entries = patientEntries(allPatients, true);
  const byDayMap = {};

  entries.forEach(([, p]) => {
    if (!p.addedAt) return;
    const key = toDateKey(p.addedAt);
    if (!byDayMap[key]) byDayMap[key] = { patients: 0, revenue: 0, paid: 0, pending: 0 };
    byDayMap[key].patients += 1;
    if (p.paid) {
      byDayMap[key].paid += 1;
      byDayMap[key].revenue += asNumber(p.fee);
    } else {
      byDayMap[key].pending += 1;
    }
  });

  const byDay = Object.entries(byDayMap).sort(([a], [b]) => a.localeCompare(b));
  const revenueChart = byDay.map(([key, value]) => ({ label: dateLabel(key), value: value.revenue }));
  const patientChart = byDay.map(([key, value]) => ({ label: dateLabel(key), value: value.patients }));

  const buckets = { '0-10': 0, '11-20': 0, '21-30': 0, '31-40': 0, '41-50': 0, '51-60': 0, '61-70': 0, '71+': 0 };
  const medicineMap = {};
  const genderCounts = { Male: 0, Female: 0, Other: 0, Unknown: 0 };

  entries.forEach(([, p]) => {
    const age = parseInt(p.age, 10);
    if (!Number.isNaN(age)) {
      if (age <= 10) buckets['0-10'] += 1;
      else if (age <= 20) buckets['11-20'] += 1;
      else if (age <= 30) buckets['21-30'] += 1;
      else if (age <= 40) buckets['31-40'] += 1;
      else if (age <= 50) buckets['41-50'] += 1;
      else if (age <= 60) buckets['51-60'] += 1;
      else if (age <= 70) buckets['61-70'] += 1;
      else buckets['71+'] += 1;
    }

    const gender = p.gender || 'Unknown';
    genderCounts[gender] = (genderCounts[gender] || 0) + 1;

    const meds = Array.isArray(p.medicines) ? p.medicines : Object.values(p.medicines || {});
    meds.forEach((m) => {
      if (!m?.name) return;
      const key = m.name.trim().toLowerCase();
      if (!medicineMap[key]) medicineMap[key] = { name: m.name.trim(), count: 0, totalQty: 0 };
      medicineMap[key].count += 1;
      medicineMap[key].totalQty += parseInt(m.qty || m.quantity || 1, 10) || 1;
    });
  });

  const medicineStats = Object.values(medicineMap);
  const sortedMeds = [...medicineStats].sort((a, b) =>
    medSort === 'qty' ? b.totalQty - a.totalQty : b.count - a.count,
  );

  const totalRevenue = entries.filter(([, p]) => p.paid).reduce((sum, [, p]) => sum + asNumber(p.fee), 0);
  const totalPatients = entries.length;
  const pendingPayment = entries.filter(([, p]) => !p.paid && p.status !== STATUS.WAITING).length;
  const pendingRevenue = entries.filter(([, p]) => !p.paid).reduce((sum, [, p]) => sum + asNumber(p.fee), 0);
  const avgPerDay = byDay.length ? Math.round(totalPatients / byDay.length) : 0;
  const avgRevenuePerDay = byDay.length ? Math.round(totalRevenue / byDay.length) : 0;
  const bestDay = byDay.reduce((best, item) => (!best || item[1].revenue > best[1].revenue ? item : best), null);

  const filterName = filters.filterName || '';
  const filterStatus = filters.filterStatus || '';
  const filterAge = filters.filterAge || '';
  const filterFrom = filters.filterFrom || '';
  const filterTo = filters.filterTo || '';

  const ledger = entries.filter(([, p]) => {
    if (filterName && !String(p.name || '').toLowerCase().includes(filterName.toLowerCase())) return false;
    if (filterStatus && p.status !== filterStatus) return false;
    if (filterAge) {
      const age = parseInt(p.age, 10);
      const [lo, hi] = filterAge.split('-').map(Number);
      if (Number.isNaN(age) || age < lo || (hi && age > hi)) return false;
    }
    if (filterFrom && p.addedAt < new Date(filterFrom).getTime()) return false;
    if (filterTo && p.addedAt > new Date(filterTo).getTime() + DAY_MS) return false;
    return true;
  });

  return {
    entries,
    byDay,
    revenueChart,
    patientChart,
    ageBuckets: Object.entries(buckets).map(([label, value]) => ({ label, value })),
    medicineStats,
    sortedMeds,
    topMedByCount: [...medicineStats].sort((a, b) => b.count - a.count)[0] || null,
    topMedByQty: [...medicineStats].sort((a, b) => b.totalQty - a.totalQty)[0] || null,
    genderCounts,
    totalRevenue,
    totalPatients,
    pendingPayment,
    pendingRevenue,
    avgPerDay,
    avgRevenuePerDay,
    bestDay,
    ledger,
  };
}
