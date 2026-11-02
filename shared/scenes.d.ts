// Types for shared/scenes.js.
import type { Save } from './rules.js';
export type SceneLine = [string, string, string];
export interface Scene { id: string; who: string; hearts: number; at: string[] | null; lines: SceneLine[]; steady?: boolean; yes?: SceneLine[]; no?: SceneLine[] }
export declare const SCENES: Scene[];
export declare function sceneFor(save: Save, who: string, at: string): Scene | null;
