"""Render the original numbers, dates and spelling practice pack."""
import concurrent.futures
import json
import os
from pathlib import Path
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
KEY = 'voicemail-ecoute-nombres-dates-lettres-v1'
DATA = [
    ('nombre', 'Bonjour, c’est pour la livraison. Le numéro de la porte, c’est soixante-seize.', 'Quel est le numéro de la porte ?', '76|66|86|96', '« Soixante-seize » correspond à 60 + 16.'),
    ('date', 'Bonjour, je vous confirme votre rendez-vous pour le premier août.', 'Quelle date est confirmée ?', '1er août|11 août|1er avril|2 août', 'En français, on dit « le premier » pour le premier jour du mois.'),
    ('lettres', 'Le code d’entrée contient trois lettres. B comme Bernard, D comme Denis, P comme Paul.', 'Quel est le code ?', 'BDP|DBP|BDT|PDB', 'Bernard, Denis, Paul : B, D, P. Les prénoms aident à distinguer les lettres.'),
    ('nombre', 'Petit changement : la salle qu’on nous a donnée est la salle quatre-vingt-treize.', 'Quel est le numéro de la salle ?', '93|83|73|90', '« Quatre-vingt-treize » correspond à 80 + 13.'),
    ('date', 'Bonjour, votre commande sera prête le dix-huit juin, pas le dix-huit juillet.', 'Quand la commande sera-t-elle prête ?', '18 juin|18 juillet|8 juin|28 juin', '« Pas le dix-huit juillet » écarte la deuxième date.'),
    ('lettres', 'Pour retrouver le dossier, notez le code. G comme Gabriel, J comme Julie, I comme Isabelle.', 'Quel est le code ?', 'GJI|JGI|GJY|GIG', 'Gabriel, Julie, Isabelle donnent G, J, I. Écoutez notamment la différence entre G et J.'),
    ('nombre', 'Le total pour les deux billets, c’est quatre-vingt-un dollars.', 'Quel est le montant total ?', '81 $|71 $|91 $|80 $', 'On dit « quatre-vingt-un » sans « et », à la différence de « soixante et onze ».'),
    ('date', 'Pour le retour, le train est réservé pour le vingt-sept février.', 'À quelle date est le retour ?', '27 février|17 février|27 janvier|28 février', 'Le jour est « vingt-sept », et le mois est « février ».'),
    ('lettres', 'Vous pouvez mettre le dossier au nom de Léa. Je l’épelle : L comme Louis, E accent aigu, A comme Alice.', 'Comment s’écrit le prénom ?', 'Léa|Lèa|Lea|Lêa', '« E accent aigu » donne é, et non è, e ou ê.'),
    ('nombre', 'Bonjour, on vous rappelle au sujet de votre réservation. On peut vous recevoir à seize heures cinquante.', 'À quelle heure est la réservation ?', '16 h 50|16 h 15|15 h 50|17 h 50', '« Seize heures » donne 16 h ; « cinquante » donne 50 minutes.'),
    ('date', 'On a retrouvé votre dossier. La demande d’origine date du douze mars deux mille vingt-quatre.', 'De quand date la demande ?', '12 mars 2024|12 mai 2024|12 mars 2025|20 mars 2024', '« Douze mars deux mille vingt-quatre » donne le 12 mars 2024.'),
    ('lettres', 'Je vous donne le sigle à inscrire sur le formulaire : U comme Ursule, O comme Olivier, Q comme Québec.', 'Quel sigle faut-il inscrire ?', 'UOQ|OUQ|UOC|UQO', 'Ursule, Olivier et Québec fixent l’ordre : U, O, Q.'),
    ('nombre', 'On a votre colis au comptoir. Pour le récupérer, donnez le code suivant : zéro, six, sept, deux.', 'Quel est le code de retrait ?', '0672|0762|0673|6270', 'Chaque chiffre compte, y compris le zéro au début.'),
    ('date', 'L’ancien billet indique le treize septembre. Le nouveau billet est bien pour le trente septembre.', 'Quelle date figure sur le nouveau billet ?', '30 septembre|13 septembre|30 novembre|3 septembre', '« Treize » est l’ancienne date ; « trente » est la nouvelle.'),
    ('lettres', 'Le nom sur la réservation est Loïc. Je vous l’épelle : L comme Louis, O comme Olivier, I tréma, C comme Camille.', 'Comment s’écrit le prénom ?', 'Loïc|Loic|Loîc|Louïc', '« I tréma » donne ï. « O comme Olivier » confirme qu’il n’y a pas de U.'),
    ('nombre', 'Pour joindre le service des inscriptions, il faut composer le poste deux cent quinze.', 'Quel poste faut-il composer ?', '215|250|205|251', '« Quinze » vaut 15 ; « cinquante » vaudrait 50.'),
    ('date', 'Bonjour, votre abonnement se termine le vingt et un décembre deux mille vingt-six.', 'Quand se termine l’abonnement ?', '21 décembre 2026|31 décembre 2026|21 novembre 2026|21 décembre 2027', '« Vingt et un » donne 21, « décembre » donne le mois et « vingt-six » termine l’année.'),
    ('lettres', 'Pour le badge, le nom de famille est Perrin. P comme Paul, E comme Émile, deux R, I comme Isabelle, N comme Nicolas.', 'Quel nom faut-il inscrire sur le badge ?', 'Perrin|Perin|Perrain|Perrim', '« Deux R » indique le double R. Ensuite, on entend I comme Isabelle, puis N comme Nicolas.'),
    ('nombre', 'Si vous passez par l’accueil, demandez la boîte numéro six cent quatre-vingts.', 'Quel est le numéro de la boîte ?', '680|660|690|608', '« Six cent quatre-vingts » correspond à 600 + 80.'),
    ('date', 'Le rendez-vous a été déplacé au cinq novembre. Il n’est plus prévu pour le quinze novembre.', 'Quelle est la nouvelle date ?', '5 novembre|15 novembre|5 octobre|25 novembre', 'Le message confirme « cinq novembre » ; le quinze est l’ancienne date.'),
    ('lettres', 'Pour le badge, c’est Maëlle. M comme Marie, A comme Alice, E tréma, deux L, puis E.', 'Comment s’écrit le prénom ?', 'Maëlle|Maèle|Maelle|Maêlle', '« E tréma » donne ë ; « deux L » indique ll.'),
    ('nombre', 'Vous pouvez laisser votre voiture à la place numéro soixante et onze.', 'Quel est le numéro de la place ?', '71|61|81|70', '« Soixante et onze » contient « onze » : 60 + 11.'),
    ('date', 'Bonjour, la date de naissance indiquée sur le formulaire est le deux octobre mille neuf cent quatre-vingt-dix-huit.', 'Quelle est la date de naissance indiquée ?', '2 octobre 1998|12 octobre 1998|2 août 1998|2 octobre 1988', 'Le jour est « deux » et l’année finit par « quatre-vingt-dix-huit », soit 98.'),
    ('lettres', 'Le véhicule de remplacement est identifié par le code V comme Victor, B comme Béatrice, M comme Marie, N comme Nicolas.', 'Quel est le code du véhicule ?', 'VBMN|BVMN|VBNM|VPMN', 'Victor, Béatrice, Marie, Nicolas : V, B, M, N, dans cet ordre.'),
]


