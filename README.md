# luma-client-worker

Worker interne de l’assistante vocale Luma. `main-client-worker` valide la session, expose un inventaire D1 sans colonnes, ajoute le schéma des seules tables choisies, puis exécute les lectures bornées. Luma ne reçoit jamais de SQL libre.

## Architecture

- `LUMA_DB` : mémoire de secours, étapes et demandes de confirmation (`luma_data`). Les discussions affichées sont stockées dans Cloudflare AI Gateway, comme les autres chats.
- `LUMA_VECTORIZE` : rappel sémantique privé, index client 1024 dimensions `lumaris-luma`.
- `AI_CLIENT` : modèles et plan ordonné du contexte `ai.luma`; les réglages `use_search` s’appliquent via le worker IA.
- Toute modification passe par `main-client-worker`, une seconde IA configurée dans `ai.luma_guard`, puis un accord explicite. Les suppressions ne sont pas proposées.

Le worker n’expose pas de route publique (`workers_dev: false`) et se joint uniquement depuis le binding de service de `main-client-worker`.

## Contrat interne

- `POST /turn`: `{ user_id, text, catalog, conversation_id?, conversation_name? }`; le catalogue initial contient uniquement les noms et descriptions des D1 rattachées au compte client. Les identifiants Luma commencent par `luma-` et sont utilisés pour limiter l’interface aux dix dernières discussions.
- `POST /continue`: `{ user_id, turn_id, result }`; le worker principal l'appelle successivement après le choix des D1, des tables, puis après une lecture allowlistée.
- `GET /history`, `POST /reset`: lecture et suppression de l’unique conversation.
- `POST /record`: enregistre seulement une confirmation vocale générée après une proposition vérifiée.

Les interfaces rouvrent automatiquement la dernière discussion si son dernier message date de moins de cinq heures. Les boutons d’historique peuvent ouvrir n’importe laquelle des dix discussions proposées. La synthèse vocale active uniquement la sortie audio choisie par le système; aucun volume matériel ou de session n’est réglé par Luma.

Voir [`docs/LUMA.md`](docs/LUMA.md) pour le protocole et le cycle des tours.

## Développement

```sh
npm ci
npm run check
npm run build
```

`npm run build` compile le Worker en mode Wrangler `--dry-run`; il ne déploie rien. Le service n’a pas d’assets publics.
