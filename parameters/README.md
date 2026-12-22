# SYNORA Parameters — application autonome

Cette application est installée dans le dossier parameters/ du dépôt SYNORA-DIGITAL. Elle constitue un site Next.js indépendant et ne modifie pas le code de l’application principale.

Branche GitHub : parameters/standalone-control-center

## Déploiement Netlify séparé

Créer un nouveau site Netlify relié au dépôt dorcekervensky06-rgb/SYNORA-DIGITAL :
- Branch : parameters/standalone-control-center
- Base directory : parameters
- Build command : npm run build
- Publish directory : laisser vide (Next.js Runtime gère le déploiement)

Ne pas modifier le site de production SYNORA Digital 2027. Ne pas configurer ce déploiement sur le site principal.

## Variables d’environnement Netlify

Configurer dans le nouveau site Parameters :
- NEXT_PUBLIC_SUPABASE_URL : URL du projet Supabase Staging uniquement pendant les tests et la validation.
- NEXT_PUBLIC_SUPABASE_ANON_KEY : clé publique/anon du même projet Supabase.
- SUPABASE_SERVICE_ROLE_KEY : clé service-role du même projet, server-side uniquement. Ne jamais la mettre dans le dépôt, une variable NEXT_PUBLIC ou du code navigateur.
- PARAMETERS_OWNER_EMAILS : liste séparée par virgules des adresses des comptes administrateurs autorisés (utilisées uniquement côté serveur pour associer le compte).
- SYNORA_ADMIN_ACCESS_CODE : code secret unique (12 caractères minimum), défini comme variable secrète Netlify, jamais préfixé par NEXT_PUBLIC.
- NEXT_PUBLIC_APP_URL : URL du nouveau site Parameters.

Ajouter https://synoradigital-center.netlify.app/auth/callback aux URL autorisées dans Supabase Auth (Site URL / Redirect URLs) avant le premier test de connexion.

## Données et sécurité

- Connexion par code secret uniquement dans l’interface administrateur ; l’association du compte autorisé est effectuée côté serveur.
- Les adresses autorisées sont vérifiées côté serveur via PARAMETERS_OWNER_EMAILS.
- La clé service-role n’est utilisée que côté serveur pour lire les fonctions administratives existantes.
- Le tableau de bord lit admin_dashboard_overview, admin_user_directory et admin_audit_logs du backend existant.
- Les chiffres restent indisponibles si l’API ou la configuration ne répond pas ; aucune statistique fictive n’est affichée.
- Les modules et les 14 branches sont répertoriés ; le suivi détaillé exige des événements/API propres à chaque module et la configuration des branches.
- Les consultations sont en lecture seule. Seul le propriétaire peut nommer ou révoquer un administrateur via la routine sécurisée journalisée. Aucune commande destructive, modification de catalogue ou action de paiement n’est exposée.

## Lancement local

Copier .env.example vers .env.local, puis exécuter npm install, npm run dev.
