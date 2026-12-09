# Nexway : la borne interactive anonyme pour se déplacer en métro

> Une borne tactile en station de métro qui aide **touristes, seniors et personnes à mobilité réduite** à trouver leur trajet, **sans compte, sans application et sans donnée personnelle**.
> Projet du **Groupe 9** au challenge **DataCity 2026** (EFREI). **2ᵉ place** au Grand Jury du 8 décembre 2026.

![Écran d'accueil](docs/captures/01-accueil.png)

**Station pilote :** Châtelet – Les Halles (Paris) · **Ma part :** conception et développement web complets (front, API, base de données, tests, sécurité).

| | |
|---|---|
| **Front** | React 19, TypeScript, Vite, Leaflet |
| **Back** | Node.js, Express 4 |
| **Base** | PostgreSQL 16 |
| **Qualité** | 125 tests automatiques (104 API + 21 front) |
| **Données** | Île-de-France Mobilités (PRIM), Base Adresse Nationale, OpenStreetMap |

---

## Sommaire

1. [L'idée en 30 secondes](#1-lidée-en-30-secondes)
2. [Essayer le projet en 5 minutes](#2-essayer-le-projet-en-5-minutes)
3. [Fonctionnalités](#3-fonctionnalités)
4. [Architecture](#4-architecture)
5. [Installation détaillée](#5-installation-détaillée)
6. [Tests](#6-tests)
7. [API](#7-api)
8. [Sécurité et vie privée](#8-sécurité-et-vie-privée)
9. [Choix techniques à retenir](#9-choix-techniques-à-retenir)
10. [Limites connues et pistes d'amélioration](#10-limites-connues-et-pistes-damélioration)
11. [Documents du projet](#11-documents-du-projet)
12. [Équipe](#12-équipe)

---

## 1. L'idée en 30 secondes

Se repérer dans un grand réseau de métro est difficile quand on est senior, en situation de handicap ou touriste. Beaucoup n'ont ni l'application, ni le téléphone adapté, et une panne d'ascenseur peut bloquer un trajet.

La borne répond en **trois gestes** :

1. **Je choisis mon profil** : Touriste, Senior ou PMR. L'écran s'adapte (langue, taille des textes, ascenseurs).
2. **Je tape ma destination** : la borne calcule les lignes, les correspondances et la durée.
3. **J'emporte mon trajet** : QR code à scanner, ou **SMS** pour les seniors sans smartphone.

Le scénario de démonstration : *Monique, 72 ans, vient de Lyon, marche avec une canne et a un téléphone à clapet. Elle veut aller aux Buttes-Chaumont depuis Châtelet.* La borne lui propose M4 → M7 → M7bis, avec l'état des ascenseurs, et lui envoie le trajet par SMS.

## 2. Essayer le projet en 5 minutes

**Prérequis :** Node.js 20 ou plus, PostgreSQL 14 ou plus.

```bash
git clone https://github.com/WILLIAM04052005/movecity-app.git
cd movecity-app
```

1. **Créer la base** (une seule fois) :

   ```sql
   -- psql -U postgres
   CREATE USER movecity WITH PASSWORD 'choisissez_un_mot_de_passe';
   CREATE DATABASE movecity OWNER movecity;
   CREATE DATABASE movecity_test OWNER movecity;
   ```

2. **Configurer** : copier `.env.example` vers `.env` (`copy` sous Windows, `cp` sous Linux/macOS), puis renseigner `DB_PASSWORD`, `JWT_SECRET` (long et aléatoire), `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères minimum).

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. **Installer et lancer** :

   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   npm run db:demo      # optionnel : fausses recherches pour le tableau de bord
   npm run dev
   ```

4. **Ouvrir** http://localhost:5173

### Que tester ?

| Je veux voir… | Je fais… |
|---|---|
| **Le cas de démonstration Senior** | Choisir **Senior**, taper `Buttes Chaumont` (ou `42 Rue du Plateau, 75019 Paris`). Le trajet M4 → M7 → M7bis s'affiche avec les arrêts et leurs adresses. Il ne dépend d'aucun service externe. |
| **Le SMS** | Sur ce trajet, toucher **Recevoir par SMS**, taper un numéro de mobile (`06 12 34 56 78`) et envoyer. En mode simulé, l'écran affiche le texte exact du message. |
| **Les ascenseurs** | Choisir **PMR** (ou Senior) et ouvrir le panneau **État des ascenseurs**. |
| **Le refus hors Île-de-France** | Taper une adresse de Toulouse ou de Lyon : la borne la refuse avec un message clair. |
| **L'espace opérateur** | Aller sur http://localhost:5173/operateur et se connecter avec `ADMIN_EMAIL` / `ADMIN_PASSWORD` de votre `.env`. |
| **Les statistiques** | Dans l'espace opérateur, onglet *Tableau de bord* (après `npm run db:demo`). |

> **Sans clé PRIM**, les itinéraires en métro / RER ne sont pas calculés en direct (la borne affiche un tracé indicatif), mais le cas de démonstration, la marche, le vélo et la voiture fonctionnent. Voir [Itinéraires](#itinéraires-et-clés-externes).

### Captures d'écran

| Démo Senior : M4 → M7 → M7bis | Clavier SMS à gros chiffres |
|---|---|
| ![Démo Senior](docs/captures/02-senior-demo.png) | ![Clavier SMS](docs/captures/03-sms-clavier.png) |

| Aperçu du SMS envoyé (mode simulé) | Profil PMR : état des ascenseurs |
|---|---|
| ![Aperçu SMS](docs/captures/04-sms-apercu.png) | ![Ascenseurs](docs/captures/05-pmr-ascenseurs.png) |

![Tableau de bord opérateur](docs/captures/06-operateur-dashboard.png)

*Les cartes apparaissent en gris sur certaines captures, car elles ont été prises sans accès aux fonds de carte OpenStreetMap. Elles s'affichent normalement avec une connexion internet.*

## 3. Fonctionnalités

### Pour le citoyen (borne anonyme)

- **Trois profils** (Touriste, Senior, PMR), en **français et anglais**. Le profil Senior agrandit les textes et les zones tactiles.
- **Carte interactive** avec la position réelle de la borne et les stations les plus proches.
- **Recherche d'adresse limitée à l'Île-de-France**, orientée vers la position de la borne, avec reconnaissance des noms de stations.
- **État des ascenseurs** (disponible, en panne, inconnu) avec la date de mise à jour, et suggestion de la station accessible la plus proche en cas de panne.
- **Itinéraires** en métro / RER (API PRIM), à pied, à vélo et en voiture, tracés avec la couleur des lignes. Le profil PMR propose métro / RER et marche.
- **QR code** pour poursuivre le trajet sur son téléphone.
- **SMS pour les seniors** sans smartphone (clavier numérique géant, texte simple lisible sur tout téléphone).
- **Retour automatique à l'accueil** après 60 secondes d'inactivité, session effacée.

### Pour l'opérateur (espace protégé `/operateur`)

- **Tableau de bord** : recherches par heure et par langue, stations les plus recherchées, pannes par ligne (7, 30 ou 90 jours).
- **Gestion des ascenseurs** : déclarer une panne avec sa cause, remettre en service, passer en « inconnu ».
- **Gestion des stations** : créer, modifier, supprimer (la station qui héberge la borne est protégée).
- **Journal d'audit** de toutes les actions.

## 4. Architecture

```
┌────────────────────┐      ┌──────────────────────────┐      ┌──────────────┐
│  Écran de la borne │      │       API Express        │      │  PostgreSQL  │
│  React + TypeScript│ ───► │ routes → middleware →    │ ───► │  9 tables    │
│  Leaflet           │      │ contrôleurs → modèles    │      │  + 1 vue     │
└────────────────────┘      └───────────┬──────────────┘      └──────────────┘
                                        │
              ┌─────────────────────────┼──────────────────────────┐
              ▼                         ▼                          ▼
     PRIM (IDFM, Navitia)     Base Adresse Nationale        OSRM / OpenStreetMap
     itinéraires métro/RER    recherche d'adresses          marche, vélo, voiture
```

![Schéma d'architecture](docs/img/architecture.png)

```
server/
├── db/            schema.sql, seed.sql, jeu de démonstration
├── scripts/       db.js (migrate | seed | reset | demo), création d'opérateur, synchronisation IDFM
├── src/
│   ├── config/        variables d'environnement, connexion base
│   ├── routes/        table des endpoints
│   ├── middleware/    sécurité, validation (zod), authentification (JWT), erreurs
│   ├── controllers/   un contrôleur par ressource
│   ├── models/        requêtes SQL paramétrées
│   ├── services/      itinéraires, SMS, cas de démonstration
│   └── jobs/          purge quotidienne du journal
└── tests/         tests d'intégration et unitaires
client/            React + TypeScript (Vite)
docs/              architecture, données, API, Postman, captures, livrables
```

## 5. Installation détaillée

### Variables d'environnement (`.env`)

| Variable | Rôle |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Connexion PostgreSQL |
| `JWT_SECRET` | Secret de signature des jetons opérateur (long et aléatoire) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Compte opérateur créé par `npm run db:seed` |
| `PRIM_API_KEY`, `PRIM_URL` | Itinéraires en transports (voir ci-dessous) |
| `DEMO_ACTIVE` | `true` par défaut : active le cas de démonstration Senior |
| `SMS_FOURNISSEUR` | `simule` (défaut) ou `twilio` |
| `SMS_MAX_PAR_JOUR`, `LIMITE_SMS_PAR_MINUTE` | Plafonds d'envoi (200 par jour, 5 par minute) |

**Ne jamais publier le fichier `.env`.** Il est dans `.gitignore`.

### Itinéraires et clés externes

- **Transports en commun** : créer un compte sur le portail PRIM d'Île-de-France Mobilités, obtenir une clé pour l'API « Calcul d'itinéraires », puis la mettre dans `PRIM_API_KEY`. La clé n'est utilisée que par le serveur et n'est jamais renvoyée au navigateur.
- **Marche, vélo, voiture** : serveur de routage OpenStreetMap, sans clé (usage léger ; à héberger soi-même en production).
- **Adresses** : Géoplateforme (Base Adresse Nationale), avec Nominatim en secours.

### SMS

Par défaut, `SMS_FOURNISSEUR=simule` : **aucun SMS n'est envoyé**, la borne affiche l'aperçu du message. Pour un envoi réel : `SMS_FOURNISSEUR=twilio` avec `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` et `TWILIO_FROM`. Les comptes d'essai Twilio refusent les textes personnalisés ; un envoi réel demande un compte payant.

### Production

```bash
npm run build
npm start        # un seul serveur sur le port 3000
```

### Synchronisation des ascenseurs (IDFM)

```bash
npm run sync:ascenseurs -- --dry-run   # simulation
npm run sync:ascenseurs                # application
```

Le jeu « État des ascenseurs » d'Île-de-France Mobilités est publié environ 3 fois par jour. Un ascenseur absent du flux passe en « inconnu » (jamais « disponible » par défaut), et un flux vide annule la synchronisation. Les statuts du jeu de démarrage (`DEMO-001` à `DEMO-005`) sont **fictifs**.

## 6. Tests

```bash
npm run test:api     # 104 tests (base séparée <DB_NAME>_test, la vraie base n'est jamais touchée)
npm test             # 21 tests du front (Vitest)
npm run typecheck    # vérification TypeScript
npm run build        # construction du site
```

Les services externes (adresses, itinéraires, SMS) sont simulés dans les tests : ils s'exécutent hors connexion et sont rejouables.

Les 104 tests de l'API couvrent notamment : santé et en-têtes de sécurité, API publique, recherche d'adresse et journal anonyme, authentification et verrouillage de compte, gestion des stations et ascenseurs, synchronisation IDFM, journal d'audit, itinéraires et SMS.

Une **collection Postman** est disponible dans `docs/postman/` : importer la collection et l'environnement, lancer *Auth → Login*, le jeton est enregistré automatiquement.

## 7. API

Préfixe `/api`. La référence complète est dans [`docs/API.md`](docs/API.md).

| Méthode | Route | Accès |
|---|---|---|
| GET | `/health` | public |
| GET | `/kiosk/config` | public |
| GET | `/lignes` · `/stations` · `/stations/nearest` · `/stations/:id` | public |
| GET | `/ascenseurs` · `/ascenseurs/stats` | public |
| GET | `/geocode?q=` | public (30 par minute) |
| GET | `/itineraire` | public (60 par minute) |
| POST | `/sms` | public (5 par minute) |
| POST | `/auth/login` · GET `/auth/me` | public (10 par 15 min) · opérateur |
| POST · PUT · DELETE | `/stations` | opérateur |
| POST · PATCH · DELETE | `/ascenseurs` | opérateur |
| GET | `/stats/usage` · `/audit` | opérateur |

## 8. Sécurité et vie privée

- **Citoyen anonyme** : aucun compte, aucune table d'utilisateurs publics, aucune session conservée.
- **Journal minimal** : la recherche d'adresse enregistre la station proche, la langue et l'heure, **jamais l'adresse ni les coordonnées**. Purge quotidienne.
- **SMS** : le numéro n'est ni stocké ni journalisé ; plafond quotidien et limite par minute.
- **Opérateur** : connexion par JWT (2 h), mots de passe hachés (bcrypt, 12 caractères minimum), verrouillage après 5 échecs avec réponse identique, journal d'audit.
- **API** : en-têtes de sécurité et politique CSP, limitation de débit, validation de toutes les entrées (zod), requêtes SQL paramétrées, secrets uniquement dans `.env`.
- **Démarrage refusé en production** avec un secret JWT faible ou un mot de passe administrateur par défaut.

## 9. Choix techniques à retenir

- **SQL écrit à la main, sans ORM** : requêtes paramétrées, schéma lisible, intégrité garantie par des contraintes (clés étrangères, transactions).
- **Architecture en couches** (routes → middleware → contrôleurs → modèles) : chaque dossier a un rôle clair, facile à tester.
- **Ne jamais deviner une donnée** : « statut inconnu » vaut mieux qu'une fausse information d'accessibilité.
- **Cas de démonstration côté serveur** : il fonctionne même sans connexion, donc identique à chaque présentation.
- **Anonymat par conception** : moins de données collectées, moins de risques.

## 10. Limites connues et pistes d'amélioration

**Limites actuelles**

- Le jeu officiel d'**état des ascenseurs** d'Île-de-France Mobilités est publié vide à ce jour : la borne affiche des statuts de démonstration. La synchronisation est prête et testée sur un fichier d'exemple.
- Le **SMS est simulé** : l'envoi réel demande un compte fournisseur payant (le branchement est prêt).
- Les coordonnées et durées du **cas de démonstration** sont des valeurs de démonstration.
- Seules **cinq stations** de la zone pilote sont en base.
- Le bouton d'aide est simulé (à relier à un interphone en exploitation).

**Pistes d'amélioration** (contributions bienvenues)

- [ ] Brancher le flux officiel des ascenseurs et charger toutes les stations IDFM.
- [ ] Activer l'envoi réel de SMS.
- [ ] Ajouter une voix de synthèse pour les personnes malvoyantes.
- [ ] Ajouter d'autres langues (espagnol, allemand, chinois…).
- [ ] Clavier tactile complet pour la recherche d'adresse.
- [ ] Audit d'accessibilité (RGAA / WCAG) et tests avec de vrais usagers.
- [ ] Supervision multi-bornes (état de la borne, alertes de maintenance).
- [ ] Conteneurisation (Docker) et déploiement automatisé.

## 11. Documents du projet

| Document | Contenu |
|---|---|
| [Rapport final (PDF)](docs/livrables/Rapport-final.pdf) | Tout le parcours du projet : cadrage, conception, réalisation, sécurité, tests, budget de mise en service |
| [Présentation au jury (PDF)](docs/livrables/Presentation-Jury.pdf) | Support de soutenance : scénario, produit, stratégie marketing et financement |
| [Architecture](docs/ARCHITECTURE.md) | Choix techniques détaillés |
| [Données et sources](docs/DONNEES.md) | Origine et limites des données |
| [Référence API](docs/API.md) | Routes, paramètres, réponses |

**Mise en service réelle (estimations de l'équipe, à confirmer par devis)** : environ 4 000 à 8 000 € pour une borne installée avec sa mise en place, puis 80 à 200 € par mois (serveur, base de données, connexion). Les données utilisées sont gratuites.

## 12. Équipe

**Groupe 9 · DataCity 2026 · EFREI**

| Membre | Rôle |
|---|---|
| Himrane Touré | Chef de groupe, marketing |
| **Abo William Junior** | **Concepteur et développeur web** |
| Vladislav Cernolev | Cybersécurité |
| Clément Davenne | Cybersécurité |
| Lian Tsiferana Jy | Cybersécurité |
| Oyono Joan | [rôle à compléter] |

## Licence

Projet réalisé dans un cadre pédagogique. La licence est à définir avec l'équipe ; sans licence explicite, tous droits réservés.

## Contact

**Abo William Junior** · [GitHub](https://github.com/WILLIAM04052005) · [LinkedIn](https://www.linkedin.com/in/) · [e-mail à compléter]
