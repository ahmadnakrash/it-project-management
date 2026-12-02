import { useEffect, useState } from "react";
import Dashboard from "./Dashboard.jsx";
import { Projects, Tasks, Employees, Expenses } from "./Management.jsx";

const pages = [
  ["Dashboard", "▦"], ["Projekte", "▤"], ["Aufgaben", "☑"],
  ["Mitarbeitende", "♙"], ["Kosten", "€"], ["Power BI Export", "⇩"],
];

async function api(path, options) {
  const response = await fetch("/api/" + path, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Die Anfrage ist fehlgeschlagen.");
  return result;
}

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setError("");
      setData(await api("data"));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function save(path, values, method = "POST") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api(path, {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      setNotice(result.message);
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const props = { data, save, busy };
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">IT</div>
          <div><strong>IT Portfolio</strong><small>Project Management</small></div>
        </div>
        <div className="nav-label">Arbeitsbereich</div>
        <nav>
          {pages.map(([name, icon]) => (
            <button key={name} onClick={() => { setPage(name); setNotice(""); setError(""); }}
                    className={page === name ? "nav active" : "nav"} aria-current={page === name ? "page" : undefined}>
              <span className="nav-icon">{icon}</span>{name}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <button className="demo-btn" disabled={busy || !data || data.projects.length > 0}
                  onClick={() => save("demo", {})}>Demo-Daten laden</button>
          <span>Portfolio-Projekt · Fiktive Daten</span>
        </div>
      </aside>

      <main>
        <div className="topline"><span>IT Management / {page}</span><span className="connection"><i className={data && !error ? "online" : ""} /> {data ? "MySQL" : "Verbindung"}</span></div>
        {notice && <div className="notice" role="status">{notice}</div>}
        {error && <div className="error" role="alert">{error}</div>}
        {!data ? <section className="panel"><h2>Daten laden</h2><p>Die Anwendung verbindet sich mit MySQL.</p><button className="button" onClick={load}>Erneut versuchen</button></section>
        : <>
          {page === "Dashboard" && <Dashboard data={data} />}
          {page === "Projekte" && <Projects {...props} />}
          {page === "Aufgaben" && <Tasks {...props} />}
          {page === "Mitarbeitende" && <Employees {...props} />}
          {page === "Kosten" && <Expenses {...props} />}
          {page === "Power BI Export" && (
            <>
              <h1>Power BI Export</h1>
              <p className="subtitle">Aktuellen Datenstand für die Berichterstattung herunterladen.</p>
              <section className="panel export-panel">
                <div className="export-icon">⇩</div>
                <h2>Projektportfolio als CSV</h2>
                <p>Der Export enthält die vier relationalen Tabellen aus MySQL.</p>
                <ul>{["projects", "tasks", "employees", "expenses"].map(name => <li key={name}>{name}.csv <span>{data[name].length} Datensätze</span></li>)}</ul>
                <a className="button" href="/api/export" download>CSV-Daten herunterladen</a>
                <p className="hint">ZIP entpacken, Tabellen in Power BI importieren und über die IDs verknüpfen. Die DAX-Measures stehen in PowerBI.dax.</p>
              </section>
            </>
          )}
        </>}
      </main>
    </div>
  );
}
