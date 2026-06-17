import { useCallback, useEffect, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from './firebase';

// ── Live clock ────────────────────────────────────────────────────────────────
export function useClock() {
  const fmt = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setTime(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

// ── Toast ─────────────────────────────────────────────────────────────────────
export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((msg, type = 'ok') => {
    clearTimeout(timer.current);
    setToast({ msg, type });
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);
  return { toast, showToast: show };
}

// ── All clinic data in one subscription block ─────────────────────────────────
export function useClinicData() {
  const [status, setStatus]         = useState({
    currentToken: null, currentName: '', currentSince: null,
    nextToken: 1, avgTime: 7, history: [], done: [], seenCount: 0,
  });
  const [queue, setQueue]           = useState([]);
  const [allPatients, setAllPatients] = useState({});

  useEffect(() => {
    const unsubs = [
      onValue(ref(db, 'clinic/status'), (snap) => {
        const d = snap.val() || {};
        setStatus({
          currentToken: d.currentToken ?? null,
          currentName:  d.currentName  ?? '',
          currentSince: d.currentSince ?? null,
          nextToken:    d.nextToken    ?? 1,
          avgTime:      d.avgTime      ?? 7,
          history:      d.history      ?? [],
          done:         d.done         ?? [],
          seenCount:    d.seenCount    ?? 0,
        });
      }),
      onValue(ref(db, 'clinic/queue'), (snap) => {
        const raw = snap.val() || {};
        setQueue(
          Object.entries(raw)
            .map(([id, v]) => ({ id, ...v }))
            .sort((a, b) => a.token - b.token),
        );
      }),
      onValue(ref(db, 'clinic/patients'), (snap) => {
        setAllPatients(snap.val() || {});
      }),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, []); // subscribe once, never re-subscribe

  return { status, queue, allPatients };
}