"""Builds src/main/resources/catalog/exercises.json from the text data of exercises-dataset (ADR 0042).

Usage: python -I backend/scripts/build-catalog.py <checkout>/data
The checkout must be https://github.com/hasaneyldrm/exercises-dataset at COMMIT. Only data/ is read, as data: never
videos/, images/ or previews/ (their licence forbids this use) and nothing of that repository is executed.
"""

import hashlib
import json
import re
import sys
from pathlib import Path

COMMIT = "c461d622fa3788ce51f6ace7cfb3131d110ecdc7"
# SHA-256 of the files at COMMIT, with LF line endings.
SHA256 = {
    "exercises.json": "188d5a88747bc707f7a99552279b444669591ffdbdf56cd0a04c4060754b459b",
    "i18n/it.json": "a488bde1f6b745d6c96aac21563eaafecba8b21fffdef9c69bd9709cfee8a521",
}
# The licence link is added by the interface.
ATTRIBUTION = "Testo adattato dai dati © MoveKit, licenza CC BY 4.0."
OUTPUT = Path(__file__).resolve().parent.parent / "src/main/resources/catalog/exercises.json"

# The common exercises: Italian title where the dataset's one is unusual (None keeps it), plus the names the coach and
# the user may use, Hevy's English ones first of all. These aliases belong to their exercise only.
NAMES = {
    "barbell-bench-press": ("Panca piana con bilanciere", ["Bench Press (Barbell)", "Panca piana"]),
    "dumbbell-bench-press": ("Panca piana con manubri", ["Bench Press (Dumbbell)"]),
    "barbell-incline-bench-press": ("Panca inclinata con bilanciere", ["Incline Bench Press (Barbell)", "Panca inclinata"]),
    "dumbbell-incline-bench-press": ("Panca inclinata con manubri", ["Incline Bench Press (Dumbbell)"]),
    "barbell-squat": ("Squat con bilanciere", ["Squat (Barbell)", "Squat"]),
    "front-squat": (None, ["Front Squat"]),
    "barbell-deadlift": (None, ["Deadlift (Barbell)", "Stacco da terra", "Stacco"]),
    "barbell-romanian-deadlift": (None, ["Romanian Deadlift (Barbell)", "Stacco rumeno"]),
    "lat-pulldown": (None, ["Lat Pulldown (Cable)", "Lat machine"]),
    "machine-leg-press": ("Leg press", ["Leg Press (Machine)", "Pressa"]),
    "front-plank": ("Plank", ["Front Plank"]),
    "barbell-bent-over-row-overhand": ("Rematore con bilanciere", ["Bent Over Row (Barbell)", "Rematore"]),
    "barbell-bent-over-row": ("Rematore con bilanciere a presa supina", []),
    "barbell-overhead-press": ("Military press con bilanciere", ["Overhead Press (Barbell)", "Military press", "Lento avanti"]),
    "pull-ups": ("Trazioni alla sbarra", ["Pull Up", "Trazioni"]),
    "chin-ups": (None, ["Chin Up"]),
    "parralel-bar-dips": (None, ["Triceps Dip", "Chest Dip", "Dip"]),
    "push-up": (None, ["Push Up", "Flessioni"]),
    "machine-leg-extension": ("Leg extension", ["Leg Extension (Machine)"]),
    "lying-leg-curl": (None, ["Lying Leg Curl (Machine)"]),
    "seated-leg-curl": (None, ["Seated Leg Curl (Machine)"]),
    "barbell-hip-thrust": (None, ["Hip Thrust (Barbell)"]),
    "machine-seated-cable-row": (None, ["Seated Cable Row - V Grip (Cable)", "Seated Row (Cable)", "Pulley basso"]),
    "dumbbell-row-unilateral": (None, ["Dumbbell Row"]),
    "dumbbell-curl": (None, ["Bicep Curl (Dumbbell)", "Curl con manubri"]),
    "cable-bar-curl": (None, ["Bicep Curl (Cable)"]),
    "standing-calf-raise-machine": (None, ["Calf Raise"]),
    "barbell-curl": (None, ["Bicep Curl (Barbell)"]),
    "dumbbell-hammer-curl": (None, ["Hammer Curl (Dumbbell)"]),
    "cable-rope-pushdown": (None, ["Triceps Rope Pushdown"]),
    "cable-bar-pushdown": (None, ["Triceps Pushdown", "Triceps Pushdown (Cable - Straight Bar)"]),
    "dumbbell-lateral-raise": (None, ["Lateral Raise (Dumbbell)", "Alzate laterali", "Lateral Raise"]),
    "dumbbell-seated-overhead-press": (None, ["Seated Shoulder Press (Dumbbell)", "Shoulder Press (Dumbbell)"]),
    "machine-pec-fly": ("Pectoral machine", ["Butterfly (Pec Deck)", "Chest Fly (Machine)"]),
    "machine-chest-press": (None, ["Chest Press (Machine)", "Chest press"]),
    "machine-face-pulls": (None, ["Face Pull"]),
    "machine-hack-squat": (None, ["Hack Squat (Machine)"]),
    "dumbbell-goblet-squat": (None, ["Goblet Squat"]),
}

