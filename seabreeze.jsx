import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  LayoutDashboard, Briefcase, FileText, PenTool, Hammer, Truck, HardHat,
  Users, ShoppingCart, GitBranch, UserCog, LogOut, Plus, Trash2, Edit3,
  Search, Filter, Calendar as CalIcon, ChevronLeft, ChevronRight, X,
  Lock, Unlock, Save, AlertCircle, CheckCircle2, Clock, Paperclip,
  DollarSign, TrendingUp, TrendingDown, Activity, Building2
} from "lucide-react";

// ============================================================
// STORAGE LAYER — persists across sessions via window.storage
// ============================================================
const COLLECTIONS = [
  "jobs", "estimates", "drafting", "fabrication", "deliveries",
  "installation", "personnel", "purchases", "changeOrders", "users", "session"
];

const safeGet = async (key, fallback) => {
  try {
    const r = await window.storage.get(key);
    return r ? JSON.parse(r.value) : fallback;
  } catch { return fallback; }
};
const safeSet = async (key, value) => {
  try { await window.storage.set(key, JSON.stringify(value)); } catch {}
};

const uid = () => Math.random().toString(36).slice(2, 10);
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmt$ = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

// ============================================================
// SEED DATA — only used on first run
// ============================================================
const SEED = {
  users: [
    { id: "u1", username: "admin", tempPassword: "changeme", mustReset: true, role: "administrator", name: "System Admin" },
    { id: "u2", username: "mwilson", tempPassword: "changeme", mustReset: true, role: "foreman", name: "Mike Wilson" },
  ],
  personnel: [
    { id: "p1", name: "Mario Russo", category: "driver", crew: null, foreman: null },
    { id: "p2", name: "Tony Greco", category: "driver", crew: null, foreman: null },
    { id: "p3", name: "Mike Wilson", category: "foreman", crew: null, foreman: null },
    { id: "p4", name: "Joe Carbone", category: "foreman", crew: null, foreman: null },
    { id: "p5", name: "Luis Mendez", category: "field", crew: "A", foreman: "p3" },
    { id: "p6", name: "Dave Kim", category: "field", crew: "A", foreman: "p3" },
    { id: "p7", name: "Ray Patel", category: "field", crew: "B", foreman: "p4" },
    { id: "p8", name: "Sam Brooks", category: "field", crew: "B", foreman: "p4" },
    { id: "p9", name: "Frank Liu", category: "shop", crew: null, foreman: null },
    { id: "p10", name: "Carlos Diaz", category: "shop", crew: null, foreman: null },
    { id: "p11", name: "Ed Novak", category: "draftsman", crew: null, foreman: null },
    { id: "p12", name: "Priya Shah", category: "draftsman", crew: null, foreman: null },
  ],
  jobs: [
    { id: "j1", number: "J25-001", name: "Royal Bank of Canada — 42FL", contract: 1850000, manhours: 0, laborCost: 0, notes: "" },
    { id: "j2", number: "J25-002", name: "Hudson Yards Tower B — Mech Rm", contract: 720000, manhours: 0, laborCost: 0, notes: "" },
  ],
  estimates: [
    { id: "e1", name: "One Vanderbilt — 32FL Retrofit", bidAmount: 410000, customer: "Skyline Mechanical", estimator: "J. Doe", status: "submitted", notes: "", attachments: [] },
  ],
  drafting: [
    { id: "d1", project: "Royal Bank of Canada — 42FL", draftsman: "p11", sketchNumber: "42-1", revision: 2, status: "approved" },
    { id: "d2", project: "Royal Bank of Canada — 42FL", draftsman: "p11", sketchNumber: "42-2", revision: 0, status: "initial" },
  ],
  fabrication: [
    { id: "f1", jobId: "j1", sketchNumber: "42-1", pieces: "PC 100-180", date: todayISO(), status: "in_fabrication" },
  ],
  deliveries: [],
  installation: [],
  purchases: [
    { id: "pu1", date: todayISO(), vendor: "Steel Supply Co", material: "Galvanized duct", description: "24ga sheet, 4x10", cost: 8400, jobId: "j1", category: "material", notes: "" },
  ],
  changeOrders: [],
};

// ============================================================
// ROOT
// ============================================================
export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState(null);
  const [data, setData] = useState({});
  const [resetPwdFor, setResetPwdFor] = useState(null);

  // Load all collections
  useEffect(() => {
    (async () => {
      const next = {};
      for (const k of COLLECTIONS) {
        if (k === "session") continue;
        next[k] = await safeGet(k, SEED[k] || []);
      }
      // Seed first run
      for (const k of Object.keys(SEED)) {
        const existing = await safeGet(k, null);
        if (!existing) await safeSet(k, SEED[k]);
      }
      const sess = await safeGet("session", null);
      setData(next);
      setSession(sess);
      setLoaded(true);
    })();
  }, []);

  const update = async (key, value) => {
    setData(d => ({ ...d, [key]: value }));
    await safeSet(key, value);
  };

  const login = async (username, password) => {
    const u = (data.users || []).find(x => x.username === username && x.tempPassword === password);
    if (!u) return { ok: false, msg: "Invalid credentials" };
    if (u.mustReset) { setResetPwdFor(u); return { ok: true, mustReset: true }; }
    const s = { userId: u.id, loggedAt: Date.now() };
    setSession(s); await safeSet("session", s);
    return { ok: true };
  };

  const completeReset = async (newPwd) => {
    const updated = data.users.map(u => u.id === resetPwdFor.id ? { ...u, tempPassword: newPwd, mustReset: false } : u);
    await update("users", updated);
    const s = { userId: resetPwdFor.id, loggedAt: Date.now() };
    setSession(s); await safeSet("session", s);
    setResetPwdFor(null);
  };

  const logout = async () => { setSession(null); await safeSet("session", null); };

  if (!loaded) return <SplashScreen />;
  if (resetPwdFor) return <ResetPasswordScreen user={resetPwdFor} onComplete={completeReset} />;
  if (!session) return <LoginScreen onLogin={login} />;

  const me = (data.users || []).find(u => u.id === session.userId);
  if (!me) { logout(); return null; }

  return <Shell data={data} update={update} me={me} onLogout={logout} />;
}

