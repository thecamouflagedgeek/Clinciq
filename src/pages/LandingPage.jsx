import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import clinicInteriorImg from "../assets/clinic-interior.jpg";

/* ── Design tokens ──────────────────────────────────────────── */
const TEAL     = "#1BAB8B";
const TEAL_D   = "#14896F";
const TEAL_G   = "linear-gradient(135deg, #1BAB8B 0%, #14896F 100%)";
const DARK     = "#0D1B2A";
const DARK2    = "#152333";
const BG       = "#EAF5F3";
const BG2      = "#F3FAF8";
const MUTED    = "#556677";
const BORDER   = "rgba(27,171,139,0.13)";

/* ── Static data ────────────────────────────────────────────── */
const patients = [
  { initials: "JS", name: "John S.",          sub: "In Consultation",             badge: "Current",  color: TEAL  },
  { initials: "AL", name: "Avery L.",          sub: "Expected in 4 min",           badge: "Up Next",  color: "#F5A623" },
  { initials: "MR", name: "Maya R.",           sub: "Joining queue…",              badge: null,       color: "#AAB" },
];

const carouselItems = [
  "· Skip the waiting room",
  "· Real-time digital queue",
  "· Same-day appointments",
  "· Insurance accepted",
  "· 4 doctors on staff",
  "· Open until 8 pm",
  "· No clipboards needed",
  "· Chic modern lounge",
  "· SMS alerts for your turn",
  "· QR check-in at the door",
];

const steps = [
  {
    icon: "📱",
    title: "Smart Check-in",
    desc: "Scan the QR at our door or join from anywhere. Your phone is your ticket — no pen, no paper.",
  },
  {
    icon: "🔔",
    title: "SMS Alerts",
    desc: "Get a text when you're 10 minutes out. Grab a coffee next door while we keep your place.",
  },
  {
    icon: "✨",
    title: "Modern Space",
    desc: "If you choose to wait inside, enjoy our designer lounge with high-speed Wi-Fi and fresh coffee.",
  },
];

const stats = [
  { value: 11,  suffix: " min",  label: "Average wait · down from 47" },
  { value: 98,  suffix: "%",     label: "Patients seen on time this week" },
  { value: 4.9, suffix: "★",    label: "Across 1,200+ neighbour reviews" },
];

const doctors = [
  { initials: "EV", name: "Dr. Elena Vance",   specialty: "Family Medicine",  status: "In · Room 03",    active: true  },
  { initials: "JT", name: "Dr. Julian Thorne", specialty: "Pediatrics",       status: "In · Room 01",    active: true  },
  { initials: "SC", name: "Dr. Sarah Chen",    specialty: "Dermatology",      status: "On break · 12 m", active: false },
  { initials: "MA", name: "Dr. Marcus Aurel",  specialty: "Internal Med.",    status: "In · Room 04",    active: true  },
];

/* ── Hooks ───────────────────────────────────────────────────── */
function useMouseSpotlight() {
  const [pos, setPos] = useState({ x: -999, y: -999 });
  useEffect(() => {
    const move = (e) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", move, { passive: true });
    return () => window.removeEventListener("mousemove", move);
  }, []);
  return pos;
}

function useReveal(threshold = 0.15) {
  const ref  = useRef(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVis(true); },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, vis];
}

