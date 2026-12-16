/**
 * Controllers: finds the connected gamepad, works out what kind it is from the name the browser reports
 * (Xbox, PlayStation, Nintendo Switch or another one) and names its buttons the way that controller does.
 */
export type PadKind = "xbox" | "playstation" | "switch" | "generic";

const NAMES: Record<PadKind, string> = {
  xbox: "Xbox controller",
  playstation: "PlayStation controller",
  switch: "Nintendo Switch controller",
  generic: "Controller",
};

/** Button names in the standard layout order (the browser maps every controller onto it by position). */
const LABELS: Record<PadKind, string[]> = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "LS", "RS", "D-pad ↑", "D-pad ↓", "D-pad ←", "D-pad →", "Xbox"],
  playstation: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "Create", "Options", "L3", "R3", "D-pad ↑", "D-pad ↓", "D-pad ←", "D-pad →", "PS"],
  // a Switch controller's face buttons sit the other way round: the bottom one is B, the right one A
  switch: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "−", "+", "LS", "RS", "D-pad ↑", "D-pad ↓", "D-pad ←", "D-pad →", "Home"],
  generic: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS", "RS", "D-pad ↑", "D-pad ↓", "D-pad ←", "D-pad →", "Home"],
};

export function padKindOf(id: string): PadKind {
  const s = id.toLowerCase();
  // Xbox first: its pads are also called "Wireless Controller", the name Sony's DualShock 4 / DualSense report
  if (/045e|xbox|xinput|microsoft/.test(s)) return "xbox";
  if (/057e|nintendo|pro controller|joy-con|switch/.test(s)) return "switch";
  if (/054c|playstation|dualshock|dualsense|wireless controller|ps4|ps5/.test(s)) return "playstation";
  return "generic";
}

export function padName(kind: PadKind) {
  return NAMES[kind];
}

export function padButtonLabel(kind: PadKind, button: number) {
  return LABELS[kind][button] ?? `Button ${button + 1}`;
}

/** The first connected controller, if any. */
export function activePad(): Gamepad | null {
  try {
    const list = navigator.getGamepads?.() ?? [];
    for (const gp of list) if (gp && gp.connected) return gp;
  } catch {
    /* not allowed in this frame */
  }
  return null;
}

export function padButtonDown(gp: Gamepad, i: number) {
  const b = gp.buttons[i];
  return !!b && (b.pressed || b.value > 0.4);
}

/** Stick value with a round deadzone, rescaled so it still reaches 1, and a gentle curve for fine aim. */
export function stick(x: number, y: number, deadzone: number, curve = 1): [number, number] {
  const m = Math.hypot(x, y);
  if (m <= deadzone) return [0, 0];
  const k = Math.min(1, (m - deadzone) / (1 - deadzone));
  const c = k ** curve;
  return [(x / m) * c, (y / m) * c];
}
