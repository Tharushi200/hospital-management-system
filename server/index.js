const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const { pool, query, queryOne, initDatabase, hashPassword, verifyPassword, logAudit } = require('./db/database');
const { createSession, destroySession, authenticate, authorize } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;
const isVercel = Boolean(process.env.VERCEL);
const uploadsDir = isVercel ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads');
const backupsDir = isVercel ? '/tmp/hms-backups' : path.join(__dirname, 'backups');

let dbReady = false;
let dbInitPromise = null;
async function ensureDbInitialized() {
  if (dbReady) return;
  if (!dbInitPromise) {
    dbInitPromise = initDatabase().then((ok) => {
      if (ok) dbReady = true;
      dbInitPromise = null;
    });
  }
  await dbInitPromise;
}

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));
app.use('/api', async (req, res, next) => {
  await ensureDbInitialized();
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'degraded', database: err.message });
  }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = uploadsDir;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  }
});
const upload = multer({ storage });

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch((err) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

// ==========================================
// 3.1 USER MANAGEMENT & AUTHENTICATION
// ==========================================
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  const user = await queryOne(`
    SELECT u.*, r.role_name, r.permissions, d.department_name
    FROM Users u
    JOIN Roles r ON u.role_id = r.role_id
    LEFT JOIN Departments d ON u.department_id = d.department_id
    WHERE u.username = ?
  `, [username.trim()]);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'User account is inactive' });
  }

  await query('UPDATE Users SET last_login = NOW() WHERE user_id = ?', [user.user_id]);

  const safeUser = {
    user_id: user.user_id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role_id: user.role_id,
    role_name: user.role_name,
    permissions: user.permissions,
    department_id: user.department_id,
    department_name: user.department_name
  };

  const token = createSession(safeUser);
  await logAudit(safeUser, 'LOGIN', 'User Management', `User ${safeUser.username} logged in`);
  res.json({ token, user: safeUser });
}));

app.post('/api/auth/logout', authenticate, asyncHandler(async (req, res) => {
  await logAudit(req.user, 'LOGOUT', 'User Management', `User ${req.user.username} logged out`);
  destroySession(req.token);
  res.json({ message: 'Logged out successfully' });
}));

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', authenticate, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }
  const userRow = await queryOne('SELECT * FROM Users WHERE user_id = ?', [req.user.user_id]);
  if (!verifyPassword(currentPassword, userRow.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  const newHash = hashPassword(newPassword);
  await query('UPDATE Users SET password_hash = ? WHERE user_id = ?', [newHash, req.user.user_id]);
  await logAudit(req.user, 'PASSWORD_CHANGE', 'User Management', `Changed password for ${req.user.username}`);
  res.json({ message: 'Password updated successfully' });
}));

app.post('/api/auth/forgot-password', asyncHandler(async (req, res) => {
  const { username, email, newPassword } = req.body;
  if (!username || !email || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Username, registered email, and new password (min 6 characters) are required' });
  }
  const userRow = await queryOne(`
    SELECT u.*, r.role_name
    FROM Users u
    JOIN Roles r ON u.role_id = r.role_id
    WHERE u.username = ? AND LOWER(u.email) = LOWER(?)
  `, [username.trim(), email.trim()]);

  if (!userRow) {
    return res.status(404).json({ error: 'No matching user account found for that username and email' });
  }

  const newHash = hashPassword(newPassword);
  await query('UPDATE Users SET password_hash = ? WHERE user_id = ?', [newHash, userRow.user_id]);
  await logAudit(
    { user_id: userRow.user_id, username: userRow.username, role_name: userRow.role_name },
    'PASSWORD_RESET',
    'User Management',
    `Password reset via Forgot Password for ${userRow.username}`
  );
  res.json({ message: 'Password has been reset successfully. You can now log in with your new password.' });
}));

async function getDoctorIdForUser(user) {
  if (!user || user.role_name !== 'Doctors') return null;
  let doc = await queryOne('SELECT doctor_id FROM Doctors WHERE user_id = ?', [user.user_id]);
  if (!doc && user.full_name) {
    doc = await queryOne('SELECT doctor_id FROM Doctors WHERE LOWER(full_name) = LOWER(?)', [user.full_name]);
  }
  return doc ? doc.doctor_id : -1;
}

async function getDoctorPatientIds(doctorId) {
  const rows = await query(`
    SELECT patient_id FROM Appointments WHERE doctor_id = ?
    UNION
    SELECT patient_id FROM Admissions WHERE doctor_id = ?
    UNION
    SELECT patient_id FROM Medical_Records WHERE doctor_id = ?
    UNION
    SELECT patient_id FROM Laboratory_Tests WHERE doctor_id = ?
  `, [doctorId, doctorId, doctorId, doctorId]);
  return new Set(rows.map((r) => r.patient_id));
}

// ==========================================
// 7. DASHBOARD SUMMARY
// ==========================================
app.get('/api/dashboard', authenticate, asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const role = req.user.role_name;
  const perms = (req.user.permissions || '').split(',');
  const has = (p) => role === 'Administrator' || perms.includes(p);
  const doctorId = await getDoctorIdForUser(req.user);

  const totalPatients = doctorId !== null
    ? (await getDoctorPatientIds(doctorId)).size
    : (await queryOne('SELECT COUNT(*) AS count FROM Patients')).count;
  const inpatientCount = doctorId !== null
    ? (await queryOne("SELECT COUNT(*) AS count FROM Admissions WHERE status = 'Admitted' AND doctor_id = ?", [doctorId])).count
    : (await queryOne("SELECT COUNT(*) AS count FROM Admissions WHERE status = 'Admitted'")).count;
  const todaysAppointments = doctorId !== null
    ? (await queryOne('SELECT COUNT(*) AS count FROM Appointments WHERE appointment_date = ? AND doctor_id = ?', [today, doctorId])).count
    : (await queryOne('SELECT COUNT(*) AS count FROM Appointments WHERE appointment_date = ?', [today])).count;
  const pendingLabRequests = doctorId !== null
    ? (await queryOne("SELECT COUNT(*) AS count FROM Laboratory_Tests WHERE status != 'Completed' AND doctor_id = ?", [doctorId])).count
    : (await queryOne("SELECT COUNT(*) AS count FROM Laboratory_Tests WHERE status != 'Completed'")).count;

  const showRevenue = role === 'Administrator' || role === 'Accountants' || has('billing');
  const revenueRow = showRevenue
    ? await queryOne('SELECT COALESCE(SUM(total_amount), 0) AS total_billed, COALESCE(SUM(paid_amount), 0) AS total_collected FROM Billing')
    : { total_billed: 0, total_collected: 0 };

  const showPharmacy = role === 'Administrator' || role === 'Pharmacists' || has('pharmacy');
  const pharmacyAlerts = showPharmacy ? await query(`
    SELECT medicine_id, medicine_code, medicine_name, stock_quantity, reorder_level, expiry_date, status
    FROM Pharmacy
    WHERE stock_quantity <= reorder_level OR STR_TO_DATE(expiry_date, '%Y-%m-%d') <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    ORDER BY stock_quantity ASC
  `) : [];

  const pendingPrescriptions = showPharmacy
    ? (await queryOne("SELECT COUNT(*) AS count FROM Medical_Records WHERE prescriptions IS NOT NULL AND TRIM(prescriptions) != '' AND COALESCE(prescription_status, 'Pending') = 'Pending'")).count
    : 0;

  const showAppointments = role === 'Administrator' || has('appointments');
  const recentAppointments = showAppointments ? await query(`
    SELECT a.*, p.full_name AS patient_name, p.patient_code, d.full_name AS doctor_name, dept.department_name
    FROM Appointments a
    JOIN Patients p ON a.patient_id = p.patient_id
    JOIN Doctors d ON a.doctor_id = d.doctor_id
    JOIN Departments dept ON a.department_id = dept.department_id
    ${doctorId !== null ? 'WHERE a.doctor_id = ?' : ''}
    ORDER BY a.appointment_date DESC, a.appointment_time ASC
    LIMIT 6
  `, doctorId !== null ? [doctorId] : []) : [];

  const showLab = role === 'Administrator' || has('laboratory');
  const recentLabRequests = showLab ? await query(`
    SELECT l.*, p.full_name AS patient_name, d.full_name AS doctor_name
    FROM Laboratory_Tests l
    JOIN Patients p ON l.patient_id = p.patient_id
    JOIN Doctors d ON l.doctor_id = d.doctor_id
    ${doctorId !== null ? 'WHERE l.doctor_id = ?' : ''}
    ORDER BY l.test_id DESC
    LIMIT 5
  `, doctorId !== null ? [doctorId] : []) : [];

  res.json({
    kpis: {
      totalPatients,
      inpatientCount,
      todaysAppointments,
      totalBilled: revenueRow.total_billed,
      totalCollected: revenueRow.total_collected,
      pendingLabRequests,
      pharmacyAlertCount: pharmacyAlerts.length,
      pendingPrescriptions
    },
    pharmacyAlerts,
    recentAppointments,
    recentLabRequests
  });
}));

