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
  d     id -> the game's own description
  plant plant id -> {dlc, temp: [°C], grow: cycles, lux (-1 darkness), air (gases, or 'sub:' liquids), kg: pressure range}
  crit  critter id -> {g: game id, dlc, fam: species (variants share it), how: how the variant is bred, sp: space in tiles, age: max age, fert: groomed egg cycles, inc: incubation cycles, temp: [comfortable °C]}
"""
import json, sys, pathlib

CYCLE = 600
D = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'oni-guide/data')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'oni' / 'data.json'

# Ranching facts per critter (game id): space needed in a stable, max age, wild reproduction cycles
# (groomed is a tenth), incubation cycles (lullabied is a fifth), comfortable temperature °C.
# From the game's critter configs as listed on the Oxygen Not Included Wiki (December 2026).
RANCH = {"Puft":[16,75,45,15,[15,55]],"Oilfloater":[12,100,60,20,[50,140]],"Moo":[16,75,None,None,[-50,50]],"Mole":[None,100,60,20,[-100,400]],"LightBug":[6,25,15,5,[10,40]],"Chameleon":[4,50,30,10,[-40,20]],"Drecko":[12,150,90,30,[10,60]],"Seal":[12,100,60,20,[-75,10]],"WoodDeer":[12,100,60,20,[-30,10]],"Staterpillar":[12,100,60,20,[10,40]],"SquirrelAquatic":[12,100,60,20,[10,40]],"Squirrel":[12,100,60,20,[10,40]],"PrehistoricPacu":[12,100,60,20,[0,60]],"PufferFish":[8,25,15,5,[0,60]],"Pacu":[8,25,15,5,[0,60]],"Hatch":[12,100,60,20,[10,40]],"Raptor":[16,200,120,40,[-50,15]],"ParrotFish":[8,25,15,5,[0,60]],"IceBelly":[16,200,120,40,[30,70]],"DivergentWorm":[16,150,90,30,[10,40]],"Stego":[16,200,120,40,[20,70]],"Crab":[12,100,60,20,[0,40]],"Squid":[12,100,60,20,[40,100]],"DivergentBeetle":[12,75,45,15,[10,40]],"SeaHorse":[8,100,60,20,[0,60]],"SeaTurtle":[12,100,60,20,[0,60]],"Snail":[12,25,15,5,[5,75]],"HatchHard":[12,100,60,20,[10,40]],"GlassDeer":[12,100,60,20,[-30,10]],"AlgaeStego":[16,200,120,40,[20,70]],"MoleDelicacy":[None,100,60,20,[-100,100]],"LightBugPurple":[6,25,15,5,[10,40]],"LightBugPink":[6,25,15,5,[10,40]],"LightBugOrange":[6,25,15,5,[10,40]],"GoldBelly":[16,200,120,40,[30,70]],"LightBugCrystal":[6,75,45,15,[10,40]],"LightBugBlue":[6,25,15,5,[10,40]],"DreckoPlastic":[12,150,90,30,[20,50]],"CrabWood":[12,100,60,20,[0,40]],"DieselMoo":[16,75,None,None,[-50,50]],"HatchVeggie":[12,100,60,20,[10,40]],"HatchMetal":[12,100,60,20,[10,40]],"CrabFreshWater":[12,100,60,20,[0,40]],"LightBugBlack":[6,75,45,15,[10,40]],"PuftBleachstone":[16,75,45,15,[0,60]],"SquirrelHug":[4,100,60,20,[10,40]],"PacuCleaner":[8,25,15,5,[-30,5]],"PacuTropical":[8,25,15,5,[30,80]],"PuftOxylite":[16,75,45,15,[0,60]],"OilfloaterHighTemp":[12,100,60,20,[100,200]],"SnailIron":[12,25,15,5,[60,115]],"StaterpillarLiquid":[12,100,60,20,[-10,40]],"PuftAlpha":[16,75,45,15,[20,40]],"OilfloaterDecor":[12,150,90,30,[0,50]],"StaterpillarGas":[12,100,60,20,[-10,40]]}
# How each variant is bred (the egg chance that rises, and what raises it). From the Oxygen Not Included Wiki's
# Critter Morphs page (December 2026). Base morphs have none.
MORPH = {
  'stone_hatch': 'Hatches that eat Sedimentary Rock lay more Stone Hatch eggs.',
  'smooth_hatch': 'Hatches that eat raw metal ore lay more Smooth Hatch eggs (Stone Hatches lay them most).',
  'sage_hatch': 'Hatches that eat Dirt lay more Sage Hatch eggs.',
  'glossy_drecko': 'Dreckos that eat Mealwood lay more Glossy Drecko eggs.',
  'sun_bug': 'Shine Bugs that eat Gristle Berries lay more Sun Bug eggs.',
  'royal_bug': 'Sun Bugs that eat Fried Mushrooms lay more Royal Bug eggs.',
  'coral_bug': 'Royal Bugs that eat Pepper Bread lay more Coral Bug eggs.',
  'azure_bug': 'Coral Bugs that eat Stuffed Berries lay more Azure Bug eggs.',
  'abyss_bug': 'Azure Bugs that eat Refined Phosphorus lay more Abyss Bug eggs.',
  'radiant_bug': 'Abyss Bugs that eat Barbeque lay more Radiant Bug eggs.',
  'puft_prince': 'Any Puft can lay a Puft Prince egg now and then; having a Prince nearby lowers the chance.',
  'dense_puft': 'Pufts kept near a Puft Prince lay more Dense Puft eggs.',
  'squeaky_puft': 'Pufts kept near a Puft Prince lay more Squeaky Puft eggs.',
  'tropical_pacu': 'Pacus at 35 to 80 °C body temperature lay more Tropical Pacu eggs.',
  'gulp_fish': 'Pacus at −30 to 5 °C body temperature lay more Gulp Fish eggs.',
  'molten_slickster': 'Slicksters at 100 to 250 °C body temperature lay more Molten Slickster eggs.',
  'longhair_slickster': 'Slicksters at 20 to 60 °C body temperature lay more Longhair Slickster eggs.',
  'oakshell': 'Pokeshells living in Ethanol lay more Oakshell eggs.',
  'sanishell': 'Pokeshells living in Water lay more Sanishell eggs.',
  'grubgrub': 'Sweetles that tend Grubfruit plants lay more Grubgrub eggs.',
  'shatter_flox': 'Floxes in a spot with Decor of 100 or more lay more Shatter Flox eggs.',
  'regal_bammoth': 'Bammoths that eat Squash Fries lay more Regal Bammoth eggs.',
  'cuddle_pip': 'Pips that eat Thimble Reed lay more Cuddle Pip eggs.',
  'merpip': 'The wiki doesn’t say yet how Merpip eggs are bred.',
  'delecta_vole': 'Shove Voles at 60 to 100 °C body temperature lay more Delecta Vole eggs.',
  'husky_moo': 'Gassy Moos that eat Plant Husk call more Husky Moos (Husky Moos that eat Gas Grass call Gassy Moos).',
  'smog_slug': 'Plug Slugs living in unbreathable gas lay more Smog Slug eggs.',
  'sponge_slug': 'Plug Slugs living in liquid lay more Sponge Slug eggs.',
  'blum_lumb': 'Lumbs living in Carbon Dioxide lay more Blum Lumb eggs.',
  'gildgo': 'Slogos at 60 to 140 °C body temperature lay more Gildgo eggs.',
}
# Growing conditions per plant (game id): [lowest °C, highest °C, cycles to grow, light (lux needed; -1 = needs darkness; 0 = none), air, pressure]
# air: gases it grows in, or 'sub:' + liquids it must sit in; pressure in kg ('' = any). Game facts, checked against the Oxygen Not Included Wiki (December 2026).
GROW = {
  'FlyTrapPlant': [10, 55, 12, 0, '', '0.15-10'], 'FilterPlant': [None, None, None, 0, '', ''], 'Dinofern': [-45, 15, 9, 0, 'Chlorine', '0.5-10'],
  'DewDripperPlant': [-35, 5, 8, 0, '', '0.25-2'], 'CritterTrapPlant': [-90.15, -0.15, 30, 0, '', 'any'], 'ColdWheat': [-55, 5, 18, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'DewPalm': [24, 54, 10, 0, '', '0.15-10'], 'Clam': [25, 45, 8, 0, 'sub:Water, Polluted Water, Brine or Polluted Brine', 'any'],
  'KelpPlant': [-10, 85, 20, 0, 'sub:Water, Polluted Water, Salt Water, Brine, Phyto Oil, Resin or Fertilizer', 'any'], 'HardSkinBerryPlant': [None, None, 3, 0, '', ''],
  'ForestTree': [15, 40, 18, 0, '', '0.15-10'], 'GasGrass': [-273.15, 75, 4, 10000, '', ''], 'GardenFoodPlant': [-10, 50, 3, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'CarrotPlant': [-55, -14, 9, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'], 'ButterflyPlant': [10, 45, 20, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide, Chlorine', '0.15-10'],
  'SeaTree': [-25, 125, 3, 0, 'sub:Water, Polluted Water, Salt Water or Brine', '0.15-'], 'BlueGrass': [-80, 0, 2, 0, 'Carbon Dioxide', '0-10'],
  'BeanPlant': [-25, 0, 21, 0, 'Carbon Dioxide', '0.15-10'], 'BasicSingleHarvestPlant': [10, 30, 3, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'BasicFabricPlant': [22, 37, 2, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', 'any'], 'MushroomPlant': [-45, 125, 7.5, -1, 'Carbon Dioxide', '0.15-10'],
  'SaltySticksPlant': [10, 40, 16, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'], 'SpiceVine': [35, 85, 8, 0, '', '0.15-10'],
  'SeaLettuce': [22, 65, 48, 0, 'sub:Water, Salt Water or Brine', ''], 'PrickleFlower': [5, 30, 6, 200, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'PlanktonCoral': [0, 100, 4, 0, 'sub:Water, Polluted Water, Salt Water, Brine or Polluted Brine', ''], 'SuperWormPlant': [15, 50, 8, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'SpaceTree': [-75, -15, 18, 300, 'Oxygen, Polluted Oxygen, Carbon Dioxide, Snow or vacuum', ''], 'WormPlant': [15, 50, 4, 0, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
  'SaltPlant': [-25, 50, 6, 0, 'Chlorine', ''], 'UrchinPlant': [40, 80, None, 0, 'sub:Brine, Polluted Brine, Salt Water, Polluted Water or Squid Ink', 'any'],
  'TubeWorm': [50, 110, 8, 0, 'sub:Brine, Polluted Brine or Polluted Water', 'any'], 'SwampLily': [-15, 175, 12, 0, 'Chlorine', '0.15-10'],
  'SwampHarvestPlant': [10, 30, 26.4, -1, 'Oxygen, Polluted Oxygen, Carbon Dioxide', '0.15-10'],
}
DLC = {'EXPANSION1_ID': 'Spaced Out!', 'DLC2_ID': 'Frosty Planet', 'DLC3_ID': 'Bionic Booster', 'DLC4_ID': 'Prehistoric Planet', 'DLC5_ID': 'Aquatic Planet'}

def load(f):
    p = D / (f + '.json')
    return json.loads(p.read_text()) if p.exists() else []

names, kind, tags, crit, desc, plant = {}, {}, {}, {}, {}, {}
for f, k in [('solids', 'solid'), ('liquids', 'liquid'), ('gases', 'gas'), ('foods', 'food'), ('seeds', 'seed'), ('eggs', 'egg'),
             ('others', 'other'), ('artifacts', 'other'), ('plants', 'plant'), ('buildings', 'building'), ('geysers', 'geyser'),
             ('critters', 'critter'), ('duplicants', 'other'), ('special', 'other')]:
    for e in load(f):
        names.setdefault(e['id'], e.get('name') or e['id'])
        kind.setdefault(e['id'], k)
        if e.get('description') and e['id'] not in desc: desc[e['id']] = e['description'].strip()
        for t in e.get('tags') or []:
            tags.setdefault(t, []).append(e['id'])
        if k == 'plant':
            g = GROW.get(e.get('gameId'))
            dlc = [DLC.get(x, x) for x in e.get('dlc') or []]
            plant[e['id']] = {'dlc': dlc[0] if dlc else 'Base game'}
            if g:
                lo, hi, grow, lux, air, pres = g
                if lo is not None: plant[e['id']]['temp'] = [lo, hi]
                if grow: plant[e['id']]['grow'] = grow
                if lux: plant[e['id']]['lux'] = lux
                if air: plant[e['id']]['air'] = air
                if pres: plant[e['id']]['kg'] = pres
        if k == 'critter':
            dlc = [DLC.get(x, x) for x in e.get('dlc') or []]
            r = RANCH.get(e.get('gameId'))
            crit[e['id']] = {'g': e.get('gameId'), 'dlc': dlc[0] if dlc else 'Base game', 'fam': (e.get('species') or e['id']).replace('Species', '')}
            if e['id'] in MORPH: crit[e['id']]['how'] = MORPH[e['id']]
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
OUT.write_text(json.dumps({'v': 1, 'n': names, 'k': kind, 'tags': tags, 'r': R, 'crit': crit, 'd': desc, 'plant': plant}, separators=(',', ':'), ensure_ascii=False))
print(OUT, OUT.stat().st_size, 'bytes', len(R), 'recipes', len(crit), 'critters')