def build_one(pair):
    i, (category, transcript, prompt, options, explanation) = pair
    ident = f'{KEY}-{i:02d}'
    name = f'{ident}.mp3'
    path = ROOT / 'listening-media' / name
    voice = ('fr-CA-SylvieNeural', 'fr-FR-HenriNeural', 'fr-FR-DeniseNeural', 'fr-CA-AntoineNeural')[(i - 1) % 4]
    if not path.exists():
        tmp = path.with_suffix('.tmp.mp3')
        for retry in range(3):
            try:
                subprocess.run(['uvx', '--from', 'edge-tts', 'edge-tts', '--voice', voice, '--text', transcript, '--write-media', str(tmp)], check=True, capture_output=True, timeout=40)
                os.replace(tmp, path)
                break
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                tmp.unlink(missing_ok=True)
                if retry == 2:
                    raise RuntimeError(f'Render failed: {ident}') from None
                time.sleep(1 + retry)
    duration = float(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', str(path)], text=True).strip())
    assert 2 < duration < 40, (ident, duration)
    subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(path), '-f', 'null', '-'], check=True, capture_output=True)
    first, *rest = options.split('|')
    slot = (i * 7 + i // 4) % 4
    rest.insert(slot, first)
    return {'id': ident, 'skill': 'listening-voicemail', 'type': 'listening', 'family': 'voicemail', 'prompt': f'Écoutez le message. {prompt}', 'audio': name, 'transcript': transcript, 'source': {'note': 'Exercice original : nombres, dates et mots épelés', 'reference': f'Écoute ciblée / {category}', 'basis': 'direct-request'}, 'questions': [{'prompt': prompt, 'choices': [{'label': o} for o in rest], 'correct': slot, 'explanation': explanation}]}, duration


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        drills, durations = zip(*executor.map(build_one, enumerate(DATA, 1)))
    output = ROOT / 'local-content' / f'{KEY}.fr.json'
    pack = json.dumps({'formatVersion': 1, 'language': 'fr', 'type': 'listening', 'drills': drills}, ensure_ascii=False, indent=2) + '\n'
    if output.exists() and output.read_text() != pack:
        raise RuntimeError('Existing pack differs; refusing to overwrite')
    output.write_text(pack)
    print(f'{len(drills)} decoded clips, {min(durations):.1f}–{max(durations):.1f} seconds, {sum(durations):.1f} seconds total')
