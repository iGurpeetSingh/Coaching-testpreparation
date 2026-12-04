import { useEffect, useMemo, useState } from "react";
import AuthScreen from "./components/AuthScreen.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { checkDatabaseConnection } from "./lib/supabase.js";

const modules = {
  admitcrm: {
    name: "AdmitCRM",
    short: "Admissions",
    description: "Turn every enquiry into a well-managed admission journey.",
    subtitle: "Admissions & relationship management",
    icon: "users",
    tone: "peach",
    accent: "#c66d59",
    pages: [
      ["admitcrm.leads", "Leads", "users", "Manage enquiries, student profiles and lead stages."],
      ["admitcrm.followups", "Follow-ups", "clock", "Plan calls, reminders and next steps."],
      ["admitcrm.sessions", "Counselling & demos", "calendar", "Coordinate counselling and demo sessions."],
      ["admitcrm.applications", "Applications", "file", "Review applications and admission documents."],
      ["admitcrm.admissions", "Admissions", "graduation", "Manage offers, enrolments and confirmations."],
      ["admitcrm.reports", "Reports", "chart", "Review source, conversion and counselling outcomes."]
    ]
  },
  tutordesk: {
    name: "TutorDesk",
    short: "Teaching",
    description: "A focused workspace for teachers, lessons and student progress.",
    subtitle: "Teacher & teaching management",
    icon: "book",
    tone: "blue",
    accent: "#607fc4",
    pages: [
      ["tutordesk.students", "Students", "users", "Student profiles, guardians and learning goals."],
      ["tutordesk.schedule", "Schedule", "calendar", "Daily agenda and weekly teaching calendar."],
      ["tutordesk.lessons", "Lessons", "book", "Lesson plans, topics and learning materials."],
      ["tutordesk.homework", "Homework", "notebook", "Assignments, submissions and teacher feedback."],
      ["tutordesk.fees", "Fees", "wallet", "Fee plans, payments, receipts and follow-ups."],
      ["tutordesk.insights", "Insights", "chart", "Teaching activity and academic progress."]
    ]
  },
  doubtdesk: {
    name: "DoubtDesk",
    short: "Learning",
    description: "A calm learning space for asking questions and building understanding.",
    subtitle: "Student learning & AI tutoring",
    icon: "brain",
    tone: "mint",
    accent: "#4f9a86",
    pages: [
      ["doubtdesk.ask", "Ask a doubt", "sparkles", "Ask questions with text, images or voice when enabled."],
      ["doubtdesk.my-doubts", "My doubts", "messages", "Follow the status and history of your questions."],
      ["doubtdesk.find-help", "Find help", "search", "Find AI, teacher and community learning support."],
      ["doubtdesk.study-library", "Study library", "library", "Keep saved explanations, notes and flashcards."],
      ["doubtdesk.review", "Review & resolve", "check", "Revisit concepts and practise at your own pace."],
      ["doubtdesk.help-others", "Help others", "hand", "Contribute explanations in approved discussions."]
    ]
  }
};

const sharedPages = [
  ["shared.messages", "Messages", "messages", "Conversations across the institute, subject to permissions."],
  ["shared.notifications", "Notifications", "bell", "Important updates and reminders in one place."],
  ["shared.institute", "Institute setup", "building", "Workspace profile, academic structure and preferences."],
  ["shared.settings", "Settings", "settings", "Platform preferences and account configuration."]
];

const pageMeta = {
  overview: { title: "Platform overview", eyebrow: "YOUR CONNECTED WORKSPACE", description: "One foundation for admissions, teaching and student learning.", group: "Platform" },
  "admitcrm.overview": { title: "Admissions overview", eyebrow: "ADMITCRM", description: modules.admitcrm.description, group: "Admissions" },
  "tutordesk.overview": { title: "Teaching overview", eyebrow: "TUTORDESK", description: modules.tutordesk.description, group: "Teaching" },
  "doubtdesk.overview": { title: "Learning overview", eyebrow: "DOUBTDESK", description: modules.doubtdesk.description, group: "Learning" },
  "shared.messages": { title: "Messages", eyebrow: "SHARED SERVICES", description: "A unified communication space with role and institute boundaries.", group: "Shared services" },
  "shared.notifications": { title: "Notifications", eyebrow: "SHARED SERVICES", description: "Updates and reminders from the workspaces you are allowed to access.", group: "Shared services" },
  "shared.institute": { title: "Institute setup", eyebrow: "PLATFORM CONFIGURATION", description: "Set up the institute structure after the database is connected.", group: "Platform" },
  "shared.settings": { title: "Settings", eyebrow: "PLATFORM CONFIGURATION", description: "Platform preferences, account controls and connected services.", group: "Platform" }
};

