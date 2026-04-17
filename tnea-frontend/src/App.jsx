import { useState, useEffect, useRef } from "react";
import "./App.css";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix leaflet default icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ── District coordinates for map ──
const DISTRICT_COORDS = {
  Chennai: [13.0827, 80.2707], Coimbatore: [11.0168, 76.9558],
  Madurai: [9.9252, 78.1198], Salem: [11.6643, 78.1460],
  Tiruchirappalli: [10.7905, 78.7047], Erode: [11.3410, 77.7172],
  Vellore: [12.9165, 79.1325], Tirunelveli: [8.7139, 77.7567],
  Thoothukudi: [8.7642, 78.1348], Namakkal: [11.2189, 78.1674],
  Dharmapuri: [12.1278, 78.1578], Krishnagiri: [12.5186, 78.2137],
  Tiruppur: [11.1085, 77.3411], Karur: [10.9601, 78.0766],
  Dindigul: [10.3673, 77.9803], Thanjavur: [10.7870, 79.1378],
  Nagapattinam: [10.7672, 79.8420], Kanchipuram: [12.8333, 79.7000],
  Villupuram: [11.9401, 79.4861], Cuddalore: [11.7447, 79.7689],
  Perambalur: [11.2333, 78.8667], Ariyalur: [11.1333, 79.0833],
  Pudukkottai: [10.3833, 78.8167], Ramanathapuram: [9.3639, 78.8395],
  Sivaganga: [9.8500, 78.4833], Virudhunagar: [9.5851, 77.9624],
  Theni: [10.0104, 77.4770], Nilgiris: [11.4916, 76.7337],
  Tiruvannamalai: [12.2253, 79.0747], Tiruvarur: [10.7667, 79.6333],
  Mayiladuthurai: [11.1000, 79.6500], Chengalpattu: [12.6925, 79.9762],
  Ranipet: [12.9333, 79.3333], Tirupattur: [12.4833, 78.5667],
  Kallakurichi: [11.7333, 79.0167], Tenkasi: [8.9596, 77.3159],
  Kanniyakumari: [8.0883, 77.5385],
};

function getProbability(userCutoff, predictedCutoff) {
  const diff = userCutoff - predictedCutoff;
  if (diff >= 10) return 97;
  if (diff >= 5) return 88;
  if (diff >= 3) return 78;
  if (diff >= 1) return 65;
  if (diff >= 0) return 52;
  if (diff >= -2) return 38;
  if (diff >= -5) return 22;
  return 8;
}

function ProbabilityBadge({ pct }) {
  const color = pct >= 70 ? "#10b981" : pct >= 40 ? "#f59e0b" : "#ef4444";
  return (
    <div className="prob-badge" style={{ "--prob-color": color, "--prob-pct": `${pct}%` }}>
      <svg viewBox="0 0 36 36" className="prob-ring">
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e5e7eb" strokeWidth="3" />
        <circle
          cx="18" cy="18" r="15.9" fill="none"
          stroke={color} strokeWidth="3"
          strokeDasharray={`${pct} 100`}
          strokeLinecap="round"
          transform="rotate(-90 18 18)"
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <span className="prob-text" style={{ color }}>{pct}%</span>
    </div>
  );
}

