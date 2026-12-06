# Déploiement et exploitation

**Mise à jour du 6 novembre 2026 :** le transport HTTPS serveur vers le host
Staging a été fusionné dans `main` le 5 novembre. Il garde Engine fermé tant que
les variables serveur ne sont pas configurées et ne démarre pas le host natif
sur Vercel. Ce code n’a pas encore été reçu sur un nouveau déploiement et aucun
appel authentifié depuis Vercel n’est consigné ici. Voir
[transport Admin–Engine](./admin-engine-transport.md) pour la configuration et
les contrôles requis.
La page [de qualification](../../src/app/admin/engine-qualification/page.tsx)
utilise un payload synthétique et le host officiel. L’activation réelle exige
une configuration serveur valide et la réception décrite dans la
[roadmap](../roadmap.md).

## Déploiement Production Vercel et base de préproduction

Le dépôt contient [vercel.json](../../vercel.json) et un
[guide de configuration unique](./auth.md). Next.js utilise la
**base de préproduction existante**, historiquement nommée Supabase Staging.
Le 30 octobre, l'utilisateur a autorisé le déploiement Production Vercel avec
trois variables seulement et le retrait des marqueurs d'activation Auth.
L’environnement nommé « Production » dans Vercel désigne l’hébergement, pas une
autorisation d’utiliser Supabase Production.

Le dernier déploiement documenté désactive Engine et ne contient pas le transport
ajouté ensuite dans `main`. Ne pas déclarer la mise en service achevée tant que
le parcours officiel Engine n’est pas raccordé et qualifié sur l’hôte retenu.
Changer un indicateur en `true` ne suffit pas : il faut aussi une configuration
serveur valide, l’archive attendue et une réception du transport et des aperçus
privés décrits dans [l’architecture](./architecture.md).

La qualification D13 reste historique. La réception du nouveau déploiement doit
distinguer formulaire disponible, refus non connectés et connexion réelle avec
le compte de l'utilisateur ; aucun succès de connexion n'est déduit du formulaire.

## Vérification du 30 octobre 2026

