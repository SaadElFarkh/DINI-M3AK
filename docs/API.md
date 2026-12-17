# API — DINI M3AK

API REST native PHP 8.2. Toutes les réponses sont en JSON UTF-8.

- **Base URL** : `http://127.0.0.1:8000/api`
- **En-tête d'authentification** : `Authorization: Bearer <token>`
- **Content-Type** : `application/json` (sauf uploads en `multipart/form-data`)

---

## 1. Enveloppe des réponses

### Succès

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

`meta` est présent pour les listes paginées et certaines statistiques annexes.

### Erreur

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Veuillez corriger les champs indiqués.",
    "fields": {
      "email": "Cette adresse e-mail est déjà utilisée."
    }
  }
}
```

`fields` n'est présent que pour les erreurs de validation.

### Codes HTTP utilisés

| Code | Signification |
|---|---|
| `200` | Lecture ou mise à jour réussie |
| `201` | Ressource créée |
| `204` | Suppression réussie (sans corps) |
| `401` | Jeton absent / invalide / identifiants incorrects |
| `403` | Rôle insuffisant, compte inactif, établissement différent |
| `404` | Ressource introuvable |
| `409` | Conflit d'état (déjà évalué, statut incompatible…) |
| `422` | Validation échouée |
| `429` | Trop de tentatives de connexion |
| `503` | Plateforme en maintenance |

### Codes d'erreur métier fréquents

`VALIDATION_ERROR`, `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `FORBIDDEN`,
`ACCOUNT_PENDING`, `ACCOUNT_SUSPENDED`, `ACCOUNT_REJECTED`, `EMAIL_NOT_VERIFIED`,
`CROSS_INSTITUTION`, `DRIVER_NOT_VERIFIED`, `REGISTRATION_CLOSED`,
`NOT_FOUND`, `USER_NOT_FOUND`, `TRIP_NOT_FOUND`, `RESERVATION_NOT_FOUND`,
`VEHICLE_NOT_FOUND`, `ALREADY_REVIEWED`, `ALREADY_DRIVER`, `APPLICATION_PENDING`,
`INVALID_STATUS`, `INVALID_TOKEN`, `FILE_TYPE`, `FILE_SIZE`, `MAINTENANCE`,
`TOO_MANY_ATTEMPTS`.

---

## 2. Pagination et filtres

Les listes acceptent :

| Paramètre | Défaut | Maximum | Description |
|---|---|---|---|
| `page` | `1` | — | Numéro de page |
| `per_page` | variable (9 à 20) | `30` à `100` selon l'endpoint | Taille de page |

`meta` renvoyé :

```json
{
  "page": 1,
  "per_page": 9,
  "total": 42,
  "total_pages": 5
}
```

Les valeurs `ALL` sont acceptées pour de nombreux filtres `statut`.

---

## 3. Authentification

### Cycle de vie

