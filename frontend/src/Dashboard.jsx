import { useState } from "react";
import { Status, Table, euro, formatDate } from "./Management.jsx";

const sum = (rows, field) => rows.reduce((total, row) => total + Number(row[field]), 0);
const completed = task => task.status === "Erledigt";

export default function Dashboard({ data }) {
  const [location, setLocation] = useState("");
  const [department, setDepartment] = useState("");
  const [project, setProject] = useState("");
  const projects = data.projects.filter(p =>
    (!location || p.location === location) &&
    (!department || p.department === department) &&
    (!project || p.id === Number(project)));

  // Separate task and expense calculations prevent double-counting costs.
  const rows = projects.map(p => {
    const tasks = data.tasks.filter(t => t.project_id === p.id);
    const expenses = data.expenses.filter(e => e.project_id === p.id);
    const done = tasks.filter(completed).length;
    return {
      ...p, total: tasks.length, done,
      progress: tasks.length ? 100 * done / tasks.length : 0,
      overdue: tasks.filter(t => !completed(t) && t.deadline < data.today).length,
      spent: sum(expenses, "amount_cents"),
      planned: sum(tasks, "planned_hours"), actual: sum(tasks, "actual_hours"),
    };
  });

  const total = sum(rows, "total");
  const progress = total ? 100 * sum(rows, "done") / total : 0;
  const budget = sum(rows, "budget_cents"), spent = sum(rows, "spent");
  const maxCost = Math.max(1, ...rows.flatMap(p => [p.budget_cents, p.spent]));

  return (
    <>
      <div className="title-row">
        <div><h1>Projektübersicht</h1><p className="subtitle">Fortschritt, Termine und Budget auf einen Blick.</p></div>
        <span className="date-label">Stand {formatDate(data.today)}</span>
      </div>
      <section className="filters">
        <label>Standort<select value={location} onChange={e => setLocation(e.target.value)}><option value="">Alle Standorte</option>{[...new Set(data.projects.map(p => p.location))].map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Abteilung<select value={department} onChange={e => setDepartment(e.target.value)}><option value="">Alle Abteilungen</option>{[...new Set(data.projects.map(p => p.department))].map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Projekt<select value={project} onChange={e => setProject(e.target.value)}><option value="">Alle Projekte</option>{data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <button className="secondary-button" onClick={() => { setLocation(""); setDepartment(""); setProject(""); }}>Filter zurücksetzen</button>
      </section>
      <div className="metrics">
        <Metric label="Projekte" value={rows.length} detail={rows.filter(p => p.status !== "Abgeschlossen").length + " aktiv"} />
        <Metric label="Fortschritt" value={progress.toFixed(1).replace(".", ",") + " %"} detail={sum(rows, "done") + " von " + total + " Aufgaben"} />
        <Metric label="Überfällige Aufgaben" value={sum(rows, "overdue")} detail="Termin überschritten" warning={sum(rows, "overdue") > 0} />
        <Metric label="Restbudget" value={euro(budget - spent)} detail={"von " + euro(budget)} warning={spent > budget} />
      </div>
      <div className="chart-grid">
        <section className="panel">
          <h2>Projektfortschritt</h2><p className="panel-note">Erledigte Aufgaben je Projekt</p>
          {rows.length ? rows.map(p => <div className="chart-row" key={p.id}>
            <div className="bar-label"><span>{p.name}</span><strong>{Math.round(p.progress)} %</strong></div>
            <div className="track"><div className="bar" style={{ width: p.progress + "%" }} /></div>
          </div>) : <p className="hint">Keine Projekte vorhanden.</p>}
        </section>
        <section className="panel">
          <h2>Budget und Istkosten</h2>
          <div className="legend"><span><i className="budget-key" />Planbudget</span><span><i className="actual-key" />Istkosten</span></div>
          {rows.length ? rows.map(p => <div className="chart-row cost-row" key={p.id}>
            <div className="bar-label"><span>{p.name}</span><strong>{euro(p.spent)}</strong></div>
            <div className="track cost-track"><div className="bar budget" style={{ width: 100 * p.budget_cents / maxCost + "%" }} /></div>
            <div className="track cost-track"><div className="bar" style={{ width: 100 * p.spent / maxCost + "%" }} /></div>
          </div>) : <p className="hint">Keine Projekte vorhanden.</p>}
        </section>
      </div>
      <section className="panel table-panel">
        <h2>Projektstatus</h2>
        <Table headers={["Projekt", "Standort", "Abteilung", "Status", "Fortschritt", "Überfällig", "Plan / Ist (h)"]}
               rows={rows.map(p => [p.name, p.location, p.department, <Status value={p.status} />, Math.round(p.progress) + " %", p.overdue, p.planned + " / " + p.actual])} />
      </section>
    </>
  );
}

function Metric({ label, value, detail, warning }) {
  return <article className="metric"><span>{label}</span><strong className={warning ? "warning-text" : ""}>{value}</strong><small>{detail}</small></article>;
}
