const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'db.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper functions to read/write JSON database
function readDatabase() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initialDb = { periods: [], classes: [], teachers: [], allotments: [], timetable: [] };
      fs.writeFileSync(DB_PATH, JSON.stringify(initialDb, null, 2));
      return initialDb;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading database:', err);
    return { periods: [], classes: [], teachers: [], allotments: [], timetable: [] };
  }
}

function writeDatabase(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    return false;
  }
}

// APIs

// 1. Get entire database
app.get('/api/data', (req, res) => {
  const db = readDatabase();
  res.json(db);
});

// 2. Setup Periods list
app.post('/api/periods', (req, res) => {
  const db = readDatabase();
  const { periods } = req.body;

  if (!Array.isArray(periods)) {
    return res.status(400).json({ error: 'Periods list must be an array.' });
  }

  // Validate periods format
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    if (!p.name || !p.startTime || !p.endTime) {
      return res.status(400).json({ error: `Period at index ${i} is missing name, startTime, or endTime.` });
    }
  }

  db.periods = periods.map((p, idx) => ({
    id: p.id || 'p' + (idx + 1),
    name: p.name.trim(),
    startTime: p.startTime.trim(),
    endTime: p.endTime.trim(),
    isBreak: !!p.isBreak
  }));

  // Clean timetable slots that references deleted period IDs
  const activePeriodIds = db.periods.map(p => p.id);
  db.timetable = db.timetable.filter(slot => activePeriodIds.includes(slot.periodId));

  if (writeDatabase(db)) {
    res.json({ success: true, periods: db.periods });
  } else {
    res.status(500).json({ error: 'Failed to write periods to database.' });
  }
});

// 3. Class Master Setup & CRUD
app.post('/api/classes', (req, res) => {
  const db = readDatabase();
  const { name, section } = req.body;
  
  if (!name || name.trim() === '' || !section || section.trim() === '') {
    return res.status(400).json({ error: 'Class name and section are required.' });
  }
  
  const className = name.trim();
  const classSec = section.trim().toUpperCase();

  const exists = db.classes.find(
    c => c.name.toLowerCase() === className.toLowerCase() && c.section.toLowerCase() === classSec.toLowerCase()
  );
  if (exists) {
    return res.status(400).json({ error: `Class ${className}-${classSec} already exists.` });
  }

  const newClass = {
    id: 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3),
    name: className,
    section: classSec
  };
  db.classes.push(newClass);
  writeDatabase(db);
  res.json(newClass);
});

app.delete('/api/classes/:id', (req, res) => {
  const db = readDatabase();
  const id = req.params.id;
  
  db.classes = db.classes.filter(c => c.id !== id);
  // Cascade delete allotments and timetable slots matching class
  db.allotments = db.allotments.filter(a => a.classId !== id);
  db.timetable = db.timetable.filter(t => t.classId !== id);
  
  writeDatabase(db);
  res.json({ success: true });
});

// 4. Teachers Master CRUD
app.post('/api/teachers', (req, res) => {
  const db = readDatabase();
  const { name } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Teacher name is required.' });
  }

  const newTeacher = {
    id: 't_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3),
    name: name.trim()
  };
  db.teachers.push(newTeacher);
  writeDatabase(db);
  res.json(newTeacher);
});

app.delete('/api/teachers/:id', (req, res) => {
  const db = readDatabase();
  const id = req.params.id;
  
  db.teachers = db.teachers.filter(t => t.id !== id);
  // Cascade delete allotments and timetable slots matching teacher
  db.allotments = db.allotments.filter(a => a.teacherId !== id);
  db.timetable = db.timetable.filter(t => t.teacherId !== id);
  
  writeDatabase(db);
  res.json({ success: true });
});

// 5. Subject Allotment CRUD
app.post('/api/allotments', (req, res) => {
  const db = readDatabase();
  const { teacherId, classId, subject, periodsPerWeek } = req.body;

  if (!teacherId || !classId || !subject || !periodsPerWeek) {
    return res.status(400).json({ error: 'All fields (Teacher, Class, Subject, Periods/Week) are required.' });
  }

  const slotsCount = parseInt(periodsPerWeek, 10);
  if (isNaN(slotsCount) || slotsCount < 1 || slotsCount > 25) {
    return res.status(400).json({ error: 'Periods per week must be a number between 1 and 25.' });
  }

  // Check if allotment already exists for the same teacher + class + subject
  const exists = db.allotments.find(
    a => a.teacherId === teacherId && a.classId === classId && a.subject.toLowerCase() === subject.trim().toLowerCase()
  );
  if (exists) {
    exists.periodsPerWeek = slotsCount; // Update hours
  } else {
    db.allotments.push({
      id: 'a_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3),
      teacherId,
      classId,
      subject: subject.trim(),
      periodsPerWeek: slotsCount
    });
  }

  writeDatabase(db);
  res.json({ success: true, allotments: db.allotments });
});