// ==========================================
// 3.2 PATIENT MANAGEMENT
// ==========================================
app.get('/api/patients', authenticate, asyncHandler(async (req, res) => {
  const { search = '' } = req.query;
  const q = `%${search.trim()}%`;
  const doctorId = await getDoctorIdForUser(req.user);
  if (doctorId !== null) {
    const rows = await query(`
      SELECT DISTINCT p.*
      FROM Patients p
      WHERE (p.full_name LIKE ? OR p.patient_code LIKE ? OR p.phone LIKE ?)
        AND (
          EXISTS (SELECT 1 FROM Appointments a WHERE a.patient_id = p.patient_id AND a.doctor_id = ?)
          OR EXISTS (SELECT 1 FROM Admissions ad WHERE ad.patient_id = p.patient_id AND ad.doctor_id = ?)
          OR EXISTS (SELECT 1 FROM Medical_Records m WHERE m.patient_id = p.patient_id AND m.doctor_id = ?)
          OR EXISTS (SELECT 1 FROM Laboratory_Tests l WHERE l.patient_id = p.patient_id AND l.doctor_id = ?)
        )
      ORDER BY p.patient_id DESC
    `, [q, q, q, doctorId, doctorId, doctorId, doctorId]);
    return res.json(rows);
  }
  const rows = await query(`
    SELECT * FROM Patients
    WHERE full_name LIKE ? OR patient_code LIKE ? OR phone LIKE ?
    ORDER BY patient_id DESC
  `, [q, q, q]);
  res.json(rows);
}));

app.get('/api/patients/:id/history', authenticate, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const doctorId = await getDoctorIdForUser(req.user);
  if (doctorId !== null) {
    const allowedIds = await getDoctorPatientIds(doctorId);
    if (!allowedIds.has(id)) {
      return res.status(403).json({ error: 'Access denied: this patient is not assigned to your care.' });
    }
  }
  const patient = await queryOne('SELECT * FROM Patients WHERE patient_id = ?', [id]);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const medicalRecords = await query(`
    SELECT m.*, d.full_name AS doctor_name
    FROM Medical_Records m
    JOIN Doctors d ON m.doctor_id = d.doctor_id
    WHERE m.patient_id = ?
    ORDER BY m.visit_date DESC
  `, [id]);

  const appointments = await query(`
    SELECT a.*, d.full_name AS doctor_name, dept.department_name
    FROM Appointments a
    JOIN Doctors d ON a.doctor_id = d.doctor_id
    JOIN Departments dept ON a.department_id = dept.department_id
    WHERE a.patient_id = ?
    ORDER BY a.appointment_date DESC
  `, [id]);

  const labTests = await query(`
    SELECT l.*, d.full_name AS doctor_name
    FROM Laboratory_Tests l
    JOIN Doctors d ON l.doctor_id = d.doctor_id
    WHERE l.patient_id = ?
    ORDER BY l.request_date DESC
  `, [id]);

  const admissions = await query(`
    SELECT ad.*, d.full_name AS doctor_name
    FROM Admissions ad
    JOIN Doctors d ON ad.doctor_id = d.doctor_id
    WHERE ad.patient_id = ?
    ORDER BY ad.admission_date DESC
  `, [id]);

  const documents = await query('SELECT * FROM Patient_Documents WHERE patient_id = ? ORDER BY uploaded_at DESC', [id]);

  res.json({ patient, medicalRecords, appointments, labTests, admissions, documents });
}));

