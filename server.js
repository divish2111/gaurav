const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const path = require('path');
const { initDb } = require('./database');
const { JWT_SECRET } = require('./middleware/auth');

async function start() {
  // ─── Init database first ──────────────────────────────────────────────────
  const db = await initDb();

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  // ─── Routes ────────────────────────────────────────────────────────────────
  app.use('/api/auth',          require('./routes/auth'));
  app.use('/api/users',         require('./routes/users'));
  app.use('/api/messages',      require('./routes/messages'));
  app.use('/api/projects',      require('./routes/projects'));
  app.use('/api/tasks',         require('./routes/tasks'));
  app.use('/api/announcements', require('./routes/announcements'));

  // Dashboard stats
  app.get('/api/stats', (req, res) => {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).json({ error: 'Unauthorized' });
    try {
      jwt.verify(auth.slice(7), JWT_SECRET);
      res.json({
        users:          db.prepare('SELECT COUNT(*) as c FROM users').get().c,
        projects:       db.prepare('SELECT COUNT(*) as c FROM projects').get().c,
        tasks_open:     db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status != 'done'").get().c,
        tasks_done:     db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status = 'done'").get().c,
        messages_today: db.prepare("SELECT COUNT(*) as c FROM messages WHERE date(created_at) = date('now')").get().c,
        announcements:  db.prepare('SELECT COUNT(*) as c FROM announcements').get().c,
      });
    } catch { res.status(401).json({ error: 'Invalid token' }); }
  });

  // ─── Socket.IO real-time chat ───────────────────────────────────────────────
  const onlineUsers = new Map(); // socketId -> user

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));
    try { socket.user = jwt.verify(token, JWT_SECRET); next(); }
    catch { next(new Error('Invalid token')); }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    onlineUsers.set(socket.id, user);
    console.log(`✅ ${user.name} connected`);
    io.emit('online_users', [...new Set([...onlineUsers.values()].map(u => u.id))]);

    socket.on('join_channel', (channelId) => {
      socket.rooms.forEach(r => { if (r !== socket.id) socket.leave(r); });
      socket.join(`channel:${channelId}`);
    });

    socket.on('send_message', ({ channelId, content }) => {
      if (!content?.trim()) return;
      const result = db.prepare('INSERT INTO messages (channel_id, sender_id, content) VALUES (?, ?, ?)').run(channelId, user.id, content.trim());
      const msg = db.prepare(`
        SELECT m.*, u.name as sender_name, u.avatar_color, u.role as sender_role
        FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
      `).get(result.lastInsertRowid);
      io.to(`channel:${channelId}`).emit('new_message', msg);
    });

    socket.on('send_dm', ({ toUserId, content }) => {
      if (!content?.trim()) return;
      const result = db.prepare('INSERT INTO direct_messages (from_user, to_user, content) VALUES (?, ?, ?)').run(user.id, toUserId, content.trim());
      const msg = db.prepare(`
        SELECT dm.*, u.name as sender_name, u.avatar_color
        FROM direct_messages dm JOIN users u ON u.id = dm.from_user WHERE dm.id = ?
      `).get(result.lastInsertRowid);
      [...onlineUsers.entries()].forEach(([sid, u]) => {
        if (u.id === toUserId || u.id === user.id) io.to(sid).emit('new_dm', msg);
      });
    });

    socket.on('typing', ({ channelId, isTyping }) => {
      socket.to(`channel:${channelId}`).emit('user_typing', { userId: user.id, name: user.name, isTyping });
    });

    socket.on('disconnect', () => {
      onlineUsers.delete(socket.id);
      io.emit('online_users', [...new Set([...onlineUsers.values()].map(u => u.id))]);
      console.log(`❌ ${user.name} disconnected`);
    });
  });

  // ─── SPA fallback ──────────────────────────────────────────────────────────
  app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`\n🏗️  ConstructHub running → http://localhost:${PORT}\n`);
  });
}

start().catch(err => { console.error('Failed to start server:', err); process.exit(1); });
