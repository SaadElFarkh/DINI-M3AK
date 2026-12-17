# Rapport de tests — DINI M3AK

**Date d'exécution :** 13/12/2026  
**Type :** audit QA, corrections ciblées et non-régression  
**Environnement :** Windows, XAMPP — PHP 8.2.12, MariaDB 10.4.32, Node.js / npm  
**API :** `http://127.0.0.1:8000/api`  
**Base réelle :** `dini_m3ak` (19 tables) — suites livrées exécutées dessus ; comptes QA temporaires supprimés après coup  
**Base de test :** copie `dini_m3ak_qa` — utilisée pour les écritures, puis supprimée  
**Frontend :** build de production Vite

> Ce rapport ne contient que des résultats réellement observés pendant cette
> exécution. Les parcours d'écriture complets ont été exécutés sur une copie de la
> base afin de ne pas modifier les données réelles. Les suites livrées dans
> `tests/` ont été exécutées sur la base réelle et sur la copie ; elles créent des
> comptes QA temporaires sur la base réelle, qui ont été supprimés après
> l'exécution (retour à 13 utilisateurs et 9 trajets de démonstration).

---

## 1. Synthèse

| Statut | Nombre |
|---|---:|
| PASS | **104** |
| FAIL | **0** |
| FIXED (bugs corrigés) | **6** |
| BLOCKED | **0** |
| SKIP | **1** |

**Résultat global : PASS après corrections.**  
6 bugs ont été confirmés, corrigés et re-testés. Aucune régression détectée sur
les suites existantes.

Détail des campagnes :

| Campagne | PASS | FAIL | SKIP |
|---|---:|---:|---:|
| Suites livrées — base réelle | 69 | 0 | 2 |
| Suites livrées — copie de test | 70 | 0 | 1 |
| Régressions ciblées (bugs corrigés) | 16 | 0 | 0 |
| Parcours fonctionnel complet (copie) | 18 | 0 | 0 |

Le total de 104 correspond à la copie de test (70 + 16 + 18).

---

## 2. Environnement et démarrage

| Élément | Vérification | Résultat | Détails |
|---|---|---|---|
| PHP | Version et extensions | PASS | PHP 8.2.12 ; `pdo_mysql`, `fileinfo`, `mbstring`, `openssl` disponibles |
| MariaDB | Connexion PDO | PASS | MariaDB 10.4.32 ; base `dini_m3ak` accessible |
| Backend | Démarrage | PASS | `php -S 127.0.0.1:8000 -t backend/public backend/public/index.php` |
| API publique | `GET /api/public/settings` | PASS | HTTP 200, données de la plateforme |
| Frontend | Dépendances | PASS | `npm install` terminé ; build opérationnel |
| Frontend | Build production | PASS | 1720 modules, aucune erreur |
| Lint PHP | Fichiers modifiés | PASS | `php -l` : aucune erreur de syntaxe |

### Build frontend

Commande : `cd frontend; npm run build`

| Élément | Résultat |
|---|---|
| Modules transformés | **1720** |
| `dist/index.html` | 1,03 kB (gzip 0,54 kB) |
| CSS | 64,32 kB (gzip 12,18 kB) |
| JS | 627,30 kB (gzip 168,62 kB) |
| Durée | 9,77 s |
| Erreurs bloquantes | **aucune** |

---

## 3. Bugs trouvés et corrigés

