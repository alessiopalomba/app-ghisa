// Italian names for what Hevy reports in English. Unknown values are shown as Hevy gives them.
const MUSCLES: Record<string, string> = {
  abdominals: 'Addominali',
  abductors: 'Abduttori',
  adductors: 'Adduttori',
  biceps: 'Bicipiti',
  calves: 'Polpacci',
  cardio: 'Cardio',
  chest: 'Petto',
  forearms: 'Avambracci',
  full_body: 'Corpo intero',
  glutes: 'Glutei',
  hamstrings: 'Femorali',
  lats: 'Dorsali',
  lower_back: 'Lombari',
  neck: 'Collo',
  other: 'Altro',
  quadriceps: 'Quadricipiti',
  shoulders: 'Spalle',
  traps: 'Trapezi',
  triceps: 'Tricipiti',
  upper_back: 'Parte alta schiena',
}

const EQUIPMENT: Record<string, string> = {
  none: 'Nessuno (corpo libero)',
  barbell: 'Bilanciere',
  dumbbell: 'Manubri',
  kettlebell: 'Kettlebell',
  machine: 'Macchina',
  plate: 'Disco',
  resistance_band: 'Elastico',
  suspension: 'Cinghie in sospensione',
  other: 'Altro',
}

const DIFFICULTY: Record<string, string> = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzato',
}

export const equipmentLabel = (key: string): string => EQUIPMENT[key] ?? key
export const difficultyLabel = (key: string): string => DIFFICULTY[key] ?? key

const SET_TYPES: Record<string, string> = {
  normal: 'Normale',
  warmup: 'Riscaldamento',
  failure: 'Cedimento',
  dropset: 'Dropset',
}

const MEASUREMENTS: Record<string, string> = {
  weight_kg: 'Peso (kg)',
  fat_percent: 'Massa grassa (%)',
  neck_cm: 'Collo (cm)',
  shoulder_cm: 'Spalle (cm)',
  chest_cm: 'Petto (cm)',
  left_bicep_cm: 'Bicipite sx (cm)',
  right_bicep_cm: 'Bicipite dx (cm)',
  left_forearm_cm: 'Avambraccio sx (cm)',
  right_forearm_cm: 'Avambraccio dx (cm)',
  abdomen: 'Addome (cm)',
  waist: 'Vita (cm)',
  hips: 'Fianchi (cm)',
  left_thigh_cm: 'Coscia sx (cm)',
  right_thigh_cm: 'Coscia dx (cm)',
  left_calf_cm: 'Polpaccio sx (cm)',
  right_calf_cm: 'Polpaccio dx (cm)',
}

export const muscleLabel = (key: string | null): string => (key == null ? 'Non classificato' : (MUSCLES[key] ?? key))
export const setTypeLabel = (type: string): string => SET_TYPES[type] ?? type
export const measurementLabel = (key: string): string => MEASUREMENTS[key] ?? key

export const MUSCLE_KEYS = Object.keys(MUSCLES)

export const INJURY_KINDS: Record<string, string> = {
  MUSCLE: 'Muscolo',
  TENDON: 'Tendine',
  JOINT: 'Articolazione',
  BONE: 'Osso',
  OTHER: 'Altro',
}
export const INJURY_STATUSES: Record<string, string> = {
  ACTIVE: 'In corso',
  RECOVERING: 'In recupero',
  RESOLVED: 'Risolto',
}
export const ESTIMATE_SOURCES: Record<string, string> = {
  DOCTOR: 'Stima del medico',
  CLAUDE: 'Stima di Claude, non medica',
}

export const CAN_RESUME: Record<string, string> = {
  NOT_YET: 'Per ora non riprendere la zona',
  CAREFULLY: 'Puoi riprendere con cautela',
  YES: 'Puoi riprendere',
}
