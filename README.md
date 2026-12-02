# SYNORA DIGITAL

Plateforme éducative haïtienne réunissant **SYNORA Bibliothèque** et **SYNORA AI**.

## Modules disponibles

- Accueil responsive et présentation de la plateforme.
- Bibliothèque connectée au catalogue bibliographique privé de SYNORA.
- Recherche plein texte par titre, auteur, description et sujet.
- Affichage des notices, informations éditoriales et statuts de droits.
- SYNORA AI avec assistant conversationnel.
- Création de compte et connexion via Supabase Auth.
- Historique des conversations IA pour les utilisateurs connectés.
- Conversations et messages protégés par les politiques Row Level Security (RLS) de Supabase.

## Technologies

- Next.js 15, React 19 et TypeScript.
- Supabase Auth et PostgreSQL.
- OpenAI API pour SYNORA AI.

## Configuration de Supabase

1. Ouvrir le projet Supabase.
2. Dans **SQL Editor**, exécuter le schéma de `supabase/schema.sql` si ce n'est pas déjà fait.
3. Exécuter `supabase/seed_books.sql` pour insérer les notices bibliographiques initiales si elles ne sont pas déjà présentes.
4. Configurer les variables suivantes dans les paramètres d'environnement de Netlify :

| Variable | Usage |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique anon/publishable |
| `OPENAI_API_KEY` | Clé secrète OpenAI, côté serveur uniquement |
| `OPENAI_MODEL` | Facultatif, défaut : `gpt-4o-mini` |

Ne jamais publier la clé `service_role`, la clé OpenAI ou tout autre secret dans GitHub ou dans le navigateur.

## Premier administrateur

Après la création du compte qui doit administrer le catalogue, exécuter dans SQL Editor en remplaçant l'adresse :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'VOTRE-EMAIL'
);
```

Cette opération est manuelle et doit être réalisée uniquement pour le compte du propriétaire/administrateur.

## Développement local

```bash
npm install
npm run dev
```

Vérifications :

```bash
npm run typecheck
npm run build
```

## État des ressources documentaires

Les 12 premiers éléments du catalogue sont des **notices bibliographiques**, pas des fichiers PDF/EPUB. Le statut de droits affiché pour chaque notice précise si un lien d'accès est autorisé. Une notice ne donne pas le droit de distribuer une œuvre protégée.

## Fonctions qui nécessitent encore une configuration

- Ajouter une clé OpenAI valide pour activer SYNORA AI en production.
- Créer les comptes dans Supabase Auth et confirmer les adresses e-mail selon les réglages du projet.
- Promouvoir manuellement le compte administrateur.
- Ajouter les fichiers documentaires dont la diffusion est légalement autorisée et configurer Supabase Storage avant d'activer un espace de documents personnels.
