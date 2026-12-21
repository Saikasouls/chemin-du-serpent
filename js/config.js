// Réglages de l'appli. C'est le seul fichier à modifier au quotidien.
window.DBZ_CONFIG = {
  // 'suite' : chaque question se débloque dès que la précédente est jouée (pour tester).
  // 'date'  : chaque question se débloque le jour indiqué dans la colonne Date (version finale).
  // Le joueur « test » joue toujours en mode 'suite', quel que soit ce réglage.
  UNLOCK_MODE: 'date',

  // Dialogue affiché à la toute première ouverture : une réplique par écran.
  // avatar : 1 = salut, 2 = défi, 3 = enthousiaste, 4 = étonnée (fichiers img/avatar-1.jpg à 4).
  // big : réplique en grand titre. button : texte du bouton sur la dernière réplique.
  WELCOME: [
    { avatar: 1, big: true, text: 'Joyeux anniversaire, Dovahkira !' },
    { avatar: 4, text: "Il paraît que tu es incollable sur l'univers de Dragon Ball ?" },
    { avatar: 2, text: "Je te mets au défi : une question par jour, pendant un an. Réussis-les toutes pour amasser assez d'énergie et devenir le plus fort de tous les univers !" },
    { avatar: 3, text: 'Alors, montre-moi que tu es le plus fort !', button: 'Relever le défi' },
  ],

  // Présentation des menus par Saika (une seule fois, puis avec « Revoir l'explication »).
  INTRO_TRANSFORMATION: [
    { avatar: 1, text: "Bienvenue dans ta salle d'entraînement !" },
    { avatar: 2, text: "Chaque bonne réponse te donne de l'énergie : 1 point si la question est facile, 2 si elle est moyenne, 3 si elle est difficile." },
    { avatar: 4, text: 'Quand ton énergie atteint un palier… tu te transformes !' },
    { avatar: 3, text: "À toi de découvrir jusqu'où ira ta puissance !", button: 'Compris !' },
  ],
  INTRO_INVOCATION: [
    { avatar: 1, text: 'Ici, tu peux réunir les 7 boules de cristal !' },
    { avatar: 2, text: "Tes points d'énergie servent aussi de monnaie : chaque boule coûte 8 points. Et dépenser ne fait pas baisser ton énergie." },
    { avatar: 4, text: "Avec les 7 boules, tu pourras invoquer Shenron. Mais attention : Shenron n'est qu'un messager. C'est moi qui exaucerai ton vœu !" },
    { avatar: 4, text: "Petit détail : mes pouvoirs sont limités à mon pouvoir d'achat. Donc pas de voiture, pas de maison… Désolée !" },
    { avatar: 2, text: "Et je n'ai pas encore appris à ressusciter les gens : Dende ne répond toujours pas à mes messages." },
    { avatar: 3, text: "Mais pour tout le reste, je suis là ! Alors choisis bien.", button: "J'ai hâte !" },
  ],

  // Énergie gagnée par bonne réponse, selon la difficulté.
  POINTS: { Facile: 1, Moyen: 2, Difficile: 3 },
  // Transformations de son avatar (img/lui-0.jpg à img/lui-8.jpg) et énergie totale nécessaire.
  // L'énergie ne baisse jamais, même quand il dépense ses points dans la boutique.
  // 893 points possibles sur l'année : l'Ultra Instinct maîtrisé (800) demande environ 90 % de bonnes réponses.
  FORMS: [
    { name: 'Forme de base', min: 0, aura: '#8FB8E8' },
    { name: 'Kaioken', min: 20, aura: '#FF4D4D' },
    { name: 'Super Saiyan', min: 70, aura: '#FFD23F' },
    { name: 'Super Saiyan 2', min: 140, aura: '#FFE15C' },
    { name: 'Super Saiyan 3', min: 225, aura: '#FFC21A' },
    { name: 'Super Saiyan God', min: 320, aura: '#FF5A36' },
    { name: 'Super Saiyan Blue', min: 420, aura: '#3FC8F4' },
    { name: 'Ultra Instinct non maîtrisé', min: 530, aura: '#9A8CFF' },
    { name: 'Ultra Instinct maîtrisé', min: 800, aura: '#E4ECFA' },
  ],
  // Les boules de Saika : prix d'une boule de cristal, en points.
  BALL_PRICE: 8,

  // Base de données en ligne (Supabase) où sont gardées les réponses.
  SUPABASE_URL: 'https://gqukinmaytysenxkmhyf.supabase.co',
  SUPABASE_KEY: 'sb_publishable_ex4O81T4uVVCCPTH61JzhQ_vG9BxSOf',

  // Notifications : clé publique (la clé secrète est rangée dans Supabase) et fonction d'envoi.
  PUSH_PUBLIC_KEY: 'BG_E0Txdt-480qcQGvGlDkD7hRo15FAQ93AiZdEKYy1FFHxrdwCjboV5Tek-G_edSDAfRoRrvIdT3Wbtazd8BU0',
  PUSH_FUNCTION_URL: 'https://gqukinmaytysenxkmhyf.supabase.co/functions/v1/daily-push',
};
