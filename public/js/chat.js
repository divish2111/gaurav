let chatState = { channels: [], users: [], activeChannelId: null, activeDmUserId: null, mode: 'channel' };

async function renderChat() {
  const view = document.getElementById('view-chat');
  view.innerHTML = `
    <div class="chat-sidebar">
      <div class="chat-sidebar-header"><h3>Channels</h3></div>
      <div id="channel-list" class="channel-list"></div>
      <div class="dm-section-title">Direct Messages</div>
      <div id="dm-list" class="dm-list"></div>
      <div style="padding:12px 8px;margin-top:auto;border-top:1px solid var(--border)">
        <button class="btn btn-ghost btn-sm btn-full" id="new-channel-btn">+ New Channel</button>
      </div>
    </div>
    <div class="chat-main">
      <div class="chat-header" id="chat-header">
        <div><div class="chat-header-name">Select a channel</div></div>
      </div>
      <div class="messages-area" id="messages-area"><div class="empty-state"><div class="empty-state-icon">💬</div><h3>Select a channel to start chatting</h3></div></div>
      <div id="typing-indicator" class="typing-indicator"></div>
      <div class="chat-input-area">
        <div class="chat-input-wrap">
          <textarea id="chat-input" placeholder="Type a message… (Enter to send)" rows="1"></textarea>
          <button class="send-btn" id="send-btn">➤</button>
        </div>
      </div>
    </div>
  `;

  try {
    const [channels, users] = await Promise.all([api('/messages/channels'), api('/users')]);
    chatState.channels = channels;
    chatState.users = users.filter(u => u.id !== state.user.id);
    renderChannelList();
    renderDmList();
    if (channels.length > 0) joinChannel(channels[0].id);
  } catch (e) { toast('Failed to load chat: ' + e.message, 'error'); }

  document.getElementById('send-btn').addEventListener('click', sendMessage);
  document.getElementById('chat-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  let typingTimeout;
  document.getElementById('chat-input').addEventListener('input', () => {
    if (chatState.mode === 'channel' && chatState.activeChannelId && state.socket) {
      state.socket.emit('typing', { channelId: chatState.activeChannelId, isTyping: true });
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        state.socket?.emit('typing', { channelId: chatState.activeChannelId, isTyping: false });
      }, 1500);
    }
  });

  document.getElementById('new-channel-btn').addEventListener('click', () => {
    openModal('New Channel', `
      <div class="form-group"><label>Channel Name</label><input id="nc-name" type="text" placeholder="e.g. site-a-crew" /></div>
      <div class="form-group"><label>Description</label><input id="nc-desc" type="text" placeholder="What is this channel for?" /></div>
      <button class="btn btn-primary btn-full" id="nc-submit">Create Channel</button>
    `);
    document.getElementById('nc-submit').addEventListener('click', async () => {
      const name = document.getElementById('nc-name').value.trim();
      const description = document.getElementById('nc-desc').value.trim();
      if (!name) return;
      try {
        const ch = await api('/messages/channels', { method: 'POST', body: { name, description } });
        chatState.channels.push(ch);
        renderChannelList();
        joinChannel(ch.id);
        closeModal();
        toast('Channel #' + ch.name + ' created!', 'success');
      } catch (e) { toast(e.message, 'error'); }
    });
  });
}

function renderChannelList() {
  const el = document.getElementById('channel-list');
  if (!el) return;
  el.innerHTML = chatState.channels.map(ch => `
    <div class="channel-item ${chatState.activeChannelId === ch.id && chatState.mode === 'channel' ? 'active' : ''}" data-id="${ch.id}" onclick="joinChannel(${ch.id})">
      <span style="color:var(--text-muted)">#</span> ${ch.name}
    </div>
  `).join('');
}

function renderDmList() {
  const el = document.getElementById('dm-list');
  if (!el) return;
  el.innerHTML = chatState.users.slice(0, 12).map(u => `
    <div class="dm-item ${chatState.activeDmUserId === u.id && chatState.mode === 'dm' ? 'active' : ''}" onclick="joinDm(${u.id})" data-uid="${u.id}">
      <div class="dm-avatar" style="background:${u.avatar_color}">${getInitials(u.name)}</div>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${u.name}</span>
      <span id="status-dot-${u.id}" class="${state.onlineUsers.includes(u.id) ? 'online-dot' : 'offline-dot'}"></span>
    </div>
  `).join('');
}

function updateDmOnlineStatus() {
  chatState.users.forEach(u => {
    const dot = document.getElementById('status-dot-' + u.id);
    if (dot) { dot.className = state.onlineUsers.includes(u.id) ? 'online-dot' : 'offline-dot'; }
  });
}

