const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// Get all users (team directory)
router.get('/', authenticate, (req, res) => {
  const users = db.prepare('SELECT id, name, email, role, phone, avatar_color, created_at, last_seen FROM users ORDER BY name ASC').all();
  res.json(users);
});

// Get single user
router.get('/:id', authenticate, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, phone, avatar_color, created_at, last_seen FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// Update own profile
router.put('/me/profile', authenticate, (req, res) => {
  const { name, phone, role } = req.body;
  db.prepare('UPDATE users SET name = ?, phone = ?, role = ? WHERE id = ?').run(name, phone, role, req.user.id);
  const updated = db.prepare('SELECT id, name, email, role, phone, avatar_color FROM users WHERE id = ?').get(req.user.id);
  res.json(updated);
});

// Get DM conversation between two users
router.get('/dm/:otherId', authenticate, (req, res) => {
  const messages = db.prepare(`
    SELECT dm.*, u.name as sender_name, u.avatar_color
    FROM direct_messages dm
    JOIN users u ON u.id = dm.from_user
    WHERE (dm.from_user = ? AND dm.to_user = ?) OR (dm.from_user = ? AND dm.to_user = ?)
    ORDER BY dm.created_at ASC LIMIT 100
  `).all(req.user.id, req.params.otherId, req.params.otherId, req.user.id);
  // Mark as read
  db.prepare('UPDATE direct_messages SET read = 1 WHERE to_user = ? AND from_user = ?').run(req.user.id, req.params.otherId);
  res.json(messages);
});

// Send DM
router.post('/dm/:otherId', authenticate, (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Content is required' });
  const result = db.prepare('INSERT INTO direct_messages (from_user, to_user, content) VALUES (?, ?, ?)').run(req.user.id, req.params.otherId, content);
  const msg = db.prepare(`
    SELECT dm.*, u.name as sender_name, u.avatar_color
    FROM direct_messages dm JOIN users u ON u.id = dm.from_user
    WHERE dm.id = ?
  `).get(result.lastInsertRowid);
  res.json(msg);
});

module.exports = router;
