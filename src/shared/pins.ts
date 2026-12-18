import type {
  AccentColor,
  Annotation,
  ArrowAnnotation,
  BlurAnnotation,
  BoxAnnotation,
  BoxFill,
  PinAnnotation,
  RedactColor,
  RedactStyle,
  SpotlightAnnotation,
  SpotlightDim,
  StrokeSize,
  TextAnnotation,
} from './types';

let idCounter = 0;

export function createAnnotationId(prefix = 'ann'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function getNextPinNumber(annotations: Annotation[]): number {
  let max = 0;
  for (const item of annotations) {
    if (item.kind === 'pin' && item.number > max) {
      max = item.number;
    }
    if (item.kind === 'box' && item.pinNumber && item.pinNumber > max) {
      max = item.pinNumber;
    }
  }
  return max + 1;
}

/**
 * Re-numbers all numbered annotations (pins and numbered boxes) cleanly from 1..N
 * preserving their existing order.
 */
export function renumberAnnotations(annotations: Annotation[]): Annotation[] {
  let current = 1;
  return annotations.map((item) => {
    if (item.kind === 'pin') {
      const next = { ...item, number: current };
      current += 1;
      return next;
    }
    if (item.kind === 'box' && typeof item.pinNumber === 'number') {
      const next = { ...item, pinNumber: current };
      current += 1;
      return next;
    }
    return item;
  });
}

export function addPin(
  annotations: Annotation[],
  params: { x: number; y: number; color: AccentColor; note?: string; id?: string },
): { annotations: Annotation[]; pin: PinAnnotation } {
  const pin: PinAnnotation = {
    id: params.id ?? createAnnotationId('pin'),
    kind: 'pin',
    number: getNextPinNumber(annotations),
    x: clamp01(params.x),
    y: clamp01(params.y),
    color: params.color,
    note: params.note ?? '',
  };
  return {
    annotations: renumberAnnotations([...annotations, pin]),
    pin,
  };
}

export function addBox(
  annotations: Annotation[],
  params: {
    x: number;
    y: number;
    width: number;
    height: number;
    color: AccentColor;
    stroke?: StrokeSize;
    fill?: BoxFill;
    withPin?: boolean;
    id?: string;
  },
): { annotations: Annotation[]; box: BoxAnnotation } {
  const box: BoxAnnotation = {
    id: params.id ?? createAnnotationId('box'),
    kind: 'box',
    x: clamp01(params.x),
    y: clamp01(params.y),
    width: clamp01(params.width),
    height: clamp01(params.height),
    color: params.color,
    ...(params.stroke ? { stroke: params.stroke } : {}),
    ...(params.fill ? { fill: params.fill } : {}),
    ...(params.withPin ? { pinNumber: getNextPinNumber(annotations), note: '' } : {}),
  };
  const next = renumberAnnotations([...annotations, box]);
  const updated = next.find((a) => a.id === box.id) as BoxAnnotation;
  return { annotations: next, box: updated };
}

export function addArrow(
  annotations: Annotation[],
  params: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: AccentColor;
    stroke?: StrokeSize;
    dashed?: boolean;
    id?: string;
  },
): { annotations: Annotation[]; arrow: ArrowAnnotation } {
  const arrow: ArrowAnnotation = {
    id: params.id ?? createAnnotationId('arrow'),
    kind: 'arrow',
    x1: clamp01(params.x1),
    y1: clamp01(params.y1),
    x2: clamp01(params.x2),
    y2: clamp01(params.y2),
    color: params.color,
    ...(params.stroke ? { stroke: params.stroke } : {}),
    ...(params.dashed ? { dashed: params.dashed } : {}),
  };
  return { annotations: [...annotations, arrow], arrow };
}

export function addBlur(
  annotations: Annotation[],
  params: {
    x: number;
    y: number;
    width: number;
    height: number;
    style?: RedactStyle;
    color?: RedactColor;
    id?: string;
  },
): { annotations: Annotation[]; blur: BlurAnnotation } {
  const blur: BlurAnnotation = {
    id: params.id ?? createAnnotationId('blur'),
    kind: 'blur',
    x: clamp01(params.x),
    y: clamp01(params.y),
    width: clamp01(params.width),
    height: clamp01(params.height),
    ...(params.style ? { style: params.style } : {}),
    ...(params.color ? { color: params.color } : {}),
  };
  return { annotations: [...annotations, blur], blur };
}

