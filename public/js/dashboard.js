async function renderDashboard() {
  const view = document.getElementById('view-dashboard');
  view.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Dashboard <span>Good to see you, ${state.user?.name?.split(' ')[0] || ''}! 👋</span></div>
      </div>
      <div style="font-size:12px;color:var(--text-muted)">${new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div>
    </div>
    <div class="page-content">
      <div id="stats-grid" class="stats-grid">
        ${[1,2,3,4,5,6].map(() => `<div class="stat-card"><div class="loader"></div></div>`).join('')}
      </div>
      <div class="dashboard-grid">
        <div class="card">
          <div class="section-title">📢 Recent Announcements</div>
          <div id="dash-announcements"><div class="loader"></div></div>
        </div>
        <div class="card">
          <div class="section-title">📁 Active Projects</div>
          <div id="dash-projects"><div class="loader"></div></div>
        </div>
      </div>
    </div>
  `;

  try {
    const [stats, announcements, projects] = await Promise.all([
      api('/stats'),
      api('/announcements'),
      api('/projects'),
    ]);

    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card"><div class="stat-icon">👷</div><div class="stat-value">${stats.users}</div><div class="stat-label">Team Members</div></div>
      <div class="stat-card"><div class="stat-icon">📁</div><div class="stat-value">${stats.projects}</div><div class="stat-label">Projects</div></div>
      <div class="stat-card"><div class="stat-icon">⚙️</div><div class="stat-value">${stats.tasks_open}</div><div class="stat-label">Open Tasks</div></div>
      <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-value">${stats.tasks_done}</div><div class="stat-label">Completed Tasks</div></div>
      <div class="stat-card"><div class="stat-icon">💬</div><div class="stat-value">${stats.messages_today}</div><div class="stat-label">Messages Today</div></div>
      <div class="stat-card"><div class="stat-icon">📢</div><div class="stat-value">${stats.announcements}</div><div class="stat-label">Announcements</div></div>
    `;

    document.getElementById('dash-announcements').innerHTML = announcements.length
      ? announcements.slice(0, 3).map(a => `
          <div style="padding:12px 0;border-bottom:1px solid var(--border)">
            <div style="font-weight:600;font-size:13px;margin-bottom:4px">${a.title}</div>
            <div style="font-size:12px;color:var(--text-secondary);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${a.content}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:6px">By ${a.author_name} · ${formatTime(a.created_at)}</div>
          </div>
        `).join('') + `<button class="btn btn-ghost btn-sm" style="margin-top:12px;width:100%" onclick="navigate('announcements')">View All</button>`
      : `<div class="empty-state" style="padding:24px"><div class="empty-state-icon">📢</div><p>No announcements yet</p></div>`;

    const activeProjects = projects.filter(p => p.status === 'active').slice(0, 3);
    document.getElementById('dash-projects').innerHTML = activeProjects.length
      ? activeProjects.map(p => {
          const pct = p.task_count > 0 ? Math.round((p.done_count / p.task_count) * 100) : 0;
          return `
            <div style="padding:12px 0;border-bottom:1px solid var(--border);cursor:pointer" onclick="navigate('projects')">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <span style="font-weight:600;font-size:13px">${p.name}</span>
                <span style="font-size:11px;color:var(--text-muted)">${pct}%</span>
              </div>
              <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
              <div style="font-size:11px;color:var(--text-muted)">${p.done_count}/${p.task_count} tasks · ${p.location || 'No location'}</div>
            </div>
          `;
        }).join('') + `<button class="btn btn-ghost btn-sm" style="margin-top:12px;width:100%" onclick="navigate('projects')">View All Projects</button>`
      : `<div class="empty-state" style="padding:24px"><div class="empty-state-icon">📁</div><p>No active projects</p></div>`;

  } catch (e) { toast('Failed to load dashboard: ' + e.message, 'error'); }
}