Object.values(modules).forEach((module) => {
  module.pages.forEach(([id, label, icon, description]) => {
    pageMeta[id] = {
      title: label,
      eyebrow: module.name.toUpperCase(),
      description,
      group: module.name,
      module: module.name,
      icon
    };
  });
});

const sidebarGroups = [
  { label: "PLATFORM", items: [{ id: "overview", label: "Overview", icon: "grid" }] },
  {
    label: "ADMITCRM",
    note: "Admissions",
    items: [{ id: "admitcrm.overview", label: "Workspace home", icon: "layout" }, ...modules.admitcrm.pages.map(([id, label, icon]) => ({ id, label, icon }))]
  },
  {
    label: "TUTORDESK",
    note: "Teaching",
    items: [{ id: "tutordesk.overview", label: "Workspace home", icon: "layout" }, ...modules.tutordesk.pages.map(([id, label, icon]) => ({ id, label, icon }))]
  },
  {
    label: "DOUBTDESK",
    note: "Learning",
    items: [{ id: "doubtdesk.overview", label: "Workspace home", icon: "layout" }, ...modules.doubtdesk.pages.map(([id, label, icon]) => ({ id, label, icon }))]
  },
  { label: "SHARED SERVICES", items: sharedPages.map(([id, label, icon]) => ({ id, label, icon })) }
];

const allNavItems = sidebarGroups.flatMap((group) => group.items);

function Icon({ name, size = 18, strokeWidth = 1.8 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true
  };

  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    layout: <><rect x="3" y="3" width="18" height="18" rx="2.5" /><path d="M9 3v18M9 9h12" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 5.5v16M8 7h8M8 11h7" /></>,
    brain: <><path d="M12 18V5" /><path d="M8 6a3 3 0 0 1 6-1 3.5 3.5 0 0 1 5 4 3.5 3.5 0 0 1-1 6.6A3.5 3.5 0 0 1 14 19" /><path d="M12 8a3 3 0 0 0-5.8-1A3.5 3.5 0 0 0 5 13.6 3.5 3.5 0 0 0 10 19" /></>,
    messages: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.3a1.7 1.7 0 1 1-3.4 0v-.2A1.7 1.7 0 0 0 7.8 17l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9h-.3a1.7 1.7 0 1 1 0-3.4h.2A1.7 1.7 0 0 0 5.3 6l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2v-.3a1.7 1.7 0 1 1 3.4 0v.2A1.7 1.7 0 0 0 16.9 4l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.3a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.3 2.3Z" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m8 14 4-4 3 3 5-7" /></>,
    graduation: <><path d="m2 10 10-6 10 6-10 6z" /><path d="M6 12v5c3.5 3 8.5 3 12 0v-5M22 10v6" /></>,
    notebook: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v19H6.5A2.5 2.5 0 0 1 4 18.5z" /><path d="M4 6h3M4 11h3M4 16h3M9 7h7M9 11h7" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" /><path d="m5 2 .7 1.8L7.5 4.5l-1.8.7L5 7l-.7-1.8-1.8-.7 1.8-.7z" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2.5" /><path d="M3 9h18M16 14h2" /></>,
    building: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2" /></>,
    hand: <><path d="M8 11V5a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v8a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.5-2.7L3 14a2 2 0 0 1 3-2.6z" /></>,
    library: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v19H6.5A2.5 2.5 0 0 1 4 18.5z" /><path d="M8 7h8M8 11h8M8 15h5" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7h.01" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11" /><path d="m9 12 2 2 4-4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    filter: <><path d="M4 6h16M7 12h10M10 18h4" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>
  };

  return <svg {...common}>{paths[name] || paths.grid}</svg>;
}

function BrandMark() {
  return (
    <div className="brand-lockup">
      <div className="brand-mark"><span>A</span><i /></div>
      <div className="brand-copy">
        <strong>ALIENS</strong>
        <span>COACHING CLOUD</span>
      </div>
    </div>
  );
}

function StatusPill({ children, tone = "neutral" }) {
  return <span className={"status-pill status-" + tone}><i />{children}</span>;
}