Le déploiement `dpl_42RMJasZuoDnMonCm665vGkq84LV` est **READY**, cible
Production, sur [novlearn-admin.vercel.app](https://novlearn-admin.vercel.app).
Il provient des fichiers locaux, incluant les changements non commités ; aucun
push ni changement de données ou de configuration Supabase n'a été effectué.
L’empreinte des sources et les résultats HTTP sont des observations datées ; ils
ne prouvent pas l’état du déploiement actuel.

- Formulaire actif : HTTP 200, trois contrôles actifs, ancien `?error=disabled`
  sans alerte obsolète ; données de préproduction indiquées.
- Sans session : `/admin` redirige vers la connexion ; les API session et
  catalogue répondent 401. Réponses privées `no-store`.
- Engine répond 503 : toujours indisponible sur cet hôte.
- Installation et build Vercel réussis à cette date. Ces contrôles historiques ne
  valent pas une vérification du commit actuel.

La connexion réelle avec un compte Admin, les sauvegardes de brouillon et leur
réouverture n'ont pas été testées à distance pendant cette intervention.

## Préparation de l’hébergement

1. Importer `BBuclon/Novlearn-admin`, branche `main`, racine du dépôt, preset
   Next.js et Node 24.x. Les commandes versionnées sont `npm ci` et
   `npm run build`. Leur présence ne vaut pas vérification des limites actuelles
   de l’offre d’hébergement.
2. Utiliser `https://novlearn-admin.vercel.app` comme origine stable et renseigner
   les trois variables de préproduction décrites
   dans [Auth](./auth.md), notamment l’origine
   exacte dans `APP_BASE_URL` et la clé publishable du bon projet.
3. Le profil préparé conserve à `false` les quatre portes Engine, transport
   Engine local Staging, relecture et publication. Leur absence conserve aussi
   ces capacités désactivées ; inutile de multiplier les valeurs `false`.
   Garder les variables `ADMIN_LOCAL_*`, le `.env`, les dossiers `.local/` et
   les sauvegardes hors Vercel. Les seules connexions PostgreSQL prévues par ce
   profil sont les deux secrets dédiés à la synchronisation ci-dessous.
4. Exécuter les contrôles locaux, déployer le code autorisé, puis vérifier le
   formulaire et les refus d'accès sur le domaine réel. Ce déploiement rend le
   socle éditorial accessible ; il ne vaut pas réception du parcours Engine.

Une origine Preview différente de `APP_BASE_URL` est refusée pour les mutations.
Utiliser une origine exacte propre à chaque environnement, sans joker. Une
modification des variables d’un déploiement demande un nouveau déploiement.

## Synchronisation du catalogue en Production Vercel

La page **Publication** est réservée aux comptes Admin de Supabase
Staging. Les routes vérifient à nouveau la session et le rôle, ainsi que
l’origine pour les mutations. Le transport PostgreSQL est réservé à
`VERCEL_ENV=production`. Vercel doit exposer ses variables système au runtime.

Dans les paramètres du projet Vercel, ajouter les deux URL comme variables
**Secret**, dans l’environnement **Production** uniquement. Prendre l’hôte
du **Session pooler** de chaque projet dans Supabase → **Connect**. Les
comptes SQL et leurs mots de passe sont distincts.

| Variable                             | Connexion                                                                                                       |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `ADMIN_CATALOGUE_SYNC_SOURCE_PG_URL` | Staging, login du pooler `novlearn_admin_journal_service.<réf-staging>`, port `5432`, base `postgres`           |
| `ADMIN_CATALOGUE_SYNC_TARGET_PG_URL` | Production, login du pooler `novlearn_admin_publication_service.<réf-production>`, port `5432`, base `postgres` |

Format d’une URL `postgresql://<login-du-pooler>:<mot-de-passe-encodé>@<hôte-du-pooler>:5432/postgres`.
Encoder les caractères réservés du mot de passe. Si la chaîne TLS du pooler
nécessite une CA explicite, fournir le PEM dans `ADMIN_CATALOGUE_SYNC_SOURCE_PG_CA`
ou `ADMIN_CATALOGUE_SYNC_TARGET_PG_CA`. La vérification TLS est obligatoire.
Le mode Session conserve le rôle SQL et les verrous le temps de l’opération.

Le compte source doit avoir pour seule appartenance `novlearn_publication_journal_executor`
et le compte cible `novlearn_publication_executor`, avec `SET TRUE`, `INHERIT FALSE`
et `ADMIN FALSE`. Ces comptes sont des logins techniques sans privilèges élevés.
Les fonctions source de PR #25 et le contrat cible `atomic-catalogue-target-v1`
doivent être installés dans leurs projets respectifs. L’alignement des tables
seul ne fournit ni les fonctions, ni le journal, ni les permissions. Voir le
[contrat NovLearn](https://github.com/Novlearn/Novlearn/blob/develop/docs/content-catalog-sync.md).

Après installation des fonctions et renseignement des secrets, redéployer
`main` en Production et ouvrir la page avec le compte Admin. Le bouton
**Publier tous les changements prêts** lance la publication sans aperçu.
La préparation et la vérification des reçus restent automatiques, par lots
atomiques de 100 opérations au maximum. Si un lot échoue, les lots déjà
confirmés restent publiés, et les suivants ne sont pas envoyés. En cas de
résultat incertain, vérifier le lot depuis la même page avant de relancer.

## Réception sur le domaine réel

Après déploiement autorisé, consigner le domaine, la révision, la configuration
sans secrets, la date et le résultat de chaque parcours :

- Connexion avec le compte Admin Staging, ouverture du catalogue, création d’un
  brouillon d’essai, sauvegarde, réouverture, déconnexion puis reconnexion et lecture.
- MathLive, récupération facultative de saisie, conflits et messages d’erreur.
- Validation Engine, génération avec seed, projection élève et correction par le
  moteur officiel. Un bouton masqué ou une réponse 503 est une indisponibilité.
- Refus des pages et API en fenêtre privée non connectée, sans rôle Admin et avec
  une origine incorrecte ; aucune fuite de données privées.
- Rapports/relecture uniquement si leur signature a été explicitement provisionnée
  et qualifiée. Publication uniquement avec sa procédure séparée approuvée.

Les contrôles généraux sont dans [Vérifications](./verification.md). Une réception
HTTP, un test simulé ou un ancien parcours local ne remplace pas ces essais sur
l’hôte réel. Les résultats manquants restent à faire.

## Incident, retour arrière et sauvegardes

En cas de refus d’origine, contrôler domaine et `APP_BASE_URL`. En cas de refus de
rôle, contrôler le profil dans **Staging**, sans élargir les policies ni exposer
une clé privilégiée. Ne pas rejouer un bundle SQL pour résoudre un problème UI.
Un retour au déploiement précédent restaure le code, pas les données Supabase.
Une restauration SQL et un rollback de publication sont des opérations distinctes.

Les sauvegardes et configurations locales sont hors Git et ne sont pas garanties
par le dépôt. Vérifier leur présence et leur restaurabilité avant toute opération
de récupération. Avant une modification de données autorisée, adapter la
sauvegarde à la cible, prouver sa restauration isolée et définir le retour
arrière. La disponibilité actuelle d’un processus local ou distant reste à
vérifier lors de l’exploitation.