app.post('/api/patients', authenticate, authorize('Receptionists'), asyncHandler(async (req, res) => {
  const { full_name, date_of_birth, gender, blood_group, phone, email, address, emergency_contact, patient_type, allergies } = req.body;
  if (!full_name || !date_of_birth || !gender || !phone) {
    return res.status(400).json({ error: 'Full name, DOB, gender, and phone are required' });
  }
  const maxRow = await queryOne('SELECT COALESCE(MAX(patient_id), 0) AS m FROM Patients');
  const patient_code = `PAT-${maxRow.m + 1001}`;
  const result = await query(`
    INSERT INTO Patients (patient_code, full_name, date_of_birth, gender, blood_group, phone, email, address, emergency_contact, patient_type, allergies)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [patient_code, full_name, date_of_birth, gender, blood_group || '', phone, email || '', address || '', emergency_contact || '', patient_type || 'Outpatient', allergies || 'None']);

  await logAudit(req.user, 'CREATE_PATIENT', 'Patients', `Registered patient ${patient_code} (${full_name})`);
  res.status(201).json(await queryOne('SELECT * FROM Patients WHERE patient_id = ?', [result.insertId]));
}));

app.put('/api/patients/:id', authenticate, authorize('Receptionists', 'Nurses'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { full_name, date_of_birth, gender, blood_group, phone, email, address, emergency_contact, patient_type, allergies } = req.body;
  await query(`
    UPDATE Patients SET full_name=?, date_of_birth=?, gender=?, blood_group=?, phone=?, email=?, address=?, emergency_contact=?, patient_type=?, allergies=?
    WHERE patient_id=?
  `, [full_name, date_of_birth, gender, blood_group, phone, email, address, emergency_contact, patient_type, allergies, id]);

  await logAudit(req.user, 'UPDATE_PATIENT', 'Patients', `Updated patient ID ${id}`);
  res.json(await queryOne('SELECT * FROM Patients WHERE patient_id = ?', [id]));
}));

app.post('/api/patients/:id/documents', authenticate, authorize('Receptionists'), upload.single('document'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const title = req.body.title || req.file.originalname;
  const result = await query(`
    INSERT INTO Patient_Documents (patient_id, title, file_name, file_path, uploaded_by)
    VALUES (?, ?, ?, ?, ?)
  `, [id, title, req.file.originalname, `/uploads/${req.file.filename}`, req.user.full_name]);

  await logAudit(req.user, 'UPLOAD_DOCUMENT', 'Patients', `Uploaded document "${title}" for patient ID ${id}`);
  res.status(201).json(await queryOne('SELECT * FROM Patient_Documents WHERE document_id = ?', [result.insertId]));
}));

// ==========================================
// 3.3 DOCTOR & DEPARTMENT MANAGEMENT
// ==========================================
app.get('/api/departments', authenticate, asyncHandler(async (req, res) => {
  res.json(await query('SELECT * FROM Departments ORDER BY department_name'));
}));

app.post('/api/departments', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { department_name, head_of_department, location, contact_ext } = req.body;
  const result = await query(
    'INSERT INTO Departments (department_name, head_of_department, location, contact_ext) VALUES (?, ?, ?, ?)',
    [department_name, head_of_department || '', location || '', contact_ext || '']
  );
  await logAudit(req.user, 'CREATE_DEPARTMENT', 'Departments', `Added department ${department_name}`);
  res.status(201).json(await queryOne('SELECT * FROM Departments WHERE department_id = ?', [result.insertId]));
}));

app.put('/api/departments/:id', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { department_name, head_of_department, location, contact_ext, status } = req.body;
  await query(
    'UPDATE Departments SET department_name=?, head_of_department=?, location=?, contact_ext=?, status=? WHERE department_id=?',
    [department_name, head_of_department || '', location || '', contact_ext || '', status || 'Active', id]
  );
  await logAudit(req.user, 'UPDATE_DEPARTMENT', 'Departments', `Updated department ID ${id}`);
  res.json(await queryOne('SELECT * FROM Departments WHERE department_id = ?', [id]));
}));

app.get('/api/doctors', authenticate, asyncHandler(async (req, res) => {
  const doctorId = await getDoctorIdForUser(req.user);
  res.json(await query(`
    SELECT d.*, dept.department_name
    FROM Doctors d
    JOIN Departments dept ON d.department_id = dept.department_id
    ${doctorId !== null ? 'WHERE d.doctor_id = ?' : ''}
    ORDER BY d.doctor_id DESC
  `, doctorId !== null ? [doctorId] : []));
}));

app.get('/api/doctors/users', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  res.json(await query(`
    SELECT u.user_id, u.username, u.full_name
    FROM Users u
    JOIN Roles r ON u.role_id = r.role_id
    WHERE r.role_name = 'Doctors'
    ORDER BY u.full_name ASC
  `));
}));

app.post('/api/doctors', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { user_id, username, password, full_name, specialization, department_id, qualification, phone, email, consultation_fee, schedule_days, schedule_hours, status } = req.body;
  let linkedUserId = user_id ? Number(user_id) : null;

  if (!linkedUserId && username && password) {
    if (password.length < 6) {
      return res.status(400).json({ error: 'Login password must be at least 6 characters' });
    }
    const existing = await queryOne('SELECT user_id FROM Users WHERE username = ?', [username.trim()]);
    if (existing) {
      return res.status(400).json({ error: `Username "${username.trim()}" already exists` });
    }
    const docRole = await queryOne("SELECT role_id FROM Roles WHERE role_name = 'Doctors'");
    const hash = hashPassword(password);
    const uRes = await query(`
      INSERT INTO Users (username, password_hash, full_name, email, phone, role_id, department_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [username.trim(), hash, full_name, email || '', phone || '', docRole.role_id, department_id ? Number(department_id) : null]);
    linkedUserId = uRes.insertId;
    await logAudit(req.user, 'CREATE_USER', 'Users', `Created doctor login user ${username.trim()}`);
  }

  const result = await query(`
    INSERT INTO Doctors (user_id, full_name, specialization, department_id, qualification, phone, email, consultation_fee, schedule_days, schedule_hours, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [linkedUserId, full_name, specialization, Number(department_id), qualification || '', phone, email || '', Number(consultation_fee || 2500), schedule_days, schedule_hours, status || 'Available']);
  await logAudit(req.user, 'CREATE_DOCTOR', 'Doctors', `Added doctor ${full_name}`);
  res.status(201).json(await queryOne('SELECT * FROM Doctors WHERE doctor_id = ?', [result.insertId]));
}));

app.put('/api/doctors/:id', authenticate, authorize('Administrator', 'Doctors'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = await queryOne('SELECT * FROM Doctors WHERE doctor_id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'Doctor not found' });

  const { user_id, full_name, specialization, department_id, qualification, phone, email, consultation_fee, schedule_days, schedule_hours, status } = req.body;

  if (req.user.role_name === 'Doctors') {
    const myDocId = await getDoctorIdForUser(req.user);
    if (myDocId !== id) {
      return res.status(403).json({ error: 'Doctors can only manage their own schedule' });
    }
    await query(
      'UPDATE Doctors SET schedule_days=?, schedule_hours=?, status=? WHERE doctor_id=?',
      [schedule_days || current.schedule_days, schedule_hours || current.schedule_hours, status || current.status, id]
    );
    await logAudit(req.user, 'UPDATE_DOCTOR_SCHEDULE', 'Doctors', `Updated schedule for ${current.full_name}`);
    return res.json(await queryOne('SELECT * FROM Doctors WHERE doctor_id = ?', [id]));
  }

  await query(`
    UPDATE Doctors SET user_id=?, full_name=?, specialization=?, department_id=?, qualification=?, phone=?, email=?, consultation_fee=?, schedule_days=?, schedule_hours=?, status=?
    WHERE doctor_id=?
  `, [user_id !== undefined ? (user_id ? Number(user_id) : null) : current.user_id, full_name, specialization, Number(department_id), qualification, phone, email, Number(consultation_fee), schedule_days, schedule_hours, status, id]);
  await logAudit(req.user, 'UPDATE_DOCTOR', 'Doctors', `Updated doctor ID ${id}`);
  res.json(await queryOne('SELECT * FROM Doctors WHERE doctor_id = ?', [id]));
}));

// ==========================================
// 3.4 APPOINTMENT MANAGEMENT
// ==========================================
app.get('/api/appointments', authenticate, asyncHandler(async (req, res) => {
  const doctorId = await getDoctorIdForUser(req.user);
  res.json(await query(`
    SELECT a.*, p.full_name AS patient_name, p.patient_code, d.full_name AS doctor_name, d.specialization, dept.department_name
    FROM Appointments a
    JOIN Patients p ON a.patient_id = p.patient_id
    JOIN Doctors d ON a.doctor_id = d.doctor_id
    JOIN Departments dept ON a.department_id = dept.department_id
    ${doctorId !== null ? 'WHERE a.doctor_id = ?' : ''}
    ORDER BY a.appointment_date ASC, a.appointment_time ASC
  `, doctorId !== null ? [doctorId] : []));
}));

app.post('/api/appointments', authenticate, authorize('Receptionists'), asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, appointment_date, appointment_time, reason, notes } = req.body;
  const doc = await queryOne('SELECT department_id FROM Doctors WHERE doctor_id = ?', [Number(doctor_id)]);
  if (!doc) return res.status(400).json({ error: 'Selected doctor not found' });

  const maxRow = await queryOne('SELECT COALESCE(MAX(appointment_id), 0) AS m FROM Appointments');
  const appointment_code = `APT-${maxRow.m + 2001}`;
  const result = await query(`
    INSERT INTO Appointments (appointment_code, patient_id, doctor_id, department_id, appointment_date, appointment_time, reason, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)
  `, [appointment_code, Number(patient_id), Number(doctor_id), doc.department_id, appointment_date, appointment_time, reason || '', notes || '']);

  await logAudit(req.user, 'BOOK_APPOINTMENT', 'Appointments', `Booked ${appointment_code}`);
  res.status(201).json(await queryOne('SELECT * FROM Appointments WHERE appointment_id = ?', [result.insertId]));
}));

app.put('/api/appointments/:id', authenticate, authorize('Receptionists', 'Doctors'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { appointment_date, appointment_time, status, notes, doctor_id } = req.body;
  const current = await queryOne('SELECT * FROM Appointments WHERE appointment_id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'Appointment not found' });

  if (req.user.role_name === 'Doctors') {
    const myDocId = await getDoctorIdForUser(req.user);
    if (current.doctor_id !== myDocId) {
      return res.status(403).json({ error: 'You can only update your own appointments.' });
    }
    await query('UPDATE Appointments SET status=?, notes=? WHERE appointment_id=?', [
      status || current.status,
      notes !== undefined ? notes : current.notes,
      id
    ]);
    await logAudit(req.user, 'UPDATE_APPOINTMENT', 'Appointments', `Doctor updated appointment ${current.appointment_code} -> ${status || current.status}`);
    return res.json(await queryOne('SELECT * FROM Appointments WHERE appointment_id = ?', [id]));
  }

  await query(`
    UPDATE Appointments SET appointment_date=?, appointment_time=?, status=?, notes=?, doctor_id=?
    WHERE appointment_id=?
  `, [
    appointment_date || current.appointment_date,
    appointment_time || current.appointment_time,
    status || current.status,
    notes !== undefined ? notes : current.notes,
    doctor_id ? Number(doctor_id) : current.doctor_id,
    id
  ]);
  await logAudit(req.user, 'UPDATE_APPOINTMENT', 'Appointments', `Updated appointment ${current.appointment_code} -> ${status || 'rescheduled'}`);
  res.json(await queryOne('SELECT * FROM Appointments WHERE appointment_id = ?', [id]));
}));

// ==========================================
// 1.2 & 6. ADMISSIONS (INPATIENT / OUTPATIENT)
// ==========================================
app.get('/api/admissions', authenticate, authorize('Nurses', 'Receptionists'), asyncHandler(async (req, res) => {
  res.json(await query(`
    SELECT ad.*, p.full_name AS patient_name, p.patient_code, d.full_name AS doctor_name, dept.department_name
    FROM Admissions ad
    JOIN Patients p ON ad.patient_id = p.patient_id
    JOIN Doctors d ON ad.doctor_id = d.doctor_id
    JOIN Departments dept ON ad.department_id = dept.department_id
    ORDER BY ad.admission_id DESC
  `));
}));

app.post('/api/admissions', authenticate, authorize('Nurses', 'Receptionists'), asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, ward_name, bed_number, admission_date, diagnosis_summary, daily_rate } = req.body;
  const doc = await queryOne('SELECT department_id FROM Doctors WHERE doctor_id = ?', [Number(doctor_id)]);
  const maxRow = await queryOne('SELECT COALESCE(MAX(admission_id), 0) AS m FROM Admissions');
  const admission_code = `ADM-${maxRow.m + 3001}`;

  const result = await query(`
    INSERT INTO Admissions (admission_code, patient_id, doctor_id, department_id, ward_name, bed_number, admission_date, diagnosis_summary, daily_rate, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admitted')
  `, [admission_code, Number(patient_id), Number(doctor_id), doc ? doc.department_id : 4, ward_name, bed_number, admission_date, diagnosis_summary || '', Number(daily_rate || 5500)]);

  await query("UPDATE Patients SET patient_type = 'Inpatient' WHERE patient_id = ?", [Number(patient_id)]);
  await logAudit(req.user, 'ADMIT_PATIENT', 'Admissions', `Admitted patient ID ${patient_id} to ${ward_name} (${bed_number})`);
  res.status(201).json(await queryOne('SELECT * FROM Admissions WHERE admission_id = ?', [result.insertId]));
}));

app.put('/api/admissions/:id/discharge', authenticate, authorize('Nurses'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const today = new Date().toISOString().slice(0, 10);
  const adm = await queryOne('SELECT * FROM Admissions WHERE admission_id = ?', [id]);
  if (!adm) return res.status(404).json({ error: 'Admission not found' });

  await query("UPDATE Admissions SET status = 'Discharged', discharge_date = ? WHERE admission_id = ?", [today, id]);
  await query("UPDATE Patients SET patient_type = 'Outpatient' WHERE patient_id = ?", [adm.patient_id]);
  await logAudit(req.user, 'DISCHARGE_PATIENT', 'Admissions', `Discharged ${adm.admission_code}`);
  res.json(await queryOne('SELECT * FROM Admissions WHERE admission_id = ?', [id]));
}));

// ==========================================
// 3.5 ELECTRONIC MEDICAL RECORDS (EMR)
// ==========================================
app.get('/api/medical-records', authenticate, authorize('Doctors', 'Nurses'), asyncHandler(async (req, res) => {
  const doctorId = await getDoctorIdForUser(req.user);
  res.json(await query(`
    SELECT m.*, p.full_name AS patient_name, p.patient_code, d.full_name AS doctor_name
    FROM Medical_Records m
    JOIN Patients p ON m.patient_id = p.patient_id
    JOIN Doctors d ON m.doctor_id = d.doctor_id
    ${doctorId !== null ? 'WHERE m.doctor_id = ?' : ''}
    ORDER BY m.record_id DESC
  `, doctorId !== null ? [doctorId] : []));
}));

app.post('/api/medical-records', authenticate, authorize('Doctors'), asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, visit_date, diagnosis, symptoms, prescriptions, treatment_plan, vital_signs, report_notes } = req.body;
  const myDocId = await getDoctorIdForUser(req.user);
  const effectiveDoctorId = myDocId && myDocId > 0 ? myDocId : Number(doctor_id);
  if (myDocId !== null) {
    const allowedIds = await getDoctorPatientIds(myDocId);
    if (!allowedIds.has(Number(patient_id))) {
      return res.status(403).json({ error: 'Access denied: you can only record EMR/prescriptions for patients assigned to you.' });
    }
  }
  const rxStatus = prescriptions && prescriptions.trim() ? 'Pending' : 'N/A';
  const result = await query(`
    INSERT INTO Medical_Records (patient_id, doctor_id, visit_date, diagnosis, symptoms, prescriptions, treatment_plan, vital_signs, report_notes, prescription_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [Number(patient_id), effectiveDoctorId, visit_date, diagnosis, symptoms || '', prescriptions || '', treatment_plan || '', vital_signs || '', report_notes || '', rxStatus]);

  await logAudit(req.user, 'CREATE_EMR', 'Medical_Records', `Added EMR diagnosis for patient ID ${patient_id}`);
  res.status(201).json(await queryOne('SELECT * FROM Medical_Records WHERE record_id = ?', [result.insertId]));
}));

app.put('/api/medical-records/:id', authenticate, authorize('Doctors', 'Nurses'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = await queryOne('SELECT * FROM Medical_Records WHERE record_id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'Medical record not found' });

  if (req.user.role_name === 'Doctors') {
    const myDocId = await getDoctorIdForUser(req.user);
    if (current.doctor_id !== myDocId) {
      return res.status(403).json({ error: 'Access denied: you can only edit your own medical records.' });
    }
  }

  const { diagnosis, symptoms, prescriptions, treatment_plan, vital_signs, report_notes } = req.body;
  if (req.user.role_name === 'Nurses') {
    await query(`
      UPDATE Medical_Records SET treatment_plan=?, vital_signs=?, report_notes=?
      WHERE record_id=?
    `, [
      treatment_plan !== undefined ? treatment_plan : current.treatment_plan,
      vital_signs !== undefined ? vital_signs : current.vital_signs,
      report_notes !== undefined ? report_notes : current.report_notes,
      id
    ]);
    await logAudit(req.user, 'UPDATE_TREATMENT_HISTORY', 'Medical_Records', `Nurse updated treatment/vitals for record ID ${id}`);
    return res.json(await queryOne('SELECT * FROM Medical_Records WHERE record_id = ?', [id]));
  }

  const nextRx = prescriptions !== undefined ? prescriptions : current.prescriptions;
  const nextRxStatus = nextRx && nextRx.trim()
    ? (current.prescription_status === 'Dispensed' && nextRx === current.prescriptions ? 'Dispensed' : 'Pending')
    : 'N/A';

  await query(`
    UPDATE Medical_Records SET diagnosis=?, symptoms=?, prescriptions=?, treatment_plan=?, vital_signs=?, report_notes=?, prescription_status=?
    WHERE record_id=?
  `, [
    diagnosis || current.diagnosis,
    symptoms !== undefined ? symptoms : current.symptoms,
    nextRx,
    treatment_plan !== undefined ? treatment_plan : current.treatment_plan,
    vital_signs !== undefined ? vital_signs : current.vital_signs,
    report_notes !== undefined ? report_notes : current.report_notes,
    nextRxStatus,
    id
  ]);
  await logAudit(req.user, 'UPDATE_EMR', 'Medical_Records', `Updated EMR record ID ${id}`);
  res.json(await queryOne('SELECT * FROM Medical_Records WHERE record_id = ?', [id]));
}));

// ==========================================
// 3.6 LABORATORY MANAGEMENT
// ==========================================
app.get('/api/laboratory', authenticate, authorize('Doctors', 'Nurses', 'Laboratory Staff'), asyncHandler(async (req, res) => {
  const doctorId = await getDoctorIdForUser(req.user);
  res.json(await query(`
    SELECT l.*, p.full_name AS patient_name, p.patient_code, d.full_name AS doctor_name
    FROM Laboratory_Tests l
    JOIN Patients p ON l.patient_id = p.patient_id
    JOIN Doctors d ON l.doctor_id = d.doctor_id
    ${doctorId !== null ? 'WHERE l.doctor_id = ?' : ''}
    ORDER BY l.test_id DESC
  `, doctorId !== null ? [doctorId] : []));
}));

app.post('/api/laboratory', authenticate, authorize('Doctors'), asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, test_name, category, request_date, normal_range, fee } = req.body;
  const myDocId = await getDoctorIdForUser(req.user);
  const effectiveDoctorId = myDocId && myDocId > 0 ? myDocId : Number(doctor_id);
  if (myDocId !== null) {
    const allowedIds = await getDoctorPatientIds(myDocId);
    if (!allowedIds.has(Number(patient_id))) {
      return res.status(403).json({ error: 'Access denied: you can only request lab tests for patients assigned to you.' });
    }
  }
  const maxRow = await queryOne('SELECT COALESCE(MAX(test_id), 0) AS m FROM Laboratory_Tests');
  const test_code = `LAB-${maxRow.m + 4001}`;
  const result = await query(`
    INSERT INTO Laboratory_Tests (test_code, patient_id, doctor_id, test_name, category, request_date, normal_range, fee, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Requested')
  `, [test_code, Number(patient_id), effectiveDoctorId, test_name, category, request_date, normal_range || '', Number(fee || 1800)]);

  await logAudit(req.user, 'REQUEST_LAB_TEST', 'Laboratory_Tests', `Requested ${test_code} (${test_name})`);
  res.status(201).json(await queryOne('SELECT * FROM Laboratory_Tests WHERE test_id = ?', [result.insertId]));
}));