function TrendChart({ collegeName, community }) {
  const [trendData, setTrendData] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch(`http://127.0.0.1:8000/trend?college=${encodeURIComponent(collegeName)}&community=${community}`)
      .then(r => r.json())
      .then(d => setTrendData(d.trend || null))
      .catch(() => setTrendData(null));
  }, [open, collegeName, community]);

  return (
    <div className="trend-wrapper">
      <button className="trend-toggle" onClick={() => setOpen(o => !o)}>
        {open ? "▲ Hide Trend" : "📈 View Cutoff Trend"}
      </button>
      {open && (
        <div className="trend-chart">
          {!trendData ? (
            <p className="trend-loading">Loading trend...</p>
          ) : trendData.length < 2 ? (
            <p className="trend-loading">Not enough data</p>
          ) : (
            <ResponsiveContainer width="100%" height={130}>
              <LineChart data={trendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
                  formatter={(v) => [v.toFixed(2), "Cutoff"]}
                />
                <Line type="monotone" dataKey="cutoff" stroke="#6c63ff" strokeWidth={2}
                  dot={{ r: 3, fill: "#6c63ff" }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </div>
  );
}

function CollegeCard({ item, userCutoff, community, onShortlist, isShortlisted, category }) {
  const prob = getProbability(parseFloat(userCutoff), item["Predicted_Cutoff"]);

  return (
    <div className={`card ${isShortlisted ? "card--shortlisted" : ""}`}>
      <div className="card-top">
        <div className="card-info">
          <h3>{item["College Name"]}</h3>
          <p><span className="label">Branch</span> {item["Branch Name"]}</p>
          <p><span className="label">Cutoff</span> {item["Predicted_Cutoff"]?.toFixed(2)}</p>
          {item["District"] && item["District"] !== "Unknown" && (
            <p><span className="label">District</span> {item["District"]}</p>
          )}
        </div>
        <ProbabilityBadge pct={prob} />
      </div>

      <div className="card-footer">
        <span className={`tag tag--${category}`}>
          {category === "dream" && "Stretch goal"}
          {category === "ambitious" && "Close match"}
          {category === "safe" && "High chance"}
        </span>
        <button
          className={`shortlist-btn ${isShortlisted ? "shortlist-btn--active" : ""}`}
          onClick={() => onShortlist(item)}
          title={isShortlisted ? "Remove from shortlist" : "Add to shortlist"}
        >
          {isShortlisted ? "★ Shortlisted" : "☆ Shortlist"}
        </button>
      </div>

      <TrendChart collegeName={item["College Name"]} community={community} />
    </div>
  );
}

function ShortlistPanel({ shortlist, onRemove, onReorder, cutoff, onClear }) {
  const dragIdx = useRef(null);

  const handleDragStart = (i) => { dragIdx.current = i; };
  const handleDrop = (i) => {
    if (dragIdx.current === null || dragIdx.current === i) return;
    const reordered = [...shortlist];
    const [moved] = reordered.splice(dragIdx.current, 1);
    reordered.splice(i, 0, moved);
    onReorder(reordered);
    dragIdx.current = null;
  };

  const exportPDF = () => {
    const lines = shortlist.map((c, i) =>
      `${i + 1}. ${c["College Name"]} — ${c["Branch Name"]} (Predicted: ${c["Predicted_Cutoff"]?.toFixed(2)})`
    ).join("\n");
    const blob = new Blob(
      [`TNEA Choice Fill Order\nYour Cutoff: ${cutoff}\n\n${lines}`],
      { type: "text/plain" }
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tnea_choices.txt";
    a.click();
  };

  if (shortlist.length === 0) return (
    <div className="shortlist-empty">
      <div className="shortlist-empty-icon">☆</div>
      <p>No colleges shortlisted yet.<br />Click ☆ on any card to add.</p>
    </div>
  );

  return (
    <div className="shortlist-panel">
      <div className="shortlist-header">
        <h2>My Shortlist <span className="count">{shortlist.length}</span></h2>
        <div className="shortlist-actions">
          <button className="btn-export" onClick={exportPDF}>⬇ Export</button>
          <button className="btn-clear" onClick={onClear}>✕ Clear</button>
        </div>
      </div>
      <p className="shortlist-hint">Drag to reorder priority</p>
      <div className="shortlist-list">
        {shortlist.map((item, i) => {
          const prob = getProbability(parseFloat(cutoff), item["Predicted_Cutoff"]);
          return (
            <div
              key={i}
              className="shortlist-item"
              draggable
              onDragStart={() => handleDragStart(i)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => handleDrop(i)}
            >
              <span className="priority-num">{i + 1}</span>
              <div className="shortlist-item-info">
                <strong>{item["College Name"]}</strong>
                <span>{item["Branch Name"]}</span>
              </div>
              <span className="shortlist-prob" style={{
                color: prob >= 70 ? "#10b981" : prob >= 40 ? "#f59e0b" : "#ef4444"
              }}>{prob}%</span>
              <button className="remove-btn" onClick={() => onRemove(item)}>✕</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MapView({ results }) {
  const allColleges = [
    ...(results.dream || []),
    ...(results.ambitious || []),
    ...(results.safe || []),
  ].filter(c => c["District"] && DISTRICT_COORDS[c["District"]]);

  if (allColleges.length === 0) return (
    <div className="map-empty">No colleges with known district locations found.</div>
  );

  const center = [10.8505, 76.2711]; // Tamil Nadu center

  const getColor = (category) => {
    if (category === "DREAM") return "#ef4444";
    if (category === "AMBITIOUS") return "#f59e0b";
    return "#10b981";
  };

  return (
    <div className="map-wrapper">
      <MapContainer center={center} zoom={7} className="leaflet-map" scrollWheelZoom={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap contributors'
        />
        {allColleges.map((c, i) => {
          const coords = DISTRICT_COORDS[c["District"]];
          const icon = L.divIcon({
            className: "",
            html: `<div style="width:14px;height:14px;border-radius:50%;background:${getColor(c["Category"])};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3)"></div>`,
            iconSize: [14, 14],
            iconAnchor: [7, 7],
          });
          return (
            <Marker key={i} position={coords} icon={icon}>
              <Popup>
                <strong>{c["College Name"]}</strong><br />
                {c["Branch Name"]}<br />
                Cutoff: {c["Predicted_Cutoff"]?.toFixed(2)}<br />
                <span style={{ color: getColor(c["Category"]) }}>{c["Category"]}</span>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      <div className="map-legend">
        <span><i style={{ background: "#ef4444" }}></i> Dream</span>
        <span><i style={{ background: "#f59e0b" }}></i> Ambitious</span>
        <span><i style={{ background: "#10b981" }}></i> Safe</span>
      </div>
    </div>
  );
}

function AnalyticsPanel({ results, userCutoff }) {
  const all = [
    ...(results.dream || []),
    ...(results.ambitious || []),
    ...(results.safe || []),
  ];

  const avgCutoff = all.length
    ? (all.reduce((s, c) => s + c["Predicted_Cutoff"], 0) / all.length).toFixed(2)
    : "—";

  const topDistrict = (() => {
    const freq = {};
    all.forEach(c => { if (c["District"]) freq[c["District"]] = (freq[c["District"]] || 0) + 1; });
    return Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
  })();

  const branchFreq = {};
  all.forEach(c => {
    branchFreq[c["Branch Name"]] = (branchFreq[c["Branch Name"]] || 0) + 1;
  });
  const topBranches = Object.entries(branchFreq).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <div className="analytics">
      <h2 className="analytics-title">📊 Insights</h2>
      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Total Matches</span>
          <span className="stat-value">{all.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Dream</span>
          <span className="stat-value stat-value--red">{results.dream?.length || 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Ambitious</span>
          <span className="stat-value stat-value--amber">{results.ambitious?.length || 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Safe</span>
          <span className="stat-value stat-value--green">{results.safe?.length || 0}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Avg Predicted Cutoff</span>
          <span className="stat-value">{avgCutoff}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Top District</span>
          <span className="stat-value stat-value--sm">{topDistrict}</span>
        </div>
      </div>
      {topBranches.length > 0 && (
        <div className="branch-bars">
          <p className="bar-label">Top Branches in Results</p>
          {topBranches.map(([branch, count]) => (
            <div key={branch} className="bar-row">
              <span className="bar-name">{branch}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(count / all.length) * 100}%` }} />
              </div>
              <span className="bar-count">{count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Saved Profiles ──
function useProfile() {
  const [profiles, setProfiles] = useState(() => {
    try { return JSON.parse(localStorage.getItem("tnea_profiles") || "[]"); }
    catch { return []; }
  });

  const save = (profile) => {
    const updated = [profile, ...profiles.filter(p => p.name !== profile.name)].slice(0, 5);
    setProfiles(updated);
    localStorage.setItem("tnea_profiles", JSON.stringify(updated));
  };

  const remove = (name) => {
    const updated = profiles.filter(p => p.name !== name);
    setProfiles(updated);
    localStorage.setItem("tnea_profiles", JSON.stringify(updated));
  };

  return { profiles, save, remove };
}

// ── WIZARD STEPS ──
const STEPS = ["Cutoff & Community", "Branches", "Location", "Results"];

export default function App() {
  const [step, setStep] = useState(0);
  const [cutoff, setCutoff] = useState("");
  const [community, setCommunity] = useState("");
  const [branches, setBranches] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [location, setLocation] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState(null);
  const [branchSearch, setBranchSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shortlist, setShortlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem("tnea_shortlist") || "[]"); }
    catch { return []; }
  });
  const [activeTab, setActiveTab] = useState("results"); // results | map | analytics | shortlist
  const [profileName, setProfileName] = useState("");
  const [showSaveProfile, setShowSaveProfile] = useState(false);
  const { profiles, save: saveProfile, remove: removeProfile } = useProfile();

  useEffect(() => {
    fetch("http://127.0.0.1:8000/options")
      .then(r => r.json())
      .then(data => {
        setBranches(data.branches || []);
        setCommunities(data.communities || []);
        setLocations(data.locations || []);
      })
      .catch(() => setError("Failed to load options. Is the backend running?"));
  }, []);

  useEffect(() => {
    localStorage.setItem("tnea_shortlist", JSON.stringify(shortlist));
  }, [shortlist]);

  const handleShortlist = (item) => {
    const key = item["College Name"] + item["Branch Name"];
    setShortlist(prev =>
      prev.some(s => s["College Name"] + s["Branch Name"] === key)
        ? prev.filter(s => s["College Name"] + s["Branch Name"] !== key)
        : [...prev, item]
    );
  };

  const isShortlisted = (item) =>
    shortlist.some(s => s["College Name"] + s["Branch Name"] === item["College Name"] + item["Branch Name"]);

  const handleSubmit = async () => {
    if (!cutoff || !community) { setError("Please enter cutoff and select community."); return; }
    setError(""); setLoading(true); setResults(null);
    try {
      const res = await fetch("http://127.0.0.1:8000/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cutoff: parseFloat(cutoff), community, branches: selectedBranches, location }),
      });
      const data = await res.json();
      if (data.error) setError(data.error);
      else { setResults(data); setStep(3); setActiveTab("results"); }
    } catch { setError("Server error. Make sure the backend is running."); }
    setLoading(false);
  };

  const loadProfile = (p) => {
    setCutoff(p.cutoff);
    setCommunity(p.community);
    setSelectedBranches(p.branches);
    setLocation(p.location || "");
    setStep(0);
  };

  const renderSection = (title, data, category) => {
    if (!data || data.length === 0) return null;
    const filtered = data
      .filter(item => (item["College Name"] + item["Branch Name"]).toLowerCase().includes(search.toLowerCase()))
      .slice(0, 5);
    return (
      <div className={`section section--${category}`}>
        <h2 className="section-title">
          {category === "dream" && "🔴 Dream"}
          {category === "ambitious" && "🟠 Ambitious"}
          {category === "safe" && "🟢 Safe"}
        </h2>
        {filtered.length === 0 && <p className="no-match">No matches found.</p>}
        {filtered.map((item, i) => (
          <CollegeCard
            key={i} item={item} userCutoff={cutoff} community={community}
            onShortlist={handleShortlist} isShortlisted={isShortlisted(item)} category={category}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">
            <span className="logo-icon">🎓</span>
            <div>
              <h1>TNEA Predictor</h1>
              <p>Smart College Choice System</p>
            </div>
          </div>
          {shortlist.length > 0 && (
            <button className="shortlist-fab" onClick={() => { setActiveTab("shortlist"); setStep(3); }}>
              ★ {shortlist.length}
            </button>
          )}
        </div>
      </header>

      <main className="main">
        {/* ── Saved Profiles ── */}
        {profiles.length > 0 && step < 3 && (
          <div className="profiles-bar">
            <span className="profiles-label">Saved profiles:</span>
            {profiles.map(p => (
              <button key={p.name} className="profile-chip" onClick={() => loadProfile(p)}>
                {p.name} <span onClick={e => { e.stopPropagation(); removeProfile(p.name); }}>✕</span>
              </button>
            ))}
          </div>
        )}

        {/* ── Wizard Progress ── */}
        {step < 3 && (
          <div className="wizard-progress">
            {STEPS.slice(0, 3).map((s, i) => (
              <div key={i} className={`wizard-step ${i === step ? "active" : ""} ${i < step ? "done" : ""}`}>
                <div className="wizard-dot">{i < step ? "✓" : i + 1}</div>
                <span>{s}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── STEP 0: Cutoff & Community ── */}
        {step === 0 && (
          <div className="wizard-card">
            <h2>Enter your details</h2>
            <div className="field-group">
              <label>Your Cutoff Mark</label>
              <input type="number" placeholder="e.g. 185.50" value={cutoff}
                onChange={e => setCutoff(e.target.value)} max="200" min="0" step="0.25" />
            </div>
            <div className="field-group">
              <label>Community</label>
              <select value={community} onChange={e => setCommunity(e.target.value)}>
                <option value="">Select Community</option>
                {communities.map((c, i) => <option key={i}>{c}</option>)}
              </select>
            </div>
            {error && <p className="error">{error}</p>}
            <div className="wizard-nav">
              <button className="btn-next" onClick={() => {
                if (!cutoff || !community) { setError("Please fill both fields."); return; }
                setError(""); setStep(1);
              }}>Next →</button>
            </div>
          </div>
        )}

        {/* ── STEP 1: Branches ── */}
        {step === 1 && (
          <div className="wizard-card">
            <h2>Select Branches <span className="optional">(optional)</span></h2>
            <input type="text" placeholder="Search branches..." value={branchSearch}
              onChange={e => setBranchSearch(e.target.value)} className="branch-search" />
            <div className="checkbox-grid">
              {branches.filter(b => b.toLowerCase().includes(branchSearch.toLowerCase()))
                .map((b, i) => (
                  <label key={i} className={`branch-chip ${selectedBranches.includes(b) ? "branch-chip--selected" : ""}`}>
                    <input type="checkbox" value={b} checked={selectedBranches.includes(b)}
                      onChange={e => {
                        if (e.target.checked) setSelectedBranches([...selectedBranches, b]);
                        else setSelectedBranches(selectedBranches.filter(x => x !== b));
                      }} />
                    {b}
                  </label>
                ))}
            </div>
            {selectedBranches.length > 0 && (
              <p className="selected-count">{selectedBranches.length} branch(es) selected</p>
            )}
            <div className="wizard-nav">
              <button className="btn-back" onClick={() => setStep(0)}>← Back</button>
              <button className="btn-next" onClick={() => setStep(2)}>Next →</button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Location ── */}
        {step === 2 && (
          <div className="wizard-card">
            <h2>Preferred Location <span className="optional">(optional)</span></h2>
            <select value={location} onChange={e => setLocation(e.target.value)}>
              <option value="">All of Tamil Nadu</option>
              {locations.map((l, i) => <option key={i}>{l}</option>)}
            </select>

            {/* Save profile UI */}
            <div className="save-profile-row">
              {!showSaveProfile ? (
                <button className="btn-save-profile" onClick={() => setShowSaveProfile(true)}>
                  💾 Save this profile
                </button>
              ) : (
                <div className="save-profile-inline">
                  <input type="text" placeholder="Profile name (e.g. My 2025 search)"
                    value={profileName} onChange={e => setProfileName(e.target.value)} />
                  <button className="btn-next" onClick={() => {
                    if (!profileName) return;
                    saveProfile({ name: profileName, cutoff, community, branches: selectedBranches, location });
                    setShowSaveProfile(false); setProfileName("");
                  }}>Save</button>
                  <button className="btn-back" onClick={() => setShowSaveProfile(false)}>Cancel</button>
                </div>
              )}
            </div>

            {error && <p className="error">{error}</p>}
            {loading && <p className="loading"><span className="spinner" />Finding colleges...</p>}
            <div className="wizard-nav">
              <button className="btn-back" onClick={() => setStep(1)}>← Back</button>
              <button className="btn-submit" onClick={handleSubmit} disabled={loading}>
                {loading ? "Searching..." : "🔍 Get Recommendations"}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Results ── */}
        {step === 3 && results && (
          <div className="results-page">
            <div className="results-topbar">
              <button className="btn-back-sm" onClick={() => setStep(0)}>← New Search</button>
              <div className="tabs">
                {["results", "analytics", "map", "shortlist"].map(tab => (
                  <button key={tab}
                    className={`tab ${activeTab === tab ? "tab--active" : ""}`}
                    onClick={() => setActiveTab(tab)}>
                    {tab === "results" && "Results"}
                    {tab === "analytics" && "📊 Insights"}
                    {tab === "map" && "🗺 Map"}
                    {tab === "shortlist" && `★ Shortlist${shortlist.length ? ` (${shortlist.length})` : ""}`}
                  </button>
                ))}
              </div>
            </div>

            {activeTab === "results" && (
              <>
                <input className="college-search" type="text"
                  placeholder="🔍 Search colleges or branches..."
                  value={search} onChange={e => setSearch(e.target.value)} />
                <div className="results-grid">
                  {renderSection("🔴 Dream", results.dream, "dream")}
                  {renderSection("🟠 Ambitious", results.ambitious, "ambitious")}
                  {renderSection("🟢 Safe", results.safe, "safe")}
                </div>
              </>
            )}

            {activeTab === "analytics" && (
              <AnalyticsPanel results={results} userCutoff={cutoff} />
            )}

            {activeTab === "map" && (
              <MapView results={results} />
            )}

            {activeTab === "shortlist" && (
              <ShortlistPanel
                shortlist={shortlist} cutoff={cutoff}
                onRemove={item => handleShortlist(item)}
                onReorder={setShortlist}
                onClear={() => setShortlist([])}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}