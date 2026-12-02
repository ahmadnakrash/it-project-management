-- Tables for the local MySQL 8.4 portfolio database.
CREATE TABLE IF NOT EXISTS projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    department VARCHAR(100) NOT NULL,
    location VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    budget_cents BIGINT NOT NULL CHECK (budget_cents >= 0),
    status ENUM('Geplant', 'Im Plan', 'Gefährdet', 'Verzögert', 'Abgeschlossen')
        NOT NULL DEFAULT 'Geplant',
    CHECK (end_date >= start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    department VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    employee_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    deadline DATE NOT NULL,
    priority ENUM('Niedrig', 'Mittel', 'Hoch') NOT NULL,
    status ENUM('Offen', 'In Arbeit', 'Erledigt') NOT NULL DEFAULT 'Offen',
    milestone BOOLEAN NOT NULL DEFAULT FALSE CHECK (milestone IN (0, 1)),
    planned_hours DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (planned_hours >= 0),
    actual_hours DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (actual_hours >= 0),
    FOREIGN KEY (project_id) REFERENCES projects(id),
    FOREIGN KEY (employee_id) REFERENCES employees(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    category VARCHAR(100) NOT NULL,
    amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
    expense_date DATE NOT NULL,
    FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
