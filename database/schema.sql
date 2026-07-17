SET NAMES utf8mb4;
SET time_zone = '-06:00';

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','capture','viewer') NOT NULL DEFAULT 'viewer',
  active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_active_role (active, role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_permission_overrides (
  user_id INT UNSIGNED NOT NULL,
  permission_key VARCHAR(100) NOT NULL,
  allowed TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, permission_key),
  CONSTRAINT fk_user_permission_overrides_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  KEY idx_user_permission_overrides_key (permission_key, allowed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  asset_code VARCHAR(40) NULL,
  economic_number VARCHAR(40) NULL,
  plates VARCHAR(30) NULL,
  vin VARCHAR(40) NULL,
  vehicle_type ENUM('car','pickup','van','motorcycle','truck','other') NOT NULL DEFAULT 'other',
  plate_state VARCHAR(100) NOT NULL DEFAULT '',
  sticker VARCHAR(100) NOT NULL DEFAULT '',
  brand VARCHAR(80) NOT NULL DEFAULT '',
  model VARCHAR(100) NOT NULL DEFAULT '',
  year SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  color VARCHAR(60) NOT NULL DEFAULT '',
  engine VARCHAR(100) NOT NULL DEFAULT '',
  serial VARCHAR(100) NOT NULL DEFAULT '',
  fuel_type VARCHAR(40) NOT NULL,
  expected_efficiency DECIMAL(8,2) NOT NULL DEFAULT 0,
  company VARCHAR(150) NOT NULL,
  project VARCHAR(150) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  responsible VARCHAR(150) NOT NULL,
  status ENUM('active','detained','workshop','out_of_service','decommissioned') NOT NULL DEFAULT 'active',
  odometer INT UNSIGNED NOT NULL DEFAULT 0,
  gps_installed TINYINT(1) NOT NULL DEFAULT 0,
  gps_provider VARCHAR(100) NOT NULL DEFAULT '',
  gps_device_id VARCHAR(100) NOT NULL DEFAULT '',
  gps_url VARCHAR(500) NOT NULL DEFAULT '',
  observations TEXT NOT NULL,
  maintenance_interval_months SMALLINT UNSIGNED NOT NULL DEFAULT 6,
  maintenance_interval_km INT UNSIGNED NOT NULL DEFAULT 10000,
  validation_status ENUM('draft','validated') NOT NULL DEFAULT 'validated',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_vehicles_asset_code (asset_code),
  UNIQUE KEY uq_vehicles_economic (economic_number),
  UNIQUE KEY uq_vehicles_plates (plates),
  UNIQUE KEY uq_vehicles_vin (vin),
  KEY idx_vehicles_status_project (status, project),
  KEY idx_vehicles_location (state, city),
  KEY idx_vehicles_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS operators (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  role ENUM('operator','leader','coordinator','supervisor') NOT NULL DEFAULT 'operator',
  position VARCHAR(100) NOT NULL,
  project VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  license_number VARCHAR(80) NULL,
  license_expiry DATE NULL,
  license_validity_type ENUM('fixed','permanent','unknown') NOT NULL DEFAULT 'fixed',
  status ENUM('active','inactive','suspended') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_operators_license (license_number),
  KEY idx_operators_expiry (license_expiry),
  KEY idx_operators_project_status (project, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  number VARCHAR(80) NOT NULL,
  concept VARCHAR(150) NOT NULL DEFAULT '',
  project VARCHAR(150) NOT NULL,
  zone VARCHAR(100) NOT NULL DEFAULT '',
  leader_id INT UNSIGNED NULL,
  coordinator_id INT UNSIGNED NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_crews_leader FOREIGN KEY (leader_id) REFERENCES operators(id),
  CONSTRAINT fk_crews_coordinator FOREIGN KEY (coordinator_id) REFERENCES operators(id),
  UNIQUE KEY uq_crews_number_project (number, project),
  KEY idx_crews_project_status (project, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crew_memberships (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  crew_id INT UNSIGNED NOT NULL,
  operator_id INT UNSIGNED NOT NULL,
  role ENUM('leader','coordinator','member') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  baseline TINYINT(1) NOT NULL DEFAULT 0,
  observations TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_crew_memberships_crew FOREIGN KEY (crew_id) REFERENCES crews(id),
  CONSTRAINT fk_crew_memberships_operator FOREIGN KEY (operator_id) REFERENCES operators(id),
  KEY idx_crew_memberships_history (crew_id, start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  operator_id INT UNSIGNED NOT NULL,
  crew_id INT UNSIGNED NULL,
  project VARCHAR(150) NOT NULL,
  delivery_date DATE NOT NULL,
  return_date DATE NULL,
  observations TEXT NOT NULL,
  baseline TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_assignments_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_assignments_operator FOREIGN KEY (operator_id) REFERENCES operators(id),
  CONSTRAINT fk_assignments_crew FOREIGN KEY (crew_id) REFERENCES crews(id),
  KEY idx_assignments_vehicle_active (vehicle_id, return_date, deleted_at),
  KEY idx_assignments_operator_active (operator_id, return_date, deleted_at),
  KEY idx_assignments_dates (delivery_date, return_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branding_jobs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  crew_id INT UNSIGNED NULL,
  scheduled_date DATE NULL,
  zone VARCHAR(100) NOT NULL DEFAULT '',
  missing_parts VARCHAR(500) NOT NULL DEFAULT '',
  responsible VARCHAR(180) NOT NULL DEFAULT '',
  status ENUM('pending','scheduled','in_progress','completed','rescheduled','cancelled') NOT NULL DEFAULT 'pending',
  baseline TINYINT(1) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_branding_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_branding_crew FOREIGN KEY (crew_id) REFERENCES crews(id),
  KEY idx_branding_schedule (scheduled_date, status),
  KEY idx_branding_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS equipment_checks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  inspection_date DATE NOT NULL,
  item ENUM('bazooka','spare_tire','jack','wrench','reflective','grill','other') NOT NULL,
  status ENUM('present','missing','damaged','not_applicable') NOT NULL,
  commitment_date DATE NULL,
  responsible VARCHAR(180) NOT NULL DEFAULT '',
  baseline TINYINT(1) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_equipment_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_equipment_vehicle_date (vehicle_id, inspection_date),
  KEY idx_equipment_status_commitment (status, commitment_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS maintenance (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  type VARCHAR(60) NOT NULL,
  service_date DATE NOT NULL,
  mileage INT UNSIGNED NOT NULL,
  next_date DATE NULL,
  next_mileage INT UNSIGNED NOT NULL,
  workshop VARCHAR(180) NOT NULL DEFAULT '',
  invoice VARCHAR(100) NOT NULL DEFAULT '',
  cost DECIMAL(13,2) NOT NULL DEFAULT 0,
  responsible VARCHAR(150) NOT NULL DEFAULT '',
  notes TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_maintenance_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_maintenance_vehicle_date (vehicle_id, service_date),
  KEY idx_maintenance_due (next_date, next_mileage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fuel_loads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  liters DECIMAL(10,2) NOT NULL,
  amount DECIMAL(13,2) NOT NULL,
  station VARCHAR(180) NOT NULL,
  odometer INT UNSIGNED NOT NULL,
  distance INT UNSIGNED NOT NULL DEFAULT 0,
  efficiency DECIMAL(8,2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_fuel_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_fuel_vehicle_date (vehicle_id, date, odometer),
  KEY idx_fuel_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tires (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  brand VARCHAR(100) NOT NULL,
  position VARCHAR(80) NOT NULL,
  installation_date DATE NOT NULL,
  installation_mileage INT UNSIGNED NOT NULL,
  useful_life_km INT UNSIGNED NOT NULL,
  next_change_date DATE NOT NULL,
  status ENUM('installed','replaced') NOT NULL DEFAULT 'installed',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_tires_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_tires_vehicle_status (vehicle_id, status),
  KEY idx_tires_change_date (next_change_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS insurance_policies (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  insurer VARCHAR(150) NOT NULL,
  policy VARCHAR(120) NOT NULL,
  coverage VARCHAR(150) NOT NULL DEFAULT '',
  deductible DECIMAL(6,2) NOT NULL DEFAULT 0,
  start_date DATE NULL,
  expiry_date DATE NOT NULL,
  premium DECIMAL(13,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_insurance_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_insurance_policy (policy),
  KEY idx_insurance_expiry (expiry_date),
  KEY idx_insurance_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS compliance_records (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  type ENUM('verification','tenure','endorsement','registration_card','emissions') NOT NULL,
  folio VARCHAR(120) NOT NULL DEFAULT '',
  issue_date DATE NULL,
  expiry_date DATE NOT NULL,
  cost DECIMAL(13,2) NOT NULL DEFAULT 0,
  status ENUM('pending','completed') NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_compliance_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  KEY idx_compliance_expiry (expiry_date, status),
  KEY idx_compliance_vehicle_type (vehicle_id, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expenses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  project VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL,
  supplier VARCHAR(180) NOT NULL,
  description VARCHAR(500) NOT NULL,
  amount DECIMAL(13,2) NOT NULL,
  invoice VARCHAR(120) NOT NULL DEFAULT '',
  source_type ENUM('manual','maintenance','fuel') NOT NULL DEFAULT 'manual',
  source_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_expenses_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  UNIQUE KEY uq_expense_source (source_type, source_id),
  KEY idx_expenses_vehicle_date (vehicle_id, date),
  KEY idx_expenses_project_date (project, date),
  KEY idx_expenses_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NULL,
  owner_type ENUM('vehicle','person','assignment','insurance','compliance','maintenance') NOT NULL DEFAULT 'vehicle',
  owner_id INT UNSIGNED NOT NULL,
  category VARCHAR(80) NOT NULL,
  name VARCHAR(255) NOT NULL,
  storage_name VARCHAR(255) NULL,
  mime VARCHAR(100) NOT NULL DEFAULT '',
  size INT UNSIGNED NOT NULL DEFAULT 0,
  uploaded_by INT UNSIGNED NULL,
  source_type ENUM('internal','external') NOT NULL DEFAULT 'internal',
  external_url VARCHAR(1000) NULL,
  access_status ENUM('unchecked','available','unavailable') NOT NULL DEFAULT 'unchecked',
  supersedes_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_documents_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_documents_user FOREIGN KEY (uploaded_by) REFERENCES users(id),
  CONSTRAINT fk_documents_supersedes FOREIGN KEY (supersedes_id) REFERENCES vehicle_documents(id),
  KEY idx_documents_owner_category (owner_type, owner_id, category),
  KEY idx_documents_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_entries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type ENUM('company','project','city','zone','brand','insurer','workshop') NOT NULL,
  name VARCHAR(180) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  UNIQUE KEY uq_catalog_type_name (type, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalog_aliases (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  catalog_entry_id INT UNSIGNED NOT NULL,
  alias VARCHAR(180) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_catalog_alias_entry FOREIGN KEY (catalog_entry_id) REFERENCES catalog_entries(id),
  UNIQUE KEY uq_catalog_alias (catalog_entry_id, alias)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS import_batches (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(80) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  snapshot_date DATE NOT NULL,
  status ENUM('draft','validated','committed','cancelled') NOT NULL DEFAULT 'draft',
  summary_json JSON NOT NULL,
  committed_at DATETIME NULL,
  committed_by INT UNSIGNED NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_import_batches_creator FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_import_batches_committer FOREIGN KEY (committed_by) REFERENCES users(id),
  KEY idx_import_batches_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS import_rows (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  batch_id INT UNSIGNED NOT NULL,
  candidate_key VARCHAR(190) NOT NULL,
  kind VARCHAR(60) NOT NULL,
  source_sheet VARCHAR(120) NOT NULL,
  source_row INT UNSIGNED NOT NULL,
  data_json JSON NOT NULL,
  issues_json JSON NOT NULL,
  status ENUM('ready','warning','blocked','accepted','discarded','committed') NOT NULL,
  resolution_note VARCHAR(500) NOT NULL DEFAULT '',
  resolved_by INT UNSIGNED NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_import_rows_batch FOREIGN KEY (batch_id) REFERENCES import_batches(id),
  CONSTRAINT fk_import_rows_resolver FOREIGN KEY (resolved_by) REFERENCES users(id),
  UNIQUE KEY uq_import_candidate (batch_id, candidate_key),
  KEY idx_import_rows_status (batch_id, status, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  user_name VARCHAR(180) NOT NULL,
  action ENUM('create','update','deactivate','login','import') NOT NULL,
  entity VARCHAR(80) NOT NULL,
  entity_id INT UNSIGNED NULL,
  details VARCHAR(500) NOT NULL,
  before_data JSON NULL,
  after_data JSON NULL,
  ip_address VARCHAR(45) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  KEY idx_audit_entity (entity, entity_id),
  KEY idx_audit_user_date (user_id, created_at),
  KEY idx_audit_date (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  successful TINYINT(1) NOT NULL DEFAULT 0,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_login_limit (email, ip_address, successful, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
