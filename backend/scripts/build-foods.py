"""Builds web/src/features/nutrition/data/foods.json from USDA FoodData Central, SR Legacy (ADR 0044).

Usage: python -I backend/scripts/build-foods.py <FoodData_Central_sr_legacy_food_json_2018-04.json>
The file is inside the zip at https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip
(CC0 1.0). Download it into a new empty folder outside the repository: it is about 200 MB and is only read as data.
Values are per 100 g, as published; carbohydrates are "by difference", so they include fibre.
"""

import hashlib
import json
import sys
from pathlib import Path

# SHA-256 of the JSON file of the release of April 2018.
SHA256 = "70d4235ae3a2bdf48a7b9eaa1286a83fa67b6f3270436c9ce8b008213f500129"
OUTPUT = Path(__file__).resolve().parents[2] / "web/src/features/nutrition/data/foods.json"
# Nutrient numbers of FoodData Central.
NUTRIENTS = {"kcal": "208", "protein": "203", "carbs": "205", "fat": "204"}

# FDC id and the Italian name, chosen by hand: the name says the same food and state as the source's description.
# After «|», other words the same food is searched with.
FOODS = """
169736 Pasta di semola, cruda | spaghetti penne fusilli rigatoni maccheroni
169737 Pasta di semola, cotta | spaghetti penne fusilli rigatoni maccheroni
169738 Pasta integrale, cruda | spaghetti penne fusilli
168899 Pasta senza glutine di mais, cruda
169727 Pasta fresca, cruda
169728 Pasta fresca, cotta
169731 Pasta all'uovo secca, cruda
169732 Pasta all'uovo secca, cotta
169756 Riso bianco a chicco lungo, crudo
168878 Riso bianco a chicco lungo, cotto
169760 Riso bianco a chicco medio, crudo
169703 Riso integrale, crudo
173904 Fiocchi d'avena
168872 Crusca d'avena, cruda
169761 Farina di frumento bianca
168944 Farina integrale
169750 Farina di mais integrale
168867 Farina per polenta, gialla
170284 Orzo perlato, crudo
170285 Orzo perlato, cotto
169699 Couscous, crudo
169700 Couscous, cotto
168874 Quinoa, cruda
168917 Quinoa, cotta
170688 Bulgur, crudo
170286 Grano saraceno, crudo
169702 Miglio, crudo
172675 Baguette e pane francese
174913 Pane bianco
172688 Pane integrale
172684 Pane di segale
168013 Pane ai cereali
172816 Pane pita
167945 Focaccia
174987 Cornetto al burro
172746 Cracker salati
172749 Cracker integrali
172739 Fette croccanti di segale
170250 Gallette di riso integrale
174648 Corn flakes
171646 Granola fatta in casa
170026 Patate, crude
170033 Patate al forno senza buccia
168484 Patate dolci, lessate
171077 Petto di pollo, crudo
171477 Petto di pollo, arrosto
172385 Sovracoscia di pollo con pelle, cruda
173632 Ali di pollo senza pelle, crude
171116 Pollo macinato, crudo
171098 Petto di tacchino, crudo
171496 Petto di tacchino, arrosto
171505 Tacchino macinato, crudo
172410 Anatra senza pelle, cruda
171790 Manzo macinato magro (5% di grassi), crudo
174030 Manzo macinato (10% di grassi), crudo
171796 Manzo macinato (15% di grassi), crudo
174036 Manzo macinato (20% di grassi), crudo
171804 Scamone di manzo magro, crudo
171803 Filetto di manzo magro, crudo
175269 Fesa di vitello, cruda
175290 Vitello macinato, crudo
168249 Filetto di maiale, crudo
168251 Lonza di maiale, cruda
167853 Costine di maiale, crude
167812 Pancetta fresca di maiale, cruda
169190 Maiale macinato magro (4% di grassi), crudo
172521 Coniglio, crudo
172491 Lombata di agnello magra, cruda
169451 Fegato di manzo, crudo
171060 Fegato di pollo, crudo
173864 Prosciutto cotto a fette
173863 Prosciutto cotto magro a fette
174603 Salame tipo italiano, di maiale
168277 Bacon, crudo
175167 Salmone di allevamento, crudo
173686 Salmone selvaggio, crudo
173687 Salmone affumicato
171955 Merluzzo, crudo
171956 Merluzzo, cotto
174190 Baccalà secco sotto sale
175159 Tonno pinna gialla, crudo
173709 Tonno al naturale, sgocciolato
173708 Tonno sott'olio, sgocciolato
175142 Branzino (spigola), crudo
175153 Trota, cruda
175119 Sgombro, crudo
175139 Sardine sott'olio, sgocciolate
174182 Acciughe, crude
174183 Acciughe sott'olio, sgocciolate
173703 Pesce spada, crudo
174196 Sogliola e platessa, crude
175176 Tilapia, cruda
175116 Aringa, cruda
175179 Gamberi, crudi
174216 Cozze, crude
174214 Vongole, crude
174223 Calamari, crudi
174218 Polpo, crudo
173702 Surimi
171265 Latte intero
171267 Latte parzialmente scremato (2%)
170872 Latte parzialmente scremato (1%)
171269 Latte scremato
171284 Yogurt bianco intero
170886 Yogurt bianco magro
171304 Yogurt greco intero
170903 Yogurt greco magro
170894 Yogurt greco 0% di grassi
170845 Mozzarella
170847 Mozzarella light (latte parzialmente scremato)
170851 Ricotta di latte intero
171248 Ricotta parzialmente scremata
170848 Parmigiano
171247 Parmigiano grattugiato
171241 Gouda
171242 Gruviera
170843 Fontina
170850 Provolone
173420 Feta
172175 Formaggio erborinato
172177 Brie
173435 Caprino fresco
173418 Formaggio fresco spalmabile
172182 Fiocchi di latte magri (2%)
171287 Uovo intero, crudo
172183 Albume, crudo
172184 Tuorlo, crudo
173424 Uovo sodo
173430 Burro
170859 Panna da montare
171257 Panna acida
171413 Olio d'oliva | extravergine evo
172336 Olio di colza
171025 Olio di semi di girasole
171411 Olio di soia
171016 Olio di sesamo
171401 Strutto
171009 Maionese
170567 Mandorle
170187 Noci
170581 Nocciole
170184 Pistacchi, crudi
170162 Anacardi, crudi
170591 Pinoli
170182 Noci pecan
170569 Noci del Brasile
172430 Arachidi, crude
172470 Burro di arachidi
170556 Semi di zucca
170562 Semi di girasole
170150 Semi di sesamo
169414 Semi di lino
170554 Semi di chia
172421 Lenticchie, cotte
172420 Lenticchie, secche
173757 Ceci, cotti
173801 Ceci in scatola, sgocciolati e sciacquati
175203 Fagioli bianchi, cotti
173736 Fagioli borlotti, cotti
173735 Fagioli neri, cotti
173740 Fagioli rossi, cotti
170419 Piselli freschi, crudi
168574 Fave nel baccello, crude
172476 Tofu
172475 Tofu compatto
174272 Tempeh
168147 Glutine di frumento (per seitan)
172446 Latte di soia senza aggiunte
174832 Bevanda di mandorla senza zucchero
174289 Hummus
170457 Pomodori, crudi
170501 Pomodori schiacciati in scatola
170460 Passata di pomodoro
169247 Lattuga romana
169249 Lattuga a foglia
169248 Lattuga iceberg
169387 Rucola
168564 Radicchio
168412 Indivia
168462 Spinaci, crudi
170379 Broccoli, crudi
169967 Broccoli, lessati
169986 Cavolfiore, crudo
170397 Cavolfiore, lessato
170393 Carote, crude
170394 Carote, lessate
169291 Zucchine, crude
169228 Melanzane, crude
170108 Peperoni rossi, crudi
170427 Peperoni verdi, crudi
168409 Cetriolo con la buccia
169988 Sedano
170000 Cipolla, cruda
169230 Aglio
169246 Porri, crudi
169975 Cavolo cappuccio, crudo
170383 Cavoletti di Bruxelles, crudi
168421 Cavolo riccio, crudo
169991 Bietole, crude
169205 Carciofi, crudi
168389 Asparagi, crudi
169961 Fagiolini, crudi
169141 Fagiolini, lessati
169251 Funghi champignon, crudi
168448 Zucca, cruda
169145 Barbabietola, cruda
169276 Ravanelli
169385 Finocchio, crudo
169998 Mais dolce
171688 Mele
173944 Banane
169097 Arance
169105 Mandarini
168195 Clementine
169118 Pere
169928 Pesche
169914 Pesche noci
171697 Albicocche
171719 Ciliegie
169949 Prugne
174683 Uva
167762 Fragole
167755 Lamponi
171711 Mirtilli
173946 More
168153 Kiwi
169124 Ananas
169092 Melone
167765 Anguria | cocomero
173021 Fichi
169910 Mango
169134 Melagrana
171705 Avocado
167746 Limone senza buccia
167747 Succo di limone
169098 Spremuta d'arancia
173933 Succo di mela
168165 Uvetta
168162 Prugne secche
173941 Albicocche secche
174665 Fichi secchi
171726 Datteri
169094 Olive nere in salamoia
169096 Olive verdi in salamoia
169655 Zucchero
168833 Zucchero di canna
169640 Miele
169661 Sciroppo d'acero
169641 Marmellata
168000 Crema spalmabile alle nocciole
167587 Cioccolato al latte
170272 Cioccolato fondente 60-69%
170273 Cioccolato fondente 70-85%
169593 Cacao amaro in polvere
174981 Fette biscottate
170317 Pizza al formaggio, surgelata, cotta
174950 Biscotti al burro
172706 Pan di Spagna confezionato
167575 Gelato alla vaniglia
168809 Gelato al cioccolato
167577 Sorbetto all'arancia
169677 Patatine in busta
167959 Popcorn senza condimento
167555 Salatini tipo pretzel
173180 Proteine del siero di latte in polvere
173181 Proteine della soia in polvere
171890 Caffè
174125 Caffè espresso decaffeinato
171891 Caffè espresso
173227 Tè
168746 Birra
173190 Vino rosso
174837 Vino bianco
174852 Bibita alla cola
168556 Ketchup
172234 Senape
172241 Aceto balsamico
172240 Aceto di vino rosso
173468 Sale
"""


