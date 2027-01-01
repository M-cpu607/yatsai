# Les fins d'e-mail confirmées de docs/clubs-a-relire.csv, en SQL.
#
#   python3 outils/organisations/domaines.py
#
# Un recruteur dont l'e-mail finit ainsi, et dont le profil porte l'un de ces
# noms, reçoit le badge sans décision humaine. N'y mettre que des adresses
# vues sur le site du club. Les noms sont ceux que propose l'application
# (src/organisations/*.txt) ; majuscules, accents, « de », « Football Club »
# ou « FC » reviennent au même (public.cle_club).
import csv, os
AUTRES = {
  'asmonaco.com': ['AS Monaco FC'], 'estac.fr': ['ES Troyes AC', 'ESTAC'], 'psg.fr': ['Paris Saint-Germain FC', 'Paris Saint-Germain Handball', 'Centre de formation du Paris Saint-Germain', 'PSG'],
  'qrm.fr': ['Union sportive Quevilly-Rouen Métropole'], 'orleansloiretfoot.com': ['Union sportive Orléans Loiret football'],
  'asse.fr': ['ASSE'], 'om.fr': ['OM'], 'ol.fr': ['OL'], 'losc.fr': ['LOSC'], 'rcstrasbourgalsace.fr': ['RC Strasbourg'], 'rcstrasbourg.eu': ['RC Strasbourg'],
  'bcmbasket.com': ['Basket Club Maritime Gravelines Dunkerque Grand Littoral'], 'essm-basket.fr': ["Étoile sportive Saint-Michel Le Portel Côte d'Opale"],
  'jdadijon.com': ["Jeanne d'Arc Dijon Bourgogne", "Jeanne d'Arc Dijon Handball"], 'ldlcasvel.com': ['ASVEL Lyon-Villeurbanne', 'LDLC ASVEL Féminin'],
  'asmonacobasket.mc': ['Association sportive de Monaco'], 'staderochelais.com': ['Stade rochelais Basket'],
  'teamchambe.com': ['Chambéry Savoie Mont Blanc Handball'], 'uschb.fr': ['Union sportive de Créteil handball'],
  'hand-ivry.org': ["Union sportive d'Ivry Handball"], 'asbh.net': ['Association sportive de Béziers Hérault'],
  'abrugby.fr': ['Aviron bayonnais rugby pro'], 'cabrive-rugby.com': ['Club athlétique Brive Corrèze Limousin'],
  'fcgrugby.com': ['Football Club de Grenoble', 'Football Club de Grenoble rugby'], 'lourugby.fr': ['Lyon olympique universitaire', 'Lyon olympique universitaire rugby', 'LOU Rugby'],
  'racing92.fr': ['Racing 92 Women'], 'stade.com': ['Stade français Paris rugby'], 'stade.fr': ['Stade français Paris'],
  'agen-rugby.com': ['Sporting Union Agen Lot-et-Garonne'], 'usap.fr': ['USA Perpignan', 'USAP'],
  'ascannesvolley.com': ['Association sportive de Cannes'], 'spacerstoulouse.fr': ["Spacer's Toulouse Volley"],
  'tourcoing-volley.com': ['Tourcoing Lille Métropole Volley-Ball'],
}
ici = os.path.dirname(os.path.abspath(__file__))
with open(f'{ici}/../../docs/clubs-a-relire.csv', encoding='utf-8-sig') as f:
    lignes = [l for l in csv.DictReader(f, delimiter=';') if l['Statut'].startswith('Confirmé') and not l['Remarque']]
q = lambda x: "'" + x.replace("'", "''") + "'"
vus = {}
for l in lignes: vus.setdefault(l["Fin de l'e-mail"].strip().lower(), []).append(l['Club'].split(' (')[0])
assert not set(AUTRES) - set(vus), set(AUTRES) - set(vus)
print(',\n'.join(f"  ({q(d)}, {q('|'.join(dict.fromkeys(n + AUTRES.get(d, []))))})" for d, n in sorted(vus.items())))
