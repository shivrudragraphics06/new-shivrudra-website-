-- Select u450446868_shivrudra in phpMyAdmin before importing.
-- Creates this admin account or resets its password if it already exists.
SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO admins (name, email, password_hash, status)
VALUES ('Admin', 'info@shivrudragraphics.com', '$2b$12$WYF/KwjykpkuHmgd53wUQOdm5bY5g1Th.96Q5yoXm4.VNBCelwCsW', 'ACTIVE')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  password_hash = VALUES(password_hash),
  status = 'ACTIVE';
COMMIT;
