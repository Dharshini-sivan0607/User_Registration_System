const API = 'http://localhost:5000/api';

// ── Page Navigation ──────────────────────────────
const pages = {
  register: document.getElementById('page-register'),
  login:    document.getElementById('page-login'),
  profile:  document.getElementById('page-profile'),
};

function showPage(name) {
  Object.values(pages).forEach(p => p.classList.add('hidden'));
  pages[name].classList.remove('hidden');
}

// ── Toast ────────────────────────────────────────
let toastTimer;
function showToast(message, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = `toast ${type}`;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3500);
}

// ── Avatar ───────────────────────────────────────
const COLORS = ['#534AB7', '#0F6E56', '#993C1D', '#185FA5', '#7B2FA0'];
function avatarColor(name) {
  let i = 0; for (const c of name) i += c.charCodeAt(0);
  return COLORS[i % COLORS.length];
}
function initials(name) {
  return name.trim().split(' ').filter(Boolean).map(n => n[0].toUpperCase()).slice(0,2).join('');
}

// ── API helper ───────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const res = await fetch(`${API}${endpoint}`, {
    ...options, credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return res.json();
}

// ── Error helpers ────────────────────────────────
function clearErrors(prefix) {
  document.querySelectorAll(`[id^="${prefix}"]`).forEach(el => el.textContent = '');
  document.querySelectorAll('input').forEach(el => el.classList.remove('error'));
}

function showErrors(errors, prefix) {
  Object.entries(errors).forEach(([field, msg]) => {
    const el = document.getElementById(`${prefix}${field}`);
    if (el) el.textContent = msg;
    const input = document.querySelector(`[name="${field}"]`);
    if (input) input.classList.add('error');
  });
}

// ── Password toggle ──────────────────────────────
document.querySelectorAll('.toggle-pass').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
  });
});

// ── Page switches ────────────────────────────────
document.getElementById('go-login').addEventListener('click', e => { e.preventDefault(); showPage('login'); });
document.getElementById('go-register').addEventListener('click', e => { e.preventDefault(); showPage('register'); });

// ── Register ─────────────────────────────────────
document.getElementById('register-form').addEventListener('submit', async e => {
  e.preventDefault(); clearErrors('err-');
  const btn = document.getElementById('reg-submit');
  btn.disabled = true; btn.classList.add('loading'); btn.textContent = 'Creating account…';
  try {
    const data = await apiFetch('/auth/register', {
      method: 'POST', body: Object.fromEntries(new FormData(e.target).entries())
    });
    if (!data.success) { showErrors(data.errors || { general: data.message }, 'err-'); }
    else { showToast(data.message, 'success'); renderProfile(data.user); showPage('profile'); e.target.reset(); }
  } catch { showErrors({ general: 'Network error. Is the server running?' }, 'err-'); }
  finally { btn.disabled = false; btn.classList.remove('loading'); btn.textContent = 'Create Account'; }
});

// ── Login ────────────────────────────────────────
document.getElementById('login-form').addEventListener('submit', async e => {
  e.preventDefault(); clearErrors('lerr-');
  const btn = document.getElementById('login-submit');
  btn.disabled = true; btn.classList.add('loading'); btn.textContent = 'Signing in…';
  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST', body: Object.fromEntries(new FormData(e.target).entries())
    });
    if (!data.success) { showErrors(data.errors || { general: data.message }, 'lerr-'); }
    else { showToast(data.message, 'success'); renderProfile(data.user); showPage('profile'); e.target.reset(); }
  } catch { showErrors({ general: 'Network error. Is the server running?' }, 'lerr-'); }
  finally { btn.disabled = false; btn.classList.remove('loading'); btn.textContent = 'Sign In'; }
});

// ── Logout ───────────────────────────────────────
document.getElementById('btn-logout').addEventListener('click', async () => {
  try { await apiFetch('/auth/logout', { method: 'POST' }); } catch {}
  showToast('Signed out successfully.', 'info');
  showPage('login');
});

// ── Render profile ───────────────────────────────
function renderProfile(user) {
  document.getElementById('profile-name').textContent    = user.name;
  document.getElementById('profile-username').textContent = `@${user.username}`;
  document.getElementById('profile-email').textContent   = user.email;
  document.getElementById('profile-uname').textContent   = `@${user.username}`;
  document.getElementById('profile-id').textContent      = `#${user._id.slice(-6)}`;
  document.getElementById('profile-joined').textContent  = new Date(user.createdAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric'
  });
  document.getElementById('profile-bio').textContent = user.bio || '';
  const av = document.getElementById('profile-avatar');
  av.textContent = initials(user.name);
  av.style.background = avatarColor(user.name);
  document.getElementById('edit-name').value = user.name;
  document.getElementById('edit-bio').value  = user.bio || '';
}

// ── Edit profile toggle ──────────────────────────
document.getElementById('btn-edit-profile').addEventListener('click', () => {
  document.getElementById('profile-view').classList.add('hidden');
  document.getElementById('profile-edit').classList.remove('hidden');
});

document.getElementById('btn-cancel-edit').addEventListener('click', () => {
  document.getElementById('profile-edit').classList.add('hidden');
  document.getElementById('profile-view').classList.remove('hidden');
  clearErrors('eerr-'); clearErrors('perr-');
});

// ── Update profile ───────────────────────────────
document.getElementById('edit-form').addEventListener('submit', async e => {
  e.preventDefault(); clearErrors('eerr-');
  const btn = document.getElementById('edit-submit');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const data = await apiFetch('/user/profile', {
      method: 'PUT', body: Object.fromEntries(new FormData(e.target).entries())
    });
    if (!data.success) { showErrors(data.errors || { name: data.message }, 'eerr-'); }
    else {
      renderProfile(data.user);
      document.getElementById('profile-edit').classList.add('hidden');
      document.getElementById('profile-view').classList.remove('hidden');
      showToast('Profile updated!', 'success');
    }
  } catch { showErrors({ name: 'Network error.' }, 'eerr-'); }
  finally { btn.disabled = false; btn.textContent = 'Save Changes'; }
});

// ── Change password ──────────────────────────────
document.getElementById('password-form').addEventListener('submit', async e => {
  e.preventDefault(); clearErrors('perr-');
  const btn = document.getElementById('pass-submit');
  btn.disabled = true; btn.textContent = 'Updating…';
  try {
    const data = await apiFetch('/user/password', {
      method: 'PUT', body: Object.fromEntries(new FormData(e.target).entries())
    });
    if (!data.success) { showErrors(data.errors || { currentPassword: data.message }, 'perr-'); }
    else { e.target.reset(); showToast('Password updated successfully!', 'success'); }
  } catch { showErrors({ currentPassword: 'Network error.' }, 'perr-'); }
  finally { btn.disabled = false; btn.textContent = 'Update Password'; }
});

// ── Init: check session on load ──────────────────
(async () => {
  try {
    const data = await apiFetch('/auth/me');
    if (data.success) { renderProfile(data.user); showPage('profile'); }
    else showPage('register');
  } catch { showPage('register'); }
})();