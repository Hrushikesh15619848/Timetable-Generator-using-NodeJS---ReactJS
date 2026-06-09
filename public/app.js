// Application State Cache
let appState = {
  periods: [],
  classes: [],
  teachers: [],
  allotments: [],
  timetable: []
};

const DAYS_OF_WEEK = [
  { id: 1, name: "Monday" },
  { id: 2, name: "Tuesday" },
  { id: 3, name: "Wednesday" },
  { id: 4, name: "Thursday" },
  { id: 5, name: "Friday" },
  { id: 6, name: "Saturday" }
];

// Helper to get ordinal suffix
function getOrdinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
}

// DOM Elements Reference
const el = {
  // Routing
  navLinks: document.querySelectorAll('.nav-item'),
  sections: document.querySelectorAll('.dashboard-section'),
  sectionTitle: document.getElementById('section-title'),
  sectionDesc: document.getElementById('section-desc'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),

  // Stats
  statPeriods: document.getElementById('stat-periods-count'),
  statClasses: document.getElementById('stat-classes-count'),
  statTeachers: document.getElementById('stat-teachers-count'),

  // Section 1: Periods Config
  inputPeriodsCount: document.getElementById('input-periods-count'),
  btnApplyPeriods: document.getElementById('btn-apply-periods'),
  formPeriodsList: document.getElementById('form-periods-list'),
  periodsBuilderRows: document.getElementById('periods-builder-rows'),

  // Section 2: Class Master
  formClass: document.getElementById('form-add-class'),
  inputClassName: document.getElementById('input-class-name'),
  inputClassSection: document.getElementById('input-class-section'),
  classesContainer: document.getElementById('classes-list-container'),

  // Section 3: Teachers Master
  formTeacher: document.getElementById('form-add-teacher'),
  inputTeacherName: document.getElementById('input-teacher-name'),
  teachersContainer: document.getElementById('teachers-list-container'),

  // Section 4: Allotments
  formAllotment: document.getElementById('form-add-allotment'),
  selectAllotTeacher: document.getElementById('select-allot-teacher'),
  selectAllotClass: document.getElementById('select-allot-class'),
  inputAllotSubject: document.getElementById('input-allot-subject'),
  inputAllotPeriods: document.getElementById('input-allot-periods'),
  allotmentsContainer: document.getElementById('allotments-list-container'),

  // Section 5: View Timetable / Generator
  btnGenerate: document.getElementById('btn-generate-timetable'),
  generationReportCard: document.getElementById('generation-report-card'),
  reportSummaryMsg: document.getElementById('report-summary-msg'),
  reportItemsContainer: document.getElementById('report-items-container'),
  viewFilterType: document.getElementById('view-filter-type'),
  viewFilterTarget: document.getElementById('view-filter-target'),
  filterTargetLabel: document.getElementById('filter-target-label'),
  timetableGridBody: document.getElementById('timetable-grid-body'),

  // Toasts
  toastContainer: document.getElementById('toast-container')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupRouting();
  setupTheme();
  setupEventListeners();
  loadData();
});

// 1. Theme Configuration
function setupTheme() {
  const currentTheme = localStorage.getItem('theme') || 'dark';
  if (currentTheme === 'light') {
    document.body.classList.replace('dark-theme', 'light-theme');
    el.themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i> <span>Dark Mode</span>';
  } else {
    document.body.classList.replace('light-theme', 'dark-theme');
    el.themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i> <span>Light Mode</span>';
  }

  el.themeToggleBtn.addEventListener('click', () => {
    if (document.body.classList.contains('dark-theme')) {
      document.body.classList.replace('dark-theme', 'light-theme');
      localStorage.setItem('theme', 'light');
      el.themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i> <span>Dark Mode</span>';
      showToast('Theme switched', 'Using light mode theme.', 'success');
    } else {
      document.body.classList.replace('light-theme', 'dark-theme');
      localStorage.setItem('theme', 'dark');
      el.themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i> <span>Light Mode</span>';
      showToast('Theme switched', 'Using dark mode theme.', 'success');
    }
  });
}

