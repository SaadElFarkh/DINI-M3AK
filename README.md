# DINI M3AK — Plateforme de covoiturage universitaire

DINI M3AK est une application web de covoiturage réservée aux membres d'établissements
d'enseignement marocains. Les conducteurs vérifiés publient des trajets, les membres
réservent des places, et un administrateur valide les profils, les véhicules et modère
la plateforme.

---

## Sommaire

1. [Présentation](#1-présentation)
2. [Objectif et problématique](#2-objectif-et-problématique)
3. [Fonctionnalités principales](#3-fonctionnalités-principales)
4. [Technologies utilisées](#4-technologies-utilisées)
5. [Architecture du projet](#5-architecture-du-projet)
6. [Structure des dossiers](#6-structure-des-dossiers)
7. [Prérequis](#7-prérequis)
8. [Installation du frontend](#8-installation-du-frontend)
9. [Installation du backend](#9-installation-du-backend)
10. [Configuration de MySQL](#10-configuration-de-mysql)
11. [Variables d'environnement](#11-variables-denvironnement)
12. [Lancer le projet](#12-lancer-le-projet)
13. [Fonctionnement général](#13-fonctionnement-général)
14. [Sécurité](#14-sécurité)
15. [État actuel du projet](#15-état-actuel-du-projet)

---

## 1. Présentation

**DINI M3AK** (« Avec moi ») met en relation les membres d'un même établissement pour
partager leurs trajets quotidiens. L'application se compose d'une interface web React
(SPA) et d'une API REST en PHP natif adossée à une base MySQL / MariaDB.

## 2. Objectif et problématique

- **Problématique** : les étudiants et le personnel d'un établissement se déplacent
  souvent sur les mêmes trajets, sans moyen simple et sûr de les mutualiser.
- **Objectif** : proposer un covoiturage de confiance, limité aux membres d'établissements
  référencés, avec vérification des conducteurs et des véhicules, avis, signalements et
  modération.
- Le prix d'un trajet correspond à un partage de frais : il n'y a pas de paiement en ligne.

## 3. Fonctionnalités principales

Les fonctionnalités ci-dessous correspondent aux routes et pages présentes dans le code.

**Visiteur**
- Accueil, recherche publique de trajets, détail d'un trajet, profil public d'un conducteur.
- Liste des établissements, pages « Comment ça marche », « À propos », contact,
  confidentialité et conditions.
- Inscription avec vérification d'e-mail, connexion, mot de passe oublié / réinitialisation.

**Membre (passager)**
- Tableau de bord, profil (identité, photo, changement de mot de passe, suppression du compte).
- Recherche de trajets, demande de réservation, suivi, annulation.
- Confirmation du véhicule, avis sur le conducteur, signalements, notifications.
- Demande pour devenir conducteur.

**Conducteur (membre vérifié)**
- Tableau de bord, gestion des véhicules (ajout, modification, photo, activation).
- Publication, modification, annulation, démarrage et clôture de trajets.
- Acceptation ou refus des demandes de réservation, avis reçus.

**Administrateur (compte global unique)**
- Tableau de bord et supervision de la plateforme, avec filtre par établissement.
- Gestion des membres (statut, rôles), vérification / refus des conducteurs, vérification des véhicules.
- Supervision des trajets et réservations, traitement des signalements, modération des avis.
- Gestion des établissements, annonces aux membres, messages de contact, journal d'audit.
- Paramètres de la plateforme (nom, langue par défaut, mode maintenance, taille maximale
  des photos, inscription ouverte).

**Transversal**
- Authentification par jetons opaques, notifications internes, journal d'audit, mode maintenance.
- Interface en français et en arabe (sens RTL).
- API REST de 88 routes (voir `docs/API.md`).

## 4. Technologies utilisées

| Couche | Technologie |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, Axios, lucide-react, CSS natif |
| Backend | PHP natif (sans framework, sans Composer), PDO, routeur et contrôleurs internes |
| Base de données | MySQL 8 / MariaDB 10.4+ (utf8mb4, moteur InnoDB) |
| Authentification | Jetons bearer opaques, stockés hachés en base, expiration 30 jours |
| E-mails (local) | Journalisés dans `backend/storage/mail.log` (aucun SMTP configuré) |

## 5. Architecture du projet

```text
Navigateur ──► Frontend React (Vite, port 5173)
                     │  appels relatifs /api et /uploads (proxy Vite)
                     ▼
              Backend PHP (port 8000)
              public/index.php → Router → Controllers → Models → PDO
                     │
                     ▼
              MySQL / MariaDB (base « dini_m3ak »)
```

- Le frontend appelle l'API par le chemin relatif `/api` (aucune URL d'API codée en dur).
- Le backend suit un schéma Routeur → Contrôleurs → Modèles ; toutes les requêtes SQL sont préparées (PDO).
- Trois rôles : `ADMIN` (un compte global), `MEMBER` et `CONDUCTOR`. Les membres sont rattachés à un établissement.

## 6. Structure des dossiers

```text
DINI-M3AK/
├── backend/
│   ├── config/config.php        # Configuration (lit les variables d'environnement)
│   ├── controllers/             # Contrôleurs REST par domaine
│   ├── core/                    # Router, Request, Response, Auth, Database, Validator, Upload…
│   ├── models/                  # Accès aux données (requêtes préparées)
│   ├── public/                  # Point d'entrée index.php, .htaccess, uploads/
│   ├── routes/api.php           # Définition des routes
│   ├── storage/                 # mail.log généré à l'exécution (ignoré par Git)
│   └── .env.example             # Modèle des variables d'environnement
├── database/
│   ├── dini_m3ak.sql            # Schéma complet (19 tables) + données de démonstration
│   └── migration_single_admin.sql  # Migration d'une ancienne base (voir plus bas)
├── docs/                        # Documentation de conception et d'API
├── frontend/
│   ├── src/                     # api, components, context, hooks, layouts, pages, styles, utils
│   ├── index.html, vite.config.js, package.json, package-lock.json
├── tests/                       # Scripts d'intégration PowerShell
├── .gitignore
└── README.md
```

## 7. Prérequis

- **PHP 8.2+** (testé en syntaxe avec PHP 8.3) avec les extensions `pdo_mysql`, `fileinfo`, `mbstring`, `openssl`.
- **MySQL 8+ ou MariaDB 10.4+** (XAMPP convient).
- **Node.js 18+** et npm.
- Aucune dépendance Composer.

## 8. Installation du frontend

```bash
cd frontend
npm install
```

> Le fichier `package-lock.json` est versionné : `npm ci` donne une installation reproductible.
> Sous Windows, `npm install` peut afficher un avertissement lié au paquet esbuild
> (`allowScripts`). En cas de souci : `npm rebuild esbuild`.

Le frontend n'utilise **aucune variable d'environnement** ; il n'y a donc pas de
`.env` à créer côté frontend.

## 9. Installation du backend

Le backend n'a aucune dépendance à installer. Il suffit de :

1. Importer la base de données (section suivante).
2. Définir les variables d'environnement si les valeurs par défaut ne conviennent pas
   (section 11).
3. Lancer le serveur PHP (section 12).

## 10. Configuration de MySQL

Le script `database/dini_m3ak.sql` crée la base `dini_m3ak` (si elle n'existe pas),
les 19 tables avec clés primaires, clés étrangères, index et contraintes, puis insère
des **données de démonstration fictives**.

> ⚠️ Le script **supprime et recrée les tables** (`DROP TABLE IF EXISTS`). À n'exécuter
> que sur une installation neuve ou après sauvegarde.

```bash
mysql -u root -p < database/dini_m3ak.sql
```

Sous XAMPP / Windows :

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root -p < database\dini_m3ak.sql"
```

Ou via phpMyAdmin : importer `database/dini_m3ak.sql`.

`database/migration_single_admin.sql` ne concerne que la mise à jour d'une **ancienne** base
(modèle à plus de rôles) vers le modèle à 3 rôles. Ne pas l'utiliser sur une installation neuve ;
lire ses commentaires et la tester sur une copie avant tout usage.

### Comptes de démonstration (fictifs, environnement local uniquement)

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `superadmin@dinim3ak.ma` | `Admin@12345` |
| Membre | `passager@uh2c.ma` | `Passager@12345` |
| Membre | `hamza@uh2c.ma` | `Passager@12345` |
| Membre | `sara@emsi.ma` | `Passager@12345` |
| Conducteur | `conducteur@uh2c.ma` | `Conducteur@12345` |
| Conducteur | `salma@uh2c.ma` | `Conducteur@12345` |
| Conducteur | `anas@emsi.ma` | `Conducteur@12345` |

Ces comptes sont publics par nature : **ne jamais les conserver en production**
(supprimer ou changer leurs mots de passe, et créer son propre administrateur).

## 11. Variables d'environnement

Le backend lit **directement** les variables d'environnement (`getenv()`) ; il ne charge
pas de fichier `.env`. Le fichier `backend/.env.example` liste toutes les variables avec
des valeurs fictives.

| Variable | Défaut | Description |
|---|---|---|
| `APP_ENV` | `local` | `local` ou `production` |
| `APP_DEBUG` | `1` | `1` active le mode debug ; mettre `0` en production |
| `APP_URL` | `http://127.0.0.1:8000` | URL publique, utilisée dans les liens des e-mails |
| `DB_HOST` | `127.0.0.1` | Hôte MySQL |
| `DB_PORT` | `3306` | Port MySQL |
| `DB_NAME` | `dini_m3ak` | Nom de la base |
| `DB_USER` | `root` | Utilisateur MySQL |
| `DB_PASS` | *(vide)* | Mot de passe MySQL |

**Local (XAMPP)** : les valeurs par défaut fonctionnent sans rien définir.

**Définir les variables avant de lancer PHP :**

```bash
# Linux / macOS
export DB_USER=mon_utilisateur DB_PASS=mon_mot_de_passe
```

```powershell
# Windows PowerShell
$env:DB_USER = "mon_utilisateur"
$env:DB_PASS = "mon_mot_de_passe"
```

**Production** : définir au minimum `APP_ENV=production`, `APP_DEBUG=0`, `APP_URL=https://…`,
et un utilisateur MySQL dédié avec un mot de passe fort. Voir la section sécurité.

## 12. Lancer le projet

**Backend** (depuis la racine du projet) :

```bash
php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
```

L'API répond sur `http://127.0.0.1:8000/api`, les fichiers téléversés sur `/uploads`.

**Frontend (développement)** :

```bash
cd frontend
npm run dev
```

Ouvrir `http://localhost:5173`. Vite redirige `/api` et `/uploads` vers `http://127.0.0.1:8000`
(voir `frontend/vite.config.js`).

**Build de production** :

```bash
cd frontend
npm run build      # génère frontend/dist
npm run preview    # prévisualisation sur http://localhost:4173
```

En production, servir `frontend/dist` avec un serveur web et faire proxyfier `/api` et
`/uploads` vers le backend. Avec Apache, le DocumentRoot du backend doit être
`backend/public` (un `.htaccess` redirige tout vers `index.php`). Le dossier `backend/`
lui-même ne doit jamais être exposé.

## 13. Fonctionnement général

1. **Inscription** : le membre s'inscrit avec l'e-mail de son établissement et confirme
   son adresse via un lien. Si le domaine ne correspond pas à celui de l'établissement,
   un administrateur doit valider le compte.
2. **Devenir conducteur** : le membre soumet une demande ; l'administrateur la vérifie
   (acceptation ou refus motivé). Les véhicules sont également vérifiés.
3. **Trajets** : un conducteur vérifié publie un trajet, puis le démarre et le clôture.
4. **Réservations** : un membre demande une place ; le conducteur accepte ou refuse ;
   le membre peut annuler et confirmer le véhicule.
5. **Après le trajet** : avis sur le conducteur, signalements possibles.
6. **Modération** : l'administrateur traite signalements et avis, publie des annonces,
   consulte le journal d'audit et règle les paramètres (dont le mode maintenance).

## 14. Sécurité

- Mots de passe hachés avec `password_hash()` ; jetons d'authentification stockés hachés (SHA-256), révocables, expiration 30 jours.
- Requêtes SQL préparées (PDO), validation serveur des formulaires.
- Limitation des tentatives de connexion (5 tentatives sur 15 minutes).
- Téléversements restreints (JPEG, PNG, WebP, 2 Mo par défaut) ; exécution de scripts interdite dans `backend/public/uploads/` (`.htaccess`).
- En-têtes de sécurité (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) et liste blanche CORS.
- **Aucun secret n'est versionné** : `.env*` (hors `.env.example`), `backend/storage/*` (dont `mail.log`), les fichiers téléversés, `node_modules/` et `dist/` sont ignorés par Git.

**Points d'attention avant une mise en production :**

- Définir impérativement `APP_ENV=production` : sinon l'API se croit en local et renvoie
  les jetons de vérification / réinitialisation (`dev_token`) dans ses réponses.
- Définir `APP_DEBUG=0`, utiliser un utilisateur MySQL dédié (pas `root`) avec un mot de passe fort.
- Supprimer ou changer les comptes de démonstration.
- Brancher un véritable envoi d'e-mails (aujourd'hui journalisés dans `mail.log`).
- Servir le site en HTTPS. La liste CORS (`backend/config/config.php`) ne contient que des origines locales ; elle n'est pas nécessaire tant que le frontend et l'API partagent la même origine via le proxy.
- Le backend lit l'adresse IP via `X-Forwarded-For` : à n'utiliser que derrière un proxy de confiance.
- Corriger les vulnérabilités signalées par `npm audit` sur `react-router` / `react-router-dom` (voir ci-dessous).

## 15. État actuel du projet

- Le build de production du frontend (`npm run build`) réussit à partir d'une installation propre (`npm ci`).
- Les 35 fichiers PHP du backend passent le contrôle de syntaxe.
- Des scripts d'intégration PowerShell sont fournis dans `tests/` (voir `tests/README.md`) ; ils s'exécutent manuellement contre une stack locale. Il n'y a ni tests unitaires ni pipeline CI.
- `npm audit` signale 2 vulnérabilités (dont 1 élevée) sur `react-router` 6.x ; la correction proposée est une mise à jour majeure (v7) non appliquée car elle peut modifier le comportement.
- Pas de paiement en ligne, pas de carte ni de géolocalisation (adresses textuelles).
- Pas d'envoi d'e-mails réel (journalisation locale uniquement) ; pas de configuration de production fournie.
- Couverture de l'arabe partielle : une partie des textes des tableaux de bord est encore en français.
- Le dossier `docs/` rassemble les documents de conception rédigés au fil du développement ; certains décrivent encore une version antérieure avec plusieurs niveaux d'administration. Le code actuel fait foi (un seul administrateur global).
