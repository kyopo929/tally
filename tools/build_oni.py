"""Builds oni/data.json for the ONI page (Oxygen Not Included ranch planner).

Source: the game data exported by ONI.guide (https://github.com/robprane/oni-guide, MIT License, (c) 2026 robprane):
its data/*.json files, which are recipes and names read straight from the game's files.
Usage: python3 tools/build_oni.py /path/to/oni-guide/data

Output (one file, loaded only when the ONI page opens):
  n     id -> English name (items, critters, buildings, plants, geysers, tags)
  k     id -> kind: critter, building, plant, geyser, tag, egg, food, seed, solid, liquid, gas, other
  tags  tag id -> ids of the items in it
  r     recipes: {s: source id, m: mode, i: inputs, o: outputs, t: seconds a run takes, temp, note}
        mode c = continuous (amounts per cycle), b = batch (amounts per run of t seconds),
             h = changes state at temp °C, x = listed only (not on a per-cycle basis)
        each input/output is [id, amount, unit]; unit kg, u (units), % (of a plant's growth), kcal;
        an output may be [id, null, unit, ratio] = ratio of the mass eaten
  crit  critter id -> {g: game id, dlc, sp: space in tiles, age: max age, fert: groomed egg cycles, inc: incubation cycles, temp: [comfortable °C]}
"""
import json, sys, pathlib

CYCLE = 600
D = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'oni-guide/data')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'oni' / 'data.json'

# Ranching facts per critter (game id): space needed in a stable, max age, wild reproduction cycles
# (groomed is a tenth), incubation cycles (lullabied is a fifth), comfortable temperature °C.
# From the game's critter configs as listed on the Oxygen Not Included Wiki (December 2026).
RANCH = {"Puft":[16,75,45,15,[15,55]],"Oilfloater":[12,100,60,20,[50,140]],"Moo":[16,75,None,None,[-50,50]],"Mole":[None,100,60,20,[-100,400]],"LightBug":[6,25,15,5,[10,40]],"Chameleon":[4,50,30,10,[-40,20]],"Drecko":[12,150,90,30,[10,60]],"Seal":[12,100,60,20,[-75,10]],"WoodDeer":[12,100,60,20,[-30,10]],"Staterpillar":[12,100,60,20,[10,40]],"SquirrelAquatic":[12,100,60,20,[10,40]],"Squirrel":[12,100,60,20,[10,40]],"PrehistoricPacu":[12,100,60,20,[0,60]],"PufferFish":[8,25,15,5,[0,60]],"Pacu":[8,25,15,5,[0,60]],"Hatch":[12,100,60,20,[10,40]],"Raptor":[16,200,120,40,[-50,15]],"ParrotFish":[8,25,15,5,[0,60]],"IceBelly":[16,200,120,40,[30,70]],"DivergentWorm":[16,150,90,30,[10,40]],"Stego":[16,200,120,40,[20,70]],"Crab":[12,100,60,20,[0,40]],"Squid":[12,100,60,20,[40,100]],"DivergentBeetle":[12,75,45,15,[10,40]],"SeaHorse":[8,100,60,20,[0,60]],"SeaTurtle":[12,100,60,20,[0,60]],"Snail":[12,25,15,5,[5,75]],"HatchHard":[12,100,60,20,[10,40]],"GlassDeer":[12,100,60,20,[-30,10]],"AlgaeStego":[16,200,120,40,[20,70]],"MoleDelicacy":[None,100,60,20,[-100,100]],"LightBugPurple":[6,25,15,5,[10,40]],"LightBugPink":[6,25,15,5,[10,40]],"LightBugOrange":[6,25,15,5,[10,40]],"GoldBelly":[16,200,120,40,[30,70]],"LightBugCrystal":[6,75,45,15,[10,40]],"LightBugBlue":[6,25,15,5,[10,40]],"DreckoPlastic":[12,150,90,30,[20,50]],"CrabWood":[12,100,60,20,[0,40]],"DieselMoo":[16,75,None,None,[-50,50]],"HatchVeggie":[12,100,60,20,[10,40]],"HatchMetal":[12,100,60,20,[10,40]],"CrabFreshWater":[12,100,60,20,[0,40]],"LightBugBlack":[6,75,45,15,[10,40]],"PuftBleachstone":[16,75,45,15,[0,60]],"SquirrelHug":[4,100,60,20,[10,40]],"PacuCleaner":[8,25,15,5,[-30,5]],"PacuTropical":[8,25,15,5,[30,80]],"PuftOxylite":[16,75,45,15,[0,60]],"OilfloaterHighTemp":[12,100,60,20,[100,200]],"SnailIron":[12,25,15,5,[60,115]],"StaterpillarLiquid":[12,100,60,20,[-10,40]],"PuftAlpha":[16,75,45,15,[20,40]],"OilfloaterDecor":[12,150,90,30,[0,50]],"StaterpillarGas":[12,100,60,20,[-10,40]]}
DLC = {'EXPANSION1_ID': 'Spaced Out!', 'DLC2_ID': 'Frosty Planet', 'DLC3_ID': 'Bionic Booster', 'DLC4_ID': 'Prehistoric Planet', 'DLC5_ID': 'Aquatic Planet'}

