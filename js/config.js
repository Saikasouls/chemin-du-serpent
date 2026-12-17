// Réglages de l'appli. C'est le seul fichier à modifier au quotidien.
window.DBZ_CONFIG = {
  // 'suite' : chaque question se débloque dès que la précédente est jouée (pour tester).
  // 'date'  : chaque question se débloque le jour indiqué dans la colonne Date (version finale).
  // Le joueur « test » joue toujours en mode 'suite', quel que soit ce réglage.
  UNLOCK_MODE: 'suite',

  // Message affiché à la toute première ouverture.
  WELCOME_TITLE: 'Joyeux anniversaire !',
  WELCOME_TEXT:
    "Chaque jour, une nouvelle question t'attend sur le chemin du Serpent. " +
    "Prends le temps d'y réfléchir avant de regarder les réponses. Bonne route, guerrier !",

  // Base de données en ligne (Supabase) où sont gardées les réponses.
  SUPABASE_URL: 'https://gqukinmaytysenxkmhyf.supabase.co',
  SUPABASE_KEY: 'sb_publishable_ex4O81T4uVVCCPTH61JzhQ_vG9BxSOf',
};