// 2. Client Side Wizard SPA Routing
function setupRouting() {
  function handleRoute() {
    const hash = window.location.hash || '#periods';
    
    el.sections.forEach(sec => sec.classList.remove('active-section'));
    el.navLinks.forEach(lnk => lnk.classList.remove('active'));

    const activeLink = document.querySelector(`.nav-item[href="${hash}"]`);
    if (activeLink) activeLink.classList.add('active');

    const targetSectionId = 'section-' + hash.substring(1);
    const targetSection = document.getElementById(targetSectionId);
    if (targetSection) {
      targetSection.classList.add('active-section');
    }

    // Dynamic headers text
    switch (hash) {
      case '#periods':
        el.sectionTitle.innerText = "Periods Setup";
        el.sectionDesc.innerText = "Define school periods count, timings, and breaks.";
        break;
      case '#classes':
        el.sectionTitle.innerText = "Class Registry";
        el.sectionDesc.innerText = "Enter class names and sections to configure academic groups.";
        break;
      case '#teachers':
        el.sectionTitle.innerText = "Teachers Registry";
        el.sectionDesc.innerText = "Add full names of faculty members in the master database.";
        break;
      case '#allotments':
        el.sectionTitle.innerText = "Subject Allotment";
        el.sectionDesc.innerText = "Assign subjects and target weekly periods to teachers.";
        break;
      case '#dashboard':
        el.sectionTitle.innerText = "Timetable Dashboard";
        el.sectionDesc.innerText = "Generate and inspect the generated schedules grid.";
        break;
    }
  }

  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}

// 3. API Loaders & Synchronization
async function loadData() {
  try {
    const response = await fetch('/api/data');
    if (!response.ok) throw new Error('API server error.');
    
    const db = await response.json();
    appState = db;

    // Refresh display
    updateStats();
    populateSelectDropdowns();
    renderActiveFilterOptions();
    
    // Setup Period rows setup builder on first load if state already exists
    const storedCount = appState.periods.length || 10;
    el.inputPeriodsCount.value = storedCount;
    renderPeriodsBuilder(storedCount);

    renderClassesList();
    renderTeachersList();
    renderAllotmentsTable();
    renderTimetableGrid();
  } catch (err) {
    console.error(err);
    showToast('Data Error', 'Could not fetch database records.', 'error');
  }
}

function updateStats() {
  el.statPeriods.innerText = appState.periods.length;
  el.statClasses.innerText = appState.classes.length;
  el.statTeachers.innerText = appState.teachers.length;
}

// Populate target selections inside Allotment form dropdowns
function populateSelectDropdowns() {
  el.selectAllotTeacher.innerHTML = '<option value="">-- Select Teacher --</option>' +
    appState.teachers.map(t => `<option value="${t.id}">${t.name}</option>`).join('');

  el.selectAllotClass.innerHTML = '<option value="">-- Select Class --</option>' +
    appState.classes.map(c => `<option value="${c.id}">${c.name} - Sec ${c.section}</option>`).join('');
}

// Render active filters in Timetable Grid View
function renderActiveFilterOptions() {
  const type = el.viewFilterType.value;
  let optionsHtml = '';
  
  if (type === 'class') {
    el.filterTargetLabel.innerText = 'Choose Class & Section';
    optionsHtml = appState.classes.map((item, idx) => 
      `<option value="${item.id}" ${idx === 0 ? 'selected' : ''}>${item.name} - Sec ${item.section}</option>`
    ).join('');
  } else if (type === 'teacher') {
    el.filterTargetLabel.innerText = 'Choose Teacher';
    optionsHtml = appState.teachers.map((item, idx) => 
      `<option value="${item.id}" ${idx === 0 ? 'selected' : ''}>${item.name}</option>`
    ).join('');
  }

  el.viewFilterTarget.innerHTML = optionsHtml;
}

// 4. Wizard View Renderers

