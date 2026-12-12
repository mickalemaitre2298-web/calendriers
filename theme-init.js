// Applique le thème avant l'affichage pour éviter un flash blanc la nuit.
// (Fichier séparé : la règle anti-envoi interdit les scripts écrits dans la page.)
try {
  var p = JSON.parse(localStorage.getItem('calendriers-v1') || '{}').prefs || {};
  if (p.theme === 'clair' || p.theme === 'sombre') document.documentElement.dataset.theme = p.theme;
} catch (e) {}
