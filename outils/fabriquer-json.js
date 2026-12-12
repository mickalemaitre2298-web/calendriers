// Fabrique le fichier de sauvegarde à importer sur le téléphone (Réglages → Importer) :
//   node outils/fabriquer-json.js             -> fichier CHIFFRÉ (le mot de passe est demandé, rien ne s'affiche)
//   node outils/fabriquer-json.js --en-clair  -> fichier lisible par tous (déconseillé)
// Lit prive/depart.js (jamais publié) et écrit dans prive/.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const Core = require('../core.js');

const etat = Core.etatInitial(require('../prive/depart.js'));
Core.validerImport(JSON.parse(JSON.stringify(etat))); // même contrôle que l'appli à l'import
const s = Core.stats(etat.tournees[0]);
const resume = s.nb + ' adresses, ' + s.nbPaye + ' payés, ' + Core.formatEuro(s.total) + ', ' + s.cats.p3 + ' en 3e passage';
const dossier = path.join(__dirname, '..', 'prive');

// Pose les questions sans afficher ce qui est tapé.
function demanderMasque(questions) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
    const reponses = [];
    let masque = false;
    rl._writeToOutput = txt => {
      if (!masque) return process.stdout.write(txt);
      if (/[\r\n]/.test(txt)) process.stdout.write('\n');
    };
    const suivante = () => {
      if (reponses.length === questions.length) { rl.close(); return resolve(reponses); }
      masque = false;
      rl.question(questions[reponses.length], r => { reponses.push(r); suivante(); });
      masque = true;
    };
    suivante();
  });
}

(async () => {
  if (process.argv.includes('--en-clair')) {
    const sortie = path.join(dossier, 'calendriers-depart-secteur7-EN-CLAIR.json');
    fs.writeFileSync(sortie, JSON.stringify(etat, null, 1));
    console.log('Fichier NON chiffré écrit :', sortie, '\n' + resume);
    return;
  }
  const [mdp, mdp2] = await demanderMasque([
    'Mot de passe du fichier (' + Core.MDP_MIN + ' caractères minimum) : ',
    'Confirme le mot de passe : ',
  ]);
  if (mdp !== mdp2) { console.error('Les deux mots de passe sont différents. Rien n\'a été écrit.'); process.exit(1); }
  const contenu = await Core.chiffrer(JSON.stringify(etat), mdp);
  // Vérification : le fichier se relit bien avec ce mot de passe.
  JSON.parse(await Core.dechiffrer(contenu, mdp));
  const sortie = path.join(dossier, 'calendriers-depart-secteur7-chiffre.json');
  fs.writeFileSync(sortie, JSON.stringify(contenu));
  console.log('Fichier chiffré écrit :', sortie, '\n' + resume);
})().catch(e => { console.error('Erreur :', e.message); process.exit(1); });