app.put('/api/laboratory/:id', authenticate, authorize('Laboratory Staff', 'Nurses'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = await queryOne('SELECT * FROM Laboratory_Tests WHERE test_id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'Lab test not found' });

  const { sample_collected, result_value, status, report_notes } = req.body;
  if (req.user.role_name === 'Nurses' && (result_value !== undefined || status === 'Completed')) {
    return res.status(403).json({ error: 'Nurses can only assist with sample collection; lab results must be entered by Laboratory Staff.' });
  }

  const collected = sample_collected !== undefined ? (sample_collected ? 1 : 0) : current.sample_collected;
  const collectedAt = collected && !current.sample_collected_at ? new Date().toISOString().slice(0, 16).replace('T', ' ') : current.sample_collected_at;

  await query(`
    UPDATE Laboratory_Tests SET sample_collected=?, sample_collected_at=?, result_value=?, status=?, report_notes=?
    WHERE test_id=?
  `, [collected, collectedAt, result_value !== undefined ? result_value : current.result_value, status || current.status, report_notes !== undefined ? report_notes : current.report_notes, id]);

  await logAudit(req.user, 'UPDATE_LAB_TEST', 'Laboratory_Tests', `Updated ${current.test_code} -> ${status || current.status}`);
  res.json(await queryOne('SELECT * FROM Laboratory_Tests WHERE test_id = ?', [id]));
}));

