# Luma client worker

## Rôle

`luma-client-worker` est un service privé lié à `main-client-worker` par `LUMA_CLIENT`. Il orchestre une conversation courte en français, sélectionne les données nécessaires et envoie l’échange terminé à l’AI Gateway. Il ne garde aucun message.

## Protocole de sélection progressive

1. `POST /turn` reçoit la demande et les noms/utilités des D1 accessibles, sans tables ni colonnes.
2. Luma choisit les bases utiles avec `type: inspect_databases`. Le worker principal peut renvoyer le catalogue des douze bases maximum demandées, avec toutes leurs tables et descriptions.
3. Luma choisit les tables utiles avec `type: inspect`. Après validation, le worker principal renvoie leurs colonnes non sensibles, types et descriptions. Cette étape sert aussi à expliquer précisément comment remplir une tâche, une évaluation ou un événement.
4. Luma peut demander une lecture bornée; le worker principal choisit des colonnes allowlistées, paramètre les filtres SQL et limite le résultat à dix lignes. Toutes les D1 cataloguées sont lisibles, mais les états internes de Luma restent masqués.
5. Pour une écriture, Luma produit `propose_update` ou `propose_create`. Le worker principal contrôle les champs, demande l’avis d’un modèle IA distinct, puis applique la politique choisie : `read_only`, `confirm_written`, `confirm_voice` ou `direct`. Les tâches et événements passent par l’API métier, les évaluations par `EdMarksFunction`, et le mode `direct` exécute automatiquement la confirmation après que la phrase d’action a été présentée; les autres modes attendent la confirmation correspondante.

Une tâche peut contenir `allow_luma_to_do_it` (0 par défaut). Ce champ autorise les actions qui écrivent dans les données Lumaris ou ÉcoleDirecte pour réaliser cette tâche; il ne représente pas son état d’achèvement (`is_done`) et ne limite pas l’aide pédagogique orale ou l’entraînement mental. Marquer une tâche comme terminée reste distinct. Pour une autre écriture effectuée au titre d’une tâche existante, la proposition fournit `source_task` avec sa table et son identifiant. Le worker vérifie l’autorisation avant la proposition, puis à nouveau avant la confirmation. Si elle est absente, Luma demande à la personne de l’activer dans l’éditeur de tâche. Le champ d’autorisation n’est pas modifiable par les outils d’écriture de Luma.

Le modèle ne reçoit jamais la chaîne SQL. Les suppressions, permissions, secrets, jetons et données d’authentification ne sont pas des commandes disponibles, même en mode direct.

Le niveau d’initiative `guided`, `balanced` ou `autonomous` indique si Luma doit demander les labels, méthodes et dates ou proposer des valeurs raisonnables. Il ne modifie jamais la politique d’écriture.

## Conversation et mémoire

- L’AI Gateway est le seul endroit où les discussions sont gardées. Les étapes internes (choix des bases, des tables, lectures) n’y sont jamais journalisées comme des messages.
- Rien n’est gardé entre deux étapes : `main-client-worker` renvoie à chaque appel la question, l’action précédente et le contexte. `turn_id` contient seulement l’identifiant de la discussion, précédé de `n` (nouvelle) ou `c` (suite).
- Pour les questions de suite, la page ou l’app envoie ses huit derniers messages (`recent`). Sinon, ils sont relus dans la Gateway.
- Chaque discussion reçoit un identifiant `luma-…` et porte le début de sa première question. La Gateway publie ses logs avec un léger retard : une discussion toute neuve peut manquer un instant dans la liste. L’interface propose les dix plus récentes; au démarrage, la dernière est rouverte si elle a moins de cinq heures.
- `luma_pending_actions` contient la modification qui attend une confirmation, valable cinq minutes. Les lignes traitées ou expirées sont effacées à la question suivante.
- `luma_turns`, `luma_messages` et l’index `lumaris-luma` ne reçoivent plus rien. Leur ancien contenu est effacé à la première question.

## IA et voix

Le service d’IA partagé applique les priorités et AI Search configurés pour `ai.luma`. L’instruction de Luma demande une voix féminine, un format oral, des réponses de une à trois phrases et un booléen `show` dans chaque réponse finale. `show: false` est réservé aux confirmations brèves d’une action sans information complémentaire; ces réponses ne sont pas ajoutées à l’historique affichable. La vérification des changements passe par `ai.luma_guard` et échoue fermée si le modèle n’est pas distinct ou si sa réponse est invalide.

Le worker ne reçoit que le texte transcrit. Le site utilise la reconnaissance vocale du navigateur, puis un enregistrement avec annulation d’écho et réduction de bruit suivi de Whisper en solution de repli. L’app iPhone utilise Speech et AVAudioEngine. L’audio brut n’est jamais enregistré; seuls les textes transcrits et les réponses vont dans la Gateway.

La synthèse vocale de Luma est locale à chaque appareil; le texte et l’audio ne passent pas par Gemini et ne consomment pas de quota de génération vocale. Les applications natives choisissent une voix française installée dans le moteur du système. Le site utilise sa voix Piper locale quand elle est prise en charge, puis la synthèse du navigateur. Les phrases d’annonce sont préparées sur l’appareil pendant que la demande de réponse est déjà partie. Les appels historiques `/speak` ont été retirés; la transcription entrante reste distincte et peut utiliser un service IA configuré.

La lecture vocale est activée par la sortie audio courante de chaque plateforme. Luma ne lit ni ne modifie le volume de l’appareil; le système reste le seul endroit où ce niveau est contrôlé.

## Déploiement

L’updater déploie ce worker avant `main-client-worker`, résout `luma_data`, crée l’index Vectorize manquant puis publie le binding interne. `workers_dev` reste désactivé; le service ne reçoit pas de trafic public.
