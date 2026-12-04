# Builds web/sims/earth/data/iveskaal.json: the lands of Iveskaal and the races whose homes they are.
# Continents, seas, homelands and races follow the vault's written canon and its draft race list (approved for use
# 2026-12-04). The canon has no coordinates, so the shapes and positions here are the simulation's own: each continent
# is a rounded outline placed by the canon's few facts (the Heartland in the middle, the Deadland across the Struck
# Sea to its east, the White Reach against the northern ice, the Greatwood far off across the Deep).
import json, math, os
# continent: [centre lon, centre lat, half-width, half-height, god, wobble seed]
CONT = {
 'Heartland':   [5, 22, 25, 15, 'Growth and Life, with Earth and Stone', 1],
 'Deadland':    [62, 18, 20, 14, 'Death and Endings, gone wild', 2],
 'Cradle':      [-30, -24, 30, 19, 'Souls and Making', 3],
 'White Reach': [-58, 54, 44, 15, 'Light and Sun', 4],
 'Emberlands':  [120, 44, 34, 18, 'Fire and Forge, with Earth and Stone', 5],
 'Greatwood':   [-135, -14, 28, 25, 'wild Growth and Life', 6],
}
# land: continent, name, template region, richness (share of people), vein strength, races [name, kind, flags]
#   kind: F first people, B beast-born, E elder (made by a god).  '+' after the kind = extinct in the canon's own time
L = [
 ('Cradle','the First Cities','MEA',2.2,.30,[('Humans','F'),('the Founders','F+'),('the Firstmade','E')]),
 ('Cradle','the Firsthills','MEA',1.6,.25,[('the Handwise','F'),('the Hearthlings','F'),('the Mousekin','B'),('the Beekin','B')]),
 ('Cradle','the Round Lakes','AFR',1.0,.20,[('the Reedborn','F')]),
 ('Cradle','the Three Valleys','MEA',0.8,.35,[('the Dreamkin','F')]),
 ('Cradle','the Paddy Coast','AFR',2.0,.15,[('the Waders','F')]),
 ('Cradle','the Deep Caves','AFR',0.4,.45,[('the Lampless','F'),('the Batkin','B')]),
 ('Cradle','the Greenmarsh','AFR',0.9,.20,[('the Fenwise','F'),('the Frogkin','B')]),
 ('Cradle','the Bellcliffs','MEA',0.6,.15,[('the Cliffwardens','F')]),
 ('Cradle','the Shell Isles','AFR',0.5,.20,[('the Shellkeepers','F'),('the Crabkin','B')]),
 ('Heartland','the Bread Plain','EUR',3.0,.20,[('the Broadfolk','F'),('the Horsekin','B')]),
 ('Heartland','the Windmoors','EUR',0.8,.15,[('the Moorkin','F'),('the Oxkin','B')]),
 ('Heartland','the White Crowns','EUR',0.6,.40,[('the Stonebrows','F'),('the Stoneheld','E')]),
 ('Heartland','the Heartland towns','EUR',1.8,.15,[('the Cellarfolk','F'),('the Crowkin','B'),('the Houndkin','B')]),
 ('Heartland','the Mother river','EUR',1.6,.20,[('the Bargefolk','F')]),
 ('Heartland','the Green Hills','EUR',0.9,.20,[('the Hedgefolk','F')]),
 ('Heartland','the open plains','EUR',1.0,.10,[('the Drovers','F')]),
 ('Heartland','Scarwall','EUR',0.7,.30,[('the Scarred','F'),('the Ironhands','F')]),
 ('Emberlands','the Steamfields','EAS',1.2,.70,[('the Forgeborn','F'),('the Lizardkin','B')]),
 ('Emberlands','the Crystal Deeps','EAS',0.6,1.0,[('the Deepdelvers','F'),('the Crystal-eaten','F+')]),
 ('Emberlands','the Hearth and the Bellows','EAS',0.7,.80,[('the Ashwalkers','F')]),
 ('Emberlands','the Gold Mouths','EAS',2.4,.30,[('the Mouthfolk','F')]),
 ('Emberlands','the Mistwood','EAS',0.6,.35,[('the Cloudkin','F')]),
 ('Emberlands','the Gravelwaste','EAS',0.4,.25,[('the Salt-folk','F')]),
 ('Emberlands','the Blacksand Coast','EAS',0.5,.30,[('the Blacksand Folk','F')]),
 ('Emberlands','the Wallow Plains','EAS',2.2,.30,[('the Riverwide','F')]),
 ('Emberlands','the Anvils','EAS',0.5,.85,[('the Bearkin','B'),('the Goatkin','B'),('the Eaglekin','B+'),('the Emberkin','E')]),
 ('White Reach','the Sunplains','SAS',2.6,.20,[('the Sunborn','F'),('the Hawkkin','B')]),
 ('White Reach','the Burning Sands','SAS',0.5,.15,[('the Dunefolk','F'),('the Snakekin','B')]),
 ('White Reach','the Pilgrim river','SAS',2.4,.20,[('the Ribbonfolk','F')]),
 ('White Reach','the White Pans','SAS',0.6,.15,[('the Pan-walkers','F'),('the Oasis-born','F'),('the Dogkin','B')]),
 ('White Reach','the Long Pines','SAS',0.7,.20,[('the Pinefolk','F'),('the Catkin','B')]),
 ('White Reach','the Ice Edge','SAS',0.2,.10,[('the Floe-folk','F')]),
 ('White Reach','the Barrens','SAS',0.3,.10,[('the Driftfolk','F'),('the Deerkin','B')]),
 ('White Reach','the White Shore','SAS',1.2,.15,[('the Chalkfolk','F')]),
 ('White Reach','the Sunwall','SAS',0.8,.30,[('the Gilded','E')]),
 ('Deadland','the Springring','CAS',1.0,0,[('the Rimfolk','F')]),
 ('Deadland','the Grey Bowl','CAS',0.6,0,[('the Greyfolk','F')]),
 ('Deadland','the Bone Plain','CAS',0.5,0,[('the Bonepickers','F'),('the Ravenkin','B')]),
 ('Deadland','the Glassfield','CAS',0.2,0,[('the Pitwatch','F')]),
 ('Deadland','the Fallen Wall','CAS',0.4,0,[('the Fallen-Wall Folk','F+')]),
 ('Deadland','the Deadland ruins','CAS',0.3,0,[('the Ratkin','B'),('the Lastwardens','E+')]),
 ('Greatwood','the Greatwood east','SAM',1.6,.35,[('the Woodsfolk','F'),('the Harekin','B')]),
 ('Greatwood','the Great Bog','SAM',0.8,.40,[('the Bog-folk','F'),('the Beaverkin','B')]),
 ('Greatwood','the Black Throat','NAM',0.9,.30,[('the Throatfolk','F')]),
 ('Greatwood','the Rain Coast','NAM',1.0,.25,[('the Rain-folk','F')]),
 ('Greatwood','the Clearings','SAM',0.8,.45,[('the Boarkin','B')]),
 ('Greatwood','the Ringhills','NAM',0.7,.45,[('the Wolfkin','B')]),
 ('Greatwood','the Heartwood','SAM',0.7,.75,[('the Owlkin','B'),('the Antkin','B'),('the Rootborn','E')]),
 ('Greatwood','the forest floor','SAM',0.6,.50,[('the Badgerkin','B')]),
 ('Greatwood','the wood edges','NAM',1.0,.35,[('the Foxkin','B')]),
 ('Greatwood','the Mistglens','NAM',0.5,.55,[('the Mothkin','B')]),
 ('Greatwood','the oldest glades','SAM',0.4,.60,[('the Stagkin','B+')]),
]
# the Stormreach is island chains: each land is its own island [lon, lat, radius]
ISLES = [
 ('the Green Isle','SEA',2.2,.20,[('the Stormborn','F'),('the Millfolk','F')],(70,-30,9)),
 ('the Snowfells','SEA',0.6,.30,[('the Fellfolk','F'),('the Windborn','E')],(88,-24,7)),
 ('the Deep Lochs','SEA',0.8,.25,[('the Lochfolk','F'),('the Otterkin','B')],(96,-40,7)),
 ('the Smoking Isles','OCE',0.5,.80,[('the Cone-folk','F')],(112,-30,5)),
 ('the Storm Teeth','OCE',0.3,.30,[('the Wreckers','F'),('the Sealkin','B')],(80,-48,5)),
 ('the Tide-Throats','SEA',0.5,.35,[('the Deepbreath','F'),('the Sharkkin','B')],(58,-46,5)),
 ('the Low Shores','SEA',0.9,.15,[('the Drowned Folk','F+')],(50,-32,6)),
 ('the Sea-cliffs','OCE',0.3,.20,[('the Gullkin','B'),('the Whalekin','B+')],(104,-18,4)),
]
NOHOME = [('the Roadfolk','F','every road'),('the Hourkeepers','E','every land'),('the Tidekin','E','the Deep'),('the Struck','F+','where the Struck Sea now lies')]
def blob(cx, cy, rx, ry, seed, n=64):
    p1, p2 = seed*1.7, seed*2.9
    return [[cx + rx*(1+0.16*math.sin(3*t+p1)+0.09*math.sin(5*t+p2))*math.cos(t), cy + ry*(1+0.16*math.sin(3*t+p1)+0.09*math.sin(5*t+p2))*math.sin(t)] for t in [2*math.pi*k/n for k in range(n)]]