function useCounter(target, duration = 1600, decimals = 0) {
  const [val, setVal]   = useState(0);
  const [ref, vis]      = useReveal(0.3);
  useEffect(() => {
    if (!vis) return;
    let start = null;
    const tick = (ts) => {
      if (!start) start = ts;
      const p    = Math.min((ts - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setVal(parseFloat((ease * target).toFixed(decimals)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [vis, target, duration, decimals]);
  return [ref, val];
}

/* ── Live Queue Card ─────────────────────────────────────────── */
function QueueCard({ onJoin }) {
  const [secs, setSecs]   = useState(28);
  const [wait, setWait]   = useState(12);
  const [flash, setFlash] = useState(false);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setSecs((s) => {
        if (s <= 1) {
          setWait((w) => Math.max(w - 1, 1));
          setFlash(true);
          setPulse(true);
          setTimeout(() => { setFlash(false); setPulse(false); }, 700);
          return 28;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{
      background: "#fff",
      borderRadius: 28,
      boxShadow: "0 32px 96px rgba(13,27,42,0.15), 0 4px 16px rgba(27,171,139,0.08)",
      padding: "28px 30px",
      width: 410,
      fontFamily: "'Inter', sans-serif",
      position: "relative",
      animation: "floatCard 5s ease-in-out infinite",
    }}>
      {/* Ticket badge */}
      <div style={{
        position: "absolute", top: -22, left: 28,
        background: "#fff", borderRadius: 16,
        boxShadow: "0 6px 24px rgba(0,0,0,0.11)",
        display: "flex", alignItems: "center", gap: 10,
        padding: "9px 18px",
        animation: "badgeEntrance 0.6s cubic-bezier(.34,1.56,.64,1) 0.5s both",
      }}>
        <span style={{
          background: TEAL_G, borderRadius: "50%",
          width: 24, height: 24,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="12" height="9" viewBox="0 0 12 9" fill="none">
            <path d="M1 4L4.5 7.5L11 1" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </span>
        <div>
          <div style={{ fontSize: 10, color: "#999", letterSpacing: 0.8, textTransform: "uppercase" }}>Your ticket</div>
          <div style={{ fontWeight: 800, fontSize: 14, color: DARK }}>#047 · saved</div>
        </div>
      </div>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, marginBottom: 18 }}>
        <div>
          <div style={{ fontSize: 11, color: TEAL, fontWeight: 700, letterSpacing: 1.3, textTransform: "uppercase", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: TEAL, display: "inline-block", animation: "pulseAnim 1.5s infinite" }}/>
            Live · Branch 01
          </div>
          <div style={{ fontSize: 21, fontWeight: 900, color: DARK, marginTop: 3, letterSpacing: -0.5 }}>Current Queue</div>
        </div>
        <div style={{ fontSize: 11, color: "#BBC", fontVariantNumeric: "tabular-nums" }}>
          Updated {secs}s ago
        </div>
      </div>

      {/* Wait time banner */}
      <div style={{
        background: flash ? `linear-gradient(135deg, ${TEAL_D} 0%, #1BAB8B 100%)` : TEAL_G,
        borderRadius: 18, padding: "20px 24px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: 18, color: "#fff",
        transition: "background 0.4s",
        boxShadow: pulse ? `0 0 0 8px rgba(27,171,139,0.15)` : "0 0 0 0px rgba(27,171,139,0)",
        transitionProperty: "background, box-shadow",
        transitionDuration: "0.4s",
      }}>
        <div>
          <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4, letterSpacing: 0.5 }}>Estimated Wait</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span style={{
              fontSize: 48, fontWeight: 900, lineHeight: 1,
              display: "inline-block",
              animation: flash ? "countFlip 0.45s ease" : "none",
              fontVariantNumeric: "tabular-nums",
            }}>{wait}</span>
            <span style={{ fontSize: 18, fontWeight: 600, opacity: 0.9 }}>mins</span>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4, letterSpacing: 0.5 }}>Ahead of you</div>
          <div style={{ fontSize: 48, fontWeight: 900, lineHeight: 1 }}>3</div>
        </div>
      </div>

      {/* Patient list */}
      <div style={{ display: "flex", flexDirection: "column", marginBottom: 20 }}>
        {patients.map((p, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: 14,
            padding: "13px 0",
            borderBottom: i < patients.length - 1 ? "1px solid #F2F2F2" : "none",
            animation: `patientRow 0.5s ease ${0.15 + i * 0.1}s both`,
          }}>
            <div style={{
              width: 38, height: 38, borderRadius: "50%",
              background: i === 0 ? "#E3F4EE" : i === 1 ? "#FEF5E7" : "#F4F4F4",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: 12,
              color: p.color, flexShrink: 0,
            }}>{p.initials}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: DARK }}>{p.name}</div>
              <div style={{ fontSize: 11, color: "#9AB", marginTop: 1 }}>{p.sub}</div>
            </div>
            {p.badge && (
              <span style={{
                background: i === 0 ? "#E3F4EE" : "#FEF5E7",
                color: i === 0 ? TEAL : "#E09000",
                borderRadius: 8, padding: "3px 11px",
                fontSize: 11, fontWeight: 700, letterSpacing: 0.5,
              }}>{p.badge}</span>
            )}
          </div>
        ))}
      </div>

      {/* Mini CTA inside card */}
      <button
        onClick={onJoin}
        style={{
          width: "100%", background: DARK, color: "#fff",
          border: "none", borderRadius: 14, padding: "14px",
          fontWeight: 700, fontSize: 14, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          transition: "transform 0.2s, box-shadow 0.2s",
          letterSpacing: 0.3,
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.02)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(13,27,42,0.25)"; }}
        onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "none"; }}
      >
        Join this queue
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M2 7H12M7 2L12 7L7 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
    </div>
  );
}

/* ── Carousel ────────────────────────────────────────────────── */
function Carousel() {
  const doubled = [...carouselItems, ...carouselItems];
  return (
    <div style={{ overflow: "hidden", width: "100%", background: DARK, padding: "16px 0", position: "relative" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 100, background: `linear-gradient(90deg, ${DARK}, transparent)`, zIndex: 2, pointerEvents: "none" }}/>
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 100, background: `linear-gradient(-90deg, ${DARK}, transparent)`, zIndex: 2, pointerEvents: "none" }}/>
      <div style={{ display: "flex", animation: "scrollTrack 30s linear infinite", width: "max-content" }}>
        {doubled.map((item, i) => (
          <span key={i} style={{
            display: "inline-flex", alignItems: "center", whiteSpace: "nowrap",
            fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.75)",
            letterSpacing: 1.4, padding: "0 36px", textTransform: "uppercase",
          }}>{item}</span>
        ))}
      </div>
    </div>
  );
}

