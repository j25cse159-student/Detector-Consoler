"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Brain,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  HeartHandshake,
  HeartPulse,
  LockKeyhole,
  AlertTriangle,
  ClipboardCheck,
  Landmark,
  MapPin,
  LayoutDashboard,
  Menu,
  MessageCircleHeart,
  Mic,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  UserPlus,
  Volume2,
  X,
} from "lucide-react";

type ChatMessage = { role: "interviewer" | "candidate"; text: string };
type DashboardSection =
  | "Overview"
  | "Well-being trends"
  | "Check-in history"
  | "My care team"
  | "Safety resources"
  | "Settings"
  | "Help & privacy";
type MonitoringScope = "District" | "State" | "National";
type IntakeChannel = "Web" | "Chatbot" | "IVRS" | "SMS";

export default function HomeDashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [open, setOpen] = useState(false),
    [menu, setMenu] = useState(false),
    [recording, setRecording] = useState(false),
    [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] =
      useState<DashboardSection>("Overview"),
    [period, setPeriod] = useState<"7 days" | "30 days">("30 days");
  const [notice, setNotice] = useState("");
  const [showScoreHelp, setShowScoreHelp] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [score, setScore] = useState(42);
  const [scope, setScope] = useState<MonitoringScope>("District");
  const [checkInChannel, setCheckInChannel] = useState<IntakeChannel>("Web");
  const [remindersOn, setRemindersOn] = useState(true);
  const [alertRaised, setAlertRaised] = useState(false);
  const [intervention, setIntervention] = useState("Counselling");
  const [insight, setInsight] = useState(
    "Your check-in is ready when you are.",
  );
  const [history, setHistory] = useState<ChatMessage[]>([
    {
      role: "interviewer",
      text: "Hello. I am Rime, your private wellness companion. How have you been feeling today?",
    },
  ]);
  const audio = useRef<HTMLAudioElement | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    chunks = useRef<BlobPart[]>([]);
  const cleanup = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  };
  useEffect(() => () => cleanup(), []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAuthenticated(window.localStorage.getItem("homhealth-session") === "active");
      setAuthReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const hashCredential = async (value: string) => {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  };

  const submitAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    if (!authForm.email.trim() || !authForm.password.trim() || (authMode === "register" && !authForm.name.trim())) {
      setAuthError("Please complete all required fields.");
      return;
    }
    const accountKey = `homhealth-account-${authForm.email.trim().toLowerCase()}`;
    const passwordHash = await hashCredential(authForm.password);
    const existingAccount = window.localStorage.getItem(accountKey);
    if (authMode === "register") {
      if (existingAccount) {
        setAuthError("An account with this email already exists. Please log in.");
        setAuthMode("login");
        return;
      }
      window.localStorage.setItem(accountKey, JSON.stringify({ name: authForm.name.trim(), passwordHash }));
    } else {
      if (!existingAccount || JSON.parse(existingAccount).passwordHash !== passwordHash) {
        setAuthError("Email or password is incorrect.");
        return;
      }
    }
    window.localStorage.setItem("homhealth-session", "active");
    setAuthenticated(true);
  };

  const speak = async (text: string) => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, speedAlpha: 1.05 }),
      });
      if (!res.ok) return;
      const url = URL.createObjectURL(await res.blob());
      audio.current?.pause();
      audio.current = new Audio(url);
      void audio.current.play();
    } catch (reason) {
      console.error("Rime playback error", reason);
    }
  };
  const checkIn = async (value: string) => {
    if (!value.trim() || loading) return;
    const next = [
      ...history,
      { role: "candidate" as const, text: value.trim() },
    ];
    setHistory(next);
    setMessage("");
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: next,
          latestInput: value.trim(),
          topic: "a victim's emotional well-being, safety, and support needs",
        }),
      });
      if (!res.ok) {
        const detail = await res.text();
        throw new Error(detail || `Rime request failed (${res.status})`);
      }
      const data = await res.json();
      const reply =
        data.response ||
        "Thank you for sharing that. What would feel most supportive right now?";
      setHistory([...next, { role: "interviewer", text: reply }]);
      setInsight(data.insight || "Rime has noted your latest check-in.");
      setScore(
        Math.max(8, Math.min(92, Number(data.metrics?.correctness ?? score))),
      );
      void speak(reply);
    } catch (reason) {
      console.error("Check-in error", reason);
      setError(
        reason instanceof Error && reason.message.includes("GROQ_API_KEY")
          ? "AI service is not configured yet. Add GROQ_API_KEY to .env.local, then restart the server."
          : "Rime is taking a moment. You can try again or call the support line.",
      );
    } finally {
      setLoading(false);
    }
  };
  const transcribe = async (blob: Blob) => {
    const form = new FormData();
    form.append("audio", blob, "check-in.webm");
    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    if (!res.ok) throw new Error("Transcription failed");
    const data = await res.json();
    if (data.text) await checkIn(data.text);
    else setError("I could not hear that. Please try once more.");
  };
  const toggleMic = async () => {
    if (recording) {
      recorder.current?.stop();
      setRecording(false);
      return;
    }
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("Voice check-ins are not supported in this browser.");
      return;
    }
    try {
      const currentStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const current = new MediaRecorder(currentStream, { mimeType: mime });
      chunks.current = [];
      stream.current = currentStream;
      recorder.current = current;
      current.ondataavailable = (event) =>
        event.data.size && chunks.current.push(event.data);
      current.onstop = () => {
        cleanup();
        setLoading(true);
        void transcribe(new Blob(chunks.current, { type: mime })).finally(() =>
          setLoading(false),
        );
      };
      current.start();
      setError("");
      setRecording(true);
    } catch (reason) {
      console.error("Microphone error", reason);
      setError("Please allow microphone access to start a voice check-in.");
    }
  };
  const selectSection = (section: DashboardSection) => {
    setActiveSection(section);
    setMenu(false);
    setNotice(`${section} is ready to explore.`);
    window.setTimeout(() => setNotice(""), 2400);
  };
  const nav = (label: string, icon: React.ReactNode, action?: () => void) => (
    <button
      className={`nav-item ${activeSection === label || (label === "Overview" && activeSection === "Overview") ? "active" : ""}`}
      onClick={action || (() => selectSection(label as DashboardSection))}
    >
      {icon}
      {label}
      {label === "Talk to Rime" && <i className="nav-dot" />}
    </button>
  );

  const chooseChannel = (channel: IntakeChannel) => {
    setCheckInChannel(channel);
    setOpen(true);
    setNotice(`${channel} check-in selected.`);
    window.setTimeout(() => setNotice(""), 2400);
  };

  if (!authReady) return null;
  if (!authenticated) return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><HeartPulse size={20} /></span><strong>Homo<span>Health</span></strong></div>
        <div className="auth-intro"><span className="soft-chip"><ShieldCheck size={14} />Private wellness space</span><h1>{authMode === "register" ? "Start your supported journey." : "Welcome back to your space."}</h1><p>Your well-being information stays in this browser for this prototype. You can take the next step at your own pace.</p></div>
        <div className="auth-tabs"><button className={authMode === "register" ? "active" : ""} onClick={() => { setAuthMode("register"); setAuthError(""); }}><UserPlus size={15} />Register</button><button className={authMode === "login" ? "active" : ""} onClick={() => { setAuthMode("login"); setAuthError(""); }}><LockKeyhole size={15} />Log in</button></div>
        <form className="auth-form" onSubmit={submitAuth}>{authMode === "register" && <label>Full name<input value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} placeholder="Your name" autoComplete="name" /></label>}<label>Email address<input type="email" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" autoComplete="email" /></label><label>Password<input type="password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder="At least 8 characters" minLength={8} autoComplete={authMode === "register" ? "new-password" : "current-password"} /></label>{authError && <p className="auth-error" role="alert">{authError}</p>}<button className="auth-submit" type="submit">{authMode === "register" ? "Create private space" : "Open my dashboard"}<ArrowUpRight size={17} /></button></form>
        <p className="auth-privacy"><ShieldCheck size={14} /> Prototype sign-in. Production authentication requires a secure server and database.</p>
      </section>
    </main>
  );

  return (
    <main className="app-shell">
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">
            <HeartPulse size={19} />
          </span>
          <span>
            Homo<span>Health</span>
          </span>
          <button
            className="icon-button mobile-close"
            onClick={() => setMenu(false)}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>
        <div className="profile-mini">
          <div className="avatar">AS</div>
          <div>
            <strong>Aarav Sharma</strong>
            <small>Private space</small>
          </div>
          <ChevronRight size={16} />
        </div>
        <nav className="nav-list">
          <p className="nav-label">Your space</p>
          {nav("Overview", <LayoutDashboard size={18} />)}
          {nav("Talk to Rime", <MessageCircleHeart size={18} />, () =>
            setOpen(true),
          )}
          {nav("Well-being trends", <Activity size={18} />)}
          {nav("Check-in history", <CalendarDays size={18} />)}
          <p className="nav-label second">Support network</p>
          {nav("My care team", <Users size={18} />)}
          {nav("Safety resources", <ShieldCheck size={18} />)}
        </nav>
        <div className="sidebar-bottom">
          {nav("Settings", <Settings size={18} />)}
          {nav("Help & privacy", <CircleHelp size={18} />)}
          <div className="privacy-note">
            <ShieldCheck size={15} />
            Your data is private and encrypted
          </div>
        </div>
      </aside>
      <section className="content">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMenu(true)}
            aria-label="Open menu"
          >
            <Menu size={21} />
          </button>
          <button className="crumb crumb-button" onClick={() => selectSection("Overview")}>
            Overview <span>/</span> My well-being
          </button>
          <div className="top-actions">
            <button
              className="icon-button"
              onClick={() => selectSection("Check-in history")}
              aria-label="Search history"
            >
              <Search size={19} />
            </button>
            <button
              className="icon-button notification"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Open notifications"
            >
              <Bell size={19} />
              <i />
            </button>
            <button
              className="avatar small avatar-button"
              onClick={() => selectSection("Settings")}
              aria-label="Open profile"
            >
              AS
            </button>
          </div>
        </header>
        {showNotifications && (
          <div className="notification-popover" role="status">
            <strong>You&apos;re up to date</strong>
            <span>Next check-in reminder: tomorrow morning.</span>
            <button className="text-button" onClick={() => setShowNotifications(false)}>Dismiss</button>
          </div>
        )}
        {notice && <div className="toast" role="status"><ShieldCheck size={15} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message"><X size={14} /></button></div>}
        <div className="page-heading">
          <div>
            <p className="eyebrow">Sunday, 23 August 2026</p>
            <h1>
              Good morning, Aarav <span>✦</span>
            </h1>
            <p className="muted">
              A small check-in today can help you feel supported tomorrow.
            </p>
          </div>
          <button
            className="outline-button"
            onClick={() => {
              setPeriod(period === "30 days" ? "7 days" : "30 days");
              selectSection("Well-being trends");
            }}
          >
            <CalendarDays size={16} />
            {period}
          </button>
        </div>
        <section className="operations-panel">
          <div className="operations-heading">
            <div>
              <p className="eyebrow">Continuous monitoring</p>
              <h2>Stay connected, at your pace</h2>
              <p className="muted">Choose an approved channel for the next private check-in.</p>
            </div>
            <button className={`reminder-toggle ${remindersOn ? "on" : ""}`} onClick={() => setRemindersOn(!remindersOn)} aria-pressed={remindersOn}>
              <span /> {remindersOn ? "Reminders on" : "Reminders off"}
            </button>
          </div>
          <div className="operations-body">
            <div className="channel-list">
              {(["Web", "Chatbot", "IVRS", "SMS"] as IntakeChannel[]).map((channel) => <button key={channel} className={`channel-button ${checkInChannel === channel ? "selected" : ""}`} onClick={() => chooseChannel(channel)}><ClipboardCheck size={15} /><span>{channel}</span><small>{channel === "Web" ? "Now" : "Available"}</small></button>)}
            </div>
            <div className="monitoring-status"><div className="status-line"><span className="status-pulse" /><strong>Monitoring active</strong><small>Last signal 2h ago</small></div><div className="status-line"><AlertTriangle size={16} className={alertRaised ? "alert-icon raised" : "alert-icon"} /><strong>{alertRaised ? "Review requested" : "No escalation alert"}</strong><button className="mini-action" onClick={() => setAlertRaised(!alertRaised)}>{alertRaised ? "Clear" : "Raise for review"}</button></div></div>
          </div>
        </section>
        <section className="governance-panel">
          <div className="governance-header"><div><p className="eyebrow">Command view</p><h2>Human-in-the-loop dashboard</h2></div><div className="scope-tabs">{(["District", "State", "National"] as MonitoringScope[]).map((level) => <button key={level} className={scope === level ? "selected" : ""} onClick={() => setScope(level)}>{level}</button>)}</div></div>
          <div className="governance-grid"><div className="governance-stat"><MapPin size={17} /><strong>{scope === "District" ? "24" : scope === "State" ? "186" : "1,248"}</strong><span>Active cases monitored</span></div><div className="governance-stat"><AlertTriangle size={17} /><strong className="orange-text">{scope === "District" ? "3" : scope === "State" ? "18" : "74"}</strong><span>Need review today</span></div><div className="governance-stat"><Users size={17} /><strong>{scope === "District" ? "8" : scope === "State" ? "42" : "316"}</strong><span>Care providers online</span></div><div className="intervention-picker"><label htmlFor="intervention">Recommended intervention</label><select id="intervention" value={intervention} onChange={(event) => setIntervention(event.target.value)}><option>Counselling</option><option>Medical support</option><option>Protection / relocation</option><option>Legal aid</option><option>Financial assistance</option><option>Rehabilitation support</option></select><small>Suggested route: {intervention}</small></div></div>
          <div className="explainability-row"><Landmark size={15} /><span><strong>Explainable signal:</strong> mood check-ins, engagement, social connection, and recent trend are contributing factors.</span><button className="text-button" onClick={() => setNotice("Every alert requires trained human review before intervention.")}>View audit trail <ArrowUpRight size={14} /></button></div>
        </section>
        <div className="hero-grid">
          <section className="welcome-panel">
            <div className="panel-orbit orbit-one" />
            <div className="panel-orbit orbit-two" />
            <div className="welcome-copy">
              <span className="soft-chip">
                <Sparkles size={14} />
                Personal check-in
              </span>
              <h2>How are you holding up today?</h2>
              <p>
                You can share as much or as little as feels comfortable. Rime is
                here to listen without judgment.
              </p>
              <button className="primary-button" onClick={() => setOpen(true)}>
                Start a check-in <ArrowUpRight size={17} />
              </button>
            </div>
            <div className="wave-mark">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </section>
          <section className="score-panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Dynamic distress score</p>
                <h3>Steady, with care</h3>
              </div>
              <button className="status-pill" onClick={() => setShowScoreHelp(!showScoreHelp)}>
                <i /> Stable
              </button>
            </div>
            <div className="score-row">
              <div
                className="score-ring"
                style={
                  { "--score": `${score * 3.6}deg` } as React.CSSProperties
                }
              >
                <strong>{score}</strong>
                <small>/ 100</small>
              </div>
              <div className="score-explanation">
                <p>
                  Your score reflects recent check-ins, mood, and engagement
                  patterns.
                </p>
                <button className="text-button" onClick={() => setShowScoreHelp(!showScoreHelp)}>
                  Understand this score <ChevronRight size={15} />
                </button>
              </div>
            </div>
            {showScoreHelp && <div className="score-help">This is a non-clinical signal from recent check-ins. A trained person reviews decisions that affect your support.</div>}
            <div className="score-footer">
              <span>
                <ArrowUpRight size={14} /> 6 points better
              </span>
              <small>since last week</small>
            </div>
          </section>
        </div>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Your signals</p>
            <h2>A clearer picture over time</h2>
          </div>
          <button className="text-button" onClick={() => selectSection("Check-in history")}>
            View full history <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="insight-grid">
          <section className="trend-card">
            <div className="card-header">
              <div>
                <h3>Well-being trend</h3>
                <p>{period === "30 days" ? "Last 30 days" : "Last 7 days"}</p>
              </div>
              <span className="trend-badge">+12.4%</span>
            </div>
            <div className="chart">
              <div className="chart-y">
                <span>80</span>
                <span>60</span>
                <span>40</span>
                <span>20</span>
              </div>
              <svg
                viewBox="0 0 520 160"
                preserveAspectRatio="none"
                aria-label="Well-being trend chart"
              >
                <defs>
                  <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#d7f3e8" stopOpacity=".9" />
                    <stop offset="1" stopColor="#d7f3e8" stopOpacity=".05" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 126 C38 116 54 113 86 118 S137 91 170 103 S215 86 254 91 S297 63 336 77 S383 46 420 67 S468 51 520 28 V160 H0Z"
                  fill="url(#area)"
                />
                <path
                  d="M0 126 C38 116 54 113 86 118 S137 91 170 103 S215 86 254 91 S297 63 336 77 S383 46 420 67 S468 51 520 28"
                  fill="none"
                  stroke="#2d9b78"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              <div className="chart-x">
                <span>24 Jul</span>
                <span>31 Jul</span>
                <span>07 Aug</span>
                <span>14 Aug</span>
                <span>Today</span>
              </div>
            </div>
          </section>
          <section className="signal-card">
            <div className="card-header">
              <div>
                <h3>Today&apos;s signals</h3>
                <p>Based on your recent activity</p>
              </div>
              <Activity size={18} className="green-icon" />
            </div>
            <div className="signal-list">
              <div>
                <span className="signal-icon mint">
                  <Brain size={17} />
                </span>
                <p>
                  <strong>Emotional state</strong>
                  <small>More grounded than last week</small>
                </p>
                <b>Good</b>
              </div>
              <div>
                <span className="signal-icon peach">
                  <HeartHandshake size={17} />
                </span>
                <p>
                  <strong>Social connection</strong>
                  <small>You checked in with your circle</small>
                </p>
                <b>Good</b>
              </div>
              <div>
                <span className="signal-icon yellow">
                  <HeartPulse size={17} />
                </span>
                <p>
                  <strong>Support needed</strong>
                  <small>Rime has a suggestion for you</small>
                </p>
                <b className="suggestion">View</b>
              </div>
            </div>
          </section>
        </div>
        <div className="lower-grid">
          <section className="action-card">
            <div className="card-header">
              <div>
                <p className="eyebrow">Recommended next step</p>
                <h3>Make space for how you feel</h3>
              </div>
              <span className="action-number">01</span>
            </div>
            <p>{insight}</p>
            <div className="action-footer">
              <button
                className="secondary-button"
                onClick={() => setOpen(true)}
              >
                Talk it through <MessageCircleHeart size={16} />
              </button>
              <span>
                <ShieldCheck size={15} /> Reviewed with human oversight
              </span>
            </div>
          </section>
          <section className="support-card">
            <span className="support-icon">
              <Phone size={18} />
            </span>
            <div>
              <p className="eyebrow">Need a human voice?</p>
              <h3>Support is one call away</h3>
              <p>
                Connect with a trained counsellor through the NHAA helpline.
              </p>
              <a href="tel:14566">
                Call 14566 <ArrowUpRight size={15} />
              </a>
            </div>
          </section>
        </div>
        <footer className="disclaimer">
          <ShieldCheck size={15} />
          <span>
            HomoHealth supports your well-being and does not replace
            professional care.
          </span>
          <a
            href="https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response"
            target="_blank"
            rel="noreferrer"
          >
            Learn about mental health
          </a>
        </footer>
      </section>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <section
            className="counselor-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-top">
              <div className="rime-avatar">
                <Volume2 size={20} />
              </div>
              <div>
                <p className="eyebrow">Rime AI counselor</p>
                <h2>A quiet place to talk</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setOpen(false)}
                aria-label="Close counselor"
              >
                <X size={19} />
              </button>
            </div>
            <div className="conversation">
              {history.slice(-4).map((chat, index) => (
                <div
                  className={`chat-bubble ${chat.role}`}
                  key={`${chat.role}-${index}`}
                >
                  <small>{chat.role === "interviewer" ? "Rime" : "You"}</small>
                  <p>{chat.text}</p>
                </div>
              ))}
              {loading && (
                <div className="typing">
                  <i />
                  <i />
                  <i /> Rime is listening...
                </div>
              )}
            </div>
            {error && <p className="error-text">{error}</p>}
            <div className="assistance-panel">
              <div className="assistance-heading">
                <div>
                  <p className="eyebrow">Practical assistance</p>
                  <strong>Choose what you need now</strong>
                </div>
                <ShieldCheck size={17} />
              </div>
              <div className="assistance-grid">
                <a className="assistance-action emergency" href="tel:112"><span>Emergency</span><small>Call 112 now</small><Phone size={15} /></a>
                <a className="assistance-action counselling" href="tel:14566"><span>Counselling</span><small>NHAA helpline 14566</small><Phone size={15} /></a>
                <a className="assistance-action medical" href="tel:108"><span>Medical help</span><small>Ambulance 108</small><HeartPulse size={15} /></a>
                <a className="assistance-action legal" href="https://nalsa.gov.in/" target="_blank" rel="noreferrer"><span>Legal aid</span><small>Find free support</small><ArrowUpRight size={15} /></a>
              </div>
              <button className="safety-plan-button" onClick={() => { setMessage("Help me make a simple safety plan for today."); setError(""); }}><ShieldCheck size={15} /> Build a safety plan with Rime</button>
            </div>
            <div className="composer">
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Share what is on your mind..."
                rows={2}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void checkIn(message);
                  }
                }}
              />
              <div className="composer-actions">
                <span>Private & encrypted</span>
                <div>
                  <button
                    className={`mic-button ${recording ? "recording" : ""}`}
                    onClick={() => void toggleMic()}
                    aria-label={
                      recording ? "Stop recording" : "Start voice recording"
                    }
                  >
                    <Mic size={18} />
                  </button>
                  <button
                    className="send-button"
                    onClick={() => void checkIn(message)}
                    disabled={loading || !message.trim()}
                    aria-label="Send check-in"
                  >
                    <ArrowUpRight size={18} />
                  </button>
                </div>
              </div>
            </div>
            <p className="modal-note">
              <CircleHelp size={13} /> Rime offers supportive guidance, not a
              diagnosis.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
