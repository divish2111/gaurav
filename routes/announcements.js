const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// Get all announcements
router.get('/', authenticate, (req, res) => {
  const announcements = db.prepare(`
    SELECT a.*, u.name as author_name, u.role as author_role, u.avatar_color
    FROM announcements a JOIN users u ON u.id = a.author_id
    ORDER BY a.created_at DESC LIMIT 30
  `).all();
  res.json(announcements);
});

// Create announcement (Foreman/Site Manager/Admin only)
router.post('/', authenticate, (req, res) => {
  const allowed = ['Foreman', 'Site Manager', 'Admin'];
  if (!allowed.includes(req.user.role)) return res.status(403).json({ error: 'Only Foreman, Site Manager or Admin can post announcements' });
  const { title, content } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'Title and content required' });
  const result = db.prepare('INSERT INTO announcements (title, content, author_id) VALUES (?, ?, ?)').run(title, content, req.user.id);
  const ann = db.prepare(`
    SELECT a.*, u.name as author_name, u.role as author_role, u.avatar_color
    FROM announcements a JOIN users u ON u.id = a.author_id WHERE a.id = ?
  `).get(result.lastInsertRowid);
  res.json(ann);
});

// Delete announcement
router.delete('/:id', authenticate, (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