/* ── Stat block ──────────────────────────────────────────────── */
function StatBlock({ target, suffix, label, delay, decimals = 0 }) {
  const [ref, val] = useCounter(target, 1600, decimals);
  const [revRef, vis] = useReveal(0.3);

  // merge refs
  const setRef = (el) => { ref.current = el; revRef.current = el; };

  return (
    <div ref={setRef} style={{
      textAlign: "center", padding: "0 40px",
      opacity: vis ? 1 : 0,
      transform: vis ? "translateY(0)" : "translateY(28px)",
      transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`,
    }}>
      <div style={{ fontSize: 56, fontWeight: 900, color: TEAL, letterSpacing: -2, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
        {val}{suffix}
      </div>
      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginTop: 10, fontWeight: 500, letterSpacing: 0.3 }}>{label}</div>
    </div>
  );
}

/* ── Step card ───────────────────────────────────────────────── */
function StepCard({ s, delay, num }) {
  const [hov, setHov] = useState(false);
  const [ref, vis]    = useReveal(0.15);
  return (
    <div ref={ref}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? "#fff" : BG2,
        borderRadius: 24, padding: "40px 36px",
        border: `1.5px solid ${hov ? "rgba(27,171,139,0.22)" : "rgba(27,171,139,0.08)"}`,
        boxShadow: hov ? "0 24px 64px rgba(27,171,139,0.12), 0 4px 16px rgba(0,0,0,0.04)" : "0 2px 12px rgba(0,0,0,0.03)",
        position: "relative", overflow: "hidden",
        transform: vis ? (hov ? "translateY(-8px)" : "translateY(0)") : "translateY(40px)",
        opacity: vis ? 1 : 0,
        transition: `transform 0.45s cubic-bezier(.34,1.2,.64,1) ${delay}s, opacity 0.5s ease ${delay}s, box-shadow 0.3s, border-color 0.3s, background 0.3s`,
      }}>
      {/* Ghost number */}
      <div style={{
        fontSize: 120, fontWeight: 900, fontStyle: "italic",
        color: hov ? "rgba(27,171,139,0.06)" : "rgba(27,171,139,0.04)",
        position: "absolute", top: -16, right: 8, lineHeight: 1,
        userSelect: "none", transition: "color 0.3s",
        letterSpacing: -4,
      }}>{num}</div>
      {/* Icon */}
      <div style={{
        fontSize: 32, marginBottom: 20,
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        width: 60, height: 60, borderRadius: 16,
        background: hov ? "#E3F4EE" : "rgba(27,171,139,0.08)",
        transition: "background 0.3s",
      }}>{s.icon}</div>
      {/* Accent bar */}
      <div style={{ width: hov ? 52 : 28, height: 3, borderRadius: 99, background: TEAL, marginBottom: 18, transition: "width 0.4s cubic-bezier(.34,1.56,.64,1)" }}/>
      <div style={{ fontSize: 11, fontWeight: 800, color: TEAL, letterSpacing: 1.4, textTransform: "uppercase", marginBottom: 12 }}>Step {num}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: DARK, marginBottom: 14, letterSpacing: -0.5, lineHeight: 1.15 }}>{s.title}</div>
      <div style={{ fontSize: 15, color: MUTED, lineHeight: 1.65 }}>{s.desc}</div>
    </div>
  );
}

/* ── Doctor row ──────────────────────────────────────────────── */
function DoctorRow({ d, delay }) {
  const [hov, setHov] = useState(false);
  const [ref, vis]    = useReveal(0.15);
  return (
    <div ref={ref}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: "flex", alignItems: "center", gap: 14,
        background: hov ? "#F4FDFB" : "#fff",
        borderRadius: 16, padding: "16px 20px",
        border: `1px solid ${hov ? "rgba(27,171,139,0.18)" : "#F0F0F0"}`,
        boxShadow: hov ? "0 8px 28px rgba(27,171,139,0.10)" : "none",
        transform: vis ? "translateX(0)" : "translateX(28px)",
        opacity: vis ? 1 : 0,
        transition: `transform 0.5s ease ${delay}s, opacity 0.5s ease ${delay}s, background 0.25s, box-shadow 0.25s, border-color 0.25s`,
      }}>
      <div style={{
        width: 44, height: 44, borderRadius: "50%",
        background: d.active ? (hov ? "#C8EDE2" : "#E3F4EE") : "#F0F0F0",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontWeight: 900, fontSize: 13,
        color: d.active ? TEAL_D : "#AAB", flexShrink: 0,
        transition: "background 0.3s",
      }}>{d.initials}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: DARK }}>{d.name}</div>
        <div style={{ fontSize: 12, color: "#9AB", marginTop: 1 }}>{d.specialty}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: d.active ? TEAL : "#BBC" }}>
        <span style={{
          width: 7, height: 7, borderRadius: "50%",
          background: d.active ? TEAL : "#CCC",
          display: "inline-block",
          animation: d.active ? "pulseAnim 2s infinite" : "none",
        }}/>
        {d.status}
      </div>
    </div>
  );
}

/* ── Floating particles ──────────────────────────────────────── */
function Particles() {
  const particles = Array.from({ length: 14 }, (_, i) => ({
    id: i,
    x: 5 + Math.random() * 90,
    y: 5 + Math.random() * 90,
    size: 3 + Math.random() * 5,
    delay: Math.random() * 5,
    dur: 6 + Math.random() * 6,
  }));
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: "absolute",
          left: `${p.x}%`, top: `${p.y}%`,
          width: p.size, height: p.size,
          borderRadius: "50%",
          background: "rgba(27,171,139,0.2)",
          animation: `particleFloat ${p.dur}s ease-in-out ${p.delay}s infinite`,
        }}/>
      ))}
    </div>
  );
}

/* ── Section label ───────────────────────────────────────────── */
function SectionLabel({ children, delay = 0 }) {
  const [ref, vis] = useReveal(0.2);
  return (
    <div ref={ref} style={{
      display: "inline-flex", alignItems: "center", gap: 8,
      marginBottom: 16,
      opacity: vis ? 1 : 0,
      transform: vis ? "translateY(0)" : "translateY(12px)",
      transition: `opacity 0.5s ease ${delay}s, transform 0.5s ease ${delay}s`,
    }}>
      <span style={{ width: 20, height: 2, borderRadius: 2, background: TEAL, display: "inline-block" }}/>
      <span style={{ fontSize: 11, fontWeight: 800, color: TEAL, letterSpacing: 1.6, textTransform: "uppercase" }}>{children}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN
══════════════════════════════════════════════════════════════ */
export default function LandingPage() {
  const navigate         = useNavigate();
  const mouse            = useMouseSpotlight();
  const [heroVis, setHeroVis]     = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setHeroVis(true), 60);
    const onScroll = () => setNavScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener("scroll", onScroll); };
  }, []);

  const goLogin = () => navigate("/login");

  /* ── hero text delays ── */
  const hd = (d) => ({
    opacity: heroVis ? 1 : 0,
    transform: heroVis ? "translateY(0)" : "translateY(22px)",
    transition: `opacity 0.75s ease ${d}s, transform 0.75s cubic-bezier(.34,1.1,.64,1) ${d}s`,
  });

  return (
    <div style={{ minHeight: "100vh", background: BG, fontFamily: "'Inter', sans-serif", overflowX: "hidden", position: "relative" }}>

      {/* Global CSS */}
      <style>{globalCSS}</style>

      {/* Mouse spotlight */}
      <div style={{
        position: "fixed", pointerEvents: "none", zIndex: 0,
        width: 700, height: 700, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(27,171,139,0.065) 0%, transparent 68%)",
        left: mouse.x - 350, top: mouse.y - 350,
        transition: "left 0.14s ease, top 0.14s ease",
      }}/>

      {/* ─── NAV ─────────────────────────────────────────────── */}
      <nav style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "18px 56px", position: "sticky", top: 0, zIndex: 200,
        background: navScrolled ? "rgba(234,245,243,0.94)" : "transparent",
        backdropFilter: navScrolled ? "blur(20px)" : "none",
        WebkitBackdropFilter: navScrolled ? "blur(20px)" : "none",
        borderBottom: navScrolled ? `1px solid ${BORDER}` : "1px solid transparent",
        transition: "background 0.4s, border 0.4s",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, animation: "fadeDown 0.5s ease both", cursor: "pointer" }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <div style={{
            background: TEAL_G, borderRadius: 11,
            width: 38, height: 38,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#fff", fontWeight: 900, fontSize: 18,
            boxShadow: "0 4px 16px rgba(27,171,139,0.35)",
          }}>Q</div>
          <span style={{ fontWeight: 900, fontSize: 22, color: DARK, letterSpacing: -0.6 }}>
            Clinic<span style={{ color: TEAL }}>Que</span>
          </span>
        </div>

        {/* Desktop links */}
        <div style={{ display: "flex", alignItems: "center", gap: 40, animation: "fadeDown 0.5s ease 0.1s both" }}>
          {["How it Works", "Doctors", "Location"].map((link) => (
            <a key={link} href={`#${link.toLowerCase().replace(/ /g, "-")}`}
              style={{ textDecoration: "none", color: DARK, fontWeight: 600, fontSize: 13, letterSpacing: 0.8, position: "relative" }}
              className="nav-link">{link}</a>
          ))}
          <button
            onClick={goLogin}
            style={{
              background: DARK, color: "#fff", border: "none",
              borderRadius: 50, padding: "13px 28px",
              fontWeight: 700, fontSize: 13, cursor: "pointer",
              letterSpacing: 0.6, transition: "transform 0.2s, box-shadow 0.2s",
              display: "flex", alignItems: "center", gap: 8,
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.04)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(13,27,42,0.28)"; }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "none"; }}
          >
            Join Queue
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      </nav>

      {/* ─── HERO ────────────────────────────────────────────── */}
      <div style={{
        backgroundImage: `linear-gradient(rgba(27,171,139,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(27,171,139,0.055) 1px, transparent 1px)`,
        backgroundSize: "44px 44px",
        position: "relative",
      }}>
        <Particles />
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "52px 56px 72px",
          gap: 48, maxWidth: 1320, margin: "0 auto",
          position: "relative", zIndex: 1,
        }}>
          {/* Left */}
          <div style={{ maxWidth: 580, flex: "0 0 auto" }}>

            {/* Live badge */}
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 9,
              background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 50,
              padding: "8px 20px", marginBottom: 36,
              boxShadow: "0 4px 16px rgba(27,171,139,0.10)",
              ...hd(0),
            }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: TEAL, display: "inline-block", animation: "pulseAnim 1.5s infinite" }}/>
              <span style={{ fontSize: 11, fontWeight: 800, color: DARK, letterSpacing: 1.2, textTransform: "uppercase" }}>Clinic Live · 4 Doctors In</span>
            </div>

            {/* H1 */}
            <div style={{ marginBottom: 28, lineHeight: 1.0 }}>
              <div style={{ fontSize: 82, fontWeight: 900, color: DARK, letterSpacing: -3.5, lineHeight: 1, ...hd(0.1) }}>
                Healthcare
              </div>
              <div style={{ fontSize: 82, fontWeight: 900, color: TEAL, letterSpacing: -3.5, lineHeight: 1, fontStyle: "italic", ...hd(0.2), display: "flex", alignItems: "center", gap: 10 }}>
                on-demand
                <span style={{ display: "inline-block", width: 16, height: 16, borderRadius: "50%", background: TEAL, marginBottom: 4, animation: "pulseAnim 1.5s infinite" }}/>
              </div>
              <div style={{ fontSize: 82, fontWeight: 900, color: DARK, letterSpacing: -3.5, lineHeight: 1, ...hd(0.3) }}>
                for you.
              </div>
            </div>

            <p style={{
              fontSize: 17, color: MUTED, lineHeight: 1.7,
              margin: "0 0 44px", maxWidth: 460,
              ...hd(0.4),
            }}>
              The neighbourhood clinic, reimagined. Join the digital queue from anywhere — no clipboards, no lobby waits. Just modern care for modern life.
            </p>

            {/* CTAs */}
            <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 52, flexWrap: "wrap", ...hd(0.5) }}>
              <button
                onClick={goLogin}
                style={{
                  background: DARK, color: "#fff", border: "none",
                  borderRadius: 50, padding: "17px 32px",
                  fontWeight: 700, fontSize: 15, cursor: "pointer",
                  display: "flex", alignItems: "center", gap: 14,
                  transition: "transform 0.25s cubic-bezier(.34,1.56,.64,1), box-shadow 0.25s",
                  letterSpacing: 0.3,
                }}
                onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.05)"; e.currentTarget.style.boxShadow = "0 14px 36px rgba(13,27,42,0.30)"; }}
                onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "none"; }}
              >
                Check-in now
                <span style={{
                  background: "rgba(255,255,255,0.15)", borderRadius: "50%",
                  width: 34, height: 34,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </span>
              </button>

              <button
                onClick={() => navigate("/display")}
                style={{
                  background: "#fff", color: DARK,
                  border: `1.5px solid rgba(13,27,42,0.12)`,
                  borderRadius: 50, padding: "17px 32px",
                  fontWeight: 600, fontSize: 15, cursor: "pointer",
                  transition: "box-shadow 0.25s, border-color 0.25s, transform 0.25s",
                  letterSpacing: 0.2,
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 8px 24px rgba(27,171,139,0.14)"; e.currentTarget.style.borderColor = TEAL; e.currentTarget.style.transform = "scale(1.03)"; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = "rgba(13,27,42,0.12)"; e.currentTarget.style.transform = "scale(1)"; }}
              >
                See live board
              </button>
            </div>

            {/* Trust row */}
            <div style={{ display: "flex", gap: 28, alignItems: "center", flexWrap: "wrap", ...hd(0.6) }}>
              {[
                { dot: TEAL,     label: "Open until 8 pm" },
                { dot: "#F5A623", label: "Same-day appointments" },
                { dot: DARK,     label: "Insurance accepted" },
              ].map(({ dot, label }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: dot, display: "inline-block" }}/>
                  <span style={{ fontSize: 13, color: MUTED, fontWeight: 500 }}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right – Queue card */}
          <div style={{
            position: "relative", flex: "0 0 auto", paddingTop: 36,
            opacity: heroVis ? 1 : 0,
            transform: heroVis ? "translateX(0)" : "translateX(56px)",
            transition: "opacity 0.85s ease 0.3s, transform 0.85s cubic-bezier(.34,1.1,.64,1) 0.3s",
          }}>
            <QueueCard onJoin={goLogin} />

            {/* Wait time falling badge */}
            <div style={{
              position: "absolute", bottom: -18, right: -18,
              background: TEAL_G, color: "#fff",
              borderRadius: 50, padding: "12px 22px",
              display: "flex", alignItems: "center", gap: 9,
              fontSize: 12, fontWeight: 800, letterSpacing: 1.0,
              boxShadow: "0 8px 28px rgba(27,171,139,0.40)",
              animation: "badgeEntrance 0.7s cubic-bezier(.34,1.56,.64,1) 0.8s both",
            }}>
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none"><path d="M7 12V2M2 7L7 2L12 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              WAIT TIME FALLING
            </div>

            {/* Glow blob behind card */}
            <div style={{
              position: "absolute", top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              width: 360, height: 360, borderRadius: "50%",
              background: "radial-gradient(circle, rgba(27,171,139,0.12) 0%, transparent 70%)",
              zIndex: -1, pointerEvents: "none",
            }}/>
          </div>
        </div>
      </div>

      {/* ─── CAROUSEL ────────────────────────────────────────── */}
      <Carousel />

      {/* ─── HOW IT WORKS ────────────────────────────────────── */}
      <section id="how-it-works" style={{ padding: "104px 56px", maxWidth: 1260, margin: "0 auto" }}>
        <SectionLabel>How it works</SectionLabel>
        <HowItWorksHead goLogin={goLogin} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 }}>
          {steps.map((s, i) => <StepCard key={i} s={s} delay={i * 0.1} num={`0${i + 1}`} />)}
        </div>
      </section>

      {/* ─── STATS BAR ───────────────────────────────────────── */}
      <section style={{ background: DARK, padding: "72px 56px", position: "relative", overflow: "hidden" }}>
        {/* Teal glow */}
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 700, height: 280, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(27,171,139,0.09) 0%, transparent 70%)", pointerEvents: "none" }}/>
        {/* Dot grid */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.03) 1px, transparent 1px)", backgroundSize: "28px 28px", pointerEvents: "none" }}/>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", position: "relative" }}>
          {stats.map((s, i) => (
            <div key={i} style={{ borderRight: i < stats.length - 1 ? "1px solid rgba(255,255,255,0.08)" : "none" }}>
              <StatBlock
                target={s.value}
                suffix={s.suffix}
                label={s.label}
                delay={i * 0.15}
                decimals={s.value % 1 !== 0 ? 1 : 0}
              />
            </div>
          ))}
        </div>
      </section>

      {/* ─── DOCTORS + LOCATION ──────────────────────────────── */}
      <section id="doctors" style={{ padding: "104px 56px", maxWidth: 1260, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 80, alignItems: "start" }}>
          <LocationBlock />
          <div>
            <SectionLabel>On duty today</SectionLabel>
            <DoctorsHead />
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {doctors.map((d, i) => <DoctorRow key={d.name} d={d} delay={i * 0.08} />)}
            </div>
          </div>
        </div>

        {/* Visit us — map + interior photo */}
        <VisitUsBlock />
      </section>

      {/* ─── CTA BANNER ──────────────────────────────────────── */}
      <CTABanner goLogin={goLogin} />

      {/* ─── FOOTER ──────────────────────────────────────────── */}
      <footer style={{
        background: DARK, padding: "36px 56px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        borderTop: "1px solid rgba(255,255,255,0.06)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ background: TEAL_G, borderRadius: 9, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, fontSize: 15 }}>Q</div>
          <span style={{ fontWeight: 800, fontSize: 17, color: "#fff" }}>Clinic<span style={{ color: TEAL }}>Que</span></span>
          <span style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", marginLeft: 12 }}>© 2026 · All rights reserved</span>
        </div>
        <div style={{ display: "flex", gap: 32 }}>
          {["Privacy", "Terms", "Careers"].map((l) => (
            <a key={l} href="#" style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", textDecoration: "none", fontWeight: 500, transition: "color 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.color = "#fff"}
              onMouseLeave={e => e.currentTarget.style.color = "rgba(255,255,255,0.45)"}
            >{l}</a>
          ))}
        </div>
      </footer>
    </div>
  );
}

