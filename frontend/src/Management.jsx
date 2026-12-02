import { useState } from "react";

const PROJECT_STATUSES = ["Geplant", "Im Plan", "Gefährdet", "Verzögert", "Abgeschlossen"];
const TASK_STATUSES = ["Offen", "In Arbeit", "Erledigt"];
const PRIORITIES = ["Niedrig", "Mittel", "Hoch"];
const moneyFormat = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
export const euro = cents => moneyFormat.format(cents / 100);
export const formatDate = date => date.split("-").reverse().join(".");

export function Status({ value }) {
  const tone = ["Erledigt", "Im Plan", "Abgeschlossen"].includes(value) ? "good" :
    ["Gefährdet", "In Arbeit"].includes(value) ? "caution" : value === "Verzögert" ? "danger" : "neutral";
  return <span className={"status " + tone}>{value}</span>;
}

export function Table({ headers, rows }) {
  return <div className="table-scroll"><table>
    <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)
      : <tr><td colSpan={headers.length} className="empty">Keine Einträge vorhanden.</td></tr>}</tbody>
  </table></div>;
}

function Input({ label, name, value = "", ...props }) {
  return <label>{label}<input name={name} defaultValue={value} required {...props} /></label>;
}

function Select({ label, name, options, value }) {
  return <label>{label}<select name={name} defaultValue={value} required>
    {options.map(option => typeof option === "string" ? <option key={option}>{option}</option>
      : <option key={option.id} value={option.id}>{option.name}</option>)}
  </select></label>;
}

function Form({ title, children, submit, busy, onCancel }) {
  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (form.elements.milestone) values.milestone = form.elements.milestone.checked;
    if (await submit(values)) form.reset();
  }
  return <section className="panel form-panel">
    <h2>{title}</h2>
    <form onSubmit={handleSubmit}>
      <div className="form-grid">{children}</div>
      <div className="form-actions"><button className="button" disabled={busy}>Speichern</button>
        {onCancel && <button className="secondary-button" type="button" onClick={onCancel}>Abbrechen</button>}
      </div>
    </form>
  </section>;
}

