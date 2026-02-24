const express = require('express');
const router = express.Router();
const db = require('../models/database');
const XLSX = require('xlsx');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

// =====================================================
// Permission Check Helpers
// =====================================================
function getUserFromSession(req) {
  return req.session ? req.session.user : null;
}

function canEditProject(req, projectId) {
  const user = getUserFromSession(req);
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'viewer') return false;

  // Manager can edit if they created the project or have edit permission
  const project = db.prepare('SELECT created_by FROM projects WHERE id = ?').get(projectId);
  if (project && project.created_by === user.id) return true;

  const permission = db.prepare(`
    SELECT * FROM project_permissions
    WHERE user_id = ? AND project_id = ? AND permission_type = 'edit'
  `).get(user.id, projectId);

  return !!permission;
}

function canViewProject(req, projectId) {
  const user = getUserFromSession(req);
  if (!user) return false;
  if (user.role === 'admin') return true;

  // Manager can view any project they created or have any permission for
  const project = db.prepare('SELECT created_by FROM projects WHERE id = ?').get(projectId);
  if (project && project.created_by === user.id) return true;

  const permission = db.prepare(`
    SELECT * FROM project_permissions
    WHERE user_id = ? AND project_id = ?
  `).get(user.id, projectId);

  return !!permission;
}

// =====================================================
// Working Day Utilities (주말 제외)
// =====================================================
function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
}

function getNextWorkingDay(date) {
  const result = new Date(date);
  while (isWeekend(result)) {
    result.setDate(result.getDate() + 1);
  }
  return result;
}

