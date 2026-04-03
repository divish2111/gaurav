let projectsState = { projects: [], currentProject: null, users: [] };

async function renderProjects() {
  const view = document.getElementById('view-projects');
  view.innerHTML = `
    <div class="page-header">
      <div class="page-title">Projects</div>
      <button class="btn btn-primary" id="new-project-btn">+ New Project</button>
    </div>
    <div class="page-content">
      <div class="filter-bar" style="margin-bottom:20px">
        <button class="filter-btn active" data-filter="all">All</button>
        <button class="filter-btn" data-filter="active">Active</button>
        <button class="filter-btn" data-filter="completed">Completed</button>
        <button class="filter-btn" data-filter="paused">Paused</button>
      </div>
      <div id="projects-grid" class="projects-grid">
        ${[1,2,3].map(() => `<div class="card" style="height:180px;display:flex;align-items:center;justify-content:center"><div class="loader"></div></div>`).join('')}
      </div>
    </div>
  `;

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderProjectsGrid(btn.dataset.filter);
    });
  });

  document.getElementById('new-project-btn').addEventListener('click', openNewProjectModal);

  try {
    const [projects, users] = await Promise.all([api('/projects'), api('/users')]);
    projectsState.projects = projects;
    projectsState.users = users;
    renderProjectsGrid('all');
  } catch (e) { toast('Failed to load projects: ' + e.message, 'error'); }
}

function renderProjectsGrid(filter = 'all') {
  const list = filter === 'all' ? projectsState.projects : projectsState.projects.filter(p => p.status === filter);
  const grid = document.getElementById('projects-grid');
  if (!grid) return;
  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">📁</div><h3>No projects found</h3><p>Create your first construction project</p></div>`;
    return;
  }
  grid.innerHTML = list.map(p => {
    const pct = p.task_count > 0 ? Math.round((p.done_count / p.task_count) * 100) : 0;
    const deadline = p.deadline ? new Date(p.deadline) : null;
    const now = new Date();
    const deadlineClass = deadline ? (deadline < now ? 'overdue' : (deadline - now < 7 * 86400000 ? 'soon' : '')) : '';
    return `
      <div class="project-card" onclick="openProject(${p.id})">
        <div class="project-card-accent"></div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px">
          <div class="project-name">${p.name}</div>
          <span class="status-badge status-${p.status}">${p.status}</span>
        </div>
        <div class="project-location">📍 ${p.location || 'No location set'}</div>
        ${p.description ? `<div class="project-desc">${p.description}</div>` : ''}
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="project-footer">
          <div class="project-stats">
            <span class="project-stat"><strong>${p.done_count}</strong>/${p.task_count} tasks</span>
            <span class="project-stat"><strong>${pct}%</strong> done</span>
          </div>
          ${deadline ? `<div class="deadline ${deadlineClass}">📅 ${deadline.toLocaleDateString()}</div>` : ''}
        </div>
        ${p.creator_name ? `<div style="margin-top:10px;font-size:11px;color:var(--text-muted)">Created by ${p.creator_name}</div>` : ''}
      </div>
    `;
  }).join('');
}

async function openProject(projectId) {
  try {
    const project = await api(`/projects/${projectId}`);
    projectsState.currentProject = project;
    renderProjectDetail(project);
  } catch (e) { toast('Failed to load project', 'error'); }
}

