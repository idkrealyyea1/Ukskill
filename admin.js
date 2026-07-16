'use strict';

/* ==============================
   UK ENGLISH SKILLS — ADMIN DASHBOARD
   ============================== */

// ==============================
// CONFIGURATION
// ==============================
const STORAGE = {
  CREDS: 'ukes_admin_creds',
  SESSION: 'ukes_admin_session',
  GS_URL: 'ukes_google_script_url',
  REGISTRATIONS: 'ukes_registrations'
};

const DEFAULT_CREDS = { username: 'admin', password: 'ukes2025' };

// ==============================
// STATE
// ==============================
let allStudents = [];
let currentPage = 'overview';
let sortState = { field: '', dir: 1 };
let searchQuery = '';

// ==============================
// UTILITIES
// ==============================
function $(sel, ctx = document) { return ctx.querySelector(sel); }
function $$(sel, ctx = document) { return Array.from(ctx.querySelectorAll(sel)); }

function escapeHtml(str) {
  if (str == null) return '—';
  return String(str)
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, ''');
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return iso; }
}

function showToast(message, type = 'info') {
  const container = $('#toast-container') || createToastContainer();
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${escapeHtml(message)}</span>
    <button class="toast-close" aria-label="Dismiss">&times;</button>
  `;
  toast.querySelector('.toast-close').onclick = () => removeToast(toast);
  container.appendChild(toast);
  setTimeout(() => removeToast(toast), 5000);
}

function createToastContainer() {
  const c = document.createElement('div');
  c.id = 'toast-container';
  c.className = 'toast-container';
  document.body.appendChild(c);
  return c;
}

function removeToast(toast) {
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

// ==============================
// CREDENTIALS & SESSION
// ==============================
function getCredentials() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE.CREDS) || 'null');
    return stored || DEFAULT_CREDS;
  } catch { return DEFAULT_CREDS; }
}

function setCredentials(user, pass) {
  const creds = getCredentials();
  if (user) creds.username = user;
  if (pass) creds.password = pass;
  localStorage.setItem(STORAGE.CREDS, JSON.stringify(creds));
}

function getGoogleScriptUrl() {
  return localStorage.getItem(STORAGE.GS_URL) || '';
}

function setGoogleScriptUrl(url) {
  localStorage.setItem(STORAGE.GS_URL, url);
}

function isLoggedIn() {
  return sessionStorage.getItem(STORAGE.SESSION) === 'true';
}

function login() {
  sessionStorage.setItem(STORAGE.SESSION, 'true');
}

function logout() {
  sessionStorage.removeItem(STORAGE.SESSION);
  showPage('login');
  $('#login-form').reset();
  showToast('Signed out successfully', 'success');
}

// ==============================
// LOCAL STORAGE REGISTRATIONS
// ==============================
function getStoredRegistrations() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE.REGISTRATIONS) || '[]');
  } catch { return []; }
}

function saveRegistrations(regs) {
  localStorage.setItem(STORAGE.REGISTRATIONS, JSON.stringify(regs));
}

function addRegistration(data) {
  const regs = getStoredRegistrations();
  regs.unshift({ ...data, timestamp: new Date().toISOString() });
  saveRegistrations(regs);
  return regs;
}

// ==============================
// FETCH STUDENTS
// ==============================
async function fetchStudents() {
  const url = getGoogleScriptUrl();
  if (url && !url.includes('YOUR_GOOGLE_APPS_SCRIPT_URL')) {
    try {
      const res = await fetch(url + '?action=read');
      if (res.ok) {
        const data = await res.json();
        allStudents = Array.isArray(data) ? data : [];
        return allStudents;
      }
    } catch (e) {
      console.warn('GAS fetch failed, using localStorage:', e);
    }
  }
  allStudents = getStoredRegistrations();
  return allStudents;
}

// ==============================
// PAGE MANAGEMENT
// ==============================
function showPage(page) {
  $$('.page').forEach(p => p.classList.remove('active'));
  $$('.nav-item').forEach(n => n.classList.remove('active'));

  const targetPage = $(`#page-${page}`);
  const targetNav = $(`.nav-item[data-page="${page}"]`);

  if (targetPage) targetPage.classList.add('active');
  if (targetNav) targetNav.classList.add('active');
  if (page === 'login') {
    $('#login-screen')?.classList.remove('hidden');
    $('#dashboard')?.classList.remove('visible');
  } else {
    $('#login-screen')?.classList.add('hidden');
    $('#dashboard')?.classList.add('visible');
  }

  currentPage = page;

  // Close mobile sidebar
  $('.sidebar')?.classList.remove('open');
  $('.sidebar-overlay')?.classList.remove('show');
}

function initNavigation() {
  $$('.nav-item[data-page]').forEach(link => {
    link.onclick = () => {
      const page = link.dataset.page;
      showPage(page);
      loadPageData(page);
    };
  });

  $('#logout-btn')?.addEventListener('click', logout);
  $('#mobile-menu-btn')?.addEventListener('click', () => {
    $('.sidebar')?.classList.toggle('open');
    $('.sidebar-overlay')?.classList.toggle('show');
  });
  $('.sidebar-overlay')?.addEventListener('click', () => {
    $('.sidebar')?.classList.remove('open');
    $('.sidebar-overlay')?.classList.remove('show');
  });
}

function loadPageData(page) {
  switch (page) {
    case 'overview': updateOverview(); break;
    case 'students': renderStudents(); break;
    case 'courses': renderCourseStats(); break;
    case 'settings': loadSettings(); break;
  }
}

// ==============================
// LOGIN FORM
// ==============================
function initLogin() {
  const form = $('#login-form');
  const error = $('#login-error');
  const btn = $('.btn-login');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = $('#login-user')?.value?.trim();
    const pass = $('#login-pass')?.value;
    const creds = getCredentials();

    btn?.classList.add('loading');
    error?.classList.remove('show');

    // Simulate network delay for better UX
    await new Promise(r => setTimeout(r, 400));

    if (user === creds.username && pass === creds.password) {
      login();
      showPage('overview');
      loadPageData('overview');
      $('#login-pass').value = '';
      showToast('Welcome back, Admin!', 'success');
    } else {
      if (error) {
        error.textContent = 'Invalid username or password';
        error.classList.add('show');
      }
      $('#login-pass').value = '';
    }
    btn?.classList.remove('loading');
  });
}

// ==============================
// OVERVIEW PAGE
// ==============================
function updateOverview() {
  const total = allStudents.length;
  const thisWeek = allStudents.filter(s => {
    const d = new Date(s.timestamp || s.dob);
    const now = new Date();
    return (now - d) < 7 * 24 * 60 * 60 * 1000;
  }).length;
  const coursesCount = new Set(allStudents.map(s => s.course).filter(Boolean)).size;
  const countriesCount = new Set(allStudents.map(s => s.nationality).filter(Boolean)).size;

  setText('#stat-total-students', total.toLocaleString());
  setText('#stat-new-reg', thisWeek.toLocaleString());
  setText('#stat-courses-count', coursesCount);
  setText('#stat-countries', countriesCount);

  // Recent activity
  const activityDiv = $('#recent-activity');
  if (!activityDiv) return;

  const recent = allStudents.slice().reverse().slice(0, 5);
  if (recent.length === 0) {
    activityDiv.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">📝</span>
        <h3>No registrations yet</h3>
        <p>Student applications will appear here</p>
      </div>
    `;
    return;
  }

  activityDiv.innerHTML = recent.map(s => `
    <div class="activity-item">
      <div class="activity-icon">📝</div>
      <div class="activity-text">
        <strong>${escapeHtml(s.firstName + ' ' + s.lastName)}</strong>
        registered for <span style="color:var(--gold)">${escapeHtml(s.course || 'N/A')}</span>
      </div>
      <div class="activity-time">${formatDate(s.timestamp)}</div>
    </div>
  `).join('');

  // Course stats on overview
  renderCourseStats('overview-course-stats', true);
}

// ==============================
// STUDENTS PAGE
// ==============================
function renderStudents() {
  const tbody = $('#students-tbody');
  const empty = $('#no-students');
  const search = $('#student-search');

  if (!tbody) return;

  let data = [...allStudents];

  // Search
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    data = data.filter(s =>
      (s.firstName + ' ' + s.lastName).toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      (s.course || '').toLowerCase().includes(q) ||
      (s.nationality || '').toLowerCase().includes(q)
    );
  }

  // Sort
  if (sortState.field) {
    data.sort((a, b) => {
      const av = a[sortState.field] || '';
      const bv = b[sortState.field] || '';
      return av > bv ? sortState.dir : av < bv ? -sortState.dir : 0;
    });
  } else {
    // Default: newest first
    data.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
  }

  // Update sort indicators
  $$('.sortable').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    if (th.dataset.sort === sortState.field) {
      th.classList.add(sortState.dir === 1 ? 'sorted-asc' : 'sorted-desc');
      th.setAttribute('aria-sort', sortState.dir === 1 ? 'ascending' : 'descending');
    } else {
      th.setAttribute('aria-sort', 'none');
    }
  });

  if (data.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'flex';
    return;
  }

  if (empty) empty.style.display = 'none';

  tbody.innerHTML = data.map(s => `
    <tr>
      <td class="student-name">${escapeHtml(s.firstName + ' ' + s.lastName)}</td>
      <td class="student-email">${escapeHtml(s.email || '—')}</td>
      <td>${escapeHtml(s.phone || '—')}</td>
      <td>${escapeHtml(s.nationality || '—')}</td>
      <td><span class="student-course">${escapeHtml(s.course || '—')}</span></td>
      <td>${escapeHtml(s.currentLevel || '—')}</td>
      <td>${escapeHtml(s.schedule || '—')}</td>
      <td class="student-date">${formatDate(s.timestamp)}</td>
      <td>
        <button class="action-btn delete" data-id="${s.timestamp || ''}" aria-label="Delete ${escapeHtml(s.firstName + ' ' + s.lastName)}" title="Delete">🗑️</button>
      </td>
    </tr>
  `).join('');

  // Delete buttons
  $$('.action-btn.delete', tbody).forEach(btn => {
    btn.onclick = () => deleteStudent(btn.dataset.id);
  });
}

function deleteStudent(timestamp) {
  if (!confirm('Delete this registration?')) return;
  allStudents = allStudents.filter(s => (s.timestamp || '') !== timestamp);
  saveRegistrations(allStudents);
  renderStudents();
  updateOverview();
  showToast('Registration deleted', 'success');
}

// Search handler
function initStudentSearch() {
  const search = $('#student-search');
  if (!search) return;
  let debounce;
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      searchQuery = search.value.trim();
      renderStudents();
    }, 150);
  });
}

// Sort handler
function initStudentSort() {
  $$('.sortable').forEach(th => {
    th.style.cursor = 'pointer';
    th.addEventListener('click', () => {
      const field = th.dataset.sort;
      if (sortState.field === field) {
        sortState.dir *= -1;
      } else {
        sortState.field = field;
        sortState.dir = 1;
      }
      renderStudents();
    });
  });
}

// Export CSV
function initExport() {
  $('#export-btn')?.addEventListener('click', () => {
    if (allStudents.length === 0) {
      showToast('No data to export', 'warning');
      return;
    }
    const headers = ['Timestamp', 'First Name', 'Last Name', 'Email', 'Phone', 'DOB', 'Nationality', 'Course', 'Current Level', 'Schedule', 'Start Date', 'Goals', 'Heard About', 'Special Reqs', 'Marketing'];
    const rows = allStudents.map(s => [
      s.timestamp || '', s.firstName || '', s.lastName || '', s.email || '',
      s.phone || '', s.dob || '', s.nationality || '', s.course || '',
      s.currentLevel || '', s.schedule || '', s.startDate || '', s.goals || '',
      s.hearAbout || '', s.specialReqs || '', s.marketing || ''
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ukes-students-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported successfully', 'success');
  });
}

// ==============================
// COURSE STATS
// ==============================
function renderCourseStats(containerId, isOverview = false) {
  const container = $(`#${containerId}`);
  if (!container) return;

  const courseMap = {};
  allStudents.forEach(s => {
    const course = s.course || 'Unspecified';
    if (!courseMap[course]) courseMap[course] = { count: 0, levels: new Set(), schedules: new Set() };
    courseMap[course].count++;
    if (s.currentLevel) courseMap[course].levels.add(s.currentLevel);
    if (s.schedule) courseMap[course].schedules.add(s.schedule);
  });

  const courses = Object.entries(courseMap)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, isOverview ? 5 : 50);

  if (courses.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding:40px 20px">
        <span class="empty-icon">📚</span>
        <h3>No course data yet</h3>
        <p>Registrations will populate this chart</p>
      </div>
    `;
    return;
  }

  const maxCount = Math.max(...courses.map(([, v]) => v.count));

  container.innerHTML = courses.map(([name, data]) => {
    const pct = maxCount ? (data.count / maxCount) * 100 : 0;
    return `
      <div class="course-stat-card">
        <div class="course-stat-header">
          <span class="course-stat-name">${escapeHtml(name)}</span>
          <span class="course-stat-count">${data.count}</span>
        </div>
        <div class="course-stat-bar">
          <div class="course-stat-fill" style="width:${pct}%"></div>
        </div>
        <div class="course-stat-meta">
          <span>${data.levels.size} level${data.levels.size !== 1 ? 's' : ''}</span>
          <span>${data.schedules.size} schedule${data.schedules.size !== 1 ? 's' : ''}</span>
        </div>
      </div>
    `;
  }).join('');
}

// ==============================
// SETTINGS PAGE
// ==============================
function loadSettings() {
  const url = getGoogleScriptUrl();
  const creds = getCredentials();

  $('#gs-script-url')?.value = url || '';
  $('#admin-user-setting')?.value = creds.username || '';
  $('#admin-pass-setting')?.value = '';
  $('#settings-saved')?.classList.remove('show');
}

function initSettings() {
  $('#save-settings')?.addEventListener('click', () => {
    const url = $('#gs-script-url')?.value?.trim();
    const user = $('#admin-user-setting')?.value?.trim();
    const pass = $('#admin-pass-setting')?.value;

    if (url) setGoogleScriptUrl(url);
    if (user) setCredentials(user, pass);

    const saved = $('#settings-saved');
    if (saved) {
      saved.classList.add('show');
      setTimeout(() => saved.classList.remove('show'), 3000);
    }
    showToast('Settings saved', 'success');

    // Reload students if URL changed
    if (url) {
      fetchStudents().then(() => {
        if (currentPage === 'overview') updateOverview();
        if (currentPage === 'students') renderStudents();
        if (currentPage === 'courses') renderCourseStats();
      });
    }
  });
}

// ==============================
// INITIALIZATION
// ==============================
async function initDashboard() {
  await fetchStudents();
  initNavigation();
  initLogin();
  initStudentSearch();
  initStudentSort();
  initExport();
  initSettings();

  // Load initial page
  loadPageData('overview');
}

function initApp() {
  if (isLoggedIn()) {
    showPage('overview');
    $('#dashboard')?.classList.add('visible');
    initDashboard();
  } else {
    showPage('login');
  }
}

// Start when DOM ready
document.addEventListener('DOMContentLoaded', initApp);

// Expose for debugging
window.UKESAdmin = {
  fetchStudents,
  addRegistration,
  getStudents: () => allStudents,
  logout
};