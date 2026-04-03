const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// Get all channels
router.get('/channels', authenticate, (req, res) => {
  const channels = db.prepare('SELECT * FROM channels ORDER BY name ASC').all();
  res.json(channels);
});

// Create channel
router.post('/channels', authenticate, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Channel name required' });
  try {
    const result = db.prepare('INSERT INTO channels (name, description, created_by) VALUES (?, ?, ?)').run(name.toLowerCase().replace(/\s+/g, '-'), description, req.user.id);
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(result.lastInsertRowid);
    res.json(channel);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Channel already exists' });
    res.status(500).json({ error: 'Server error' });
  }
});

// Get messages in a channel
router.get('/channels/:channelId/messages', authenticate, (req, res) => {
  const messages = db.prepare(`
    SELECT m.*, u.name as sender_name, u.avatar_color, u.role as sender_role
    FROM messages m
    JOIN users u ON u.id = m.sender_id
    WHERE m.channel_id = ?
    ORDER BY m.created_at ASC
    LIMIT 100
  `).all(req.params.channelId);
  res.json(messages);
});

// Post a message (also handled via socket, REST is fallback)
router.post('/channels/:channelId/messages', authenticate, (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Content required' });
  const result = db.prepare('INSERT INTO messages (channel_id, sender_id, content) VALUES (?, ?, ?)').run(req.params.channelId, req.user.id, content);
  const msg = db.prepare(`
    SELECT m.*, u.name as sender_name, u.avatar_color, u.role as sender_role
    FROM messages m JOIN users u ON u.id = m.sender_id
    WHERE m.id = ?
  `).get(result.lastInsertRowid);
  res.json(msg);
});

module.exports = router;
