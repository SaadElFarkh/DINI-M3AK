-- ============================================================
-- DINI M3AK - Migration vers 3 roles (ADMIN, MEMBER, CONDUCTOR)
-- ============================================================
-- IMPORTANT : NE PAS EXECUTER SUR LA BASE REELLE SANS AUTORISATION.
-- Executer d'abord sur une COPIE de la base.
--
-- OBJECTIF
-- - Garder uniquement 3 roles : ADMIN, MEMBER, CONDUCTOR
-- - Garder un seul compte ADMIN global
-- - Supprimer la notion de SUPER_ADMIN et d'admin d'etablissement
-- - Conserver les utilisateurs, historiques, trajets, reservations,
--   avis, signalements, audits et relations FK
--
-- AVANT EXECUTION (OBLIGATOIRE)
-- 1. Faire une sauvegarde complete :
--    mysqldump -u root -p --routines --triggers --single-transaction dini_m3ak > backup_dini_m3ak_avant_migration.sql
--
-- 2. Restaurer la sauvegarde sur une COPIE :
--    mysql -u root -p -e "CREATE DATABASE dini_m3ak_copy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
--    mysql -u root -p dini_m3ak_copy < backup_dini_m3ak_avant_migration.sql
--
-- 3. Executer ce script sur la COPIE :
--    mysql -u root -p dini_m3ak_copy < database/migration_single_admin.sql
--
-- 4. Verifier les resultats (requete de controle en fin de fichier).
--
-- PROCEDURE DE RESTAURATION (si probleme)
-- - Sur la copie : supprimer la copie et la recreer depuis la sauvegarde.
-- - Sur la base reelle (seulement si migration autorisee puis probleme) :
--    mysql -u root -p -e "DROP DATABASE dini_m3ak;"
--    mysql -u root -p -e "CREATE DATABASE dini_m3ak CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
--    mysql -u root -p dini_m3ak < backup_dini_m3ak_avant_migration.sql
--
-- RISQUES / POINTS DE VIGILANCE
-- - Les comptes ADMIN d'etablissement seront convertis en MEMBER (ou CONDUCTOR
--   s'ils ont deja un profil conducteur verifie / role DRIVER). Ils perdent
--   l'acces admin, mais leurs donnees restent.
-- - Si plusieurs comptes SUPER_ADMIN existent, un seul sera conserve comme ADMIN
--   (le plus ancien / id le plus petit). Les autres seront convertis en MEMBER.
-- - Les FK ne sont pas supprimees. Aucune table metier n'est supprimee.
-- - Le script ne supprime pas les lignes d'audit/log.
-- - Verifier apres migration que l'application pointe vers la bonne base.
-- ============================================================

START TRANSACTION;

-- 0) Verifications avant changement
SELECT id, nom_role FROM roles ORDER BY id;
SELECT u.id, u.email, u.nom, u.prenom, u.institution_id, GROUP_CONCAT(r.nom_role) AS roles
FROM users u
LEFT JOIN user_roles ur ON ur.user_id = u.id
LEFT JOIN roles r ON r.id = ur.role_id
GROUP BY u.id
ORDER BY u.id;

-- 1) S'assurer que les roles cibles existent
INSERT INTO roles (nom_role, description)
SELECT 'ADMIN', 'Administrateur global de la plateforme'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nom_role = 'ADMIN');

INSERT INTO roles (nom_role, description)
SELECT 'MEMBER', 'Membre standard (passager)'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nom_role = 'MEMBER');

INSERT INTO roles (nom_role, description)
SELECT 'CONDUCTOR', 'Membre conducteur verifie'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nom_role = 'CONDUCTOR');

-- 2) Choisir le compte ADMIN global unique a conserver.
-- Priorite : ancien SUPER_ADMIN avec email superadmin@dinim3ak.ma, sinon plus petit id SUPER_ADMIN,
-- sinon plus petit id ADMIN.
SET @keep_admin_user_id = (
  SELECT u.id
  FROM users u
  JOIN user_roles ur ON ur.user_id = u.id
  JOIN roles r ON r.id = ur.role_id
  WHERE r.nom_role = 'SUPER_ADMIN'
  ORDER BY (u.email = 'superadmin@dinim3ak.ma') DESC, u.id ASC
  LIMIT 1
);

SET @keep_admin_user_id = COALESCE(@keep_admin_user_id, (
  SELECT u.id
  FROM users u
  JOIN user_roles ur ON ur.user_id = u.id
  JOIN roles r ON r.id = ur.role_id
  WHERE r.nom_role = 'ADMIN'
  ORDER BY (u.email = 'superadmin@dinim3ak.ma') DESC, u.id ASC
  LIMIT 1
));

-- Securite : si aucun admin trouve, ne pas continuer.
SELECT @keep_admin_user_id AS admin_conserve;
-- Si admin_conserve est NULL, faire ROLLBACK manuellement et corriger les donnees.

