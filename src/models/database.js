const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../database/app.db');

// Ensure database directory exists
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// =====================================================
// Users & Authentication
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin', 'manager', 'viewer')),
    is_active INTEGER DEFAULT 1,
    email_verified INTEGER DEFAULT 0,
    verification_token TEXT,
    verification_expires DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Add email verification columns if not exist
try {
  db.exec(`ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0`);
} catch (e) { /* Column already exists */ }
try {
  db.exec(`ALTER TABLE users ADD COLUMN verification_token TEXT`);
} catch (e) { /* Column already exists */ }
try {
  db.exec(`ALTER TABLE users ADD COLUMN verification_expires DATETIME`);
} catch (e) { /* Column already exists */ }

db.exec(`
  CREATE TABLE IF NOT EXISTS project_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    permission_type TEXT NOT NULL CHECK(permission_type IN ('edit', 'view')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    UNIQUE(user_id, project_id)
  )
`);

// Add created_by column to projects table if not exists
try {
  db.exec(`ALTER TABLE projects ADD COLUMN created_by INTEGER REFERENCES users(id)`);
} catch (e) {
  // Column already exists
}

// =====================================================
// Categories & Subcategories
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS subcategories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
    UNIQUE(category_id, name)
  )
`);

// =====================================================
// Owners (담당자 유형)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS owners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'preset' CHECK(type IN ('preset', 'custom')),
    color TEXT DEFAULT '#6c757d',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Insert default owners if not exist
const defaultOwners = [
  { name: 'Customer', color: '#e74c3c' },
  { name: 'TAM', color: '#3498db' },
  { name: 'CIS', color: '#27ae60' }
];
const insertOwner = db.prepare('INSERT OR IGNORE INTO owners (name, type, color) VALUES (?, ?, ?)');
for (const owner of defaultOwners) {
  insertOwner.run(owner.name, 'preset', owner.color);
}

// =====================================================
// Task Groups (태스크 그룹)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS task_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subcategory_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    color TEXT DEFAULT '#6c757d',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE
  )
`);

// =====================================================
// Task Templates (정의된 tasklist per subcategory)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS task_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subcategory_id INTEGER NOT NULL,
    group_id INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    default_duration_days INTEGER DEFAULT 7,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subcategory_id) REFERENCES subcategories(id) ON DELETE CASCADE,
    FOREIGN KEY (group_id) REFERENCES task_groups(id) ON DELETE SET NULL
  )
`);

// =====================================================
// Task Template Owners (Many-to-Many)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS task_template_owners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_template_id INTEGER NOT NULL,
    owner_id INTEGER NOT NULL,
    FOREIGN KEY (task_template_id) REFERENCES task_templates(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
    UNIQUE(task_template_id, owner_id)
  )
`);

// =====================================================
// Task Template Dependencies
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS task_template_dependencies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_template_id INTEGER NOT NULL,
    depends_on_template_id INTEGER NOT NULL,
    FOREIGN KEY (task_template_id) REFERENCES task_templates(id) ON DELETE CASCADE,
    FOREIGN KEY (depends_on_template_id) REFERENCES task_templates(id) ON DELETE CASCADE,
    UNIQUE(task_template_id, depends_on_template_id),
    CHECK(task_template_id != depends_on_template_id)
  )
`);

// =====================================================
// Affiliations (소속 유형)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS affiliations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'preset' CHECK(type IN ('preset', 'custom')),
    color TEXT DEFAULT '#6c757d',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Insert default affiliations if not exist
const defaultAffiliations = [
  { name: 'CIS', color: '#27ae60' },
  { name: 'PD', color: '#9b59b6' },
  { name: 'TAM', color: '#3498db' },
  { name: 'Customer', color: '#e74c3c' }
];
const insertAffiliation = db.prepare('INSERT OR IGNORE INTO affiliations (name, type, color) VALUES (?, ?, ?)');
for (const aff of defaultAffiliations) {
  insertAffiliation.run(aff.name, 'preset', aff.color);
}

// =====================================================
// Projects
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_number TEXT,
    subcategory_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    customer_name TEXT,
    customer_code TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed', 'on_hold', 'cancelled')),
    start_date DATE,
    target_end_date DATE,
    actual_end_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (subcategory_id) REFERENCES subcategories(id)
  )
`);