// ==========================================
// 3.7 PHARMACY MANAGEMENT
// ==========================================
function computeMedicineStatus(qty, reorder, expiryDate) {
  if (qty <= 0) return 'Out of Stock';
  if (expiryDate) {
    const exp = new Date(expiryDate);
    const soon = new Date();
    soon.setDate(soon.getDate() + 30);
    if (!Number.isNaN(exp.getTime()) && exp <= soon) return 'Expiring Soon';
  }
  return qty <= reorder ? 'Low Stock' : 'In Stock';
}

app.get('/api/pharmacy', authenticate, authorize('Pharmacists', 'Doctors'), asyncHandler(async (req, res) => {
  res.json(await query('SELECT * FROM Pharmacy ORDER BY medicine_id DESC'));
}));

app.post('/api/pharmacy', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const { medicine_name, generic_name, category, manufacturer, batch_number, stock_quantity, reorder_level, unit_price, expiry_date } = req.body;
  const maxRow = await queryOne('SELECT COALESCE(MAX(medicine_id), 0) AS m FROM Pharmacy');
  const medicine_code = `MED-${maxRow.m + 5001}`;
  const qty = Number(stock_quantity);
  const reorder = Number(reorder_level || 25);
  const status = computeMedicineStatus(qty, reorder, expiry_date);

  const result = await query(`
    INSERT INTO Pharmacy (medicine_code, medicine_name, generic_name, category, manufacturer, batch_number, stock_quantity, reorder_level, unit_price, expiry_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [medicine_code, medicine_name, generic_name || '', category, manufacturer || '', batch_number, qty, reorder, Number(unit_price), expiry_date, status]);

  await logAudit(req.user, 'ADD_MEDICINE', 'Pharmacy', `Added ${medicine_code} (${medicine_name})`);
  res.status(201).json(await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [result.insertId]));
}));

app.put('/api/pharmacy/:id', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const med = await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]);
  if (!med) return res.status(404).json({ error: 'Medicine not found' });

  const { medicine_name, generic_name, category, manufacturer, batch_number, stock_quantity, reorder_level, unit_price, expiry_date } = req.body;
  const qty = stock_quantity !== undefined ? Number(stock_quantity) : med.stock_quantity;
  const reorder = reorder_level !== undefined ? Number(reorder_level) : med.reorder_level;
  const exp = expiry_date || med.expiry_date;
  const status = computeMedicineStatus(qty, reorder, exp);

  await query(`
    UPDATE Pharmacy SET medicine_name=?, generic_name=?, category=?, manufacturer=?, batch_number=?, stock_quantity=?, reorder_level=?, unit_price=?, expiry_date=?, status=?
    WHERE medicine_id=?
  `, [
    medicine_name || med.medicine_name,
    generic_name !== undefined ? generic_name : med.generic_name,
    category || med.category,
    manufacturer !== undefined ? manufacturer : med.manufacturer,
    batch_number || med.batch_number,
    qty,
    reorder,
    unit_price !== undefined ? Number(unit_price) : med.unit_price,
    exp,
    status,
    id
  ]);

  await logAudit(req.user, 'UPDATE_MEDICINE', 'Pharmacy', `Updated ${med.medicine_code} (${medicine_name || med.medicine_name})`);
  res.json(await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]));
}));

app.put('/api/pharmacy/:id/dispense', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const quantity = Number(req.body.quantity || 1);
  if (quantity <= 0) return res.status(400).json({ error: 'Quantity must be greater than 0' });
  const med = await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]);
  if (!med) return res.status(404).json({ error: 'Medicine not found' });
  if (med.stock_quantity < quantity) return res.status(400).json({ error: 'Insufficient stock' });

  const newQty = med.stock_quantity - quantity;
  const status = computeMedicineStatus(newQty, med.reorder_level, med.expiry_date);
  await query('UPDATE Pharmacy SET stock_quantity = ?, status = ? WHERE medicine_id = ?', [newQty, status, id]);
  await logAudit(req.user, 'DISPENSE_MEDICINE', 'Pharmacy', `Dispensed ${quantity} units of ${med.medicine_name}`);
  res.json(await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]));
}));

app.put('/api/pharmacy/:id/restock', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const quantity = Number(req.body.quantity || 0);
  if (quantity <= 0) return res.status(400).json({ error: 'Restock quantity must be greater than 0' });
  const med = await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]);
  if (!med) return res.status(404).json({ error: 'Medicine not found' });

  const newQty = med.stock_quantity + quantity;
  const status = computeMedicineStatus(newQty, med.reorder_level, med.expiry_date);
  await query('UPDATE Pharmacy SET stock_quantity = ?, status = ? WHERE medicine_id = ?', [newQty, status, id]);
  await logAudit(req.user, 'RESTOCK_MEDICINE', 'Pharmacy', `Restocked +${quantity} units of ${med.medicine_name}`);
  res.json(await queryOne('SELECT * FROM Pharmacy WHERE medicine_id = ?', [id]));
}));

app.get('/api/pharmacy/prescriptions', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const rows = await query(`
    SELECT m.record_id, m.patient_id, m.doctor_id, m.visit_date, m.diagnosis, m.prescriptions,
           COALESCE(m.prescription_status, 'Pending') AS prescription_status,
           m.dispensed_by, m.dispensed_at,
           p.full_name AS patient_name, p.patient_code, p.allergies,
           d.full_name AS doctor_name
    FROM Medical_Records m
    JOIN Patients p ON m.patient_id = p.patient_id
    JOIN Doctors d ON m.doctor_id = d.doctor_id
    WHERE m.prescriptions IS NOT NULL AND TRIM(m.prescriptions) != ''
    ORDER BY (COALESCE(m.prescription_status, 'Pending') = 'Pending') DESC, m.record_id DESC
  `);
  res.json(rows);
}));

app.post('/api/pharmacy/prescriptions/:recordId/process', authenticate, authorize('Pharmacists'), asyncHandler(async (req, res) => {
  const recordId = Number(req.params.recordId);
  const { medicine_id, quantity } = req.body;
  const items = Array.isArray(req.body.items) && req.body.items.length > 0
    ? req.body.items
    : (medicine_id ? [{ medicine_id, quantity: Number(quantity || 1) }] : []);

  const rec = await queryOne('SELECT * FROM Medical_Records WHERE record_id = ?', [recordId]);
  if (!rec) return res.status(404).json({ error: 'Prescription record not found' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const dispensedSummary = [];
    for (const item of items) {
      const qty = Number(item.quantity || 1);
      if (qty <= 0) throw new Error('Dispense quantity must be greater than 0');
      const [medRows] = await conn.execute('SELECT * FROM Pharmacy WHERE medicine_id = ? FOR UPDATE', [Number(item.medicine_id)]);
      const med = medRows[0];
      if (!med) throw new Error('Selected medicine not found');
      if (med.stock_quantity < qty) throw new Error(`Insufficient stock for ${med.medicine_name} (Available: ${med.stock_quantity})`);
      const newQty = med.stock_quantity - qty;
      const status = computeMedicineStatus(newQty, med.reorder_level, med.expiry_date);
      await conn.execute('UPDATE Pharmacy SET stock_quantity = ?, status = ? WHERE medicine_id = ?', [newQty, status, med.medicine_id]);
      dispensedSummary.push(`${med.medicine_name} x${qty}`);
    }

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    await conn.execute(
      "UPDATE Medical_Records SET prescription_status = 'Dispensed', dispensed_by = ?, dispensed_at = ? WHERE record_id = ?",
      [req.user.full_name, nowStr, recordId]
    );
    await conn.commit();

    await logAudit(
      req.user,
      'PROCESS_PRESCRIPTION',
      'Pharmacy',
      `Processed prescription #${recordId}${dispensedSummary.length ? `: ${dispensedSummary.join(', ')}` : ''}`
    );
    res.json({ message: 'Prescription processed and dispensed successfully', dispensed: dispensedSummary });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally {
    conn.release();
  }
}));

