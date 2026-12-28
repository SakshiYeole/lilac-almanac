/* The built-in food list, and the reader that turns "2 roti, dal and a banana" into foods.
   One row: id | name | one portion | kcal | protein g | grams | source | picture | other names | usual amount.
   Calories of 50 and up are rounded to the nearest 5, because these are estimates.
   The rows are written by tools/foods/build.py. Change them there, not here. */
const SRC = { u: 'USDA FoodData Central', r: 'a typical home recipe and USDA FoodData Central', i: 'Indian Nutrient Databank', n: 'ICMR-NIN dietary guidelines', e: 'an everyday estimate', c: 'Claude’s estimate', m: 'your own number' };
const FOODS = `roti|Roti|1 roti|90|3.4|38|u|🫓|phulka,chapati,wheat roti
rotighee|Roti with ghee|1 roti|125|3.4|42|r|🫓|ghee roti,phulka with ghee
paratha|Plain paratha|1 paratha|165|3.2|50|u|🫓
alooparatha|Aloo paratha|1 paratha|190|5|90|r|🫓|potato paratha
gobiparatha|Gobi paratha|1 paratha|180|5.1|90|r|🫓|cauliflower paratha
mooliparatha|Mooli paratha|1 paratha|175|4.5|90|r|🫓|radish paratha
paneerparatha|Paneer paratha|1 paratha|230|7.9|80|r|🫓
keemaparatha|Keema paratha|1 paratha|235|11.5|90|r|🫓
thepla|Methi thepla|1 thepla|130|3.9|40|r|🫓|thepla
makkiroti|Makki roti|1 roti|215|3.5|80|r|🫓|corn roti,makki ki roti
puri|Puri|1 puri|80|1.4|20|u|🫓|poori
naan|Naan|1 naan (75 g)|235|8.3|75|u|🫓|nan
puranpoli|Puran poli|1 puran poli|195|5.5|65|r|🫓|puranpoli,sweet dal roti
khakhra|Khakhra|1 khakhra|95|2.9|24|r|🫓
rice|Cooked rice|1 cup|185|3.9|145|u|🍚|rice,plain rice,white rice,boiled rice,steamed rice
jeerarice|Jeera rice|1 plate (250 g)|365|6.1|250|r|🍚|cumin rice,jeera pulao
vegpulao|Veg pulao|1 plate (250 g)|325|6.4|250|r|🍚|pulao
chickenpulao|Chicken pulao|1 plate (300 g)|380|21.1|300|r|🍚
lemonrice|Lemon rice|1 plate (250 g)|430|8.4|250|r|🍚|chitranna
curdrice|Curd rice|1 plate (200 g)|270|6.8|200|r|🍚|dahi rice
vegbiryani|Veg biryani|1 plate (300 g)|460|8.3|300|r|🍛|vegetable biryani
chickenbiryani|Chicken biryani|1 plate (300 g)|470|25.2|300|r|🍛|biryani
muttonbiryani|Mutton biryani|1 plate (300 g)|515|24.8|300|r|🍛
friedrice|Fried rice|1 plate (300 g)|385|6.2|300|r|🍚|chinese fried rice,veg fried rice
khichdi|Khichdi|1 cup|190|5.7|200|r|🍚|dal khichdi
sabudanakhichdi|Sabudana khichdi|1 bowl (150 g)|305|3.8|150|r|🥣|sago khichdi
idli|Idli|1 idli|65|3.2|50|u|🍘
dosa|Plain dosa|1 dosa|145|4|70|u|🥞|dosa,sada dosa
masaladosa|Masala dosa|1 dosa|325|6.4|190|r|🥞
ravadosa|Rava dosa|1 dosa|160|3.7|75|r|🥞|suji dosa
uttapam|Uttapam|1 uttapam|175|4.5|105|r|🥞|uthappam
appam|Appam|1 appam|145|2.3|60|r|🥞
upma|Upma|1 cup|270|7.5|180|r|🥣|rava upma,suji upma
poha|Poha|1 cup|265|5.5|150|r|🥣|vegetable poha,kanda poha
semiyaupma|Vermicelli upma|1 cup (180 g)|260|6.7|180|r|🥣|semiya upma,seviyan upma
chilla|Besan chilla|1 chilla (60 g)|95|4.2|60|r|🥞|chilla,cheela,besan cheela
moongchilla|Moong dal chilla with filling|1 chilla|310|15.5|200|r|🥞|moong chilla,moong dal cheela,pesarattu
daliya|Sweet daliya with milk|1 cup|205|8|220|r|🥣|daliya,dalia,porridge,wheat porridge
oatsporridge|Oats porridge with milk|1 bowl (250 g)|190|8.3|250|r|🥣|oatmeal,oats with milk,oats porridge
oats|Dry oats|40 g|150|5.3|40|u|🥣|oats,rolled oats
cornflakes|Cornflakes with milk|1 cup|210|8.5|230|r|🥣|cornflakes,cereal,cereal with milk
bread|White bread|1 slice (30 g)|80|2.7|30|u|🍞|bread,toast,plain toast
brownbread|Whole wheat bread|1 slice (30 g)|75|3.7|30|u|🍞|brown bread,wheat bread,brown toast,atta bread
vegsandwich|Veg sandwich|1 sandwich (105 g)|175|4.8|105|r|🥪|tomato and cucumber sandwich,sandwich
cheesesandwich|Cheese toast sandwich|1 sandwich (125 g)|325|11.1|125|r|🥪|cheese sandwich,grilled cheese sandwich,grilled sandwich
eggsandwich|Egg sandwich|1 sandwich (105 g)|265|10.4|105|r|🥪
chickensandwich|Chicken sandwich|1 sandwich (115 g)|290|19.3|115|r|🥪
paneersandwich|Paneer sandwich, toasted|1 sandwich (180 g)|405|15.5|180|r|🥪|paneer sandwich
pancake|Pancake|1 pancake|85|2.4|38|u|🥞
egg|Boiled egg|1 egg|80|6.3|50|u|🥚|egg,anda,hard boiled egg
omelette|Omelette|1 egg omelette|130|6.4|65|r|🍳|omelet,omlet,egg omelette,masala omelette
friedegg|Fried egg|1 egg|125|6.3|50|r|🍳|half fry,sunny side up
eggbhurji|Egg bhurji|1 small bowl|130|6.8|100|r|🍳|scrambled egg,anda bhurji
dal|Dal|1 bowl (150 g)|145|6.8|150|r|🍲|dal tadka,dal fry,toor dal,yellow dal,mixed dal,varan,moong dal,masoor dal
chanadal|Chana dal|1 bowl (150 g)|155|6.4|150|r|🍲
dalmakhani|Dal makhani|1 bowl (150 g)|200|8.2|150|r|🍲|kali dal
rajma|Rajma|1 bowl (150 g)|185|8.8|150|r|🍲|kidney bean curry,rajma masala
chole|Chole|1 bowl (150 g)|215|8.4|150|r|🍲|chickpea curry,chana masala,chickpea
lobia|Lobia curry|1 bowl (150 g)|185|8.8|150|r|🍲|black eyed pea,chawli
sambar|Sambar|1 bowl (150 g)|130|6.5|150|u|🍲|sambhar
rasam|Rasam|1 bowl (150 g)|41|1.3|150|r|🍲
soyacurry|Soya chunks curry|1 bowl (150 g)|170|11.2|150|r|🍲|soya chunk,nutrela,soyabean
sprouts|Sprouts salad|1 bowl (150 g)|90|6.9|150|r|🥗|sprout,moong sprout,sprout chaat
mixveg|Mixed vegetable curry|1 cup|165|3.9|200|r|🍲|veg curry,mix veg,vegetable curry,sabzi with gravy
drysabzi|Dry vegetable sabzi|1 cup|145|2.7|150|r|🥘|sabzi,bhaji,vegetable
aloogobi|Aloo gobi|1 bowl (150 g)|155|3.3|150|r|🥘|potato cauliflower,gobi sabzi,cauliflower
aloomatar|Aloo matar|1 bowl (150 g)|145|3.9|150|r|🥘|potato pea
aloosabzi|Aloo sabzi|1 bowl (150 g)|140|2.6|150|r|🥘|potato curry,aloo bhaji,batata bhaji
aloomethi|Aloo methi|1 bowl (150 g)|170|3.8|150|r|🥘|methi sabzi
palakaloo|Aloo palak|1 bowl (150 g)|95|3.8|150|r|🥘|palak aloo
bhindi|Bhindi sabzi|1 bowl (150 g)|145|2.8|150|r|🥘|bhindi,okra,lady finger,bhindi fry,bhindi masala
baingan|Baingan bharta|1 bowl (150 g)|100|2.1|150|r|🍆|bharta,brinjal,eggplant
cabbage|Cabbage and peas|1 bowl (150 g)|95|2.9|150|r|🥬|patta gobi,cabbage sabzi,cabbage
mushroom|Mushroom matar|1 bowl (150 g)|100|4.6|150|r|🍄|mushroom curry,mushroom masala,mushroom
saag|Sarson ka saag|1 bowl (150 g)|125|5.5|150|r|🥬|saag
palakpaneer|Palak paneer|1 bowl (150 g)|150|8.1|150|u|🍲|spinach paneer
matarpaneer|Matar paneer|1 bowl (150 g)|195|7.8|150|r|🍲|pea paneer,paneer curry,paneer sabzi
pbm|Paneer butter masala|1 bowl (150 g)|265|9.1|150|r|🍲|paneer makhani,butter paneer
shahipaneer|Shahi paneer|1 bowl (150 g)|275|9.5|150|r|🍲
kadaipaneer|Kadai paneer|1 bowl (150 g)|185|6.5|150|r|🍲|kadhai paneer,karahi paneer
paneertikka|Paneer tikka|1 plate (200 g)|315|14.4|200|r|🍢|paneer shashlik
paneer|Paneer|50 g|150|8|50|u|🧀|raw paneer,cottage cheese
paneerroll|Paneer kathi roll|1 roll|415|13|150|r|🌯|paneer roll,kathi roll,paneer wrap,paneer frankie
chickencurry|Chicken curry|1 bowl (150 g)|185|19.8|150|r|🍗|chicken masala,chicken gravy
butterchicken|Butter chicken|1 bowl (150 g)|215|19.2|150|r|🍗|chicken makhani,murgh makhani
tandoorichicken|Tandoori chicken|1 piece (120 g)|170|21.6|120|r|🍗
chickenbreast|Chicken breast, cooked|100 g|165|31|100|u|🍗|chicken,grilled chicken,chicken breast,roast chicken
muttoncurry|Mutton curry|1 bowl (150 g)|195|19.1|150|r|🍖|rogan josh,mutton,lamb curry
keema|Keema matar|1 bowl (150 g)|205|16.1|150|r|🍖|keema
seekhkebab|Mutton seekh kebab|1 kebab (40 g)|80|7.8|40|r|🍢|seekh kebab,kebab
eggcurry|Egg curry|1 bowl (150 g)|165|7.2|150|r|🍲|anda curry,egg masala
fishcurry|Fish curry|1 bowl (150 g)|160|14.8|150|r|🐟|fish
friedfish|Fried fish|1 big piece|105|8.3|45|r|🐟|fish fry
fishtikka|Fish tikka|1 piece|46|7.8|35|r|🐟
prawncurry|Prawn curry|1 bowl (150 g)|170|16|150|r|🦐|prawn,shrimp
milk|Milk, full cream|1 glass (200 ml)|125|6.5|200|u|🥛|full fat milk,whole milk,buffalo milk
tonedmilk|Milk, toned|1 glass (200 ml)|105|6.8|200|u|🥛|milk,low fat milk,cow milk,toned milk,skimmed milk
curd|Curd|1 bowl (150 g)|90|5.2|150|u|🥣|plain curd,dahi,yogurt
greekyogurt|Greek yogurt|1 bowl (150 g)|145|13.5|150|u|🥣|greek curd,hung curd
raita|Cucumber raita|1 bowl (150 g)|80|4.6|150|r|🥣|raita
cheese|Cheese slice|1 slice (20 g)|75|3.6|20|u|🧀|cheese,cheese cube
butter|Butter|1 tsp (5 g)|36|0|5|u|🧈
ghee|Ghee|1 tsp (5 g)|44|0|5|u|🧈
oil|Cooking oil|1 tsp (5 g)|44|0|5|u|🫙|oil
whey|Whey protein|1 scoop (30 g)|105|23.4|30|u|💪|protein powder,protein shake,whey protein
banana|Banana|1 banana (120 g)|105|1.3|120|u|🍌|kela
apple|Apple|1 apple (150 g)|80|0.4|150|u|🍎|seb
orange|Orange|1 orange (130 g)|60|1.2|130|u|🍊|santra,mosambi
mango|Mango|1 cup (165 g)|100|1.4|165|u|🥭|aam
papaya|Papaya|1 bowl (150 g)|65|0.7|150|u|🍈|papita
grapes|Grapes|1 small bowl (100 g)|70|0.7|100|u|🍇|angoor
watermelon|Watermelon|1 bowl (200 g)|60|1.2|200|u|🍉|tarbooj
guava|Guava|1 guava (100 g)|70|2.5|100|u|🍐|amrud,peru
pomegranate|Pomegranate|1 bowl (100 g)|85|1.7|100|u|🍒|anar
pineapple|Pineapple|1 slice|42|0.5|84|u|🍍|ananas
chikoo|Chikoo|1 chikoo|85|0.4|100|u|🥝|sapota,chiku
custardapple|Custard apple|1 custard apple|130|2.9|140|u|🍏|sitaphal
avocado|Avocado|1 avocado (140 g)|225|2.8|140|u|🥑||0.5
dates|Medjool date|1 date (24 g)|65|0.4|24|u|🌴|date,khajur|2
fruitsalad|Fruit salad|1 bowl (150 g)|100|1.2|150|r|🍓|fruit bowl,fruit
almonds|Almonds|1 almond|6.9|0.3|1.2|u|🌰|badam,almond|10
cashews|Cashews|1 cashew|8.6|0.2|1.5|u|🥜|kaju,cashew|10
walnuts|Walnuts|1 walnut half|13|0.3|2|u|🌰|akhrot,walnut|4
peanuts|Peanuts, roasted|1 handful (30 g)|175|7.3|30|u|🥜|peanut,moongphali,groundnut
peanutbutter|Peanut butter|1 tbsp (16 g)|95|3.6|16|u|🥜
samosa|Samosa|1 samosa (65 g)|200|3.3|65|u|🥟
pakora|Pakora|1 pakora|38|1.2|14|r|🧆|bhajiya,bajji,bhajji,onion pakora|4
kachori|Kachori|1 kachori|180|4|45|r|🥟
batatavada|Batata vada|1 vada|100|2.5|50|r|🧆|aloo bonda,potato bonda,bonda
meduvada|Medu vada|1 vada|75|2.8|28|r|🍩|vada,urad vada|2
masalavada|Masala vada|1 vada|75|2.3|25|r|🧆|dal vada|2
dahivada|Dahi vada|1 vada|90|4.2|70|r|🥣|dahi bhalla,dahi bhalle|2
sabudanavada|Sabudana vada|1 vada|110|1.4|40|r|🧆|sago vada|2
dhokla|Dhokla|1 piece|80|3.1|40|r|🟨|khaman|2
vegpuff|Veg puff|1 puff|200|3.2|65|r|🥐|puff,patties
pavbhaji|Pav bhaji|1 plate|520|13.7|400|r|🍛
momo|Steamed momo|1 momo (25 g)|28|1.7|25|u|🥟|momos,dumpling,veg momo,chicken momo|6
maggi|Instant noodles|1 packet (70 g)|310|7.1|70|u|🍜|maggi,maggie,noodle,ramen
chowmein|Veg chowmein|1 plate (300 g)|390|10.6|300|r|🍜|chowmein,hakka noodle,veg noodle
chickenchowmein|Chicken chowmein|1 plate (300 g)|455|23.2|300|r|🍜|chicken noodle
pasta|Pasta|1 plate (260 g)|430|13.4|260|r|🍝|penne,white sauce pasta,red sauce pasta
pizza|Cheese pizza|1 slice (107 g)|285|12.2|107|u|🍕|pizza,margherita pizza,pizza slice
burger|Burger|1 burger (110 g)|290|14.6|110|u|🍔|hamburger,chicken burger,veg burger
fries|French fries|1 medium (115 g)|360|3.9|115|u|🍟|potato fries,finger chips,french fry
chips|Potato chips|1 small packet (30 g)|160|1.9|30|u|🥔|lays,wafers,crisps
popcorn|Popcorn, plain|1 bowl (25 g)|95|3.2|25|u|🍿|popcorn
cornsoup|Sweet corn soup|1 bowl (250 g)|80|1.6|250|r|🥣|soup,corn soup
greensalad|Green salad|1 bowl (150 g)|37|1.3|150|r|🥗|salad,tossed salad
biscuit|Plain biscuit|1 biscuit (12 g)|55|0.6|12|u|🍪|cookie,marie,parle g|2
cake|Cream cake|1 piece|185|2.5|65|u|🍰|cake,sponge cake
chocolatecake|Chocolate cake|1 piece|195|3.3|65|u|🍰|brownie
icecream|Ice cream|1 cup (200 ml)|230|3.9|110|u|🍨|icecream|0.5
kulfi|Kulfi|1 kulfi (60 g)|105|3.9|60|r|🍦
chocolate|Milk chocolate|1 small bar (25 g)|135|1.9|25|u|🍫|chocolate,dairy milk,chocolate bar
kheer|Rice kheer|1 bowl (150 g)|160|4.8|150|u|🍮|kheer,payasam
seviyan|Seviyan kheer|1 bowl (150 g)|180|5.9|150|r|🍮|semiya kheer,sevai
gajarhalwa|Gajar halwa|1 small bowl (100 g)|190|3.7|100|r|🥕|carrot halwa,gajar ka halwa
sujihalwa|Suji halwa|1 small bowl (100 g)|235|2.8|100|r|🍮|sheera,rava halwa,halwa
besanladoo|Besan ladoo|1 ladoo|170|3.2|35|r|🟡|ladoo,laddu,laddoo
tilladoo|Til ladoo|1 ladoo|115|2.1|25|r|🟤|sesame ladoo
kajukatli|Kaju katli|1 piece (15 g)|70|1.5|15|r|🔷|kaju barfi
barfi|Milk barfi|1 piece|130|2.4|45|u|⬜|burfi,mithai,sweet
chikki|Peanut chikki|1 piece (20 g)|95|2.4|20|r|🥜|chikki
chai|Chai with milk and sugar|1 cup|70|2.1|150|r|☕|chai,tea,milk tea,masala chai,tea with milk
chainosugar|Chai with milk, no sugar|1 cup|32|2.1|140|u|☕|tea without sugar,chai without sugar,sugar free chai
coffee|Coffee with milk and sugar|1 cup|105|4.3|150|r|☕|coffee,filter coffee,milk coffee,coffee with milk,cappuccino,latte
blackcoffee|Black coffee or green tea|1 cup|2|0.3|240|u|🍵|black coffee,green tea,black tea,americano
coldcoffee|Cold coffee with ice cream|1 tall glass|195|6.8|300|r|🥤|cold coffee,frappe
lassi|Sweet lassi|1 glass (200 ml)|115|3.5|200|r|🥛|lassi
chaas|Chaas|1 glass (250 ml)|46|2.6|250|u|🥛|buttermilk,salted lassi,mattha
bananashake|Banana shake|1 tall glass|220|7.6|300|r|🥤|banana milkshake
mangoshake|Mango shake|1 tall glass|200|7.4|310|r|🥤|mango milkshake
orangejuice|Orange juice, fresh|1 glass (200 ml)|95|1.5|200|u|🧃|orange juice,fruit juice,juice
nimbupani|Nimbu pani|1 glass|60|0.1|250|r|🍋|lemonade,lime juice,lemon water,shikanji
aampanna|Aam panna|1 tall glass|95|0.4|270|r|🥤
coconutwater|Coconut water|1 glass (200 ml)|38|1.4|200|u|🥥|nariyal pani
cola|Cola|1 can (330 ml)|145|0|330|u|🥤|coke,pepsi,thums up,sprite,7up,fanta,limca,cold drink,soft drink,soda
dietcola|Diet cola|1 can (330 ml)|7|0.4|330|u|🥤|diet coke,coke zero
hotchocolate|Hot chocolate|1 cup|150|7.1|195|r|☕
beer|Beer|1 small bottle (330 ml)|140|1.5|330|u|🍺
wine|Red wine|1 glass (150 ml)|130|0.1|150|u|🍷|wine,white wine
coconutchutney|Coconut chutney|1 tbsp|55|0.8|22|r|🥥|nariyal chutney
greenchutney|Green chutney|1 tbsp|6|0.4|20|r|🌿|coriander chutney,chutney,mint chutney
sugar|Sugar|1 tsp (4 g)|15|0|4|u|🧂
honey|Honey|1 tsp (7 g)|21|0|7|u|🍯|shahad
jam|Jam|1 tbsp (20 g)|55|0.1|20|u|🍓`.split('\n').map(r => { const [key, n, u, k, p, g, src, e, al, dq] = r.split('|'); return { key, n, u, k: +k, p: p === '' ? null : +p, g: +g || 0, src, e, dq: +dq || 1, names: [n, ...(al ? al.split(',') : [])] }; });

