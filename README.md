# luma-client-worker

Worker interne de l’assistante vocale Luma. `main-client-worker` valide la session, expose un inventaire D1 sans colonnes, ajoute le schéma des seules tables choisies, puis exécute les lectures bornées. Luma ne reçoit jamais de SQL libre.

## Architecture

- Les discussions sont stockées uniquement dans Cloudflare AI Gateway, comme les autres chats. Aucune question ni réponse n’est écrite dans D1 ou Vectorize.
- `LUMA_DB` (`luma_data`) : seulement la modification qui attend une confirmation, pendant cinq minutes. Le worker efface aussi les anciennes copies laissées par les versions précédentes.
- `LUMA_VECTORIZE` : sert uniquement à effacer les anciens vecteurs de ces copies.
- `AI_CLIENT` : modèles et plan ordonné du contexte `ai.luma`; les réglages `use_search` s’appliquent via le worker IA.
- Toute modification passe par `main-client-worker`, une seconde IA configurée dans `ai.luma_guard`, puis un accord explicite. Les suppressions ne sont pas proposées.

Le worker n’expose pas de route publique (`workers_dev: false`) et se joint uniquement depuis le binding de service de `main-client-worker`.

## Contrat interne

- `POST /turn`: `{ user_id, text, catalog, conversation_id?, conversation_name? }`; le catalogue initial contient uniquement les noms et descriptions des D1 rattachées au compte client. Les identifiants Luma commencent par `luma-` et sont utilisés pour limiter l’interface aux dix dernières discussions.
- `POST /continue`: `{ user_id, text, turn_id, previous, result, recent?, history? }`; rien n'est gardé entre deux étapes, l'appel contient tout. Le worker principal l'appelle successivement après le choix des D1, des tables, puis après une lecture allowlistée.
- `POST /reset`: efface la demande de confirmation et les anciennes copies; `main-client-worker` supprime la discussion de la Gateway.
- `POST /record`: envoie à la Gateway une réponse écrite par le worker principal.

Les interfaces rouvrent automatiquement la dernière discussion si son dernier message date de moins de cinq heures. Les boutons d’historique peuvent ouvrir n’importe laquelle des dix discussions proposées. La synthèse vocale active uniquement la sortie audio choisie par le système; aucun volume matériel ou de session n’est réglé par Luma.

Voir [`docs/LUMA.md`](docs/LUMA.md) pour le protocole et le cycle des tours.

## Développement

```sh
npm ci
npm test
npm run check
npm run build
```

`npm run build` compile le Worker en mode Wrangler `--dry-run`; il ne déploie rien. Le service n’a pas d’assets publics.