# Aliases of the dataset that name another exercise.
WRONG_ALIASES = {"dumbbell-deadlift": {"Dumbbell Romanian Deadlift"}}

# Where the dataset's first muscle is not the one a gym gives the exercise.
PRIMARY_MUSCLES = {"machine-leg-press": "quadriceps", "dumbbell-row-unilateral": "upper_back",
    "dumbbell-row-bilateral": "upper_back", "inverted-row": "upper_back"}

# The short list the coach is given (ChatContextService): the exercises of an ordinary gym and home program.
BASICS = """
barbell-bench-press dumbbell-bench-press barbell-incline-bench-press dumbbell-incline-bench-press machine-chest-press
incline-machine-chest-press machine-pec-fly cable-pec-fly dumbbell-chest-fly push-up incline-push-up
pull-ups chin-ups machine-assisted-pull-up lat-pulldown neutral-grip-lat-pulldown machine-seated-cable-row
wide-grip-seated-cable-row barbell-bent-over-row-overhand dumbbell-row-unilateral chest-supported-dumbbell-row
machine-neutral-row straight-arm-lat-pulldown machine-back-extension back-extension
barbell-overhead-press dumbbell-seated-overhead-press selectorized-overhead-press-machine dumbbell-lateral-raise
leaning-cable-lateral-raise machine-lateral-raise dumbbell-rear-delt-fly reverse-pec-deck machine-face-pulls
barbell-shrug dumbbell-shrug
barbell-curl dumbbell-curl dumbbell-hammer-curl dumbbell-incline-curl ez-bar-preacher-curl machine-preacher-curl
cable-bar-curl
cable-rope-pushdown cable-bar-pushdown cable-rope-overhead-tricep-extension barbell-skullcrusher
barbell-close-grip-bench-press parralel-bar-dips bench-dips assisted-dip-machine
barbell-wrist-curl
barbell-squat front-squat smith-machine-squat machine-leg-press machine-hack-squat dumbbell-goblet-squat
bodyweight-squat bulgarian-split-squat dumbbell-walking-lunges dumbbell-reverse-lunge bodyweight-reverse-lunge
dumbbell-step-up-low machine-leg-extension wall-sit
barbell-deadlift barbell-romanian-deadlift dumbbell-deadlift sumo-deadlift lying-leg-curl seated-leg-curl
barbell-hip-thrust machine-hip-thrust glute-bridge single-leg-glute-bridge glute-kickback-machine kettlebell-swing
machine-hip-abduction machine-hip-adduction
standing-calf-raise-machine calf-raise-seated leg-press-calf-raise
front-plank elbow-side-plank crunches machine-crunch kneeling-cable-crunch hanging-knee-raises hanging-leg-raise
reverse-crunch dead-bug cable-pallof-press dumbbell-farmer-carry
treadmill-run incline-treadmill-walk indoor-cycling-spin rowing-machine-steady-state elliptical stair-climber
""".split()

MUSCLES = {
    "Adductors": "adductors",
    "Back": "upper_back",
    "Biceps": "biceps",
    "Calves": "calves",
    "Chest": "chest",
    "Core": "abdominals",
    "Forearms": "forearms",
    "Glutes": "glutes",
    "Hamstrings": "hamstrings",
    "Lower Back": "lower_back",
    "Neck": "neck",
    "Quadriceps": "quadriceps",
    "Shoulders": "shoulders",
    "Tibialis": "other",  # Hevy has no key for it
    "Trapezius": "traps",
    "Triceps": "triceps",
}
VERTICAL_PULL = re.compile(r"pull[ -]?ups?\b|chin[ -]?ups?\b|pull[ -]?down|pullover|\blat\b", re.I)

# The first of these that an exercise needs is its equipment for Hevy's key.
EQUIPMENT = [
    ("Barbell", "barbell"),
    ("Dumbbell", "dumbbell"),
    ("Kettlebell", "kettlebell"),
    ("Machine", "machine"),
    ("Cable Machine", "machine"),
    ("Weight Plate", "plate"),
    ("Band", "resistance_band"),
    ("Suspension Straps", "suspension"),
]
# Things one leans on: an exercise needing only these is a bodyweight one.
SUPPORTS = {"Bodyweight", "Bench", "Box", "Chair", "Wall", "Pull-up Bar", "Dip Bars", "Squat Rack", "Towel"}
LOADS = {"barbell", "dumbbell", "kettlebell", "machine", "plate"}
OTHER_LOADS = {"Sled", "Medicine Ball", "Landmine", "Backpack", "Wrist Roller"}

# Where the rules of kind() read the name or the force type wrong.
KINDS = {
    "burpee": "bodyweight_reps",
    "side-plank-lateral-raise": "weight_reps",
    "high-knees-running": "duration",
    "barbell-front-rack-position-hold": "weight_duration",
    "barbell-spinal-jefferson-curl": "weight_reps",
    "dumbbell-spinal-jefferson-curl": "weight_reps",
    "kettlebell-spinal-jefferson-curl": "weight_reps",
    "bodyweight-spinal-jefferson-curl": "bodyweight_reps",
}