app.delete('/api/allotments/:id', (req, res) => {
  const db = readDatabase();
  const id = req.params.id;
  
  db.allotments = db.allotments.filter(a => a.id !== id);
  // Note: We don't necessarily delete scheduled slots. Next generation will overwrite it anyway.
  writeDatabase(db);
  res.json({ success: true });
});

// 6. Timetable Generator Algorithm
app.post('/api/generate', (req, res) => {
  const db = readDatabase();
  
  const activePeriods = db.periods.filter(p => !p.isBreak);
  const days = [1, 2, 3, 4, 5, 6]; // Mon to Sat

  if (activePeriods.length === 0) {
    return res.status(400).json({ error: 'Cannot generate timetable without defining non-break periods first.' });
  }

  // Build the allotment slot items pool
  const pool = [];
  db.allotments.forEach(allot => {
    for (let i = 0; i < allot.periodsPerWeek; i++) {
      pool.push({
        classId: allot.classId,
        teacherId: allot.teacherId,
        subject: allot.subject,
        allotmentId: allot.id
      });
    }
  });

  // Sort allotment pool by constraint density (Most Constrained Variables first)
  // We prioritize classes and teachers with the highest total scheduled hours
  const classLoads = {};
  const teacherLoads = {};
  pool.forEach(item => {
    classLoads[item.classId] = (classLoads[item.classId] || 0) + 1;
    teacherLoads[item.teacherId] = (teacherLoads[item.teacherId] || 0) + 1;
  });

  pool.sort((a, b) => {
    const scoreA = classLoads[a.classId] + teacherLoads[a.teacherId];
    const scoreB = classLoads[b.classId] + teacherLoads[b.teacherId];
    return scoreB - scoreA;
  });

  const timetable = [];
  const unscheduled = [];

  // Helper clash checks
  function hasClash(classId, teacherId, day, periodId, subject) {
    // Class clash - is class already busy at this day and period?
    const classBusy = timetable.find(slot => slot.classId === classId && slot.day === day && slot.periodId === periodId);
    if (classBusy) return true;

    // Teacher clash - is teacher already busy at this day and period?
    const teacherBusy = timetable.find(slot => slot.teacherId === teacherId && slot.day === day && slot.periodId === periodId);
    if (teacherBusy) return true;

    // Subject frequency balance check (soft constraint):
    // Try to avoid scheduling the same subject for a class twice on the same day, unless total occurrences > 5
    const totalSubjectLoad = pool.filter(x => x.classId === classId && x.subject === subject).length;
    if (totalSubjectLoad <= 5) {
      const timesScheduledToday = timetable.filter(slot => slot.classId === classId && slot.day === day && slot.subject === subject).length;
      if (timesScheduledToday >= 1) {
        return true;
      }
    }

    return false;
  }

  // Iterate over required slot items
  pool.forEach(item => {
    let placed = false;

    // Pass 1: Strict allocation (avoids double subjects on same day)
    for (const day of days) {
      for (const period of activePeriods) {
        if (!hasClash(item.classId, item.teacherId, day, period.id, item.subject)) {
          timetable.push({
            id: 'slot_' + Math.random().toString(36).substr(2, 9),
            classId: item.classId,
            teacherId: item.teacherId,
            subject: item.subject,
            periodId: period.id,
            day: day
          });
          placed = true;
          break;
        }
      }
      if (placed) break;
    }

    // Pass 2: Relaxed allocation (allow double subject per day if we couldn't place it)
    if (!placed) {
      for (const day of days) {
        for (const period of activePeriods) {
          const classBusy = timetable.find(slot => slot.classId === item.classId && slot.day === day && slot.periodId === period.id);
          const teacherBusy = timetable.find(slot => slot.teacherId === item.teacherId && slot.day === day && slot.periodId === period.id);
          
          if (!classBusy && !teacherBusy) {
            timetable.push({
              id: 'slot_' + Math.random().toString(36).substr(2, 9),
              classId: item.classId,
              teacherId: item.teacherId,
              subject: item.subject,
              periodId: period.id,
              day: day
            });
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    if (!placed) {
      // Find names for detailed report warning
      const className = db.classes.find(c => c.id === item.classId)?.name || item.classId;
      const teacherName = db.teachers.find(t => t.id === item.teacherId)?.name || item.teacherId;
      unscheduled.push({
        class: className,
        teacher: teacherName,
        subject: item.subject
      });
    }
  });

  // Save the generated timetable back to DB
  db.timetable = timetable;
  writeDatabase(db);

  res.json({
    success: true,
    timetable: db.timetable,
    unscheduledCount: unscheduled.length,
    unscheduledList: unscheduled
  });
});

// Serve frontend for SPA paths
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`ChronosClass backend server is running on http://localhost:${PORT}`);
});