/* ── Sub-components (need hooks — must stay at module level) ─── */

function HowItWorksHead({ goLogin }) {
  const [ref, vis] = useReveal(0.15);
  return (
    <div ref={ref} style={{
      display: "flex", justifyContent: "space-between", alignItems: "flex-end",
      marginBottom: 56, flexWrap: "wrap", gap: 24,
      opacity: vis ? 1 : 0, transform: vis ? "translateY(0)" : "translateY(24px)",
      transition: "opacity 0.6s ease 0.05s, transform 0.6s ease 0.05s",
    }}>
      <h2 style={{ fontSize: 52, fontWeight: 900, color: DARK, letterSpacing: -2, margin: 0, lineHeight: 1.05 }}>
        Care, but on<br /><span style={{ color: TEAL, fontStyle: "italic" }}>your clock.</span>
      </h2>
      <button
        onClick={goLogin}
        style={{
          display: "inline-flex", alignItems: "center", gap: 10,
          background: DARK, color: "#fff",
          border: "none", borderRadius: 50, padding: "15px 28px",
          fontWeight: 700, fontSize: 14, cursor: "pointer",
          transition: "transform 0.25s cubic-bezier(.34,1.56,.64,1), box-shadow 0.25s",
          letterSpacing: 0.3,
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.05)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(13,27,42,0.25)"; }}
        onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "none"; }}
      >
        Try the queue
        <svg width="13" height="13" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </div>
  );
}

