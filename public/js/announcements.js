async function renderAnnouncements() {
  const view = document.getElementById('view-announcements');
  const canPost = ['Foreman', 'Site Manager', 'Admin'].includes(state.user?.role);

  view.innerHTML = `
    <div class="page-header">
      <div class="page-title">Announcements</div>
      ${canPost ? `<button class="btn btn-primary" id="new-ann-btn">📢 Post Announcement</button>` : ''}
    </div>
    <div class="page-content">
      <div id="ann-list" class="announcement-list">
        ${[1,2].map(() => `<div class="card" style="height:140px;display:flex;align-items:center;justify-content:center"><div class="loader"></div></div>`).join('')}
      </div>
    </div>
  `;

  if (canPost) {
    document.getElementById('new-ann-btn').addEventListener('click', () => {
      openModal('Post Announcement', `
        <div class="form-group"><label>Title</label><input id="ann-title" placeholder="e.g. Site Safety Reminder" /></div>
        <div class="form-group"><label>Message</label><textarea id="ann-content" style="min-height:120px" placeholder="Write your announcement…"></textarea></div>
        <button class="btn btn-primary btn-full" id="ann-post">Post Announcement</button>
      `);
      document.getElementById('ann-post').addEventListener('click', async () => {
        const title = document.getElementById('ann-title').value.trim();
        const content = document.getElementById('ann-content').value.trim();
        if (!title || !content) return toast('Title and content are required', 'error');
        try {
          await api('/announcements', { method: 'POST', body: { title, content } });
          closeModal();
          toast('Announcement posted!', 'success');
          renderAnnouncements();
        } catch (e) { toast(e.message, 'error'); }
      });
    });
  }

  try {
    const announcements = await api('/announcements');
    const list = document.getElementById('ann-list');
    if (announcements.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📢</div>
          <h3>No announcements yet</h3>
          <p>${canPost ? 'Post the first announcement for your team.' : 'Check back later for updates from management.'}</p>
        </div>`;
      return;
    }
    list.innerHTML = announcements.map(a => `
      <div class="announcement-card">
        <div class="announcement-title">${a.title}</div>
        <div class="announcement-content">${a.content}</div>
        <div class="announcement-footer">
          <div class="ann-author-avatar" style="background:${a.avatar_color}">${getInitials(a.author_name || '?')}</div>
          <div>
            <div class="ann-author-name">${a.author_name}</div>
            <div class="ann-author-role">${a.author_role}</div>
          </div>
          <div class="ann-date">${formatTime(a.created_at)}</div>
          ${canPost ? `<button class="btn-icon" style="margin-left:8px;color:var(--red)" onclick="deleteAnnouncement(${a.id})" title="Delete">🗑</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (e) { toast('Failed to load announcements', 'error'); }
}

async function deleteAnnouncement(id) {
  if (!confirm('Delete this announcement?')) return;
  try {
    await api(`/announcements/${id}`, { method: 'DELETE' });
    toast('Announcement deleted', 'success');
    renderAnnouncements();
  } catch (e) { toast(e.message, 'error'); }
}