def clip(poly, a, b):      # keep the part of poly nearer to seed a than to seed b
    mx, my, nx, ny = (a[0]+b[0])/2, (a[1]+b[1])/2, b[0]-a[0], b[1]-a[1]; out = []
    side = lambda q: (q[0]-mx)*nx + (q[1]-my)*ny
    for i in range(len(poly)):
        p, q = poly[i], poly[(i+1) % len(poly)]; sp, sq = side(p), side(q)
        if sp <= 0: out.append(p)
        if (sp < 0) != (sq < 0) and sp != sq: t = sp/(sp-sq); out.append([p[0]+t*(q[0]-p[0]), p[1]+t*(q[1]-p[1])])
    return out
def area_km2(poly):
    s = 0; lat = sum(p[1] for p in poly)/len(poly)
    for i in range(len(poly)): p, q = poly[i], poly[(i+1) % len(poly)]; s += p[0]*q[1]-q[0]*p[1]
    return abs(s)/2 * 111.2*111.2*math.cos(math.radians(lat)) * 4      # four times the ground of a world this size (the canon's "much larger")
lands, races = [], []
def add(cont, name, r, rich, vein, rs, poly, god):
    cx, cy = sum(p[0] for p in poly)/len(poly), sum(p[1] for p in poly)/len(poly); i = len(lands)
    lands.append({'id': 'L%02d' % i, 'name': name, 'continent': cont, 'god': god, 'r': r, 'lat': round(cy,1), 'lon': round(cx,1), 'area': round(area_km2(poly)), 'pop': round(rich*1e7), 'vein': vein, 'poly': [[[[round(x,1), round(y,1)] for x, y in poly]]]})
    for nm, k in rs: races.append({'name': nm, 'kind': {'F':'first people','B':'beast-born','E':'elder'}[k[0]], 'lost': k.endswith('+'), 'home': 'L%02d' % i, 'homeName': name, 'continent': cont})