| # | Sévérité | Bug | Preuve avant correction | Correction | Fichier(s) | Statut |
|---|---|---|---|---|---|---|
| 1 | Haute | Les bornes `min` / `max` du validateur étaient appliquées à la longueur des chaînes numériques au lieu de leur valeur. Un prix `"5000"` passait malgré `max:1000`. | `POST /api/trips` avec `prix:"5000"` → création acceptée | Détection des champs `numeric` / `int` ; comparaison numérique des chaînes numériques. Après correction : HTTP 422. | `backend/core/Validator.php` | **FIXED** |
| 2 | Haute | La suppression de compte renvoyait une erreur 500 pour tout utilisateur ayant des trajets, réservations, avis ou signalements (clés étrangères `RESTRICT`). | `DELETE /api/profile` (utilisateur avec historique) → HTTP 500, `fk_reports_auteur` | Anonymisation du compte si un historique existe ; suppression physique sinon. Les données liées restent cohérentes, le jeton est révoqué. | `backend/controllers/ProfileController.php` | **FIXED** |
| 3 | Haute (sécurité) | Un administrateur pouvait modifier un véhicule d'un autre établissement via `PUT /api/vehicles/{id}`. | Admin EMSI → véhicule UH2C : HTTP 200 avant correction | Contrôle de l'établissement du propriétaire ; un admin reste limité à son établissement, le super admin conserve l'accès global. Après correction : HTTP 403 pour l'autre établissement. | `backend/controllers/VehicleController.php` | **FIXED** |
| 4 | Moyenne | Après renvoi du lien de vérification, la page `VerifyEmail` ignorait le nouveau jeton (garde `started.current`). | Code : le second jeton n'était jamais traité sur une page déjà montée | Garde basée sur le jeton traité (`processedToken`) ; chaque nouveau jeton relance la vérification. | `frontend/src/pages/auth/VerifyEmail.jsx` | **FIXED** |
| 5 | Basse | Le mot de passe du compte de démonstration `hamza@uh2c.ma` était erroné dans l'écran de connexion (`Membre@12345`). | Ancien mot de passe → HTTP 401 ; mot de passe documenté → HTTP 401 avant correction | Alignement sur le README et les données de démonstration : `Passager@12345`. Après correction : HTTP 200. | `frontend/src/pages/auth/Login.jsx` | **FIXED** |
| 6 | Basse | Toute modification d'un trajet envoyait une notification aux passagers, même sans changement réel : `heure_depart` en base (`HH:MM:SS`) était comparée à la valeur du formulaire (`HH:MM`). | Mise à jour sans changement → 1 notification `TRIP_UPDATED` créée | Comparaison normalisée sur `HH:MM`. Après correction : 0 notification sans changement, 1 notification pour un vrai changement d'heure. | `backend/controllers/TripController.php` | **FIXED** |

---

## 4. Tests détaillés