function LocationBlock() {
  const [ref, vis] = useReveal(0.15);
  return (
    <div id="location" ref={ref} style={{
      opacity: vis ? 1 : 0, transform: vis ? "translateX(0)" : "translateX(-28px)",
      transition: "opacity 0.65s ease, transform 0.65s ease",
    }}>
      <SectionLabel>Location</SectionLabel>
      <h2 style={{ fontSize: 44, fontWeight: 900, color: DARK, letterSpacing: -1.8, margin: "12px 0 18px", lineHeight: 1.1 }}>
        In the heart of<br />your neighbourhood
      </h2>
      <p style={{ fontSize: 16, color: MUTED, lineHeight: 1.7, margin: "0 0 36px" }}>
        Serving our community with digital precision and human warmth. Walk-ins always welcome.
      </p>

      {/* Address card */}
      <div style={{
        display: "flex", alignItems: "center", gap: 14,
        padding: "18px 24px", background: "#fff", borderRadius: 16,
        border: `1px solid ${BORDER}`,
        boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
        marginBottom: 14, cursor: "pointer",
        transition: "box-shadow 0.3s, transform 0.3s, border-color 0.3s",
      }}
        onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 10px 36px rgba(27,171,139,0.14)"; e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.borderColor = TEAL; }}
        onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.05)"; e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = BORDER; }}
      >
        <div style={{ width: 44, height: 44, borderRadius: 12, background: "#E3F4EE", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>📍</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: DARK }}>14 Maple St, Willow Creek</div>
          <div style={{ fontSize: 13, color: "#9AB", marginTop: 2 }}>Open Mon–Sat · 8 am – 8 pm</div>
        </div>
        <div style={{ marginLeft: "auto" }}>
          <svg width="16" height="16" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke={TEAL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
      </div>

      {/* Hours grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { day: "Mon – Fri", time: "8:00 am – 8:00 pm" },
          { day: "Saturday",  time: "9:00 am – 6:00 pm" },
          { day: "Sunday",    time: "Closed" },
          { day: "Holidays",  time: "Emergency only" },
        ].map(({ day, time }) => (
          <div key={day} style={{ background: BG2, borderRadius: 12, padding: "12px 16px", border: `1px solid ${BORDER}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: TEAL, letterSpacing: 0.5, marginBottom: 3 }}>{day}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: DARK }}>{time}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VisitUsBlock() {
  const [ref, vis]   = useReveal(0.1);
  const [mapHov, setMapHov]   = useState(false);
  const [photoHov, setPhotoHov] = useState(false);

  // Swap this query for the clinic's real address if it changes.
  const mapQuery = encodeURIComponent("14 Maple St, Willow Creek");
  const mapSrc   = `https://maps.google.com/maps?q=${mapQuery}&z=15&output=embed`;
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  return (
    <div ref={ref} style={{
      marginTop: 88,
      opacity: vis ? 1 : 0,
      transform: vis ? "translateY(0)" : "translateY(32px)",
      transition: "opacity 0.7s ease, transform 0.7s ease",
    }}>
      <SectionLabel>Visit us</SectionLabel>
      <h3 style={{ fontSize: 32, fontWeight: 900, color: DARK, letterSpacing: -1, margin: "8px 0 28px", lineHeight: 1.12 }}>
        Find us on the map,<br />step inside before you arrive
      </h3>

      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr", gap: 24 }}>

        {/* Map card */}
        <div
          onMouseEnter={() => setMapHov(true)}
          onMouseLeave={() => setMapHov(false)}
          style={{
            position: "relative", borderRadius: 24, overflow: "hidden",
            border: `1.5px solid ${mapHov ? "rgba(27,171,139,0.28)" : BORDER}`,
            boxShadow: mapHov ? "0 28px 72px rgba(27,171,139,0.16), 0 4px 16px rgba(0,0,0,0.05)" : "0 4px 20px rgba(13,27,42,0.06)",
            transition: "border-color 0.3s, box-shadow 0.3s",
            background: "#fff",
          }}
        >
          <iframe
            title="ClinicQue location map"
            src={mapSrc}
            width="100%"
            height="340"
            style={{ border: 0, display: "block", filter: "saturate(0.92)" }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />

          {/* Floating address chip over the map */}
          <div style={{
            position: "absolute", left: 18, bottom: 18,
            display: "flex", alignItems: "center", gap: 12,
            background: "rgba(13,27,42,0.92)", backdropFilter: "blur(6px)",
            borderRadius: 14, padding: "12px 16px",
            boxShadow: "0 12px 32px rgba(13,27,42,0.35)",
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: TEAL_G, flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17,
            }}>📍</div>
            <div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 13.5 }}>14 Maple St, Willow Creek</div>
              <a href={directionsHref} target="_blank" rel="noopener noreferrer" style={{
                color: "#7FE3C9", fontSize: 11.5, fontWeight: 700, textDecoration: "none",
                letterSpacing: 0.4, display: "inline-flex", alignItems: "center", gap: 4, marginTop: 2,
              }}>
                Get directions
                <svg width="10" height="10" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke="#7FE3C9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </a>
            </div>
          </div>
        </div>

        {/* Interior photo card */}
        <div
          onMouseEnter={() => setPhotoHov(true)}
          onMouseLeave={() => setPhotoHov(false)}
          style={{
            position: "relative", borderRadius: 24, overflow: "hidden",
            border: `1.5px solid ${photoHov ? "rgba(27,171,139,0.28)" : BORDER}`,
            boxShadow: photoHov ? "0 28px 72px rgba(27,171,139,0.16), 0 4px 16px rgba(0,0,0,0.05)" : "0 4px 20px rgba(13,27,42,0.06)",
            transition: "border-color 0.3s, box-shadow 0.3s",
            height: 340,
          }}
        >
          <img
  src={clinicInteriorImg}
  alt="Inside the ClinicQue waiting lounge"
  style={{
    width: "100%", height: "100%", objectFit: "cover", display: "block",
    transform: photoHov ? "scale(1.05)" : "scale(1)",
    transition: "transform 0.5s cubic-bezier(.34,1.1,.64,1)",
  }}
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.style.display = "none";
    e.currentTarget.parentElement.classList.add("photo-fallback-active");
  }}
