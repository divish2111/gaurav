// Auth UI logic
document.getElementById('go-register').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('register-form').classList.remove('hidden');
});
document.getElementById('go-login').addEventListener('click', e => {
  e.preventDefault();
  document.getElementById('register-form').classList.add('hidden');
  document.getElementById('login-form').classList.remove('hidden');
});

document.getElementById('login-btn').addEventListener('click', async () => {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');
  if (!email || !password) { errEl.textContent = 'Please fill in all fields.'; errEl.classList.remove('hidden'); return; }
  const btn = document.getElementById('login-btn');
  btn.textContent = 'Signing in…'; btn.disabled = true;
  try {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    saveAuth(data.token, data.user);
    showApp();
  } catch (e) {
    errEl.textContent = e.message; errEl.classList.remove('hidden');
  } finally { btn.textContent = 'Sign In'; btn.disabled = false; }
});

document.getElementById('register-btn').addEventListener('click', async () => {
  const name = document.getElementById('reg-name').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const role = document.getElementById('reg-role').value;
  const errEl = document.getElementById('reg-error');
  errEl.classList.add('hidden');
  if (!name || !email || !password) { errEl.textContent = 'Name, email and password are required.'; errEl.classList.remove('hidden'); return; }
  if (password.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; errEl.classList.remove('hidden'); return; }
  const btn = document.getElementById('register-btn');
  btn.textContent = 'Creating account…'; btn.disabled = true;
  try {
    const data = await api('/auth/register', { method: 'POST', body: { name, email, password, role, phone } });
    saveAuth(data.token, data.user);
    showApp();
  } catch (e) {
    errEl.textContent = e.message; errEl.classList.remove('hidden');
  } finally { btn.textContent = 'Create Account'; btn.disabled = false; }
});

// Enter key support
document.getElementById('login-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('login-btn').click();
});
document.getElementById('reg-password').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('register-btn').click();
});