/* ---------- words: plurals and spellings that mean the same thing ---------- */
const SAME = { chapati: 'roti', chapatti: 'roti', chappati: 'roti', phulka: 'roti', fulka: 'roti', daal: 'dal', dhal: 'dal', parantha: 'paratha', prantha: 'paratha', parotta: 'paratha', dahi: 'curd', yogurt: 'curd', yoghurt: 'curd', sabji: 'sabzi', subzi: 'sabzi', subji: 'sabzi', biriyani: 'biryani', chawal: 'rice', anda: 'egg', doodh: 'milk', idly: 'idli', dosai: 'dosa', vadai: 'vada', wada: 'vada', pulav: 'pulao', pulaw: 'pulao', khichri: 'khichdi', chhole: 'chole', chana: 'chana', channa: 'chana', chhaas: 'chaas', chaach: 'chaas', laddu: 'ladoo', laddoo: 'ladoo', cheela: 'chilla', burfi: 'barfi', poori: 'puri', omelet: 'omelette', omlet: 'omelette', omlette: 'omelette', murgh: 'chicken', machli: 'fish', tea: 'chai', lauki: 'lauki', dalia: 'daliya', upama: 'upma', pohe: 'poha', poho: 'poha', ghiya: 'lauki', vegetable: 'veg', veggie: 'veg', vegetarian: 'veg' };
const SKIP = new Set(['of', 'the', 'some', 'my', 'had', 'ate', 'i']);
const words = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' ').filter(w => w && !SKIP.has(w)).map(w => { if (w.length > 3) w = /ies$/.test(w) ? w.slice(0, -3) + 'y' : /oes$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w; return SAME[w] || w; });
const join = s => words(s).join(' ');
FOODS.forEach(f => f.vs = f.names.map(words));

