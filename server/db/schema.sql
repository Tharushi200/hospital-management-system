-- Hospital Management System (HMS) — MariaDB / phpMyAdmin SQL Script
-- Strictly aligned with Section 6 (Database Modules) of the Software Specification Document

CREATE DATABASE IF NOT EXISTS `hms_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `hms_db`;

CREATE TABLE IF NOT EXISTS `Roles` (
  `role_id` INT AUTO_INCREMENT PRIMARY KEY,
  `role_name` VARCHAR(100) NOT NULL UNIQUE,
  `description` TEXT,
  `permissions` TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Departments` (
  `department_id` INT AUTO_INCREMENT PRIMARY KEY,
  `department_name` VARCHAR(150) NOT NULL UNIQUE,
  `head_of_department` VARCHAR(150),
  `location` VARCHAR(150),
  `contact_ext` VARCHAR(50),
  `status` VARCHAR(50) DEFAULT 'Active'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Users` (
  `user_id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150),
  `phone` VARCHAR(50),
  `role_id` INT NOT NULL,
  `department_id` INT NULL,
  `status` VARCHAR(50) DEFAULT 'Active',
  `last_login` VARCHAR(50) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`role_id`) REFERENCES `Roles`(`role_id`),
  FOREIGN KEY (`department_id`) REFERENCES `Departments`(`department_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Patients` (
  `patient_id` INT AUTO_INCREMENT PRIMARY KEY,
  `patient_code` VARCHAR(50) NOT NULL UNIQUE,
  `full_name` VARCHAR(150) NOT NULL,
  `date_of_birth` VARCHAR(20) NOT NULL,
  `gender` VARCHAR(20) NOT NULL,
  `blood_group` VARCHAR(10),
  `phone` VARCHAR(50) NOT NULL,
  `email` VARCHAR(150),
  `address` TEXT,
  `emergency_contact` VARCHAR(200),
  `patient_type` VARCHAR(50) DEFAULT 'Outpatient',
  `allergies` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Patient_Documents` (
  `document_id` INT AUTO_INCREMENT PRIMARY KEY,
  `patient_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(255) NOT NULL,
  `uploaded_by` VARCHAR(150),
  `uploaded_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Doctors` (
  `doctor_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `specialization` VARCHAR(150) NOT NULL,
  `department_id` INT NOT NULL,
  `qualification` VARCHAR(150),
  `phone` VARCHAR(50) NOT NULL,
  `email` VARCHAR(150),
  `consultation_fee` DECIMAL(10,2) DEFAULT 2500.00,
  `schedule_days` VARCHAR(100) NOT NULL,
  `schedule_hours` VARCHAR(100) NOT NULL,
  `status` VARCHAR(50) DEFAULT 'Available',
  FOREIGN KEY (`user_id`) REFERENCES `Users`(`user_id`),
  FOREIGN KEY (`department_id`) REFERENCES `Departments`(`department_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Appointments` (
  `appointment_id` INT AUTO_INCREMENT PRIMARY KEY,
  `appointment_code` VARCHAR(50) NOT NULL UNIQUE,
  `patient_id` INT NOT NULL,
  `doctor_id` INT NOT NULL,
  `department_id` INT NOT NULL,
  `appointment_date` VARCHAR(20) NOT NULL,
  `appointment_time` VARCHAR(20) NOT NULL,
  `reason` TEXT,
  `status` VARCHAR(50) DEFAULT 'Scheduled',
  `notes` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`),
  FOREIGN KEY (`doctor_id`) REFERENCES `Doctors`(`doctor_id`),
  FOREIGN KEY (`department_id`) REFERENCES `Departments`(`department_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Admissions` (
  `admission_id` INT AUTO_INCREMENT PRIMARY KEY,
  `admission_code` VARCHAR(50) NOT NULL UNIQUE,
  `patient_id` INT NOT NULL,
  `doctor_id` INT NOT NULL,
  `department_id` INT NOT NULL,
  `ward_name` VARCHAR(100) NOT NULL,
  `bed_number` VARCHAR(50) NOT NULL,
  `admission_date` VARCHAR(20) NOT NULL,
  `discharge_date` VARCHAR(20) NULL,
  `diagnosis_summary` TEXT,
  `daily_rate` DECIMAL(10,2) DEFAULT 5500.00,
  `status` VARCHAR(50) DEFAULT 'Admitted',
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`),
  FOREIGN KEY (`doctor_id`) REFERENCES `Doctors`(`doctor_id`),
  FOREIGN KEY (`department_id`) REFERENCES `Departments`(`department_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Medical_Records` (
  `record_id` INT AUTO_INCREMENT PRIMARY KEY,
  `patient_id` INT NOT NULL,
  `doctor_id` INT NOT NULL,
  `visit_date` VARCHAR(20) NOT NULL,
  `diagnosis` TEXT NOT NULL,
  `symptoms` TEXT,
  `prescriptions` TEXT,
  `treatment_plan` TEXT,
  `vital_signs` TEXT,
  `report_notes` TEXT,
  `prescription_status` VARCHAR(50) DEFAULT 'Pending',
  `dispensed_by` VARCHAR(150) NULL,
  `dispensed_at` VARCHAR(50) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`),
  FOREIGN KEY (`doctor_id`) REFERENCES `Doctors`(`doctor_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Laboratory_Tests` (
  `test_id` INT AUTO_INCREMENT PRIMARY KEY,
  `test_code` VARCHAR(50) NOT NULL UNIQUE,
  `patient_id` INT NOT NULL,
  `doctor_id` INT NOT NULL,
  `test_name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `request_date` VARCHAR(20) NOT NULL,
  `sample_collected` TINYINT(1) DEFAULT 0,
  `sample_collected_at` VARCHAR(30) NULL,
  `result_value` VARCHAR(150) NULL,
  `normal_range` VARCHAR(150),
  `status` VARCHAR(50) DEFAULT 'Requested',
  `fee` DECIMAL(10,2) DEFAULT 1800.00,
  `report_notes` TEXT,
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`),
  FOREIGN KEY (`doctor_id`) REFERENCES `Doctors`(`doctor_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Pharmacy` (
  `medicine_id` INT AUTO_INCREMENT PRIMARY KEY,
  `medicine_code` VARCHAR(50) NOT NULL UNIQUE,
  `medicine_name` VARCHAR(150) NOT NULL,
  `generic_name` VARCHAR(150),
  `category` VARCHAR(100) NOT NULL,
  `manufacturer` VARCHAR(150),
  `batch_number` VARCHAR(100) NOT NULL,
  `stock_quantity` INT NOT NULL DEFAULT 0,
  `reorder_level` INT NOT NULL DEFAULT 25,
  `unit_price` DECIMAL(10,2) NOT NULL,
  `expiry_date` VARCHAR(20) NOT NULL,
  `status` VARCHAR(50) DEFAULT 'In Stock'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Billing` (
  `bill_id` INT AUTO_INCREMENT PRIMARY KEY,
  `invoice_number` VARCHAR(50) NOT NULL UNIQUE,
  `patient_id` INT NOT NULL,
  `bill_date` VARCHAR(20) NOT NULL,
  `consultation_charges` DECIMAL(10,2) DEFAULT 0,
  `laboratory_charges` DECIMAL(10,2) DEFAULT 0,
  `pharmacy_charges` DECIMAL(10,2) DEFAULT 0,
  `admission_charges` DECIMAL(10,2) DEFAULT 0,
  `total_amount` DECIMAL(10,2) NOT NULL,
  `paid_amount` DECIMAL(10,2) DEFAULT 0,
  `status` VARCHAR(50) DEFAULT 'Pending',
  `notes` TEXT,
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Payments` (
  `payment_id` INT AUTO_INCREMENT PRIMARY KEY,
  `receipt_number` VARCHAR(50) NOT NULL UNIQUE,
  `bill_id` INT NOT NULL,
  `patient_id` INT NOT NULL,
  `payment_date` VARCHAR(20) NOT NULL,
  `amount` DECIMAL(10,2) NOT NULL,
  `payment_method` VARCHAR(50) NOT NULL,
  `received_by` VARCHAR(150),
  `reference_note` TEXT,
  FOREIGN KEY (`bill_id`) REFERENCES `Billing`(`bill_id`),
  FOREIGN KEY (`patient_id`) REFERENCES `Patients`(`patient_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Employees` (
  `employee_id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_code` VARCHAR(50) NOT NULL UNIQUE,
  `user_id` INT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `role_title` VARCHAR(150) NOT NULL,
  `department_id` INT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `email` VARCHAR(150),
  `join_date` VARCHAR(20) NOT NULL,
  `salary` DECIMAL(10,2) DEFAULT 0,
  `status` VARCHAR(50) DEFAULT 'Active',
  FOREIGN KEY (`user_id`) REFERENCES `Users`(`user_id`),
  FOREIGN KEY (`department_id`) REFERENCES `Departments`(`department_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Staff_Attendance` (
  `attendance_id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_id` INT NOT NULL,
  `attendance_date` VARCHAR(20) NOT NULL,
  `check_in` VARCHAR(20),
  `check_out` VARCHAR(20),
  `status` VARCHAR(50) DEFAULT 'Present',
  FOREIGN KEY (`employee_id`) REFERENCES `Employees`(`employee_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Leave_Records` (
  `leave_id` INT AUTO_INCREMENT PRIMARY KEY,
  `employee_id` INT NOT NULL,
  `leave_type` VARCHAR(50) NOT NULL,
  `start_date` VARCHAR(20) NOT NULL,
  `end_date` VARCHAR(20) NOT NULL,
  `reason` TEXT,
  `status` VARCHAR(50) DEFAULT 'Pending',
  FOREIGN KEY (`employee_id`) REFERENCES `Employees`(`employee_id`)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Audit_Logs` (
  `log_id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `username` VARCHAR(100),
  `role_name` VARCHAR(100),
  `action` VARCHAR(100) NOT NULL,
  `module` VARCHAR(100) NOT NULL,
  `details` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ==========================================
-- SEED DUMMY DATA (All 7 Roles & Modules)
-- Unique strong passwords per role (Admin@2026, DocNimal@2026, etc.)
-- ==========================================

INSERT IGNORE INTO `Roles` (`role_id`, `role_name`, `description`, `permissions`) VALUES
(1, 'Administrator', 'User roles & access control, doctor/staff management, reports, audit logs & backup/recovery', 'dashboard,doctors,staff,reports'),
(2, 'Doctors', 'Patient consultation, EMR diagnosis, prescriptions, lab requests, schedule', 'dashboard,patients,doctors,appointments,emr,laboratory'),
(3, 'Nurses', 'Inpatient/outpatient care, admissions, treatment updates & lab sample collection', 'dashboard,patients,admissions,emr,laboratory'),
(4, 'Receptionists', 'Patient registration, documents, appointment scheduling & admission registration', 'dashboard,patients,appointments,doctors,admissions'),
(5, 'Laboratory Staff', 'Lab test requests, sample collection, result entry, report generation & lab reports', 'dashboard,laboratory,reports'),
(6, 'Pharmacists', 'Medicine inventory, prescription processing, stock, expiry alerts & pharmacy reports', 'dashboard,pharmacy,reports'),
(7, 'Accountants', 'Billing, consultation/lab/pharmacy/admission charges, payments, receipts & revenue reports', 'dashboard,billing,reports');

INSERT IGNORE INTO `Departments` (`department_id`, `department_name`, `head_of_department`, `location`, `contact_ext`, `status`) VALUES
(1, 'Cardiology', 'Dr. Nimal Perera', 'Block A - Floor 2', 'Ext. 201', 'Active'),
(2, 'Neurology', 'Dr. Kavindi Silva', 'Block A - Floor 3', 'Ext. 301', 'Active'),
(3, 'Pediatrics', 'Dr. Ruwan Fernando', 'Block B - Floor 1', 'Ext. 105', 'Active'),
(4, 'General Medicine', 'Dr. Amaya Jayawardena', 'Block B - Floor 2', 'Ext. 210', 'Active'),
(5, 'Laboratory & Diagnostics', 'Saman Kumara', 'Block C - Ground', 'Ext. 112', 'Active'),
(6, 'Pharmacy & Dispensary', 'Dilani Rajapaksa', 'Block A - Ground', 'Ext. 108', 'Active'),
(7, 'Administration & Finance', 'Kasun Wijesinghe', 'Admin Wing - Floor 1', 'Ext. 101', 'Active');

INSERT IGNORE INTO `Users` (`user_id`, `username`, `password_hash`, `full_name`, `email`, `phone`, `role_id`, `department_id`) VALUES
(1, 'admin', '9eab7467656f4048ad03313c52129a0d:e5a9fa04b96a446a2f7c3dc031d50ff508be86fbe0be1dbc048139f632559d0c541b499fa5c9278ebbf5298fe02d347fa49b26d15a814228cf9f72af6702f273', 'Kasun Wijesinghe', 'admin@hms-care.org', '+94 77 100 1001', 1, 7),
(2, 'dr.nimal', '830e54314c45ab59d43cece24a6f6e5b:3060c4479bd7f01b92ef7fe71b4894e015a5d49d8c558c2506cb1b6e1f976173d57368cd7f88e5ee9e52e6c4440c2dd28ad6db0de87e71844dba3fdc35a81df7', 'Dr. Nimal Perera', 'nimal.p@hms-care.org', '+94 77 200 2001', 2, 1),
(3, 'nurse.asha', 'e04c7d0b38ea4d31bf3f7e1b5e2945ec:6a5074cb9e18377ab19c9e074f63629b49fa234d7708685ad3aebe491c057bee635273170f3825c9ec53e62e2a38dc5673563a13507ac886a578765045ad0775', 'Asha Gunasekara', 'asha.g@hms-care.org', '+94 77 300 3001', 3, 4),
(4, 'reception', '4cdd9c18a3a812f9d050cc12291165a1:153fe5d02cf9d6ac1cd823beb674fde8a750e838d6f199b6bee1bb3394a22ed1559b00e36731f7aec767a9de1a6a730c8daa91634773bc9867837031da4cc00c', 'Tharushi Mendis', 'reception@hms-care.org', '+94 77 400 4001', 4, 7),
(5, 'lab.saman', '26b3f3ab0f1e83c60d0939b32371e862:5100ceb26b93938f8f68b2da3206a002ad242123cf252227b43819aac59d1cb4071fdae29f7b5143ecb36715f15286af2994ad705a602f5e50155814c1724e62', 'Saman Kumara', 'lab@hms-care.org', '+94 77 500 5001', 5, 5),
(6, 'pharma.dilani', '62319f8797ec267301326553e9f8f017:5125a3904ad9c6fecdfb7ebac9c1402d40dc8d5c8389e3b0ea470a5fa5d2af061192c2d16b9dcef2cd910f2d50ed4fb39912d5d2e8d50d1eaa76549a6dfa4d7a', 'Dilani Rajapaksa', 'pharmacy@hms-care.org', '+94 77 600 6001', 6, 6),
(7, 'accounts', '7e1fd28e9e48bddd46acb3838c91f0a8:d9413270707975e494fb6cdd92afa2421fc0c5e84b515bc80051ba77628db8da460d50d00b565621ee6a3dc89f8a47d5b370d75d9b47b63d8e52a90baedf570a', 'Malith Senanayake', 'accounts@hms-care.org', '+94 77 700 7001', 7, 7);

INSERT IGNORE INTO `Doctors` (`doctor_id`, `user_id`, `full_name`, `specialization`, `department_id`, `qualification`, `phone`, `email`, `consultation_fee`, `schedule_days`, `schedule_hours`, `status`) VALUES
(1, 2, 'Dr. Nimal Perera', 'Senior Cardiologist', 1, 'MBBS, MD (Cardiology)', '+94 77 200 2001', 'nimal.p@hms-care.org', 3500.00, 'Mon, Wed, Fri', '08:30 AM - 02:00 PM', 'Available'),
(2, NULL, 'Dr. Kavindi Silva', 'Consultant Neurologist', 2, 'MBBS, MRCP (Neuro)', '+94 77 200 2002', 'kavindi.s@hms-care.org', 3800.00, 'Tue, Thu, Sat', '09:00 AM - 03:00 PM', 'Available'),
(3, NULL, 'Dr. Ruwan Fernando', 'Pediatric Specialist', 3, 'MBBS, DCH, MD', '+94 77 200 2003', 'ruwan.f@hms-care.org', 2500.00, 'Mon - Fri', '08:00 AM - 01:00 PM', 'Available'),
(4, NULL, 'Dr. Amaya Jayawardena', 'General Physician', 4, 'MBBS, MD (Medicine)', '+94 77 200 2004', 'amaya.j@hms-care.org', 2200.00, 'Mon - Sat', '10:00 AM - 05:00 PM', 'On Rounds');

INSERT IGNORE INTO `Patients` (`patient_id`, `patient_code`, `full_name`, `date_of_birth`, `gender`, `blood_group`, `phone`, `email`, `address`, `emergency_contact`, `patient_type`, `allergies`) VALUES
(1, 'PAT-1001', 'Sandun Wickramasinghe', '1986-04-12', 'Male', 'O+', '+94 71 456 7890', 'sandun.w@email.com', '42 Galle Road, Colombo 03', 'Anoma Wickramasinghe (+94 71 456 7891)', 'Inpatient', 'Penicillin'),
(2, 'PAT-1002', 'Nethmi Bandara', '1994-09-23', 'Female', 'A+', '+94 77 889 1122', 'nethmi.b@email.com', '18 Kandy Road, Peradeniya', 'Rohan Bandara (+94 77 889 1123)', 'Outpatient', 'None'),
(3, 'PAT-1003', 'Kamal Rathnayake', '1972-11-05', 'Male', 'B+', '+94 76 321 6540', 'kamal.r@email.com', '75 Negombo Road, Wattala', 'Sriyani Rathnayake (+94 76 321 6541)', 'Inpatient', 'Sulfa drugs'),
(4, 'PAT-1004', 'Dinithi Karunaratne', '2018-02-14', 'Female', 'AB+', '+94 75 998 4411', 'parent.karu@email.com', '12 Temple Lane, Maharagama', 'Chathura Karunaratne (+94 75 998 4410)', 'Outpatient', 'None'),
(5, 'PAT-1005', 'Pradeep Dissanayake', '1965-07-30', 'Male', 'O-', '+94 70 234 5678', 'pradeep.d@email.com', '99 Lake Drive, Rajagiriya', 'Nadeesha Dissanayake (+94 70 234 5679)', 'Outpatient', 'Aspirin');

INSERT IGNORE INTO `Appointments` (`appointment_id`, `appointment_code`, `patient_id`, `doctor_id`, `department_id`, `appointment_date`, `appointment_time`, `reason`, `status`, `notes`) VALUES
(1, 'APT-2001', 2, 1, 1, CURDATE(), '09:30', 'Routine Cardiac Checkup & ECG', 'Confirmed', 'Fasting lipid profile requested'),
(2, 'APT-2002', 4, 3, 3, CURDATE(), '10:30', 'Seasonal Fever & Immunization', 'Scheduled', 'Bring vaccination card'),
(3, 'APT-2003', 5, 4, 4, CURDATE(), '11:45', 'Blood Pressure Follow-up', 'Completed', 'Vitals stable'),
(4, 'APT-2004', 1, 1, 1, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00', 'Post-admission Echo Review', 'Scheduled', 'Ward 2A patient'),
(5, 'APT-2005', 3, 2, 2, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00', 'Migraine & Nerve Assessment', 'Scheduled', 'MRI review');

INSERT IGNORE INTO `Admissions` (`admission_id`, `admission_code`, `patient_id`, `doctor_id`, `department_id`, `ward_name`, `bed_number`, `admission_date`, `discharge_date`, `diagnosis_summary`, `daily_rate`, `status`) VALUES
(1, 'ADM-3001', 1, 1, 1, 'Cardiac ICU', 'ICU-04', DATE_SUB(CURDATE(), INTERVAL 1 DAY), NULL, 'Acute Angina observation & monitoring', 8500.00, 'Admitted'),
(2, 'ADM-3002', 3, 2, 2, 'Neuro Ward B', 'NB-12', CURDATE(), NULL, 'Severe vertigo and neurological workup', 5500.00, 'Admitted');

INSERT IGNORE INTO `Medical_Records` (`record_id`, `patient_id`, `doctor_id`, `visit_date`, `diagnosis`, `symptoms`, `prescriptions`, `treatment_plan`, `vital_signs`, `report_notes`) VALUES
(1, 1, 1, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'Stable Angina Pectoris', 'Chest tightness on exertion, mild dyspnea', 'Atorvastatin 20mg OD, Clopidogrel 75mg OD, Nitroglycerin PRN', 'Continuous ECG monitoring, low-sodium diet, cardiac enzymes test', 'BP: 142/88 mmHg, HR: 84 bpm, SpO2: 98%', 'Admitted to Cardiac ICU for 48h observation.'),
(2, 2, 1, CURDATE(), 'Mild Sinus Tachycardia', 'Palpitations after caffeine intake', 'Propranolol 10mg BD for 14 days', 'Reduce caffeine, 12-lead ECG and Thyroid panel', 'BP: 118/76 mmHg, HR: 102 bpm, Temp: 36.7°C', 'Follow-up in 2 weeks.'),
(3, 5, 4, CURDATE(), 'Essential Hypertension (Controlled)', 'No acute complaints', 'Losartan 50mg OD', 'Continue current antihypertensive therapy, daily BP log', 'BP: 126/80 mmHg, HR: 72 bpm, Weight: 74kg', 'Next review in 1 month.');

INSERT IGNORE INTO `Laboratory_Tests` (`test_id`, `test_code`, `patient_id`, `doctor_id`, `test_name`, `category`, `request_date`, `sample_collected`, `sample_collected_at`, `result_value`, `normal_range`, `status`, `fee`, `report_notes`) VALUES
(1, 'LAB-4001', 1, 1, 'Troponin-I & Cardiac Enzymes', 'Cardiology', CURDATE(), 1, NOW(), '0.02 ng/mL', '< 0.04 ng/mL', 'Completed', 3200.00, 'Within normal cardiac reference range'),
(2, 'LAB-4002', 2, 1, 'Thyroid Function Panel (TSH, T3, T4)', 'Endocrinology', CURDATE(), 1, NOW(), NULL, '0.4 - 4.0 mIU/L', 'Sample Collected', 2800.00, 'Processing in analyzer'),
(3, 'LAB-4003', 3, 2, 'Complete Blood Count (CBC)', 'Hematology', CURDATE(), 0, NULL, NULL, '4.5 - 11.0 x10^9/L', 'Requested', 1200.00, 'Awaiting ward sample collection'),
(4, 'LAB-4004', 4, 3, 'Dengue NS1 Antigen', 'Microbiology', CURDATE(), 0, NULL, NULL, 'Negative', 'Requested', 1800.00, 'Urgent pediatric request');

INSERT IGNORE INTO `Pharmacy` (`medicine_id`, `medicine_code`, `medicine_name`, `generic_name`, `category`, `manufacturer`, `batch_number`, `stock_quantity`, `reorder_level`, `unit_price`, `expiry_date`, `status`) VALUES
(1, 'MED-5001', 'Atorvastatin 20mg', 'Atorvastatin Calcium', 'Cardiovascular', 'GSK Pharma', 'BT-2026A', 420, 50, 45.00, DATE_ADD(CURDATE(), INTERVAL 365 DAY), 'In Stock'),
(2, 'MED-5002', 'Amoxicillin 500mg', 'Amoxicillin Trihydrate', 'Antibiotics', 'SPC Sri Lanka', 'BT-2026B', 18, 40, 32.00, DATE_ADD(CURDATE(), INTERVAL 365 DAY), 'Low Stock'),
(3, 'MED-5003', 'Paracetamol 500mg', 'Acetaminophen', 'Analgesics', 'State Pharma', 'BT-2026C', 850, 100, 8.50, DATE_ADD(CURDATE(), INTERVAL 365 DAY), 'In Stock'),
(4, 'MED-5004', 'Insulin Glargine 100IU', 'Insulin Glargine', 'Endocrinology', 'Sanofi', 'BT-2025X', 14, 20, 2450.00, DATE_ADD(CURDATE(), INTERVAL 20 DAY), 'Expiring Soon'),
(5, 'MED-5005', 'Losartan Potassium 50mg', 'Losartan', 'Antihypertensive', 'Cipla', 'BT-2026D', 310, 50, 28.00, DATE_ADD(CURDATE(), INTERVAL 365 DAY), 'In Stock');

INSERT IGNORE INTO `Billing` (`bill_id`, `invoice_number`, `patient_id`, `bill_date`, `consultation_charges`, `laboratory_charges`, `pharmacy_charges`, `admission_charges`, `total_amount`, `paid_amount`, `status`, `notes`) VALUES
(1, 'INV-6001', 1, CURDATE(), 3500.00, 3200.00, 1850.00, 8500.00, 17050.00, 10000.00, 'Partial', 'Cardiac ICU Day 1 + Lab + Meds'),
(2, 'INV-6002', 5, CURDATE(), 2200.00, 0.00, 840.00, 0.00, 3040.00, 3040.00, 'Paid', 'OPD Consultation + Losartan 30 days'),
(3, 'INV-6003', 2, CURDATE(), 3500.00, 2800.00, 450.00, 0.00, 6750.00, 0.00, 'Pending', 'Cardiology OPD + Thyroid Panel');

INSERT IGNORE INTO `Payments` (`payment_id`, `receipt_number`, `bill_id`, `patient_id`, `payment_date`, `amount`, `payment_method`, `received_by`, `reference_note`) VALUES
(1, 'RCP-7001', 1, 1, CURDATE(), 10000.00, 'Card', 'Malith Senanayake', 'Visa **** 4421 Advance'),
(2, 'RCP-7002', 2, 5, CURDATE(), 3040.00, 'Cash', 'Tharushi Mendis', 'Full settlement at OPD counter');

INSERT IGNORE INTO `Employees` (`employee_id`, `employee_code`, `user_id`, `full_name`, `role_title`, `department_id`, `phone`, `email`, `join_date`, `salary`, `status`) VALUES
(1, 'EMP-001', 1, 'Kasun Wijesinghe', 'Hospital Administrator', 7, '+94 77 100 1001', 'admin@hms-care.org', '2022-01-10', 185000.00, 'Active'),
(2, 'EMP-002', 2, 'Dr. Nimal Perera', 'Senior Cardiologist', 1, '+94 77 200 2001', 'nimal.p@hms-care.org', '2020-05-15', 320000.00, 'Active'),
(3, 'EMP-003', 3, 'Asha Gunasekara', 'Senior Nursing Officer', 4, '+94 77 300 3001', 'asha.g@hms-care.org', '2021-03-01', 95000.00, 'Active'),
(4, 'EMP-004', 4, 'Tharushi Mendis', 'Front Desk Receptionist', 7, '+94 77 400 4001', 'reception@hms-care.org', '2023-06-12', 65000.00, 'Active'),
(5, 'EMP-005', 5, 'Saman Kumara', 'Chief Lab Technologist', 5, '+94 77 500 5001', 'lab@hms-care.org', '2021-09-20', 110000.00, 'Active'),
(6, 'EMP-006', 6, 'Dilani Rajapaksa', 'Chief Pharmacist', 6, '+94 77 600 6001', 'pharmacy@hms-care.org', '2022-08-01', 115000.00, 'Active'),
(7, 'EMP-007', 7, 'Malith Senanayake', 'Senior Accountant', 7, '+94 77 700 7001', 'accounts@hms-care.org', '2022-02-14', 125000.00, 'Active');

INSERT IGNORE INTO `Staff_Attendance` (`attendance_id`, `employee_id`, `attendance_date`, `check_in`, `check_out`, `status`) VALUES
(1, 1, CURDATE(), '08:00', NULL, 'Present'),
(2, 2, CURDATE(), '08:25', NULL, 'Present'),
(3, 3, CURDATE(), '07:45', NULL, 'Present'),
(4, 4, CURDATE(), '08:05', NULL, 'Present'),
(5, 5, CURDATE(), '08:10', NULL, 'Present');

INSERT IGNORE INTO `Leave_Records` (`leave_id`, `employee_id`, `leave_type`, `start_date`, `end_date`, `reason`, `status`) VALUES
(1, 6, 'Annual Leave', DATE_ADD(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'Family commitment', 'Approved'),
(2, 3, 'Medical Leave', DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'Seasonal flu', 'Approved');

INSERT IGNORE INTO `Audit_Logs` (`log_id`, `user_id`, `username`, `role_name`, `action`, `module`, `details`) VALUES
(1, 1, 'admin', 'Administrator', 'SYSTEM_INIT', 'Database', 'Initialized MariaDB hms_db with Section 6 modules and seed data');