async function joinChannel(channelId) {
  chatState.activeChannelId = channelId;
  chatState.activeDmUserId = null;
  chatState.mode = 'channel';
  renderChannelList();
  if (state.socket) state.socket.emit('join_channel', channelId);
  const ch = chatState.channels.find(c => c.id === channelId);
  document.getElementById('chat-header').innerHTML = `
    <div>
      <div class="chat-header-name"># ${ch?.name || 'channel'}</div>
      <div class="chat-header-desc">${ch?.description || ''}</div>
    </div>
  `;
  const area = document.getElementById('messages-area');
  area.innerHTML = '<div class="empty-state" style="padding:24px"><div class="loader"></div></div>';
  try {
    const msgs = await api(`/messages/channels/${channelId}/messages`);
    area.innerHTML = '';
    if (msgs.length === 0) {
      area.innerHTML = `<div class="empty-state"><div class="empty-state-icon">💬</div><h3>No messages yet</h3><p>Be the first to say something!</p></div>`;
    } else {
      msgs.forEach(m => appendChannelMessage(m, false));
      area.scrollTop = area.scrollHeight;
    }
  } catch (e) { toast('Failed to load messages', 'error'); }
}

async function joinDm(userId) {
  chatState.activeDmUserId = userId;
  chatState.activeChannelId = null;
  chatState.mode = 'dm';
  renderDmList();
  const u = chatState.users.find(x => x.id === userId);
  document.getElementById('chat-header').innerHTML = `
    <div class="dm-avatar" style="background:${u?.avatar_color}">${getInitials(u?.name || '?')}</div>
    <div>
      <div class="chat-header-name">${u?.name || 'User'}</div>
      <div class="chat-header-desc">${u?.role || ''} · ${state.onlineUsers.includes(userId) ? '🟢 Online' : '⚫ Offline'}</div>
    </div>
  `;
  const area = document.getElementById('messages-area');
  area.innerHTML = '<div class="empty-state" style="padding:24px"><div class="loader"></div></div>';
  try {
    const msgs = await api(`/users/dm/${userId}`);
    area.innerHTML = '';
    if (msgs.length === 0) {
      area.innerHTML = `<div class="empty-state"><div class="empty-state-icon">📨</div><h3>No messages yet</h3><p>Start the conversation!</p></div>`;
    } else {
      msgs.forEach(m => appendDmMessage(m, false));
      area.scrollTop = area.scrollHeight;
    }
  } catch (e) { toast('Failed to load messages', 'error'); }
}

function appendChannelMessage(msg, scroll = true) {
  const area = document.getElementById('messages-area');
  if (!area) return;
  const emptyState = area.querySelector('.empty-state');
  if (emptyState) emptyState.remove();
  const isSelf = msg.sender_id === state.user?.id;
  const el = document.createElement('div');
  el.className = 'message' + (isSelf ? ' self' : '');
  el.innerHTML = `
    <div class="message-avatar" style="background:${msg.avatar_color || '#F59E0B'}">${getInitials(msg.sender_name || '?')}</div>
    <div class="message-body">
      <div class="message-meta">
        <span class="message-name">${msg.sender_name}</span>
        <span class="message-role-badge">${msg.sender_role || ''}</span>
        <span class="message-time">${formatTime(msg.created_at)}</span>
      </div>
      <div class="message-content">${escapeHtml(msg.content)}</div>
    </div>
  `;
  area.appendChild(el);
  if (scroll) area.scrollTop = area.scrollHeight;
}

function appendDmMessage(msg, scroll = true) {
  const area = document.getElementById('messages-area');
  if (!area) return;
  const emptyState = area.querySelector('.empty-state');
  if (emptyState) emptyState.remove();
  const isSelf = msg.from_user === state.user?.id;
  const el = document.createElement('div');
  el.className = 'message' + (isSelf ? ' self' : '');
  el.innerHTML = `
    <div class="message-avatar" style="background:${msg.avatar_color || '#F59E0B'}">${getInitials(msg.sender_name || '?')}</div>
    <div class="message-body">
      <div class="message-meta">
        <span class="message-name">${msg.sender_name}</span>
        <span class="message-time">${formatTime(msg.created_at)}</span>
      </div>
      <div class="message-content">${escapeHtml(msg.content)}</div>
    </div>
  `;
  area.appendChild(el);
  if (scroll) area.scrollTop = area.scrollHeight;
}

function sendMessage() {
  const input = document.getElementById('chat-input');
  const content = input.value.trim();
  if (!content || !state.socket) return;
  if (chatState.mode === 'channel' && chatState.activeChannelId) {
    state.socket.emit('send_message', { channelId: chatState.activeChannelId, content });
  } else if (chatState.mode === 'dm' && chatState.activeDmUserId) {
    state.socket.emit('send_dm', { toUserId: chatState.activeDmUserId, content });
  }
  input.value = '';
  input.style.height = 'auto';
}

function escapeHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
