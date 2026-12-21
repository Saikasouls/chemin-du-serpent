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

  // Énergie gagnée par bonne réponse, selon la difficulté.
  POINTS: { Facile: 1, Moyen: 2, Difficile: 3 },
  // Transformations de son avatar (img/lui-0.jpg à img/lui-8.jpg) et énergie totale nécessaire.
  // L'énergie ne baisse jamais, même quand il dépense ses points dans la boutique.
  // 893 points possibles sur l'année : l'Ultra Instinct (800) demande environ 90 % de bonnes réponses.
  FORMS: [
    { name: 'Forme de base', min: 0, aura: '#8FB8E8' },
    { name: 'Kaioken', min: 20, aura: '#FF4D4D' },
    { name: 'Super Saiyan', min: 70, aura: '#FFD23F' },
    { name: 'Super Saiyan 2', min: 140, aura: '#FFE15C' },
    { name: 'Super Saiyan 3', min: 225, aura: '#FFC21A' },
    { name: 'Super Saiyan God', min: 320, aura: '#FF5A36' },
    { name: 'Super Saiyan Blue', min: 420, aura: '#3FC8F4' },
    { name: 'Ultra Ego', min: 530, aura: '#9A6BFF' },
    { name: 'Ultra Instinct', min: 800, aura: '#E4ECFA' },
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
