export type ArenaMode = 'rings' | 'territory' | 'multiply';

export type AspectPreset = '9:16' | '16:9';

export interface FighterConfig {
  id: string;
  name: string;
  color: string;
}

export interface RingEscapeConfig {
  ringCount: number;
  baseSpeed: number;
  gravity: number;
  gapDegrees: number;
  bounceSpeedBoost: number;
  growOnBounce: boolean;
  splitOnBreak: boolean;
  initialBalls: number;
  trailLength: number;
}

export interface TerritoryConfig {
  gridCols: number;
  gridRows: number;
  orbSpeed: number;
  orbSize: number;
  matchSeconds: number;
  chaosBoosters: boolean;
  fighters: FighterConfig[];
}

export interface MultiplyConfig {
  gravity: number;
  autoDropRate: number; // balls per sec
  bossHp: number;
  gatePower: 'normal' | 'insane';
  pegDensity: 'sparse' | 'dense';
}

export interface ArenaOverlayText {
  hookTitle: string;
  hookSubtitle: string;
  showTextOnCanvas: boolean;
}

export interface ViralTopicPreset {
  id: string;
  mode: ArenaMode;
  label: string;
  badge: string;
  hookTitle: string;
  hookSubtitle: string;
  fighters?: FighterConfig[];
  ringConfig?: Partial<RingEscapeConfig>;
  territoryConfig?: Partial<TerritoryConfig>;
  multiplyConfig?: Partial<MultiplyConfig>;
}