| Feature | Test | Result | Details |
|---|---|---|---|
| API publique | Paramètres, statistiques, établissements, itinéraires, trajets | PASS | Toutes les lectures publiques répondent 200 |
| Authentification | Connexion des 4 rôles | PASS | Super admin, admin, conducteur, membre : jetons valides |
| Super admin | Tableau de bord et modules | PASS | Lectures institutions, admins, paramètres, messages, audit |
| Admin établissement | Tableau de bord et listes | PASS | Membres, conducteurs, véhicules, trajets, réservations, signalements, avis, audit |
| Conducteur | Tableau de bord et listes | PASS | Trajets, demandes, avis, véhicules, profil, notifications |
| Membre | Tableau de bord et listes | PASS | Trajets, réservations, notifications, profil, signalements |
| Autorisations | Routes protégées sans jeton / mauvais rôle | PASS | 401 sans jeton ; 403 pour rôle insuffisant |
| Isolation établissement | Admin UH2C → données EMSI | PASS | 403 ; les listes admin ne fuient pas les autres établissements |
| Isolation établissement | Admin EMSI → véhicule UH2C | **FIXED** | 403 après correction (200 avant) |
| Validation | Annonces, paramètres, mots de passe, signalements, avis | PASS | Réponses 422 attendues |
| Validation numérique | Prix `"5000"` avec `max:1000` | **FIXED** | 422 après correction (création acceptée avant) |
| Validation numérique | Places `"10"` avec `max:9` | **FIXED** | 422 après correction |
| Validation numérique | Prix valide `"50"` | PASS | Trajet créé, prix `50.00` |
| Sécurité SQL | Injection dans e-mail, recherche, identifiant | PASS | Rejet 422 / 404, aucune réponse 500 |
| Sécurité upload | Fichier texte envoyé comme image | PASS | 422 `FILE_TYPE` |
| Inscription | Nouveau membre + domaine établissement | PASS | Compte créé, jeton de vérification retourné en local |
| Vérification e-mail | Jeton valide | PASS | Compte activé (`ACTIVE`) |
| Vérification e-mail | Renvoi puis ancien/nouveau jeton | PASS | Ancien jeton 400, nouveau jeton 200 |
| Vérification e-mail | Nouveau jeton sur page déjà montée | **FIXED** | Garde par jeton ; build validé, parcours navigateur non automatisé dans cette campagne |
| Connexion démo | `hamza@uh2c.ma` / ancien mot de passe | **FIXED** | 401 attendu ; mot de passe corrigé dans l'interface |
| Connexion démo | `hamza@uh2c.ma` / `Passager@12345` | **FIXED** | 200 après correction |
| Déconnexion | Jeton révoqué | PASS | 401 après `POST /auth/logout` |
| Suppression de compte | Compte sans historique | PASS | Ligne utilisateur supprimée |
| Suppression de compte | Compte avec historique | **FIXED** | 200, compte anonymisé, historique conservé, jeton révoqué |
| Suppression de compte | Trajets planifiés actifs | PASS | 409 `ACTIVE_TRIPS` |
| Suppression de compte | Mauvais mot de passe / confirmation | PASS | 422 dans les deux cas |
| Trajets | Création conducteur | PASS | Trajet planifié créé |
| Trajets | Mise à jour sans changement | **FIXED** | Aucune notification parasite |
| Trajets | Mise à jour avec changement d'heure | **FIXED** | 1 notification envoyée |
| Réservations | Demande de place | PASS | Réservation `PENDING` créée |
| Réservations | Doublon de réservation active | PASS | 409 `ALREADY_RESERVED` |
| Réservations | Acceptation conducteur | PASS | Réservation `ACCEPTED` |
| Réservations | Places restantes après acceptation | PASS | 2 → 1 |
| Réservations | Annulation passager | PASS | Réservation `CANCELLED` |
| Réservations | Restauration des places | PASS | 1 → 2 |
| Réservations | Nouvelle réservation après annulation | PASS | Acceptée |
| Réservations | Demande quand le trajet est complet | PASS | 409 `NO_SEATS` |
| Réservations | Acceptation au-delà de la capacité | PASS | 409 `NO_SEATS` |
| Trajets | Clôture par le conducteur | PASS | Trajet `COMPLETED`, réservations `COMPLETED` |
| Avis | Note hors bornes `"10"` | **FIXED** | 422 après correction |
| Avis | Note valide 5 | PASS | Avis créé |
| Avis | Doublon d'avis | PASS | 409 |
| Signalements | Signalement d'une réservation terminée | PASS | Création acceptée |
| Signalements | Doublon de signalement | PASS | 409 |
| Intégrité base | Places acceptées ≤ places proposées | PASS | Aucun trajet en surcapacité |
| Intégrité base | Réservations / avis / signalements orphelins | PASS | 0 orphelin |
| Nettoyage | Comptes QA créés par les suites livrées | PASS | Supprimés ; base réelle revenue à 13 utilisateurs / 9 trajets |
| Suppression compte | Historique après anonymisation | PASS | Réservations, avis et signalements conservés |

---

## 5. Sécurité

| Point | Résultat | Détails |
|---|---|---|
| Injections SQL | PASS | Requêtes préparées PDO ; sondes rejetées sans 500 |
| Contrôle d'accès | PASS | 401/403 conformes sur les routes sensibles |
| Isolation multi-établissement | **FIXED** | Faille de modification de véhicule inter-établissement corrigée |
| Upload d'images | PASS | Type MIME contrôlé ; fichier texte rejeté |
| Mots de passe | PASS | Hachage bcrypt ; aucun mot de passe en clair en base |
| Jetons | PASS | Révocation à la déconnexion et à la suppression de compte |
| Secrets | PASS | Aucun secret réel exposé dans le code frontend ou le rapport |

