# Luma client worker

## Rôle

`luma-client-worker` est un service privé lié à `main-client-worker` par `LUMA_CLIENT`. Il orchestre une conversation courte en français, sélectionne les données nécessaires et conserve les messages dans la D1 `luma_data` de l’instance.

## Protocole en deux temps

1. `POST /turn` reçoit la demande et le catalogue complet des D1 du compte client. Le catalogue ne contient que les noms et descriptions des bases et tables.
2. Luma choisit deux tables au maximum avec `type: inspect`.
3. Le worker principal vérifie les noms dans `main-client-worker/src/backend/luma/catalog.ts` et renvoie seulement les descriptions des colonnes non sensibles de ces tables.
4. Luma peut demander une lecture bornée; le worker principal choisit des colonnes allowlistées, paramètre les filtres SQL et limite le résultat à cinq lignes.
5. Pour une écriture, le worker principal contrôle une allowlist de champs, demande l’avis d’un modèle IA distinct, puis présente la proposition à la personne. Seule sa confirmation explicite autorise l’UPDATE atomique.

Le modèle ne reçoit jamais la chaîne SQL. Les suppressions, permissions, secrets, jetons et données d’authentification ne sont pas des commandes disponibles.

## Conversation et mémoire

- `luma_messages` conserve une conversation unique sur le compte client. Le contexte récent est borné à six messages de 1 200 caractères; Vectorize peut rappeler au plus trois extraits de 500 caractères.
- `luma_turns` conserve l’état technique du tour en cours et est purgée après deux jours.
- `luma_pending_actions` conserve une proposition pendant cinq minutes, puis les demandes expirées et anciennes sont purgées.
- La remise à zéro efface les messages, étapes, demandes et vecteurs de la conversation.
- `lumaris-luma` utilise BGE-M3 avec 1 024 dimensions, métrique cosine. Chaque compte Cloudflare client reçoit son propre index par `update-client-account`.

## IA et voix

Le service d’IA partagé applique les priorités et AI Search configurés pour `ai.luma`. L’instruction de Luma demande une voix féminine, un format oral et des réponses de une à trois phrases. La vérification des changements passe par `ai.luma_guard` et échoue fermée si le modèle n’est pas distinct ou si sa réponse est invalide.

Le worker ne reçoit que le texte transcrit. Le site utilise la reconnaissance vocale du navigateur, puis un enregistrement avec annulation d’écho et réduction de bruit suivi de Whisper en solution de repli. L’app iPhone utilise Speech et AVAudioEngine.

## Déploiement

L’updater déploie ce worker avant `main-client-worker`, résout `luma_data`, crée l’index Vectorize manquant puis publie le binding interne. `workers_dev` reste désactivé; le service ne reçoit pas de trafic public.