1. `POST /auth/register` crée un compte `PENDING` (ou actif si le domaine e-mail
   correspond à l'établissement) et génère un jeton de vérification.
2. `POST /auth/verify-email` active le compte.
3. `POST /auth/login` renvoie un jeton opaque valable 30 jours.
4. Chaque requête protégée envoie `Authorization: Bearer <token>`.
5. `POST /auth/logout` révoque le jeton courant.

Le jeton est stocké haché (SHA-256) dans `auth_tokens`. Il n'est affiché qu'une
seule fois, au moment de la connexion.

### `POST /auth/register`

```json
{
  "nom": "Alaoui",
  "prenom": "Yassine",
  "email": "yassine@uh2c.ma",
  "password": "MotDePasse123",
  "password_confirmation": "MotDePasse123",
  "telephone": "+212600000000",
  "categorie": "ETUDIANT",
  "identifiant_membre": "UH2C-2026-001",
  "institution_id": 1
}
```

`categorie` : `ETUDIANT` | `EMPLOYE` | `ADMINISTRATIF` | `AUTRE`.

### `POST /auth/login`

```json
{ "email": "passager@uh2c.ma", "password": "Passager@12345" }
```

Réponse :

```json
{
  "success": true,
  "data": {
    "token": "…64 caractères hex…",
    "user": { "id": 5, "nom": "…", "roles": ["MEMBER"], "…": "…" }
  }
}
```

Après 5 échecs sur 15 minutes (par e-mail + IP) : `429 TOO_MANY_ATTEMPTS`.

---

## 4. Endpoints

Légende des rôles :

- **Public** : aucun jeton.
- **Auth** : jeton valide, compte actif.
- **Membre+** : tout utilisateur authentifié actif.
- **Conducteur** : rôle `DRIVER` vérifié.
- **Admin** : rôle `ADMIN`, limité à son établissement.
- **Super** : rôle `SUPER_ADMIN`, accès global.

### 4.1 Public — 8 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/public/stats` | Public | Compteurs publics (membres, trajets, établissements, CO₂) |
| GET | `/public/institutions` | Public | Liste des établissements actifs |
| GET | `/public/trips` | Public | Recherche publique de trajets |
| GET | `/public/trips/{id}` | Public | Détail d'un trajet public |
| GET | `/public/routes` | Public | Itinéraires populaires (`limit`, défaut 4) |
| GET | `/public/drivers/{id}` | Public | Profil public d'un conducteur vérifié |
| POST | `/public/contact` | Public | Formulaire de contact |
| GET | `/public/settings` | Public | Paramètres publics de la plateforme |

Filtres de `/public/trips` : `q`, `depart`, `destination`, `date`,
`institution_id`, `max_price`, `free`, `places`, `available`, `page`, `per_page`
(défaut 9, max 30).

`POST /public/contact` :

```json
{
  "nom": "Client",
  "email": "client@example.com",
  "sujet": "Question",
  "message": "Message de 10 caractères minimum."
}
```

### 4.2 Authentification — 8 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Inscription |
| POST | `/auth/login` | Public | Connexion |
| POST | `/auth/verify-email` | Public | Vérification e-mail (`token`) |
| POST | `/auth/resend-verification` | Public | Renvoi du lien (`email`) |
| POST | `/auth/forgot-password` | Public | Demande de réinitialisation (`email`) |
| POST | `/auth/reset-password` | Public | Réinitialisation (`token`, `password`, `password_confirmation`) |
| GET | `/auth/me` | Auth | Utilisateur courant + rôles |
| POST | `/auth/logout` | Auth | Révocation du jeton courant |

> En mode local, `forgot-password` renvoie aussi `dev_token` et le lien est écrit
> dans `backend/storage/mail.log`.

### 4.3 Profil — 8 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/profile` | Membre+ | Profil complet |
| PUT | `/profile` | Membre+ | Mise à jour (`nom`, `prenom`, `telephone`, `categorie`, `identifiant_membre`) |
| POST | `/profile/photo` | Membre+ | Upload photo (`photo`, multipart) |
| DELETE | `/profile/photo` | Membre+ | Suppression de la photo |
| POST | `/profile/password` | Membre+ | Changement de mot de passe |
| POST | `/profile/driver-application` | Membre+ | Demande pour devenir conducteur (`motivation`) |
| GET | `/profile/reports` | Membre+ | Mes signalements |
| DELETE | `/profile` | Membre+ | Suppression du compte (`password`, `confirmation: "SUPPRIMER"`) |

### 4.4 Véhicules — 6 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/vehicles` | Membre+ | Mes véhicules |
| POST | `/vehicles` | Membre+ | Création |
| PUT | `/vehicles/{id}` | Propriétaire / Admin | Mise à jour (JSON) |
| POST | `/vehicles/{id}/photo` | Propriétaire | Upload photo (`photo`) |
| PATCH | `/vehicles/{id}/toggle` | Propriétaire | Active / désactive |
| DELETE | `/vehicles/{id}` | Propriétaire / Admin | Suppression |

Création :

```json
{
  "marque": "Dacia",
  "modele": "Sandero",
  "couleur": "Blanche",
  "matricule": "12345-A-6",
  "nombre_places": 4
}
```

### 4.5 Trajets — 8 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/trips` | Membre+ | Recherche interne (même établissement) |
| GET | `/trips/{id}` | Membre+ | Détail (propriétaire, admin, ou même établissement) |
| POST | `/trips` | Conducteur | Publication |
| PUT | `/trips/{id}` | Conducteur propriétaire | Modification |
| PATCH | `/trips/{id}/cancel` | Conducteur propriétaire | Annulation (`raison`) |
| PATCH | `/trips/{id}/start` | Conducteur propriétaire | Démarrage |
| PATCH | `/trips/{id}/complete` | Conducteur propriétaire | Clôture + réservations `COMPLETED` |
| POST | `/trips/{id}/reservations` | Membre+ | Demande de réservation |

Publication :

```json
{
  "vehicle_id": 3,
  "depart": "Casablanca",
  "adresse_depart": "Campus UH2C",
  "destination": "Rabat",
  "adresse_arrivee": "Agdal",
  "date_depart": "2026-12-20",
  "heure_depart": "08:30",
  "date_arrivee": "2026-12-20",
  "heure_arrivee": "10:00",
  "nombre_places_proposees": 3,
  "prix": 25,
  "description": "Départ devant le bâtiment principal.",
  "conditions": "Bagage léger uniquement."
}
```

Règles : `date_depart >= aujourd'hui`, `1 ≤ places ≤ 9` et `≤` places du véhicule,
`0 ≤ prix ≤ 1000` (`0` = gratuit).

### 4.6 Réservations (passager) — 7 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/reservations` | Membre+ | Mes réservations (`statut`, pagination) |
| GET | `/reservations/to-review` | Membre+ | Réservations terminées à évaluer |
| GET | `/reservations/{id}` | Participant / Admin | Détail |
| PATCH | `/reservations/{id}/cancel` | Passager | Annulation (`raison`) |
| POST | `/reservations/{id}/review` | Passager | Avis (`note` 1–5, `commentaire`) |
| POST | `/reservations/{id}/report` | Participant | Signalement (`type`, `description`) |
| POST | `/reservations/{id}/vehicle-confirmation` | Passager | `CONFIRMED` ou `MISMATCH` (+ `note`) |

Types de signalement : `VEHICULE_NON_CONFORME`, `CONDUCTEUR_ABSENT`,
`COMPORTEMENT`, `SECURITE`, `AUTRE`.

### 4.7 Conducteur — 7 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/driver/dashboard` | Auth | Données du tableau de bord ; `is_driver=false` pour un membre |
| GET | `/driver/trips` | Conducteur | Mes trajets (`statut`, `upcoming`, `q`) |
| GET | `/driver/requests` | Conducteur | Demandes en attente |
| GET | `/driver/reviews` | Auth | Avis reçus |
| GET | `/driver/trips/{id}/reservations` | Conducteur | Réservations d'un trajet |
| PATCH | `/driver/reservations/{id}/accept` | Conducteur | Acceptation transactionnelle |
| PATCH | `/driver/reservations/{id}/reject` | Conducteur | Refus (`raison` optionnelle) |

> `GET /driver/dashboard` répond `200` même pour un non-conducteur, avec
> `{ "is_driver": false, "driver_profile": null }`, afin d'afficher l'appel à
> candidature. Toutes les autres routes `/driver/*` exigent le rôle `DRIVER`.

### 4.8 Avis publics — 1 endpoint

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/users/{id}/reviews` | Public | Avis visibles d'un conducteur |

### 4.9 Notifications — 5 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/notifications` | Auth | Liste (`unread=1` pour non lues) |
| GET | `/notifications/unread-count` | Auth | Compteur |
| PATCH | `/notifications/read-all` | Auth | Tout marquer comme lu |
| PATCH | `/notifications/{id}/read` | Auth | Marquer une notification |
| DELETE | `/notifications/{id}` | Auth | Supprimer |

### 4.10 Administration d'établissement — 21 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/admin/dashboard` | Admin | Statistiques de l'établissement |
| GET | `/admin/users` | Admin | Membres (`search`, `statut`, `categorie`, `role`) |
| GET | `/admin/users/{id}` | Admin | Fiche membre |
| PATCH | `/admin/users/{id}/status` | Admin | `ACTIVE` / `SUSPENDED` / `REJECTED` / `PENDING` (+ `motif`) |
| PATCH | `/admin/users/{id}/roles` | Admin | Ajout / retrait du rôle `DRIVER` |
| GET | `/admin/drivers` | Admin | Conducteurs (`search`, `statut`) |
| PATCH | `/admin/drivers/{id}/verify` | Admin | Validation du profil conducteur |
| PATCH | `/admin/drivers/{id}/reject` | Admin | Refus (`motif` requis) |
| GET | `/admin/vehicles` | Admin | Véhicules (`search`, `statut`) |
| PATCH | `/admin/vehicles/{id}/verify` | Admin | `VERIFIED` / `REJECTED` (+ `motif`) |
| GET | `/admin/trips` | Admin | Trajets (`statut`, `q`) |
| PATCH | `/admin/trips/{id}/cancel` | Admin | Annulation administrative (`raison`) |
| GET | `/admin/reservations` | Admin | Réservations |
| GET | `/admin/reports` | Admin | Signalements (`statut`, `type`, `q`) |
| PATCH | `/admin/reports/{id}` | Admin | `OPEN` / `UNDER_REVIEW` / `RESOLVED` / `REJECTED` + `decision` |
| GET | `/admin/reviews` | Admin | Avis (`statut`, `note`, `q`) |
| PATCH | `/admin/reviews/{id}/moderate` | Admin | `VISIBLE` / `HIDDEN` |
| GET | `/admin/audit` | Admin | Journal d'audit (global pour le super admin) |
| GET | `/admin/institution` | Admin | Mon établissement |
| PUT | `/admin/institution` | Admin | Mise à jour de l'établissement |
| POST | `/admin/announcements` | Admin | Annonce (`titre`, `message`, `audience`) |

`audience` : `MEMBERS` | `DRIVERS` | `ALL`.

> Le super administrateur peut appeler les routes `/admin/*` avec
> `?institution_id=<id>` pour cibler un établissement. Sans ce paramètre, les
> listes restent filtrées par le périmètre demandé.

### 4.11 Super administration — 13 endpoints

| Méthode | Chemin | Rôle | Description |
|---|---|---|---|
| GET | `/superadmin/dashboard` | Super | Statistiques globales |
| GET | `/superadmin/institutions` | Super | Liste (`statut`, `q`) |
| POST | `/superadmin/institutions` | Super | Création |
| GET | `/superadmin/institutions/{id}` | Super | Détail |
| PUT | `/superadmin/institutions/{id}` | Super | Mise à jour |
| PATCH | `/superadmin/institutions/{id}/toggle` | Super | Activation / désactivation |
| GET | `/superadmin/admins` | Super | Administrateurs |
| POST | `/superadmin/admins` | Super | Création d'un admin d'établissement |
| PATCH | `/superadmin/admins/{id}/status` | Super | Activation / suspension |
| GET | `/superadmin/settings` | Super | Tous les paramètres |
| PUT | `/superadmin/settings` | Super | Mise à jour des paramètres |
| GET | `/superadmin/messages` | Super | Messages de contact (`statut`, `q`) |
| PATCH | `/superadmin/messages/{id}` | Super | `NEW` / `READ` / `ARCHIVED` |

Création d'établissement :

```json
{
  "nom": "Université Hassan II de Casablanca",
  "ville": "Casablanca",
  "adresse": "Boulevard Mohammed VI",
  "email_domaine": "@uh2c.ma",
  "description": "…",
  "statut": "ACTIVE"
}
```

Mise à jour des paramètres :

```json
{
  "platform_name": "DINI M3AK",
  "contact_email": "contact@dinim3ak.ma",
  "support_phone": "+212 5 23 00 00 00",
  "default_locale": "fr",
  "maintenance_mode": "0",
  "allow_registration": "1",
  "max_vehicle_photo_mb": "2"
}
```

`default_locale` : `fr` | `ar`. `maintenance_mode`, `allow_registration` :
`0` | `1`. `max_vehicle_photo_mb` : 1 à 10.

---

## 5. Uploads

- Formats acceptés : JPEG, PNG, WebP.
- Taille : 2 Mo par défaut pour les photos de profil et de véhicule ; la limite
  des photos de véhicule est pilotée par le paramètre `max_vehicle_photo_mb`.
- Envoi en `multipart/form-data`, champ `photo`.
- URL renvoyée : `/uploads/<fichier>`, servie par le backend.
- Un fichier texte renommé en `.jpg` est rejeté (`422 FILE_TYPE`) grâce à
  `finfo`.

---

## 6. Mode maintenance

Quand `maintenance_mode = 1` :

- Toutes les routes renvoient `503 MAINTENANCE` sauf :
  `/api/public/settings`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`.
- Les rôles `ADMIN` et `SUPER_ADMIN` conservent l'accès complet.
- Le frontend affiche l'écran de maintenance tout en laissant la connexion
  accessible aux administrateurs.

---

## 7. Machines à états

### Compte

`PENDING → ACTIVE` (vérification e-mail ou validation admin)
`ACTIVE → SUSPENDED / REJECTED` (décision admin)
`SUSPENDED / REJECTED → ACTIVE` (réactivation admin)

### Trajet

`SCHEDULED → IN_PROGRESS → COMPLETED`
`SCHEDULED / IN_PROGRESS → CANCELLED`

### Réservation

`PENDING → ACCEPTED / REJECTED`
`PENDING / ACCEPTED → CANCELLED`
`ACCEPTED → COMPLETED` (à la clôture du trajet)

### Conducteur

`UNDER_REVIEW → VERIFIED / REJECTED` (admin)
`REJECTED → UNDER_REVIEW` (nouvelle candidature)

### Véhicule

`PENDING → VERIFIED / REJECTED` (admin)