// Sequence rows periods configuration inputs
function renderPeriodsBuilder(count) {
  let html = '';
  for (let i = 1; i <= count; i++) {
    const existing = appState.periods[i - 1] || {};
    
    // Guesses for timings & labels based on standard inputs
    let name = existing.name || '';
    if (!name) {
      if (i === 3) name = "Short Break";
      else if (i === 6) name = "Interval";
      else {
        const periodNum = i > 6 ? i - 2 : i > 3 ? i - 1 : i;
        name = `${periodNum}${getOrdinal(periodNum)} Period`;
      }
    }

    let start = existing.startTime || '';
    if (!start) {
      if (i === 1) start = "08:00";
      else if (i === 2) start = "08:30";
      else if (i === 3) start = "09:00";
      else if (i === 4) start = "09:15";
      else if (i === 5) start = "09:45";
      else if (i === 6) start = "10:15";
      else if (i === 7) start = "10:45";
      else if (i === 8) start = "11:15";
      else if (i === 9) start = "11:45";
      else if (i === 10) start = "12:15";
    }

    let end = existing.endTime || '';
    if (!end) {
      if (i === 1) end = "08:30";
      else if (i === 2) end = "09:00";
      else if (i === 3) end = "09:15";
      else if (i === 4) end = "09:45";
      else if (i === 5) end = "10:15";
      else if (i === 6) end = "10:45";
      else if (i === 7) end = "11:15";
      else if (i === 8) end = "11:45";
      else if (i === 9) end = "12:15";
      else if (i === 10) end = "12:45";
    }

    const isBreak = existing.hasOwnProperty('isBreak') ? existing.isBreak : (i === 3 || i === 6);

    html += `
      <tr>
        <td><span class="seq-indicator">${i}</span></td>
        <td><input type="text" class="form-input row-p-name" data-idx="${i}" value="${name}" placeholder="e.g. 1st Period" required></td>
        <td><input type="time" class="form-input row-p-start" data-idx="${i}" value="${start}" required></td>
        <td><input type="time" class="form-input row-p-end" data-idx="${i}" value="${end}" required></td>
        <td class="center-align">
          <input type="checkbox" class="break-checkbox row-p-break" data-idx="${i}" ${isBreak ? 'checked' : ''}>
        </td>
      </tr>
    `;
  }
  el.periodsBuilderRows.innerHTML = html;
}

// Section 2: Render Classes Cards list
function renderClassesList() {
  if (appState.classes.length === 0) {
    el.classesContainer.innerHTML = `<p class="text-muted">No classes registered yet. Complete Step 2.</p>`;
    return;
  }
  el.classesContainer.innerHTML = appState.classes.map(c => `
    <div class="list-entity-card animate-fade-in">
      <div>
        <h4>${c.name}</h4>
        <span>Section ${c.section}</span>
      </div>
      <button class="btn-delete-item delete-class-btn" data-id="${c.id}" title="Remove Class">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    </div>
  `).join('');

  // Bind deletes
  document.querySelectorAll('.delete-class-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteEntity('classes', btn.getAttribute('data-id')));
  });
}

// Section 3: Render Teachers Roster
function renderTeachersList() {
  if (appState.teachers.length === 0) {
    el.teachersContainer.innerHTML = `<p class="text-muted">No teachers registered yet. Complete Step 3.</p>`;
    return;
  }
  el.teachersContainer.innerHTML = appState.teachers.map(t => `
    <div class="list-entity-card animate-fade-in">
      <div>
        <h4>${t.name}</h4>
        <span>Teacher ID: ${t.id}</span>
      </div>
      <button class="btn-delete-item delete-teacher-btn" data-id="${t.id}" title="Remove Teacher">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    </div>
  `).join('');

  // Bind deletes
  document.querySelectorAll('.delete-teacher-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteEntity('teachers', btn.getAttribute('data-id')));
  });
}

