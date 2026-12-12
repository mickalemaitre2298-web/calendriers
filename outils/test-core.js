// Vérifie les données de départ et les calculs : node outils/test-core.js
const assert = require('assert');
const Core = require('../core.js');

const etat = Core.etatInitial(require("../prive/depart.js"));
assert.strictEqual(Core.etatInitial().tournees[0].adresses.length, 0, 'sans depart.js : tournée vide');
const t = etat.tournees[0];
const s = Core.stats(t);

const commerces = t.rues.find(r => r.nom === 'Commerces');
const nbCommerces = t.adresses.filter(a => a.rue === commerces.id).length;

assert.strictEqual(s.nb - nbCommerces, 176, 'logements');
assert.strictEqual(nbCommerces, 2, 'commerces');
assert.strictEqual(s.nbPaye, 44, 'payés');
assert.strictEqual(s.totalCts, 49850, 'total encaissé');
assert.strictEqual(s.modes.liquide.cts, 41850, 'liquide');
assert.strictEqual(s.modes.cheque.cts, 8000, 'chèques');
assert.strictEqual(s.cats.p3, 12, '3e passages');
assert.strictEqual(s.cats.cb, 1, 'carte à encaisser');
assert.strictEqual(s.cats.verif, 1, 'à vérifier');

// Actions
const a = Core.nouvelleAdresse('r', '12');
Core.appliquer(a, 'absent'); assert.strictEqual(Core.categorie(a), 'p2');
Core.appliquer(a, 'absent'); assert.strictEqual(Core.categorie(a), 'p3');
Core.appliquer(a, 'absent'); assert.strictEqual(Core.categorie(a), 'abs3');
Core.appliquer(a, 'absent'); assert.strictEqual(a.croix, 3);
Core.appliquer(a, 'cb', 15); assert.strictEqual(a.montant, 15);
Core.appliquer(a, 'carte', null); assert.strictEqual(a.montant, 15); assert.strictEqual(a.mode, 'carte');
Core.appliquer(a, 'effacer'); assert.strictEqual(Core.categorie(a), 'nv');

// Tri côté de rue
const nums = ['4', '1', '2', '3', '12 bis', 'Boulangerie'].map(n => Core.nouvelleAdresse('r', n));
assert.deepStrictEqual(nums.slice().sort(Core.comparer('cote')).map(x => x.num), ['1', '3', '2', '4', '12 bis', 'Boulangerie']);
assert.deepStrictEqual(nums.slice().sort(Core.comparer('num')).map(x => x.num), ['1', '2', '3', '4', '12 bis', 'Boulangerie']);

assert.deepStrictEqual(Core.numerosAAjouter(1, 9, 'impairs', ''), ['1', '3', '5', '7', '9']);
assert.strictEqual(Core.lireMontant('13,50 €'), 13.5);

// Copie pour l'année suivante
const t2 = Core.creerTournee('2027', t);
assert.strictEqual(t2.adresses.length, t.adresses.length);
assert.strictEqual(Core.stats(t2).cats.nv, t.adresses.length);

// Import / export
const relu = Core.validerImport(JSON.parse(JSON.stringify(etat)));
assert.strictEqual(Core.stats(relu.tournees[0]).totalCts, 49850);

console.log('Moyenne :', Core.formatEuro(s.moyenne), '| 2e passages :', s.cats.p2, '| pas vus :', s.cats.nv);
console.log('\n' + Core.texteRecap(t, new Date('2026-12-12T15:00:00')));

// Chiffrement des sauvegardes
(async () => {
  const texte = JSON.stringify(etat);
  const fichier = await Core.chiffrer(texte, 'mot-de-passe-test');
  assert.ok(Core.estChiffre(fichier));
  assert.ok(!JSON.stringify(fichier).includes('Lisbonne'), 'aucune adresse lisible dans le fichier chiffré');
  assert.strictEqual(await Core.dechiffrer(fichier, 'mot-de-passe-test'), texte);
  await assert.rejects(Core.dechiffrer(fichier, 'mauvais-mot-de-passe'), /incorrect/);
  await assert.rejects(Core.chiffrer(texte, 'court'), /trop court/);
  const abime = Object.assign({}, fichier, { donnees: fichier.donnees.slice(0, -8) + 'AAAAAAAA' });
  await assert.rejects(Core.dechiffrer(abime, 'mot-de-passe-test'), /incorrect|abîmé/);
  console.log('\nTous les tests passent.');
})().catch(e => { console.error(e); process.exit(1); });
