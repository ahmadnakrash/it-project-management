"""Five fictional IT projects for the portfolio demo."""
from datetime import date, timedelta
from database import connection


def seed():
    with connection() as cursor:
        cursor.execute("SELECT GET_LOCK('it_project_management_demo', 5) AS acquired")
        if cursor.fetchone()["acquired"] != 1:
            raise ValueError("Demo-Daten werden gerade geladen.")
        try:
            cursor.execute("SELECT COUNT(*) AS count FROM projects")
            if cursor.fetchone()["count"]:
                return False
            today = date.today()
            projects = [
                ("Windows-11-Migration", "IT Workplace", "Dortmund", 25000, 18000, "Im Plan", 6,
                 ["Geräte prüfen", "Pilotgruppe definieren", "Kompatibilität testen", "Pilotinstallation", "Rollout 1", "Rollout 2", "Schulung", "Abnahme"]),
                ("Hardware-Erneuerung", "IT Workplace", "Hof", 40000, 37500, "Verzögert", 3,
                 ["Bestandsaufnahme", "Bedarf ermitteln", "Angebote vergleichen", "Bestellung", "Lieferung prüfen", "Konfiguration", "Austausch", "Abnahme"]),
                ("Microsoft-365-Einführung", "IT Services", "Dortmund", 15000, 13100, "Im Plan", 7,
                 ["Lizenzbedarf", "Tenant vorbereiten", "Pilotmigration", "Mailmigration", "Teams einrichten", "Dokumentation", "Schulung", "Abnahme"]),
                ("WLAN-Infrastruktur", "IT Infrastruktur", "Hof", 20000, 8500, "Gefährdet", 2,
                 ["Begehung", "Anforderungen", "Funkplanung", "Angebote", "Bestellung", "Installation", "Messung", "Abnahme"]),
                ("IT-Inventarisierung", "IT Services", "Dortmund", 8000, 7300, "Abgeschlossen", 8,
                 ["Datenmodell", "Geräte erfassen", "Dubletten bereinigen", "Standorte zuordnen", "Nummern prüfen", "Qualitätssicherung", "Übergabe", "Abnahme"]),
            ]
            names = ["Anna Weber", "Lukas König", "Mina Becker", "David Roth", "Sara Klein"]
            for i, (name, dept, location, budget, spent, status, completed, titles) in enumerate(projects):
                cursor.execute("INSERT INTO employees(name, department) VALUES (%s, %s)", (names[i], dept))
                employee_id = cursor.lastrowid
                start = today - timedelta(days=80)
                end = today + timedelta(days=-10 if i == 4 else 24)
                cursor.execute("""INSERT INTO projects
                    (name, department, location, start_date, end_date, budget_cents, status)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                    (name, dept, location, start, end, budget * 100, status))
                project_id = cursor.lastrowid
                for j, title in enumerate(titles):
                    task_status = "Erledigt" if j < completed else "In Arbeit" if j == completed else "Offen"
                    cursor.execute("""INSERT INTO tasks
                        (project_id, employee_id, title, deadline, priority, status, milestone, planned_hours, actual_hours)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                        (project_id, employee_id, title, start + (end - start) * (j + 1) / 8,
                         "Hoch" if j in (3, 7) else "Mittel", task_status, int(j in (3, 7)),
                         16, 16 if task_status == "Erledigt" else 8 if task_status == "In Arbeit" else 0))
                for category, share in [("Hardware & Lizenzen", 60), ("Dienstleister", 40)]:
                    cursor.execute("""INSERT INTO expenses (project_id, category, amount_cents, expense_date)
                        VALUES (%s, %s, %s, %s)""",
                        (project_id, category, spent * share, today - timedelta(days=10)))
            cursor.connection.commit()
            return True
        except Exception:
            cursor.connection.rollback()
            raise
        finally:
            cursor.execute("SELECT RELEASE_LOCK('it_project_management_demo')")


if __name__ == "__main__":
    print("Demo-Daten erstellt." if seed() else "Datenbank enthält bereits Projekte.")