export function addSpotlight(
  annotations: Annotation[],
  params: {
    x: number;
    y: number;
    width: number;
    height: number;
    dim?: SpotlightDim;
    border?: boolean;
    id?: string;
  },
): { annotations: Annotation[]; spotlight: SpotlightAnnotation } {
  const spotlight: SpotlightAnnotation = {
    id: params.id ?? createAnnotationId('spot'),
    kind: 'spotlight',
    x: clamp01(params.x),
    y: clamp01(params.y),
    width: clamp01(params.width),
    height: clamp01(params.height),
    ...(params.dim ? { dim: params.dim } : {}),
    ...(params.border !== undefined ? { border: params.border } : {}),
  };
  return { annotations: [...annotations, spotlight], spotlight };
}

export function addTextLabel(
  annotations: Annotation[],
  params: { x: number; y: number; text?: string; id?: string } & Pick<
    TextAnnotation,
    'color' | 'look' | 'size'
  >,
): { annotations: Annotation[]; label: TextAnnotation } {
  const label: TextAnnotation = {
    id: params.id ?? createAnnotationId('txt'),
    kind: 'text',
    x: clamp01(params.x),
    y: clamp01(params.y),
    color: params.color,
    look: params.look,
    size: params.size,
    text: params.text ?? '',
  };
  return { annotations: [...annotations, label], label };
}

export function updateTextLabel(
  annotations: Annotation[],
  id: string,
  text: string,
): Annotation[] {
  return annotations.map((item) =>
    item.id === id && item.kind === 'text' ? { ...item, text } : item,
  );
}

export function movePointAnnotation(
  annotations: Annotation[],
  id: string,
  x: number,
  y: number,
): Annotation[] {
  return annotations.map((item) =>
    item.id === id && (item.kind === 'pin' || item.kind === 'text')
      ? { ...item, x: clamp01(x), y: clamp01(y) }
      : item,
  );
}

export function deleteAnnotation(annotations: Annotation[], id: string): Annotation[] {
  return renumberAnnotations(annotations.filter((item) => item.id !== id));
}

export function movePin(
  annotations: Annotation[],
  id: string,
  x: number,
  y: number,
): Annotation[] {
  return annotations.map((item) =>
    item.id === id && item.kind === 'pin'
      ? { ...item, x: clamp01(x), y: clamp01(y) }
      : item,
  );
}

export function updateAnnotationNote(
  annotations: Annotation[],
  id: string,
  note: string,
): Annotation[] {
  return annotations.map((item) => {
    if (item.id !== id) return item;
    if (item.kind === 'pin' || item.kind === 'box') {
      return { ...item, note };
    }
    return item;
  });
}

export function getNumberedItems(
  annotations: Annotation[],
): Array<
  | { id: string; number: number; kind: 'pin'; x: number; y: number; color: AccentColor; note: string }
  | { id: string; number: number; kind: 'box'; x: number; y: number; color: AccentColor; note: string }
> {
  const result: Array<
    | { id: string; number: number; kind: 'pin'; x: number; y: number; color: AccentColor; note: string }
    | { id: string; number: number; kind: 'box'; x: number; y: number; color: AccentColor; note: string }
  > = [];

  for (const item of annotations) {
    if (item.kind === 'pin') {
      result.push({
        id: item.id,
        number: item.number,
        kind: 'pin',
        x: item.x,
        y: item.y,
        color: item.color,
        note: item.note,
      });
    } else if (item.kind === 'box' && typeof item.pinNumber === 'number') {
      result.push({
        id: item.id,
        number: item.pinNumber,
        kind: 'box',
        x: item.x + item.width / 2,
        y: item.y + item.height / 2,
        color: item.color,
        note: item.note ?? '',
      });
    }
  }

  return result.sort((a, b) => a.number - b.number);
}
