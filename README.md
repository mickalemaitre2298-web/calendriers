# Tournée des calendriers 🚒

Petite application web (PWA) pour suivre la tournée des calendriers des sapeurs-pompiers :
statuts par adresse, montants, repassages, récap à envoyer au centre. Elle s'installe sur un téléphone Android
et fonctionne **sans connexion**. Les données restent **uniquement sur le téléphone** (aucun serveur).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | la page de l'appli (avec la règle anti-envoi) |
| `theme-init.js` | applique le thème clair / sombre avant l'affichage |
| `style.css` | thème rouge pompier, mode clair / sombre, gros boutons |
| `core.js` | données, statuts, calculs, texte du récap |
| `app.js` | interface (liste, fenêtre du bas, récap, réglages) |
| `sw.js` | service worker : fonctionnement hors connexion |
| `manifest.webmanifest`, `icons/` | installation sur l'écran d'accueil |
| `outils/` | serveur local, tests, générateur d'icônes et du fichier de départ (non nécessaires au téléphone) |
| `prive/` | **jamais publié** (ignoré par git) : `depart.js` (carnet du 12/12/2026) et le fichier de départ à importer sur le téléphone |

Le site publié ne contient **aucune adresse** : il démarre avec une tournée vide. Les données arrivent sur
le téléphone par un import JSON.

## Essayer sur le PC

```powershell
node outils/serveur.js
```

Puis ouvrir http://localhost:5173. Pour vérifier les totaux et le chiffrement : `node outils/test-core.js`.

## Mettre en ligne gratuitement avec GitHub Pages

1. Créer un compte sur https://github.com (gratuit).
2. Créer un nouveau dépôt : bouton **New repository**, nom `calendriers`, visibilité **Public**
   (GitHub Pages gratuit exige un dépôt public), ne rien cocher d'autre, **Create repository**.
3. Dans ce dossier, sur le PC (remplacer `TON-PSEUDO`) :

   ```powershell
   git remote add origin https://github.com/TON-PSEUDO/calendriers.git
   ```

   ```powershell
   git push -u origin main
   ```

   La première fois, une fenêtre GitHub demande de se connecter : c'est normal.
4. Sur la page du dépôt : **Settings** → **Pages** → *Build and deployment* → Source **Deploy from a branch**,
   Branch **main**, dossier **/ (root)** → **Save**.
5. Attendre 1 à 2 minutes : l'adresse s'affiche en haut de la page Pages,
   du type `https://TON-PSEUDO.github.io/calendriers/`.

### Mettre à jour plus tard

Après une modification :

```powershell
git add -A
```

```powershell
git commit -m "Mise à jour"
```

```powershell
git push
```

Change aussi `VERSION` en haut de `sw.js` (par ex. `calendriers-v1.1.1`) pour que les téléphones reprennent
bien les nouveaux fichiers. La mise à jour s'applique au lancement suivant de l'appli.

> ⚠️ **Dépôt public = fichiers visibles par tous.** Ne jamais publier un fichier de sauvegarde `.json` ni le
> dossier `prive/` : ils contiennent les adresses, montants et refus. Le `.gitignore` les écarte déjà.

## Installer sur le téléphone Android