/* true when two words are one typing slip apart */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/* how well typed words fit one name: 100 is exact, 0 means some word has no match */
function fit(q, v, loose) {
  if (!q.length || !v.length) return 0; if (q.join(' ') === v.join(' ')) return 100; const used = new Set(); let got = 0, hit = 0;
  for (const w of q) { let best = 0, at = -1; v.forEach((x, i) => { if (used.has(i)) return; const s = x === w ? 1 : w.length > 1 && x.startsWith(w) ? .8 : w.length > 3 && near(w, x) ? .65 : 0; if (s > best) { best = s; at = i; } }); if (best) { used.add(at); got += best; hit++; } else if (!loose) return 0; }
  return loose ? (hit / q.length >= .5 ? hit / q.length * 20 : 0) : got / q.length * 60 + q.length / v.length * 25;
}

/* ---------- everything that can be logged: your foods first, then things you logged before, then the list ---------- */
const eaten = d => Object.entries(day(d).food || {}).filter(([, v]) => isObj(v)).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.at || 0) - (b.at || 0));
const kcal = x => (x.k || 0) * (x.q || 0);
const total = xs => Math.round(xs.reduce((a, x) => a + kcal(x), 0));
let bookCache = { v: -1 };
function foodBook() {
  if (bookCache.v === Store.version) return bookCache;
  const own = list('foods').reverse().map(f => ({ ...f, key: 'm:' + f.id, own: true, src: f.src || 'm', dq: 1, vs: [words(f.n)] })), past = {}, use = {}, from = addDays(today(), -60);
  for (const d of allDays()) {
    if (d < from) continue; for (const x of eaten(d)) {
      const key = x.f || 'x:' + join(x.n), u = use[key] = use[key] || { n: 0, m: {} }; u.n++; u.m[x.m] = (u.m[x.m] || 0) + 1; u.q = x.q; u.at = d;
      if (!x.f && x.u && join(x.n)) past[key] = { key, n: x.n, u: x.u, k: x.k, p: x.p ?? null, g: x.g || 0, e: x.e, src: x.s || 'm', dq: 1, vs: [words(x.n)] };
    }
  }
  const all = [...own, ...Object.values(past), ...FOODS]; return bookCache = { v: Store.version, all, use, by: Object.fromEntries(all.map(f => [f.key, f])) };
}
function findFoods(text, n = 7) {
  const q = words(text), b = foodBook(), rate = loose => b.all.map(f => { const s = Math.max(...f.vs.map(v => fit(q, v, loose))); return s ? [s + (f.own ? 8 : 0) + Math.min(5, (b.use[f.key] || { n: 0 }).n), f, s] : null; }).filter(Boolean).sort((x, y) => y[0] - x[0]).slice(0, n);
  const good = rate(false); return good.length ? { sure: true, exact: good.some(x => x[2] === 100), hits: good.map(x => x[1]) } : { sure: false, exact: false, hits: rate(true).slice(0, 4).map(x => x[1]) };
}

