import config from "../config";
import type { RawPatternWithUpbeat } from "./player";
import { reactiveLocalStorage } from "./localStorage";
import { computed } from "vue";

const COUNT_IN_STORAGE_KEY = "troupaCountIn";
export const BEATS_PER_BAR = 4;

/** Mesures à répéter, numérotées à partir de 1, bornes comprises. */
export interface BarRange {
	from: number;
	to: number;
}

export interface SpeedRamp {
	/** Nombre de BPM ajoutés à chaque palier. */
	step: number;
	/** Nombre de tours avant chaque palier. */
	every: number;
	/** Tempo à ne pas dépasser. */
	target: number;
}

/** Le décompte est une préférence : retenue d'une visite à l'autre. */
export const countIn = computed<boolean>({
	get: () => reactiveLocalStorage[COUNT_IN_STORAGE_KEY] === "1",
	set: (enabled) => {
		if (enabled)
			reactiveLocalStorage[COUNT_IN_STORAGE_KEY] = "1";
		else
			delete reactiveLocalStorage[COUNT_IN_STORAGE_KEY];
	}
});

export function getBarCount(beats: number): number {
	return Math.max(1, Math.ceil(beats / BEATS_PER_BAR));
}

/** Range les bornes dans l'ordre et dans le pattern. Renvoie undefined si cela revient à jouer tout le pattern. */
export function normalizeBarRange(range: BarRange | undefined, barCount: number): BarRange | undefined {
	if (!range)
		return undefined;
	const clamp = (bar: number) => Math.min(Math.max(1, bar), barCount);
	const from = clamp(Math.min(range.from, range.to));
	const to = clamp(Math.max(range.from, range.to));
	return from === 1 && to === barCount ? undefined : { from, to };
}

/** Ne garde que les mesures demandées (sans la levée, qui n'a de sens que devant le pattern entier). */
export function cutToBars(raw: RawPatternWithUpbeat, range: BarRange): RawPatternWithUpbeat {
	const barLength = BEATS_PER_BAR * config.playTime;
	return Object.assign(
		raw.slice(raw.upbeat + (range.from - 1) * barLength, raw.upbeat + range.to * barLength),
		{ upbeat: 0 }
	);
}

/**
 * Ajoute une mesure de sifflet avant le premier temps. Elle est placée dans la levée, que beatbox.js ne joue qu'une
 * fois : le décompte n'est pas répété quand le pattern boucle. Une levée existante est jouée par-dessus sa fin.
 */
export function addCountIn(raw: RawPatternWithUpbeat, volume: number): RawPatternWithUpbeat {
	const upbeat = Math.max(BEATS_PER_BAR * config.playTime, raw.upbeat);
	const padding = upbeat - raw.upbeat;
	const result = Object.assign(new Array(padding).concat(raw), { upbeat }) as RawPatternWithUpbeat;
	for (let beat = 0; beat < BEATS_PER_BAR; beat++) {
		const i = upbeat - (BEATS_PER_BAR - beat) * config.playTime;
		result[i] = [...(result[i] ?? []), { instrument: "ot_w", volume }];
	}
	return result;
}

/** Tempo à jouer après un certain nombre de tours complets. */
export function getRampSpeed(startSpeed: number, ramp: SpeedRamp, rounds: number): number {
	if (ramp.target <= startSpeed)
		return startSpeed;
	return Math.min(ramp.target, startSpeed + Math.floor(rounds / Math.max(1, ramp.every)) * ramp.step);
}