// ==========================================
// 3.8 BILLING & PAYMENTS
// ==========================================
app.get('/api/billing', authenticate, authorize('Accountants'), asyncHandler(async (req, res) => {
  const bills = await query(`
    SELECT b.*, p.full_name AS patient_name, p.patient_code, p.phone
    FROM Billing b
    JOIN Patients p ON b.patient_id = p.patient_id
    ORDER BY b.bill_id DESC
  `);
  const payments = await query(`
    SELECT py.*, p.full_name AS patient_name, p.patient_code, b.invoice_number,
           b.consultation_charges, b.laboratory_charges, b.pharmacy_charges, b.admission_charges,
           b.total_amount, b.paid_amount
    FROM Payments py
    JOIN Patients p ON py.patient_id = p.patient_id
    JOIN Billing b ON py.bill_id = b.bill_id
    ORDER BY py.payment_id DESC
  `);
  res.json({ bills, payments });
}));

app.get('/api/billing/patient-charges/:patientId', authenticate, authorize('Accountants'), asyncHandler(async (req, res) => {
  const patientId = Number(req.params.patientId);
  const apt = await queryOne(`
    SELECT d.consultation_fee
    FROM Appointments a
    JOIN Doctors d ON a.doctor_id = d.doctor_id
    WHERE a.patient_id = ? AND a.status != 'Cancelled'
    ORDER BY a.appointment_id DESC LIMIT 1
  `, [patientId]);
  const labRow = await queryOne(
    "SELECT COALESCE(SUM(fee), 0) AS lab_total FROM Laboratory_Tests WHERE patient_id = ? AND status != 'Cancelled'",
    [patientId]
  );
  const admRow = await queryOne(`
    SELECT daily_rate, GREATEST(1, DATEDIFF(COALESCE(STR_TO_DATE(discharge_date, '%Y-%m-%d'), CURDATE()), STR_TO_DATE(admission_date, '%Y-%m-%d')) + 1) AS days
    FROM Admissions
    WHERE patient_id = ?
    ORDER BY admission_id DESC LIMIT 1
  `, [patientId]);

  res.json({
    consultation_charges: apt ? Number(apt.consultation_fee || 0) : 2500,
    laboratory_charges: Number(labRow?.lab_total || 0),
    admission_charges: admRow ? Number(admRow.daily_rate || 0) * Number(admRow.days || 1) : 0
  });
}));

app.post('/api/billing', authenticate, authorize('Accountants'), asyncHandler(async (req, res) => {
  const { patient_id, consultation_charges, laboratory_charges, pharmacy_charges, admission_charges, notes } = req.body;
  const c = Number(consultation_charges || 0);
  const l = Number(laboratory_charges || 0);
  const ph = Number(pharmacy_charges || 0);
  const ad = Number(admission_charges || 0);
  const total = c + l + ph + ad;

  const maxRow = await queryOne('SELECT COALESCE(MAX(bill_id), 0) AS m FROM Billing');
  const invoice_number = `INV-${maxRow.m + 6001}`;
  const today = new Date().toISOString().slice(0, 10);

  const result = await query(`
    INSERT INTO Billing (invoice_number, patient_id, bill_date, consultation_charges, laboratory_charges, pharmacy_charges, admission_charges, total_amount, paid_amount, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'Pending', ?)
  `, [invoice_number, Number(patient_id), today, c, l, ph, ad, total, notes || '']);

  await logAudit(req.user, 'GENERATE_BILL', 'Billing', `Generated ${invoice_number} for LKR ${total}`);
  res.status(201).json(await queryOne('SELECT * FROM Billing WHERE bill_id = ?', [result.insertId]));
}));