function EmptyState({ icon = "layers", title, description, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && <button className="button button-soft" onClick={onAction}>{actionLabel}<Icon name="arrow" size={15} /></button>}
    </div>
  );
}

function App() {
  const {
    configured,
    user,
    sessionLoading,
    memberships,
    membershipsLoading,
    membershipError,
    refreshMemberships,
    signOut,
  } = useAuth();
  const [activeView, setActiveView] = useState("overview");
  const [databaseStatus, setDatabaseStatus] = useState({ connected: false, reason: "checking", message: "Checking database connection…" });
  const [databaseRefresh, setDatabaseRefresh] = useState(0);
  const [authActionError, setAuthActionError] = useState("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [doubtText, setDoubtText] = useState("");

  const currentPage = pageMeta[activeView] || pageMeta.overview;
  const roleCodes = useMemo(() => new Set(memberships.map((membership) => membership.role_code)), [memberships]);
  const isPlatformOwner = roleCodes.has("platform_owner");
  const isInstituteAdmin = roleCodes.has("institute_admin");
  const canManageInstitute = isPlatformOwner || isInstituteAdmin;

  function canAccessModule(moduleKey) {
    if (isPlatformOwner || isInstituteAdmin) return true;
    if (moduleKey === "admitcrm") return roleCodes.has("admission_manager") || roleCodes.has("counsellor");
    if (moduleKey === "tutordesk") return roleCodes.has("teacher");
    if (moduleKey === "doubtdesk") return roleCodes.has("student");
    return false;
  }

  function canAccessPage(pageId) {
    if (pageId === "overview") return true;
    const moduleKey = pageId.split(".")[0];
    if (modules[moduleKey]) return canAccessModule(moduleKey);
    if (pageId === "shared.institute") return canManageInstitute;
    return memberships.length > 0;
  }

  const visibleSidebarGroups = useMemo(() => sidebarGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessPage(item.id)),
    }))
    .filter((group) => group.items.length > 0), [memberships, roleCodes]);

  const visibleNavItems = useMemo(() => visibleSidebarGroups.flatMap((group) => group.items), [visibleSidebarGroups]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return visibleNavItems.slice(0, 7);
    return visibleNavItems.filter((item) => item.label.toLowerCase().includes(query) || item.id.toLowerCase().includes(query)).slice(0, 8);
  }, [search, visibleNavItems]);

  const allowedModules = useMemo(
    () => Object.entries(modules).filter(([moduleKey]) => canAccessModule(moduleKey)),
    [memberships, roleCodes]
  );

  useEffect(() => {
    let active = true;
    if (!configured) {
      setDatabaseStatus({ connected: false, reason: "missing_environment", message: "Supabase environment variables are missing." });
      return () => { active = false; };
    }
    checkDatabaseConnection().then((status) => {
      if (active) setDatabaseStatus(status);
    });
    return () => { active = false; };
  }, [configured, databaseRefresh]);

  useEffect(() => {
    if (!membershipsLoading && memberships.length > 0 && !canAccessPage(activeView)) {
      setActiveView("overview");
    }
  }, [membershipsLoading, memberships, activeView, roleCodes]);

  useEffect(() => {
    if (authActionError) {
      const timer = window.setTimeout(() => setAuthActionError(""), 5000);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [authActionError]);

  function navigate(id) {
    if (!canAccessPage(id)) {
      setToast("This section is not included in the role assigned to your account.");
      return;
    }
    setActiveView(id);
    setSearch("");
    setSearchOpen(false);
    setNotificationsOpen(false);
    setMobileSidebarOpen(false);
  }

  function showSetupNotice(message) {
    setToast(message || "Database and service connections are not configured yet. Nothing has been saved.");
    setNotificationsOpen(false);
  }

  function renderOverview() {
    return (
      <>
        <section className="welcome-hero">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-content">
            <div className="eyebrow eyebrow-light"><span className="eyebrow-dot" /> THE ALIENS ECOSYSTEM</div>
            <h1>One connected space<br /><em>for better learning.</em></h1>
            <p>Bring admissions, teaching and student learning together in one thoughtfully connected coaching platform.</p>
            <div className="hero-actions">
              <button className="button button-white" onClick={() => navigate("admitcrm.overview")}>Explore workspaces<Icon name="arrow" size={16} /></button>
              <span className="hero-caption"><Icon name="lock" size={13} /> Private institute workspace</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-glass glass-back" />
            <div className="hero-glass glass-front">
              <div className="glass-top"><span /><span /><span /></div>
              <div className="glass-logo"><div className="mini-mark">A</div><div><b>ALIENS</b><small>CONNECTED LEARNING</small></div></div>
              <div className="glass-lines"><i /><i /><i /></div>
              <div className="glass-orbs"><b /><b /><b /></div>
            </div>
            <div className="floating-chip chip-admit"><span className="chip-icon peach"><Icon name="users" size={15} /></span><b>Admissions</b><small>AdmitCRM</small></div>
            <div className="floating-chip chip-tutor"><span className="chip-icon blue"><Icon name="book" size={15} /></span><b>Teaching</b><small>TutorDesk</small></div>
            <div className="floating-chip chip-doubt"><span className="chip-icon mint"><Icon name="brain" size={15} /></span><b>Learning</b><small>DoubtDesk</small></div>
          </div>
          <div className="hero-bottom-label">DESIGNED TO WORK AS ONE <span>✳</span></div>
        </section>

        <div className="section-heading section-heading-spaced">
          <div><span className="eyebrow">THREE WORKSPACES · ONE PLATFORM</span><h2>Choose your workspace</h2><p>Each team gets a focused experience, connected to the same foundation.</p></div>
          <StatusPill tone="pending">Database setup pending</StatusPill>
        </div>

        <section className="workspace-grid">
          {allowedModules.map(([key, module]) => (
            <article className={"workspace-card " + module.tone} key={key}>
              <div className="workspace-card-top">
                <div className={"workspace-icon " + module.tone}><Icon name={module.icon} size={22} /></div>
                <span className="card-index">{key === "admitcrm" ? "01" : key === "tutordesk" ? "02" : "03"}</span>
              </div>
              <div className="workspace-card-copy">
                <span className="eyebrow">{module.subtitle}</span>
                <h3>{module.name}</h3>
                <p>{module.description}</p>
              </div>
              <div className="workspace-card-footer">
                <span>Open workspace</span>
                <button aria-label={"Open " + module.name} onClick={() => navigate(key + ".overview")}><Icon name="arrow" size={17} /></button>
              </div>
            </article>
          ))}
        </section>

        <section className="foundation-row">
          <div className="foundation-copy">
            <div className="foundation-icon"><Icon name="layers" size={20} /></div>
            <div><span className="eyebrow">SHARED FOUNDATION</span><h3>One identity. One institute. Connected work.</h3><p>Authentication, permissions, communications and records will be shared across all three workspaces.</p></div>
          </div>
          <button className="text-button" onClick={() => navigate("shared.institute")}>View platform setup <Icon name="arrow" size={15} /></button>
        </section>
      </>
    );
  }

  function renderModuleLanding(moduleKey) {
    const module = modules[moduleKey];
    const descriptions = {
      admitcrm: {
        kicker: "ADMISSION JOURNEY",
        title: "From first enquiry to confirmed admission.",
        stages: ["New", "Contacted", "Qualified", "Demo / Test", "Application", "Admitted"],
        emptyTitle: "Your admissions pipeline starts here",
        emptyText: "Once the database is connected, enquiries and applications assigned to this institute will appear here.",
        emptyIcon: "users",
        action: "Create an enquiry"
      },
      tutordesk: {
        kicker: "YOUR TEACHING SPACE",
        title: "Make every lesson more intentional.",
        stages: ["Plan", "Teach", "Review", "Support", "Track"],
        emptyTitle: "Your teaching day will take shape here",
        emptyText: "Assigned learners, lessons and teaching tasks will appear here after institute setup and account permissions are connected.",
        emptyIcon: "calendar",
        action: "Plan a lesson"
      },
      doubtdesk: {
        kicker: "STUDENT LEARNING SPACE",
        title: "Understand the concept, not just the answer.",
        stages: ["Ask", "Understand", "Practise", "Review", "Grow"],
        emptyTitle: "Your learning space is ready",
        emptyText: "Connect the student account and AI service to ask questions, save explanations and continue learning across sessions.",
        emptyIcon: "brain",
        action: "Set up learning access"
      }
    };
    const view = descriptions[moduleKey];

    return (
      <>
        <section className={"module-hero module-hero-" + module.tone}>
          <div className="module-hero-content">
            <div className="eyebrow"><span className="eyebrow-dot" /> {view.kicker}</div>
            <h1>{view.title}</h1>
            <p>{module.description}</p>
            <div className="module-hero-actions">
              <button className="button button-primary" onClick={() => navigate(module.pages[0][0])}>Explore {module.name}<Icon name="arrow" size={15} /></button>
              <span><Icon name="lock" size={13} /> Permission-aware by design</span>
            </div>
          </div>
          <div className={"module-hero-symbol " + module.tone}><Icon name={module.icon} size={78} strokeWidth={1.1} /></div>
          <div className="module-hero-index">ALIENS / {module.name.toUpperCase()}</div>
        </section>

        <div className="section-heading section-heading-spaced compact-heading">
          <div><span className="eyebrow">{module.name.toUpperCase()} MODULE</span><h2>Explore your tools</h2></div>
          <span className="small-muted">Select a section to continue</span>
        </div>

        <section className="feature-grid">
          {module.pages.map(([id, label, icon, description], index) => (
            <button className="feature-card" key={id} onClick={() => navigate(id)}>
              <div className={"feature-icon " + module.tone}><Icon name={icon} size={19} /></div>
              <span className="feature-number">{String(index + 1).padStart(2, "0")}</span>
              <h3>{label}</h3>
              <p>{description}</p>
              <span className="feature-link">Open section <Icon name="arrow" size={14} /></span>
            </button>
          ))}
        </section>

        {moduleKey === "admitcrm" && (
          <section className="panel journey-panel">
            <div className="panel-heading"><div><span className="eyebrow">LEAD JOURNEY</span><h3>Admission pipeline</h3><p>Keep every prospect moving through a clear process.</p></div><StatusPill tone="pending">Awaiting data</StatusPill></div>
            <div className="pipeline-flow">{view.stages.map((stage, i) => <div className="pipeline-stage" key={stage}><span>{String(i + 1).padStart(2, "0")}</span><b>{stage}</b>{i < view.stages.length - 1 && <Icon name="chevron" size={15} />}</div>)}</div>
            <EmptyState icon={view.emptyIcon} title={view.emptyTitle} description={view.emptyText} actionLabel={view.action} onAction={() => showSetupNotice()} />
          </section>
        )}

        {moduleKey === "tutordesk" && (
          <section className="panel teaching-panel">
            <div className="panel-heading"><div><span className="eyebrow">DAILY TEACHING</span><h3>Teaching desk</h3><p>A single place for the next lesson and the work around it.</p></div><StatusPill tone="pending">Awaiting data</StatusPill></div>
            <div className="teaching-empty-grid">
              <div className="teaching-empty-main"><div className="large-soft-icon blue"><Icon name="calendar" size={25} /></div><h3>No lessons scheduled yet</h3><p>Your personal agenda will appear here when a teacher account and schedule are connected.</p><button className="button button-soft" onClick={() => showSetupNotice()}>Schedule a lesson<Icon name="arrow" size={15} /></button></div>
              <div className="teaching-side-list">{[["notebook", "Homework review", "Assignments and submissions"], ["users", "Student roster", "Assigned learners and guardians"], ["wallet", "Fee follow-ups", "Shared billing records"]].map(([icon, title, text]) => <div className="side-list-item" key={title}><span className="side-list-icon"><Icon name={icon} size={17} /></span><div><b>{title}</b><small>{text}</small></div><Icon name="chevron" size={15} /></div>)}</div>
            </div>
          </section>
        )}

        {moduleKey === "doubtdesk" && (
          <section className="panel learning-panel">
            <div className="panel-heading"><div><span className="eyebrow">PERSONAL AI TUTOR</span><h3>What would you like to understand?</h3><p>Choose a learning mode and work through the idea at your own pace.</p></div><StatusPill tone="pending">AI not connected</StatusPill></div>
            <div className="ask-composer">
              <textarea value={doubtText} onChange={(event) => setDoubtText(event.target.value)} placeholder="Type a question or describe the concept you are finding difficult..." aria-label="Write a learning question" />
              <div className="ask-composer-footer"><span><Icon name="info" size={14} /> Your question will not be sent until an AI service is configured.</span><button className="button button-primary" onClick={() => showSetupNotice("The AI tutor is not connected yet. Your question has not been sent or stored.")}>Ask AI tutor<Icon name="arrow" size={15} /></button></div>
            </div>
            <div className="learning-modes">{[["sparkles", "Simple explanation"], ["book", "Step-by-step"], ["hand", "Give me a hint"], ["search", "Find my mistake"]].map(([icon, label]) => <button key={label} onClick={() => showSetupNotice("AI learning modes will be enabled after the AI provider is configured.")}><Icon name={icon} size={15} />{label}</button>)}</div>
          </section>
        )}
      </>
    );
  }

  function renderDetailPage() {
    const meta = currentPage;
    const moduleKey = activeView.split(".")[0];
    const module = modules[moduleKey];
    const isDoubt = moduleKey === "doubtdesk";
    const iconName = meta.icon || (activeView.startsWith("shared.") ? "layers" : "grid");
    const emptyTitles = {
      "admitcrm.leads": "No enquiries to display",
      "admitcrm.followups": "No follow-ups scheduled",
      "admitcrm.sessions": "No sessions scheduled",
      "admitcrm.applications": "No applications received",
      "admitcrm.admissions": "No admissions recorded",
      "admitcrm.reports": "Reports will appear here",
      "tutordesk.students": "No student profiles available",
      "tutordesk.schedule": "Your calendar is clear",
      "tutordesk.lessons": "No lessons created",
      "tutordesk.homework": "No homework assigned",
      "tutordesk.fees": "No fee records available",
      "tutordesk.insights": "Teaching insights are not available yet",
      "doubtdesk.ask": "AI tutor setup is required",
      "doubtdesk.my-doubts": "No doubts to display",
      "doubtdesk.find-help": "Learning help is not connected yet",
      "doubtdesk.study-library": "Your study library is empty",
      "doubtdesk.review": "Nothing to review yet",
      "doubtdesk.help-others": "Community access is not enabled yet",
      "shared.messages": "No conversations available",
      "shared.notifications": "You are all caught up",
      "shared.institute": "Institute workspace is not configured",
      "shared.settings": "Settings will be available after setup"
    };
    const actionLabels = {
      "admitcrm.leads": "Add an enquiry",
      "admitcrm.followups": "Schedule a follow-up",
      "admitcrm.sessions": "Schedule a session",
      "admitcrm.applications": "Review setup requirements",
      "admitcrm.admissions": "View admission setup",
      "admitcrm.reports": "Configure reporting",
      "tutordesk.students": "Add a student",
      "tutordesk.schedule": "Plan a lesson",
      "tutordesk.lessons": "Create a lesson",
      "tutordesk.homework": "Create homework",
      "tutordesk.fees": "Configure fee plans",
      "tutordesk.insights": "Connect academic records",
      "doubtdesk.ask": "Configure AI tutor",
      "doubtdesk.my-doubts": "Open learning workspace",
      "doubtdesk.find-help": "Configure help channels",
      "doubtdesk.study-library": "Open learning workspace",
      "doubtdesk.review": "Open learning workspace",
      "doubtdesk.help-others": "Review community settings",
      "shared.messages": "Configure communication",
      "shared.notifications": "Review notification setup",
      "shared.institute": "Configure institute",
      "shared.settings": "Review setup"
    };

    return (
      <div className="detail-page">
        <section className={"detail-banner " + (module ? "detail-" + module.tone : "detail-neutral")}>
          <div className="detail-banner-icon"><Icon name={iconName} size={25} /></div>
          <div><span className="eyebrow">{meta.eyebrow}</span><h1>{meta.title}</h1><p>{meta.description}</p></div>
          <StatusPill tone="pending">{isDoubt ? "Service pending" : "Setup pending"}</StatusPill>
        </section>
        <div className="detail-toolbar">
          <div><h2>{meta.title}</h2><p>Records will be shown here once the platform services are connected.</p></div>
          <button className="button button-primary" onClick={() => showSetupNotice()}><Icon name="plus" size={15} />{actionLabels[activeView] || "Configure section"}</button>
        </div>
        <section className="panel detail-empty-panel">
          <EmptyState
            icon={iconName}
            title={emptyTitles[activeView] || "This workspace is ready for setup"}
            description="This section is designed and navigable, but it is not connected to a database yet. No demo records are being shown as real institute data."
            actionLabel="View platform setup"
            onAction={() => navigate("shared.institute")}
          />
        </section>
        <div className="detail-note"><Icon name="shield" size={17} /><span>Access to this section will be controlled by institute membership, role permissions and record-level authorization.</span></div>
      </div>
    );
  }

  if (!configured) return <AuthScreen configurationMissing />;
  if (sessionLoading || membershipsLoading) {
    return <main className="auth-shell"><section className="auth-card auth-config-card"><div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div><h1>Preparing your workspace</h1><p>Restoring the secure session and checking institute permissions…</p></section></main>;
  }
  if (!user) return <AuthScreen />;

  return (
    <div className="app-shell">
      {mobileSidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileSidebarOpen(false)} />}
      <aside className={"sidebar " + (mobileSidebarOpen ? "sidebar-open" : "")}>
        <div className="sidebar-top">
          <BrandMark />
          <button className="sidebar-close" aria-label="Close menu" onClick={() => setMobileSidebarOpen(false)}><Icon name="close" size={18} /></button>
        </div>

        <button className="institute-switcher" onClick={() => showSetupNotice("Institute switching will be enabled after institute records and memberships are configured.")}>
          <span className="institute-avatar">A</span>
          <span className="institute-copy"><b>{memberships.find((membership) => membership.institutes?.name)?.institutes?.name || (isPlatformOwner ? "Platform Owner" : "Institute workspace")}</b><small>{memberships.length ? "Authorized membership" : "No workspace membership"}</small></span>
          <Icon name="chevron" size={15} />
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {visibleSidebarGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-heading">{group.label}{group.note && <span>{group.note}</span>}</div>
              {group.items.map((item) => (
                <button key={item.id} className={"nav-item " + (activeView === item.id ? "nav-active" : "")} onClick={() => navigate(item.id)}>
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {activeView === item.id && <i className="nav-active-marker" />}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="setup-mini-card">
            <div className="setup-mini-top"><span className="setup-mini-icon"><Icon name="layers" size={16} /></span><StatusPill tone="pending">In setup</StatusPill></div>
            <b>{databaseStatus.connected ? "Database connected" : "Database setup"}</b>
            <p>{databaseStatus.connected ? "Supabase is responding to the application." : "Run the Supabase schema migration to activate data services."}</p>
            {canManageInstitute && <button onClick={() => navigate("shared.institute")}>View setup <Icon name="arrow" size={13} /></button>}
          </div>
          <div className="sidebar-foot"><span className="sidebar-foot-mark">A</span><span>ALIENS COMPANY</span><span className="version-label">FOUNDATION</span></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileSidebarOpen(true)}><Icon name="menu" size={20} /></button>
            <div className="breadcrumbs"><span>{currentPage.group}</span><Icon name="chevron" size={13} /><b>{currentPage.title}</b></div>
          </div>
          <div className="topbar-actions">
            <div className={"global-search " + (searchOpen ? "search-focused" : "")}>
              <Icon name="search" size={17} />
              <input value={search} onChange={(event) => { setSearch(event.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} onKeyDown={(event) => { if (event.key === "Enter" && filteredItems[0]) navigate(filteredItems[0].id); if (event.key === "Escape") setSearchOpen(false); }} placeholder="Search workspaces..." aria-label="Search workspaces" />
              
              {searchOpen && <><button className="search-dismiss" aria-label="Close search" onClick={() => setSearchOpen(false)} /><div className="search-results">{filteredItems.length ? filteredItems.map((item) => <button key={item.id} onClick={() => navigate(item.id)}><Icon name={item.icon} size={16} /><span>{item.label}</span><small>{item.id.split(".")[0] === "shared" ? "Shared" : modules[item.id.split(".")[0]]?.name}</small></button>) : <p>No matching workspace sections.</p>}</div></>}
            </div>
            <span className="topbar-divider" />
            <button className={"icon-button notification-button " + (notificationsOpen ? "icon-button-active" : "")} aria-label="Notifications" onClick={() => setNotificationsOpen((value) => !value)}><Icon name="bell" size={18} /></button>
            <div className="account-chip account-chip-auth"><div className="account-avatar"><Icon name="user" size={16} /></div><div><b>{user?.user_metadata?.full_name || "Signed in"}</b><small>{user?.email || "Authenticated account"}</small></div><button className="signout-button" onClick={async () => { try { await signOut(); } catch (error) { setAuthActionError(error.message || "Sign out failed."); } }}>Sign out</button></div>
            {notificationsOpen && <div className="notification-popover"><div className="popover-head"><b>Notifications</b><StatusPill>In-app</StatusPill></div><EmptyState icon="bell" title="No notifications yet" description="Updates will appear here when institute services are connected." /></div>}
          </div>
        </header>

        <div className="content-area">
          <div className="content-topline"><div className="breadcrumb-mobile">{currentPage.group} <span>/</span> {currentPage.title}</div><div className="preview-status"><span className="preview-dot" /> {databaseStatus.connected ? "SUPABASE CONNECTED" : "DATABASE SETUP PENDING"}</div></div>
          {!databaseStatus.connected && <div className="inline-setup-alert"><Icon name="info" size={15} /><span>{databaseStatus.reason === "database_or_migration" ? "Supabase keys are detected, but the database schema or health-check function is not available yet. Run supabase/schema.sql in the SQL Editor." : databaseStatus.message}</span></div>}
          {membershipError ? (
            <section className="panel membership-panel"><div className="empty-icon"><Icon name="database" size={22} /></div><h2>Database schema is not ready</h2><p>{membershipError}</p><p>Open the Supabase SQL Editor and run <code>supabase/schema.sql</code> from this repository, then retry.</p><button className="button button-primary" onClick={() => { setDatabaseRefresh((value) => value + 1); refreshMemberships(); }}>Retry connection</button></section>
          ) : memberships.length === 0 ? (
            <section className="panel membership-panel"><div className="empty-icon"><Icon name="lock" size={22} /></div><span className="eyebrow">ACCOUNT CREATED · ACCESS NOT ASSIGNED</span><h2>Your institute workspace is not assigned yet</h2><p>This login is authenticated, but it does not have an institute membership or platform-owner role. No institute records are accessible to this account yet.</p><div className="membership-user"><span>Signed-in account</span><b>{user?.email}</b></div><button className="button button-soft" onClick={() => refreshMemberships()}>Check access again <Icon name="arrow" size={14} /></button><button className="membership-signout" onClick={async () => { try { await signOut(); } catch (error) { setAuthActionError(error.message || "Sign out failed."); } }}>Sign out</button></section>
          ) : activeView === "shared.institute" ? (
            <section className="panel database-panel">
              <div className="database-panel-head"><div><span className="eyebrow">SUPABASE DATABASE</span><h2>Platform database status</h2><p>Connection, migration state and active memberships.</p></div><StatusPill tone={databaseStatus.connected ? "success" : "pending"}>{databaseStatus.connected ? "Connected" : "Setup pending"}</StatusPill></div>
              <div className="database-status-row"><span className={"database-status-icon " + (databaseStatus.connected ? "database-ok" : "")}><Icon name={databaseStatus.connected ? "check" : "database"} size={20} /></span><div><b>{databaseStatus.connected ? "Supabase is responding" : "Schema migration is not confirmed"}</b><p>{databaseStatus.message}</p></div></div>
              <div className="database-info-grid"><div><small>Authentication</small><b>{user?.email}</b><span>Supabase Auth session</span></div><div><small>Assigned roles</small><b>{[...roleCodes].join(", ") || "None"}</b><span>From institute_memberships</span></div><div><small>Database schema</small><b>{databaseStatus.connected ? "Health check passed" : "Pending migration"}</b><span>Supabase public schema</span></div></div>
              <div className="database-next-step"><b>Next database action</b><p>Run the SQL file <code>supabase/schema.sql</code> in Supabase → SQL Editor. It creates the unified tables, role catalogue, profile trigger and Row Level Security policies. It does not create or assign the platform owner.</p><a href="https://github.com/iGurpeetSingh/Coaching-testpreparation/blob/main/supabase/schema.sql" target="_blank" rel="noreferrer">Open database schema in GitHub <Icon name="arrow" size={14} /></a></div>
              <div className="database-controls"><button className="button button-primary" onClick={() => { setDatabaseRefresh((value) => value + 1); refreshMemberships(); }}>Refresh status <Icon name="arrow" size={14} /></button><span>Database migrations are applied manually in Supabase SQL Editor.</span></div>
            </section>
          ) : activeView === "overview" ? renderOverview() : activeView.endsWith(".overview") ? renderModuleLanding(activeView.split(".")[0]) : renderDetailPage()}
          {authActionError && <div className="toast-message" role="alert"><Icon name="info" size={17} /><span>{authActionError}</span></div>}
          <footer className="app-footer"><span>© {new Date().getFullYear()} ALIENS COMPANY</span><span>One platform · Three connected workspaces</span><button onClick={() => { setDatabaseRefresh((value) => value + 1); refreshMemberships(); }}>Platform status <Icon name="info" size={13} /></button></footer>
        </div>
      </main>

      {toast && <div className="toast-message" role="status"><Icon name="info" size={17} /><span>{toast}</span><button aria-label="Dismiss message" onClick={() => setToast("")}><Icon name="close" size={15} /></button></div>}
    </div>
  );
}

export default App;