/>
          {/* Fallback shown if the image fails to load */}
          <div className="photo-fallback" style={{
            position: "absolute", inset: 0,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10,
            background: BG2, color: "#9AB",
          }}>
            <div style={{ fontSize: 34 }}>🏥</div>
            <div style={{ fontSize: 12.5, fontWeight: 600, letterSpacing: 0.3 }}>Interior photo coming soon</div>
          </div>

          {/* Gradient + label overlay */}
          <div style={{
            position: "absolute", inset: 0,
            background: "linear-gradient(180deg, transparent 55%, rgba(13,27,42,0.55) 100%)",
            pointerEvents: "none",
          }}/>
          <div style={{
            position: "absolute", left: 18, bottom: 16,
            color: "#fff", fontWeight: 700, fontSize: 13.5,
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: TEAL, display: "inline-block" }}/>
            Inside the lounge
          </div>
        </div>
      </div>
    </div>
  );
}

function DoctorsHead() {
  const [ref, vis] = useReveal(0.15);
  return (
    <div ref={ref} style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      marginBottom: 20,
      opacity: vis ? 1 : 0, transform: vis ? "translateY(0)" : "translateY(12px)",
      transition: "opacity 0.5s ease, transform 0.5s ease",
    }}>
      <h3 style={{ fontSize: 28, fontWeight: 900, color: DARK, letterSpacing: -0.8, margin: 0 }}>Meet the team</h3>
      <a href="#" style={{ fontSize: 13, fontWeight: 700, color: TEAL, textDecoration: "none", display: "flex", alignItems: "center", gap: 5 }}>
        Full roster
        <svg width="11" height="11" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke={TEAL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </a>
    </div>
  );
}

