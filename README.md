# IT Project Management & Reporting

Eine kleine Webanwendung zur Verwaltung von IT-Projekten. Mit diesem Portfolio-Projekt möchte ich zeigen, wie sich typische Aufgaben aus der IT-Projektunterstützung mit einer Anwendung und einem Reporting-Prozess verbinden lassen.

Das Beispielszenario ist ein Industrieunternehmen, in dem parallel IT-Projekte wie eine Windows-11-Migration, eine Hardware-Erneuerung und der Ausbau der WLAN-Infrastruktur laufen. Die Projektdaten und Personen sind vollständig fiktiv.

## Funktionen

- Projekte anlegen, bearbeiten und nach Standort oder Abteilung filtern.
- Aufgaben an Mitarbeitende vergeben, Prioritäten und Fristen festlegen, Status ändern und Meilensteine markieren.
- Plan- und Iststunden sowie Projektkosten erfassen.
- Fortschritt, überfällige Aufgaben und Restbudget im Dashboard anzeigen.
- Die vier Datenbanktabellen als CSV-Dateien exportieren und in Power BI auswerten.

## Architektur

```mermaid
flowchart TD
    React["React – Benutzeroberfläche"] <-->|"HTTP / JSON"| Flask["Python / Flask – REST API"]
    Flask <-->|"SQL"| MySQL["MySQL – Datenbank"]
    Flask --> CSV["CSV-Export (ZIP)"]
    CSV --> PowerBI["Power BI / DAX"]
```

| Technologie | Warum ich sie verwende |
| --- | --- |
| React | Komponenten und interaktive Formulare mit JavaScript. |
| Flask | Eine kleine Python-API mit klaren Routen für Lesen und Speichern. |
| MySQL | Relationale Datenbank mit Fremdschlüsseln, Datentypen und Transaktionen. |
| PyMySQL | Verbindet Python über SQL mit MySQL. |
| Vite | Lokale React-Entwicklung und schneller Build. |
| CSV und Power BI | Standardisierter Export für die weitere Analyse und das Reporting. |
| DAX | Berechnet Kennzahlen im Power-BI-Bericht abhängig von den Filtern. |

## Lokal starten

Voraussetzungen sind Python 3.10+, Node.js 22.12+ (oder 24 LTS), npm und MySQL 8.4. Auf macOS können MySQL und Node.js beispielsweise mit Homebrew installiert werden.

```bash
brew install mysql@8.4 node
brew services start mysql@8.4
export PATH="$(brew --prefix mysql@8.4)/bin:$PATH"
```

### 1. MySQL vorbereiten

Melde dich als lokaler MySQL-Administrator an. Bei einer frischen Homebrew-Installation ohne Root-Passwort genügt `mysql -u root`, sonst verwende `mysql -u root -p`.

```sql
CREATE DATABASE IF NOT EXISTS it_project_management
    CHARACTER SET utf8mb4;

CREATE USER 'portfolio'@'127.0.0.1' IDENTIFIED BY 'DEIN_LOKALES_PASSWORT';
GRANT SELECT, INSERT, UPDATE, CREATE, REFERENCES
    ON it_project_management.* TO 'portfolio'@'127.0.0.1';
```

Wähle ein eigenes Passwort und verwende dasselbe in der Datei `.env`. Passwörter gehören nicht ins Git-Repository.

### 2. Backend einrichten

Öffne das Terminal im Projektordner.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Setze in `.env` die passenden MySQL-Zugangsdaten. Anschließend:

```bash
python database.py
python seed.py
```

`database.py` führt das Schema aus. `seed.py` legt fünf Demo-Projekte und 40 Aufgaben an, sofern noch keine Projekte existieren. Du kannst die Demo-Daten auch später im Menü laden.

**Bestehende Daten übernehmen:** Falls du bereits die frühere lokale Version verwendet hast, führe anstelle von `python seed.py` den folgenden Befehl aus, solange alle MySQL-Tabellen leer sind.

```bash
python migrate_legacy.py /Pfad/zur/alten/data/projects.db
```

Der einmalige Import lässt die alte Datei bestehen und übernimmt die vier Tabellen mit ihren IDs und Beziehungen.

### 3. Frontend erstellen und Anwendung starten

```bash
cd frontend
npm ci
npm run build
cd ..
python app.py
```

