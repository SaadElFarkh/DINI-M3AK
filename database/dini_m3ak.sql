-- ============================================================
-- DINI M3AK - Schema + donnees de demonstration
-- Compatible MariaDB 10.4 / XAMPP
--
-- IMPORTANT:
-- 1) Ce script reconstruit les TABLES de dini_m3ak.
-- 2) Il supprime les anciennes tables et leurs donnees.
-- 3) Il ne supprime PAS la base de donnees elle-meme.
-- 4) A executer uniquement apres sauvegarde, sur une installation
--    neuve ou une base dont les donnees peuvent etre remplacees.
-- ============================================================

CREATE DATABASE IF NOT EXISTS dini_m3ak
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dini_m3ak;

SET NAMES utf8mb4;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
SET FOREIGN_KEY_CHECKS = 0;

-- Suppression dans l'ordre inverse des dependances
DROP TABLE IF EXISTS vehicle_confirmations;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS admin_actions;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS email_verifications;
DROP TABLE IF EXISTS auth_tokens;
DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS trips;
DROP TABLE IF EXISTS driver_profiles;
DROP TABLE IF EXISTS vehicles;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS contact_messages;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS institutions;

-- 1. Tables de base sans dependances
CREATE TABLE institutions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom VARCHAR(120) NOT NULL,
  adresse VARCHAR(255) NOT NULL,
  ville VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  logo VARCHAR(255) DEFAULT NULL,
  email_domaine VARCHAR(150) DEFAULT NULL,
  statut ENUM('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_institutions_statut (statut),
  KEY idx_institutions_ville (ville)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom_role VARCHAR(50) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_nom (nom_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(180) NOT NULL,
  password VARCHAR(255) NOT NULL,
  telephone VARCHAR(25) DEFAULT NULL,
  categorie ENUM('ETUDIANT','EMPLOYE','ADMINISTRATIF','ENSEIGNANT','AUTRE') NOT NULL DEFAULT 'ETUDIANT',
  identifiant_membre VARCHAR(100) DEFAULT NULL,
  photo VARCHAR(255) DEFAULT NULL,
  account_status ENUM('PENDING','ACTIVE','SUSPENDED','REJECTED') NOT NULL DEFAULT 'PENDING',
  email_verified_at DATETIME DEFAULT NULL,
  institution_id INT UNSIGNED DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_institution (institution_id),
  KEY idx_users_status (account_status),
  KEY idx_users_categorie (categorie),
  CONSTRAINT fk_users_institution
    FOREIGN KEY (institution_id) REFERENCES institutions(id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Relations directes avec users / roles
CREATE TABLE user_roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_role (user_id, role_id),
  KEY idx_user_roles_role (role_id),
  CONSTRAINT fk_user_roles_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_user_roles_role
    FOREIGN KEY (role_id) REFERENCES roles(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vehicles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  marque VARCHAR(80) NOT NULL,
  modele VARCHAR(100) NOT NULL,
  couleur VARCHAR(50) NOT NULL,
  matricule VARCHAR(30) NOT NULL,
  nombre_places TINYINT UNSIGNED NOT NULL,
  photo VARCHAR(255) DEFAULT NULL,
  statut_verification ENUM('PENDING','VERIFIED','REJECTED') NOT NULL DEFAULT 'PENDING',
  motif_rejet VARCHAR(500) DEFAULT NULL,
  actif TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicles_matricule (matricule),
  KEY idx_vehicles_user (user_id),
  KEY idx_vehicles_statut (statut_verification),
  CONSTRAINT fk_vehicles_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_vehicles_places CHECK (nombre_places BETWEEN 1 AND 9)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE driver_profiles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  statut ENUM('UNDER_REVIEW','VERIFIED','REJECTED') NOT NULL DEFAULT 'UNDER_REVIEW',
  motif_rejet VARCHAR(500) DEFAULT NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verified_at DATETIME DEFAULT NULL,
  verified_by INT UNSIGNED DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_driver_user (user_id),
  KEY idx_driver_statut (statut),
  KEY idx_driver_verifier (verified_by),
  CONSTRAINT fk_driver_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_driver_verifier
    FOREIGN KEY (verified_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Trajets et reservations
CREATE TABLE trips (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  institution_id INT UNSIGNED NOT NULL,
  conducteur_id INT UNSIGNED NOT NULL,
  vehicle_id INT UNSIGNED NOT NULL,
  depart VARCHAR(180) NOT NULL,
  adresse_depart VARCHAR(255) DEFAULT NULL,
  destination VARCHAR(180) NOT NULL,
  adresse_arrivee VARCHAR(255) DEFAULT NULL,
  date_depart DATE NOT NULL,
  heure_depart TIME NOT NULL,
  date_arrivee DATE DEFAULT NULL,
  heure_arrivee TIME DEFAULT NULL,
  nombre_places_proposees TINYINT UNSIGNED NOT NULL,
  prix DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  description TEXT DEFAULT NULL,
  conditions TEXT DEFAULT NULL,
  statut ENUM('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
  cancelled_by INT UNSIGNED DEFAULT NULL,
  cancel_reason VARCHAR(500) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_trips_institution (institution_id),
  KEY idx_trips_conducteur (conducteur_id),
  KEY idx_trips_vehicle (vehicle_id),
  KEY idx_trips_date (date_depart, heure_depart),
  KEY idx_trips_route (depart, destination),
  KEY idx_trips_statut (statut),
  KEY idx_trips_cancelled_by (cancelled_by),
  CONSTRAINT fk_trips_institution
    FOREIGN KEY (institution_id) REFERENCES institutions(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_trips_conducteur
    FOREIGN KEY (conducteur_id) REFERENCES users(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_trips_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_trips_cancelled_by
    FOREIGN KEY (cancelled_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_trips_places CHECK (nombre_places_proposees BETWEEN 1 AND 9),
  CONSTRAINT chk_trips_prix CHECK (prix >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reservations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  trip_id INT UNSIGNED NOT NULL,
  passager_id INT UNSIGNED NOT NULL,
  nombre_places TINYINT UNSIGNED NOT NULL,
  statut ENUM('PENDING','ACCEPTED','REJECTED','CANCELLED','COMPLETED') NOT NULL DEFAULT 'PENDING',
  message VARCHAR(500) DEFAULT NULL,
  date_reservation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at DATETIME DEFAULT NULL,
  cancelled_by INT UNSIGNED DEFAULT NULL,
  cancel_reason VARCHAR(500) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_reservations_trip (trip_id),
  KEY idx_reservations_passager (passager_id),
  KEY idx_reservations_statut (statut),
  KEY idx_reservations_trip_statut (trip_id, statut),
  KEY idx_reservations_cancelled_by (cancelled_by),
  CONSTRAINT fk_reservations_trip
    FOREIGN KEY (trip_id) REFERENCES trips(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_passager
    FOREIGN KEY (passager_id) REFERENCES users(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_reservations_cancelled_by
    FOREIGN KEY (cancelled_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_reservations_places CHECK (nombre_places BETWEEN 1 AND 9)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tables dependantes des reservations / users
CREATE TABLE vehicle_confirmations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reservation_id INT UNSIGNED NOT NULL,
  statut ENUM('PENDING','CONFIRMED','MISMATCH') NOT NULL DEFAULT 'PENDING',
  note VARCHAR(500) DEFAULT NULL,
  date_confirmation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_confirmation_reservation (reservation_id),
  CONSTRAINT fk_confirmation_reservation
    FOREIGN KEY (reservation_id) REFERENCES reservations(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reservation_id INT UNSIGNED NOT NULL,
  auteur_id INT UNSIGNED NOT NULL,
  cible_id INT UNSIGNED NOT NULL,
  note TINYINT UNSIGNED NOT NULL,
  commentaire TEXT DEFAULT NULL,
  statut ENUM('VISIBLE','HIDDEN') NOT NULL DEFAULT 'VISIBLE',
  date_evaluation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  moderated_by INT UNSIGNED DEFAULT NULL,
  moderated_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reviews_reservation (reservation_id),
  KEY idx_reviews_cible (cible_id),
  KEY idx_reviews_statut (statut),
  KEY idx_reviews_auteur (auteur_id),
  KEY idx_reviews_moderator (moderated_by),
  CONSTRAINT fk_reviews_reservation
    FOREIGN KEY (reservation_id) REFERENCES reservations(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_auteur
    FOREIGN KEY (auteur_id) REFERENCES users(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_cible
    FOREIGN KEY (cible_id) REFERENCES users(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_moderator
    FOREIGN KEY (moderated_by) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_reviews_note CHECK (note BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reports (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reservation_id INT UNSIGNED NOT NULL,
  auteur_id INT UNSIGNED NOT NULL,
  cible_id INT UNSIGNED DEFAULT NULL,
  institution_id INT UNSIGNED NOT NULL,
  type ENUM('VEHICULE_NON_CONFORME','CONDUCTEUR_ABSENT','COMPORTEMENT','SECURITE','AUTRE') NOT NULL,
  description TEXT NOT NULL,
  statut ENUM('OPEN','UNDER_REVIEW','RESOLVED','REJECTED') NOT NULL DEFAULT 'OPEN',
  decision TEXT DEFAULT NULL,
  traite_par INT UNSIGNED DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_reports_institution (institution_id),
  KEY idx_reports_statut (statut),
  KEY idx_reports_reservation (reservation_id),
  KEY idx_reports_auteur (auteur_id),
  KEY idx_reports_cible (cible_id),
  KEY idx_reports_handler (traite_par),
  CONSTRAINT fk_reports_reservation
    FOREIGN KEY (reservation_id) REFERENCES reservations(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reports_auteur
    FOREIGN KEY (auteur_id) REFERENCES users(id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_reports_cible
    FOREIGN KEY (cible_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_reports_handler
    FOREIGN KEY (traite_par) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_reports_institution
    FOREIGN KEY (institution_id) REFERENCES institutions(id)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  type VARCHAR(50) NOT NULL,
  titre VARCHAR(150) NOT NULL,
  message VARCHAR(500) NOT NULL,
  lien VARCHAR(255) DEFAULT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_notifications_user_read (user_id, is_read),
  KEY idx_notifications_created (created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_actions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id INT UNSIGNED NOT NULL,
  institution_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) DEFAULT NULL,
  entity_id INT UNSIGNED DEFAULT NULL,
  details TEXT DEFAULT NULL,
  ip VARCHAR(45) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_admin_actions_admin (admin_id),
  KEY idx_admin_actions_institution (institution_id),
  KEY idx_admin_actions_created (created_at),
  CONSTRAINT fk_admin_actions_admin
    FOREIGN KEY (admin_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_admin_actions_institution
    FOREIGN KEY (institution_id) REFERENCES institutions(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_tokens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_token (token_hash),
  KEY idx_auth_user (user_id),
  KEY idx_auth_expires (expires_at),
  CONSTRAINT fk_auth_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE email_verifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_email_token (token_hash),
  KEY idx_email_user (user_id),
  CONSTRAINT fk_email_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reset_token (token_hash),
  KEY idx_reset_user (user_id),
  CONSTRAINT fk_reset_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_attempts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(180) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  success TINYINT(1) NOT NULL DEFAULT 0,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_login_email_time (email, attempted_at),
  KEY idx_login_ip_time (ip, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE contact_messages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL,
  sujet VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  statut ENUM('NEW','READ','ARCHIVED') NOT NULL DEFAULT 'NEW',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_contact_statut (statut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settings (
  cle VARCHAR(80) NOT NULL,
  valeur TEXT DEFAULT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (cle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- DONNEES DE DEMONSTRATION
-- Les mots de passe ci-dessous sont des hash repris des anciens
-- dumps. Verifier les connexions avec le code PHP avant usage.
-- ============================================================

INSERT INTO roles (id, nom_role, description) VALUES
(1, 'ADMIN', 'Administrateur global de la plateforme'),
(2, 'MEMBER', 'Membre standard (passager)'),
(3, 'CONDUCTOR', 'Membre conducteur');

INSERT INTO institutions
(id, nom, adresse, ville, description, email_domaine, statut)
VALUES
(1, 'Universite Hassan II - Mohammedia', 'Avenue Hassan II, Mohammedia', 'Mohammedia',
 'Etablissement public d''enseignement superieur et de recherche.', '@uh2c.ma', 'ACTIVE'),
(2, 'EMSI Casablanca', 'Boulevard Moulay Youssef, Casablanca', 'Casablanca',
 'Ecole de management et d''ingenierie des systemes d''information.', '@emsi.ma', 'ACTIVE'),
(3, 'ENSA Kenitra', 'Avenue de l''Universite, Kenitra', 'Kenitra',
 'Ecole nationale des sciences appliquees.', '@ensa-kenitra.ma', 'INACTIVE');

-- IMPORTANT: les hash sont conserves depuis les dumps fournis.
-- Ne pas considerer les mots de passe en commentaire comme verifies.
INSERT INTO users
(id, nom, prenom, email, password, telephone, categorie, identifiant_membre,
 account_status, email_verified_at, institution_id)
VALUES
(1, 'Super', 'Admin', 'superadmin@dinim3ak.ma',
 '$2y$10$k9x66B31aUsNW1.fpLdLUug35TKyxPqWqaacaszl1e9M6mWQBuVL6',
 '+212 6 00 00 00 01', 'ADMINISTRATIF', 'SA-0001', 'ACTIVE', NOW(), NULL),
(4, 'El Amrani', 'Yasmine', 'passager@uh2c.ma',
 '$2y$10$rrH/Ama.CXPrFfRxZbQXNOWHOzwbzcKbhpiRJgCavc2ClH7c6Tks2',
 '+212 6 11 22 33 44', 'ETUDIANT', 'UH2C-ETU-2041', 'ACTIVE', NOW(), 1),
(5, 'Ouazzani', 'Mehdi', 'conducteur@uh2c.ma',
 '$2y$10$wOXLaZruS.k8dkUfIerrFObC4FxCiOSbRtkpqggPre5snoaKx/G.e',
 '+212 6 22 33 44 55', 'ETUDIANT', 'UH2C-ETU-1187', 'ACTIVE', NOW(), 1),
(6, 'Idrissi', 'Salma', 'salma@uh2c.ma',
 '$2y$10$wOXLaZruS.k8dkUfIerrFObC4FxCiOSbRtkpqggPre5snoaKx/G.e',
 '+212 6 33 44 55 66', 'ENSEIGNANT', 'UH2C-ENS-0091', 'ACTIVE', NOW(), 1),
(7, 'Tazi', 'Hamza', 'hamza@uh2c.ma',
 '$2y$10$rrH/Ama.CXPrFfRxZbQXNOWHOzwbzcKbhpiRJgCavc2ClH7c6Tks2',
 '+212 6 44 55 66 77', 'ETUDIANT', 'UH2C-ETU-3301', 'ACTIVE', NOW(), 1),
(10, 'Idrissi', 'Sara', 'sara@emsi.ma',
 '$2y$10$rrH/Ama.CXPrFfRxZbQXNOWHOzwbzcKbhpiRJgCavc2ClH7c6Tks2',
 '+212 6 77 88 99 00', 'ETUDIANT', 'EMSI-ETU-2201', 'ACTIVE', NOW(), 2),
(11, 'Fassi', 'Anas', 'anas@emsi.ma',
 '$2y$10$wOXLaZruS.k8dkUfIerrFObC4FxCiOSbRtkpqggPre5snoaKx/G.e',
 '+212 6 88 99 00 11', 'ETUDIANT', 'EMSI-ETU-1102', 'ACTIVE', NOW(), 2);

INSERT INTO user_roles (user_id, role_id) VALUES
(1, 1),
(4, 2),
(5, 2), (5, 3),
(6, 2), (6, 3),
(7, 2),
(10, 2),
(11, 2), (11, 3);

INSERT INTO driver_profiles (user_id, statut, submitted_at, verified_at, verified_by)
VALUES
(5, 'VERIFIED', NOW(), NOW(), 1),
(6, 'VERIFIED', NOW(), NOW(), 1),
(11, 'VERIFIED', NOW(), NOW(), 1);

INSERT INTO vehicles
(id, user_id, marque, modele, couleur, matricule, nombre_places, statut_verification, actif)
VALUES
(1, 5, 'Dacia', 'Logan', 'Blanc', '12345-A-1', 4, 'VERIFIED', 1),
(2, 6, 'Renault', 'Clio', 'Gris', '23456-B-2', 4, 'VERIFIED', 1),
(3, 11, 'Peugeot', '208', 'Noir', '34567-C-3', 4, 'VERIFIED', 1);

INSERT INTO trips
(id, institution_id, conducteur_id, vehicle_id, depart, destination,
 date_depart, heure_depart, nombre_places_proposees, prix, description, statut)
VALUES
(1, 1, 5, 1, 'Mohammedia', 'Casablanca', '2027-01-05', '07:30:00', 3, 15.00,
 'Trajet de demonstration UH2C vers Casablanca.', 'SCHEDULED'),
(2, 1, 6, 2, 'Casablanca', 'Mohammedia', '2027-01-06', '17:00:00', 3, 15.00,
 'Trajet de demonstration retour.', 'SCHEDULED'),
(3, 2, 11, 3, 'Casablanca', 'Kenitra', '2027-01-07', '08:00:00', 3, 25.00,
 'Trajet de demonstration EMSI.', 'SCHEDULED');

INSERT INTO settings (cle, valeur) VALUES
('platform_name', 'DINI M3AK'),
('contact_email', 'contact@dinim3ak.ma'),
('default_language', 'fr');

SET FOREIGN_KEY_CHECKS = 1;

-- Controle rapide: 19 tables doivent etre presentes.
SELECT COUNT(*) AS nombre_tables
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_type = 'BASE TABLE';

SELECT id, nom_role FROM roles ORDER BY id;
SELECT id, email, institution_id, account_status FROM users ORDER BY id;
SELECT id, depart, destination, date_depart, statut FROM trips ORDER BY id;
