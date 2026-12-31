export type WritingTopic={id:string;section:'A'|'B';title:string;minimum:number;instruction:string;stimulus:string};
const a=(id:string,title:string,stimulus:string):WritingTopic=>({id:`section-a-${id}`,section:'A',title,minimum:80,instruction:'Continue cet article en écrivant au moins 80 mots en plusieurs paragraphes.',stimulus});
const b=(id:string,title:string,statement:string):WritingTopic=>({id:`section-b-${id}`,section:'B',title,minimum:200,instruction:'Écris une lettre au journal pour réagir à cette affirmation. Développe au moins trois arguments et écris au moins 200 mots.',stimulus:`« ${statement} »`});
export const writingTopics=[
 a('chien','Un chien prend l’autobus','Mardi matin, un chauffeur d’autobus de Toronto a aperçu un chien seul à un arrêt. L’animal portait un sac autour du cou. Lorsque le chauffeur a ouvert les portes, le chien est monté dans l’autobus.'),
 b('bibliotheque','Les bibliothèques le dimanche','Les bibliothèques publiques devraient rester ouvertes le dimanche.'),
 a('accordeon','L’accordéon du marché','Samedi, au marché de Trois-Rivières, une vendeuse a trouvé un vieil accordéon sous son étal. En ouvrant l’étui, elle a découvert une note datée de la veille qui lui demandait de jouer une chanson précise à midi.'),
 a('kiosque','Un kiosque dans le noir','Vendredi soir, une panne de courant a plongé une partie du quartier dans le noir. Malgré la panne, une file s’est formée devant un kiosque qui devait fermer. En voyant les gens attendre, le propriétaire a rappelé son équipe.'),
 a('kayak','Un kayak sans passager','Dimanche matin, une bénévole qui nettoyait la rive du Saint-Laurent a aperçu un kayak vide près du quai. Sur le siège, une veste contenait une clé et un ticket de traversier de la veille.'),
 a('horloge','L’horloge oubliée','À l’occasion de travaux dans la gare, des ouvriers ont découvert une ancienne horloge derrière une cloison. Un habitué qui les regardait travailler a aussitôt affirmé qu’il reconnaissait les initiales gravées au dos.'),
 a('serre','Une serre en pleine rue','Mercredi à l’aube, les habitants d’une rue de Sherbrooke ont trouvé une petite serre sur la chaussée. Personne ne savait d’où elle venait, mais les plants étaient encore intacts et une livraison était attendue dans le quartier.'),
 a('colis','Le colis retrouvé','Une libraire de Québec a reçu un colis adressé à l’ancienne propriétaire de son commerce. Le paquet avait été expédié vingt ans plus tôt. Avant de le retourner, elle a aperçu une inscription manuscrite sous l’étiquette.'),
 b('reparation','Réparer avant de remplacer','Les municipalités devraient financer des ateliers de réparation gratuits plutôt que de se limiter au recyclage.'),
 b('cours','Des cours du soir au secondaire','Toutes les écoles secondaires devraient proposer une activité gratuite en soirée, au moins une fois par semaine.'),
 b('bus','Les autobus gratuits','Les transports en commun devraient être gratuits les jours où la qualité de l’air est mauvaise.'),
 b('travail','Les messages professionnels en soirée','Les employeurs ne devraient pas pouvoir envoyer de messages professionnels le soir, sauf en cas d’urgence.'),
 b('jardins','Les jardins dans les nouveaux immeubles','Chaque nouvel immeuble d’habitation devrait réserver un espace pour un jardin collectif.'),
 b('numerique','Les démarches administratives en personne','Même lorsque les services publics sont accessibles en ligne, il devrait toujours être possible de faire les mêmes démarches en personne.'),
];