// ============================================================
// LOGIN / AUTH SCREENS
// ============================================================
function SplashScreen() {
  return (
    <div style={baseStyle} className="min-h-screen flex items-center justify-center text-neutral-400">
      <div className="text-center">
        <div className="text-xs tracking-[0.4em] mb-2 text-amber-500">SEABREEZE</div>
        <div className="text-xs tracking-widest">LOADING OPERATIONS</div>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin }) {
  const [u, setU] = useState("admin");
  const [p, setP] = useState("changeme");
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e?.preventDefault();
    const r = await onLogin(u, p);
    if (!r.ok) setErr(r.msg);
  };
  return (
    <div style={baseStyle} className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-10 text-center">
          <div className="inline-flex items-center gap-3 mb-3">
            <div className="w-8 h-8 border border-amber-500 rotate-45 flex items-center justify-center">
              <div className="w-2 h-2 bg-amber-500 -rotate-45"></div>
            </div>
          </div>
          <div className="text-[10px] tracking-[0.5em] text-amber-500 mb-1">SEABREEZE</div>
          <div className="text-2xl text-neutral-100 tracking-wider font-light">MECHANICAL CORP</div>
          <div className="text-[10px] tracking-[0.3em] text-neutral-500 mt-2">OPERATIONS CONTROL CENTER</div>
        </div>
        <form onSubmit={submit} className="space-y-4 border border-neutral-800 bg-neutral-950/60 backdrop-blur p-8">
          <div>
            <label className="block text-[10px] tracking-widest text-neutral-500 mb-2">USERNAME</label>
            <input value={u} onChange={e => setU(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[10px] tracking-widest text-neutral-500 mb-2">PASSWORD</label>
            <input type="password" value={p} onChange={e => setP(e.target.value)} className={inputCls} />
          </div>
          {err && <div className="text-xs text-red-400 flex items-center gap-2"><AlertCircle size={14} />{err}</div>}
          <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-black text-sm tracking-widest py-3 transition-colors">
            SIGN IN
          </button>
          <div className="text-[10px] text-neutral-600 leading-relaxed pt-2 border-t border-neutral-900">
            Demo accounts: <span className="text-neutral-400">admin / changeme</span> (full access),{" "}
            <span className="text-neutral-400">mwilson / changeme</span> (foreman, read-only)
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordScreen({ user, onComplete }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [err, setErr] = useState("");
  const submit = (e) => {
    e.preventDefault();
    if (p1.length < 6) return setErr("Minimum 6 characters");
    if (p1 !== p2) return setErr("Passwords don't match");
    onComplete(p1);
  };
  return (
    <div style={baseStyle} className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm border border-amber-500/30 bg-neutral-950/60 p-8">
        <div className="text-[10px] tracking-[0.4em] text-amber-500 mb-1">FIRST LOGIN</div>
        <div className="text-lg text-neutral-100 mb-6">Set a new password</div>
        <div className="text-xs text-neutral-400 mb-4">Welcome, {user.name}. You must replace the temporary password.</div>
        <input type="password" placeholder="New password" value={p1} onChange={e => setP1(e.target.value)} className={inputCls + " mb-3"} />
        <input type="password" placeholder="Confirm" value={p2} onChange={e => setP2(e.target.value)} className={inputCls} />
        {err && <div className="text-xs text-red-400 mt-3">{err}</div>}
        <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-black text-sm tracking-widest py-3 mt-5">
          CONTINUE
        </button>
      </form>
    </div>
  );
}

// ============================================================
// SHELL — sidebar + main content
// ============================================================
function Shell({ data, update, me, onLogout }) {
  const [view, setView] = useState("dashboard");
  const isAdmin = me.role === "administrator";
  const isForeman = me.role === "foreman";

  // Permissions: foreman has READ-only on a subset
  const canWrite = (v) => {
    if (isAdmin) return true;
    if (isForeman) return false; // read-only on all permitted views
    return false;
  };
  const canView = (v) => {
    if (isAdmin) return true;
    if (isForeman) return ["dashboard", "drafting", "fabrication", "deliveries", "installation", "manpower", "changeOrders"].includes(v);
    return false;
  };

  const nav = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "jobs", label: "Job Costing", icon: Briefcase },
    { id: "estimates", label: "Estimating", icon: FileText },
    { id: "drafting", label: "Drafting", icon: PenTool },
    { id: "fabrication", label: "Fabrication", icon: Hammer },
    { id: "deliveries", label: "Deliveries", icon: Truck },
    { id: "installation", label: "Installation", icon: HardHat },
    { id: "manpower", label: "Manpower", icon: Users },
    { id: "purchasing", label: "Purchasing", icon: ShoppingCart },
    { id: "changeOrders", label: "Change Orders", icon: GitBranch },
    { id: "users", label: "Users", icon: UserCog, adminOnly: true },
  ];

  const ctx = { data, update, me, canWrite: canWrite(view), readonly: !canWrite(view) };

  return (
    <div style={baseStyle} className="min-h-screen text-neutral-200 flex">
      {/* SIDEBAR */}
      <aside className="w-60 border-r border-neutral-900 flex flex-col bg-neutral-950/60">
        <div className="p-5 border-b border-neutral-900">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-5 h-5 border border-amber-500 rotate-45 flex items-center justify-center">
              <div className="w-1.5 h-1.5 bg-amber-500 -rotate-45"></div>
            </div>
            <div className="text-[9px] tracking-[0.4em] text-amber-500">SEABREEZE</div>
          </div>
          <div className="text-sm text-neutral-100 tracking-wider">OPS CONTROL</div>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {nav.filter(n => !n.adminOnly || isAdmin).filter(n => canView(n.id)).map(n => {
            const Icon = n.icon;
            const active = view === n.id;
            return (
              <button key={n.id} onClick={() => setView(n.id)}
                className={`w-full flex items-center gap-3 px-5 py-2.5 text-xs tracking-wide transition-colors border-l-2 ${
                  active ? "bg-amber-500/10 text-amber-400 border-amber-500" : "text-neutral-400 border-transparent hover:text-neutral-100 hover:bg-neutral-900/50"
                }`}>
                <Icon size={15} />
                <span className="uppercase">{n.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-neutral-900 p-4">
          <div className="text-[10px] tracking-widest text-neutral-600 mb-1">SIGNED IN</div>
          <div className="text-sm text-neutral-200 truncate">{me.name}</div>
          <div className="text-[10px] tracking-wide text-amber-500/70 uppercase mb-3">{me.role}</div>
          <button onClick={onLogout} className="flex items-center gap-2 text-[10px] tracking-widest text-neutral-500 hover:text-neutral-200 transition-colors">
            <LogOut size={12} /> SIGN OUT
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 overflow-y-auto">
        <ReadOnlyBanner show={ctx.readonly && view !== "dashboard"} />
        {view === "dashboard" && <Dashboard {...ctx} setView={setView} />}
        {view === "jobs" && <Jobs {...ctx} />}
        {view === "estimates" && <Estimates {...ctx} />}
        {view === "drafting" && <Drafting {...ctx} />}
        {view === "fabrication" && <Fabrication {...ctx} />}
        {view === "deliveries" && <Deliveries {...ctx} />}
        {view === "installation" && <Installation {...ctx} />}
        {view === "manpower" && <Manpower {...ctx} />}
        {view === "purchasing" && <Purchasing {...ctx} />}
        {view === "changeOrders" && <ChangeOrders {...ctx} />}
        {view === "users" && isAdmin && <UsersAdmin {...ctx} />}
      </main>
    </div>
  );
}

function ReadOnlyBanner({ show }) {
  if (!show) return null;
  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-300 text-[11px] tracking-widest px-8 py-2 flex items-center gap-2">
      <Lock size={12} /> READ-ONLY MODE
    </div>
  );
}

// ============================================================
// DASHBOARD
// ============================================================
function Dashboard({ data, setView }) {
  const jobs = data.jobs || [];
  const purchases = data.purchases || [];
  const changeOrders = data.changeOrders || [];
  const estimates = data.estimates || [];
  const fab = data.fabrication || [];
  const deliv = data.deliveries || [];

  const totals = useMemo(() => {
    let revenue = 0, mat = 0, labor = 0, co = 0;
    jobs.forEach(j => {
      const jChanges = changeOrders.filter(c => c.jobId === j.id && c.status === "approved").reduce((s, c) => s + Number(c.price || 0), 0);
      const jMat = purchases.filter(p => p.jobId === j.id).reduce((s, p) => s + Number(p.cost || 0), 0);
      revenue += Number(j.contract || 0) + jChanges;
      mat += jMat;
      labor += Number(j.laborCost || 0);
      co += jChanges;
    });
    return { revenue, mat, labor, co, profit: revenue - mat - labor };
  }, [jobs, purchases, changeOrders]);

  const pendingEstimates = estimates.filter(e => e.status === "submitted" || e.status === "pending").length;
  const fabInProgress = fab.filter(f => f.status === "in_fabrication").length;
  const upcomingDeliv = deliv.filter(d => new Date(d.date) >= new Date(todayISO())).length;

  return (
    <div className="p-8">
      <Header title="OPERATIONS DASHBOARD" subtitle="Real-time view across all modules" />

      {/* KPI ROW */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <Kpi label="TOTAL CONTRACT VALUE" value={fmt$(totals.revenue)} accent="amber" icon={DollarSign} />
        <Kpi label="MATERIAL SPEND" value={fmt$(totals.mat)} accent="neutral" icon={ShoppingCart} />
        <Kpi label="LABOR COST" value={fmt$(totals.labor)} accent="neutral" icon={HardHat} />
        <Kpi label="PROJECTED PROFIT" value={fmt$(totals.profit)} accent={totals.profit >= 0 ? "green" : "red"} icon={totals.profit >= 0 ? TrendingUp : TrendingDown} />
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <Kpi label="ACTIVE JOBS" value={jobs.length} accent="amber" icon={Briefcase} small onClick={() => setView("jobs")} />
        <Kpi label="OPEN ESTIMATES" value={pendingEstimates} accent="amber" icon={FileText} small onClick={() => setView("estimates")} />
        <Kpi label="IN FABRICATION" value={fabInProgress} accent="amber" icon={Hammer} small onClick={() => setView("fabrication")} />
      </div>

      {/* JOB PROFITABILITY TABLE */}
      <div className="border border-neutral-800 bg-neutral-950/40 mb-8">
        <div className="px-6 py-3 border-b border-neutral-800 flex items-center justify-between">
          <div className="text-xs tracking-[0.3em] text-neutral-400">JOB PROFITABILITY</div>
          <button onClick={() => setView("jobs")} className="text-[10px] tracking-widest text-amber-500 hover:text-amber-400">VIEW ALL →</button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] tracking-widest text-neutral-500 border-b border-neutral-900">
              <th className="px-6 py-3">JOB</th>
              <th className="py-3">CONTRACT</th>
              <th className="py-3">CHANGE ORDERS</th>
              <th className="py-3">MATERIAL</th>
              <th className="py-3">LABOR</th>
              <th className="py-3">PROFIT</th>
              <th className="py-3 pr-6">MARGIN</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map(j => {
              const co = changeOrders.filter(c => c.jobId === j.id && c.status === "approved").reduce((s, c) => s + Number(c.price || 0), 0);
              const mat = purchases.filter(p => p.jobId === j.id).reduce((s, p) => s + Number(p.cost || 0), 0);
              const rev = Number(j.contract || 0) + co;
              const profit = rev - mat - Number(j.laborCost || 0);
              const margin = rev ? (profit / rev * 100).toFixed(1) : "0.0";
              return (
                <tr key={j.id} className="border-b border-neutral-900 last:border-0 hover:bg-neutral-900/30">
                  <td className="px-6 py-3">
                    <div className="text-amber-500 text-[11px] tracking-wider">{j.number}</div>
                    <div className="text-neutral-200">{j.name}</div>
                  </td>
                  <td className="py-3 text-neutral-300">{fmt$(j.contract)}</td>
                  <td className="py-3 text-neutral-300">{fmt$(co)}</td>
                  <td className="py-3 text-neutral-400">{fmt$(mat)}</td>
                  <td className="py-3 text-neutral-400">{fmt$(j.laborCost)}</td>
                  <td className={`py-3 ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{fmt$(profit)}</td>
                  <td className={`py-3 pr-6 ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{margin}%</td>
                </tr>
              );
            })}
            {jobs.length === 0 && <tr><td colSpan={7} className="px-6 py-8 text-center text-neutral-600 text-xs">No jobs yet</td></tr>}
          </tbody>
        </table>
      </div>

      {/* QUICK GRID */}
      <div className="grid grid-cols-2 gap-4">
        <QuickPanel title="RECENT PURCHASES" onView={() => setView("purchasing")}>
          {purchases.slice(0, 5).map(p => (
            <div key={p.id} className="flex items-center justify-between py-2 border-b border-neutral-900 last:border-0 text-xs">
              <div>
                <div className="text-neutral-200">{p.vendor}</div>
                <div className="text-neutral-500 text-[10px]">{p.date} · {p.material}</div>
              </div>
              <div className="text-amber-400">{fmt$(p.cost)}</div>
            </div>
          ))}
          {purchases.length === 0 && <Empty />}
        </QuickPanel>

        <QuickPanel title="UPCOMING DELIVERIES" onView={() => setView("deliveries")}>
          {deliv.slice(0, 5).map(d => (
            <div key={d.id} className="flex items-center justify-between py-2 border-b border-neutral-900 last:border-0 text-xs">
              <div>
                <div className="text-neutral-200">{d.material}</div>
                <div className="text-neutral-500 text-[10px]">{d.date} · {d.window}</div>
              </div>
              <div className="text-neutral-400 text-[10px]">{d.driver || "—"}</div>
            </div>
          ))}
          {deliv.length === 0 && <Empty />}
        </QuickPanel>
      </div>
    </div>
  );
}

// ============================================================
// JOBS / JOB COSTING
// ============================================================
function Jobs({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState("");

  const list = (data.jobs || []).filter(j =>
    !q || j.name.toLowerCase().includes(q.toLowerCase()) || j.number.toLowerCase().includes(q.toLowerCase())
  );

  const save = async (j) => {
    const list = data.jobs || [];
    const next = j.id ? list.map(x => x.id === j.id ? j : x) : [...list, { ...j, id: uid() }];
    await update("jobs", next);
    setEditing(null);
  };
  const remove = async (id) => {
    if (!confirm("Delete this job?")) return;
    await update("jobs", (data.jobs || []).filter(x => x.id !== id));
  };

  return (
    <div className="p-8">
      <Header title="JOB COSTING" subtitle="Per-job financial performance · automatic roll-up from Change Orders + Purchasing"
        action={!readonly && <BtnAdd onClick={() => setEditing({ number: "", name: "", contract: 0, manhours: 0, laborCost: 0, notes: "" })} label="NEW JOB" />} />

      <SearchBar value={q} onChange={setQ} placeholder="Search jobs by name or number..." />

      <div className="border border-neutral-800 bg-neutral-950/40">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] tracking-widest text-neutral-500 border-b border-neutral-900">
              <th className="px-6 py-3">JOB</th>
              <th className="py-3">ORIG. CONTRACT</th>
              <th className="py-3">APPR. CO</th>
              <th className="py-3">REVISED VALUE</th>
              <th className="py-3">MATERIAL</th>
              <th className="py-3">MANHOURS</th>
              <th className="py-3">LABOR</th>
              <th className="py-3">PROFIT</th>
              <th className="py-3 pr-6"></th>
            </tr>
          </thead>
          <tbody>
            {list.map(j => {
              const co = (data.changeOrders || []).filter(c => c.jobId === j.id && c.status === "approved").reduce((s, c) => s + Number(c.price || 0), 0);
              const mat = (data.purchases || []).filter(p => p.jobId === j.id).reduce((s, p) => s + Number(p.cost || 0), 0);
              const rev = Number(j.contract || 0) + co;
              const profit = rev - mat - Number(j.laborCost || 0);
              return (
                <tr key={j.id} className="border-b border-neutral-900 last:border-0 hover:bg-neutral-900/30">
                  <td className="px-6 py-3">
                    <div className="text-amber-500 text-[11px] tracking-wider">{j.number}</div>
                    <div className="text-neutral-100">{j.name}</div>
                  </td>
                  <td className="py-3 text-neutral-300">{fmt$(j.contract)}</td>
                  <td className="py-3 text-neutral-300">{fmt$(co)}</td>
                  <td className="py-3 text-amber-400">{fmt$(rev)}</td>
                  <td className="py-3 text-neutral-400">{fmt$(mat)}</td>
                  <td className="py-3 text-neutral-400">{j.manhours || 0}</td>
                  <td className="py-3 text-neutral-400">{fmt$(j.laborCost)}</td>
                  <td className={`py-3 ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>{fmt$(profit)}</td>
                  <td className="py-3 pr-6 text-right">
                    {!readonly && <RowActions onEdit={() => setEditing(j)} onDelete={() => remove(j.id)} />}
                  </td>
                </tr>
              );
            })}
            {list.length === 0 && <tr><td colSpan={9} className="px-6 py-10 text-center text-neutral-600 text-xs">No jobs match</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT JOB" : "NEW JOB"} onClose={() => setEditing(null)}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Job Number"><input className={inputCls} value={editing.number} onChange={e => setEditing({ ...editing, number: e.target.value })} placeholder="J25-003" /></Field>
            <Field label="Job Name"><input className={inputCls} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Original Contract"><input type="number" className={inputCls} value={editing.contract} onChange={e => setEditing({ ...editing, contract: +e.target.value })} /></Field>
            <Field label="Manhours"><input type="number" className={inputCls} value={editing.manhours} onChange={e => setEditing({ ...editing, manhours: +e.target.value })} /></Field>
            <Field label="Labor Cost"><input type="number" className={inputCls} value={editing.laborCost} onChange={e => setEditing({ ...editing, laborCost: +e.target.value })} /></Field>
          </div>
          <Field label="Notes"><textarea rows={3} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// ESTIMATING
// ============================================================
function Estimates({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const list = data.estimates || [];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid(), attachments: r.attachments || [] }];
    await update("estimates", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Delete?")) return; await update("estimates", list.filter(x => x.id !== id)); };

  const STATUS = ["draft", "submitted", "won", "lost", "withdrawn"];

  return (
    <div className="p-8">
      <Header title="ESTIMATING" subtitle="Active bids and proposal tracking"
        action={!readonly && <BtnAdd onClick={() => setEditing({ name: "", bidAmount: 0, customer: "", estimator: "", status: "draft", notes: "", attachments: [] })} label="NEW ESTIMATE" />} />

      <div className="grid grid-cols-3 gap-4">
        {list.map(e => (
          <div key={e.id} className="border border-neutral-800 bg-neutral-950/40 p-5 hover:border-neutral-700 transition-colors">
            <div className="flex items-start justify-between mb-3">
              <StatusPill status={e.status} />
              {!readonly && <RowActions onEdit={() => setEditing(e)} onDelete={() => remove(e.id)} />}
            </div>
            <div className="text-neutral-100 text-sm mb-1 leading-snug">{e.name}</div>
            <div className="text-[10px] tracking-widest text-neutral-500 uppercase mb-4">{e.customer}</div>
            <div className="flex items-end justify-between border-t border-neutral-900 pt-3">
              <div>
                <div className="text-[10px] tracking-widest text-neutral-500">BID</div>
                <div className="text-amber-400 text-lg">{fmt$(e.bidAmount)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] tracking-widest text-neutral-500">EST.</div>
                <div className="text-neutral-300 text-xs">{e.estimator || "—"}</div>
              </div>
            </div>
            {e.attachments?.length > 0 && (
              <div className="mt-3 pt-3 border-t border-neutral-900 flex items-center gap-1.5 text-[10px] text-neutral-500">
                <Paperclip size={11} /> {e.attachments.length} file{e.attachments.length > 1 ? "s" : ""}
              </div>
            )}
          </div>
        ))}
        {list.length === 0 && <div className="col-span-3 border border-dashed border-neutral-800 p-10 text-center text-neutral-600 text-xs">No estimates yet</div>}
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT ESTIMATE" : "NEW ESTIMATE"} onClose={() => setEditing(null)}>
          <Field label="Job Name"><input className={inputCls} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Bid Amount"><input type="number" className={inputCls} value={editing.bidAmount} onChange={e => setEditing({ ...editing, bidAmount: +e.target.value })} /></Field>
            <Field label="Mechanical / Customer"><input className={inputCls} value={editing.customer} onChange={e => setEditing({ ...editing, customer: e.target.value })} /></Field>
            <Field label="Lead Estimator"><input className={inputCls} value={editing.estimator} onChange={e => setEditing({ ...editing, estimator: e.target.value })} /></Field>
            <Field label="Status">
              <select className={inputCls} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                {STATUS.map(s => <option key={s} value={s}>{s.toUpperCase()}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Notes"><textarea rows={3} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          <AttachmentField value={editing.attachments || []} onChange={a => setEditing({ ...editing, attachments: a })} />
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// DRAFTING
// ============================================================
function Drafting({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const list = data.drafting || [];
  const draftsmen = (data.personnel || []).filter(p => p.category === "draftsman");

  const STATUS = [
    { id: "initial", label: "Initial Drafting" },
    { id: "submitted", label: "Submitted for Approval" },
    { id: "revised", label: "Revised & Resubmitted" },
    { id: "approved", label: "Approved" },
    { id: "released", label: "Released for Fabrication" },
  ];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid() }];
    await update("drafting", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Delete?")) return; await update("drafting", list.filter(x => x.id !== id)); };

  // Group by status (Kanban)
  const byStatus = STATUS.map(s => ({ ...s, items: list.filter(x => x.status === s.id) }));

  return (
    <div className="p-8">
      <Header title="DRAFTING" subtitle="Drafting workload across draftsmen · Kanban by status"
        action={!readonly && <BtnAdd onClick={() => setEditing({ project: "", draftsman: "", sketchNumber: "", revision: 0, status: "initial" })} label="NEW DRAWING" />} />

      <div className="grid grid-cols-5 gap-3">
        {byStatus.map(col => (
          <div key={col.id} className="bg-neutral-950/40 border border-neutral-800">
            <div className="px-3 py-2.5 border-b border-neutral-800 flex items-center justify-between">
              <div className="text-[10px] tracking-widest text-neutral-400 uppercase">{col.label}</div>
              <div className="text-[10px] text-amber-500">{col.items.length}</div>
            </div>
            <div className="p-2 space-y-2 min-h-[200px]">
              {col.items.map(d => {
                const drafter = draftsmen.find(p => p.id === d.draftsman);
                return (
                  <div key={d.id} className="bg-neutral-900/60 border border-neutral-800 p-3 text-xs hover:border-amber-500/30 cursor-pointer"
                    onClick={() => !readonly && setEditing(d)}>
                    <div className="text-amber-500 text-[10px] tracking-wider mb-1">SK {d.sketchNumber} · REV {d.revision}</div>
                    <div className="text-neutral-100 text-xs leading-snug mb-2">{d.project}</div>
                    <div className="text-neutral-500 text-[10px]">{drafter?.name || "—"}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT DRAWING" : "NEW DRAWING"} onClose={() => setEditing(null)}>
          <Field label="Project"><input className={inputCls} value={editing.project} onChange={e => setEditing({ ...editing, project: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Sketch #"><input className={inputCls} value={editing.sketchNumber} onChange={e => setEditing({ ...editing, sketchNumber: e.target.value })} /></Field>
            <Field label="Revision"><input type="number" className={inputCls} value={editing.revision} onChange={e => setEditing({ ...editing, revision: +e.target.value })} /></Field>
            <Field label="Draftsman">
              <select className={inputCls} value={editing.draftsman} onChange={e => setEditing({ ...editing, draftsman: e.target.value })}>
                <option value="">—</option>
                {draftsmen.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Status">
            <select className={inputCls} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
              {STATUS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} onDelete={editing.id ? () => { remove(editing.id); setEditing(null); } : null} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// FABRICATION (Calendar)
// ============================================================
function Fabrication({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const [monthAnchor, setMonthAnchor] = useState(new Date());
  const list = data.fabrication || [];
  const jobs = data.jobs || [];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid() }];
    await update("fabrication", next); setEditing(null);
  };
  const remove = async (id) => { await update("fabrication", list.filter(x => x.id !== id)); setEditing(null); };

  return (
    <div className="p-8">
      <Header title="FABRICATION" subtitle="Shop schedule by batch · feeds Deliveries"
        action={!readonly && <BtnAdd onClick={() => setEditing({ jobId: "", sketchNumber: "", pieces: "", date: todayISO(), status: "scheduled" })} label="NEW BATCH" />} />

      <CalendarGrid
        anchor={monthAnchor} setAnchor={setMonthAnchor}
        items={list}
        getDate={x => x.date}
        renderItem={(x) => {
          const j = jobs.find(j => j.id === x.jobId);
          const color = x.status === "completed" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : x.status === "in_fabrication" ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : "bg-neutral-800 text-neutral-300 border-neutral-700";
          return (
            <button onClick={() => !readonly && setEditing(x)} className={`text-left w-full border-l-2 ${color} px-2 py-1 text-[10px] leading-tight mb-1 hover:opacity-90`}>
              <div className="truncate">{j?.number || "—"} · SK {x.sketchNumber}</div>
              <div className="truncate opacity-70">{x.pieces}</div>
            </button>
          );
        }}
      />

      {editing && (
        <Modal title={editing.id ? "EDIT FAB BATCH" : "NEW FAB BATCH"} onClose={() => setEditing(null)}>
          <Field label="Job">
            <select className={inputCls} value={editing.jobId} onChange={e => setEditing({ ...editing, jobId: e.target.value })}>
              <option value="">—</option>
              {jobs.map(j => <option key={j.id} value={j.id}>{j.number} — {j.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Sketch #"><input className={inputCls} value={editing.sketchNumber} onChange={e => setEditing({ ...editing, sketchNumber: e.target.value })} placeholder="42-1" /></Field>
            <Field label="Pieces"><input className={inputCls} value={editing.pieces} onChange={e => setEditing({ ...editing, pieces: e.target.value })} placeholder="PC 100-180" /></Field>
            <Field label="Fab Date"><input type="date" className={inputCls} value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></Field>
            <Field label="Status">
              <select className={inputCls} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                <option value="scheduled">Scheduled</option>
                <option value="in_fabrication">In Fabrication</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
          </div>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} onDelete={editing.id ? () => remove(editing.id) : null} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// DELIVERIES (Calendar)
// ============================================================
function Deliveries({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const [monthAnchor, setMonthAnchor] = useState(new Date());
  const list = data.deliveries || [];
  const jobs = data.jobs || [];
  const drivers = (data.personnel || []).filter(p => p.category === "driver");
  const field = (data.personnel || []).filter(p => p.category === "field");
  const fab = data.fabrication || [];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid() }];
    await update("deliveries", next); setEditing(null);
  };
  const remove = async (id) => { await update("deliveries", list.filter(x => x.id !== id)); setEditing(null); };

  return (
    <div className="p-8">
      <Header title="DELIVERIES" subtitle="Schedule + assign drivers, trucks, receiving personnel"
        action={!readonly && <BtnAdd onClick={() => setEditing({
          jobId: "", material: "", driver: "", truck: "", date: todayISO(), window: "6:00 AM - 7:00 AM",
          location: "", receivers: [], notes: "", status: "scheduled"
        })} label="NEW DELIVERY" />} />

      <CalendarGrid
        anchor={monthAnchor} setAnchor={setMonthAnchor}
        items={list}
        getDate={x => x.date}
        renderItem={(x) => {
          const j = jobs.find(j => j.id === x.jobId);
          const driver = drivers.find(p => p.id === x.driver);
          const color = x.status === "delivered" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-sky-500/20 text-sky-300 border-sky-500/40";
          return (
            <button onClick={() => !readonly && setEditing(x)} className={`text-left w-full border-l-2 ${color} px-2 py-1 text-[10px] leading-tight mb-1 hover:opacity-90`}>
              <div className="truncate">{x.window?.split(" - ")[0]} · {driver?.name?.split(" ")[0] || "—"}</div>
              <div className="truncate opacity-70">{j?.number} · {x.material}</div>
            </button>
          );
        }}
      />

      {editing && (
        <Modal title={editing.id ? "EDIT DELIVERY" : "NEW DELIVERY"} onClose={() => setEditing(null)}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Job">
              <select className={inputCls} value={editing.jobId} onChange={e => setEditing({ ...editing, jobId: e.target.value })}>
                <option value="">—</option>
                {jobs.map(j => <option key={j.id} value={j.id}>{j.number} — {j.name}</option>)}
              </select>
            </Field>
            <Field label="Pull from Fab Batch (optional)">
              <select className={inputCls} value="" onChange={e => {
                const f = fab.find(x => x.id === e.target.value);
                if (f) setEditing({ ...editing, jobId: f.jobId, material: `PC ${f.pieces} from SK ${f.sketchNumber}` });
              }}>
                <option value="">— pick a fab batch —</option>
                {fab.filter(f => !editing.jobId || f.jobId === editing.jobId).map(f => (
                  <option key={f.id} value={f.id}>SK {f.sketchNumber} · {f.pieces} · {f.date}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Material / Piece Range"><input className={inputCls} value={editing.material} onChange={e => setEditing({ ...editing, material: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Date"><input type="date" className={inputCls} value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></Field>
            <Field label="Window"><input className={inputCls} value={editing.window} onChange={e => setEditing({ ...editing, window: e.target.value })} placeholder="6:00 AM - 7:00 AM" /></Field>
            <Field label="Status">
              <select className={inputCls} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                <option value="scheduled">Scheduled</option>
                <option value="en_route">En Route</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </Field>
            <Field label="Driver">
              <select className={inputCls} value={editing.driver} onChange={e => setEditing({ ...editing, driver: e.target.value })}>
                <option value="">—</option>
                {drivers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Truck #"><input className={inputCls} value={editing.truck} onChange={e => setEditing({ ...editing, truck: e.target.value })} placeholder="Truck 3" /></Field>
            <Field label="Location"><input className={inputCls} value={editing.location} onChange={e => setEditing({ ...editing, location: e.target.value })} /></Field>
          </div>
          <Field label="Receiving Personnel">
            <MultiSelect options={field} value={editing.receivers || []} onChange={v => setEditing({ ...editing, receivers: v })} />
          </Field>
          <Field label="Notes"><textarea rows={2} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} onDelete={editing.id ? () => remove(editing.id) : null} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// INSTALLATION (Calendar with lock function)
// ============================================================
function Installation({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const [monthAnchor, setMonthAnchor] = useState(new Date());
  const list = data.installation || [];
  const jobs = data.jobs || [];
  const foremen = (data.personnel || []).filter(p => p.category === "foreman");
  const field = (data.personnel || []).filter(p => p.category === "field");

  const save = async (r) => {
    // Lock check: if locked is true AND we already have past entries, only allow editing if explicit confirm
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid() }];
    await update("installation", next); setEditing(null);
  };
  const remove = async (id) => { await update("installation", list.filter(x => x.id !== id)); setEditing(null); };

  const toggleLock = async (id) => {
    const next = list.map(x => x.id === id ? { ...x, locked: !x.locked } : x);
    await update("installation", next);
  };

  // Calendar: spread an assignment across its date range
  const expanded = useMemo(() => {
    const out = [];
    list.forEach(a => {
      if (!a.startDate) return;
      const start = new Date(a.startDate);
      const end = a.endDate ? new Date(a.endDate) : start;
      const cur = new Date(start);
      while (cur <= end) {
        out.push({ ...a, _date: cur.toISOString().slice(0, 10) });
        cur.setDate(cur.getDate() + 1);
      }
    });
    return out;
  }, [list]);

  return (
    <div className="p-8">
      <Header title="INSTALLATION" subtitle="Field crew assignments by date range · lock prevents accidental edits"
        action={!readonly && <BtnAdd onClick={() => setEditing({
          jobId: "", foreman: "", crewMembers: [], startDate: todayISO(), endDate: todayISO(),
          task: "", notes: "", locked: false
        })} label="NEW ASSIGNMENT" />} />

      <CalendarGrid
        anchor={monthAnchor} setAnchor={setMonthAnchor}
        items={expanded}
        getDate={x => x._date}
        renderItem={(x) => {
          const j = jobs.find(j => j.id === x.jobId);
          const fm = foremen.find(f => f.id === x.foreman);
          return (
            <button onClick={() => !readonly && setEditing(list.find(l => l.id === x.id))}
              className={`text-left w-full border-l-2 ${x.locked ? "border-amber-500 bg-amber-500/10" : "border-emerald-500 bg-emerald-500/10"} text-emerald-300 px-2 py-1 text-[10px] leading-tight mb-1 hover:opacity-90`}>
              <div className="flex items-center gap-1 truncate">
                {x.locked && <Lock size={9} className="text-amber-400 shrink-0" />}
                <span className="truncate">{j?.number || "—"} · {fm?.name?.split(" ")[1] || "—"}</span>
              </div>
              <div className="truncate opacity-70">{x.task}</div>
            </button>
          );
        }}
      />

      {editing && (
        <Modal title={editing.id ? "EDIT ASSIGNMENT" : "NEW ASSIGNMENT"} onClose={() => setEditing(null)}>
          {editing.id && editing.locked && (
            <div className="bg-amber-500/10 border border-amber-500/40 text-amber-300 text-xs px-3 py-2 mb-4 flex items-center gap-2">
              <Lock size={13} /> This assignment is LOCKED. Unlock to edit.
              <button onClick={() => setEditing({ ...editing, locked: false })} className="ml-auto text-amber-400 underline">Unlock now</button>
            </div>
          )}
          <fieldset disabled={editing.locked} className={editing.locked ? "opacity-50 pointer-events-none" : ""}>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Job">
                <select className={inputCls} value={editing.jobId} onChange={e => setEditing({ ...editing, jobId: e.target.value })}>
                  <option value="">—</option>
                  {jobs.map(j => <option key={j.id} value={j.id}>{j.number} — {j.name}</option>)}
                </select>
              </Field>
              <Field label="Foreman">
                <select className={inputCls} value={editing.foreman} onChange={e => setEditing({ ...editing, foreman: e.target.value })}>
                  <option value="">—</option>
                  {foremen.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Start Date"><input type="date" className={inputCls} value={editing.startDate} onChange={e => setEditing({ ...editing, startDate: e.target.value })} /></Field>
              <Field label="End Date"><input type="date" className={inputCls} value={editing.endDate} onChange={e => setEditing({ ...editing, endDate: e.target.value })} /></Field>
            </div>
            <Field label="Crew Members">
              <MultiSelect options={field} value={editing.crewMembers || []} onChange={v => setEditing({ ...editing, crewMembers: v })} />
            </Field>
            <Field label="Task"><input className={inputCls} value={editing.task} onChange={e => setEditing({ ...editing, task: e.target.value })} /></Field>
            <Field label="Notes"><textarea rows={2} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          </fieldset>
          <label className="flex items-center gap-2 text-xs text-neutral-400 mt-3 cursor-pointer">
            <input type="checkbox" checked={!!editing.locked} onChange={e => setEditing({ ...editing, locked: e.target.checked })} />
            Lock this assignment (prevent accidental edits)
          </label>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} onDelete={editing.id ? () => remove(editing.id) : null} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// MANPOWER — drag and drop
// ============================================================
function Manpower({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const personnel = data.personnel || [];

  const save = async (r) => {
    const next = r.id ? personnel.map(x => x.id === r.id ? r : x) : [...personnel, { ...r, id: uid() }];
    await update("personnel", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Remove?")) return; await update("personnel", personnel.filter(x => x.id !== id)); };

  const onDrop = async (person, target) => {
    // target is { type: "category"|"crew", value: ... }
    let updated = { ...person };
    if (target.type === "category") {
      updated.category = target.value;
      if (target.value !== "field") { updated.crew = null; updated.foreman = null; }
    } else if (target.type === "crew") {
      updated.crew = target.crew;
      updated.foreman = target.foreman;
      updated.category = "field";
    }
    await update("personnel", personnel.map(p => p.id === person.id ? updated : p));
  };

  const foremen = personnel.filter(p => p.category === "foreman");
  const categories = [
    { id: "draftsman", label: "Draftsmen" },
    { id: "shop", label: "Shop" },
    { id: "field", label: "Field (unassigned)", filter: p => p.category === "field" && !p.crew },
    { id: "driver", label: "Truck Drivers" },
    { id: "foreman", label: "Foremen" },
  ];

  return (
    <div className="p-8">
      <Header title="MANPOWER" subtitle="Drag personnel between categories and crews"
        action={!readonly && <BtnAdd onClick={() => setEditing({ name: "", category: "field", crew: null, foreman: null })} label="NEW PERSON" />} />

      <div className="grid grid-cols-5 gap-3 mb-6">
        {categories.map(cat => (
          <DropZone key={cat.id} onDrop={p => onDrop(p, { type: "category", value: cat.id })} readonly={readonly}>
            <div className="bg-neutral-950/40 border border-neutral-800 min-h-[200px]">
              <div className="px-3 py-2 border-b border-neutral-800 flex items-center justify-between">
                <div className="text-[10px] tracking-widest text-neutral-400 uppercase">{cat.label}</div>
                <div className="text-[10px] text-amber-500">{(cat.filter ? personnel.filter(cat.filter) : personnel.filter(p => p.category === cat.id)).length}</div>
              </div>
              <div className="p-2 space-y-1.5">
                {(cat.filter ? personnel.filter(cat.filter) : personnel.filter(p => p.category === cat.id)).map(p => (
                  <PersonCard key={p.id} person={p} onEdit={readonly ? null : () => setEditing(p)} onDelete={readonly ? null : () => remove(p.id)} readonly={readonly} />
                ))}
              </div>
            </div>
          </DropZone>
        ))}
      </div>

      <div className="text-[10px] tracking-widest text-neutral-500 mb-3">FIELD CREWS BY FOREMAN</div>
      <div className="grid grid-cols-3 gap-3">
        {foremen.map(f => (
          <DropZone key={f.id} onDrop={p => onDrop(p, { type: "crew", crew: f.id.slice(-3), foreman: f.id })} readonly={readonly}>
            <div className="bg-neutral-950/40 border border-amber-500/30 min-h-[140px]">
              <div className="px-3 py-2 border-b border-amber-500/20">
                <div className="text-[10px] tracking-widest text-amber-500 uppercase">CREW · {f.name}</div>
              </div>
              <div className="p-2 space-y-1.5">
                {personnel.filter(p => p.foreman === f.id).map(p => (
                  <PersonCard key={p.id} person={p} onEdit={readonly ? null : () => setEditing(p)} onDelete={readonly ? null : () => remove(p.id)} readonly={readonly} />
                ))}
                {personnel.filter(p => p.foreman === f.id).length === 0 && (
                  <div className="text-[10px] text-neutral-600 text-center py-4">Drop field personnel here</div>
                )}
              </div>
            </div>
          </DropZone>
        ))}
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT PERSON" : "NEW PERSON"} onClose={() => setEditing(null)}>
          <Field label="Name"><input className={inputCls} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
          <Field label="Category">
            <select className={inputCls} value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}>
              <option value="draftsman">Draftsman</option>
              <option value="shop">Shop</option>
              <option value="field">Field</option>
              <option value="driver">Truck Driver</option>
              <option value="foreman">Foreman</option>
            </select>
          </Field>
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

function PersonCard({ person, onEdit, onDelete, readonly }) {
  const onDragStart = (e) => {
    if (readonly) { e.preventDefault(); return; }
    e.dataTransfer.setData("application/json", JSON.stringify(person));
    e.dataTransfer.effectAllowed = "move";
  };
  return (
    <div draggable={!readonly} onDragStart={onDragStart}
      className={`bg-neutral-900/80 border border-neutral-800 px-2.5 py-2 text-xs flex items-center justify-between group ${!readonly ? "cursor-grab active:cursor-grabbing" : ""} hover:border-amber-500/30`}>
      <span className="text-neutral-200 truncate">{person.name}</span>
      {!readonly && (
        <div className="opacity-0 group-hover:opacity-100 flex gap-1.5">
          <button onClick={onEdit} className="text-neutral-500 hover:text-neutral-200"><Edit3 size={11} /></button>
          <button onClick={onDelete} className="text-neutral-500 hover:text-red-400"><Trash2 size={11} /></button>
        </div>
      )}
    </div>
  );
}

function DropZone({ children, onDrop, readonly }) {
  const [over, setOver] = useState(false);
  if (readonly) return children;
  return (
    <div onDragOver={e => { e.preventDefault(); setOver(true); }}
         onDragLeave={() => setOver(false)}
         onDrop={e => {
           e.preventDefault(); setOver(false);
           try {
             const p = JSON.parse(e.dataTransfer.getData("application/json"));
             onDrop(p);
           } catch {}
         }}
         className={over ? "ring-2 ring-amber-500/60" : ""}>
      {children}
    </div>
  );
}

// ============================================================
// PURCHASING
// ============================================================
function Purchasing({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const [filters, setFilters] = useState({ q: "", vendor: "", jobId: "", category: "" });
  const list = data.purchases || [];
  const jobs = data.jobs || [];

  const filtered = list.filter(p => {
    if (filters.q && !`${p.material} ${p.description} ${p.vendor}`.toLowerCase().includes(filters.q.toLowerCase())) return false;
    if (filters.vendor && p.vendor !== filters.vendor) return false;
    if (filters.jobId && p.jobId !== filters.jobId) return false;
    if (filters.category && p.category !== filters.category) return false;
    return true;
  });
  const vendors = [...new Set(list.map(p => p.vendor).filter(Boolean))];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid(), attachments: r.attachments || [] }];
    await update("purchases", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Delete?")) return; await update("purchases", list.filter(x => x.id !== id)); };

  const total = filtered.reduce((s, p) => s + Number(p.cost || 0), 0);

  return (
    <div className="p-8">
      <Header title="PURCHASING" subtitle="Material + hardware purchases · feeds Job Costing"
        action={!readonly && <BtnAdd onClick={() => setEditing({ date: todayISO(), vendor: "", material: "", description: "", cost: 0, jobId: "", category: "material", notes: "", attachments: [] })} label="NEW PURCHASE" />} />

      <div className="grid grid-cols-5 gap-3 mb-4">
        <input className={inputCls} placeholder="Search..." value={filters.q} onChange={e => setFilters({ ...filters, q: e.target.value })} />
        <select className={inputCls} value={filters.vendor} onChange={e => setFilters({ ...filters, vendor: e.target.value })}>
          <option value="">All vendors</option>
          {vendors.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <select className={inputCls} value={filters.jobId} onChange={e => setFilters({ ...filters, jobId: e.target.value })}>
          <option value="">All jobs</option>
          {jobs.map(j => <option key={j.id} value={j.id}>{j.number}</option>)}
        </select>
        <select className={inputCls} value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })}>
          <option value="">All categories</option>
          <option value="material">Material</option>
          <option value="hardware">Hardware</option>
          <option value="rental">Rental</option>
          <option value="subcontract">Subcontract</option>
          <option value="other">Other</option>
        </select>
        <div className="border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-right">
          <div className="text-[10px] tracking-widest text-neutral-500">TOTAL</div>
          <div className="text-amber-400 text-sm">{fmt$(total)}</div>
        </div>
      </div>

      <div className="border border-neutral-800 bg-neutral-950/40">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] tracking-widest text-neutral-500 border-b border-neutral-900">
              <th className="px-6 py-3">DATE</th>
              <th className="py-3">VENDOR</th>
              <th className="py-3">MATERIAL</th>
              <th className="py-3">JOB</th>
              <th className="py-3">CATEGORY</th>
              <th className="py-3">COST</th>
              <th className="py-3 pr-6"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => {
              const j = jobs.find(j => j.id === p.jobId);
              return (
                <tr key={p.id} className="border-b border-neutral-900 last:border-0 hover:bg-neutral-900/30">
                  <td className="px-6 py-3 text-neutral-400 text-xs">{p.date}</td>
                  <td className="py-3 text-neutral-200">{p.vendor}</td>
                  <td className="py-3">
                    <div className="text-neutral-100">{p.material}</div>
                    <div className="text-neutral-500 text-[10px]">{p.description}</div>
                  </td>
                  <td className="py-3">
                    {j ? <span className="text-amber-500 text-[11px]">{j.number}</span> : <span className="text-neutral-600">—</span>}
                  </td>
                  <td className="py-3 text-neutral-400 text-xs uppercase">{p.category}</td>
                  <td className="py-3 text-amber-400">{fmt$(p.cost)}</td>
                  <td className="py-3 pr-6 text-right">
                    {!readonly && <RowActions onEdit={() => setEditing(p)} onDelete={() => remove(p.id)} />}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && <tr><td colSpan={7} className="px-6 py-10 text-center text-neutral-600 text-xs">No purchases match</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT PURCHASE" : "NEW PURCHASE"} onClose={() => setEditing(null)}>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Date"><input type="date" className={inputCls} value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></Field>
            <Field label="Vendor"><input className={inputCls} value={editing.vendor} onChange={e => setEditing({ ...editing, vendor: e.target.value })} /></Field>
            <Field label="Cost"><input type="number" className={inputCls} value={editing.cost} onChange={e => setEditing({ ...editing, cost: +e.target.value })} /></Field>
          </div>
          <Field label="Material Type"><input className={inputCls} value={editing.material} onChange={e => setEditing({ ...editing, material: e.target.value })} /></Field>
          <Field label="Description"><textarea rows={2} className={inputCls} value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Assigned Job">
              <select className={inputCls} value={editing.jobId} onChange={e => setEditing({ ...editing, jobId: e.target.value })}>
                <option value="">—</option>
                {jobs.map(j => <option key={j.id} value={j.id}>{j.number} — {j.name}</option>)}
              </select>
            </Field>
            <Field label="Category">
              <select className={inputCls} value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}>
                <option value="material">Material</option>
                <option value="hardware">Hardware</option>
                <option value="rental">Rental</option>
                <option value="subcontract">Subcontract</option>
                <option value="other">Other</option>
              </select>
            </Field>
          </div>
          <Field label="Notes"><textarea rows={2} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          <AttachmentField value={editing.attachments || []} onChange={a => setEditing({ ...editing, attachments: a })} label="Receipt / attachment" />
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// CHANGE ORDERS
// ============================================================
function ChangeOrders({ data, update, readonly }) {
  const [editing, setEditing] = useState(null);
  const list = data.changeOrders || [];
  const jobs = data.jobs || [];
  const personnel = data.personnel || [];

  const save = async (r) => {
    const next = r.id ? list.map(x => x.id === r.id ? r : x) : [...list, { ...r, id: uid(), attachments: r.attachments || [] }];
    await update("changeOrders", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Delete?")) return; await update("changeOrders", list.filter(x => x.id !== id)); };

  return (
    <div className="p-8">
      <Header title="CHANGE ORDERS" subtitle="Cross-cuts Job Costing, Purchasing, Manpower, Fabrication, Deliveries, Installation"
        action={!readonly && <BtnAdd onClick={() => setEditing({
          jobId: "", title: "", description: "", price: 0, status: "draft", poStatus: "pending",
          manpowerNeeded: [], scheduledDate: "", materialNeeded: "", needsFab: false, needsDelivery: false,
          notes: "", attachments: []
        })} label="NEW CHANGE ORDER" />} />

      <div className="space-y-3">
        {list.map(co => {
          const j = jobs.find(j => j.id === co.jobId);
          return (
            <div key={co.id} className="border border-neutral-800 bg-neutral-950/40 hover:border-neutral-700">
              <div className="grid grid-cols-12 gap-4 p-5 items-center">
                <div className="col-span-4">
                  <div className="text-amber-500 text-[11px] tracking-wider">{j?.number || "—"}</div>
                  <div className="text-neutral-100 text-sm">{co.title}</div>
                  <div className="text-neutral-500 text-[11px] mt-1">{co.description?.slice(0, 80)}{co.description?.length > 80 ? "..." : ""}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] tracking-widest text-neutral-500">PRICE</div>
                  <div className="text-amber-400 text-sm">{fmt$(co.price)}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] tracking-widest text-neutral-500">STATUS</div>
                  <StatusPill status={co.status} />
                </div>
                <div className="col-span-2">
                  <div className="text-[10px] tracking-widest text-neutral-500">PO STATUS</div>
                  <div className="text-neutral-300 text-xs uppercase">{co.poStatus}</div>
                </div>
                <div className="col-span-1 text-[10px] text-neutral-500">
                  {co.scheduledDate || "—"}
                </div>
                <div className="col-span-1 text-right">
                  {!readonly && <RowActions onEdit={() => setEditing(co)} onDelete={() => remove(co.id)} />}
                </div>
              </div>
              <div className="border-t border-neutral-900 px-5 py-2 flex gap-3 text-[10px] tracking-widest text-neutral-500">
                {co.needsFab && <span className="text-amber-400">↳ FAB</span>}
                {co.needsDelivery && <span className="text-sky-400">↳ DELIVERY</span>}
                {co.manpowerNeeded?.length > 0 && <span className="text-emerald-400">↳ {co.manpowerNeeded.length} CREW</span>}
                {co.materialNeeded && <span className="text-purple-400">↳ MATERIAL</span>}
                {co.attachments?.length > 0 && <span className="text-neutral-400">↳ {co.attachments.length} FILE{co.attachments.length > 1 ? "S" : ""}</span>}
              </div>
            </div>
          );
        })}
        {list.length === 0 && <div className="border border-dashed border-neutral-800 p-10 text-center text-neutral-600 text-xs">No change orders yet</div>}
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT CHANGE ORDER" : "NEW CHANGE ORDER"} onClose={() => setEditing(null)} wide>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Job">
              <select className={inputCls} value={editing.jobId} onChange={e => setEditing({ ...editing, jobId: e.target.value })}>
                <option value="">—</option>
                {jobs.map(j => <option key={j.id} value={j.id}>{j.number} — {j.name}</option>)}
              </select>
            </Field>
            <Field label="Change Order Title"><input className={inputCls} value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} /></Field>
          </div>
          <Field label="Description of Work"><textarea rows={3} className={inputCls} value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} /></Field>
          <div className="grid grid-cols-4 gap-4">
            <Field label="Price"><input type="number" className={inputCls} value={editing.price} onChange={e => setEditing({ ...editing, price: +e.target.value })} /></Field>
            <Field label="Status">
              <select className={inputCls} value={editing.status} onChange={e => setEditing({ ...editing, status: e.target.value })}>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="completed">Completed</option>
              </select>
            </Field>
            <Field label="Customer PO">
              <select className={inputCls} value={editing.poStatus} onChange={e => setEditing({ ...editing, poStatus: e.target.value })}>
                <option value="pending">Pending</option>
                <option value="received">Received</option>
                <option value="na">N/A</option>
              </select>
            </Field>
            <Field label="Scheduled Date"><input type="date" className={inputCls} value={editing.scheduledDate || ""} onChange={e => setEditing({ ...editing, scheduledDate: e.target.value })} /></Field>
          </div>
          <Field label="Required Manpower">
            <MultiSelect options={personnel.filter(p => ["field", "foreman", "shop"].includes(p.category))} value={editing.manpowerNeeded || []} onChange={v => setEditing({ ...editing, manpowerNeeded: v })} />
          </Field>
          <Field label="Required Material"><textarea rows={2} className={inputCls} value={editing.materialNeeded} onChange={e => setEditing({ ...editing, materialNeeded: e.target.value })} /></Field>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input type="checkbox" checked={!!editing.needsFab} onChange={e => setEditing({ ...editing, needsFab: e.target.checked })} /> Requires Fabrication
            </label>
            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
              <input type="checkbox" checked={!!editing.needsDelivery} onChange={e => setEditing({ ...editing, needsDelivery: e.target.checked })} /> Requires Delivery
            </label>
          </div>
          <Field label="Notes"><textarea rows={2} className={inputCls} value={editing.notes || ""} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></Field>
          <AttachmentField value={editing.attachments || []} onChange={a => setEditing({ ...editing, attachments: a })} />
          {editing.status === "approved" && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs px-3 py-2">
              ✓ Approved change orders automatically increase this job's revised contract value in Job Costing.
            </div>
          )}
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// USERS ADMIN
// ============================================================
function UsersAdmin({ data, update }) {
  const [editing, setEditing] = useState(null);
  const list = data.users || [];

  const save = async (u) => {
    const next = u.id ? list.map(x => x.id === u.id ? u : x) : [...list, { ...u, id: uid(), mustReset: true }];
    await update("users", next); setEditing(null);
  };
  const remove = async (id) => { if (!confirm("Delete user?")) return; await update("users", list.filter(x => x.id !== id)); };
  const resetPwd = async (id) => {
    if (!confirm("Reset to temporary password 'changeme'?")) return;
    await update("users", list.map(u => u.id === id ? { ...u, tempPassword: "changeme", mustReset: true } : u));
  };

  return (
    <div className="p-8">
      <Header title="USERS & PERMISSIONS" subtitle="Administrator-only · manage accounts and role-based access"
        action={<BtnAdd onClick={() => setEditing({ username: "", name: "", role: "foreman", tempPassword: "changeme", mustReset: true })} label="NEW USER" />} />

      <div className="border border-neutral-800 bg-neutral-950/40">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] tracking-widest text-neutral-500 border-b border-neutral-900">
              <th className="px-6 py-3">USERNAME</th>
              <th className="py-3">NAME</th>
              <th className="py-3">ROLE</th>
              <th className="py-3">PASSWORD STATUS</th>
              <th className="py-3 pr-6"></th>
            </tr>
          </thead>
          <tbody>
            {list.map(u => (
              <tr key={u.id} className="border-b border-neutral-900 last:border-0 hover:bg-neutral-900/30">
                <td className="px-6 py-3 text-neutral-100">{u.username}</td>
                <td className="py-3 text-neutral-300">{u.name}</td>
                <td className="py-3">
                  <span className={`text-[10px] tracking-widest uppercase px-2 py-1 ${u.role === "administrator" ? "bg-amber-500/15 text-amber-400" : "bg-neutral-800 text-neutral-300"}`}>
                    {u.role}
                  </span>
                </td>
                <td className="py-3 text-xs">
                  {u.mustReset ? <span className="text-amber-400">⚠ Must reset on next login</span> : <span className="text-neutral-500">Set</span>}
                </td>
                <td className="py-3 pr-6 text-right">
                  <div className="inline-flex gap-3">
                    <button onClick={() => resetPwd(u.id)} className="text-[10px] tracking-widest text-amber-500 hover:text-amber-400">RESET PWD</button>
                    <button onClick={() => setEditing(u)} className="text-neutral-400 hover:text-neutral-100"><Edit3 size={13} /></button>
                    <button onClick={() => remove(u.id)} className="text-neutral-400 hover:text-red-400"><Trash2 size={13} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 border border-neutral-800 bg-neutral-950/40 p-5 text-xs text-neutral-400 leading-relaxed">
        <div className="text-[10px] tracking-widest text-amber-500 mb-2">ROLE DEFINITIONS</div>
        <div className="mb-2"><span className="text-neutral-200">Administrator</span> — full read/write across all modules, user management, settings.</div>
        <div><span className="text-neutral-200">Foreman</span> — read-only on: Drafting, Fabrication, Deliveries, Installation, Manpower, Change Orders.</div>
      </div>

      {editing && (
        <Modal title={editing.id ? "EDIT USER" : "NEW USER"} onClose={() => setEditing(null)}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Username"><input className={inputCls} value={editing.username} onChange={e => setEditing({ ...editing, username: e.target.value })} /></Field>
            <Field label="Full Name"><input className={inputCls} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></Field>
          </div>
          <Field label="Role">
            <select className={inputCls} value={editing.role} onChange={e => setEditing({ ...editing, role: e.target.value })}>
              <option value="administrator">Administrator</option>
              <option value="foreman">Foreman (read-only)</option>
            </select>
          </Field>
          {!editing.id && (
            <div className="text-xs text-neutral-400 bg-neutral-900/60 px-3 py-2">
              User will receive temporary password: <span className="text-amber-400">changeme</span> · must be reset on first login.
            </div>
          )}
          <ModalFoot onSave={() => save(editing)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

// ============================================================
// SHARED UI COMPONENTS
// ============================================================
const baseStyle = {
  fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
  backgroundColor: "#0a0a0a",
  backgroundImage: "radial-gradient(circle at 20% 0%, rgba(245, 158, 11, 0.04), transparent 50%), radial-gradient(circle at 80% 100%, rgba(245, 158, 11, 0.03), transparent 50%)",
};

const inputCls = "w-full bg-neutral-900 border border-neutral-800 text-neutral-100 text-sm px-3 py-2 outline-none focus:border-amber-500/60 transition-colors";

function Header({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between mb-6 pb-5 border-b border-neutral-900">
      <div>
        <div className="text-[10px] tracking-[0.5em] text-amber-500 mb-1.5">SEABREEZE / OPERATIONS</div>
        <h1 className="text-2xl text-neutral-100 tracking-wide font-light">{title}</h1>
        {subtitle && <div className="text-xs text-neutral-500 mt-1">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

function Kpi({ label, value, accent = "neutral", icon: Icon, small, onClick }) {
  const colors = {
    amber: "border-amber-500/30 text-amber-400",
    green: "border-emerald-500/30 text-emerald-400",
    red: "border-red-500/30 text-red-400",
    neutral: "border-neutral-800 text-neutral-200",
  };
  return (
    <button onClick={onClick} className={`text-left bg-neutral-950/40 border ${colors[accent]} px-5 ${small ? "py-3" : "py-5"} ${onClick ? "hover:bg-neutral-900/40 cursor-pointer" : "cursor-default"} transition-colors`}>
      <div className="flex items-start justify-between mb-2">
        <div className="text-[10px] tracking-widest text-neutral-500">{label}</div>
        {Icon && <Icon size={14} className="text-neutral-600" />}
      </div>
      <div className={`${small ? "text-xl" : "text-2xl"} font-light`}>{value}</div>
    </button>
  );
}

function QuickPanel({ title, children, onView }) {
  return (
    <div className="border border-neutral-800 bg-neutral-950/40">
      <div className="px-5 py-3 border-b border-neutral-800 flex items-center justify-between">
        <div className="text-xs tracking-[0.3em] text-neutral-400">{title}</div>
        {onView && <button onClick={onView} className="text-[10px] tracking-widest text-amber-500 hover:text-amber-400">VIEW ALL →</button>}
      </div>
      <div className="px-5 py-2">{children}</div>
    </div>
  );
}

function Empty() { return <div className="text-center text-neutral-600 text-xs py-6">No records</div>; }

function BtnAdd({ onClick, label }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-black text-[11px] tracking-widest px-4 py-2.5 transition-colors">
      <Plus size={14} /> {label}
    </button>
  );
}

function RowActions({ onEdit, onDelete }) {
  return (
    <div className="inline-flex gap-3">
      <button onClick={onEdit} className="text-neutral-500 hover:text-neutral-200"><Edit3 size={13} /></button>
      <button onClick={onDelete} className="text-neutral-500 hover:text-red-400"><Trash2 size={13} /></button>
    </div>
  );
}

function SearchBar({ value, onChange, placeholder }) {
  return (
    <div className="relative mb-4">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className={inputCls + " pl-10"} />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="mb-4">
      <label className="block text-[10px] tracking-widest text-neutral-500 mb-1.5">{label.toUpperCase()}</label>
      {children}
    </div>
  );
}

function Modal({ title, children, onClose, wide }) {
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-start justify-center pt-12 pb-12 overflow-y-auto px-4">
      <div className={`bg-neutral-950 border border-neutral-800 w-full ${wide ? "max-w-3xl" : "max-w-2xl"}`}>
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="text-xs tracking-[0.3em] text-amber-500">{title}</div>
          <button onClick={onClose} className="text-neutral-500 hover:text-neutral-100"><X size={16} /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function ModalFoot({ onSave, onCancel, onDelete }) {
  return (
    <div className="mt-6 pt-4 border-t border-neutral-900 flex items-center justify-between">
      <div>
        {onDelete && (
          <button onClick={onDelete} className="text-[11px] tracking-widest text-red-400 hover:text-red-300 flex items-center gap-1.5">
            <Trash2 size={12} /> DELETE
          </button>
        )}
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel} className="text-[11px] tracking-widest text-neutral-400 hover:text-neutral-100 px-3 py-2">CANCEL</button>
        <button onClick={onSave} className="bg-amber-500 hover:bg-amber-400 text-black text-[11px] tracking-widest px-4 py-2 flex items-center gap-2">
          <Save size={12} /> SAVE
        </button>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  const map = {
    draft: "bg-neutral-800 text-neutral-300",
    submitted: "bg-sky-500/15 text-sky-300",
    approved: "bg-emerald-500/15 text-emerald-400",
    rejected: "bg-red-500/15 text-red-400",
    pending: "bg-amber-500/15 text-amber-400",
    completed: "bg-emerald-500/15 text-emerald-400",
    won: "bg-emerald-500/15 text-emerald-400",
    lost: "bg-red-500/15 text-red-400",
    withdrawn: "bg-neutral-800 text-neutral-400",
  };
  return <span className={`text-[10px] tracking-widest uppercase px-2 py-1 ${map[status] || "bg-neutral-800 text-neutral-300"}`}>{status}</span>;
}

function MultiSelect({ options, value, onChange }) {
  const toggle = (id) => {
    onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  };
  return (
    <div className="flex flex-wrap gap-1.5 border border-neutral-800 bg-neutral-900 p-2 min-h-[40px]">
      {options.map(o => {
        const on = value.includes(o.id);
        return (
          <button key={o.id} type="button" onClick={() => toggle(o.id)}
            className={`text-[11px] px-2 py-1 transition-colors ${on ? "bg-amber-500 text-black" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"}`}>
            {o.name}
          </button>
        );
      })}
      {options.length === 0 && <div className="text-xs text-neutral-600">No options available</div>}
    </div>
  );
}

function AttachmentField({ value, onChange, label = "Attachments" }) {
  const fileRef = useRef(null);
  const onPick = (e) => {
    const files = Array.from(e.target.files || []);
    const next = [...value, ...files.map(f => ({ name: f.name, size: f.size, type: f.type }))];
    onChange(next);
    e.target.value = "";
  };
  return (
    <Field label={label}>
      <div className="space-y-2">
        <input ref={fileRef} type="file" multiple onChange={onPick} className="hidden" />
        <button type="button" onClick={() => fileRef.current?.click()}
          className="text-[11px] tracking-widest text-amber-500 hover:text-amber-400 flex items-center gap-2 border border-dashed border-neutral-700 px-3 py-2 hover:border-amber-500/40 w-full justify-center">
          <Paperclip size={13} /> ADD FILES (PDF, EXCEL, WORD, etc.)
        </button>
        {value.map((a, i) => (
          <div key={i} className="flex items-center justify-between bg-neutral-900 px-3 py-1.5 text-xs">
            <span className="text-neutral-200 truncate flex items-center gap-2"><Paperclip size={11} className="text-neutral-500" /> {a.name}</span>
            <button onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-neutral-500 hover:text-red-400"><X size={12} /></button>
          </div>
        ))}
      </div>
    </Field>
  );
}

function CalendarGrid({ anchor, setAnchor, items, getDate, renderItem }) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = first.toLocaleString("en-US", { month: "long", year: "numeric" });
  const today = todayISO();

  return (
    <div className="border border-neutral-800 bg-neutral-950/40">
      <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-800">
        <button onClick={() => setAnchor(new Date(year, month - 1, 1))} className="text-neutral-400 hover:text-amber-500"><ChevronLeft size={18} /></button>
        <div className="text-sm tracking-[0.2em] text-neutral-100 uppercase">{monthLabel}</div>
        <button onClick={() => setAnchor(new Date(year, month + 1, 1))} className="text-neutral-400 hover:text-amber-500"><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 text-[10px] tracking-widest text-neutral-500 border-b border-neutral-900">
        {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(d => (
          <div key={d} className="px-2 py-2 text-center">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="min-h-[90px] border-r border-b border-neutral-900 bg-neutral-950/30" />;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const dayItems = items.filter(x => getDate(x) === dateStr);
          const isToday = dateStr === today;
          return (
            <div key={i} className={`min-h-[90px] border-r border-b border-neutral-900 p-1.5 ${isToday ? "bg-amber-500/5" : ""}`}>
              <div className={`text-[10px] mb-1 ${isToday ? "text-amber-500 font-medium" : "text-neutral-500"}`}>{d}</div>
              {dayItems.map((x, k) => <div key={k}>{renderItem(x)}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
