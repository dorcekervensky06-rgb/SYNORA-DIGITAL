# SYNORA DIGITAL

Plateforme éducative haïtienne réunissant **SYNORA Bibliothèque** et **SYNORA AI**.

## Modules disponibles
- Accueil responsive et présentation de la plateforme.
- Bibliothèque connectée au catalogue bibliographique Supabase.
- Recherche plein texte par titre, auteur, description et sujet.
- Collection personnelle « Mes livres » : enregistrement et retrait de ressources, protégés par utilisateur.
- Affichage des notices, informations éditoriales et statuts de droits.
- SYNORA AI avec assistant conversationnel et historique privé par utilisateur.
- Création de compte et connexion via Supabase Auth.
- Espace d'administration protégé pour gérer les notices bibliographiques.
- Conversations et messages protégés par les politiques Row Level Security (RLS).

## Technologies
- Next.js 15, React 19 et TypeScript.
- Supabase Auth et PostgreSQL.
- OpenAI API pour SYNORA AI.
- Déploiement et previews via Vercel.

## Configuration Supabase
1. Dans Supabase SQL Editor, exécuter `supabase/schema.sql` si ce n'est pas déjà fait.
2. Exécuter `supabase/seed_books.sql` uniquement si les notices initiales ne sont pas déjà présentes.
3. Pour une base existante, exécuter `supabase/migrations/20261203_saved_books.sql` dans SQL Editor pour activer « Mes livres ».
4. Dans Supabase > Authentication > URL Configuration, ajouter l'URL de production Vercel et les URL Preview utilisées, avec `/auth/callback` comme redirect autorisé.
5. Dans Vercel > Project > Settings > Environment Variables, configurer :

| Variable | Usage |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé publique anon/publishable |
| `OPENAI_API_KEY` | Clé secrète OpenAI, serveur uniquement |
| `OPENAI_MODEL` | Facultatif, défaut : `gpt-4o-mini` |
| `NEXT_PUBLIC_APP_URL` | URL de production, facultatif pour les liens applicatifs |

Ne jamais ajouter une clé `service_role`, une clé secrète Supabase ou une clé OpenAI dans le navigateur ou dans GitHub.

## Premier administrateur
Après la création et la confirmation du compte propriétaire dans Supabase Auth, exécuter dans SQL Editor en remplaçant l'adresse :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'VOTRE-EMAIL'
);
```

L'espace de gestion est accessible sur `/admin`. Les endpoints vérifient le rôle côté serveur et les politiques RLS restent actives.

## Déploiement Vercel
1. Importer le dépôt GitHub `dorcekervensky06-rgb/SYNORA-DIGITAL` dans Vercel.
2. Choisir la branche `feature/final-platform-pass` pour le premier preview, sans modifier `main`.
3. Ajouter les variables d'environnement ci-dessus pour Preview et Production.
4. Laisser Vercel détecter Next.js. La commande de build est `npm run build`.
5. Tester le preview avant de fusionner la branche dans `main` et de publier la production.

Les mises à jour des variables d'environnement nécessitent un nouveau déploiement Vercel.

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
Le catalogue conserve les PDF sur les sites éditeurs d’origine et indexe séparément les notices bibliographiques. Une notice sans lien PDF vérifié est explicitement identifiée comme telle. L’objectif est de 25 000 références; une notice bibliographique ne donne pas le droit de redistribuer une œuvre protégée.

## Fonctions qui nécessitent encore une configuration ou validation
- Ajouter une clé OpenAI valide pour activer SYNORA AI.
- Confirmer les comptes dans Supabase Auth et promouvoir le compte propriétaire en administrateur.
- Vérifier les URL de redirection Supabase pour le domaine Vercel.
- Tester connexion, historique IA, recherche du catalogue et gestion des notices sur le preview Vercel.
- L'espace documents et l'analyse de PDF ne sont pas encore activés dans cette version.