app.post('/api/payments', authenticate, authorize('Accountants'), asyncHandler(async (req, res) => {
  const { bill_id, amount, payment_method, reference_note } = req.body;
  const bill = await queryOne('SELECT * FROM Billing WHERE bill_id = ?', [Number(bill_id)]);
  if (!bill) return res.status(404).json({ error: 'Invoice not found' });

  const payAmount = Number(amount);
  const newPaid = Number(bill.paid_amount) + payAmount;
  const newStatus = newPaid >= Number(bill.total_amount) ? 'Paid' : 'Partial';
  const maxRow = await queryOne('SELECT COALESCE(MAX(payment_id), 0) AS m FROM Payments');
  const receipt_number = `RCP-${maxRow.m + 7001}`;
  const today = new Date().toISOString().slice(0, 10);

  const result = await query(`
    INSERT INTO Payments (receipt_number, bill_id, patient_id, payment_date, amount, payment_method, received_by, reference_note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [receipt_number, bill.bill_id, bill.patient_id, today, payAmount, payment_method, req.user.full_name, reference_note || '']);

  await query('UPDATE Billing SET paid_amount = ?, status = ? WHERE bill_id = ?', [newPaid, newStatus, bill.bill_id]);
  await logAudit(req.user, 'RECORD_PAYMENT', 'Payments', `Recorded ${receipt_number} (LKR ${payAmount}) for ${bill.invoice_number}`);
  res.status(201).json(await queryOne('SELECT * FROM Payments WHERE payment_id = ?', [result.insertId]));
}));

// ==========================================
// 3.9 STAFF MANAGEMENT (Employees, Attendance, Leave)
// ==========================================
app.get('/api/staff', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const employees = await query(`
    SELECT e.*, d.department_name
    FROM Employees e
    LEFT JOIN Departments d ON e.department_id = d.department_id
    ORDER BY e.employee_id DESC
  `);
  const attendance = await query(`
    SELECT sa.*, e.full_name, e.employee_code
    FROM Staff_Attendance sa
    JOIN Employees e ON sa.employee_id = e.employee_id
    ORDER BY sa.attendance_id DESC
    LIMIT 30
  `);
  const leaves = await query(`
    SELECT lr.*, e.full_name, e.employee_code
    FROM Leave_Records lr
    JOIN Employees e ON lr.employee_id = e.employee_id
    ORDER BY lr.leave_id DESC
  `);
  res.json({ employees, attendance, leaves });
}));

app.post('/api/staff', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { full_name, role_title, department_id, phone, email, join_date, salary } = req.body;
  const maxRow = await queryOne('SELECT COALESCE(MAX(employee_id), 0) AS m FROM Employees');
  const employee_code = `EMP-${String(maxRow.m + 1).padStart(3, '0')}`;
  const result = await query(`
    INSERT INTO Employees (employee_code, full_name, role_title, department_id, phone, email, join_date, salary, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')
  `, [employee_code, full_name, role_title, department_id ? Number(department_id) : null, phone, email || '', join_date, Number(salary || 0)]);

  await logAudit(req.user, 'REGISTER_EMPLOYEE', 'Employees', `Registered ${employee_code} (${full_name})`);
  res.status(201).json(await queryOne('SELECT * FROM Employees WHERE employee_id = ?', [result.insertId]));
}));

app.put('/api/staff/:id', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const emp = await queryOne('SELECT * FROM Employees WHERE employee_id = ?', [id]);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const { full_name, role_title, department_id, phone, email, salary, status } = req.body;
  await query(`
    UPDATE Employees SET full_name=?, role_title=?, department_id=?, phone=?, email=?, salary=?, status=?
    WHERE employee_id=?
  `, [
    full_name || emp.full_name,
    role_title || emp.role_title,
    department_id ? Number(department_id) : null,
    phone || emp.phone,
    email !== undefined ? email : emp.email,
    salary !== undefined ? Number(salary) : emp.salary,
    status || emp.status,
    id
  ]);
  await logAudit(req.user, 'UPDATE_EMPLOYEE', 'Employees', `Updated employee ${emp.employee_code} (Dept ID: ${department_id || 'Unassigned'})`);
  res.json(await queryOne('SELECT * FROM Employees WHERE employee_id = ?', [id]));
}));

app.post('/api/staff/attendance', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { employee_id, attendance_date, check_in, check_out, status } = req.body;
  const result = await query(
    'INSERT INTO Staff_Attendance (employee_id, attendance_date, check_in, check_out, status) VALUES (?, ?, ?, ?, ?)',
    [Number(employee_id), attendance_date, check_in || '08:00', check_out || null, status || 'Present']
  );
  await logAudit(req.user, 'RECORD_ATTENDANCE', 'Employees', `Marked attendance for employee ID ${employee_id}`);
  res.status(201).json(await queryOne('SELECT * FROM Staff_Attendance WHERE attendance_id = ?', [result.insertId]));
}));

app.post('/api/staff/leaves', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { employee_id, leave_type, start_date, end_date, reason } = req.body;
  const result = await query(
    "INSERT INTO Leave_Records (employee_id, leave_type, start_date, end_date, reason, status) VALUES (?, ?, ?, ?, ?, 'Pending')",
    [Number(employee_id), leave_type, start_date, end_date, reason || '']
  );
  await logAudit(req.user, 'REQUEST_LEAVE', 'Employees', `Leave request submitted for employee ID ${employee_id}`);
  res.status(201).json(await queryOne('SELECT * FROM Leave_Records WHERE leave_id = ?', [result.insertId]));
}));

app.put('/api/staff/leaves/:id', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;
  await query('UPDATE Leave_Records SET status = ? WHERE leave_id = ?', [status, id]);
  await logAudit(req.user, 'UPDATE_LEAVE', 'Employees', `Leave ID ${id} -> ${status}`);
  res.json(await queryOne('SELECT * FROM Leave_Records WHERE leave_id = ?', [id]));
}));

// ==========================================
// 3.10 REPORTS & ANALYTICS
// ==========================================
app.get('/api/reports', authenticate, authorize('Administrator', 'Laboratory Staff', 'Pharmacists', 'Accountants'), asyncHandler(async (req, res) => {
  const role = req.user.role_name;
  const isAdmin = role === 'Administrator';
  const allowPatient = isAdmin;
  const allowAppointment = isAdmin;
  const allowRevenue = isAdmin || role === 'Accountants';
  const allowPharmacy = isAdmin || role === 'Pharmacists';
  const allowLab = isAdmin || role === 'Laboratory Staff';
  const allowStaff = isAdmin;

  const patientReport = allowPatient ? {
    total: (await queryOne('SELECT COUNT(*) AS count FROM Patients')).count,
    byType: await query('SELECT patient_type AS label, COUNT(*) AS count FROM Patients GROUP BY patient_type'),
    byGender: await query('SELECT gender AS label, COUNT(*) AS count FROM Patients GROUP BY gender')
  } : null;
  const appointmentReport = allowAppointment ? {
    total: (await queryOne('SELECT COUNT(*) AS count FROM Appointments')).count,
    byStatus: await query('SELECT status AS label, COUNT(*) AS count FROM Appointments GROUP BY status'),
    byDepartment: await query(`
      SELECT d.department_name AS label, COUNT(*) AS count
      FROM Appointments a JOIN Departments d ON a.department_id = d.department_id
      GROUP BY d.department_name
    `)
  } : null;
  const revenueReport = allowRevenue ? {
    summary: await queryOne(`
      SELECT
        COALESCE(SUM(consultation_charges), 0) AS consultation,
        COALESCE(SUM(laboratory_charges), 0) AS laboratory,
        COALESCE(SUM(pharmacy_charges), 0) AS pharmacy,
        COALESCE(SUM(admission_charges), 0) AS admission,
        COALESCE(SUM(total_amount), 0) AS total_billed,
        COALESCE(SUM(paid_amount), 0) AS total_paid
      FROM Billing
    `),
    byMethod: await query('SELECT payment_method AS label, COALESCE(SUM(amount), 0) AS total FROM Payments GROUP BY payment_method')
  } : null;
  const pharmacyReport = allowPharmacy ? {
    totalItems: (await queryOne('SELECT COUNT(*) AS count FROM Pharmacy')).count,
    totalValue: (await queryOne('SELECT COALESCE(SUM(stock_quantity * unit_price), 0) AS value FROM Pharmacy')).value,
    byStatus: await query('SELECT status AS label, COUNT(*) AS count FROM Pharmacy GROUP BY status')
  } : null;
  const labReport = allowLab ? {
    totalTests: (await queryOne('SELECT COUNT(*) AS count FROM Laboratory_Tests')).count,
    byStatus: await query('SELECT status AS label, COUNT(*) AS count FROM Laboratory_Tests GROUP BY status')
  } : null;
  const staffReport = allowStaff ? {
    totalEmployees: (await queryOne('SELECT COUNT(*) AS count FROM Employees')).count,
    byDepartment: await query(`
      SELECT COALESCE(d.department_name, 'Unassigned') AS label, COUNT(*) AS count
      FROM Employees e LEFT JOIN Departments d ON e.department_id = d.department_id
      GROUP BY d.department_name
    `)
  } : null;

  res.json({ patientReport, appointmentReport, revenueReport, pharmacyReport, labReport, staffReport });
}));

// ==========================================
// 4 & 10. ADMIN: USERS, ROLES, AUDIT LOGS & BACKUP / RECOVERY
// ==========================================
app.get('/api/admin/overview', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const users = await query(`
    SELECT u.user_id, u.username, u.full_name, u.email, u.phone, u.role_id, u.department_id, u.status, u.last_login, r.role_name, d.department_name
    FROM Users u
    JOIN Roles r ON u.role_id = r.role_id
    LEFT JOIN Departments d ON u.department_id = d.department_id
    ORDER BY u.user_id ASC
  `);
  const roles = await query('SELECT * FROM Roles ORDER BY role_id ASC');
  const departments = await query('SELECT * FROM Departments ORDER BY department_name ASC');
  const auditLogs = await query('SELECT * FROM Audit_Logs ORDER BY log_id DESC LIMIT 50');
  res.json({ users, roles, departments, auditLogs });
}));

app.post('/api/admin/users', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { username, password, full_name, email, phone, role_id, department_id, specialization, schedule_days, schedule_hours, consultation_fee } = req.body;
  if (!username || !password || !full_name) {
    return res.status(400).json({ error: 'Username, password, and full name are required' });
  }
  const hash = hashPassword(password);
  const result = await query(`
    INSERT INTO Users (username, password_hash, full_name, email, phone, role_id, department_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [username.trim(), hash, full_name, email || '', phone || '', Number(role_id), department_id ? Number(department_id) : null]);

  const roleRow = await queryOne('SELECT role_name FROM Roles WHERE role_id = ?', [Number(role_id)]);
  if (roleRow?.role_name === 'Doctors') {
    const existingDoc = await queryOne('SELECT doctor_id FROM Doctors WHERE LOWER(full_name) = LOWER(?) AND user_id IS NULL', [full_name.trim()]);
    if (existingDoc) {
      await query('UPDATE Doctors SET user_id = ? WHERE doctor_id = ?', [result.insertId, existingDoc.doctor_id]);
    } else {
      const deptId = department_id ? Number(department_id) : 4;
      await query(`
        INSERT INTO Doctors (user_id, full_name, specialization, department_id, qualification, phone, email, consultation_fee, schedule_days, schedule_hours, status)
        VALUES (?, ?, ?, ?, 'MBBS', ?, ?, ?, ?, ?, 'Available')
      `, [
        result.insertId,
        full_name.trim(),
        specialization || 'General Specialist',
        deptId,
        phone || '+94 77 000 0000',
        email || '',
        Number(consultation_fee || 2500),
        schedule_days || 'Mon - Fri',
        schedule_hours || '09:00 AM - 02:00 PM'
      ]);
    }
  }

  await logAudit(req.user, 'CREATE_USER', 'Users', `Created user ${username}`);
  res.status(201).json({ user_id: result.insertId, username, full_name });
}));

app.put('/api/admin/users/:id', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = await queryOne('SELECT * FROM Users WHERE user_id = ?', [id]);
  if (!current) return res.status(404).json({ error: 'User not found' });

  const { full_name, email, phone, role_id, department_id, status, new_password } = req.body;
  if (new_password && new_password.length >= 6) {
    const newHash = hashPassword(new_password);
    await query('UPDATE Users SET password_hash = ? WHERE user_id = ?', [newHash, id]);
  }
  await query(`
    UPDATE Users SET full_name=?, email=?, phone=?, role_id=?, department_id=?, status=?
    WHERE user_id=?
  `, [
    full_name || current.full_name,
    email !== undefined ? email : current.email,
    phone !== undefined ? phone : current.phone,
    role_id ? Number(role_id) : current.role_id,
    department_id ? Number(department_id) : null,
    status || current.status,
    id
  ]);

  await logAudit(req.user, 'UPDATE_USER', 'User Management', `Updated user ${current.username} (Role ID: ${role_id || current.role_id}, Status: ${status || current.status})`);
  res.json({ message: 'User updated successfully' });
}));

