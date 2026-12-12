// Fabrique le fichier de sauvegarde à importer sur le téléphone (Réglages → Importer) :
//   node outils/fabriquer-json.js
// Lit prive/depart.js (jamais publié) et écrit prive/calendriers-depart-secteur7.json.
const fs = require('fs');
const path = require('path');
const Core = require('../core.js');

const depart = require('../prive/depart.js');
const etat = Core.etatInitial(depart);
// Même contrôle que l'appli fera à l'import.
Core.validerImport(JSON.parse(JSON.stringify(etat)));

const s = Core.stats(etat.tournees[0]);
const sortie = path.join(__dirname, '..', 'prive', 'calendriers-depart-secteur7.json');
fs.writeFileSync(sortie, JSON.stringify(etat, null, 1));
console.log('Fichier écrit :', sortie);
console.log(s.nb + ' adresses, ' + s.nbPaye + ' payés, ' + Core.formatEuro(s.total) + ', ' + s.cats.p3 + ' en 3e passage');
