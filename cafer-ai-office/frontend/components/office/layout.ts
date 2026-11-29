/** Ofis yerleşimi: 3 sütun × 2 sıra cam bölmeli oda, ortada koridor. */
export const ROOM_W = 8;
export const ROOM_D = 6;
export const GAP = 1.8;
export const WALL_H = 2.4;

export function roomCenter(index: number): [number, number] {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return [(col - 1) * (ROOM_W + GAP), (row - 0.5) * (ROOM_D + GAP)];
}

/** Oda içi masa konumları (yerel koordinat). Ajan masanın +z tarafında oturur, monitöre (-z) bakar. */
export const DESK_SLOTS: [number, number][] = [
  [-2.6, -1.3],
  [-0.6, -1.3],
  [-2.6, 1.1],
  [-0.6, 1.1],
];

export const INITIAL_CAMERA = { pos: [24, 30, 30] as const, target: [1.2, 0, 1.2] as const };

export function focusCamera(index: number) {
  const [x, z] = roomCenter(index);
  // hedef biraz sağa kaydırılır; böylece sağdaki bilgi paneli odayı örtmez
  return { pos: [x + 9, 15, z + 13] as const, target: [x + 1.6, 0, z + 0.4] as const };
}