// Section 4: Render Allotments Table
function renderAllotmentsTable() {
  if (appState.allotments.length === 0) {
    el.allotmentsContainer.innerHTML = `
      <tr>
        <td colspan="5" class="center-align text-muted">No subject workloads allotted yet. Configure in Step 4.</td>
      </tr>
    `;
    return;
  }

  let html = '';
  appState.allotments.forEach(allot => {
    const teacher = appState.teachers.find(t => t.id === allot.teacherId)?.name || 'Deleted Teacher';
    const targetClass = appState.classes.find(c => c.id === allot.classId);
    const className = targetClass ? `${targetClass.name} - Sec ${targetClass.section}` : 'Deleted Class';
    
    html += `
      <tr>
        <td><strong>${teacher}</strong></td>
        <td>${className}</td>
        <td>${allot.subject}</td>
        <td><span class="allot-badge">${allot.periodsPerWeek} periods</span></td>
        <td>
          <button class="btn-delete-item delete-allot-btn" data-id="${allot.id}" title="Remove allotment">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  });

  el.allotmentsContainer.innerHTML = html;

  // Bind deletes
  document.querySelectorAll('.delete-allot-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteEntity('allotments', btn.getAttribute('data-id')));
  });
}

// Delete Entity helper CRUD triggers
async function deleteEntity(type, id) {
  if (!confirm('Are you sure? Removing this item will cascade delete all linked timetables/allotments.')) return;
  try {
    const res = await fetch(`/api/${type}/${id}`, { method: 'DELETE' });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error);
    showToast('Deleted Successful', 'Item removed from database registry.', 'success');
    loadData();
  } catch (err) {
    showToast('Delete failed', err.message, 'error');
  }
}

// Section 5: Render Timetable Schedule Grid
function renderTimetableGrid() {
  const filterType = el.viewFilterType.value;
  const filterVal = el.viewFilterTarget.value;

  if (appState.periods.length === 0) {
    el.timetableGridBody.innerHTML = `
      <tr>
        <td colspan="6" class="center-align text-muted" style="height: 180px; padding: 40px 0;">
          <i class="fa-solid fa-hourglass-empty" style="font-size: 2.5rem; margin-bottom: 12px; display: block;"></i>
          Define your Timetable Periods (Step 1) to build schedule grid.
        </td>
      </tr>
    `;
    return;
  }

  if (!filterVal) {
    el.timetableGridBody.innerHTML = `
      <tr>
        <td colspan="6" class="center-align text-muted" style="height: 180px; padding: 40px 0;">
          <i class="fa-solid fa-circle-info" style="font-size: 2.5rem; margin-bottom: 12px; display: block;"></i>
          Choose a Class or Teacher schedule target to inspect the grid.
        </td>
      </tr>
    `;
    return;
  }

  // Filter schedules matching our target query
  const filteredSchedule = appState.timetable.filter(item => {
    if (filterType === 'class') return item.classId === filterVal;
    if (filterType === 'teacher') return item.teacherId === filterVal;
    return false;
  });

  let htmlRows = '';

  appState.periods.forEach(period => {
    htmlRows += `<tr>`;
    
    // Col 1: Timing
    htmlRows += `
      <td>
        <div class="time-slot-label">
          <span class="time-slot-title">${period.name}</span>
          <span class="time-slot-range">${period.startTime} - ${period.endTime}</span>
        </div>
      </td>
    `;

    if (period.isBreak) {
      // Break row spans columns Mon-Sat
      htmlRows += `
        <td colspan="6" class="break-row-cell">
          <i class="fa-solid fa-mug-hot"></i> BREAK: ${period.name} (${period.startTime} - ${period.endTime})
        </td>
      `;
    } else {
      // Standard slots Mon (1) to Sat (6)
      for (let day = 1; day <= 6; day++) {
        const cellEntry = filteredSchedule.find(item => item.day === day && item.periodId === period.id);
        
        htmlRows += `<td>`;
        if (cellEntry) {
          const teacher = appState.teachers.find(t => t.id === cellEntry.teacherId)?.name || 'Deleted Teacher';
          const targetClass = appState.classes.find(c => c.id === cellEntry.classId);
          const className = targetClass ? `${targetClass.name}-${targetClass.section}` : 'Deleted Class';

          htmlRows += `
            <div class="scheduled-card animate-fade-in">
              <span class="subject-name" title="${cellEntry.subject}">${cellEntry.subject}</span>
              <div class="card-bottom">
                <span class="teacher-tag"><i class="fa-solid fa-user-tie"></i> ${teacher}</span>
                <span class="class-badge">${className}</span>
              </div>
            </div>
          `;
        } else {
          htmlRows += `<div style="height: 100%; display:flex; align-items:center; justify-content:center; color: var(--text-muted); font-size:0.75rem;">FREE</div>`;
        }
        htmlRows += `</td>`;
      }
    }
    
    htmlRows += `</tr>`;
  });

  el.timetableGridBody.innerHTML = htmlRows;
}

// 5. Setup Action Listeners
function setupEventListeners() {
  // Periods Config count change handler
  el.btnApplyPeriods.addEventListener('click', () => {
    const count = parseInt(el.inputPeriodsCount.value, 10);
    if (isNaN(count) || count < 3 || count > 15) {
      showToast('Validation Warning', 'Periods count must be between 3 and 15.', 'error');
      return;
    }
    renderPeriodsBuilder(count);
    showToast('Applied Rows', `Generated setup blocks for ${count} periods.`, 'success');
  });

  // Periods Setup Form Submit Handler
  el.formPeriodsList.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const rows = document.querySelectorAll('#periods-builder-rows tr');
    const periods = [];
    
    rows.forEach(tr => {
      const name = tr.querySelector('.row-p-name').value;
      const startTime = tr.querySelector('.row-p-start').value;
      const endTime = tr.querySelector('.row-p-end').value;
      const isBreak = tr.querySelector('.row-p-break').checked;
      periods.push({ name, startTime, endTime, isBreak });
    });

    try {
      const response = await fetch('/api/periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periods })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      showToast('Periods Saved', 'Day schedule blocks saved successfully.', 'success');
      loadData();
      window.location.hash = '#classes';
    } catch (err) {
      showToast('Save Error', err.message, 'error');
    }
  });

  // Class Master Submit
  el.formClass.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.inputClassName.value;
    const section = el.inputClassSection.value;
    
    try {
      const response = await fetch('/api/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, section })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      showToast('Class Saved', `Successfully added ${name}-${section}`, 'success');
      el.formClass.reset();
      loadData();
    } catch (err) {
      showToast('Failed to save', err.message, 'error');
    }
  });

  // Teachers Master Submit
  el.formTeacher.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el.inputTeacherName.value;

    try {
      const response = await fetch('/api/teachers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      showToast('Teacher Saved', `Successfully registered ${name}`, 'success');
      el.formTeacher.reset();
      loadData();
    } catch (err) {
      showToast('Failed to save', err.message, 'error');
    }
  });

  // Allotments Submit Handler
  el.formAllotment.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const payload = {
      teacherId: el.selectAllotTeacher.value,
      classId: el.selectAllotClass.value,
      subject: el.inputAllotSubject.value,
      periodsPerWeek: parseInt(el.inputAllotPeriods.value, 10)
    };

    try {
      const response = await fetch('/api/allotments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      showToast('Allotment Saved', 'Subject load allocated successfully.', 'success');
      el.formAllotment.reset();
      loadData();
    } catch (err) {
      showToast('Allotment Failed', err.message, 'error');
    }
  });

  // Filters Event Triggers in Timetable tab
  el.viewFilterType.addEventListener('change', () => {
    renderActiveFilterOptions();
    renderTimetableGrid();
  });
  el.viewFilterTarget.addEventListener('change', renderTimetableGrid);

  // Auto-Generate Click Handler
  el.btnGenerate.addEventListener('click', async () => {
    el.btnGenerate.disabled = true;
    el.btnGenerate.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';

    try {
      const response = await fetch('/api/generate', { method: 'POST' });
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error);

      showToast('Timetable Generated', 'A new clash-free weekly schedule has been built.', 'success');
      
      // Load reports warnings if any
      if (data.unscheduledCount > 0) {
        el.reportSummaryMsg.innerText = `The scheduling engine encountered load constraints. The following ${data.unscheduledCount} workload requirements could not be placed:`;
        el.reportItemsContainer.innerHTML = data.unscheduledList.map(item => `
          <div class="warning-report-item">
            <i class="fa-solid fa-circle-xmark"></i>
            <span>Allotment Limit: <strong>${item.teacher}</strong> teaching <strong>${item.subject}</strong> for Class <strong>${item.class}</strong> has no available free slots.</span>
          </div>
        `).join('');
        el.generationReportCard.classList.remove('hidden');
      } else {
        el.generationReportCard.classList.add('hidden');
      }

      await loadData();
    } catch (err) {
      console.error(err);
      showToast('Generation Failure', err.message, 'error');
    } finally {
      el.btnGenerate.disabled = false;
      el.btnGenerate.innerHTML = '<i class="fa-solid fa-gears"></i> Generate Timetable';
    }
  });
}

// Toast System
function showToast(title, message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast-error' : 'toast-success'}`;
  
  const icon = type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-check';
  
  toast.innerHTML = `
    <div class="toast-icon">
      <i class="fa-solid ${icon}"></i>
    </div>
    <div class="toast-content">
      <h5>${title}</h5>
      <p>${message}</p>
    </div>
  `;

  el.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}
