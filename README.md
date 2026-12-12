# Tournée des calendriers 🚒

Petite application web (PWA) pour suivre la tournée des calendriers des sapeurs-pompiers :
statuts par adresse, montants, repassages, récap à envoyer au centre. Elle s'installe sur un téléphone Android
et fonctionne **sans connexion**. Les données restent **uniquement sur le téléphone** (aucun serveur).

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | la page de l'appli |
| `style.css` | thème rouge pompier, mode clair / sombre, gros boutons |
| `core.js` | données, statuts, calculs, texte du récap |
| `app.js` | interface (liste, fenêtre du bas, récap, réglages) |
| `sw.js` | service worker : fonctionnement hors connexion |
| `manifest.webmanifest`, `icons/` | installation sur l'écran d'accueil |
| `outils/` | serveur local, tests, générateur d'icônes et du fichier de départ (non nécessaires au téléphone) |
| `prive/` | **jamais publié** (ignoré par git) : `depart.js` (carnet du 12/12/2026) et `calendriers-depart-secteur7.json`, le fichier à importer sur le téléphone |

Le site publié ne contient **aucune adresse** : il démarre avec une tournée vide. Les données arrivent sur
le téléphone par un import JSON.

## Essayer sur le PC

```powershell
node outils/serveur.js
```

Puis ouvrir http://localhost:5173. Pour vérifier les totaux de départ : `node outils/test-core.js`.
Pour refaire le fichier à importer à partir de `prive/depart.js` : `node outils/fabriquer-json.js`.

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

Change aussi `VERSION` en haut de `sw.js` (par ex. `calendriers-v1.0.1`) pour que les téléphones reprennent
bien les nouveaux fichiers. La mise à jour s'applique au lancement suivant de l'appli.

> ⚠️ **Dépôt public = fichiers visibles par tous.** Ne jamais publier un fichier de sauvegarde `.json` ni le
> dossier `prive/` : ils contiennent les adresses, montants et refus. Le `.gitignore` les écarte déjà.

## Installer sur le téléphone Android

1. Ouvrir l'adresse `https://TON-PSEUDO.github.io/calendriers/` dans **Chrome**.
2. Menu **⋮** → **Ajouter à l'écran d'accueil** (ou **Installer l'application**) → **Installer**.
3. L'icône rouge « Calendriers » apparaît sur l'écran d'accueil. L'ouvrir **une fois avec du réseau** :
   ensuite elle marche dans la rue, même en mode avion.

### Charger ta tournée du 12/12 (une seule fois)

1. Mettre `prive/calendriers-depart-secteur7.json` sur le téléphone : par mail à toi-même (pièce jointe
   → Télécharger), par Google Drive, ou par câble USB dans le dossier *Download*.
2. Dans l'appli : **Réglages → Importer un fichier JSON** → choisir le fichier → confirmer.
3. L'en-tête doit afficher **498,50 €, 44 payés, 12 en 3e passage**.

## Ne rien perdre : sauvegarde

- **Réglages → Exporter** crée un fichier `calendriers-AAAA-MM-JJ-HHhMM.json` dans *Téléchargements*.
  À faire chaque soir de tournée (et l'envoyer par mail à soi-même, par exemple).
- **Réglages → Importer** remplace toutes les données du téléphone par celles du fichier
  (une copie de l'état précédent est gardée dans le téléphone par sécurité).
- ⚠️ Effacer les données de Chrome ou désinstaller l'appli efface aussi la tournée : exporter avant.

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
