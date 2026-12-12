// Fabrique le fichier de sauvegarde à importer sur le téléphone (Réglages → Importer) :
//   node outils/fabriquer-json.js             -> fichier CHIFFRÉ (le mot de passe est demandé, affiché en étoiles)
//   node outils/fabriquer-json.js --en-clair  -> fichier lisible par tous (déconseillé)
// Lit prive/depart.js (jamais publié) et écrit dans prive/.
const fs = require('fs');
const path = require('path');
const Core = require('../core.js');

const etat = Core.etatInitial(require('../prive/depart.js'));
Core.validerImport(JSON.parse(JSON.stringify(etat))); // même contrôle que l'appli à l'import
const s = Core.stats(etat.tournees[0]);
const resume = s.nb + ' adresses, ' + s.nbPaye + ' payés, ' + Core.formatEuro(s.total) + ', ' + s.cats.p3 + ' en 3e passage';
const dossier = path.join(__dirname, '..', 'prive');

// Lignes reçues par un tube (tests automatiques) : on lit tout stdin une fois.
let lignesTube = null;
function lireLigneTube() {
  if (lignesTube === null) lignesTube = fs.readFileSync(0, 'utf8').split(/\r?\n/);
  return lignesTube.length ? lignesTube.shift() : '';
}

// Demande un mot de passe en affichant une étoile par caractère tapé.
function lireMasque(question) {
  process.stdout.write(question);
  if (!process.stdin.isTTY) {
    const l = lireLigneTube();
    process.stdout.write('*'.repeat(l.length) + '\n');
    return Promise.resolve(l);
  }
  return new Promise(resolve => {
    const stdin = process.stdin;
    let mdp = '';
    const fin = () => {
      stdin.removeListener('data', surTouche);
      stdin.setRawMode(false);
      stdin.pause();
    };
    const surTouche = morceau => {
      for (const c of morceau) {
        if (c === '\r' || c === '\n') { fin(); process.stdout.write('\n'); return resolve(mdp); }
        if (c === '\u0003') { fin(); process.stdout.write('\nArrêté.\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') {
          if (mdp.length) { mdp = mdp.slice(0, -1); process.stdout.write('\b \b'); }
          continue;
        }
        if (c < ' ') continue; // flèches et autres touches spéciales ignorées
        mdp += c;
        process.stdout.write('*');
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    stdin.on('data', surTouche);
  });
}

async function choisirMotDePasse() {
  for (let essai = 1; essai <= 5; essai++) {
    const mdp = await lireMasque('\nMot de passe du fichier (' + Core.MDP_MIN + ' caractères minimum) : ');
    if (mdp.length < Core.MDP_MIN) {
      console.log('  → Trop court (' + mdp.length + ' caractère' + (mdp.length > 1 ? 's' : '') + '). Recommence.');
      continue;
    }
    const mdp2 = await lireMasque('Retape le même mot de passe pour confirmer : ');
    if (mdp === mdp2) return mdp;
    console.log('  → Les deux ne sont pas identiques. Pas grave, on recommence.');
  }
  throw new Error('Trop d\'essais. Relance la commande quand tu veux : rien n\'a été écrit.');
}

(async () => {
  if (process.argv.includes('--en-clair')) {
    const sortie = path.join(dossier, 'calendriers-depart-secteur7-EN-CLAIR.json');
    fs.writeFileSync(sortie, JSON.stringify(etat, null, 1));
    console.log('Fichier NON chiffré écrit :', sortie, '\n' + resume);
    return;
  }
  console.log('Création du fichier chiffré de ta tournée.');
  console.log('Chaque caractère tapé s\'affiche comme une étoile *. Retour arrière pour corriger.');
  const mdp = await choisirMotDePasse();
  console.log('Chiffrement en cours…');
  const contenu = await Core.chiffrer(JSON.stringify(etat), mdp);
  JSON.parse(await Core.dechiffrer(contenu, mdp)); // vérifie que le fichier se relit bien
  const sortie = path.join(dossier, 'calendriers-depart-secteur7-chiffre.json');
  fs.writeFileSync(sortie, JSON.stringify(contenu));
  console.log('\n✔ Fichier chiffré écrit :', sortie);
  console.log('  ' + resume);
  console.log('  N\'oublie pas de noter ton mot de passe en lieu sûr.');
})().catch(e => { console.error('\nErreur :', e.message); process.exit(1); });