1. Ouvrir l'adresse `https://TON-PSEUDO.github.io/calendriers/` dans **Chrome**.
2. Menu **⋮** → **Ajouter à l'écran d'accueil** (ou **Installer l'application**) → **Installer**.
3. L'icône rouge « Calendriers » apparaît sur l'écran d'accueil. L'ouvrir **une fois avec du réseau** :
   ensuite elle marche dans la rue, même en mode avion.

### Charger ta tournée du 12/12 (une seule fois)

1. Sur le PC, fabriquer le fichier **chiffré** (le mot de passe est demandé deux fois, rien ne s'affiche
   pendant la frappe) :

   ```powershell
   node outils/fabriquer-json.js
   ```

   Il crée `prive/calendriers-depart-secteur7-chiffre.json`.
2. Mettre ce fichier sur le téléphone : par mail à toi-même (pièce jointe → Télécharger), par Google Drive,
   ou par câble USB dans le dossier *Download*. Chiffré, il ne révèle rien s'il est intercepté.
3. Dans l'appli : **Réglages → Importer un fichier** → choisir le fichier → taper le mot de passe → confirmer.
4. L'en-tête doit afficher **498,50 €, 44 payés, 12 en 3e passage**.
5. Supprimer ensuite le fichier du mail / du Drive, et le fichier non chiffré `prive/calendriers-depart-secteur7.json`
   (il peut être refait avec `node outils/fabriquer-json.js --en-clair` si besoin).

## Ne rien perdre : sauvegarde chiffrée

- **Réglages → Exporter (fichier chiffré)** : choisir un mot de passe (8 caractères minimum, le même à chaque
  fois c'est plus simple), puis le fichier `calendriers-AAAA-MM-JJ-HHhMM-chiffre.json` arrive dans
  *Téléchargements*. À faire chaque soir de tournée.
- Le fichier est chiffré en **AES-256** (clé dérivée du mot de passe, PBKDF2 600 000 tours), directement dans
  le téléphone. **Sans le mot de passe, personne ne peut le lire, toi non plus** : note-le en lieu sûr.
- **Réglages → Importer un fichier** accepte les fichiers chiffrés (mot de passe demandé) et non chiffrés.
  Il remplace toutes les données du téléphone (une copie de l'état précédent est gardée dans le téléphone).
- « Exporter sans chiffrement » existe encore pour dépanner, mais il est déconseillé.
- ⚠️ Effacer les données de Chrome ou désinstaller l'appli efface aussi la tournée : exporter avant.

## Sécurité

- Les données restent **dans le téléphone** (stockage du navigateur) : aucun serveur, aucun compte.
  Verrouille le téléphone par code ou empreinte : c'est la protection principale.
- **Règle anti-envoi** (Content-Security-Policy dans `index.html`) : la page ne peut charger ou contacter que
  son propre site. Toute requête, image ou formulaire vers un autre domaine est bloqué par le navigateur.
  Elle protège contre un script injecté ; elle ne protège pas contre quelqu'un qui modifierait le code
  lui-même, d'où la suite.
- Active la **double authentification** sur ton compte GitHub (et Cloudflare / Netlify si utilisé) :
  personne ne pourra alors modifier l'appli en ligne à ta place.
- Le dossier du projet est dans **OneDrive** : `prive/` y est donc copié. Après l'import sur le téléphone,
  déplace ou supprime `prive/` si tu ne veux pas que ces données soient dans le cloud Microsoft.
- Après la campagne : dernier export chiffré si besoin, puis suppression de la tournée dans l'appli.

## Utilisation rapide

- **Filtres** : À repasser (carte + 3e + 2e passages + à vérifier), Carte à encaisser, 3e passage, 2e passage,
  Pas vus, À vérifier, Payés, Tout. L'appli s'ouvre toujours sur « À repasser ».
- **Toucher une adresse** : saisir le montant (ou 5 / 10 / 15 / 20), puis un bouton de statut.
  Un bandeau **Annuler** permet de rattraper une erreur pendant 7 secondes.
- **Absent (+1 croix)** : 1re fois → 2e passage à faire, 2e fois → 3e passage à faire, 3e fois → « 3 passages faits ».
- **Repasser pour carte** : montant prévu facultatif ; au passage suivant, « Payé carte » reprend ce montant.
- **Ordre** : bouton « Ordre » pour passer de 1, 2, 3… à impairs puis pairs (un trottoir puis l'autre).
- **Récap → Copier le récap** : texte prêt à coller dans un SMS ou un mail pour le centre.
- **Réglages** : plusieurs tournées (autre secteur, autre année : « Reprendre les rues et adresses » remet
  tout à « Pas vu »), ajout de rues et de numéros (plage, pairs / impairs, numéros libres comme « 12 bis »).
