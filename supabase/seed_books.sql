-- SYNORA Bibliothèque — première collection de 12 notices vérifiées
-- À exécuter UNE SEULE FOIS dans Supabase > SQL Editor.
-- Ces lignes ajoutent des notices bibliographiques, pas des fichiers de livres.
-- Tous les droits sont marqués "bibliographic_record_only" : aucun PDF n'est distribué.
-- La requête est idempotente : elle évite de réinsérer le même titre + auteur.

insert into public.books
  (title, authors, publisher, publication_year, language, description, subjects,
   document_type, source_name, source_url, rights_status, rights_note, is_published)
select v.title, v.authors, v.publisher, v.publication_year, v.language, v.description,
       v.subjects, 'book', v.source_name, v.source_url,
       'bibliographic_record_only',
       'Notice bibliographique uniquement. Aucun fichier numérique n’est fourni par cette entrée.',
       true
from (values
  (
    'Les règles de la méthode sociologique',
    array['Émile Durkheim']::text[],
    'Félix Alcan', 1895, 'fr',
    'Ouvrage fondateur qui expose les règles d’observation et d’explication des faits sociaux comme objets d’étude.',
    array['Sociologie','Méthodologie','Faits sociaux']::text[],
    'Bibliothèque nationale de France',
    'https://catalogue.bnf.fr/'
  ),
  (
    'De la division du travail social',
    array['Émile Durkheim']::text[],
    'Félix Alcan', 1893, 'fr',
    'Étude des formes de solidarité sociale et de la transformation des liens sociaux avec la division du travail.',
    array['Sociologie','Sociologie du travail','Solidarité sociale']::text[],
    'Bibliographie universitaire de théorie sociologique',
    'https://www.d.umn.edu/cla/faculty/jhamlin/4111/2111-home/TheoryReading%20List.html'
  ),
  (
    'Le Suicide : étude de sociologie',
    array['Émile Durkheim']::text[],
    'Félix Alcan', 1897, 'fr',
    'Analyse sociologique du suicide à partir de données comparatives et de facteurs d’intégration et de régulation sociales.',
    array['Sociologie','Méthodologie','Statistiques sociales']::text[],
    'Bibliothèque nationale de France',
    'https://catalogue.bnf.fr/ark:/12148/cb30386861d'
  ),
  (
    'L’Éthique protestante et l’esprit du capitalisme',
    array['Max Weber']::text[],
    'J.C.B. Mohr (Paul Siebeck)', 1905, 'fr',
    'Analyse des relations historiques entre certaines formes d’éthique religieuse et le développement de l’esprit du capitalisme.',
    array['Sociologie','Sociologie économique','Religion']::text[],
    'Bibliographie universitaire de théorie sociologique',
    'https://onlinelibrary.wiley.com/doi/10.1002/9781118410868.wbehibs575'
  ),
  (
    'Le Capital : critique de l’économie politique, livre I',
    array['Karl Marx']::text[],
    'Verlag von Otto Meissner', 1867, 'fr',
    'Analyse critique du mode de production capitaliste, de la marchandise, de la valeur et de l’exploitation du travail.',
    array['Sociologie','Économie politique','Classes sociales']::text[],
    'Bibliographie universitaire de théorie sociologique',
    'https://fr.wikipedia.org/wiki/Bibliographie_sur_la_sociologie'
  ),
  (
    'The Presentation of Self in Everyday Life',
    array['Erving Goffman']::text[],
    'Doubleday', 1959, 'en',
    'Étude des interactions en face-à-face et des stratégies par lesquelles les individus organisent les impressions qu’ils produisent.',
    array['Sociologie','Interactions sociales','Psychologie sociale']::text[],
    'WorldCat',
    'https://search.worldcat.org/title/256298'
  ),
  (
    'The Social Construction of Reality: A Treatise in the Sociology of Knowledge',
    array['Peter L. Berger','Thomas Luckmann']::text[],
    'Doubleday', 1966, 'en',
    'Ouvrage majeur de sociologie de la connaissance sur la production, la stabilisation et la transformation sociale de la réalité quotidienne.',
    array['Sociologie','Sociologie de la connaissance','Construction sociale']::text[],
    'WorldCat',
    'https://search.worldcat.org/title/422174533'
  ),
  (
    'La Distinction : critique sociale du jugement',
    array['Pierre Bourdieu']::text[],
    'Les Éditions de Minuit', 1979, 'fr',
    'Analyse des goûts et des pratiques culturelles comme marqueurs de positions sociales et de mécanismes de distinction.',
    array['Sociologie','Classes sociales','Culture','Inégalités']::text[],
    'Bibliothèque nationale de France',
    'https://catalogue.bnf.fr/ark:/12148/cb34628792q'
  ),
  (
    'La Reproduction : éléments pour une théorie du système d’enseignement',
    array['Pierre Bourdieu','Jean-Claude Passeron']::text[],
    'Les Éditions de Minuit', 1970, 'fr',
    'Analyse des mécanismes scolaires et de la reproduction des rapports sociaux, notamment par la transmission du capital culturel.',
    array['Sociologie','Sociologie de l’éducation','Inégalités sociales']::text[],
    'Catalogue collectif de France / BnF',
    'https://ccfr.bnf.fr/portailccfr/ark:/16871/0019048277'
  ),
  (
    'Pedagogy of the Oppressed',
    array['Paulo Freire']::text[],
    'Herder and Herder', 1970, 'en',
    'Réflexion sur une pédagogie critique et dialogique qui aide les personnes à lire leur réalité sociale et à agir sur elle.',
    array['Éducation','Développement','Pédagogie critique','Sciences sociales']::text[],
    'WorldCat',
    'https://search.worldcat.org/title/103959'
  ),
  (
    'Development as Freedom',
    array['Amartya Sen']::text[],
    'Alfred A. Knopf', 1999, 'en',
    'Approche du développement centrée sur l’élargissement des libertés réelles et des capacités humaines.',
    array['Développement','Économie','Sciences politiques','Politiques publiques']::text[],
    'WorldCat',
    'https://search.worldcat.org/title/41404591'
  ),
  (
    'Les Damnés de la terre',
    array['Frantz Fanon']::text[],
    'François Maspéro', 1961, 'fr',
    'Essai majeur sur le colonialisme, la décolonisation, les rapports de domination et les transformations politiques et sociales.',
    array['Sciences politiques','Sociologie','Colonialisme','Décolonisation']::text[],
    'Bibliothèque nationale de France',
    'https://catalogue.bnf.fr/ark:/12148/cb33003013v'
  )
) as v(title, authors, publisher, publication_year, language, description, subjects, source_name, source_url)
where not exists (
  select 1 from public.books b
  where lower(b.title) = lower(v.title)
    and b.authors = v.authors
);
