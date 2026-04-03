// ─── Global State & Utilities ─────────────────────────────────────────────────
const API = '';
let state = { token: null, user: null, socket: null, onlineUsers: [], currentView: 'dashboard' };

function api(path, opts = {}) {
  return fetch(API + '/api' + path, {
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}), ...opts.headers },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).then(async r => {
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Request failed');
    return data;
  });
}

function toast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3500);
}

function openModal(title, bodyHTML) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-overlay').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });

function getInitials(name) { return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(); }

function formatTime(dt) {
  const d = new Date(dt);
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)}h ago`;
  return d.toLocaleDateString();
}

function formatDateTime(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString();
}

function isOnline(userId) { return state.onlineUsers.includes(userId); }

// ─── Router ───────────────────────────────────────────────────────────────────
function navigate(view) {
  document.querySelectorAll('.view').forEach(el => { el.classList.add('hidden'); el.classList.remove('active'); });
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const viewEl = document.getElementById('view-' + view);
  if (viewEl) { viewEl.classList.remove('hidden'); viewEl.classList.add('active'); }
  const navEl = document.getElementById('nav-' + view);
  if (navEl) navEl.classList.add('active');
  state.currentView = view;

  if (view === 'dashboard') renderDashboard();
  if (view === 'chat') renderChat();
  if (view === 'projects') renderProjects();
  if (view === 'team') renderTeam();
  if (view === 'announcements') renderAnnouncements();
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

// ─── Auth Persistence ─────────────────────────────────────────────────────────
function saveAuth(token, user) {
  state.token = token; state.user = user;
  localStorage.setItem('ch_token', token);
  localStorage.setItem('ch_user', JSON.stringify(user));
}
function clearAuth() {
  state.token = null; state.user = null;
  localStorage.removeItem('ch_token'); localStorage.removeItem('ch_user');
}

function initApp() {
  const token = localStorage.getItem('ch_token');
  const user = JSON.parse(localStorage.getItem('ch_user') || 'null');
  if (token && user) {
    state.token = token; state.user = user;
    showApp();
  } else {
    showAuth();
  }
}

function showAuth() {
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  updateSidebarUser();
  connectSocket();
  navigate('dashboard');
}

function updateSidebarUser() {
  const u = state.user;
  if (!u) return;
  const av = document.getElementById('sidebar-avatar');
  av.textContent = getInitials(u.name);
  av.style.background = u.avatar_color || '#F59E0B';
  document.getElementById('sidebar-name').textContent = u.name;
  document.getElementById('sidebar-role').textContent = u.role;
}

// ─── Socket.IO ────────────────────────────────────────────────────────────────
function connectSocket() {
  if (state.socket) state.socket.disconnect();
  state.socket = io({ auth: { token: state.token } });
  state.socket.on('online_users', ids => {
    state.onlineUsers = ids;
    if (state.currentView === 'team') renderTeam();
    updateDmOnlineStatus();
  });
  state.socket.on('new_message', msg => {
    if (state.currentView === 'chat') appendChannelMessage(msg);
  });
  state.socket.on('new_dm', msg => {
    if (state.currentView === 'chat') appendDmMessage(msg);
  });
  state.socket.on('user_typing', ({ userId, name, isTyping }) => {
    if (userId === state.user.id) return;
    const el = document.getElementById('typing-indicator');
    if (el) el.textContent = isTyping ? `${name} is typing…` : '';
  });
}

// ─── Logout ───────────────────────────────────────────────────────────────────
document.getElementById('logout-btn').addEventListener('click', () => {
  if (state.socket) state.socket.disconnect();
  clearAuth();
  showAuth();
});

initApp();