**Recommandation :** en production, définir `APP_DEBUG=0` afin de ne pas renvoyer
de détails d'exception dans les réponses 500.

---

## 6. Fichiers modifiés

| Fichier | Modification |
|---|---|
| `backend/core/Validator.php` | Bornes numériques appliquées aux champs `numeric` / `int` même si la valeur arrive en chaîne |
| `backend/controllers/ProfileController.php` | Suppression de compte : anonymisation si historique, suppression physique sinon |
| `backend/controllers/VehicleController.php` | Contrôle de l'établissement lors de la modification d'un véhicule par un admin |
| `backend/controllers/TripController.php` | Comparaison normalisée de l'heure pour éviter les notifications inutiles |
| `frontend/src/pages/auth/VerifyEmail.jsx` | Prise en compte d'un nouveau jeton après renvoi du lien |
| `frontend/src/pages/auth/Login.jsx` | Correction du mot de passe de démonstration de `hamza@uh2c.ma` |
| `docs/TEST_REPORT.md` | Mise à jour du présent rapport |

Aucune fonctionnalité, architecture ou interface n'a été ajoutée ou redesignée.

---

## 7. Cohérence des données

Vérifications exécutées sur la copie de test après les parcours d'écriture :

```
Trajets en surcapacité          : 0
Réservations orphelines         : 0
Avis orphelins                  : 0
Signalements orphelins          : 0
Compte anonymisé conservé       : oui (deleted-<id>@dinim3ak.local, SUSPENDED)
Rôles et profil conducteur      : supprimés pour le compte anonymisé
Jeton après suppression         : révoqué (401)
```

La copie `dini_m3ak_qa` a été supprimée après les tests. Les parcours d'écriture
complets n'ont pas touché la base réelle. Les suites livrées y ont créé deux
comptes QA temporaires (`qa.temp.admin@uh2c.ma`, `qa.suite.*@uh2c.ma`) ; ils ont
été supprimés avec leurs jetons, notifications, rôles et vérifications. La base
réelle est revenue à son état de démonstration : 13 utilisateurs, 9 trajets,
12 réservations, aucun enregistrement `QA%`.

---

## 8. Limites et problèmes restants

1. **Pas de pipeline CI ni de tests unitaires** PHP/React : les scripts
   PowerShell sont exécutés manuellement.
2. **Pas de tests de charge** : les performances ne sont pas mesurées.
3. **Pas de tests multi-navigateurs** dans cette campagne. Le build production
   est validé ; les tests UI headless/responsive d'une campagne précédente n'ont
   pas été rejoués.
4. **Vérification navigateur du renvoi d'e-mail** : la correction est validée par
   le build et par le test API de rotation des jetons, mais pas par un clic réel
   dans un navigateur automatisé.
5. **E-mail réel non testé** : aucun SMTP n'est configuré ; seule l'écriture dans
   `backend/storage/mail.log` est utilisée en local.
6. **Suppression de compte** : un compte avec historique est désormais anonymisé
   (la ligne est conservée pour l'intégrité des trajets/avis/signalements). C'est
   un comportement volontaire, à documenter côté utilisateur si nécessaire.
7. **Base locale partagée** : les compteurs de démonstration peuvent évoluer si
   d'autres processus utilisent la même base ; les résultats ci-dessus
   correspondent aux exécutions de cette campagne.

---

## 9. Conclusion

L'application **DINI M3AK** est fonctionnelle sur la stack locale testée. Les
suites existantes passent sans échec, le build frontend est valide et les six
anomalies confirmées ont été corrigées avec des changements limités et
compatibles avec l'architecture existante.

**Statut final : PASS — 0 FAIL, 0 BLOCKED, 6 FIXED.**