def load(f):
    p = D / (f + '.json')
    return json.loads(p.read_text()) if p.exists() else []

names, kind, tags, crit = {}, {}, {}, {}
for f, k in [('solids', 'solid'), ('liquids', 'liquid'), ('gases', 'gas'), ('foods', 'food'), ('seeds', 'seed'), ('eggs', 'egg'),
             ('others', 'other'), ('artifacts', 'other'), ('plants', 'plant'), ('buildings', 'building'), ('geysers', 'geyser'),
             ('critters', 'critter'), ('duplicants', 'other'), ('special', 'other')]:
    for e in load(f):
        names.setdefault(e['id'], e.get('name') or e['id'])
        kind.setdefault(e['id'], k)
        for t in e.get('tags') or []:
            tags.setdefault(t, []).append(e['id'])
        if k == 'critter':
            dlc = [DLC.get(x, x) for x in e.get('dlc') or []]
            r = RANCH.get(e.get('gameId'))
            crit[e['id']] = {'g': e.get('gameId'), 'dlc': dlc[0] if dlc else 'Base game'}
            if r:
                sp, age, wild, inc, temp = r
                crit[e['id']].update({'sp': sp, 'age': age, 'fert': wild / 10 if wild else None, 'inc': inc, 'temp': temp})
for e in load('tags'):
    names.setdefault(e['id'], e.get('name') or e['id'])
    kind[e['id']] = 'tag'
names['heat'], names['cool'] = 'Heating', 'Cooling'

def amt(p, per_s):
    u = p.get('unit') or 'g'
    a = p.get('amount')
    if u == 'g':
        unit, a = 'kg', None if a is None else a / 1000
    elif u == 'unit':
        unit = 'u'
    elif u == '% growth':
        unit = '%'
    elif u == 'kcal':
        unit = 'kcal'
    else:
        unit = u
    if per_s and a is not None:
        a *= CYCLE
    iid = p.get('element') or p.get('tag')
    row = [iid, None if a is None else round(a, 4), unit]
    if p.get('amountRatioFromConsumed') is not None:
        row = [iid, None, unit, p['amountRatioFromConsumed']]
    return row

R = []
for e in load('recipes'):
    ps = e['consumed'] + e['produced']
    pers = {p.get('per') for p in ps}
    src = e['source']
    if src in ('heat', 'cool'):
        m = 'h'
    elif pers <= {'s', None} and 's' in pers and not e.get('time'):
        m = 'c'
    elif e.get('time'):
        m = 'b'
    else:
        m = 'x'
    rec = {'s': src, 'm': m,
           'i': [amt(p, m == 'c' and p.get('per') == 's') for p in e['consumed']],
           'o': [amt(p, m == 'c' and p.get('per') == 's') for p in e['produced']]}
    if e.get('time'): rec['t'] = e['time']
    if e.get('temp') is not None: rec['temp'] = e['temp']
    notes = [p['note'] for p in ps if p.get('note')]
    if e.get('branchLabel'): notes.append(e['branchLabel'])
    if m == 'x':
        notes.append('per ' + ', '.join(sorted(str(x) for x in pers if x)))
    if notes: rec['note'] = '; '.join(notes)
    R.append(rec)

for t in list(tags): tags[t] = sorted(set(tags[t]))
OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps({'v': 1, 'n': names, 'k': kind, 'tags': tags, 'r': R, 'crit': crit}, separators=(',', ':'), ensure_ascii=False))
print(OUT, OUT.stat().st_size, 'bytes', len(R), 'recipes', len(crit), 'critters')
