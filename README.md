# ModSight Desktop

Overlay de modération pour le plugin Vencord [ModSight](https://github.com/Delta-001/ModSight).

L'app reste au premier plan sous forme de **pastille discrète**. Glisse depuis Discord un message, un avatar ou un membre de la liste sur la pastille : elle s'ouvre en grand avec :

- la **fiche du membre** : âge du compte, arrivée, rôles, vocal, surveillance, récidive ;
- la **préparation de sanction** : motif, palier ★ prévu, durée, raison, preuves, capture automatique, aperçu de la commande et du rapport. **Insérer dans Discord** met Discord au premier plan, ouvre le salon de sanction et y colle la commande ; tu vérifies puis tu appuies sur Entrée ;
- l'**historique** de ses sanctions, avec validation ou refus ;
- ses **preuves**, avec le contexte et les fichiers ;
- **💬 Messages** : ouvre la Mod View de Discord sur l'historique de ses messages.

Tu peux aussi coller un ID, une mention ou un lien de message dans la recherche du panneau.

## Fonctionnement et sécurité

L'app n'a ni ton compte ni ton jeton Discord, et ne parle jamais à l'API Discord. Toutes les infos viennent du plugin ModSight, par un pont local :

- le plugin ouvre un petit serveur sur `127.0.0.1` (port aléatoire), protégé par un jeton aléatoire ;
- port et jeton sont écrits dans le dossier de données de l'utilisateur (`~/Library/Application Support/ModSight/bridge.json` sur Mac, `%APPDATA%\ModSight\bridge.json` sur Windows), que l'app relit ;
- les requêtes venant d'une page web sont refusées ;
- les données ne quittent pas ton ordinateur (seuls les avatars sont chargés depuis `cdn.discordapp.com`).

## Installation

1. Dans Discord : Réglages → Vencord → Plugins → ModSight → active **Pont local pour l'app ModSight Desktop**. Le plugin ModSight doit être à jour.
2. Installe l'app (voir ci-dessous) et lance-la : la pastille 👁 apparaît, avec un anneau **vert** quand elle est reliée à Discord.

### Depuis les sources

Il faut Node.js 22 ou plus et pnpm.

```bash
git clone https://github.com/Delta-001/ModSight-Desktop
cd ModSight-Desktop
pnpm install
pnpm dev
```

### Créer l'installateur

- Mac : `pnpm dist:mac` → `dist/ModSight Desktop-<version>-arm64.dmg` (et x64). L'app n'est pas signée : au premier lancement, clic droit sur l'app → Ouvrir.
- Windows : `pnpm dist:win` → `dist/ModSight Desktop Setup <version>.exe`. SmartScreen peut avertir : « Informations complémentaires » → « Exécuter quand même ».

## Utilisation

| Action | Effet |
| --- | --- |
| Glisser un message, un avatar ou un membre sur la pastille | Ouvre la fiche du membre (le message sert de message d'origine) |
| Clic sur la pastille, ou Cmd/Ctrl+Maj+M | Ouvre ou ferme le panneau |
| Glisser la pastille | La déplace (position retenue) |
| Clic droit sur la pastille | Menu : ouvrir, quitter |
| Échap | Replie le panneau |

Quand tu commences à glisser dans Discord, la pastille s'agrandit en zone « Dépose ici ».

## Limites

- Un seul serveur : celui configuré dans ModSight.
- Le texte sélectionné dans un message, un lien de message, un avatar ou un membre de la liste sont reconnus. Si rien n'est reconnu, l'app reprend le dernier élément glissé dans Discord (pendant 30 s).
- Une commande slash ne se copie pas en texte : utilise « Insérer ».
- La Mod View demande les droits de modération sur le serveur.