def equipment(record):
    needed = set(record["equipment"])
    if "Bodyweight" in needed or record["name"].startswith("Bodyweight"):
        return "none"
    for name, key in EQUIPMENT:
        if name in needed:
            return key
    return "none" if needed <= SUPPORTS else "other"


def kind(record, gear):
    """Hevy's exercise kind: it decides which fields a set has."""
    name = record["name"]
    patterns = record["movementPattern"]
    loaded = gear in LOADS or bool(OTHER_LOADS & set(record["equipment"]))
    if record["slug"] in KINDS:
        return KINDS[record["slug"]]
    if "Carry" in patterns:
        return "short_distance_weight" if loaded else "duration"
    if "Cardio" in patterns:
        moves = re.search(r"\b(run|walk|cycl|bike|row|swim|ski|elliptical|hik)", name, re.I)
        return "distance_duration" if moves else "duration"
    if record["forceType"] == "static":
        return "weight_duration" if loaded else "duration"
    if "Stretch" in patterns:
        return "duration"
    if "Assisted" in name and gear == "machine":
        return "bodyweight_assisted_reps"
    if loaded:
        return "weight_reps"
    if gear in ("resistance_band", "other"):
        return "reps_only"
    return "bodyweight_reps"


def muscle(name, record):
    if name == "Back" and VERTICAL_PULL.search(record["name"]):
        return "lats"
    return MUSCLES[name]


def primary_muscle(record):
    if record["slug"] in PRIMARY_MUSCLES:
        return PRIMARY_MUSCLES[record["slug"]]
    if "Cardio" in record["movementPattern"]:
        return "cardio"
    if "Hip Abduction" in record["movementPattern"]:
        return "abductors"
    return muscle(record["primaryMuscles"][0], record)


def load(data, name):
    content = (data / name).read_bytes().replace(b"\r\n", b"\n")
    found = hashlib.sha256(content).hexdigest()
    if found != SHA256[name]:
        sys.exit(f"{name} is not the file of commit {COMMIT}: sha256 {found}")
    return json.loads(content)


def unique(names, taken):
    """The names in order, without those already in {@code taken} (case ignored)."""
    result = []
    for name in names:
        if name.casefold() not in taken:
            taken.add(name.casefold())
            result.append(name)
    return result


def build(data):
    records = load(data, "exercises.json")
    italian = load(data, "i18n/it.json")
    texts = italian["exercises"]
    slugs = {r["slug"] for r in records}
    unknown = sorted((set(NAMES) | set(BASICS) | set(KINDS) | set(WRONG_ALIASES) | set(PRIMARY_MUSCLES)) - slugs)
    if unknown:
        sys.exit(f"Slugs not in the dataset: {unknown}")

    titles = {slug: NAMES.get(slug, (None,))[0] or texts[slug]["name"] for slug in slugs}
    if len({t.casefold() for t in titles.values()}) != len(titles):
        sys.exit("Two exercises have the same title: fix NAMES")
    # A title, an English name or a pinned alias names one exercise: nobody else can claim it as an alias.
    reserved = {t.casefold() for t in titles.values()} | {r["name"].casefold() for r in records}
    pinned = {a.casefold() for _, aliases in NAMES.values() for a in aliases}

    result = []
    for record in sorted(records, key=lambda r: titles[r["slug"]].casefold()):
        slug = record["slug"]
        text = texts[slug]
        gear = equipment(record)
        primary = primary_muscle(record)
        others_first = record["primaryMuscles"][0 if slug in PRIMARY_MUSCLES else 1 :]
        secondary = [muscle(m, record) for m in others_first + record["secondaryMuscles"]]
        taken = {titles[slug].casefold()}
        aliases = unique(NAMES.get(slug, (None, []))[1], taken)
        aliases += unique([record["name"]], taken)
        others = [texts[slug]["name"], *text["aliases"], *record["aliases"]]
        wrong = {a.casefold() for a in WRONG_ALIASES.get(slug, set())}
        aliases += unique([a for a in others if a.casefold() not in reserved | pinned | wrong], taken)
        result.append(
            {
                "id": f"gx-{slug}",
                "title": titles[slug],
                "type": kind(record, gear),
                "primaryMuscleGroup": primary,
                "secondaryMuscleGroups": [m for m in dict.fromkeys(secondary) if m != primary],
                "equipment": gear,
                "aliases": aliases,
                "basic": slug in BASICS,
                "description": text["description"],
                "instructions": text["instructions"],
                "difficulty": record["difficulty"],
                "attribution": ATTRIBUTION,
            }
        )
    return result


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    exercises = build(Path(sys.argv[1]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    # One exercise per line: a change of one shows as one line.
    lines = ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in exercises)
    OUTPUT.write_text(f"[\n{lines}\n]\n", encoding="utf-8", newline="\n")
    print(f"{len(exercises)} exercises, {sum(e['basic'] for e in exercises)} basic -> {OUTPUT}")


if __name__ == "__main__":
    main()