def main(source: Path) -> None:
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        sys.exit("Not the expected file: its SHA-256 differs.")
    foods = {f["fdcId"]: f for f in json.loads(raw)["SRLegacyFoods"]}
    rows = []
    for line in FOODS.strip().splitlines():
        number, named = line.split(" ", 1)
        name, _, also = (part.strip() for part in named.partition("|"))
        amounts = {n["nutrient"]["number"]: n.get("amount") for n in foods[int(number)]["foodNutrients"]}
        values = {key: amounts.get(code) for key, code in NUTRIENTS.items()}
        if any(v is None for v in values.values()):
            sys.exit(f"{number} {name}: a value is missing in the source.")
        row = {"id": int(number), "name": name, **{k: round(max(v, 0), 1) for k, v in values.items()}}
        rows.append({**row, "also": also} if also else row)
    if len({r["id"] for r in rows}) != len(rows) or len({r["name"] for r in rows}) != len(rows):
        sys.exit("The same food or name twice.")
    rows.sort(key=lambda r: r["name"].casefold())
    lines = ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(f"[\n{lines}\n]\n", encoding="utf-8", newline="\n")
    # The chosen rows next to the source's words, to check the names by eye.
    for r in rows:
        print(r["id"], r["name"], "|", foods[r["id"]]["description"], "|", r["kcal"], r["protein"], r["carbs"], r["fat"])


if __name__ == "__main__":
    main(Path(sys.argv[1]))