for cont, (cx, cy, rx, ry, god, seed) in CONT.items():
    mine = [l for l in L if l[0] == cont]; outline = blob(cx, cy, rx, ry, seed); n = len(mine)
    seeds = [[cx + 0.82*rx*math.sqrt((k+0.5)/n)*math.cos(k*2.39996+seed), cy + 0.82*ry*math.sqrt((k+0.5)/n)*math.sin(k*2.39996+seed)] for k in range(n)]
    for k, l in enumerate(mine):
        poly = outline
        for j, s in enumerate(seeds):
            if j != k: poly = clip(poly, seeds[k], s)
        add(cont, l[1], l[2], l[3], l[4], l[5], poly, god)
for name, r, rich, vein, rs, (x, y, rad) in ISLES: add('Stormreach', name, r, rich, vein, rs, blob(x, y, rad*1.3, rad, len(lands), 28), 'Sky and Weather, with Sea and Water')
for nm, k, home in NOHOME: races.append({'name': nm, 'kind': {'F':'first people','B':'beast-born','E':'elder'}[k[0]], 'lost': k.endswith('+'), 'home': None, 'homeName': home, 'continent': None})
out = {'source': "Iveskaal: continents, seas, homelands and races from the written canon and its draft race list; shapes and positions are the simulation's own", 'countries': lands, 'races': races,
       'seas': [['the Struck Sea', 36, 20], ['the Deep', -175, 30], ['the Storm Sea', 82, -58], ['the Gold Sea', -42, 14], ['the Cold Sea', 30, 74]]}
p = os.path.join(os.path.dirname(__file__), '../../web/sims/earth/data/iveskaal.json'); json.dump(out, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(lands), 'lands,', len(races), 'races;', {k: sum(1 for r in races if r['kind']==k) for k in ('first people','beast-born','elder')}, 'lost', sum(r['lost'] for r in races), os.path.getsize(p), 'bytes')
print('area min/max', min(l['area'] for l in lands), max(l['area'] for l in lands), 'empty polys', [l['name'] for l in lands if len(l['poly'][0][0]) < 3])