function addWorkingDays(startDate, days) {
  const result = new Date(startDate);
  let addedDays = 0;
  while (addedDays < days) {
    result.setDate(result.getDate() + 1);
    if (!isWeekend(result)) {
      addedDays++;
    }
  }
  return result;
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

// =====================================================
// Categories
// =====================================================
router.get('/categories', (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT c.*, COUNT(sc.id) as subcategory_count
      FROM categories c
      LEFT JOIN subcategories sc ON c.id = sc.category_id
      GROUP BY c.id
      ORDER BY c.name
    `).all();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/categories/:id', (req, res) => {
  try {
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    const subcategories = db.prepare('SELECT * FROM subcategories WHERE category_id = ?').all(req.params.id);
    res.json({ ...category, subcategories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/categories', (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const stmt = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
    const result = stmt.run(name, description || null);
    const newCategory = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(newCategory);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/categories/:id', (req, res) => {
  try {
    const { name, description } = req.body;
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    db.prepare('UPDATE categories SET name = ?, description = ? WHERE id = ?')
      .run(name || category.name, description !== undefined ? description : category.description, req.params.id);
    res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/categories/:id', (req, res) => {
  try {
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Subcategories
// =====================================================
router.get('/subcategories', (req, res) => {
  try {
    const { category_id } = req.query;
    let query = `
      SELECT sc.*, c.name as category_name,
        (SELECT COUNT(*) FROM task_templates tt WHERE tt.subcategory_id = sc.id) as template_count
      FROM subcategories sc
      JOIN categories c ON sc.category_id = c.id
    `;
    const params = [];
    if (category_id) {
      query += ' WHERE sc.category_id = ?';
      params.push(category_id);
    }
    query += ' ORDER BY c.name, sc.name';
    res.json(db.prepare(query).all(...params));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/subcategories/:id', (req, res) => {
  try {
    const subcategory = db.prepare(`
      SELECT sc.*, c.name as category_name
      FROM subcategories sc
      JOIN categories c ON sc.category_id = c.id
      WHERE sc.id = ?
    `).get(req.params.id);
    if (!subcategory) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }
    const templates = db.prepare(
      'SELECT * FROM task_templates WHERE subcategory_id = ? ORDER BY sort_order'
    ).all(req.params.id);
    res.json({ ...subcategory, task_templates: templates });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/subcategories', (req, res) => {
  try {
    const { category_id, name, description } = req.body;
    if (!category_id || !name) {
      return res.status(400).json({ error: 'category_id and name are required' });
    }
    const stmt = db.prepare('INSERT INTO subcategories (category_id, name, description) VALUES (?, ?, ?)');
    const result = stmt.run(category_id, name, description || null);
    res.status(201).json(db.prepare('SELECT * FROM subcategories WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/subcategories/:id', (req, res) => {
  try {
    const { category_id, name, description } = req.body;
    const subcategory = db.prepare('SELECT * FROM subcategories WHERE id = ?').get(req.params.id);
    if (!subcategory) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }
    db.prepare('UPDATE subcategories SET category_id = ?, name = ?, description = ? WHERE id = ?')
      .run(
        category_id || subcategory.category_id,
        name || subcategory.name,
        description !== undefined ? description : subcategory.description,
        req.params.id
      );
    res.json(db.prepare('SELECT * FROM subcategories WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/subcategories/:id', (req, res) => {
  try {
    const subcategory = db.prepare('SELECT * FROM subcategories WHERE id = ?').get(req.params.id);
    if (!subcategory) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }
    db.prepare('DELETE FROM subcategories WHERE id = ?').run(req.params.id);
    res.json({ message: 'Subcategory deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Owners
// =====================================================
router.get('/owners', (req, res) => {
  try {
    const owners = db.prepare('SELECT * FROM owners ORDER BY type, name').all();
    res.json(owners);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/owners', (req, res) => {
  try {
    const { name, color } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const stmt = db.prepare('INSERT INTO owners (name, type, color) VALUES (?, ?, ?)');
    const result = stmt.run(name, 'custom', color || '#6c757d');
    res.status(201).json(db.prepare('SELECT * FROM owners WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    if (error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ error: 'Owner name already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

router.put('/owners/:id', (req, res) => {
  try {
    const owner = db.prepare('SELECT * FROM owners WHERE id = ?').get(req.params.id);
    if (!owner) {
      return res.status(404).json({ error: 'Owner not found' });
    }
    const { name, color } = req.body;
    db.prepare('UPDATE owners SET name = ?, color = ? WHERE id = ?')
      .run(name || owner.name, color || owner.color, req.params.id);
    res.json(db.prepare('SELECT * FROM owners WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/owners/:id', (req, res) => {
  try {
    const owner = db.prepare('SELECT * FROM owners WHERE id = ?').get(req.params.id);
    if (!owner) {
      return res.status(404).json({ error: 'Owner not found' });
    }
    if (owner.type === 'preset') {
      return res.status(400).json({ error: 'Cannot delete preset owners' });
    }
    db.prepare('DELETE FROM owners WHERE id = ?').run(req.params.id);
    res.json({ message: 'Owner deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Task Groups
// =====================================================
router.get('/task-groups', (req, res) => {
  try {
    const { subcategory_id } = req.query;
    let query = `
      SELECT tg.*,
        (SELECT COUNT(*) FROM task_templates tt WHERE tt.group_id = tg.id) as task_count
      FROM task_groups tg
    `;
    const params = [];
    if (subcategory_id) {
      query += ' WHERE tg.subcategory_id = ?';
      params.push(subcategory_id);
    }
    query += ' ORDER BY tg.sort_order, tg.name';
    res.json(db.prepare(query).all(...params));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/task-groups', (req, res) => {
  try {
    const { subcategory_id, name, description, color, sort_order } = req.body;
    if (!subcategory_id || !name) {
      return res.status(400).json({ error: 'subcategory_id and name are required' });
    }
    const stmt = db.prepare(`
      INSERT INTO task_groups (subcategory_id, name, description, color, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(subcategory_id, name, description || null, color || '#6c757d', sort_order || 0);
    res.status(201).json(db.prepare('SELECT * FROM task_groups WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/task-groups/:id', (req, res) => {
  try {
    const group = db.prepare('SELECT * FROM task_groups WHERE id = ?').get(req.params.id);
    if (!group) {
      return res.status(404).json({ error: 'Task group not found' });
    }
    const { name, description, color, sort_order } = req.body;
    db.prepare(`
      UPDATE task_groups SET name = ?, description = ?, color = ?, sort_order = ? WHERE id = ?
    `).run(
      name || group.name,
      description !== undefined ? description : group.description,
      color || group.color,
      sort_order ?? group.sort_order,
      req.params.id
    );
    res.json(db.prepare('SELECT * FROM task_groups WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/task-groups/:id', (req, res) => {
  try {
    const group = db.prepare('SELECT * FROM task_groups WHERE id = ?').get(req.params.id);
    if (!group) {
      return res.status(404).json({ error: 'Task group not found' });
    }
    db.prepare('DELETE FROM task_groups WHERE id = ?').run(req.params.id);
    res.json({ message: 'Task group deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Task Templates
// =====================================================
// Helper function to get task template with owners and dependencies
function getTaskTemplateWithDetails(templateId) {
  const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(templateId);
  if (!template) return null;

  template.owners = db.prepare(`
    SELECT o.* FROM owners o
    JOIN task_template_owners tto ON o.id = tto.owner_id
    WHERE tto.task_template_id = ?
  `).all(templateId);

  template.dependencies = db.prepare(`
    SELECT tt.id, tt.name, tt.sort_order FROM task_templates tt
    JOIN task_template_dependencies ttd ON tt.id = ttd.depends_on_template_id
    WHERE ttd.task_template_id = ?
  `).all(templateId);

  return template;
}

router.get('/task-templates', (req, res) => {
  try {
    const { subcategory_id } = req.query;
    let query = `
      SELECT tt.*, sc.name as subcategory_name, tg.name as group_name, tg.color as group_color
      FROM task_templates tt
      JOIN subcategories sc ON tt.subcategory_id = sc.id
      LEFT JOIN task_groups tg ON tt.group_id = tg.id
    `;
    const params = [];
    if (subcategory_id) {
      query += ' WHERE tt.subcategory_id = ?';
      params.push(subcategory_id);
    }
    query += ' ORDER BY COALESCE(tg.sort_order, 999), tt.sort_order';

    const templates = db.prepare(query).all(...params);

    // Add owners and dependencies to each template
    for (const template of templates) {
      template.owners = db.prepare(`
        SELECT o.* FROM owners o
        JOIN task_template_owners tto ON o.id = tto.owner_id
        WHERE tto.task_template_id = ?
      `).all(template.id);

      template.dependencies = db.prepare(`
        SELECT tt.id, tt.name, tt.sort_order FROM task_templates tt
        JOIN task_template_dependencies ttd ON tt.id = ttd.depends_on_template_id
        WHERE ttd.task_template_id = ?
      `).all(template.id);
    }

    res.json(templates);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/task-templates', (req, res) => {
  try {
    const { subcategory_id, group_id, name, description, default_duration_days, sort_order, owner_ids, dependency_ids } = req.body;
    if (!subcategory_id || !name) {
      return res.status(400).json({ error: 'subcategory_id and name are required' });
    }

    const insertTemplate = db.transaction(() => {
      const stmt = db.prepare(`
        INSERT INTO task_templates (subcategory_id, group_id, name, description, default_duration_days, sort_order)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(subcategory_id, group_id || null, name, description || null, default_duration_days || 7, sort_order || 0);
      const templateId = result.lastInsertRowid;

      // Add owners
      if (owner_ids && Array.isArray(owner_ids)) {
        const ownerStmt = db.prepare('INSERT INTO task_template_owners (task_template_id, owner_id) VALUES (?, ?)');
        for (const ownerId of owner_ids) {
          ownerStmt.run(templateId, ownerId);
        }
      }

      // Add dependencies
      if (dependency_ids && Array.isArray(dependency_ids)) {
        const depStmt = db.prepare('INSERT INTO task_template_dependencies (task_template_id, depends_on_template_id) VALUES (?, ?)');
        for (const depId of dependency_ids) {
          depStmt.run(templateId, depId);
        }
      }

      return templateId;
    });

    const templateId = insertTemplate();
    res.status(201).json(getTaskTemplateWithDetails(templateId));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/task-templates/bulk', (req, res) => {
  try {
    const { subcategory_id, templates } = req.body;
    if (!subcategory_id || !templates || !Array.isArray(templates)) {
      return res.status(400).json({ error: 'subcategory_id and templates array are required' });
    }
    const insert = db.prepare(`
      INSERT INTO task_templates (subcategory_id, name, description, default_duration_days, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertMany = db.transaction((templates) => {
      for (const [index, t] of templates.entries()) {
        insert.run(subcategory_id, t.name, t.description || null, t.default_duration_days || 7, t.sort_order ?? index);
      }
    });
    insertMany(templates);
    res.status(201).json(db.prepare('SELECT * FROM task_templates WHERE subcategory_id = ? ORDER BY sort_order').all(subcategory_id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/task-templates/:id', (req, res) => {
  try {
    const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Task template not found' });
    }
    const { group_id, name, description, default_duration_days, sort_order, owner_ids, dependency_ids } = req.body;

    const updateTemplate = db.transaction(() => {
      db.prepare(`
        UPDATE task_templates SET group_id = ?, name = ?, description = ?, default_duration_days = ?, sort_order = ? WHERE id = ?
      `).run(
        group_id !== undefined ? group_id : template.group_id,
        name || template.name,
        description !== undefined ? description : template.description,
        default_duration_days ?? template.default_duration_days,
        sort_order ?? template.sort_order,
        req.params.id
      );

      // Update owners if provided
      if (owner_ids !== undefined) {
        db.prepare('DELETE FROM task_template_owners WHERE task_template_id = ?').run(req.params.id);
        if (Array.isArray(owner_ids)) {
          const ownerStmt = db.prepare('INSERT INTO task_template_owners (task_template_id, owner_id) VALUES (?, ?)');
          for (const ownerId of owner_ids) {
            ownerStmt.run(req.params.id, ownerId);
          }
        }
      }

      // Update dependencies if provided
      if (dependency_ids !== undefined) {
        db.prepare('DELETE FROM task_template_dependencies WHERE task_template_id = ?').run(req.params.id);
        if (Array.isArray(dependency_ids)) {
          const depStmt = db.prepare('INSERT INTO task_template_dependencies (task_template_id, depends_on_template_id) VALUES (?, ?)');
          for (const depId of dependency_ids) {
            if (depId !== parseInt(req.params.id)) {
              depStmt.run(req.params.id, depId);
            }
          }
        }
      }
    });

    updateTemplate();
    res.json(getTaskTemplateWithDetails(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/task-templates/:id', (req, res) => {
  try {
    const template = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Task template not found' });
    }
    db.prepare('DELETE FROM task_templates WHERE id = ?').run(req.params.id);
    res.json({ message: 'Task template deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Affiliations
// =====================================================
router.get('/affiliations', (req, res) => {
  try {
    const affiliations = db.prepare('SELECT * FROM affiliations ORDER BY type, name').all();
    res.json(affiliations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/affiliations', (req, res) => {
  try {
    const { name, color } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const stmt = db.prepare('INSERT INTO affiliations (name, type, color) VALUES (?, ?, ?)');
    const result = stmt.run(name, 'custom', color || '#6c757d');
    res.status(201).json(db.prepare('SELECT * FROM affiliations WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    if (error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ error: 'Affiliation name already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

router.delete('/affiliations/:id', (req, res) => {
  try {
    const affiliation = db.prepare('SELECT * FROM affiliations WHERE id = ?').get(req.params.id);
    if (!affiliation) {
      return res.status(404).json({ error: 'Affiliation not found' });
    }
    if (affiliation.type === 'preset') {
      return res.status(400).json({ error: 'Cannot delete preset affiliations' });
    }
    db.prepare('DELETE FROM affiliations WHERE id = ?').run(req.params.id);
    res.json({ message: 'Affiliation deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Projects
// =====================================================
router.get('/projects', (req, res) => {
  try {
    const user = getUserFromSession(req);
    const { status, subcategory_id } = req.query;
    let query = 'SELECT * FROM v_project_progress WHERE 1=1';
    const params = [];

    // Filter by user permissions (admin sees all, others see their projects)
    if (user && user.role !== 'admin') {
      query += ` AND (
        (SELECT created_by FROM projects WHERE id = project_id) = ?
        OR project_id IN (SELECT project_id FROM project_permissions WHERE user_id = ?)
      )`;
      params.push(user.id, user.id);
    }

    if (status) {
      query += ' AND project_status = ?';
      params.push(status);
    }
    if (subcategory_id) {
      query += ' AND (SELECT subcategory_id FROM projects WHERE id = project_id) = ?';
      params.push(subcategory_id);
    }
    query += ' ORDER BY is_project_delayed DESC, progress_percent ASC';
    res.json(db.prepare(query).all(...params));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/projects/:id', (req, res) => {
  try {
    const project = db.prepare(`
      SELECT p.*, sc.name as subcategory_name, c.name as category_name
      FROM projects p
      JOIN subcategories sc ON p.subcategory_id = sc.id
      JOIN categories c ON sc.category_id = c.id
      WHERE p.id = ?
    `).get(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Get project members
    const members = db.prepare(`
      SELECT pm.*, a.name as affiliation_name, a.color as affiliation_color
      FROM project_members pm
      LEFT JOIN affiliations a ON pm.affiliation_id = a.id
      WHERE pm.project_id = ?
      ORDER BY pm.id
    `).all(req.params.id);

    // Get project task groups
    const taskGroups = db.prepare(`
      SELECT * FROM project_task_groups
      WHERE project_id = ?
      ORDER BY sort_order
    `).all(req.params.id);

    // Get tasks with group info and owners
    const tasks = db.prepare(`
      SELECT pt.*, ptg.name as group_name, ptg.color as group_color,
        CASE
          WHEN pt.status NOT IN ('completed', 'skipped') AND pt.planned_end_date < DATE('now')
          THEN 1 ELSE 0
        END AS is_delayed,
        JULIANDAY(pt.planned_end_date) - JULIANDAY(DATE('now')) AS days_remaining
      FROM project_tasks pt
      LEFT JOIN project_task_groups ptg ON pt.group_id = ptg.id
      WHERE pt.project_id = ?
      ORDER BY COALESCE(ptg.sort_order, 999), pt.sort_order
    `).all(req.params.id);

    // Add owners and dependencies to each task
    for (const task of tasks) {
      task.owners = db.prepare(`
        SELECT o.* FROM owners o
        JOIN project_task_owners pto ON o.id = pto.owner_id
        WHERE pto.project_task_id = ?
      `).all(task.id);

      // Tasks this task depends on (predecessors)
      task.dependencies = db.prepare(`
        SELECT pt.id, pt.name FROM project_tasks pt
        JOIN project_task_dependencies ptd ON pt.id = ptd.depends_on_task_id
        WHERE ptd.project_task_id = ?
      `).all(task.id);

      // Tasks that depend on this task (successors)
      task.dependents = db.prepare(`
        SELECT pt.id, pt.name FROM project_tasks pt
        JOIN project_task_dependencies ptd ON pt.id = ptd.project_task_id
        WHERE ptd.depends_on_task_id = ?
      `).all(task.id);
    }

    const progress = db.prepare('SELECT * FROM v_project_progress WHERE project_id = ?').get(req.params.id);
    res.json({ ...project, members, taskGroups, tasks, progress });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/projects', (req, res) => {
  try {
    const user = getUserFromSession(req);
    const {
      subcategory_id, name, description, start_date, target_end_date,
      project_number, customer_name, customer_code, members
    } = req.body;
    if (!subcategory_id || !name) {
      return res.status(400).json({ error: 'subcategory_id and name are required' });
    }

    const createProject = db.transaction(() => {
      // Create project with new fields and created_by
      const projectStmt = db.prepare(`
        INSERT INTO projects (subcategory_id, name, description, start_date, target_end_date, project_number, customer_name, customer_code, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const result = projectStmt.run(
        subcategory_id,
        name,
        description || null,
        start_date || new Date().toISOString().split('T')[0],
        target_end_date || null,
        project_number || null,
        customer_name || null,
        customer_code || null,
        user ? user.id : null
      );
      const projectId = result.lastInsertRowid;

      // Add project members
      if (members && Array.isArray(members)) {
        const memberStmt = db.prepare(`
          INSERT INTO project_members (project_id, name, email, affiliation_id, role)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const member of members) {
          if (member.name) {
            memberStmt.run(projectId, member.name, member.email || null, member.affiliation_id || null, member.role || null);
          }
        }
      }

      // Get task groups for this subcategory
      const templateGroups = db.prepare(
        'SELECT * FROM task_groups WHERE subcategory_id = ? ORDER BY sort_order'
      ).all(subcategory_id);

      // Create project task groups
      const groupMapping = {}; // template_group_id -> project_group_id
      const groupStmt = db.prepare(`
        INSERT INTO project_task_groups (project_id, template_group_id, name, description, color, sort_order)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const tg of templateGroups) {
        const groupResult = groupStmt.run(projectId, tg.id, tg.name, tg.description, tg.color, tg.sort_order);
        groupMapping[tg.id] = groupResult.lastInsertRowid;
      }

      // Auto-generate tasks from templates
      const templates = db.prepare(`
        SELECT tt.*, tg.sort_order as group_sort_order
        FROM task_templates tt
        LEFT JOIN task_groups tg ON tt.group_id = tg.id
        WHERE tt.subcategory_id = ?
        ORDER BY COALESCE(tg.sort_order, 999), tt.sort_order
      `).all(subcategory_id);

      if (templates.length > 0) {
        const taskStmt = db.prepare(`
          INSERT INTO project_tasks (project_id, template_id, group_id, name, description, sort_order, planned_start_date, planned_end_date)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        const ownerStmt = db.prepare(`
          INSERT INTO project_task_owners (project_task_id, owner_id) VALUES (?, ?)
        `);
        const depStmt = db.prepare(`
          INSERT INTO project_task_dependencies (project_task_id, depends_on_task_id) VALUES (?, ?)
        `);

        // Start on a working day
        let currentDate = getNextWorkingDay(new Date(start_date || new Date()));

        // Map template_id -> project_task_id for dependency copying
        const templateToTaskMap = {};

        for (const template of templates) {
          // Task starts on currentDate (already a working day)
          const plannedStart = formatDate(currentDate);

          // Task ends after (duration - 1) working days from start
          // e.g., duration=1 means same day, duration=5 means 5 working days
          const endDate = template.default_duration_days > 1
            ? addWorkingDays(currentDate, template.default_duration_days - 1)
            : new Date(currentDate);
          const plannedEnd = formatDate(endDate);

          const projectGroupId = template.group_id ? groupMapping[template.group_id] : null;
          const taskResult = taskStmt.run(
            projectId, template.id, projectGroupId, template.name, template.description,
            template.sort_order, plannedStart, plannedEnd
          );
          const taskId = taskResult.lastInsertRowid;
          templateToTaskMap[template.id] = taskId;

          // Copy owners from template
          const templateOwners = db.prepare(`
            SELECT owner_id FROM task_template_owners WHERE task_template_id = ?
          `).all(template.id);
          for (const to of templateOwners) {
            ownerStmt.run(taskId, to.owner_id);
          }

          // Next task starts on the next working day after this task ends
          currentDate = new Date(endDate);
          currentDate.setDate(currentDate.getDate() + 1);
          currentDate = getNextWorkingDay(currentDate);
        }

        // Copy dependencies from templates to project tasks
        for (const template of templates) {
          const taskId = templateToTaskMap[template.id];
          const templateDeps = db.prepare(`
            SELECT depends_on_template_id FROM task_template_dependencies WHERE task_template_id = ?
          `).all(template.id);
          for (const dep of templateDeps) {
            const dependsOnTaskId = templateToTaskMap[dep.depends_on_template_id];
            if (dependsOnTaskId) {
              depStmt.run(taskId, dependsOnTaskId);
            }
          }
        }
      }

      return projectId;
    });

    const projectId = createProject();
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    const tasks = db.prepare(`
      SELECT pt.*, ptg.name as group_name, ptg.color as group_color
      FROM project_tasks pt
      LEFT JOIN project_task_groups ptg ON pt.group_id = ptg.id
      WHERE pt.project_id = ?
      ORDER BY COALESCE(ptg.sort_order, 999), pt.sort_order
    `).all(projectId);
    const projectMembers = db.prepare(`
      SELECT pm.*, a.name as affiliation_name
      FROM project_members pm
      LEFT JOIN affiliations a ON pm.affiliation_id = a.id
      WHERE pm.project_id = ?
    `).all(projectId);

    res.status(201).json({ ...project, tasks, members: projectMembers });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/projects/:id', (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    const {
      name, description, status, start_date, target_end_date, actual_end_date,
      project_number, customer_name, customer_code
    } = req.body;
    db.prepare(`
      UPDATE projects SET name = ?, description = ?, status = ?, start_date = ?,
        target_end_date = ?, actual_end_date = ?, project_number = ?, customer_name = ?, customer_code = ?
      WHERE id = ?
    `).run(
      name || project.name,
      description !== undefined ? description : project.description,
      status || project.status,
      start_date || project.start_date,
      target_end_date !== undefined ? target_end_date : project.target_end_date,
      actual_end_date !== undefined ? actual_end_date : project.actual_end_date,
      project_number !== undefined ? project_number : project.project_number,
      customer_name !== undefined ? customer_name : project.customer_name,
      customer_code !== undefined ? customer_code : project.customer_code,
      req.params.id
    );
    res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Project Members
// =====================================================
router.get('/projects/:projectId/members', (req, res) => {
  try {
    const members = db.prepare(`
      SELECT pm.*, a.name as affiliation_name, a.color as affiliation_color
      FROM project_members pm
      LEFT JOIN affiliations a ON pm.affiliation_id = a.id
      WHERE pm.project_id = ?
      ORDER BY pm.id
    `).all(req.params.projectId);
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/projects/:projectId/members', (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    const { name, email, affiliation_id, role } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const stmt = db.prepare(`
      INSERT INTO project_members (project_id, name, email, affiliation_id, role)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(req.params.projectId, name, email || null, affiliation_id || null, role || null);
    const member = db.prepare(`
      SELECT pm.*, a.name as affiliation_name, a.color as affiliation_color
      FROM project_members pm
      LEFT JOIN affiliations a ON pm.affiliation_id = a.id
      WHERE pm.id = ?
    `).get(result.lastInsertRowid);
    res.status(201).json(member);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/project-members/:id', (req, res) => {
  try {
    const member = db.prepare('SELECT * FROM project_members WHERE id = ?').get(req.params.id);
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    const { name, email, affiliation_id, role } = req.body;
    db.prepare(`
      UPDATE project_members SET name = ?, email = ?, affiliation_id = ?, role = ? WHERE id = ?
    `).run(
      name || member.name,
      email !== undefined ? email : member.email,
      affiliation_id !== undefined ? affiliation_id : member.affiliation_id,
      role !== undefined ? role : member.role,
      req.params.id
    );
    const updated = db.prepare(`
      SELECT pm.*, a.name as affiliation_name, a.color as affiliation_color
      FROM project_members pm
      LEFT JOIN affiliations a ON pm.affiliation_id = a.id
      WHERE pm.id = ?
    `).get(req.params.id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/project-members/:id', (req, res) => {
  try {
    const member = db.prepare('SELECT * FROM project_members WHERE id = ?').get(req.params.id);
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    db.prepare('DELETE FROM project_members WHERE id = ?').run(req.params.id);
    res.json({ message: 'Member deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/projects/:id', (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Project Tasks
// =====================================================
router.get('/projects/:projectId/tasks', (req, res) => {
  try {
    const tasks = db.prepare(`
      SELECT pt.*,
        CASE
          WHEN pt.status NOT IN ('completed', 'skipped') AND pt.planned_end_date < DATE('now')
          THEN 1 ELSE 0
        END AS is_delayed,
        JULIANDAY(pt.planned_end_date) - JULIANDAY(DATE('now')) AS days_remaining
      FROM project_tasks pt
      WHERE pt.project_id = ?
      ORDER BY pt.sort_order
    `).all(req.params.projectId);
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/project-tasks/:id', (req, res) => {
  try {
    const task = db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    const { status, planned_start_date, planned_end_date, actual_start_date, actual_end_date, assigned_to, notes } = req.body;

    // Auto-set actual dates based on status change
    let newActualStart = actual_start_date !== undefined ? actual_start_date : task.actual_start_date;
    let newActualEnd = actual_end_date !== undefined ? actual_end_date : task.actual_end_date;

    if (status === 'in_progress' && task.status === 'pending' && !newActualStart) {
      newActualStart = new Date().toISOString().split('T')[0];
    }
    if (status === 'completed' && task.status !== 'completed' && !newActualEnd) {
      newActualEnd = new Date().toISOString().split('T')[0];
    }

    const updateTask = db.transaction(() => {
      db.prepare(`
        UPDATE project_tasks
        SET status = ?, planned_start_date = ?, planned_end_date = ?,
            actual_start_date = ?, actual_end_date = ?, assigned_to = ?, notes = ?
        WHERE id = ?
      `).run(
        status || task.status,
        planned_start_date || task.planned_start_date,
        planned_end_date || task.planned_end_date,
        newActualStart,
        newActualEnd,
        assigned_to !== undefined ? assigned_to : task.assigned_to,
        notes !== undefined ? notes : task.notes,
        req.params.id
      );

      // If actual_end_date is set, update dependent tasks' actual_start_date
      const finalActualEnd = actual_end_date !== undefined ? actual_end_date : newActualEnd;
      if (finalActualEnd) {
        // Find tasks that depend on this task (this task is their dependency)
        const dependentTasks = db.prepare(`
          SELECT pt.* FROM project_tasks pt
          JOIN project_task_dependencies ptd ON pt.id = ptd.project_task_id
          WHERE ptd.depends_on_task_id = ?
        `).all(req.params.id);

        if (dependentTasks.length > 0) {
          // Calculate next working day after completion date
          let nextWorkingDay = new Date(finalActualEnd);
          nextWorkingDay.setDate(nextWorkingDay.getDate() + 1);
          nextWorkingDay = getNextWorkingDay(nextWorkingDay);
          const nextStartDate = formatDate(nextWorkingDay);

          // Update each dependent task's actual_start_date if not already set
          const updateDependent = db.prepare(`
            UPDATE project_tasks
            SET actual_start_date = ?, status = CASE WHEN status = 'pending' THEN 'in_progress' ELSE status END
            WHERE id = ? AND (actual_start_date IS NULL OR actual_start_date = '')
          `);

          for (const depTask of dependentTasks) {
            // Only update if it's not the last task and hasn't started yet
            if (!depTask.actual_start_date) {
              updateDependent.run(nextStartDate, depTask.id);
            }
          }
        }
      }
    });

    updateTask();

    // Return updated task with dependent tasks info
    const updatedTask = db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(req.params.id);
    const updatedDependents = db.prepare(`
      SELECT pt.id, pt.name, pt.actual_start_date FROM project_tasks pt
      JOIN project_task_dependencies ptd ON pt.id = ptd.project_task_id
      WHERE ptd.depends_on_task_id = ?
    `).all(req.params.id);

    res.json({ ...updatedTask, updated_dependents: updatedDependents });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/projects/:projectId/tasks', (req, res) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    const { name, description, sort_order, planned_start_date, planned_end_date, assigned_to } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Task name is required' });
    }
    const maxOrder = db.prepare('SELECT MAX(sort_order) as max FROM project_tasks WHERE project_id = ?').get(req.params.projectId);
    const stmt = db.prepare(`
      INSERT INTO project_tasks (project_id, name, description, sort_order, planned_start_date, planned_end_date, assigned_to)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      req.params.projectId,
      name,
      description || null,
      sort_order ?? ((maxOrder?.max || 0) + 1),
      planned_start_date || null,
      planned_end_date || null,
      assigned_to || null
    );
    res.status(201).json(db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(result.lastInsertRowid));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/project-tasks/:id', (req, res) => {
  try {
    const task = db.prepare('SELECT * FROM project_tasks WHERE id = ?').get(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    db.prepare('DELETE FROM project_tasks WHERE id = ?').run(req.params.id);
    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Dashboard / Summary
// =====================================================
router.get('/dashboard', (req, res) => {
  try {
    const summary = {
      total_projects: db.prepare('SELECT COUNT(*) as count FROM projects').get().count,
      active_projects: db.prepare("SELECT COUNT(*) as count FROM projects WHERE status = 'active'").get().count,
      delayed_projects: db.prepare('SELECT COUNT(*) as count FROM v_project_progress WHERE is_project_delayed = 1').get().count,
      projects_by_status: db.prepare(`
        SELECT status, COUNT(*) as count FROM projects GROUP BY status
      `).all(),
      recent_projects: db.prepare(`
        SELECT * FROM v_project_progress ORDER BY project_id DESC LIMIT 5
      `).all(),
      delayed_tasks: db.prepare(`
        SELECT * FROM v_current_tasks WHERE is_delayed = 1 ORDER BY planned_end_date LIMIT 10
      `).all(),
      upcoming_tasks: db.prepare(`
        SELECT * FROM v_current_tasks
        WHERE is_delayed = 0 AND status = 'pending'
        ORDER BY planned_end_date LIMIT 10
      `).all()
    };
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Template Export (Excel/CSV)
// =====================================================
router.get('/templates/export/:subcategoryId', (req, res) => {
  try {
    const subcategoryId = req.params.subcategoryId;
    const format = req.query.format || 'xlsx'; // xlsx or csv
    const lang = req.query.lang || 'ko';
    const isEn = lang === 'en';

    // Column headers based on language
    const headers = {
      order: isEn ? 'Order' : '순서',
      group: isEn ? 'Group' : '그룹',
      taskName: isEn ? 'Task Name' : '태스크명',
      description: isEn ? 'Description' : '설명',
      duration: isEn ? 'Duration (days)' : '기간(일)',
      owner: isEn ? 'Owner' : '담당자',
      dependencies: isEn ? 'Dependencies' : '선행태스크',
      groupName: isEn ? 'Group Name' : '그룹명',
      color: isEn ? 'Color' : '색상',
      category: isEn ? 'Category' : '카테고리',
      subcategory: isEn ? 'Subcategory' : '서브카테고리',
      exportDate: isEn ? 'Export Date' : '내보내기 일시'
    };

    const sheetNames = {
      info: isEn ? 'Info' : '정보',
      groups: isEn ? 'Groups' : '그룹',
      templates: isEn ? 'Task Templates' : '태스크템플릿'
    };

    // Get subcategory info
    const subcategory = db.prepare(`
      SELECT sc.*, c.name as category_name
      FROM subcategories sc
      JOIN categories c ON sc.category_id = c.id
      WHERE sc.id = ?
    `).get(subcategoryId);

    if (!subcategory) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }

    // Get task groups
    const groups = db.prepare(`
      SELECT * FROM task_groups WHERE subcategory_id = ? ORDER BY sort_order
    `).all(subcategoryId);

    // Get task templates with owners
    const templates = db.prepare(`
      SELECT tt.*, tg.name as group_name
      FROM task_templates tt
      LEFT JOIN task_groups tg ON tt.group_id = tg.id
      WHERE tt.subcategory_id = ?
      ORDER BY tt.sort_order
    `).all(subcategoryId);

    // Get owners for each template
    const templateOwners = db.prepare(`
      SELECT tto.task_template_id, o.name as owner_name
      FROM task_template_owners tto
      JOIN owners o ON tto.owner_id = o.id
      WHERE tto.task_template_id IN (SELECT id FROM task_templates WHERE subcategory_id = ?)
    `).all(subcategoryId);

    // Group owners by template
    const ownersByTemplate = {};
    templateOwners.forEach(to => {
      if (!ownersByTemplate[to.task_template_id]) {
        ownersByTemplate[to.task_template_id] = [];
      }
      ownersByTemplate[to.task_template_id].push(to.owner_name);
    });

    // Get dependencies
    const dependencies = db.prepare(`
      SELECT ttd.task_template_id, tt.name as depends_on_name
      FROM task_template_dependencies ttd
      JOIN task_templates tt ON ttd.depends_on_template_id = tt.id
      WHERE ttd.task_template_id IN (SELECT id FROM task_templates WHERE subcategory_id = ?)
    `).all(subcategoryId);

    // Group dependencies by template
    const depsByTemplate = {};
    dependencies.forEach(d => {
      if (!depsByTemplate[d.task_template_id]) {
        depsByTemplate[d.task_template_id] = [];
      }
      depsByTemplate[d.task_template_id].push(d.depends_on_name);
    });

    // Build export data with language-aware headers
    const exportData = templates.map((t, index) => {
      const row = {};
      row[headers.order] = index + 1;
      row[headers.group] = t.group_name || '';
      row[headers.taskName] = t.name;
      row[headers.description] = t.description || '';
      row[headers.duration] = t.default_duration_days;
      row[headers.owner] = (ownersByTemplate[t.id] || []).join(', ');
      row[headers.dependencies] = (depsByTemplate[t.id] || []).join(', ');
      return row;
    });

    // Create workbook
    const wb = XLSX.utils.book_new();

    // Add info sheet
    const infoData = [
      [headers.category, subcategory.category_name],
      [headers.subcategory, subcategory.name],
      [headers.description, subcategory.description || ''],
      [headers.exportDate, new Date().toLocaleString(isEn ? 'en-US' : 'ko-KR')]
    ];
    const wsInfo = XLSX.utils.aoa_to_sheet(infoData);
    XLSX.utils.book_append_sheet(wb, wsInfo, sheetNames.info);

    // Add task groups sheet
    if (groups.length > 0) {
      const groupsData = groups.map((g, index) => {
        const row = {};
        row[headers.order] = index + 1;
        row[headers.groupName] = g.name;
        row[headers.description] = g.description || '';
        row[headers.color] = g.color || '#6c757d';
        return row;
      });
      const wsGroups = XLSX.utils.json_to_sheet(groupsData);
      XLSX.utils.book_append_sheet(wb, wsGroups, sheetNames.groups);
    }

    // Add templates sheet
    const wsTemplates = XLSX.utils.json_to_sheet(exportData);

    // Set column widths
    wsTemplates['!cols'] = [
      { wch: 6 },   // Order
      { wch: 15 },  // Group
      { wch: 30 },  // Task Name
      { wch: 40 },  // Description
      { wch: 12 },  // Duration
      { wch: 20 },  // Owner
      { wch: 30 }   // Dependencies
    ];

    XLSX.utils.book_append_sheet(wb, wsTemplates, sheetNames.templates);

    // Generate file
    const filename = `template_${subcategory.category_name}_${subcategory.name}_${new Date().toISOString().split('T')[0]}`;

    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(wsTemplates);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}.csv"`);
      res.send('\uFEFF' + csv); // BOM for Excel UTF-8
    } else {
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}.xlsx"`);
      res.send(buffer);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Template Import (Excel/CSV)
// =====================================================
router.post('/templates/import/:subcategoryId', upload.single('file'), (req, res) => {
  try {
    const subcategoryId = req.params.subcategoryId;
    const clearExisting = req.query.clear === 'true';

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Verify subcategory exists
    const subcategory = db.prepare('SELECT * FROM subcategories WHERE id = ?').get(subcategoryId);
    if (!subcategory) {
      return res.status(404).json({ error: 'Subcategory not found' });
    }

    // Parse file
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });

    // Find templates sheet (supports both Korean and English sheet names)
    let templatesSheet = workbook.Sheets['태스크템플릿'] || workbook.Sheets['Task Templates'] || workbook.Sheets['Sheet1'] || workbook.Sheets[workbook.SheetNames[0]];
    const templatesData = XLSX.utils.sheet_to_json(templatesSheet);

    if (!templatesData || templatesData.length === 0) {
      return res.status(400).json({ error: 'No template data found in file' });
    }

    // Parse groups sheet if exists (supports both Korean and English sheet names)
    let groupsData = [];
    if (workbook.Sheets['그룹'] || workbook.Sheets['Groups']) {
      groupsData = XLSX.utils.sheet_to_json(workbook.Sheets['그룹'] || workbook.Sheets['Groups']);
    }

    // Get existing owners
    const existingOwners = db.prepare('SELECT * FROM owners').all();
    const ownerMap = {};
    existingOwners.forEach(o => { ownerMap[o.name.toLowerCase()] = o.id; });

    // Start transaction
    const transaction = db.transaction(() => {
      // Clear existing if requested
      if (clearExisting) {
        db.prepare('DELETE FROM task_template_dependencies WHERE task_template_id IN (SELECT id FROM task_templates WHERE subcategory_id = ?)').run(subcategoryId);
        db.prepare('DELETE FROM task_template_owners WHERE task_template_id IN (SELECT id FROM task_templates WHERE subcategory_id = ?)').run(subcategoryId);
        db.prepare('DELETE FROM task_templates WHERE subcategory_id = ?').run(subcategoryId);
        db.prepare('DELETE FROM task_groups WHERE subcategory_id = ?').run(subcategoryId);
      }

      // Import groups
      const groupMap = {};
      let groupOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as max FROM task_groups WHERE subcategory_id = ?').get(subcategoryId).max;

      groupsData.forEach(g => {
        const groupName = g['그룹명'] || g['Group Name'] || g['name'];
        if (groupName && !groupMap[groupName]) {
          groupOrder++;
          const result = db.prepare(`
            INSERT INTO task_groups (subcategory_id, name, description, color, sort_order)
            VALUES (?, ?, ?, ?, ?)
          `).run(subcategoryId, groupName, g['설명'] || g['Description'] || g['description'] || '', g['색상'] || g['Color'] || g['color'] || '#6c757d', groupOrder);
          groupMap[groupName] = result.lastInsertRowid;
        }
      });

      // Also create groups from template data if not in groups sheet
      templatesData.forEach(t => {
        const groupName = t['그룹'] || t['Group'] || t['group'];
        if (groupName && !groupMap[groupName]) {
          groupOrder++;
          const existingGroup = db.prepare('SELECT id FROM task_groups WHERE subcategory_id = ? AND name = ?').get(subcategoryId, groupName);
          if (existingGroup) {
            groupMap[groupName] = existingGroup.id;
          } else {
            const result = db.prepare(`
              INSERT INTO task_groups (subcategory_id, name, sort_order)
              VALUES (?, ?, ?)
            `).run(subcategoryId, groupName, groupOrder);
            groupMap[groupName] = result.lastInsertRowid;
          }
        }
      });

      // Import templates
      const templateMap = {}; // name -> id mapping for dependencies
      let sortOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as max FROM task_templates WHERE subcategory_id = ?').get(subcategoryId).max;

      templatesData.forEach(t => {
        const name = t['태스크명'] || t['Task Name'] || t['name'] || t['task_name'];
        if (!name) return;

        sortOrder++;
        const groupName = t['그룹'] || t['Group'] || t['group'];
        const groupId = groupName ? groupMap[groupName] : null;
        const duration = parseInt(t['기간(일)'] || t['Duration (days)'] || t['duration'] || t['default_duration_days']) || 7;
        const description = t['설명'] || t['Description'] || t['description'] || '';

        const result = db.prepare(`
          INSERT INTO task_templates (subcategory_id, group_id, name, description, default_duration_days, sort_order)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(subcategoryId, groupId, name, description, duration, sortOrder);

        templateMap[name] = result.lastInsertRowid;

        // Import owners
        const owners = (t['담당자'] || t['Owner'] || t['owners'] || '').split(',').map(o => o.trim()).filter(o => o);
        owners.forEach(ownerName => {
          let ownerId = ownerMap[ownerName.toLowerCase()];
          if (!ownerId) {
            // Create new owner
            const ownerResult = db.prepare(`
              INSERT INTO owners (name, type) VALUES (?, 'custom')
            `).run(ownerName);
            ownerId = ownerResult.lastInsertRowid;
            ownerMap[ownerName.toLowerCase()] = ownerId;
          }
          db.prepare(`
            INSERT OR IGNORE INTO task_template_owners (task_template_id, owner_id)
            VALUES (?, ?)
          `).run(result.lastInsertRowid, ownerId);
        });
      });

      // Import dependencies (second pass)
      templatesData.forEach(t => {
        const name = t['태스크명'] || t['Task Name'] || t['name'] || t['task_name'];
        const deps = (t['선행태스크'] || t['Dependencies'] || t['dependencies'] || '').split(',').map(d => d.trim()).filter(d => d);

        if (name && templateMap[name] && deps.length > 0) {
          deps.forEach(depName => {
            const depId = templateMap[depName];
            if (depId) {
              db.prepare(`
                INSERT OR IGNORE INTO task_template_dependencies (task_template_id, depends_on_template_id)
                VALUES (?, ?)
              `).run(templateMap[name], depId);
            }
          });
        }
      });

      return {
        imported: templatesData.length,
        groups: Object.keys(groupMap).length
      };
    });

    const result = transaction();
    res.json({
      message: 'Import successful',
      imported: result.imported,
      groups: result.groups
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Download Sample Template
// =====================================================
router.get('/templates/sample', (req, res) => {
  try {
    const lang = req.query.lang || 'ko';
    const isEn = lang === 'en';
    const wb = XLSX.utils.book_new();

    // Headers based on language
    const headers = {
      order: isEn ? 'Order' : '순서',
      group: isEn ? 'Group' : '그룹',
      groupName: isEn ? 'Group Name' : '그룹명',
      taskName: isEn ? 'Task Name' : '태스크명',
      description: isEn ? 'Description' : '설명',
      duration: isEn ? 'Duration (days)' : '기간(일)',
      owner: isEn ? 'Owner' : '담당자',
      dependencies: isEn ? 'Dependencies' : '선행태스크',
      color: isEn ? 'Color' : '색상'
    };

    const sheetNames = {
      groups: isEn ? 'Groups' : '그룹',
      templates: isEn ? 'Task Templates' : '태스크템플릿',
      instructions: isEn ? 'Instructions' : '안내'
    };

    // Sample groups data
    const groupsData = isEn ? [
      { 'Order': 1, 'Group Name': 'Phase 1 - Preparation', 'Description': 'Initial project preparation phase', 'Color': '#3498db' },
      { 'Order': 2, 'Group Name': 'Phase 2 - Execution', 'Description': 'Project execution phase', 'Color': '#27ae60' },
      { 'Order': 3, 'Group Name': 'Phase 3 - Completion', 'Description': 'Project completion phase', 'Color': '#9b59b6' }
    ] : [
      { '순서': 1, '그룹명': 'Phase 1 - 준비', '설명': '프로젝트 초기 준비 단계', '색상': '#3498db' },
      { '순서': 2, '그룹명': 'Phase 2 - 실행', '설명': '프로젝트 실행 단계', '색상': '#27ae60' },
      { '순서': 3, '그룹명': 'Phase 3 - 마무리', '설명': '프로젝트 완료 단계', '색상': '#9b59b6' }
    ];
    const wsGroups = XLSX.utils.json_to_sheet(groupsData);
    XLSX.utils.book_append_sheet(wb, wsGroups, sheetNames.groups);

    // Sample templates data
    const templatesData = isEn ? [
      { 'Order': 1, 'Group': 'Phase 1 - Preparation', 'Task Name': 'Requirements Analysis', 'Description': 'Collect and analyze customer requirements', 'Duration (days)': 5, 'Owner': 'TAM, Customer', 'Dependencies': '' },
      { 'Order': 2, 'Group': 'Phase 1 - Preparation', 'Task Name': 'Design Documentation', 'Description': 'Create system design documents', 'Duration (days)': 7, 'Owner': 'CIS', 'Dependencies': 'Requirements Analysis' },
      { 'Order': 3, 'Group': 'Phase 2 - Execution', 'Task Name': 'Development', 'Description': 'System development', 'Duration (days)': 14, 'Owner': 'CIS', 'Dependencies': 'Design Documentation' },
      { 'Order': 4, 'Group': 'Phase 2 - Execution', 'Task Name': 'Testing', 'Description': 'System testing', 'Duration (days)': 5, 'Owner': 'CIS, TAM', 'Dependencies': 'Development' },
      { 'Order': 5, 'Group': 'Phase 3 - Completion', 'Task Name': 'Deployment', 'Description': 'Production environment deployment', 'Duration (days)': 2, 'Owner': 'CIS', 'Dependencies': 'Testing' },
      { 'Order': 6, 'Group': 'Phase 3 - Completion', 'Task Name': 'Training', 'Description': 'User training', 'Duration (days)': 3, 'Owner': 'TAM, Customer', 'Dependencies': 'Deployment' }
    ] : [
      { '순서': 1, '그룹': 'Phase 1 - 준비', '태스크명': '요구사항 분석', '설명': '고객 요구사항 수집 및 분석', '기간(일)': 5, '담당자': 'TAM, Customer', '선행태스크': '' },
      { '순서': 2, '그룹': 'Phase 1 - 준비', '태스크명': '설계 문서 작성', '설명': '시스템 설계 문서 작성', '기간(일)': 7, '담당자': 'CIS', '선행태스크': '요구사항 분석' },
      { '순서': 3, '그룹': 'Phase 2 - 실행', '태스크명': '개발', '설명': '시스템 개발 진행', '기간(일)': 14, '담당자': 'CIS', '선행태스크': '설계 문서 작성' },
      { '순서': 4, '그룹': 'Phase 2 - 실행', '태스크명': '테스트', '설명': '시스템 테스트 수행', '기간(일)': 5, '담당자': 'CIS, TAM', '선행태스크': '개발' },
      { '순서': 5, '그룹': 'Phase 3 - 마무리', '태스크명': '배포', '설명': '운영 환경 배포', '기간(일)': 2, '담당자': 'CIS', '선행태스크': '테스트' },
      { '순서': 6, '그룹': 'Phase 3 - 마무리', '태스크명': '교육', '설명': '사용자 교육 진행', '기간(일)': 3, '담당자': 'TAM, Customer', '선행태스크': '배포' }
    ];
    const wsTemplates = XLSX.utils.json_to_sheet(templatesData);
    wsTemplates['!cols'] = [
      { wch: 6 }, { wch: 20 }, { wch: 30 }, { wch: 40 }, { wch: 15 }, { wch: 20 }, { wch: 30 }
    ];
    XLSX.utils.book_append_sheet(wb, wsTemplates, sheetNames.templates);

    // Instructions sheet
    const instructions = isEn ? [
      ['Template Import Guide'],
      [''],
      ['1. Groups Sheet (Optional)'],
      ['   - Order: Group display order'],
      ['   - Group Name: Group name (required)'],
      ['   - Description: Group description'],
      ['   - Color: Color code (e.g., #3498db)'],
      [''],
      ['2. Task Templates Sheet (Required)'],
      ['   - Order: Task order'],
      ['   - Group: Group name (must match a name defined in Groups sheet)'],
      ['   - Task Name: Task name (required)'],
      ['   - Description: Task description'],
      ['   - Duration (days): Default duration in days (number)'],
      ['   - Owner: Owner names (comma-separated)'],
      ['   - Dependencies: Dependency task names (comma-separated, must match task names in this file)'],
      [''],
      ['3. Notes'],
      ['   - Dependencies must exactly match task names within this file'],
      ['   - Owners not in the system will be automatically created'],
      ['   - Selecting "Delete existing data" will remove all templates in that subcategory']
    ] : [
      ['템플릿 가져오기 안내'],
      [''],
      ['1. 그룹 시트 (선택사항)'],
      ['   - 순서: 그룹 표시 순서'],
      ['   - 그룹명: 그룹 이름 (필수)'],
      ['   - 설명: 그룹 설명'],
      ['   - 색상: 색상 코드 (예: #3498db)'],
      [''],
      ['2. 태스크템플릿 시트 (필수)'],
      ['   - 순서: 태스크 순서'],
      ['   - 그룹: 소속 그룹명 (그룹 시트에 정의된 이름)'],
      ['   - 태스크명: 태스크 이름 (필수)'],
      ['   - 설명: 태스크 설명'],
      ['   - 기간(일): 기본 소요 기간 (숫자)'],
      ['   - 담당자: 담당자 이름 (쉼표로 구분)'],
      ['   - 선행태스크: 선행 태스크명 (쉼표로 구분, 이 파일 내 태스크명과 일치해야 함)'],
      [''],
      ['3. 주의사항'],
      ['   - 선행태스크는 같은 파일 내에 있는 태스크명을 정확히 입력해야 합니다'],
      ['   - 담당자가 시스템에 없으면 자동으로 생성됩니다'],
      ['   - "기존 데이터 삭제" 옵션을 선택하면 해당 서브카테고리의 모든 템플릿이 삭제됩니다']
    ];
    const wsInstructions = XLSX.utils.aoa_to_sheet(instructions);
    wsInstructions['!cols'] = [{ wch: 80 }];
    XLSX.utils.book_append_sheet(wb, wsInstructions, sheetNames.instructions);

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="template_sample_${lang}.xlsx"`);
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
