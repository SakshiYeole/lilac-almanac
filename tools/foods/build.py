"""Works out the built-in food list from two free USDA FoodData Central tables.

1. Download both files from https://fdc.nal.usda.gov/download-datasets/ and leave them zipped:
   SR Legacy (CSV, April 2018) and FNDDS survey foods (JSON, October 2024).
2. python3 tools/foods/build.py <SR Legacy zip> <FNDDS zip>

It rewrites the list inside web/foods.js and the table in tools/foods/SOURCES.md.
What goes into each food is in foods.txt. Calories of 50 and up are rounded to the nearest 5.
"""
import csv, io, json, os, re, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, '..', '..', 'web', 'foods.js')
KCAL, PROTEIN = 1008, 1003


def read_tables(sr_zip, survey_zip):
    """FDC number -> (name, kcal per 100 g, protein per 100 g)"""
    table = {}
    with zipfile.ZipFile(sr_zip) as z:
        folder = next(n for n in z.namelist() if n.endswith('/food.csv')).rsplit('/', 1)[0]
        rows = lambda n: csv.DictReader(io.TextIOWrapper(z.open(f'{folder}/{n}'), 'utf-8'))
        names, amounts = {r['fdc_id']: r['description'] for r in rows('food.csv')}, {}
        for r in rows('food_nutrient.csv'):
            if r['nutrient_id'] in (str(KCAL), str(PROTEIN)):
                amounts.setdefault(r['fdc_id'], {})[int(r['nutrient_id'])] = float(r['amount'] or 0)
        for i, a in amounts.items():
            if KCAL in a: table[i] = (names[i], a[KCAL], a.get(PROTEIN, 0))
    with zipfile.ZipFile(survey_zip) as z:
        for f in json.load(z.open('surveyDownload.json'))['SurveyFoods']:
            a = {n['nutrient']['id']: n.get('amount', 0) for n in f['foodNutrients']}
            if KCAL in a: table[str(f['fdcId'])] = (f['description'], a[KCAL], a.get(PROTEIN, 0))
    return table


def lines(name):
    with open(os.path.join(HERE, name), encoding='utf-8') as f:
        return [l.rstrip('\n') for l in f if l.strip() and not l.startswith('#')]


def short(n):
    n = round(n, 1)
    return str(int(n)) if n == int(n) else str(n)


def main(sr_zip, survey_zip):
    table = read_tables(sr_zip, survey_zip)
    words = dict(l.split('|') for l in lines('ingredients.txt'))
    rows, sources, used = [], [], set()
    for line in lines('foods.txt'):
        key, name, portion, grams, made, picture, other, usual = (line.split('|') + ['', ''])[:8]
        kcal = protein = 0; parts = []
        for part in made.split(', '):
            amount, what = part.split(' '); number = what[1:] if what[0] == '#' else words[what]; used.add(what)
            label, k, p = table[number]
            kcal += float(amount) * k / 100; protein += float(amount) * p / 100
            parts.append(f'{amount} g [{label}](https://fdc.nal.usda.gov/food-details/{number}/nutrients)')
        shown = short(kcal) if kcal < 10 and usual else str(int(5 * round(kcal / 5)) if kcal >= 50 else round(kcal))
        rows.append('|'.join([key, name, portion, shown, short(protein), grams, 'u' if len(parts) == 1 else 'r', picture, other, usual]).rstrip('|'))
        sources.append(f'| {name} | {portion} | {shown} | {short(protein)} | {"<br>".join(parts)} |')
    unused = set(words) - used
    if unused: sys.exit(f'Not used in foods.txt: {sorted(unused)}')
    with open(WEB, encoding='utf-8') as f: code = f.read()
    new, n = re.subn(r'(const FOODS = `).*?(`)', lambda m: m[1] + '\n'.join(rows) + m[2], code, count=1, flags=re.S)
    if n != 1: sys.exit('The list was not found in web/foods.js')
    with open(WEB, 'w', encoding='utf-8') as f: f.write(new)
    with open(os.path.join(HERE, 'SOURCES.md'), 'w', encoding='utf-8') as f:
        f.write('# Where each food number comes from\n\nWritten by `build.py`. Amounts are for one portion. Several rows for one food mean a typical home recipe, weighed before cooking.\n\n'
                'Source: U.S. Department of Agriculture, Agricultural Research Service. [FoodData Central](https://fdc.nal.usda.gov/). '
                'SR Legacy (April 2018) and FNDDS 2021-2023 (October 2024).\n\n| Food | One portion | kcal | Protein g | Worked out from |\n|---|---|---|---|---|\n' + '\n'.join(sources) + '\n')
    print(len(rows), 'foods written')


if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
