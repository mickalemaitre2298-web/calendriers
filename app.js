/* =========================================================================
   Interface de l'appli « Tournée des calendriers »
   ========================================================================= */
(function () {
  'use strict';

  const VERSION_APP = '1.1.0';
  const CLE = 'calendriers-v1';
  const $ = (sel) => document.querySelector(sel);

  /* ---------- Données ---------------------------------------------- */

  let etat = charger();
  etat.prefs.filtre = 'repasser'; // l'appli s'ouvre toujours sur les repassages
  enregistrer();

  function charger() {
    const brut = localStorage.getItem(CLE);
    if (brut) {
      try {
        return Core.validerImport(JSON.parse(brut));
      } catch (e) {
        // On garde une copie de secours plutôt que d'écraser des données illisibles.
        localStorage.setItem(CLE + '-secours-' + Date.now(), brut);
        alert('Les données enregistrées étaient illisibles. Une copie de secours a été gardée et les données de départ ont été rechargées.');
      }
    }
    return Core.etatInitial();
  }

  function enregistrer() {
    try {
      localStorage.setItem(CLE, JSON.stringify(etat));
    } catch (e) {
      alert('Impossible d\'enregistrer sur le téléphone (mémoire pleine ?). Exporte tes données tout de suite.');
    }
  }

  function tournee() {
    return etat.tournees.find(t => t.id === etat.active) || etat.tournees[0];
  }

  function rueParId(t, id) {
    return t.rues.find(r => r.id === id);
  }

  function adresseParId(id) {
    return tournee().adresses.find(a => a.id === id);
  }

  /* ---------- Outils d'affichage ----------------------------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function texteEtiquette(a) {
    const c = Core.categorie(a);
    if (c === 'paye') return 'Payé · ' + (Core.MODES[a.mode] || 'liquide').toLowerCase();
    return Core.CATEGORIES[c].court;
  }

  function htmlEtiquette(a) {
    const c = Core.categorie(a);
    return '<span class="etiquette cat-' + c + '">' + esc(texteEtiquette(a)) + '</span>';
  }

  function htmlMontant(a) {
    const c = Core.categorie(a);
    if (c === 'paye') {
      return a.montant == null
        ? '<span class="montant inconnu">montant ?</span>'
        : '<span class="montant">' + esc(Core.formatEuroCourt(a.montant)) + '</span>';
    }
    if (c === 'cb' && a.montant != null) {
      return '<span class="montant prevu">prévu<br>' + esc(Core.formatEuroCourt(a.montant)) + '</span>';
    }
    return '<span class="montant"></span>';
  }

  function montantPourSaisie(m) {
    return m == null ? '' : String(m).replace('.', ',');
  }

  function dateCourte(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- Rendu général ---------------------------------------- */

  function rendreTout() {
    const t = tournee();
    const s = Core.stats(t);
    rendreEntete(t, s);
    rendreFiltres(s);
    rendreListe(t);
    rendreRecap(t, s);
    rendreReglages();
  }

  function rendreEntete(t, s) {
    $('#nom-tournee').textContent = t.nom;
    $('#k-total').textContent = Core.formatEuro(s.total).replace(/,00(?= €)/, '');
    $('#k-payes').textContent = s.nbPaye;
    $('#k-p3').textContent = s.cats.p3;
    $('#k-p2').textContent = s.cats.p2;
  }

  function rendreFiltres(s) {
    $('#filtres').innerHTML = Core.FILTRES.map(f =>
      '<button type="button" class="filtre" role="tab" data-filtre="' + f.id + '" aria-selected="' + (etat.prefs.filtre === f.id) + '">' +
        '<span class="compte">' + s.compteFiltres[f.id] + '</span><span>' + esc(f.label) + '</span>' +
      '</button>'
    ).join('');
  }

  function rendreListe(t) {
    const filtre = Core.FILTRES.find(f => f.id === etat.prefs.filtre) || Core.FILTRES[0];
    const tri = Core.comparer(etat.prefs.ordre);
    const garde = a => !filtre.cats || filtre.cats.includes(Core.categorie(a));
    let html = '';
    let total = 0;

    t.rues.forEach(rue => {
      const toutes = t.adresses.filter(a => a.rue === rue.id);
      const vues = toutes.filter(garde).sort(tri);
      if (!vues.length) return;
      total += vues.length;
      const encaisse = toutes.reduce((n, a) => n + (Core.categorie(a) === 'paye' ? Math.round((a.montant || 0) * 100) : 0), 0) / 100;
      // Une section par rue : le nom de rue reste collé en haut seulement pendant qu'on parcourt cette rue.
      html += '<section class="groupe-rue"><h2 class="rue"><span>' + esc(rue.nom) + '</span><small>' + vues.length + ' adr.' +
        (encaisse ? ' · ' + esc(Core.formatEuroCourt(encaisse)) : '') + '</small></h2>';
      vues.forEach(a => {
        const c = Core.categorie(a);
        const commerce = !Core.estNumero(a.num);
        html += '<button type="button" class="adresse cat-' + c + (commerce ? ' commerce' : '') + '" data-id="' + a.id + '">' +
          (commerce ? '' : '<span class="num">' + esc(a.num) + '</span>') +
          '<span class="milieu">' +
            (commerce ? '<span class="num long">' + esc(a.num) + '</span>' : '') +
            htmlEtiquette(a) +
            (a.note ? '<span class="note-apercu">📝 ' + esc(a.note) + '</span>' : '') +
          '</span>' +
          htmlMontant(a) +
        '</button>';
      });
      html += '</section>';
    });

    if (!t.adresses.length) {
      html = '<div class="vide"><strong>🏘️</strong>Aucune adresse dans cette tournée.<br>' +
        'Va dans « Réglages » pour ajouter des rues, ou importer ta sauvegarde (fichier JSON).</div>';
    } else if (!total) {
      html = '<div class="vide"><strong>👍</strong>Rien à afficher dans « ' + esc(filtre.label) + ' ».</div>';
    }
    $('#liste').innerHTML = html;
    $('#info-liste').textContent = total + (total > 1 ? ' adresses' : ' adresse');
    $('#btn-ordre').textContent = etat.prefs.ordre === 'cote' ? 'Ordre : impairs puis pairs' : 'Ordre : 1, 2, 3…';
  }

  /* ---------- Récap ------------------------------------------------ */

  function rendreRecap(t, s) {
    const cb = Core.formatEuro(s.cbCts / 100);
    $('#recap-cartes').innerHTML =
      carte('grande', Core.formatEuro(s.total), 'total encaissé') +
      carte('', s.nbPaye, 'calendriers payés') +
      carte('', s.nbMontantConnu ? Core.formatEuro(s.moyenne) : '–',
        'moyenne par calendrier' + (s.nbMontantConnu < s.nbPaye ? ' (sur ' + s.nbMontantConnu + ' montants connus)' : '')) +
      carte('', s.cats.cb ? cb : '0 €',
        'reste à encaisser par carte · ' + s.cats.cb + ' adr.' + (s.cbSansMontant ? ' (' + s.cbSansMontant + ' sans montant prévu)' : '')) +
      carte('', s.vus + ' / ' + s.nb, 'adresses vues');

    const maxMode = Math.max(1, ...Object.values(s.modes).map(m => m.cts));
    $('#recap-modes').innerHTML = Object.keys(Core.MODES).map(k => {
      const m = s.modes[k];
      return barre(Core.MODES[k], m.n + ' calendrier' + (m.n > 1 ? 's' : ''), Core.formatEuro(m.cts / 100), m.cts / maxMode, 'mode-' + k);
    }).join('');

    const maxRue = Math.max(1, ...s.parRue.map(r => r.cts));
    $('#recap-rues').innerHTML = s.parRue.length ? s.parRue.map(r =>
      barre(r.rue.nom, r.nbPaye + ' payé' + (r.nbPaye > 1 ? 's' : '') + ' / ' + r.nb, Core.formatEuro(r.cts / 100), r.cts / maxRue, '')
    ).join('') : '<p class="aide">Aucune rue.</p>';

    const compteurs = [
      ['Refus', s.cats.refus], ['Introuvables', s.cats.introuvable],
      ['Pris ailleurs', s.cats.ailleurs], ['À vérifier', s.cats.verif],
      ['3e passage à faire', s.cats.p3], ['2e passage à faire', s.cats.p2],
      ['3 passages faits', s.cats.abs3], ['Pas encore vus', s.cats.nv],
    ];
    $('#recap-compteurs').innerHTML = compteurs.map(([l, n]) =>
      '<div class="compteur"><span>' + l + '</span><b>' + n + '</b></div>').join('');

    poserLargeurs($('#vue-recap'));
    $('#recap-texte').textContent = Core.texteRecap(t);
  }

  function carte(classe, val, lib) {
    return '<div class="carte-recap ' + classe + '"><span class="val">' + esc(val) + '</span><span class="lib">' + esc(lib) + '</span></div>';
  }

  function barre(titre, detail, valeur, ratio, classe) {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    return '<div class="barre-ligne"><div class="barre-tete"><span>' + esc(titre) + ' <small>' + esc(detail) + '</small></span>' +
      '<span class="droite">' + esc(valeur) + '</span></div>' +
      '<div class="barre ' + classe + '"><span data-pct="' + pct.toFixed(1) + '"></span></div></div>';
  }

  // Largeur des barres posée en JS : la règle anti-envoi interdit les styles écrits dans le HTML.
  function poserLargeurs(conteneur) {
    conteneur.querySelectorAll('[data-pct]').forEach(el => { el.style.width = el.dataset.pct + '%'; });
  }

  /* ---------- Réglages --------------------------------------------- */

  function rendreReglages() {
    const t = tournee();
    $('#liste-tournees').innerHTML = etat.tournees.map(x => {
      const s = Core.stats(x);
      return '<div class="tournee-ligne' + (x.id === t.id ? ' active' : '') + '">' +
        '<button type="button" class="choisir" data-tournee="' + x.id + '">' + (x.id === t.id ? '✔ ' : '') + esc(x.nom) +
          '<small>' + s.nb + ' adresses · ' + esc(Core.formatEuro(s.total)) + '</small></button>' +
        '<button type="button" class="mini" data-renommer-tournee="' + x.id + '" aria-label="Renommer">✏️</button>' +
        (etat.tournees.length > 1 ? '<button type="button" class="mini" data-supprimer-tournee="' + x.id + '" aria-label="Supprimer">🗑️</button>' : '') +
      '</div>';
    }).join('');

    const sel = $('#na-rue');
    const garde = sel.value;
    sel.innerHTML = t.rues.map(r => '<option value="' + r.id + '">' + esc(r.nom) + '</option>').join('');
    if (t.rues.some(r => r.id === garde)) sel.value = garde;

    $('#liste-rues').innerHTML = t.rues.map((r, i) => {
      const n = t.adresses.filter(a => a.rue === r.id).length;
      return '<div class="rue-ligne"><span class="nom">' + esc(r.nom) + ' <small>(' + n + ')</small></span>' +
        (i > 0 ? '<button type="button" class="mini" data-monter-rue="' + r.id + '" aria-label="Monter">↑</button>' : '') +
        '<button type="button" class="mini" data-renommer-rue="' + r.id + '" aria-label="Renommer">✏️</button>' +
        '<button type="button" class="mini" data-supprimer-rue="' + r.id + '" aria-label="Supprimer">🗑️</button></div>';
    }).join('') || '<p class="aide">Aucune rue pour l\'instant.</p>';

    const d = etat.derniereSauvegarde;
    $('#info-sauvegarde').textContent = d
      ? 'Dernier export : le ' + dateCourte(d) + '.'
      : 'Aucun export pour l\'instant. Exporte un fichier pour ne rien perdre si tu changes de téléphone.';

    document.querySelectorAll('input[name="theme"]').forEach(r => { r.checked = r.value === etat.prefs.theme; });
    $('#version-app').textContent = VERSION_APP;
  }

  /* ---------- Fenêtre du bas --------------------------------------- */

  let idOuvert = null;
  let minuteurNote = null;

  function ouvrirFeuille(id) {
    const a = adresseParId(id);
    if (!a) return;
    const t = tournee();
    idOuvert = id;
    $('#f-titre').textContent = Core.libelle(a, rueParId(t, a.rue));
    let detail = htmlEtiquette(a);
    if (a.statut === 'absent') detail += ' <span class="aide">' + a.croix + ' passage' + (a.croix > 1 ? 's' : '') + ' sans réponse</span>';
    if (a.maj) detail += '<div class="aide">Modifié le ' + esc(dateCourte(a.maj)) + '</div>';
    $('#f-statut').innerHTML = detail;
    $('#f-montant').value = montantPourSaisie(a.montant);
    $('#f-note').value = a.note || '';
    const courant = a.statut === 'paye' ? a.mode : a.statut;
    document.querySelectorAll('#feuille .act').forEach(b => b.classList.toggle('courant', b.dataset.action === courant));
    $('#voile').hidden = false;
    $('#feuille').hidden = false;
    $('#feuille').scrollTop = 0;
    history.pushState({ feuille: true }, '');
  }

  function fermerFeuille(depuisRetour) {
    if (idOuvert == null) return;
    sauverNote();
    idOuvert = null;
    $('#feuille').hidden = true;
    $('#voile').hidden = true;
    document.activeElement && document.activeElement.blur();
    if (!depuisRetour) history.back();
    rendreTout();
  }

  // Bouton « retour » d'Android : ferme la fenêtre au lieu de quitter l'appli.
  window.addEventListener('popstate', () => {
    if (idOuvert != null) fermerFeuille(true);
  });

  function sauverNote() {
    clearTimeout(minuteurNote);
    if (idOuvert == null) return;
    const a = adresseParId(idOuvert);
    const note = $('#f-note').value.trim();
    if (a && (a.note || '') !== note) {
      a.note = note;
      enregistrer();
    }
  }

  function agir(action) {
    const a = adresseParId(idOuvert);
    if (!a) return;
    const avecMontant = ['liquide', 'cheque', 'carte', 'cb'].includes(action);
    const m = Core.lireMontant($('#f-montant').value);
    if (avecMontant && Number.isNaN(m)) {
      toast('Montant non valide : tape par exemple 10 ou 13,50');
      $('#f-montant').focus();
      return;
    }
    sauverNote();
    const avant = Object.assign({}, a);
    Core.appliquer(a, action, avecMontant ? m : null);
    enregistrer();
    const nom = Core.libelle(a, rueParId(tournee(), a.rue));
    let msg = nom + ' : ' + texteEtiquette(a);
    if (a.statut === 'paye') msg += a.montant != null ? ' ' + Core.formatEuroCourt(a.montant) : ' (montant non saisi)';
    if (a.statut === 'cb' && a.montant != null) msg += ' (' + Core.formatEuroCourt(a.montant) + ' prévus)';
    fermerFeuille();
    toast(msg, () => {
      Object.assign(a, avant);
      enregistrer();
      rendreTout();
    });
  }

  function supprimerAdresse() {
    const t = tournee();
    const a = adresseParId(idOuvert);
    if (!a) return;
    const nom = Core.libelle(a, rueParId(t, a.rue));
    if (!confirm('Supprimer l\'adresse « ' + nom + ' » de la tournée ?')) return;
    const index = t.adresses.indexOf(a);
    t.adresses.splice(index, 1);
    enregistrer();
    fermerFeuille();
    toast(nom + ' supprimée', () => {
      t.adresses.splice(index, 0, a);
      enregistrer();
      rendreTout();
    });
  }

  /* ---------- Toast avec « Annuler » ------------------------------- */

  let minuteurToast = null;
  let annuler = null;

  function toast(texte, surAnnulation) {
    clearTimeout(minuteurToast);
    annuler = surAnnulation || null;
    $('#toast-texte').textContent = texte;
    $('#toast-annuler').hidden = !annuler;
    $('#toast').hidden = false;
    minuteurToast = setTimeout(() => { $('#toast').hidden = true; annuler = null; }, annuler ? 7000 : 3500);
  }

  $('#toast-annuler').addEventListener('click', () => {
    const f = annuler;
    annuler = null;
    $('#toast').hidden = true;
    clearTimeout(minuteurToast);
    if (f) { f(); toast('Action annulée'); }
  });

  /* ---------- Navigation ------------------------------------------- */

  const scrollVues = {};
  let vueActive = 'vue-liste';

  function afficherVue(id) {
    if (id === vueActive) { window.scrollTo(0, 0); return; }
    scrollVues[vueActive] = window.scrollY;
    document.querySelectorAll('.vue').forEach(v => { v.hidden = v.id !== id; });
    document.querySelectorAll('.onglet').forEach(o => o.classList.toggle('actif', o.dataset.vue === id));
    vueActive = id;
    window.scrollTo(0, scrollVues[id] || 0);
  }

  document.querySelectorAll('.onglet').forEach(o => o.addEventListener('click', () => afficherVue(o.dataset.vue)));

  $('#btn-tournee').addEventListener('click', () => {
    afficherVue('vue-reglages');
    $('#titre-tournees').scrollIntoView();
    window.scrollBy(0, -parseInt(getComputedStyle(document.documentElement).getPropertyValue('--h-entete'), 10) - 10);
  });

  /* ---------- Thème ------------------------------------------------ */

  const ICONES_THEME = { auto: '◐', clair: '☀️', sombre: '🌙' };
  const sombreSysteme = window.matchMedia('(prefers-color-scheme: dark)');

  function appliquerTheme() {
    const th = etat.prefs.theme;
    if (th === 'clair' || th === 'sombre') document.documentElement.dataset.theme = th;
    else delete document.documentElement.dataset.theme;
    const sombre = th === 'sombre' || (th === 'auto' && sombreSysteme.matches);
    document.querySelector('meta[name="theme-color"]').content = sombre ? '#7d0a1c' : '#c8102e';
    $('#icone-theme').textContent = ICONES_THEME[th] || '◐';
  }

  function changerTheme(th) {
    etat.prefs.theme = th;
    enregistrer();
    appliquerTheme();
    rendreReglages();
  }

  sombreSysteme.addEventListener && sombreSysteme.addEventListener('change', appliquerTheme);

  $('#btn-theme').addEventListener('click', () => {
    const ordre = ['auto', 'clair', 'sombre'];
    const suivant = ordre[(ordre.indexOf(etat.prefs.theme) + 1) % ordre.length];
    changerTheme(suivant);
    toast('Thème : ' + { auto: 'automatique', clair: 'clair (plein soleil)', sombre: 'sombre' }[suivant]);
  });

  document.querySelectorAll('input[name="theme"]').forEach(r =>
    r.addEventListener('change', () => r.checked && changerTheme(r.value)));

  /* ---------- Événements : liste ----------------------------------- */

  $('#filtres').addEventListener('click', e => {
    const b = e.target.closest('[data-filtre]');
    if (!b) return;
    etat.prefs.filtre = b.dataset.filtre;
    enregistrer();
    rendreTout();
    window.scrollTo(0, 0);
  });

  $('#liste').addEventListener('click', e => {
    const b = e.target.closest('.adresse');
    if (b) ouvrirFeuille(b.dataset.id);
  });

  $('#btn-ordre').addEventListener('click', () => {
    etat.prefs.ordre = etat.prefs.ordre === 'cote' ? 'num' : 'cote';
    enregistrer();
    rendreListe(tournee());
  });

  /* ---------- Événements : fenêtre du bas -------------------------- */

  $('#voile').addEventListener('click', () => fermerFeuille());
  $('#f-fermer').addEventListener('click', () => fermerFeuille());
  $('#f-supprimer').addEventListener('click', supprimerAdresse);
  document.querySelectorAll('#feuille .act').forEach(b => b.addEventListener('click', () => agir(b.dataset.action)));
  $('#f-rapides').addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (b) $('#f-montant').value = b.dataset.m;
  });
  $('#f-note').addEventListener('input', () => {
    clearTimeout(minuteurNote);
    minuteurNote = setTimeout(sauverNote, 600);
  });
  $('#f-montant').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.blur();
  });

  /* ---------- Événements : récap ----------------------------------- */

  function copier(texte) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(texte).catch(() => copierAncien(texte));
    }
    return Promise.resolve(copierAncien(texte));
  }

  function copierAncien(texte) {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(zone);
    if (!ok) throw new Error('copie impossible');
  }

  $('#btn-copier').addEventListener('click', () => {
    const texte = Core.texteRecap(tournee());
    copier(texte)
      .then(() => toast('Récap copié ✔ Colle-le dans un SMS ou un mail.'))
      .catch(() => {
        $('.apercu').open = true;
        toast('Copie impossible : sélectionne le texte affiché à la main.');
      });
  });

  if (navigator.share) {
    $('#btn-partager').hidden = false;
    $('#btn-partager').addEventListener('click', () => {
      navigator.share({ title: 'Récap calendriers', text: Core.texteRecap(tournee()) }).catch(() => {});
    });
  }

  /* ---------- Événements : réglages -------------------------------- */

  $('#liste-tournees').addEventListener('click', e => {
    const choisir = e.target.closest('[data-tournee]');
    const renommer = e.target.closest('[data-renommer-tournee]');
    const suppr = e.target.closest('[data-supprimer-tournee]');
    if (choisir) {
      etat.active = choisir.dataset.tournee;
      etat.prefs.filtre = 'repasser';
      enregistrer();
      rendreTout();
      toast('Tournée « ' + tournee().nom + ' » ouverte');
    } else if (renommer) {
      const t = etat.tournees.find(x => x.id === renommer.dataset.renommerTournee);
      const nom = prompt('Nouveau nom de la tournée :', t.nom);
      if (nom && nom.trim()) { t.nom = nom.trim(); enregistrer(); rendreTout(); }
    } else if (suppr) {
      const t = etat.tournees.find(x => x.id === suppr.dataset.supprimerTournee);
      if (!confirm('Supprimer définitivement la tournée « ' + t.nom + ' » et toutes ses adresses ?\n\nConseil : exporte d\'abord un fichier JSON.')) return;
      etat.tournees = etat.tournees.filter(x => x !== t);
      if (etat.active === t.id) etat.active = etat.tournees[0].id;
      enregistrer();
      rendreTout();
      toast('Tournée supprimée');
    }
  });

  $('#form-tournee').addEventListener('submit', e => {
    e.preventDefault();
    const nom = $('#nt-nom').value.trim();
    if (!nom) return;
    const t = Core.creerTournee(nom, $('#nt-copier').checked ? tournee() : null);
    etat.tournees.push(t);
    etat.active = t.id;
    etat.prefs.filtre = 'tout';
    enregistrer();
    $('#nt-nom').value = '';
    rendreTout();
    toast('Tournée « ' + nom + ' » créée (' + t.adresses.length + ' adresses)');
  });

  $('#form-rue').addEventListener('submit', e => {
    e.preventDefault();
    const nom = $('#nr-nom').value.trim();
    if (!nom) return;
    const t = tournee();
    if (t.rues.some(r => r.nom.toLowerCase() === nom.toLowerCase())) {
      toast('Cette rue existe déjà.');
      return;
    }
    const rue = { id: Core.uid(), nom };
    t.rues.push(rue);
    enregistrer();
    $('#nr-nom').value = '';
    rendreTout();
    $('#na-rue').value = rue.id;
    toast('Rue ajoutée. Ajoute maintenant ses numéros juste en dessous.');
    $('#na-de').focus();
  });

  $('#form-adresses').addEventListener('submit', e => {
    e.preventDefault();
    const t = tournee();
    const rueId = $('#na-rue').value;
    if (!rueId) { toast('Ajoute d\'abord une rue.'); return; }
    const de = $('#na-de').value === '' ? null : parseInt($('#na-de').value, 10);
    const a = $('#na-a').value === '' ? null : parseInt($('#na-a').value, 10);
    const cote = document.querySelector('input[name="na-cote"]:checked').value;
    let nums;
    try {
      nums = Core.numerosAAjouter(de, a, cote, $('#na-libre').value);
    } catch (err) {
      toast('Plage de numéros trop grande.');
      return;
    }
    if (!nums.length) { toast('Indique des numéros (du… au…) ou des numéros libres.'); return; }
    const n = Core.ajouterAdresses(t, rueId, nums);
    enregistrer();
    $('#na-de').value = '';
    $('#na-a').value = '';
    $('#na-libre').value = '';
    rendreTout();
    const rue = rueParId(t, rueId);
    toast(n + ' adresse' + (n > 1 ? 's ajoutées' : ' ajoutée') + ' dans ' + rue.nom + (n < nums.length ? ' (les autres existaient déjà)' : ''));
  });

  $('#liste-rues').addEventListener('click', e => {
    const t = tournee();
    const monter = e.target.closest('[data-monter-rue]');
    const renommer = e.target.closest('[data-renommer-rue]');
    const suppr = e.target.closest('[data-supprimer-rue]');
    if (monter) {
      const i = t.rues.findIndex(r => r.id === monter.dataset.monterRue);
      if (i > 0) [t.rues[i - 1], t.rues[i]] = [t.rues[i], t.rues[i - 1]];
      enregistrer();
      rendreTout();
    } else if (renommer) {
      const r = rueParId(t, renommer.dataset.renommerRue);
      const nom = prompt('Nouveau nom de la rue :', r.nom);
      if (nom && nom.trim()) { r.nom = nom.trim(); enregistrer(); rendreTout(); }
    } else if (suppr) {
      const r = rueParId(t, suppr.dataset.supprimerRue);
      const n = t.adresses.filter(a => a.rue === r.id).length;
      if (!confirm('Supprimer « ' + r.nom + ' » et ses ' + n + ' adresses ?')) return;
      t.rues = t.rues.filter(x => x !== r);
      t.adresses = t.adresses.filter(a => a.rue !== r.id);
      enregistrer();
      rendreTout();
      toast('Rue supprimée');
    }
  });

  /* ---------- Export / import -------------------------------------- */

  function nomFichier(suffixe) {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return 'calendriers-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      '-' + pad(d.getHours()) + 'h' + pad(d.getMinutes()) + suffixe + '.json';
  }

  function telecharger(nom, texte) {
    const blob = new Blob([texte], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = nom;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    etat.derniereSauvegarde = new Date().toISOString();
    enregistrer();
    rendreReglages();
  }

  $('#ex-voir').addEventListener('change', e => {
    const type = e.target.checked ? 'text' : 'password';
    $('#ex-mdp').type = type;
    $('#ex-mdp2').type = type;
  });

  $('#form-export').addEventListener('submit', async e => {
    e.preventDefault();
    const mdp = $('#ex-mdp').value;
    if (mdp.length < Core.MDP_MIN) { toast('Mot de passe trop court : ' + Core.MDP_MIN + ' caractères minimum.'); return; }
    if (mdp !== $('#ex-mdp2').value) { toast('Les deux mots de passe ne sont pas identiques.'); $('#ex-mdp2').focus(); return; }
    const bouton = $('#btn-exporter');
    bouton.disabled = true;
    bouton.textContent = '⏳ Chiffrement…';
    try {
      const contenu = await Core.chiffrer(JSON.stringify(etat), mdp);
      const nom = nomFichier('-chiffre');
      telecharger(nom, JSON.stringify(contenu));
      $('#ex-mdp').value = '';
      $('#ex-mdp2').value = '';
      toast('🔒 Fichier chiffré « ' + nom + ' » enregistré dans Téléchargements');
    } catch (err) {
      alert('Export impossible.\n' + err.message);
    } finally {
      bouton.disabled = false;
      bouton.textContent = '🔒 Exporter (fichier chiffré)';
    }
  });

  $('#btn-exporter-clair').addEventListener('click', () => {
    if (!confirm('Exporter SANS chiffrement ?\n\nToute personne qui obtient ce fichier pourra lire les adresses, montants et refus. ' +
      'Préfère l\'export chiffré.')) return;
    const nom = nomFichier('-EN-CLAIR');
    telecharger(nom, JSON.stringify(etat, null, 1));
    toast('Fichier non chiffré « ' + nom + ' » enregistré. Supprime-le dès que possible.');
  });

  $('#btn-importer').addEventListener('click', () => $('#fichier-import').click());

  $('#fichier-import').addEventListener('change', e => {
    const fichier = e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    const lecteur = new FileReader();
    lecteur.onload = () => {
      let brut;
      try {
        brut = JSON.parse(lecteur.result);
      } catch (err) {
        alert('Ce fichier ne peut pas être importé : ce n\'est pas une sauvegarde de l\'appli.');
        return;
      }
      if (Core.estChiffre(brut)) demanderMotDePasse(brut, fichier.name);
      else importerDonnees(brut);
    };
    lecteur.readAsText(fichier);
  });

  // Contrôle le contenu, demande confirmation, puis remplace les données du téléphone.
  function importerDonnees(brut) {
    let obj;
    try {
      obj = Core.validerImport(brut);
    } catch (err) {
      alert('Ce fichier ne peut pas être importé.\n' + err.message);
      return;
    }
    const nbAdr = obj.tournees.reduce((n, t) => n + t.adresses.length, 0);
    if (!confirm('Remplacer toutes les données du téléphone par celles du fichier ?\n\n' +
      obj.tournees.length + ' tournée(s), ' + nbAdr + ' adresses.')) return;
    localStorage.setItem(CLE + '-avant-import', JSON.stringify(etat));
    obj.prefs.theme = etat.prefs.theme;
    obj.prefs.filtre = 'repasser';
    etat = obj;
    enregistrer();
    appliquerTheme();
    rendreTout();
    toast('Import réussi ✔');
  }

  let fichierChiffre = null;

  function demanderMotDePasse(brut, nom) {
    fichierChiffre = brut;
    $('#dlg-fichier').textContent = nom;
    $('#im-mdp').value = '';
    $('#dlg-erreur').hidden = true;
    $('#dlg-mdp').showModal();
    $('#im-mdp').focus();
  }

  $('#dlg-annuler').addEventListener('click', () => {
    fichierChiffre = null;
    $('#dlg-mdp').close();
  });

  $('#form-dechiffrer').addEventListener('submit', async e => {
    e.preventDefault();
    if (!fichierChiffre) return;
    const ok = $('#dlg-ok');
    ok.disabled = true;
    ok.textContent = '⏳';
    try {
      const texte = await Core.dechiffrer(fichierChiffre, $('#im-mdp').value);
      fichierChiffre = null;
      $('#im-mdp').value = '';
      $('#dlg-mdp').close();
      importerDonnees(JSON.parse(texte));
    } catch (err) {
      $('#dlg-erreur').textContent = err.message;
      $('#dlg-erreur').hidden = false;
      $('#im-mdp').select();
    } finally {
      ok.disabled = false;
      ok.textContent = 'Ouvrir';
    }
  });

  /* ---------- Démarrage -------------------------------------------- */

  // Hauteur de l'en-tête, pour que les noms de rue restent collés juste dessous.
  const entete = document.querySelector('.entete');
  const majHauteur = () => document.documentElement.style.setProperty('--h-entete', entete.offsetHeight + 'px');
  if (window.ResizeObserver) new ResizeObserver(majHauteur).observe(entete);
  majHauteur();

  appliquerTheme();
  rendreTout();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker non installé', err));
    });
  }
  // Demande au téléphone de ne pas effacer les données en cas de manque de place.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