/* ---------- reading what was typed ---------- */
const AMOUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, half: .5, quarter: .25, ek: 1, aadha: .5, '½': .5, '¼': .25, '¾': .75 };
const UNIT = /^(cups?|bowls?|katoris?|vatis?|plates?|glass(?:es)?|pieces?|pcs?|slices?|scoops?|cans?|packets?|tbsps?|tsps?|tablespoons?|teaspoons?|servings?|portions?|handfuls?|small|medium|large|big)\s+(?:of\s+)?(?=\S)/i;
function readOne(raw) {
  let s = raw.trim(), q = 1, set = false, g = 0, gu = 'g', k = 0, m; if (findFoods(s, 1).exact) return { name: s, q, set, g, gu, k };
  if (m = /(\d+(?:\.\d+)?)\s*(?:kcal|cals?|calories?)\b/i.exec(s)) { k = +m[1]; s = s.replace(m[0], ' ').trim(); }
  if (m = /(\d+(?:\.\d+)?)\s*(kgs?|g|gms?|grams?|ml|l|lit(?:er|re)s?)\b/i.exec(s)) { g = +m[1] * (/^(k|l)/i.test(m[2]) ? 1000 : 1); if (/^(ml|l)/i.test(m[2])) gu = 'ml'; s = s.replace(m[0], ' ').trim(); }
  if (m = /^(\d+)\s+(\d)\s*\/\s*(\d)\s*/.exec(s)) { q = +m[1] + m[2] / m[3]; set = true; s = s.slice(m[0].length); }
  else if (m = /^(\d)\s*\/\s*(\d)\s*/.exec(s)) { q = m[1] / m[2]; set = true; s = s.slice(m[0].length); }
  else if (m = /^(\d+(?:\.\d+)?)\s*([½¼¾])?\s*(?:x\s+|×\s*)?/i.exec(s)) { q = +m[1] + (AMOUNT[m[2]] || 0); set = true; s = s.slice(m[0].length); }
  for (let i = 0; i < 2 && (m = /^([½¼¾]|[a-z]+)(?:\s+|$)/i.exec(s)) && AMOUNT[m[1].toLowerCase()] && s.length > m[0].length; i++) { q *= AMOUNT[m[1].toLowerCase()]; set = true; s = s.slice(m[0].length); }
  while (m = UNIT.exec(s)) { const rest = s.slice(m[0].length); if (findFoods(s, 1).exact || (/^(small|medium|large|big)/i.test(m[1]) && !findFoods(rest, 1).sure)) break; if (/^handful/i.test(m[1]) && !g) g = 30 * q; s = s.slice(m[0].length); }
  s = s.replace(/^of\s+/i, '');
  if (m = /\s*[x×(]?\s*(\d+(?:\.\d+)?)\s*\)?$/i.exec(s)) { const v = +m[1], rest = s.slice(0, m.index).trim(); if (rest) { if (v > 20) { if (!k) k = v; s = rest; } else if (!set) { q = v; set = true; s = rest; } } }
  s = s.replace(/^[\s.:-]+|[\s.:-]+$/g, ''); if (!s && set && !k && !g) { k = q; q = 1; }
  return { name: s, q: Math.min(50, Math.max(0, q)) || 1, set, g, gu, k: Math.min(9999, k) };
}
/* "dal rice" or "idli sambar": two foods typed side by side */
function sideBySide(name) {
  const w = name.split(/\s+/); for (let i = w.length - 1; i > 0; i--) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '); if (!findFoods(a, 1).exact) continue; if (findFoods(b, 1).exact) return [a, b]; const more = sideBySide(b); if (more) return [a, ...more]; } return null;
}
function readMeal(text) {
  const out = [], put = r => { if (!r.name && !r.k) return; out.push({ ...r, ...(r.name ? findFoods(r.name) : { sure: false, hits: [] }) }); };
  for (const part of String(text).replace(/(\d),(\d{3})(?!\d)/g, '$1$2').split(/[,;+&\n]+/)) {
    if (!part.trim()) continue; const r = readOne(part), f = r.name ? findFoods(r.name) : null;
    if (r.k || (f && f.sure)) { put(r); continue; }
    const bits = part.split(/\s+(?:and|with|aur|n)\s+/i).filter(x => x.trim());
    for (const b of bits) { const x = bits.length > 1 ? readOne(b) : r, two = !x.k && x.name && !findFoods(x.name, 1).sure ? sideBySide(x.name) : null; if (two) two.forEach((name, i) => put({ ...x, name, ...(i ? { q: 1, set: false, g: 0 } : {}) })); else put(x); }
  }
  return out.slice(0, 15);
}

