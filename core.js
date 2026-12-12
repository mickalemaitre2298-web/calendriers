/* =========================================================================
   Cœur de l'appli « Tournée des calendriers »
   - modèle de données (tournées, rues, adresses)
   - données de départ (Cambrai secteur 7, état au 12/12/2026)
   - actions sur une adresse, calculs, texte du récap
   Aucune dépendance au DOM : ce fichier est aussi testé avec Node.
   ========================================================================= */
(function (root) {
  'use strict';

  const VERSION_DONNEES = 1;

  /* ---------- Statuts et catégories ---------------------------------- */

  // Statut enregistré : nv, paye, cb, absent, refus, ailleurs, introuvable, verif
  // Catégorie affichée : on découpe « absent » selon le nombre de croix.
  const CATEGORIES = {
    paye:        { label: 'Payé',              court: 'Payé' },
    cb:          { label: 'Carte à encaisser', court: 'Carte à encaisser' },
    p3:          { label: '3e passage à faire', court: '✕✕ 3e passage' },
    p2:          { label: '2e passage à faire', court: '✕ 2e passage' },
    abs3:        { label: '3 passages faits',  court: '✕✕✕ 3 passages faits' },
    refus:       { label: 'Refus',             court: 'Refus' },
    ailleurs:    { label: 'Pris ailleurs',     court: 'Pris ailleurs' },
    introuvable: { label: 'Introuvable',       court: 'Introuvable' },
    verif:       { label: 'À vérifier',        court: 'À vérifier' },
    nv:          { label: 'Pas encore vu',     court: 'Pas vu' },
  };

  const MODES = {
    liquide: 'Liquide',
    cheque: 'Chèque',
    carte: 'Carte',
  };

  function categorie(a) {
    if (a.statut === 'absent') {
      if (a.croix >= 3) return 'abs3';
      if (a.croix === 2) return 'p3';
      return 'p2';
    }
    return a.statut in CATEGORIES ? a.statut : 'nv';
  }

  const FILTRES = [
    { id: 'repasser', label: 'À repasser', cats: ['cb', 'p3', 'p2', 'verif'] },
    { id: 'cb',       label: 'Carte à encaisser', cats: ['cb'] },
    { id: 'p3',       label: '3e passage', cats: ['p3'] },
    { id: 'p2',       label: '2e passage', cats: ['p2'] },
    { id: 'nv',       label: 'Pas vus',    cats: ['nv'] },
    { id: 'verif',    label: 'À vérifier', cats: ['verif'] },
    { id: 'paye',     label: 'Payés',      cats: ['paye'] },
    { id: 'tout',     label: 'Tout',       cats: null },
  ];

  /* ---------- Outils ------------------------------------------------- */

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function maintenant() {
    return new Date().toISOString();
  }

  // Les montants sont en euros ; on additionne en centimes pour éviter les erreurs d'arrondi.
  function cts(m) {
    return m == null || isNaN(m) ? 0 : Math.round(Number(m) * 100);
  }

  function euros(c) {
    return c / 100;
  }

  const fmtEur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

  // 498,5 -> « 498,50 € »
  function formatEuro(m) {
    return fmtEur.format(m || 0).replace(/ /g, ' ');
  }

  // Montant court pour la liste : 10 -> « 10 € », 13,5 -> « 13,50 € »
  function formatEuroCourt(m) {
    if (m == null) return '';
    if (Number.isInteger(m)) return m + ' €';
    return formatEuro(m);
  }

  // « 13,50 » / « 13.5 » / « 13 € » -> 13.5 ; vide -> null
  function lireMontant(txt) {
    if (txt == null) return null;
    const s = String(txt).replace(/\s|€/g, '').replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    if (!isFinite(n) || n < 0) return NaN;
    return Math.round(n * 100) / 100;
  }

  function estNumero(num) {
    return /^\d/.test(String(num).trim());
  }

  // « Rue de Rome » + « 7 » -> « 7 rue de Rome » ; commerce -> son nom
  function libelle(a, rue) {
    if (!estNumero(a.num)) return a.num;
    const nom = rue ? rue.nom : '';
    return a.num + ' ' + nom.charAt(0).toLowerCase() + nom.slice(1);
  }

  /* ---------- Tri des adresses -------------------------------------- */

  function cleNum(num) {
    const m = String(num).trim().match(/^(\d+)\s*(.*)$/);
    if (!m) return { n: Infinity, suffixe: String(num).toLowerCase() };
    return { n: parseInt(m[1], 10), suffixe: m[2].toLowerCase() };
  }

  // ordre = 'num' (1, 2, 3…) ou 'cote' (impairs puis pairs)
  function comparer(ordre) {
    return function (a, b) {
      const ka = cleNum(a.num), kb = cleNum(b.num);
      if (ka.n === Infinity || kb.n === Infinity) {
        if (ka.n !== kb.n) return ka.n === Infinity ? 1 : -1;
        return ka.suffixe.localeCompare(kb.suffixe, 'fr');
      }
      if (ordre === 'cote') {
        const pa = ka.n % 2, pb = kb.n % 2;
        if (pa !== pb) return pa === 1 ? -1 : 1; // impairs d'abord
      }
      if (ka.n !== kb.n) return ka.n - kb.n;
      return ka.suffixe.localeCompare(kb.suffixe, 'fr');
    };
  }

  /* ---------- Actions sur une adresse ------------------------------- */

  // action : liquide | cheque | carte | cb | absent | refus | ailleurs | introuvable | verif | effacer
  // montant : nombre en euros ou null
  function appliquer(a, action, montant) {
    switch (action) {
      case 'liquide':
      case 'cheque':
      case 'carte': {
        // Payé par carte après un « Repasser pour carte » : on reprend le montant prévu si rien n'est saisi.
        const m = montant != null ? montant : (a.statut === 'cb' ? a.montant : null);
        a.statut = 'paye';
        a.mode = action;
        a.montant = m;
        break;
      }
      case 'cb': {
        const m = montant != null ? montant : (a.statut === 'cb' ? a.montant : null);
        a.statut = 'cb';
        a.mode = null;
        a.montant = m;
        break;
      }
      case 'absent':
        if (a.statut !== 'absent') a.croix = 0;
        a.statut = 'absent';
        a.croix = Math.min(3, (a.croix || 0) + 1);
        a.mode = null;
        a.montant = null;
        break;
      case 'refus':
      case 'ailleurs':
      case 'introuvable':
      case 'verif':
        a.statut = action;
        a.mode = null;
        a.montant = null;
        break;
      case 'effacer':
        a.statut = 'nv';
        a.croix = 0;
        a.mode = null;
        a.montant = null;
        break;
      default:
        throw new Error('Action inconnue : ' + action);
    }
    a.maj = maintenant();
    return a;
  }

  function nouvelleAdresse(rueId, num) {
    return { id: uid(), rue: rueId, num: String(num).trim(), statut: 'nv', croix: 0, montant: null, mode: null, note: '', maj: null };
  }

  /* ---------- Données de départ ------------------------------------- */
  // Elles ne sont pas publiées avec le site : prive/depart.js (non versionné) sert à fabriquer
  // le fichier JSON à importer sur le téléphone (outils/fabriquer-json.js).

  // « 15-23 x » -> [{num:'15', ...}, …]
  function lireCarnet(spec) {
    const sortie = [];
    spec.split(';').map(s => s.trim()).filter(Boolean).forEach(tok => {
      const m = tok.match(/^(\d+)(?:-(\d+)(?:\/(\d+))?)?\s+(xx|x|ok|r|a|i|cb|n|q)(?:\s+([\d.]+))?(?:\s+(chq))?$/);
      if (!m) throw new Error('Notation non comprise : « ' + tok + ' »');
      const de = +m[1], a = m[2] ? +m[2] : de, pas = m[3] ? +m[3] : 1;
      for (let n = de; n <= a; n += pas) {
        const e = { num: String(n), statut: 'nv', croix: 0, montant: null, mode: null };
        switch (m[4]) {
          case 'x': e.statut = 'absent'; e.croix = 1; break;
          case 'xx': e.statut = 'absent'; e.croix = 2; break;
          case 'ok': e.statut = 'paye'; e.mode = m[6] ? 'cheque' : 'liquide'; e.montant = m[5] ? +m[5] : null; break;
          case 'r': e.statut = 'refus'; break;
          case 'a': e.statut = 'ailleurs'; break;
          case 'i': e.statut = 'introuvable'; break;
          case 'cb': e.statut = 'cb'; break;
          case 'n': e.statut = 'nv'; break;
          case 'q': e.statut = 'verif'; break;
        }
        sortie.push(e);
      }
    });
    return sortie;
  }

  function tourneeDepart(d) {
    const t = { id: d.id || uid(), nom: d.nom, creee: d.date || maintenant(), rues: [], adresses: [] };
    const maj = d.date || null;
    (d.rues || []).forEach(([nom, spec]) => {
      const rue = { id: uid(), nom };
      t.rues.push(rue);
      lireCarnet(spec).forEach(e => {
        const a = Object.assign(nouvelleAdresse(rue.id, e.num), e, { maj });
        a.note = (d.notes || {})[nom + '|' + e.num] || '';
        t.adresses.push(a);
      });
    });
    if (d.commerces && d.commerces.length) {
      const com = { id: uid(), nom: 'Commerces' };
      t.rues.push(com);
      d.commerces.forEach(nom => t.adresses.push(nouvelleAdresse(com.id, nom)));
    }
    return t;
  }

  // Premier lancement : données de départ si fournies, sinon une tournée vide.
  function etatInitial(depart) {
    const d = depart || root.DONNEES_DEPART;
    const t = d ? tourneeDepart(d) : creerTournee('Ma tournée', null);
    return {
      v: VERSION_DONNEES,
      active: t.id,
      tournees: [t],
      prefs: { theme: 'auto', ordre: 'num', filtre: 'repasser' },
      derniereSauvegarde: null,
    };
  }

  /* ---------- Gestion des tournées, rues, adresses ------------------ */

  // Nouvelle tournée : vide, ou copie des rues/adresses d'une autre avec statuts remis à zéro.
  function creerTournee(nom, modele) {
    const t = { id: uid(), nom: nom, creee: maintenant(), rues: [], adresses: [] };
    if (modele) {
      const corresp = {};
      modele.rues.forEach(r => {
        const nr = { id: uid(), nom: r.nom };
        corresp[r.id] = nr.id;
        t.rues.push(nr);
      });
      modele.adresses.forEach(a => {
        if (corresp[a.rue]) t.adresses.push(nouvelleAdresse(corresp[a.rue], a.num));
      });
    }
    return t;
  }

  // Liste des numéros à créer : de/à + côté (tous, pairs, impairs), ou texte libre « 12 bis, 14, Boulangerie »
  function numerosAAjouter(de, a, cote, libre) {
    const nums = [];
    if (libre && libre.trim()) {
      libre.split(/[,;\n]/).map(s => s.trim()).filter(Boolean).forEach(s => nums.push(s));
    }
    if (de != null && !isNaN(de)) {
      const fin = a != null && !isNaN(a) ? a : de;
      const lo = Math.min(de, fin), hi = Math.max(de, fin);
      if (hi - lo > 2000) throw new Error('Plage trop grande');
      for (let n = lo; n <= hi; n++) {
        if (cote === 'pairs' && n % 2 !== 0) continue;
        if (cote === 'impairs' && n % 2 !== 1) continue;
        nums.push(String(n));
      }
    }
    return nums;
  }

  // Ajoute les numéros manquants dans une rue ; renvoie le nombre ajouté.
  function ajouterAdresses(t, rueId, nums) {
    const existants = new Set(t.adresses.filter(a => a.rue === rueId).map(a => a.num.toLowerCase()));
    let n = 0;
    nums.forEach(num => {
      const k = String(num).trim();
      if (!k || existants.has(k.toLowerCase())) return;
      existants.add(k.toLowerCase());
      t.adresses.push(nouvelleAdresse(rueId, k));
      n++;
    });
    return n;
  }

  /* ---------- Calculs ----------------------------------------------- */

  function stats(t) {
    const s = {
      nb: t.adresses.length,
      totalCts: 0,
      nbPaye: 0,
      nbMontantConnu: 0,
      modes: { liquide: { n: 0, cts: 0 }, cheque: { n: 0, cts: 0 }, carte: { n: 0, cts: 0 } },
      cbCts: 0,
      cbSansMontant: 0,
      cats: {},
      parRue: [],
    };
    Object.keys(CATEGORIES).forEach(k => { s.cats[k] = 0; });
    const parRue = {};
    t.rues.forEach(r => {
      parRue[r.id] = { rue: r, nb: 0, nbPaye: 0, cts: 0 };
    });
    t.adresses.forEach(a => {
      const c = categorie(a);
      s.cats[c]++;
      const pr = parRue[a.rue];
      if (pr) pr.nb++;
      if (c === 'paye') {
        const m = cts(a.montant);
        s.nbPaye++;
        s.totalCts += m;
        if (a.montant != null) s.nbMontantConnu++;
        const mode = s.modes[a.mode] || s.modes.liquide;
        mode.n++;
        mode.cts += m;
        if (pr) { pr.nbPaye++; pr.cts += m; }
      } else if (c === 'cb') {
        if (a.montant != null) s.cbCts += cts(a.montant);
        else s.cbSansMontant++;
      }
    });
    s.parRue = t.rues.map(r => parRue[r.id]);
    s.total = euros(s.totalCts);
    s.moyenne = s.nbMontantConnu ? euros(Math.round(s.totalCts / s.nbMontantConnu)) : 0;
    s.vus = s.nb - s.cats.nv;
    s.compteFiltres = {};
    FILTRES.forEach(f => {
      s.compteFiltres[f.id] = f.cats ? f.cats.reduce((n, c) => n + s.cats[c], 0) : s.nb;
    });
    return s;
  }

  /* ---------- Texte du récap (à envoyer au centre) ------------------ */

  function texteRecap(t, date) {
    const d = date || new Date();
    const s = stats(t);
    const rues = {};
    t.rues.forEach(r => { rues[r.id] = r; });
    const tri = comparer('num');
    const L = [];
    const jour = d.toLocaleDateString('fr-FR');
    const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    L.push('Tournée des calendriers – ' + t.nom);
    L.push('Récap du ' + jour + ' à ' + heure);
    L.push('');
    L.push('TOTAL ENCAISSÉ : ' + formatEuro(s.total));
    L.push('Calendriers payés : ' + s.nbPaye);
    if (s.nbMontantConnu) {
      L.push('Moyenne : ' + formatEuro(s.moyenne) + ' par calendrier' +
        (s.nbMontantConnu < s.nbPaye ? ' (sur ' + s.nbMontantConnu + ' montants connus)' : ''));
    }
    L.push('');
    L.push('Par mode de paiement :');
    Object.keys(MODES).forEach(k => {
      const m = s.modes[k];
      L.push('- ' + MODES[k] + ' : ' + formatEuro(euros(m.cts)) + ' (' + m.n + ')');
    });

    const cb = t.adresses.filter(a => categorie(a) === 'cb').sort(tri);
    L.push('');
    L.push('Carte à encaisser (' + cb.length + ')' + (s.cbCts ? ' – ' + formatEuro(euros(s.cbCts)) + ' prévus' : '') + ' :');
    if (!cb.length) L.push('- aucune');
    cb.forEach(a => {
      L.push('- ' + libelle(a, rues[a.rue]) + (a.montant != null ? ' (' + formatEuro(a.montant) + ' prévus)' : ''));
    });

    L.push('');
    L.push('3e passage à faire (' + s.cats.p3 + ') :');
    if (!s.cats.p3) L.push('- aucun');
    t.rues.forEach(r => {
      const nums = t.adresses.filter(a => a.rue === r.id && categorie(a) === 'p3').sort(tri).map(a => a.num);
      if (nums.length) {
        if (estNumero(nums[0])) L.push('- ' + r.nom + ' : ' + nums.join(', '));
        else nums.forEach(n => L.push('- ' + n));
      }
    });

    L.push('');
    L.push('Reste à voir : 2e passage ' + s.cats.p2 + ' · pas vus ' + s.cats.nv + ' · à vérifier ' + s.cats.verif);
    L.push('Refus ' + s.cats.refus + ' · pris ailleurs ' + s.cats.ailleurs + ' · introuvables ' + s.cats.introuvable +
      ' · 3 passages faits ' + s.cats.abs3);
    L.push('Adresses vues : ' + s.vus + ' / ' + s.nb);
    return L.join('\n');
  }

  /* ---------- Import : contrôle du fichier -------------------------- */

  function validerImport(obj) {
    if (!obj || typeof obj !== 'object') throw new Error('Fichier vide ou illisible.');
    // Accepte aussi une tournée seule.
    if (Array.isArray(obj.rues) && Array.isArray(obj.adresses)) {
      obj = { v: VERSION_DONNEES, active: obj.id, tournees: [obj], prefs: {}, derniereSauvegarde: null };
    }
    if (!Array.isArray(obj.tournees) || !obj.tournees.length) throw new Error('Aucune tournée dans ce fichier.');
    obj.tournees.forEach(t => {
      if (!t.id || !t.nom || !Array.isArray(t.rues) || !Array.isArray(t.adresses)) {
        throw new Error('Tournée mal formée dans le fichier.');
      }
      t.adresses.forEach(a => {
        if (!a.id || !a.rue || a.num == null) throw new Error('Adresse mal formée dans le fichier.');
        a.croix = a.croix || 0;
        a.note = a.note || '';
        if (!(a.statut in CATEGORIES) && a.statut !== 'absent') a.statut = 'nv';
      });
    });
    if (!obj.tournees.some(t => t.id === obj.active)) obj.active = obj.tournees[0].id;
    obj.prefs = Object.assign({ theme: 'auto', ordre: 'num', filtre: 'repasser' }, obj.prefs || {});
    obj.v = VERSION_DONNEES;
    return obj;
  }

  /* ---------- Chiffrement des sauvegardes -------------------------- */
  // AES-256-GCM, clé dérivée du mot de passe par PBKDF2-SHA256 (600 000 tours).
  // Tout se fait dans le téléphone (WebCrypto) : le mot de passe n'est jamais enregistré ni envoyé.

  const FORMAT_CHIFFRE = 'calendriers-chiffre';
  const ITERATIONS = 600000;
  const MDP_MIN = 8;

  function webcrypto() {
    const c = typeof crypto !== 'undefined' ? crypto : null;
    if (!c || !c.subtle) throw new Error('Chiffrement indisponible : ouvre l\'appli par son adresse https.');
    return c;
  }

  function enB64(buf) {
    const o = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return btoa(s);
  }

  function deB64(s) {
    const bin = atob(s);
    const o = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
    return o;
  }

  async function deriverCle(mdp, sel, iterations, usage) {
    const c = webcrypto();
    const base = await c.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey(
      { name: 'PBKDF2', salt: sel, iterations: iterations, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, [usage]);
  }

  function estChiffre(obj) {
    return !!obj && obj.format === FORMAT_CHIFFRE;
  }

  // texte -> objet JSON à écrire dans le fichier (ne révèle rien du contenu)
  async function chiffrer(texte, mdp) {
    if (!mdp || mdp.length < MDP_MIN) throw new Error('Mot de passe trop court (' + MDP_MIN + ' caractères minimum).');
    const c = webcrypto();
    const sel = c.getRandomValues(new Uint8Array(16));
    const iv = c.getRandomValues(new Uint8Array(12));
    const cle = await deriverCle(mdp, sel, ITERATIONS, 'encrypt');
    const chiffre = await c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, cle, new TextEncoder().encode(texte));
    return {
      format: FORMAT_CHIFFRE, v: 1, algo: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iterations: ITERATIONS,
      sel: enB64(sel), iv: enB64(iv), donnees: enB64(chiffre),
    };
  }

  // objet du fichier -> texte ; erreur si mauvais mot de passe
  async function dechiffrer(obj, mdp) {
    if (!estChiffre(obj)) throw new Error('Ce fichier n\'est pas chiffré.');
    const it = Number(obj.iterations);
    if (!(it >= 100000 && it <= 10000000)) throw new Error('Fichier chiffré mal formé.');
    let sel, iv, donnees;
    try {
      sel = deB64(obj.sel); iv = deB64(obj.iv); donnees = deB64(obj.donnees);
    } catch (e) {
      throw new Error('Fichier chiffré mal formé.');
    }
    const cle = await deriverCle(mdp || '', sel, it, 'decrypt');
    try {
      const clair = await webcrypto().subtle.decrypt({ name: 'AES-GCM', iv: iv }, cle, donnees);
      return new TextDecoder().decode(clair);
    } catch (e) {
      throw new Error('Mot de passe incorrect (ou fichier abîmé).');
    }
  }

  const Core = {
    FORMAT_CHIFFRE, MDP_MIN, estChiffre, chiffrer, dechiffrer,
    VERSION_DONNEES, CATEGORIES, MODES, FILTRES,
    categorie, appliquer, nouvelleAdresse, libelle, estNumero, comparer,
    formatEuro, formatEuroCourt, lireMontant,
    lireCarnet, tourneeDepart, etatInitial, creerTournee, numerosAAjouter, ajouterAdresses,
    stats, texteRecap, validerImport, uid,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof self !== 'undefined' ? self : this);
