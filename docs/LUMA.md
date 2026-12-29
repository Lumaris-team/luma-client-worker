# Luma client worker

## Rôle

`luma-client-worker` est un service privé lié à `main-client-worker` par `LUMA_CLIENT`. Il orchestre une conversation courte en français, sélectionne les données nécessaires et conserve les messages dans la D1 `luma_data` de l’instance.

## Protocole de sélection progressive

1. `POST /turn` reçoit la demande et les noms/utilités des D1 accessibles, sans tables ni colonnes.
2. Luma choisit les bases utiles avec `type: inspect_databases`. Le worker principal peut renvoyer le catalogue des douze bases maximum demandées, avec toutes leurs tables et descriptions.
3. Luma choisit les tables utiles avec `type: inspect`. Après validation, le worker principal renvoie leurs colonnes non sensibles, types et descriptions. Cette étape sert aussi à expliquer précisément comment remplir une tâche, une évaluation ou un événement.
4. Luma peut demander une lecture bornée; le worker principal choisit des colonnes allowlistées, paramètre les filtres SQL et limite le résultat à dix lignes. Toutes les D1 cataloguées sont lisibles, mais les états internes de Luma restent masqués.
5. Pour une écriture, Luma produit `propose_update` ou `propose_create`. Le worker principal contrôle les champs, demande l’avis d’un modèle IA distinct, puis applique la politique choisie : `read_only`, `confirm_written`, `confirm_voice` ou `direct`. Les tâches et événements passent par l’API métier, les évaluations par `EdMarksFunction`, et le mode `direct` exécute automatiquement la confirmation après que la phrase d’action a été présentée; les autres modes attendent la confirmation correspondante.

Le modèle ne reçoit jamais la chaîne SQL. Les suppressions, permissions, secrets, jetons et données d’authentification ne sont pas des commandes disponibles, même en mode direct.

Le niveau d’initiative `guided`, `balanced` ou `autonomous` indique si Luma doit demander les labels, méthodes et dates ou proposer des valeurs raisonnables. Il ne modifie jamais la politique d’écriture.

## Conversation et mémoire

- `luma_messages` conserve une conversation unique sur le compte client. Le contexte récent est borné à six messages de 1 200 caractères; Vectorize peut rappeler au plus trois extraits de 500 caractères.
- `luma_turns` conserve l’état technique du tour en cours et est purgée après deux jours.
- `luma_pending_actions` conserve une proposition pendant cinq minutes, puis les demandes expirées et anciennes sont purgées.
- La remise à zéro efface les messages, étapes, demandes et vecteurs de la conversation.
- `lumaris-luma` utilise BGE-M3 avec 1 024 dimensions, métrique cosine. Chaque compte Cloudflare client reçoit son propre index par `update-client-account`.

## IA et voix

Le service d’IA partagé applique les priorités et AI Search configurés pour `ai.luma`. L’instruction de Luma demande une voix féminine, un format oral, des réponses de une à trois phrases et un booléen `show` dans chaque réponse finale. `show: false` est réservé aux confirmations brèves d’une action sans information complémentaire; ces réponses ne sont pas ajoutées à l’historique affichable. La vérification des changements passe par `ai.luma_guard` et échoue fermée si le modèle n’est pas distinct ou si sa réponse est invalide.

Le worker ne reçoit que le texte transcrit. Le site utilise la reconnaissance vocale du navigateur, puis un enregistrement avec annulation d’écho et réduction de bruit suivi de Whisper en solution de repli. L’app iPhone utilise Speech et AVAudioEngine. L’audio brut n’est pas écrit dans `luma_data`; seuls les textes transcrits et les réponses sont enregistrés dans la conversation.

## Déploiement

L’updater déploie ce worker avant `main-client-worker`, résout `luma_data`, crée l’index Vectorize manquant puis publie le binding interne. `workers_dev` reste désactivé; le service ne reçoit pas de trafic public.