app.put('/api/admin/roles/:id', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const role = await queryOne('SELECT * FROM Roles WHERE role_id = ?', [id]);
  if (!role) return res.status(404).json({ error: 'Role not found' });
  const { description, permissions } = req.body;
  await query(
    'UPDATE Roles SET description=?, permissions=? WHERE role_id=?',
    [description !== undefined ? description : role.description, permissions !== undefined ? permissions : role.permissions, id]
  );
  await logAudit(req.user, 'UPDATE_ROLE_RBAC', 'Access Control', `Updated permissions for role ${role.role_name}: ${permissions}`);
  res.json(await queryOne('SELECT * FROM Roles WHERE role_id = ?', [id]));
}));

app.get('/api/admin/backup', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const tables = ['Roles', 'Departments', 'Users', 'Patients', 'Patient_Documents', 'Doctors', 'Appointments', 'Admissions', 'Medical_Records', 'Laboratory_Tests', 'Pharmacy', 'Billing', 'Payments', 'Employees', 'Staff_Attendance', 'Leave_Records', 'Audit_Logs'];
  const backup = { exported_at: new Date().toISOString(), database: process.env.DB_NAME || 'hms_db', tables: {} };
  for (const t of tables) {
    backup.tables[t] = await query(`SELECT * FROM \`${t}\``);
  }
  await logAudit(req.user, 'DATABASE_BACKUP', 'Backup & Recovery', 'Exported MariaDB backup snapshot');
  res.setHeader('Content-Disposition', `attachment; filename="hms_mariadb_backup_${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(backup);
}));

app.get('/api/admin/backups', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const dir = backupsDir;
  if (!fs.existsSync(dir)) return res.json([]);
  const files = fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const stat = fs.statSync(path.join(dir, f));
      return { filename: f, size_kb: Math.max(1, Math.round(stat.size / 1024)), created_at: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json(files);
}));

app.post('/api/admin/backup-now', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const dir = backupsDir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tables = ['Roles', 'Departments', 'Users', 'Patients', 'Patient_Documents', 'Doctors', 'Appointments', 'Admissions', 'Medical_Records', 'Laboratory_Tests', 'Pharmacy', 'Billing', 'Payments', 'Employees', 'Staff_Attendance', 'Leave_Records', 'Audit_Logs'];
  const backup = { exported_at: new Date().toISOString(), database: process.env.DB_NAME || 'hms_db', type: req.body?.type || 'Full Backup', tables: {} };
  for (const t of tables) {
    backup.tables[t] = await query(`SELECT * FROM \`${t}\``);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `hms_snapshot_${stamp}.json`;
  fs.writeFileSync(path.join(dir, filename), JSON.stringify(backup, null, 2), 'utf8');
  await logAudit(req.user, 'SCHEDULED_BACKUP', 'Backup & Recovery', `Saved server backup snapshot ${filename}`);
  res.status(201).json({ filename, message: `Server backup snapshot saved: ${filename}` });
}));

app.post('/api/admin/restore', authenticate, authorize('Administrator'), asyncHandler(async (req, res) => {
  const { tables } = req.body || {};
  if (!tables || typeof tables !== 'object') {
    return res.status(400).json({ error: 'Invalid backup file format. Expected JSON with a "tables" object.' });
  }
  const allowedTables = ['Roles', 'Departments', 'Users', 'Patients', 'Patient_Documents', 'Doctors', 'Appointments', 'Admissions', 'Medical_Records', 'Laboratory_Tests', 'Pharmacy', 'Billing', 'Payments', 'Employees', 'Staff_Attendance', 'Leave_Records'];
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    let restoredRows = 0;
    for (const table of allowedTables) {
      const rows = tables[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      for (const row of rows) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        const colSql = cols.map((c) => `\`${c}\``).join(', ');
        const placeholders = cols.map(() => '?').join(', ');
        const updates = cols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
        const values = cols.map((c) => {
          const v = row[c];
          if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
            return v.slice(0, 19).replace('T', ' ');
          }
          return v;
        });
        await conn.execute(
          `INSERT INTO \`${table}\` (${colSql}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`,
          values
        );
        restoredRows += 1;
      }
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
    await logAudit(req.user, 'DATABASE_RESTORE', 'Backup & Recovery', `Restored backup snapshot (${restoredRows} records verified/upserted)`);
    res.json({ message: `Database recovery completed successfully (${restoredRows} records restored/verified).` });
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    await conn.rollback();
    res.status(400).json({ error: `Recovery failed: ${err.message}` });
  } finally {
    conn.release();
  }
}));

if (!isVercel) {
  const distDir = path.join(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
  
  ensureDbInitialized().finally(() => {
    app.listen(PORT, () => {
      console.log(`HMS Server running on http://localhost:${PORT}`);
    });
  });
}

module.exports = app;
