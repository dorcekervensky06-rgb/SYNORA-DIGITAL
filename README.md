# SYNORA DIGITAL

Plateforme éducative haïtienne réunissant SYNORA Bibliothèque et SYNORA AI.

## État actuel

- Application Next.js 15 / React 19 / TypeScript.
- Interface d'accueil, page de présentation, bibliothèque et assistant IA.
- L'API de bibliothèque utilise encore Open Library à ce stade ; le remplacement par le catalogue interne SYNORA est en cours.
- L'API IA nécessite une clé serveur valide.

## Base de données Supabase

Le schéma initial est dans `supabase/schema.sql`. Il prépare :

- profils et rôles (`user`, `admin`) ;
- catalogue bibliographique SYNORA et statuts de droits ;
- sessions et événements d'activité ;
- documents personnels ;
- conversations et messages ;
- politiques de sécurité RLS ;
- fonction de statistiques réservée à l'administrateur.

### Installation

1. Créer un projet Supabase.
2. Ouvrir **SQL Editor** dans le tableau de bord Supabase.
3. Copier et exécuter intégralement le contenu de `supabase/schema.sql`.
4. Dans **Project Settings → API**, récupérer l'URL du projet et la clé anon/publishable.
5. Renseigner les variables dans les paramètres d'environnement du déploiement (Netlify) et dans un fichier local `.env.local` pour le développement.

Variables attendues :

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement, jamais dans le navigateur)
- `OPENAI_API_KEY` (serveur uniquement)
- `OPENAI_MODEL` (facultatif, défaut : `gpt-4o-mini`)

### Premier administrateur

Après la création du premier compte dans Supabase Auth, exécuter dans SQL Editor :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'VOTRE-EMAIL'
);
```

Ne jamais placer de vraie clé secrète dans GitHub ou dans le code client.

## Développement

```bash
npm install
npm run dev
```

Vérifications :

```bash
npm run typecheck
npm run build
```

## Droits documentaires

Une notice bibliographique n'accorde pas le droit de distribuer un fichier. Les statuts du catalogue distinguent domaine public vérifié, Open Access sous licence identifiée, accès gratuit autorisé, accès limité, notice seule, droits non vérifiés et autorisation nécessaire.


## Importation du catalogue PDF

Le catalogue public est limité aux notices importées de **Les Classiques des sciences sociales** et **DOAB** dont l'URL PDF directe a été vérifiée. Les fichiers restent hébergés par les bibliothèques d'origine : SYNORA conserve les métadonnées et les liens, sans copier ni réhéberger les PDF.

### Lancer l'importation

1. Dans GitHub → Settings → Secrets and variables → Actions, créer les secrets :
   - `SUPABASE_URL` : URL du projet Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY` : clé secrète service-role (jamais publiée).
2. Ouvrir l'onglet **Actions** du dépôt.
3. Choisir **Import verified open-access catalogue**, puis **Run workflow**.
4. Consulter le journal d'exécution pour les nombres de PDF vérifiés et importés.

L'importateur parcourt les pages de notices des Classiques, récupère uniquement les liens PDF directs, vérifie leur type MIME, puis traite l'export DOAB contenant des URL de téléchargement. Les notices sont enregistrées par identifiant stable afin que les importations répétées mettent à jour les mêmes lignes au lieu de créer des doublons.

Commande locale : `npm run catalog:import` (avec les deux variables d'environnement configurées).