function renderProjectDetail(project) {
  const view = document.getElementById('view-projects');
  const tasks = project.tasks || [];
  const todo = tasks.filter(t => t.status === 'todo');
  const inprogress = tasks.filter(t => t.status === 'inprogress');
  const done = tasks.filter(t => t.status === 'done');
  const pct = tasks.length > 0 ? Math.round((done.length / tasks.length) * 100) : 0;

  view.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:12px">
        <button class="back-btn" onclick="renderProjects()">← Back</button>
        <div>
          <div class="page-title">${project.name}</div>
          <div style="font-size:12px;color:var(--text-muted)">📍 ${project.location || 'No location'} · ${project.status}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-ghost btn-sm" onclick="openEditProjectModal(${project.id})">✏️ Edit</button>
        <button class="btn btn-primary btn-sm" onclick="openNewTaskModal(${project.id})">+ Add Task</button>
      </div>
    </div>
    <div class="page-content">
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:24px">
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px">
            <span>Progress</span><span>${pct}%</span>
          </div>
          <div class="progress-bar" style="height:8px"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
        <div style="display:flex;gap:16px;font-size:13px">
          <div style="text-align:center"><div style="font-weight:700;font-size:20px;color:var(--accent)">${todo.length}</div><div style="color:var(--text-muted)">To Do</div></div>
          <div style="text-align:center"><div style="font-weight:700;font-size:20px;color:var(--accent)">${inprogress.length}</div><div style="color:var(--text-muted)">In Progress</div></div>
          <div style="text-align:center"><div style="font-weight:700;font-size:20px;color:var(--green)">${done.length}</div><div style="color:var(--text-muted)">Done</div></div>
        </div>
      </div>
      <div class="kanban-board" id="kanban-board">
        ${renderKanbanCol('todo', '📋 To Do', todo)}
        ${renderKanbanCol('inprogress', '⚙️ In Progress', inprogress)}
        ${renderKanbanCol('done', '✅ Done', done)}
      </div>
    </div>
  `;
}

function renderKanbanCol(status, title, tasks) {
  return `
    <div class="kanban-col kanban-col-${status}" id="col-${status}" ondragover="event.preventDefault();this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="dropTask(event,'${status}')">
      <div class="kanban-col-header">
        <span class="kanban-col-title">${title}</span>
        <span class="kanban-col-count">${tasks.length}</span>
      </div>
      <div class="kanban-cards" id="cards-${status}">
        ${tasks.length === 0 ? `<div style="text-align:center;padding:20px;font-size:12px;color:var(--text-muted)">No tasks</div>` : tasks.map(t => renderTaskCard(t)).join('')}
      </div>
    </div>
  `;
}

function renderTaskCard(t) {
  const priorityLabel = { low: '🟢 Low', medium: '🟡 Med', high: '🔴 High' }[t.priority] || t.priority;
  const moves = {
    todo:       [{ status: 'inprogress', label: '▶ Start' }],
    inprogress: [{ status: 'todo', label: '↩ Reset' }, { status: 'done', label: '✓ Done' }],
    done:       [{ status: 'inprogress', label: '↩ Reopen' }],
  }[t.status] || [];
  return `
    <div class="kanban-card" draggable="true" data-task-id="${t.id}" data-status="${t.status}"
      ondragstart="dragTask(event,${t.id})" onclick="openTaskDetail(${t.id})">
      <div class="kanban-card-title">${t.title}</div>
      ${t.description ? `<div class="kanban-card-desc">${t.description}</div>` : ''}
      <div class="kanban-card-footer">
        <span class="priority-badge priority-${t.priority}">${priorityLabel}</span>
        ${t.assignee_name ? `<div class="assignee-chip"><div class="assignee-avatar" style="background:${t.assignee_color || '#F59E0B'}">${getInitials(t.assignee_name)}</div>${t.assignee_name}</div>` : '<span style="font-size:11px;color:var(--text-muted)">Unassigned</span>'}
      </div>
      ${t.due_date ? `<div style="font-size:11px;color:var(--text-muted);margin-top:8px">📅 ${new Date(t.due_date).toLocaleDateString()}</div>` : ''}
      <div style="display:flex;gap:6px;margin-top:10px" onclick="event.stopPropagation()">
        ${moves.map(m => `<button class="move-btn" onclick="moveTask(${t.id},'${m.status}')">${m.label}</button>`).join('')}
        <button class="move-btn" style="margin-left:auto;color:var(--red)" onclick="deleteTask(${t.id})">🗑</button>
      </div>
    </div>
  `;
}

let draggingTaskId = null;
function dragTask(e, taskId) { draggingTaskId = taskId; e.currentTarget.classList.add('dragging'); }
async function dropTask(e, newStatus) {
  e.preventDefault();
  document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('drag-over'));
  if (draggingTaskId) await moveTask(draggingTaskId, newStatus);
}

async function moveTask(taskId, newStatus) {
  const project = projectsState.currentProject;
  const task = project.tasks.find(t => t.id === taskId);
  if (!task || task.status === newStatus) return;
  try {
    const updated = await api(`/tasks/${taskId}`, { method: 'PUT', body: { ...task, status: newStatus } });
    const idx = project.tasks.findIndex(t => t.id === taskId);
    project.tasks[idx] = updated;
    renderProjectDetail(project);
    toast('Task moved to ' + newStatus, 'success');
  } catch (e) { toast('Failed to update task', 'error'); }
}

async function deleteTask(taskId) {
  if (!confirm('Delete this task?')) return;
  try {
    await api(`/tasks/${taskId}`, { method: 'DELETE' });
    projectsState.currentProject.tasks = projectsState.currentProject.tasks.filter(t => t.id !== taskId);
    renderProjectDetail(projectsState.currentProject);
    toast('Task deleted', 'success');
  } catch (e) { toast('Failed to delete task', 'error'); }
}

function openTaskDetail(taskId) {
  const task = projectsState.currentProject?.tasks.find(t => t.id === taskId);
  if (!task) return;
  openModal('Task Details', `
    <div class="form-group"><label>Title</label><input id="td-title" value="${task.title}" /></div>
    <div class="form-group"><label>Description</label><textarea id="td-desc">${task.description || ''}</textarea></div>
    <div class="form-row">
      <div class="form-group"><label>Priority</label>
        <select id="td-priority">
          <option value="low" ${task.priority==='low'?'selected':''}>🟢 Low</option>
          <option value="medium" ${task.priority==='medium'?'selected':''}>🟡 Medium</option>
          <option value="high" ${task.priority==='high'?'selected':''}>🔴 High</option>
        </select>
      </div>
      <div class="form-group"><label>Status</label>
        <select id="td-status">
          <option value="todo" ${task.status==='todo'?'selected':''}>📋 To Do</option>
          <option value="inprogress" ${task.status==='inprogress'?'selected':''}>⚙️ In Progress</option>
          <option value="done" ${task.status==='done'?'selected':''}>✅ Done</option>
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Assign To</label>
        <select id="td-assign">
          <option value="">Unassigned</option>
          ${projectsState.users.map(u => `<option value="${u.id}" ${task.assigned_to===u.id?'selected':''}>${u.name} (${u.role})</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>Due Date</label><input type="date" id="td-due" value="${task.due_date || ''}" /></div>
    </div>
    <button class="btn btn-primary btn-full" id="td-save">Save Changes</button>
  `);
  document.getElementById('td-save').addEventListener('click', async () => {
    try {
      const updated = await api(`/tasks/${taskId}`, { method: 'PUT', body: {
        title: document.getElementById('td-title').value,
        description: document.getElementById('td-desc').value,
        assigned_to: document.getElementById('td-assign').value || null,
        priority: document.getElementById('td-priority').value,
        status: document.getElementById('td-status').value,
        due_date: document.getElementById('td-due').value || null,
      }});
      const idx = projectsState.currentProject.tasks.findIndex(t => t.id === taskId);
      projectsState.currentProject.tasks[idx] = updated;
      renderProjectDetail(projectsState.currentProject);
      closeModal(); toast('Task updated!', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
}

function openNewTaskModal(projectId) {
  openModal('Add New Task', `
    <div class="form-group"><label>Task Title</label><input id="nt-title" placeholder="e.g. Pour concrete foundation" /></div>
    <div class="form-group"><label>Description</label><textarea id="nt-desc" placeholder="Details about this task…"></textarea></div>
    <div class="form-row">
      <div class="form-group"><label>Priority</label>
        <select id="nt-priority"><option value="low">🟢 Low</option><option value="medium" selected>🟡 Medium</option><option value="high">🔴 High</option></select>
      </div>
      <div class="form-group"><label>Due Date</label><input type="date" id="nt-due" /></div>
    </div>
    <div class="form-group"><label>Assign To</label>
      <select id="nt-assign">
        <option value="">Unassigned</option>
        ${projectsState.users.map(u => `<option value="${u.id}">${u.name} (${u.role})</option>`).join('')}
      </select>
    </div>
    <button class="btn btn-primary btn-full" id="nt-save">Add Task</button>
  `);
  document.getElementById('nt-save').addEventListener('click', async () => {
    const title = document.getElementById('nt-title').value.trim();
    if (!title) return toast('Task title is required', 'error');
    try {
      const task = await api('/tasks', { method: 'POST', body: {
        project_id: projectId,
        title,
        description: document.getElementById('nt-desc').value,
        priority: document.getElementById('nt-priority').value,
        due_date: document.getElementById('nt-due').value || null,
        assigned_to: document.getElementById('nt-assign').value || null,
      }});
      projectsState.currentProject.tasks.push(task);
      renderProjectDetail(projectsState.currentProject);
      closeModal(); toast('Task added!', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
}

function openNewProjectModal() {
  openModal('New Project', `
    <div class="form-group"><label>Project Name</label><input id="np-name" placeholder="e.g. Downtown Office Complex" /></div>
    <div class="form-row">
      <div class="form-group"><label>Location / Site</label><input id="np-loc" placeholder="e.g. 123 Main St" /></div>
      <div class="form-group"><label>Deadline</label><input type="date" id="np-deadline" /></div>
    </div>
    <div class="form-group"><label>Description</label><textarea id="np-desc" placeholder="Project overview…"></textarea></div>
    <button class="btn btn-primary btn-full" id="np-save">Create Project</button>
  `);
  document.getElementById('np-save').addEventListener('click', async () => {
    const name = document.getElementById('np-name').value.trim();
    if (!name) return toast('Project name is required', 'error');
    try {
      const project = await api('/projects', { method: 'POST', body: {
        name, location: document.getElementById('np-loc').value,
        description: document.getElementById('np-desc').value,
        deadline: document.getElementById('np-deadline').value || null,
      }});
      projectsState.projects.unshift({ ...project, task_count: 0, done_count: 0 });
      renderProjectsGrid('all');
      closeModal(); toast('Project created!', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
}

function openEditProjectModal(projectId) {
  const p = projectsState.currentProject;
  openModal('Edit Project', `
    <div class="form-group"><label>Project Name</label><input id="ep-name" value="${p.name}" /></div>
    <div class="form-row">
      <div class="form-group"><label>Location</label><input id="ep-loc" value="${p.location || ''}" /></div>
      <div class="form-group"><label>Deadline</label><input type="date" id="ep-deadline" value="${p.deadline || ''}" /></div>
    </div>
    <div class="form-group"><label>Status</label>
      <select id="ep-status">
        <option value="active" ${p.status==='active'?'selected':''}>Active</option>
        <option value="paused" ${p.status==='paused'?'selected':''}>Paused</option>
        <option value="completed" ${p.status==='completed'?'selected':''}>Completed</option>
      </select>
    </div>
    <div class="form-group"><label>Description</label><textarea id="ep-desc">${p.description || ''}</textarea></div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-primary btn-full" id="ep-save">Save Changes</button>
      <button class="btn btn-danger" id="ep-delete">🗑 Delete</button>
    </div>
  `);
  document.getElementById('ep-save').addEventListener('click', async () => {
    try {
      const updated = await api(`/projects/${projectId}`, { method: 'PUT', body: {
        name: document.getElementById('ep-name').value,
        location: document.getElementById('ep-loc').value,
        description: document.getElementById('ep-desc').value,
        status: document.getElementById('ep-status').value,
        deadline: document.getElementById('ep-deadline').value || null,
      }});
      projectsState.currentProject = { ...projectsState.currentProject, ...updated };
      renderProjectDetail(projectsState.currentProject);
      closeModal(); toast('Project updated!', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
  document.getElementById('ep-delete').addEventListener('click', async () => {
    if (!confirm('Delete this project and all its tasks?')) return;
    try {
      await api(`/projects/${projectId}`, { method: 'DELETE' });
      projectsState.projects = projectsState.projects.filter(p => p.id !== projectId);
      renderProjects(); closeModal(); toast('Project deleted', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
}
