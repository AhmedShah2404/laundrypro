export type GarmentCartLineLite = {
  id: string;
  titleText?: string;
  titleKey?: string;
  garmentKey: string;
  quantity: number;
};

export type GarmentLineStage =
  | 'received'
  | 'prep'
  | 'wash'
  | 'press'
  | 'qa'
  | 'ready'
  | 'bagged';

export type GarmentLineProgress = {
  lineId: string;
  title: string;
  stage: GarmentLineStage;
  stageLabel: string;
};

const STAGE_META: Record<GarmentLineStage, string> = {
  received: 'Received at facility',
  prep: 'Sorted & inspected',
  wash: 'In wash cycle',
  press: 'At pressing',
  qa: 'Quality check',
  ready: 'Ready for delivery',
  bagged: 'Packed for route',
};

const DEFAULT_STAGE: GarmentLineStage[] = ['received', 'prep', 'wash', 'press', 'qa', 'ready', 'bagged'];

/** Deterministic “where is my suit?” stages for demo / pilot UX. */
export function buildGarmentProgressFromLines(lines: GarmentCartLineLite[]): GarmentLineProgress[] {
  return lines.flatMap((line) => {
    const title = line.titleText ?? line.titleKey ?? line.garmentKey;
    return Array.from({ length: Math.max(1, line.quantity) }, (_, idx) => {
      const slug = `${line.id}-${idx}`;
      const h = [...slug].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const stage = DEFAULT_STAGE[h % DEFAULT_STAGE.length]!;
      return {
        lineId: `${line.id}_${idx}`,
        title: line.quantity > 1 ? `${title} (${idx + 1}/${line.quantity})` : title,
        stage,
        stageLabel: STAGE_META[stage],
      };
    });
  });
}
