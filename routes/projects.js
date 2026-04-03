const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// Get all projects
router.get('/', authenticate, (req, res) => {
  const projects = db.prepare(`
    SELECT p.*, u.name as creator_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count
    FROM projects p LEFT JOIN users u ON u.id = p.created_by
    ORDER BY p.created_at DESC
  `).all();
  res.json(projects);
});

// Create project
router.post('/', authenticate, (req, res) => {
  const { name, location, description, deadline } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name required' });
  const result = db.prepare('INSERT INTO projects (name, location, description, deadline, created_by) VALUES (?, ?, ?, ?, ?)').run(name, location, description, deadline, req.user.id);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
  res.json(project);
});

// Get single project with tasks
router.get('/:id', authenticate, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const tasks = db.prepare(`
    SELECT t.*, u.name as assignee_name, u.avatar_color as assignee_color
    FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to
    WHERE t.project_id = ? ORDER BY t.created_at DESC
  `).all(req.params.id);
  res.json({ ...project, tasks });
});

// Update project
router.put('/:id', authenticate, (req, res) => {
  const { name, location, description, status, deadline } = req.body;
  db.prepare('UPDATE projects SET name=?, location=?, description=?, status=?, deadline=? WHERE id=?').run(name, location, description, status, deadline, req.params.id);
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  res.json(project);
});

// Delete project
router.delete('/:id', authenticate, (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
