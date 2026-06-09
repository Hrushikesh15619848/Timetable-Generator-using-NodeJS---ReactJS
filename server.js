require('dotenv').config();
const express = require('express');
const mysql   = require('mysql2/promise');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Database connection pool ──────────────────────────────────────────────────
const DB_NAME = process.env.DB_NAME || 'school_timetable';

const db = mysql.createPool({
  host:               process.env.DB_HOST     || '127.0.0.1',
  port:               parseInt(process.env.DB_PORT || '3306', 10),
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           DB_NAME,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
});

// Shorthand query helper
async function q(sql, params = []) {
  const [rows] = await db.execute(sql, params);
  return rows;
}

// ── Unique ID generator ───────────────────────────────────────────────────────
function uid(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
}

// ── Schema initialisation ─────────────────────────────────────────────────────
async function initDB() {
  // Step 1: Create the database if it doesn't exist (connect without DB)
  const bootstrap = await mysql.createConnection({
    host:     process.env.DB_HOST     || '127.0.0.1',
    port:     parseInt(process.env.DB_PORT || '3306', 10),
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
  });
  await bootstrap.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await bootstrap.end();
  console.log(`✅ Database "${DB_NAME}" ready.`);

  // Step 2: Create tables using the pool (which is now connected to the DB)
  const tableSQL = [
    `CREATE TABLE IF NOT EXISTS periods (
      id         VARCHAR(32)  PRIMARY KEY,
      name       VARCHAR(100) NOT NULL,
      start_time VARCHAR(8)   NOT NULL,
      end_time   VARCHAR(8)   NOT NULL,
      is_break   TINYINT(1)   NOT NULL DEFAULT 0,
      sort_order INT          NOT NULL DEFAULT 0
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS sections (
      id   VARCHAR(32) PRIMARY KEY,
      name VARCHAR(20) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS classes (
      id      VARCHAR(32)  PRIMARY KEY,
      name    VARCHAR(100) NOT NULL,
      section VARCHAR(20)  NOT NULL,
      UNIQUE KEY uq_class_section (name, section)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS subjects (
      id   VARCHAR(32)  PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS teachers (
      id   VARCHAR(32)  PRIMARY KEY,
      name VARCHAR(150) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS allotments (
      id               VARCHAR(32)  PRIMARY KEY,
      teacher_id       VARCHAR(32)  NOT NULL,
      class_id         VARCHAR(32)  NOT NULL,
      subject          VARCHAR(100) NOT NULL,
      periods_per_week INT          NOT NULL DEFAULT 1,
      FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS timetable (
      id         VARCHAR(32)  PRIMARY KEY,
      class_id   VARCHAR(32)  NOT NULL,
      teacher_id VARCHAR(32)  NOT NULL,
      subject    VARCHAR(100) NOT NULL,
      period_id  VARCHAR(32)  NOT NULL,
      day        INT          NOT NULL,
      FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
      FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
      FOREIGN KEY (period_id)  REFERENCES periods(id)  ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  ];

  for (const stmt of tableSQL) {
    await db.query(stmt);
  }
  console.log('✅ All tables ready.');
}

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ════════════════════════════════════════════════════════════════════════════
//  GET /api/data  — full snapshot for the React frontend
// ════════════════════════════════════════════════════════════════════════════
app.get('/api/data', async (req, res) => {
  try {
    const [periods, sections, classes, subjects, teachers, allotments, timetable] = await Promise.all([
      q('SELECT id, name, start_time AS startTime, end_time AS endTime, is_break AS isBreak FROM periods ORDER BY sort_order'),
      q('SELECT id, name FROM sections ORDER BY name'),
      q('SELECT id, name, section FROM classes ORDER BY name, section'),
      q('SELECT id, name FROM subjects ORDER BY name'),
      q('SELECT id, name FROM teachers ORDER BY name'),
      q('SELECT id, teacher_id AS teacherId, class_id AS classId, subject, periods_per_week AS periodsPerWeek FROM allotments'),
      q('SELECT id, class_id AS classId, teacher_id AS teacherId, subject, period_id AS periodId, day FROM timetable'),
    ]);

    // Convert mysql TINYINT to JS boolean for isBreak
    periods.forEach(p => { p.isBreak = !!p.isBreak; });

    res.json({ periods, sections, classes, subjects, teachers, allotments, timetable });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read database.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  PERIODS
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/periods', async (req, res) => {
  const { periods } = req.body;
  if (!Array.isArray(periods)) return res.status(400).json({ error: 'Periods must be an array.' });
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    if (!p.name || !p.startTime || !p.endTime)
      return res.status(400).json({ error: `Period ${i} is missing required fields.` });
  }
  try {
    await db.query('DELETE FROM timetable');
    await db.query('DELETE FROM periods');
    for (let i = 0; i < periods.length; i++) {
      const p  = periods[i];
      const id = p.id || uid('p');
      await q(
        'INSERT INTO periods (id, name, start_time, end_time, is_break, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        [id, p.name.trim(), p.startTime.trim(), p.endTime.trim(), p.isBreak ? 1 : 0, i]
      );
    }
    const saved = await q('SELECT id, name, start_time AS startTime, end_time AS endTime, is_break AS isBreak FROM periods ORDER BY sort_order');
    saved.forEach(p => { p.isBreak = !!p.isBreak; });
    res.json({ success: true, periods: saved });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save periods.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  SECTIONS
// ════════════════════════════════════════════════════════════════════════════
app.get('/api/sections', async (req, res) => {
  try { res.json(await q('SELECT id, name FROM sections ORDER BY name')); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/sections', async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Section name is required.' });
  const sName = name.trim().toUpperCase();
  try {
    if ((await q('SELECT id FROM sections WHERE name = ?', [sName])).length)
      return res.status(400).json({ error: `Section "${sName}" already exists.` });
    const id = uid('sec');
    await q('INSERT INTO sections (id, name) VALUES (?, ?)', [id, sName]);
    res.json({ id, name: sName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save section.' });
  }
});

app.delete('/api/sections/:id', async (req, res) => {
  try {
    const rows = await q('SELECT name FROM sections WHERE id = ?', [req.params.id]);
    if (rows.length) {
      // Delete classes with this section (FK cascade removes allotments + timetable)
      await q('DELETE FROM classes WHERE section = ?', [rows[0].name]);
    }
    await q('DELETE FROM sections WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete section.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  CLASSES
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/classes', async (req, res) => {
  const { name, sections } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Class name is required.' });
  if (!Array.isArray(sections) || sections.length === 0)
    return res.status(400).json({ error: 'Select at least one section.' });

  const className = name.trim();
  const created = [], skipped = [];
  try {
    for (const sec of sections) {
      const sName = sec.trim().toUpperCase();
      const exists = await q('SELECT id FROM classes WHERE name = ? AND section = ?', [className, sName]);
      if (exists.length) { skipped.push(sName); continue; }
      const id = uid('c');
      await q('INSERT INTO classes (id, name, section) VALUES (?, ?, ?)', [id, className, sName]);
      created.push({ id, name: className, section: sName });
    }
    res.json({ success: true, created, skipped });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save class.' });
  }
});

app.delete('/api/classes/:id', async (req, res) => {
  try {
    await q('DELETE FROM classes WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete class.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  SUBJECTS
// ════════════════════════════════════════════════════════════════════════════
app.get('/api/subjects', async (req, res) => {
  try { res.json(await q('SELECT id, name FROM subjects ORDER BY name')); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/subjects', async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Subject name is required.' });
  const sName = name.trim();
  try {
    if ((await q('SELECT id FROM subjects WHERE LOWER(name) = LOWER(?)', [sName])).length)
      return res.status(400).json({ error: `Subject "${sName}" already exists.` });
    const id = uid('sub');
    await q('INSERT INTO subjects (id, name) VALUES (?, ?)', [id, sName]);
    res.json({ id, name: sName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save subject.' });
  }
});

app.delete('/api/subjects/:id', async (req, res) => {
  try {
    await q('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  TEACHERS
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/teachers', async (req, res) => {
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Teacher name is required.' });
  try {
    const id = uid('t');
    await q('INSERT INTO teachers (id, name) VALUES (?, ?)', [id, name.trim()]);
    res.json({ id, name: name.trim() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save teacher.' });
  }
});

app.delete('/api/teachers/:id', async (req, res) => {
  try {
    await q('DELETE FROM teachers WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete teacher.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  ALLOTMENTS
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/allotments', async (req, res) => {
  const { teacherId, classId, subject, periodsPerWeek } = req.body;
  if (!teacherId || !classId || !subject || !periodsPerWeek)
    return res.status(400).json({ error: 'All fields are required.' });
  const slots = parseInt(periodsPerWeek, 10);
  if (isNaN(slots) || slots < 1 || slots > 25)
    return res.status(400).json({ error: 'Periods per week must be 1–25.' });
  try {
    const existing = await q(
      'SELECT id FROM allotments WHERE teacher_id=? AND class_id=? AND LOWER(subject)=LOWER(?)',
      [teacherId, classId, subject.trim()]
    );
    if (existing.length) {
      await q('UPDATE allotments SET periods_per_week=? WHERE id=?', [slots, existing[0].id]);
    } else {
      const id = uid('a');
      await q(
        'INSERT INTO allotments (id, teacher_id, class_id, subject, periods_per_week) VALUES (?, ?, ?, ?, ?)',
        [id, teacherId, classId, subject.trim(), slots]
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save allotment.' });
  }
});

app.delete('/api/allotments/:id', async (req, res) => {
  try {
    await q('DELETE FROM allotments WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete allotment.' });
  }
});

// ════════════════════════════════════════════════════════════════════════════
//  TIMETABLE GENERATOR
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/generate', async (req, res) => {
  try {
    const allPeriods = await q('SELECT id, name, is_break AS isBreak FROM periods ORDER BY sort_order');
    allPeriods.forEach(p => { p.isBreak = !!p.isBreak; });
    const activePeriods = allPeriods.filter(p => !p.isBreak);
    const allotments    = await q(
      'SELECT teacher_id AS teacherId, class_id AS classId, subject, periods_per_week AS periodsPerWeek FROM allotments'
    );
    const classes  = await q('SELECT id, name FROM classes');
    const teachers = await q('SELECT id, name FROM teachers');

    if (activePeriods.length === 0)
      return res.status(400).json({ error: 'Configure non-break periods first.' });

    const DAYS = [1, 2, 3, 4, 5, 6]; // Mon–Sat

    // Expand allotments into individual slots to schedule
    const workload = [];
    allotments.forEach(a => {
      for (let i = 0; i < a.periodsPerWeek; i++) {
        workload.push({ classId: a.classId, teacherId: a.teacherId, subject: a.subject });
      }
    });

    // Most-constrained-first sort
    const cLoad = {}, tLoad = {};
    workload.forEach(w => {
      cLoad[w.classId]   = (cLoad[w.classId]   || 0) + 1;
      tLoad[w.teacherId] = (tLoad[w.teacherId]  || 0) + 1;
    });
    workload.sort((a, b) =>
      (cLoad[b.classId] + tLoad[b.teacherId]) - (cLoad[a.classId] + tLoad[a.teacherId])
    );

    const scheduled   = [];
    const unscheduled = [];

    function hasClash(classId, teacherId, day, periodId, subject, strict) {
      if (scheduled.find(s => s.classId === classId && s.day === day && s.periodId === periodId)) return true;
      if (scheduled.find(s => s.teacherId === teacherId && s.day === day && s.periodId === periodId)) return true;
      if (strict) {
        const totalLoad = workload.filter(w => w.classId === classId && w.subject === subject).length;
        if (totalLoad <= 5) {
          if (scheduled.filter(s => s.classId === classId && s.day === day && s.subject === subject).length >= 1)
            return true;
        }
      }
      return false;
    }

    for (const item of workload) {
      let placed = false;
      for (const strict of [true, false]) {
        for (const day of DAYS) {
          for (const period of activePeriods) {
            if (!hasClash(item.classId, item.teacherId, day, period.id, item.subject, strict)) {
              scheduled.push({
                id: uid('slot'),
                classId: item.classId, teacherId: item.teacherId,
                subject: item.subject, periodId: period.id, day,
              });
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
        if (placed) break;
      }
      if (!placed) {
        unscheduled.push({
          class:   classes.find(c => c.id === item.classId)?.name   || item.classId,
          teacher: teachers.find(t => t.id === item.teacherId)?.name || item.teacherId,
          subject: item.subject,
        });
      }
    }

    // Persist generated schedule
    await db.query('DELETE FROM timetable');
    for (const slot of scheduled) {
      await q(
        'INSERT INTO timetable (id, class_id, teacher_id, subject, period_id, day) VALUES (?, ?, ?, ?, ?, ?)',
        [slot.id, slot.classId, slot.teacherId, slot.subject, slot.periodId, slot.day]
      );
    }

    res.json({ success: true, unscheduledCount: unscheduled.length, unscheduledList: unscheduled });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start server ──────────────────────────────────────────────────────────────
initDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 ChronosClass running on http://localhost:${PORT}`);
      console.log(`   MySQL → ${process.env.DB_HOST}:${process.env.DB_PORT} / ${process.env.DB_NAME}`);
    });
  })
  .catch(err => {
    console.error('❌ DB init failed:', err.message);
    process.exit(1);
  });