Öffne [http://localhost:5001](http://localhost:5001). Flask stellt das gebaute React-Frontend und die API unter derselben Adresse bereit. Zum erneuten Start genügen die aktivierte Python-Umgebung, ein laufender MySQL-Server und `python app.py`.

Wenn du am React-Code arbeitest, läuft `python app.py` in einem Terminal und `cd frontend && npm run dev` in einem zweiten. Öffne dann die von Vite angezeigte Adresse.

## Datenmodell

```mermaid
erDiagram
    PROJECTS ||--o{ TASKS : contains
    EMPLOYEES ||--o{ TASKS : handles
    PROJECTS ||--o{ EXPENSES : incurs
```

Jede Aufgabe und jede Ausgabe gehört genau zu einem Projekt. Eine Aufgabe hat außerdem einen verantwortlichen Mitarbeitenden. Geldbeträge werden als ganze Cent gespeichert, damit bei Berechnungen keine Rundungsfehler entstehen.

## Wie die Teile zusammenarbeiten

Wenn ein Benutzer eine Aufgabe bearbeitet, sendet React einen PUT-Request mit den neuen Werten an Flask. Das Backend prüft die Eingaben und führt ein parametrisiertes SQL-UPDATE aus. Danach lädt React die aktuellen Daten erneut und berechnet die Kennzahlen aus Aufgaben und Kosten.

| Route | Zweck |
| --- | --- |
| GET /api/data | Projekte, Aufgaben, Mitarbeitende und Kosten laden |
| POST /api/projects | Projekt erstellen |
| PUT /api/projects/:id | Projekt bearbeiten |
| POST /api/tasks | Aufgabe erstellen |
| PUT /api/tasks/:id | Aufgabe aktualisieren |
| POST /api/employees | Mitarbeitenden hinzufügen |
| POST /api/expenses | Kosten erfassen |
| POST /api/demo | Demo-Daten einfügen |
| GET /api/export | CSV-Dateien als ZIP herunterladen |

Der Projektfortschritt ist der Anteil erledigter Aufgaben an allen Aufgaben. Als überfällig gilt eine noch nicht erledigte Aufgabe, deren Frist vor dem heutigen Datum liegt. Das Restbudget entspricht dem geplanten Budget abzüglich der erfassten Kosten.

## Reporting mit Power BI

1. Im Menü **Power BI Export** die CSV-Dateien herunterladen und entpacken.
2. In Power BI Desktop unter Windows jeweils die vier CSV-Dateien importieren (UTF-8, Semikolon als Trennzeichen).
3. Abfragen `projects`, `tasks`, `employees` und `expenses` nennen. IDs und `milestone` als ganze Zahlen, Datumsfelder als Datum, EUR-Beträge und Stunden als Dezimalzahlen einstellen. Dezimalwerte im Export verwenden einen Punkt.
4. Folgende 1:n-Beziehungen mit einfacher Filterrichtung anlegen:

   - `projects[id]` → `tasks[project_id]`
   - `projects[id]` → `expenses[project_id]`
   - `employees[id]` → `tasks[employee_id]`

5. Die Measures aus [PowerBI.dax](PowerBI.dax) als einzelne DAX-Kennzahlen einfügen. Fortschritt und Budgetverbrauch als Prozent formatieren.

Beispiel für einen Bericht:

- **Übersicht:** Projektanzahl, Fortschritt, fällige Aufgaben sowie Filter nach Standort und Projekt.
- **Aufgaben:** Meilensteine, Status, Verantwortlichkeiten und Stunden.
- **Budget:** geplante und gebuchte Kosten, Restbudget und Kostenarten.

Mit einem neuen Export können die CSV-Dateien ersetzt und der Bericht aktualisiert werden. Das Projekt enthält den Export und die DAX-Kennzahlen. Der Power-BI-Bericht entsteht separat in Power BI Desktop.

## Projektstruktur

```text
it-project-management/
├── app.py                 # Flask-Routen und CSV-Export
├── database.py            # MySQL-Verbindung
├── schema.sql             # Tabellen und Beziehungen
├── seed.py                # Fiktive Demo-Daten
├── migrate_legacy.py       # Optionaler einmaliger Datenimport
├── PowerBI.dax            # Kennzahlen für den Power-BI-Bericht
├── requirements.txt
└── frontend/
    ├── package.json
    └── src/
        ├── App.jsx        # Navigation und API-Aufrufe
        ├── Dashboard.jsx  # Filter, Kennzahlen und Diagramme
        ├── Management.jsx # Formulare und Tabellen
        ├── main.jsx
        └── style.css
```

## Demo im Vorstellungsgespräch

Ich würde zunächst das Dashboard öffnen und kurz erklären, welche Daten es anzeigt. Anschließend ändere ich eine offene Aufgabe auf „Erledigt“ und zeige, wie sich der Fortschritt verändert. Zum Schluss erfasse ich eine Ausgabe, erkläre die Berechnung des Restbudgets und exportiere die Daten für Power BI.

Die Demo startet mit 5 Projekten, 40 Aufgaben, 65 % Fortschritt, einem Gesamtbudget von 108.000 EUR und Istkosten von 84.400 EUR. Damit lassen sich die Kennzahlen gut überprüfen.

Die Anwendung ist für eine lokale Portfolio-Demo gedacht.