function CTABanner({ goLogin }) {
  const [ref, vis] = useReveal(0.15);
  const [hov, setHov] = useState(false);
  return (
    <section ref={ref} style={{
      background: TEAL_G, padding: "96px 56px",
      textAlign: "center", position: "relative", overflow: "hidden",
    }}>
      {/* Animated blobs */}
      <div style={{ position: "absolute", top: -100, right: -100, width: 320, height: 320, borderRadius: "50%", background: "rgba(255,255,255,0.07)", animation: "floatCard 7s ease-in-out infinite" }}/>
      <div style={{ position: "absolute", bottom: -80, left: -80, width: 240, height: 240, borderRadius: "50%", background: "rgba(255,255,255,0.05)", animation: "floatCard 9s ease-in-out 2s infinite" }}/>
      <div style={{ position: "absolute", top: "30%", left: "10%", width: 60, height: 60, borderRadius: "50%", background: "rgba(255,255,255,0.06)", animation: "particleFloat 6s ease-in-out 1s infinite" }}/>

      {/* Dot texture */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)", backgroundSize: "24px 24px", pointerEvents: "none" }}/>

      <div style={{ position: "relative" }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "rgba(255,255,255,0.18)", borderRadius: 50,
          padding: "7px 18px", marginBottom: 28,
          backdropFilter: "blur(8px)",
          opacity: vis ? 1 : 0,
          transform: vis ? "translateY(0)" : "translateY(12px)",
          transition: "opacity 0.5s ease, transform 0.5s ease",
        }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff", display: "inline-block", animation: "pulseAnim 1.5s infinite" }}/>
          <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", letterSpacing: 1.3, textTransform: "uppercase" }}>12 min average today</span>
        </div>

        <h2 style={{
          fontSize: 54, fontWeight: 900, color: "#fff", letterSpacing: -2,
          margin: "0 0 18px", lineHeight: 1.08,
          opacity: vis ? 1 : 0, transform: vis ? "translateY(0)" : "translateY(20px)",
          transition: "opacity 0.65s ease 0.1s, transform 0.65s ease 0.1s",
        }}>
          Ready to see a doctor?
        </h2>
        <p style={{
          fontSize: 18, color: "rgba(255,255,255,0.85)", margin: "0 0 44px",
          fontWeight: 400, maxWidth: 480, marginLeft: "auto", marginRight: "auto",
          lineHeight: 1.65,
          opacity: vis ? 1 : 0, transform: vis ? "translateY(0)" : "translateY(16px)",
          transition: "opacity 0.65s ease 0.2s, transform 0.65s ease 0.2s",
        }}>
          Join the digital queue now. We'll hold your spot and text you when it's your turn.
        </p>
        <button
          onClick={goLogin}
          onMouseEnter={() => setHov(true)}
          onMouseLeave={() => setHov(false)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 14,
            background: DARK, color: "#fff",
            border: "none", borderRadius: 50, padding: "20px 40px",
            fontWeight: 800, fontSize: 17, cursor: "pointer",
            transform: hov ? "scale(1.06)" : vis ? "scale(1)" : "scale(0.92)",
            boxShadow: hov ? "0 20px 56px rgba(13,27,42,0.4)" : "0 8px 24px rgba(13,27,42,0.22)",
            opacity: vis ? 1 : 0,
            transition: "transform 0.35s cubic-bezier(.34,1.56,.64,1), box-shadow 0.3s, opacity 0.6s ease 0.3s",
            letterSpacing: 0.2,
          }}>
          Join Digital Queue
          <span style={{
            width: 38, height: 38, borderRadius: "50%",
            background: "rgba(255,255,255,0.12)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="15" height="15" viewBox="0 0 14 14" fill="none"><path d="M2 7H12M7 2L12 7L7 12" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </span>
        </button>
      </div>
    </section>
  );
}

/* ── Global CSS ──────────────────────────────────────────────── */
const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }

  @keyframes pulseAnim {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%       { opacity: 0.4; transform: scale(0.75); }
  }
  @keyframes scrollTrack {
    0%   { transform: translateX(0); }
    100% { transform: translateX(-50%); }
  }
  @keyframes floatCard {
    0%, 100% { transform: translateY(0px); }
    50%       { transform: translateY(-12px); }
  }
  @keyframes badgeEntrance {
    from { opacity: 0; transform: scale(0.65) translateY(10px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes fadeDown {
    from { opacity: 0; transform: translateY(-14px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes patientRow {
    from { opacity: 0; transform: translateX(-14px); }
    to   { opacity: 1; transform: translateX(0); }
  }
  @keyframes countFlip {
    0%   { transform: translateY(0);   opacity: 1; }
    35%  { transform: translateY(-10px); opacity: 0; }
    65%  { transform: translateY(10px);  opacity: 0; }
    100% { transform: translateY(0);   opacity: 1; }
  }
  @keyframes particleFloat {
    0%, 100% { transform: translateY(0) scale(1);   opacity: 0.5; }
    50%       { transform: translateY(-20px) scale(1.2); opacity: 1; }
  }
  @keyframes scaleIn {
    from { opacity: 0; transform: scale(0.9); }
    to   { opacity: 1; transform: scale(1); }
  }

  .photo-fallback { opacity: 0; transition: opacity 0.2s; }
  .photo-fallback-active .photo-fallback { opacity: 1; }

  .nav-link::after {
    content: '';
    position: absolute;
    bottom: -4px; left: 0;
    width: 0; height: 2px;
    background: ${TEAL};
    transition: width 0.3s cubic-bezier(.34,1.56,.64,1);
    border-radius: 2px;
  }
  .nav-link:hover::after { width: 100%; }

  ::-webkit-scrollbar { width: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(27,171,139,0.3); border-radius: 99px; }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
    }
  }
`;