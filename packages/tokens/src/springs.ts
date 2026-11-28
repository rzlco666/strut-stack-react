export const springs = {
  snappy: { type: "spring", duration: 0.35, bounce: 0.12 },
  fluid: { type: "spring", stiffness: 320, damping: 30, mass: 1 },
  gentle: { type: "spring", stiffness: 220, damping: 28, mass: 1 },
} as const;

export type SpringPreset = keyof typeof springs;
