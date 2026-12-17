# Tests — DINI M3AK

Scripts d'intégration PowerShell exécutés contre une stack réelle
(backend PHP sur `127.0.0.1:8000`, base `dini_m3ak` importée depuis
`database/dini_m3ak.sql`).

## Prérequis

1. Base importée et backend lancé :

   ```powershell
   C:\xampp\php\php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
   ```

2. Comptes de démonstration présents (voir `README.md`).

## Exécution

Depuis la racine du projet :

```powershell
powershell -ExecutionPolicy Bypass -File tests/api-smoke.ps1
powershell -ExecutionPolicy Bypass -File tests/api-edge-test.ps1
powershell -ExecutionPolicy Bypass -File tests/api-security-test.ps1
```

Chaque script retourne `0` si toutes les vérifications passent, `1` sinon.

| Script | Portée |
|---|---|
| `api-smoke.ps1` | Lectures publiques et authentifiées pour les 4 rôles |
| `api-edge-test.ps1` | Autorisations, isolation par établissement, validations |
| `api-security-test.ps1` | Sondes d'injection SQL et validation d'upload |

## Notes

- `api-smoke.ps1` est en lecture seule, sauf le test optionnel de changement de
  statut d'un message de contact (exécuté uniquement si des messages existent,
  avec restauration du statut d'origine).
- `api-edge-test.ps1` modifie temporairement l'état d'un signalement / avis
  **uniquement dans les cas de validation négative** (aucune écriture réussie).
- Le parcours d'écriture complet (inscription → avis) a été exécuté séparément ;
  voir `docs/TEST_REPORT.md`. Il crée des données de test et n'est pas livré ici.
