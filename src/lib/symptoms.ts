export interface SymptomDef {
  key: string;
  category: string;
  emoji: string;
  labelKey: string;
}

export const CATEGORIES = [
  { id: "head", emoji: "🧠", labelKey: "cat_head" },
  { id: "belly", emoji: "🫃", labelKey: "cat_belly" },
  { id: "body", emoji: "💪", labelKey: "cat_body" },
  { id: "sleep", emoji: "😴", labelKey: "cat_sleep" },
  { id: "other", emoji: "🫀", labelKey: "cat_other" },
] as const;

export const SYMPTOMS: SymptomDef[] = [
  { key: "head.migraine", category: "head", emoji: "💢", labelKey: "s_head_migraine" },
  { key: "head.dizzy", category: "head", emoji: "🌀", labelKey: "s_head_dizzy" },
  { key: "head.headache", category: "head", emoji: "🤕", labelKey: "s_head_headache" },
  { key: "head.brainfog", category: "head", emoji: "🌫️", labelKey: "s_head_brainfog" },

  { key: "belly.nausea", category: "belly", emoji: "🤢", labelKey: "s_belly_nausea" },
  { key: "belly.bloat", category: "belly", emoji: "🎈", labelKey: "s_belly_bloat" },
  { key: "belly.pain", category: "belly", emoji: "😣", labelKey: "s_belly_pain" },
  { key: "belly.diarrhea", category: "belly", emoji: "🚽", labelKey: "s_belly_diarrhea" },
  { key: "belly.constip", category: "belly", emoji: "🪨", labelKey: "s_belly_constip" },

  { key: "body.fatigue", category: "body", emoji: "😴", labelKey: "s_body_fatigue" },
  { key: "body.muscle", category: "body", emoji: "💪", labelKey: "s_body_muscle" },
  { key: "body.joint", category: "body", emoji: "🦴", labelKey: "s_body_joint" },
  { key: "body.stiff", category: "body", emoji: "🧊", labelKey: "s_body_stiff" },

  { key: "sleep.insomnia", category: "sleep", emoji: "😶", labelKey: "s_sleep_insomnia" },
  { key: "sleep.drowsy", category: "sleep", emoji: "😪", labelKey: "s_sleep_drowsy" },
  { key: "sleep.norest", category: "sleep", emoji: "😤", labelKey: "s_sleep_norest" },

  { key: "other.palpit", category: "other", emoji: "💓", labelKey: "s_other_palpit" },
  { key: "other.breath", category: "other", emoji: "😮‍💨", labelKey: "s_other_breath" },
  { key: "other.fever", category: "other", emoji: "🌡️", labelKey: "s_other_fever" },
  { key: "other.rash", category: "other", emoji: "🔴", labelKey: "s_other_rash" },
  { key: "other.itch", category: "other", emoji: "😖", labelKey: "s_other_itch" },
];

export function symptomsByCategory(catId: string) {
  return SYMPTOMS.filter((s) => s.category === catId);
}

/** Body areas offered when logging muscle pain ("body.muscle"). */
export const MUSCLE_PARTS: { id: string; labelKey: string }[] = [
  { id: "neck", labelKey: "s_part_neck" },
  { id: "shoulder", labelKey: "s_part_shoulder" },
  { id: "back", labelKey: "s_part_back" },
  { id: "dorsal", labelKey: "s_part_dorsal" },
  { id: "lumbar", labelKey: "s_part_lumbar" },
  { id: "chest", labelKey: "s_part_chest" },
  { id: "arms", labelKey: "s_part_arms" },
  { id: "legs", labelKey: "s_part_legs" },
];

export const MUSCLE_PREFIX = "body.muscle.";

/** Returns the muscle-part id if `key` is a muscle sub-entry (e.g. "body.muscle.neck"). */
export function musclePartOf(key: string): string | null {
  if (!key.startsWith(MUSCLE_PREFIX)) return null;
  const part = key.slice(MUSCLE_PREFIX.length);
  return MUSCLE_PARTS.some((p) => p.id === part) ? part : null;
}

export function findSymptom(key: string) {
  const direct = SYMPTOMS.find((s) => s.key === key);
  if (direct) return direct;
  // Muscle pain logged with a body area resolves to its base symptom.
  if (musclePartOf(key)) return SYMPTOMS.find((s) => s.key === "body.muscle");
  return undefined;
}

/** Human label for a symptom entry, resolving muscle sub-entries. */
export function symptomLabel(
  key: string,
  customLabel: string | undefined,
  t: (k: string) => string
): string {
  if (customLabel) return customLabel;
  const part = musclePartOf(key);
  if (part) {
    const p = MUSCLE_PARTS.find((x) => x.id === part);
    if (p) return `${t("s_body_muscle")} · ${t(p.labelKey)}`;
  }
  const def = findSymptom(key);
  return def ? t(def.labelKey) : key;
}

export const WB_FACES: Record<number, { emoji: string; key: string }> = {
  5: { emoji: "😄", key: "wb_5" },
  4: { emoji: "😐", key: "wb_4" },
  3: { emoji: "😟", key: "wb_3" },
  2: { emoji: "😣", key: "wb_2" },
  1: { emoji: "😫", key: "wb_1" },
};

export const INTENSITY_DOTS: Record<"low" | "mid" | "high", number> = { low: 1, mid: 2, high: 3 };

export interface SymptomGroup<T extends { key: string; customLabel?: string }> {
  baseKey: string;
  /** Entry logged directly on the base symptom (no sub-area). */
  main?: T;
  /** Sub-area entries, e.g. muscle parts. */
  parts: { partId: string; entry: T }[];
}

/** Groups day entries so sub-areas (e.g. "body.muscle.neck") sit under their base symptom. */
export function groupSymptoms<T extends { key: string; customLabel?: string }>(entries: T[]): SymptomGroup<T>[] {
  const groups: SymptomGroup<T>[] = [];
  const byKey = new Map<string, SymptomGroup<T>>();
  for (const e of entries) {
    const part = e.customLabel ? null : musclePartOf(e.key);
    const baseKey = part ? "body.muscle" : e.key;
    let g = byKey.get(baseKey);
    if (!g) {
      g = { baseKey, parts: [] };
      byKey.set(baseKey, g);
      groups.push(g);
    }
    if (part) g.parts.push({ partId: part, entry: e });
    else g.main = e;
  }
  return groups;
}
