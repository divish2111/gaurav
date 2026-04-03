const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// Get tasks for a project
router.get('/project/:projectId', authenticate, (req, res) => {
  const tasks = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar_color as assignee_color
    FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to
    WHERE t.project_id = ? ORDER BY t.created_at DESC
  `).all(req.params.projectId);
  res.json(tasks);
});

// Create task
router.post('/', authenticate, (req, res) => {
  const { project_id, title, description, assigned_to, priority, due_date } = req.body;
  if (!project_id || !title) return res.status(400).json({ error: 'project_id and title are required' });
  const result = db.prepare('INSERT INTO tasks (project_id, title, description, assigned_to, priority, due_date) VALUES (?, ?, ?, ?, ?, ?)').run(project_id, title, description, assigned_to || null, priority || 'medium', due_date || null);
  const task = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar_color as assignee_color
    FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to WHERE t.id = ?
  `).get(result.lastInsertRowid);
  res.json(task);
});

// Update task (status drag-and-drop etc.)
router.put('/:id', authenticate, (req, res) => {
  const { title, description, assigned_to, priority, status, due_date } = req.body;
  db.prepare('UPDATE tasks SET title=?, description=?, assigned_to=?, priority=?, status=?, due_date=? WHERE id=?').run(title, description, assigned_to || null, priority, status, due_date || null, req.params.id);
  const task = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar_color as assignee_color
    FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to WHERE t.id = ?
  `).get(req.params.id);
  res.json(task);
});

// Delete task
router.delete('/:id', authenticate, (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