/* ---------- amounts in words ---------- */
const FRAC = { .25: '¼', .5: '½', .75: '¾' };
const amount = q => { const w = Math.floor(q), r = Math.round((q - w) * 100) / 100; return FRAC[r] ? (w || '') + FRAC[r] : fmt(q); };
const many = w => /^(tbsp|tsp|g|ml)\b/.test(w) ? w : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's';
function portion(q, u) {
  if (!u) return ''; let m = /^([\d.]+) (g|ml)$/.exec(u); if (m) return `${fmt(+m[1] * q)} ${m[2]}`;
  m = /^([\d.]+) ([^()\d]+?)(?: \((\d+) (g|ml)\))?$/.exec(u); if (!m) return q === 1 ? u : `${amount(q)} × ${u}`;
  const n = +m[1] * q; return `${amount(n)} ${n > 1 ? many(m[2]) : m[2]}${m[3] ? ` (${fmt(Math.round(m[3] * q))} ${m[4]})` : ''}`;
}
/* one food and one typed amount, as an entry ready to save */
function entry(f, r) {
  const base = { n: f.n, e: f.e || '🍽️', s: f.src, ...(f.key && !f.key.startsWith('x:') ? { f: f.key } : {}) };
  if (r && r.g && f.g) return { ...base, u: `${Math.round(r.g)} ${r.gu}`, k: Math.round(f.k * r.g / f.g * 10) / 10, p: f.p == null ? null : Math.round(f.p * r.g / f.g * 10) / 10, q: 1 };
  return { ...base, u: f.u, k: f.k, p: f.p ?? null, q: r && r.set ? r.q : f.dq || 1 };
}