export function Projects({ data, save, busy }) {
  const [editing, setEditing] = useState(null);
  const p = editing || {};
  return <>
    <h1>Projekte</h1><p className="subtitle">IT-Projekte erfassen und laufend aktualisieren.</p>
    <Form key={p.id || "new"} title={editing ? "Projekt bearbeiten" : "Neues Projekt"} busy={busy}
          onCancel={editing ? () => setEditing(null) : undefined}
          submit={async values => { const ok = await save(editing ? "projects/" + p.id : "projects", values, editing ? "PUT" : "POST"); if (ok) setEditing(null); return ok; }}>
      <Input label="Projektname" name="name" value={p.name} maxLength={150} />
      <Input label="Abteilung" name="department" value={p.department || "IT Services"} maxLength={100} />
      <Input label="Standort" name="location" value={p.location || "Dortmund"} maxLength={100} />
      <Select label="Status" name="status" options={PROJECT_STATUSES} value={p.status || "Geplant"} />
      <Input label="Startdatum" name="start_date" type="date" value={p.start_date || data.today} />
      <Input label="Enddatum" name="end_date" type="date" value={p.end_date || data.today} />
      <Input label="Budget (EUR)" name="budget_eur" type="number" step="0.01" min="0" max="1000000000" value={(p.budget_cents || 0) / 100} />
    </Form>
    <section className="panel table-panel"><h2>Alle Projekte <span className="count">{data.projects.length}</span></h2>
      <Table headers={["Projekt", "Abteilung", "Standort", "Enddatum", "Budget", "Status", ""]}
             rows={data.projects.map(p => [p.name, p.department, p.location, formatDate(p.end_date), euro(p.budget_cents), <Status value={p.status} />, <button className="text-button" onClick={() => { setEditing(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Bearbeiten</button>])} />
    </section>
  </>;
}

export function Tasks({ data, save, busy }) {
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const t = editing || {};
  const name = id => data.projects.find(p => p.id === id)?.name;
  const employee = id => data.employees.find(e => e.id === id)?.name;
  const visible = data.tasks.filter(t => (!filter || t.project_id === Number(filter)) && (!status || t.status === status)).sort((a, b) => a.deadline.localeCompare(b.deadline));

  return <>
    <h1>Aufgaben und Meilensteine</h1><p className="subtitle">Aufgaben zuordnen, Termine planen und Status verfolgen.</p>
    {data.projects.length > 0 && data.employees.length > 0 ? <Form key={t.id || "new"} title={editing ? "Aufgabe bearbeiten" : "Neue Aufgabe"} busy={busy}
      onCancel={editing ? () => setEditing(null) : undefined}
      submit={async values => { const ok = await save(editing ? "tasks/" + t.id : "tasks", values, editing ? "PUT" : "POST"); if (ok) setEditing(null); return ok; }}>
      <Input label="Aufgabe" name="title" value={t.title} maxLength={200} />
      <Select label="Projekt" name="project_id" options={data.projects} value={t.project_id} />
      <Select label="Verantwortlich" name="employee_id" options={data.employees} value={t.employee_id} />
      <Input label="Fällig am" name="deadline" type="date" value={t.deadline || data.today} />
      <Select label="Priorität" name="priority" options={PRIORITIES} value={t.priority || "Mittel"} />
      <Select label="Status" name="status" options={TASK_STATUSES} value={t.status || "Offen"} />
      <Input label="Planstunden" name="planned_hours" type="number" min="0" max="99999999" step="0.01" value={t.planned_hours || 0} />
      <Input label="Iststunden" name="actual_hours" type="number" min="0" max="99999999" step="0.01" value={t.actual_hours || 0} />
      <label className="checkbox"><input type="checkbox" name="milestone" defaultChecked={Boolean(t.milestone)} /> Meilenstein</label>
    </Form> : <section className="panel"><p>Lege zuerst ein Projekt und Mitarbeitende an.</p></section>}
    <section className="panel table-panel"><h2>Aufgabenliste</h2>
      <div className="filters compact">
        <label>Projekt<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">Alle Projekte</option>{data.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">Alle Status</option>{TASK_STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
      </div>
      <Table headers={["Aufgabe", "Projekt", "Verantwortlich", "Termin", "Priorität", "Status", "Meilenstein", ""]}
        rows={visible.map(t => [t.title, name(t.project_id), employee(t.employee_id), <span className={t.status !== "Erledigt" && t.deadline < data.today ? "warning-text" : ""}>{formatDate(t.deadline)}</span>, t.priority, <Status value={t.status} />, t.milestone ? "Ja" : "—", <button className="text-button" onClick={() => { setEditing(t); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Bearbeiten</button>])} />
    </section>
  </>;
}

export function Employees({ data, save, busy }) {
  return <>
    <h1>Mitarbeitende</h1><p className="subtitle">Ansprechpartner für deine IT-Projekte.</p>
    <Form title="Mitarbeitenden hinzufügen" busy={busy} submit={values => save("employees", values)}>
      <Input label="Name" name="name" maxLength={150} />
      <Input label="Abteilung" name="department" maxLength={100} />
    </Form>
    <section className="panel table-panel"><h2>Team</h2><Table headers={["Name", "Abteilung"]} rows={data.employees.map(e => [e.name, e.department])} /></section>
  </>;
}

export function Expenses({ data, save, busy }) {
  return <>
    <h1>Projektkosten</h1><p className="subtitle">Ausgaben und externe Dienstleistungen erfassen.</p>
    {data.projects.length ? <Form title="Kosten erfassen" busy={busy} submit={values => save("expenses", values)}>
      <Select label="Projekt" name="project_id" options={data.projects} />
      <Select label="Kostenart" name="category" options={["Hardware & Lizenzen", "Dienstleister", "Interne Leistungen", "Sonstiges"]} />
      <Input label="Betrag (EUR)" name="amount_eur" type="number" min="0.01" max="1000000000" step="0.01" value="100" />
      <Input label="Buchungsdatum" name="expense_date" type="date" value={data.today} />
    </Form> : <section className="panel"><p>Lege zuerst ein Projekt an.</p></section>}
    <section className="panel table-panel"><h2>Gebuchte Kosten</h2>
      <Table headers={["Projekt", "Kostenart", "Betrag", "Buchungsdatum"]}
        rows={[...data.expenses].sort((a,b) => b.expense_date.localeCompare(a.expense_date)).map(e => [data.projects.find(p => p.id === e.project_id)?.name, e.category, euro(e.amount_cents), formatDate(e.expense_date)])} />
    </section>
  </>;
}