// =====================================================
// Project Members (프로젝트 담당자)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS project_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    affiliation_id INTEGER,
    role TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (affiliation_id) REFERENCES affiliations(id) ON DELETE SET NULL
  )
`);

// =====================================================
// Project Task Groups (프로젝트 내 태스크 그룹 인스턴스)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS project_task_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    template_group_id INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    color TEXT DEFAULT '#6c757d',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (template_group_id) REFERENCES task_groups(id) ON DELETE SET NULL
  )
`);

// =====================================================
// Project Tasks (실제 프로젝트의 task 인스턴스)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS project_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    template_id INTEGER,
    group_id INTEGER,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed', 'skipped')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    planned_start_date DATE,
    planned_end_date DATE,
    actual_start_date DATE,
    actual_end_date DATE,
    assigned_to TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (template_id) REFERENCES task_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (group_id) REFERENCES project_task_groups(id) ON DELETE SET NULL
  )
`);

// =====================================================
// Project Task Owners (Many-to-Many)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS project_task_owners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_task_id INTEGER NOT NULL,
    owner_id INTEGER NOT NULL,
    FOREIGN KEY (project_task_id) REFERENCES project_tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
    UNIQUE(project_task_id, owner_id)
  )
`);

// =====================================================
// Project Task Dependencies (Many-to-Many)
// =====================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS project_task_dependencies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_task_id INTEGER NOT NULL,
    depends_on_task_id INTEGER NOT NULL,
    FOREIGN KEY (project_task_id) REFERENCES project_tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (depends_on_task_id) REFERENCES project_tasks(id) ON DELETE CASCADE,
    UNIQUE(project_task_id, depends_on_task_id)
  )
`);

// =====================================================
// Triggers for updated_at
// =====================================================
db.exec(`
  CREATE TRIGGER IF NOT EXISTS projects_updated_at
  AFTER UPDATE ON projects
  BEGIN
    UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END
`);

db.exec(`
  CREATE TRIGGER IF NOT EXISTS project_tasks_updated_at
  AFTER UPDATE ON project_tasks
  BEGIN
    UPDATE project_tasks SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END
`);

// =====================================================
// Views for convenience
// =====================================================

// 프로젝트별 진행률 및 지연 여부를 계산하는 뷰
db.exec(`
  CREATE VIEW IF NOT EXISTS v_project_progress AS
  SELECT
    p.id AS project_id,
    p.name AS project_name,
    p.status AS project_status,
    p.start_date,
    p.target_end_date,
    c.name AS category_name,
    sc.name AS subcategory_name,
    COUNT(pt.id) AS total_tasks,
    SUM(CASE WHEN pt.status = 'completed' THEN 1 ELSE 0 END) AS completed_tasks,
    SUM(CASE WHEN pt.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_tasks,
    ROUND(
      CAST(SUM(CASE WHEN pt.status = 'completed' THEN 1 ELSE 0 END) AS FLOAT) /
      NULLIF(COUNT(pt.id), 0) * 100,
      1
    ) AS progress_percent,
    CASE
      WHEN p.status = 'completed' THEN 0
      WHEN p.target_end_date < DATE('now') AND p.status = 'active' THEN 1
      ELSE 0
    END AS is_project_delayed,
    (
      SELECT COUNT(*) FROM project_tasks pt2
      WHERE pt2.project_id = p.id
        AND pt2.status != 'completed'
        AND pt2.status != 'skipped'
        AND pt2.planned_end_date < DATE('now')
    ) AS delayed_tasks_count
  FROM projects p
  LEFT JOIN subcategories sc ON p.subcategory_id = sc.id
  LEFT JOIN categories c ON sc.category_id = c.id
  LEFT JOIN project_tasks pt ON p.id = pt.project_id
  GROUP BY p.id
`);

// 현재 진행 중인 task를 보여주는 뷰
db.exec(`
  CREATE VIEW IF NOT EXISTS v_current_tasks AS
  SELECT
    pt.*,
    p.name AS project_name,
    CASE
      WHEN pt.status != 'completed' AND pt.status != 'skipped' AND pt.planned_end_date < DATE('now')
      THEN 1
      ELSE 0
    END AS is_delayed,
    JULIANDAY(pt.planned_end_date) - JULIANDAY(DATE('now')) AS days_remaining
  FROM project_tasks pt
  JOIN projects p ON pt.project_id = p.id
  WHERE p.status = 'active'
  ORDER BY pt.planned_end_date ASC
`);

module.exports = db;