-- 3) Convertir les anciens ADMIN d'etablissement (non conserves) en MEMBER.
-- On garde leurs comptes et leurs relations.
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, (SELECT id FROM roles WHERE nom_role = 'MEMBER' LIMIT 1)
FROM users u
JOIN user_roles ur ON ur.user_id = u.id
JOIN roles r ON r.id = ur.role_id
WHERE r.nom_role = 'ADMIN'
  AND u.id <> @keep_admin_user_id;

-- 4) Si un ancien admin d'etablissement etait aussi conducteur (role DRIVER ou profil VERIFIED),
-- lui donner le role CONDUCTOR.
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT DISTINCT u.id, (SELECT id FROM roles WHERE nom_role = 'CONDUCTOR' LIMIT 1)
FROM users u
LEFT JOIN user_roles ur ON ur.user_id = u.id
LEFT JOIN roles r ON r.id = ur.role_id
LEFT JOIN driver_profiles dp ON dp.user_id = u.id
WHERE u.id <> @keep_admin_user_id
  AND (
    r.nom_role = 'DRIVER'
    OR r.nom_role = 'CONDUCTOR'
    OR (dp.user_id IS NOT NULL AND dp.statut = 'VERIFIED')
  );

-- 5) S'assurer que tous les utilisateurs non-admin ont au moins MEMBER.
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT u.id, (SELECT id FROM roles WHERE nom_role = 'MEMBER' LIMIT 1)
FROM users u
WHERE u.id <> @keep_admin_user_id;

-- 6) Nettoyer les roles du compte ADMIN global conserve :
-- il doit avoir uniquement ADMIN.
DELETE ur
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id = @keep_admin_user_id
  AND r.nom_role <> 'ADMIN';

INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT @keep_admin_user_id, id FROM roles WHERE nom_role = 'ADMIN';

-- Le compte ADMIN global reste actif.
UPDATE users
SET account_status = 'ACTIVE'
WHERE id = @keep_admin_user_id;

-- 7) Retirer le role ADMIN/SUPER_ADMIN aux autres comptes.
DELETE ur
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE ur.user_id <> @keep_admin_user_id
  AND r.nom_role IN ('ADMIN', 'SUPER_ADMIN');

-- 8) Migrer DRIVER -> CONDUCTOR
INSERT IGNORE INTO user_roles (user_id, role_id)
SELECT ur.user_id, (SELECT id FROM roles WHERE nom_role = 'CONDUCTOR' LIMIT 1)
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE r.nom_role = 'DRIVER';

DELETE ur
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE r.nom_role = 'DRIVER';

-- 9) Supprimer les anciens roles inutiles de la table roles.
-- (Les lignes user_roles correspondantes ont deja ete supprimees.)
DELETE FROM roles WHERE nom_role IN ('SUPER_ADMIN', 'DRIVER');

-- 10) Mettre a jour la description du role ADMIN
UPDATE roles
SET description = 'Administrateur global de la plateforme'
WHERE nom_role = 'ADMIN';

UPDATE roles
SET description = 'Membre conducteur verifie'
WHERE nom_role = 'CONDUCTOR';

-- 11) Optionnel / metier : l'ADMIN global n'a pas besoin d'etablissement.
-- On conserve sa valeur actuelle (souvent NULL). Ne pas forcer si vous preferez.

-- 12) Controles apres migration (a verifier avant COMMIT)
SELECT id, nom_role, description FROM roles ORDER BY id;

SELECT u.id, u.email, u.account_status, u.institution_id, GROUP_CONCAT(r.nom_role ORDER BY r.nom_role) AS roles
FROM users u
LEFT JOIN user_roles ur ON ur.user_id = u.id
LEFT JOIN roles r ON r.id = ur.role_id
GROUP BY u.id
ORDER BY u.id;

-- Il doit y avoir exactement 1 utilisateur avec le role ADMIN.
SELECT COUNT(*) AS nb_admins
FROM user_roles ur
JOIN roles r ON r.id = ur.role_id
WHERE r.nom_role = 'ADMIN';

-- Aucun role SUPER_ADMIN / DRIVER ne doit rester.
SELECT * FROM roles WHERE nom_role IN ('SUPER_ADMIN', 'DRIVER');

-- Comptes sans etablissement (ADMIN global peut etre NULL, les autres doivent avoir un etablissement)
SELECT u.id, u.email, GROUP_CONCAT(r.nom_role) AS roles, u.institution_id
FROM users u
LEFT JOIN user_roles ur ON ur.user_id = u.id
LEFT JOIN roles r ON r.id = ur.role_id
GROUP BY u.id
HAVING (roles NOT LIKE '%ADMIN%' AND u.institution_id IS NULL);

-- Si tout est correct : COMMIT;
-- Si un resultat est anormal : ROLLBACK;
COMMIT;
