ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS asset_code VARCHAR(40) NULL AFTER id,
  ADD COLUMN IF NOT EXISTS vehicle_type ENUM('car','pickup','van','motorcycle','truck','other') NOT NULL DEFAULT 'other' AFTER vin,
  ADD COLUMN IF NOT EXISTS plate_state VARCHAR(100) NOT NULL DEFAULT '' AFTER vehicle_type,
  ADD COLUMN IF NOT EXISTS sticker VARCHAR(100) NOT NULL DEFAULT '' AFTER plate_state,
  ADD COLUMN IF NOT EXISTS maintenance_interval_months SMALLINT UNSIGNED NOT NULL DEFAULT 6 AFTER observations,
  ADD COLUMN IF NOT EXISTS maintenance_interval_km INT UNSIGNED NOT NULL DEFAULT 10000 AFTER maintenance_interval_months,
  ADD COLUMN IF NOT EXISTS validation_status ENUM('draft','validated') NOT NULL DEFAULT 'validated' AFTER maintenance_interval_km;

UPDATE vehicles SET asset_code = CONCAT('VP-', LPAD(id, 6, '0')) WHERE asset_code IS NULL OR asset_code = '';
UPDATE vehicles SET economic_number = NULL WHERE economic_number = '';
UPDATE vehicles SET plates = NULL WHERE plates = '';
UPDATE vehicles SET vin = NULL WHERE vin = '';

ALTER TABLE vehicles
  MODIFY economic_number VARCHAR(40) NULL,
  MODIFY plates VARCHAR(30) NULL,
  MODIFY vin VARCHAR(40) NULL,
  MODIFY brand VARCHAR(80) NOT NULL DEFAULT '',
  MODIFY model VARCHAR(100) NOT NULL DEFAULT '',
  MODIFY year SMALLINT UNSIGNED NOT NULL DEFAULT 0;

ALTER TABLE operators
  ADD COLUMN IF NOT EXISTS role ENUM('operator','leader','coordinator','supervisor') NOT NULL DEFAULT 'operator' AFTER name,
  ADD COLUMN IF NOT EXISTS license_validity_type ENUM('fixed','permanent','unknown') NOT NULL DEFAULT 'fixed' AFTER license_expiry,
  MODIFY license_number VARCHAR(80) NULL,
  MODIFY license_expiry DATE NULL;

ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS crew_id INT UNSIGNED NULL AFTER operator_id,
  ADD COLUMN IF NOT EXISTS baseline TINYINT(1) NOT NULL DEFAULT 0 AFTER observations;

ALTER TABLE maintenance
  MODIFY next_date DATE NULL,
  MODIFY workshop VARCHAR(180) NOT NULL DEFAULT '',
  MODIFY responsible VARCHAR(150) NOT NULL DEFAULT '';

ALTER TABLE insurance_policies
  MODIFY coverage VARCHAR(150) NOT NULL DEFAULT '',
  MODIFY start_date DATE NULL;

ALTER TABLE compliance_records
  MODIFY folio VARCHAR(120) NOT NULL DEFAULT '',
  MODIFY issue_date DATE NULL;

ALTER TABLE vehicle_documents
  ADD COLUMN IF NOT EXISTS owner_type ENUM('vehicle','person','assignment','insurance','compliance','maintenance') NOT NULL DEFAULT 'vehicle' AFTER vehicle_id,
  ADD COLUMN IF NOT EXISTS owner_id INT UNSIGNED NULL AFTER owner_type,
  ADD COLUMN IF NOT EXISTS source_type ENUM('internal','external') NOT NULL DEFAULT 'internal' AFTER uploaded_by,
  ADD COLUMN IF NOT EXISTS external_url VARCHAR(1000) NULL AFTER source_type,
  ADD COLUMN IF NOT EXISTS access_status ENUM('unchecked','available','unavailable') NOT NULL DEFAULT 'unchecked' AFTER external_url,
  ADD COLUMN IF NOT EXISTS supersedes_id INT UNSIGNED NULL AFTER access_status,
  MODIFY vehicle_id INT UNSIGNED NULL,
  MODIFY storage_name VARCHAR(255) NULL,
  MODIFY mime VARCHAR(100) NOT NULL DEFAULT '',
  MODIFY size INT UNSIGNED NOT NULL DEFAULT 0,
  MODIFY uploaded_by INT UNSIGNED NULL;

UPDATE vehicle_documents SET owner_id = vehicle_id WHERE owner_id IS NULL;
ALTER TABLE vehicle_documents MODIFY owner_id INT UNSIGNED NOT NULL;
