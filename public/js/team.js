let teamState = { users: [], filter: 'all' };

async function renderTeam() {
  const view = document.getElementById('view-team');
  view.innerHTML = `
    <div class="page-header">
      <div class="page-title">Team Directory</div>
      <div style="font-size:13px;color:var(--text-secondary)" id="team-count">Loading…</div>
    </div>
    <div class="page-content">
      <div style="display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap">
        <input id="team-search" type="text" placeholder="🔍 Search by name…" style="max-width:260px" />
        <div class="filter-bar">
          <button class="filter-btn active" data-role="all">All</button>
          <button class="filter-btn" data-role="Worker">Workers</button>
          <button class="filter-btn" data-role="Foreman">Foremen</button>
          <button class="filter-btn" data-role="Site Manager">Managers</button>
          <button class="filter-btn" data-role="Admin">Admins</button>
        </div>
      </div>
      <div id="team-grid" class="team-grid">
        ${[1,2,3,4,5,6].map(() => `<div class="card" style="height:200px;display:flex;align-items:center;justify-content:center"><div class="loader"></div></div>`).join('')}
      </div>
    </div>
  `;

  document.getElementById('team-search').addEventListener('input', () => renderTeamGrid());
  document.querySelectorAll('.filter-btn[data-role]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn[data-role]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      teamState.filter = btn.dataset.role;
      renderTeamGrid();
    });
  });

  try {
    const users = await api('/users');
    teamState.users = users;
    document.getElementById('team-count').textContent = `${users.length} members`;
    renderTeamGrid();
  } catch (e) { toast('Failed to load team', 'error'); }
}

function renderTeamGrid() {
  const grid = document.getElementById('team-grid');
  if (!grid) return;
  const search = document.getElementById('team-search')?.value.toLowerCase() || '';
  let list = teamState.users;
  if (teamState.filter !== 'all') list = list.filter(u => u.role === teamState.filter);
  if (search) list = list.filter(u => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search));

  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">👷</div><h3>No team members found</h3><p>Try a different filter or search</p></div>`;
    return;
  }

  grid.innerHTML = list.map(u => {
    const online = state.onlineUsers.includes(u.id);
    const isMe = u.id === state.user?.id;
    return `
      <div class="team-card" onclick="openTeamMemberModal(${u.id})">
        <div class="team-avatar" style="background:${u.avatar_color}">${getInitials(u.name)}</div>
        <div class="team-name">${u.name}${isMe ? ' <span style="font-size:11px;color:var(--accent)">(You)</span>' : ''}</div>
        <div class="team-role-badge">${u.role}</div>
        <div class="team-contact">
          <span>✉️ ${u.email}</span>
          ${u.phone ? `<span>📞 ${u.phone}</span>` : ''}
        </div>
        <div class="team-online">
          <span class="${online ? 'online-dot' : 'offline-dot'}"></span>
          <span style="font-size:12px;color:var(--text-muted)">${online ? 'Online now' : 'Last seen ' + formatTime(u.last_seen)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function openTeamMemberModal(userId) {
  const u = teamState.users.find(x => x.id === userId);
  if (!u) return;
  const online = state.onlineUsers.includes(u.id);
  const isMe = u.id === state.user?.id;
  openModal(u.name, `
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:10px 0 20px">
      <div style="width:72px;height:72px;border-radius:50%;background:${u.avatar_color};display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;color:#000">${getInitials(u.name)}</div>
      <div style="text-align:center">
        <div style="font-size:18px;font-weight:700">${u.name}</div>
        <div style="color:var(--accent);font-size:13px;font-weight:600">${u.role}</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px">
          <span class="${online ? 'online-dot' : 'offline-dot'}"></span>
          <span style="font-size:12px;color:var(--text-muted)">${online ? 'Online now' : 'Offline · Last seen ' + formatTime(u.last_seen)}</span>
        </div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;padding:10px;background:var(--bg-elevated);border-radius:var(--radius)">
        <span style="color:var(--text-muted);font-size:13px">Email</span>
        <span style="font-size:13px">${u.email}</span>
      </div>
      ${u.phone ? `
      <div style="display:flex;justify-content:space-between;padding:10px;background:var(--bg-elevated);border-radius:var(--radius)">
        <span style="color:var(--text-muted);font-size:13px">Phone</span>
        <span style="font-size:13px">${u.phone}</span>
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;padding:10px;background:var(--bg-elevated);border-radius:var(--radius)">
        <span style="color:var(--text-muted);font-size:13px">Member since</span>
        <span style="font-size:13px">${new Date(u.created_at).toLocaleDateString()}</span>
      </div>
    </div>
    ${!isMe ? `
    <button class="btn btn-primary btn-full" style="margin-top:8px" onclick="startDmWith(${u.id});closeModal()">💬 Send Message</button>` : ''}
  `);
}

function startDmWith(userId) {
  navigate('chat');
  setTimeout(() => joinDm(userId), 300);
}
