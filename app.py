"""Flask REST API and Power BI CSV export."""
import csv
import io
import zipfile
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from flask import Flask, abort, jsonify, request, send_file
from pymysql import MySQLError, IntegrityError, DataError

from database import execute, read_data
from seed import seed

app = Flask(__name__, static_folder="frontend/dist", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024
PROJECT_STATUSES = ("Geplant", "Im Plan", "Gefährdet", "Verzögert", "Abgeschlossen")
TASK_STATUSES = ("Offen", "In Arbeit", "Erledigt")
PRIORITIES = ("Niedrig", "Mittel", "Hoch")


def body():
    data = request.get_json()
    if not isinstance(data, dict):
        raise ValueError("JSON-Objekt erwartet.")
    return data


def required(data, field, limit):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > limit:
        raise ValueError(f"{field}: Bitte einen gültigen Text eingeben.")
    return value.strip()


def choice(data, field, allowed):
    value = data.get(field)
    if value not in allowed:
        raise ValueError(f"{field}: Ungültiger Wert.")
    return value


def day(data, field):
    try:
        return date.fromisoformat(data.get(field, ""))
    except (ValueError, TypeError):
        raise ValueError(f"{field}: Bitte ein gültiges Datum eingeben.")


def number(data, field, maximum, minimum=0, decimals=2):
    try:
        value = Decimal(str(data.get(field)))
    except (InvalidOperation, ValueError):
        raise ValueError(f"{field}: Bitte eine Zahl eingeben.")
    if not value.is_finite() or not minimum <= value <= maximum:
        raise ValueError(f"{field}: Wert außerhalb des erlaubten Bereichs.")
    if value != value.quantize(Decimal(1).scaleb(-decimals)):
        raise ValueError(f"{field}: Maximal {decimals} Nachkommastellen.")
    return value


@app.errorhandler(ValueError)
def invalid_input(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(IntegrityError)
@app.errorhandler(DataError)
def invalid_record(error):
    return jsonify(error="Die Datenbankregel wurde verletzt. Eingaben und Zuordnungen prüfen."), 400


@app.errorhandler(MySQLError)
def database_error(error):
    app.logger.error("MySQL operation failed: %s", type(error).__name__)
    return jsonify(error="MySQL ist nicht erreichbar oder nicht eingerichtet. Verbindung prüfen."), 503


@app.errorhandler(404)
def not_found(error):
    if request.path.startswith("/api/"):
        return jsonify(error="Eintrag nicht gefunden."), 404
    return "Seite nicht gefunden.", 404


@app.get("/")
def index():
    return send_file(Path(__file__).parent / "frontend/dist/index.html")


@app.get("/api/data")
def data():
    return jsonify(**read_data(), today=date.today().isoformat())


@app.post("/api/projects")
@app.put("/api/projects/<int:project_id>")
def save_project(project_id=None):
    data = body()
    start, end = day(data, "start_date"), day(data, "end_date")
    if end < start:
        raise ValueError("Das Enddatum muss am oder nach dem Startdatum liegen.")
    values = (
        required(data, "name", 150), required(data, "department", 100),
        required(data, "location", 100), start, end,
        int(number(data, "budget_eur", 1000000000) * 100),
        choice(data, "status", PROJECT_STATUSES),
    )
    if project_id is None:
        execute("""INSERT INTO projects
            (name, department, location, start_date, end_date, budget_cents, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)""", values)
        return jsonify(message="Projekt erstellt."), 201
    count = execute("""UPDATE projects SET name=%s, department=%s, location=%s,
        start_date=%s, end_date=%s, budget_cents=%s, status=%s WHERE id=%s""",
        values + (project_id,))
    if not count:
        abort(404)
    return jsonify(message="Projekt aktualisiert.")


@app.post("/api/employees")
def add_employee():
    data = body()
    execute("INSERT INTO employees (name, department) VALUES (%s, %s)",
            (required(data, "name", 150), required(data, "department", 100)))
    return jsonify(message="Mitarbeitenden hinzugefügt."), 201


@app.post("/api/tasks")
@app.put("/api/tasks/<int:task_id>")
def save_task(task_id=None):
    data = body()
    values = (
        int(number(data, "project_id", 2147483647, minimum=1, decimals=0)),
        int(number(data, "employee_id", 2147483647, minimum=1, decimals=0)),
        required(data, "title", 200), day(data, "deadline"),
        choice(data, "priority", PRIORITIES), choice(data, "status", TASK_STATUSES),
        int(choice(data, "milestone", (True, False, 0, 1))),
        number(data, "planned_hours", 99999999), number(data, "actual_hours", 99999999),
    )
    if task_id is None:
        execute("""INSERT INTO tasks
            (project_id, employee_id, title, deadline, priority, status, milestone, planned_hours, actual_hours)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""", values)
        return jsonify(message="Aufgabe erstellt."), 201
    count = execute("""UPDATE tasks SET project_id=%s, employee_id=%s, title=%s, deadline=%s,
        priority=%s, status=%s, milestone=%s, planned_hours=%s, actual_hours=%s WHERE id=%s""",
        values + (task_id,))
    if not count:
        abort(404)
    return jsonify(message="Aufgabe aktualisiert.")


@app.post("/api/expenses")
def add_expense():
    data = body()
    execute("""INSERT INTO expenses (project_id, category, amount_cents, expense_date)
        VALUES (%s, %s, %s, %s)""",
        (int(number(data, "project_id", 2147483647, minimum=1, decimals=0)),
         required(data, "category", 100),
         int(number(data, "amount_eur", 1000000000, minimum=Decimal("0.01")) * 100),
         day(data, "expense_date")))
    return jsonify(message="Kosten erfasst."), 201


@app.post("/api/demo")
def demo():
    return jsonify(message="Demo-Daten geladen." if seed() else "Es sind bereits Projekte vorhanden.")


@app.get("/api/export")
def export_csv():
    """Export the same four CSV tables expected by Power BI."""
    data = read_data()
    fields = {
        "projects": ["id", "name", "department", "location", "start_date", "end_date", "budget_eur", "status"],
        "employees": ["id", "name", "department"],
        "tasks": ["id", "project_id", "employee_id", "title", "deadline", "priority", "status", "milestone", "planned_hours", "actual_hours"],
        "expenses": ["id", "project_id", "category", "amount_eur", "expense_date"],
    }
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for table, columns in fields.items():
            text = io.StringIO(newline="")
            writer = csv.DictWriter(text, fieldnames=columns, delimiter=";", extrasaction="ignore")
            writer.writeheader()
            for row in data[table]:
                if table == "projects":
                    row["budget_eur"] = Decimal(row["budget_cents"]) / 100
                if table == "expenses":
                    row["amount_eur"] = Decimal(row["amount_cents"]) / 100
                writer.writerow(row)
            archive.writestr(f"{table}.csv", text.getvalue().encode("utf-8-sig"))
    output.seek(0)
    return send_file(output, mimetype="application/zip", as_attachment=True,
                     download_name="power-bi-data.zip")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001)
