import { expect, test } from "vitest";
import { addCountIn, cutToBars, getBarCount, getRampSpeed, normalizeBarRange } from "../practice";
import type { RawPatternWithUpbeat } from "../player";

/** Pattern dont chaque temps joue "b<numéro>", levée comprise (numéros négatifs). */
function createRaw(beats: number, upbeatBeats = 0): RawPatternWithUpbeat {
	const raw = Object.assign(new Array((beats + upbeatBeats) * 120), { upbeat: upbeatBeats * 120 }) as RawPatternWithUpbeat;
	for (let i = 0; i < beats + upbeatBeats; i++)
		raw[i * 120] = [`b${i - upbeatBeats}`];
	return raw;
}

test("cutToBars garde les mesures demandées", () => {
	const cut = cutToBars(createRaw(16, 1), { from: 2, to: 3 });
	expect(cut.length).toBe(8 * 120);
	expect(cut.upbeat).toBe(0);
	expect(cut[0]).toEqual(["b4"]);
	expect(cut[7 * 120]).toEqual(["b11"]);
});

test("cutToBars avec une dernière mesure incomplète", () => {
	expect(getBarCount(9)).toBe(3);
	expect(cutToBars(createRaw(9), { from: 3, to: 3 }).length).toBe(120);
});

test("addCountIn met quatre coups avant le premier temps, hors de la boucle", () => {
	const whistle = { instrument: "ot_w", volume: 1 };
	const raw = addCountIn(createRaw(8), 1);
	expect(raw.upbeat).toBe(480);
	expect(raw.length).toBe(12 * 120);
	expect([0, 120, 240, 360].map((i) => raw[i])).toEqual([[whistle], [whistle], [whistle], [whistle]]);
	expect(raw[480]).toEqual(["b0"]);
});

test("addCountIn garde la levée à sa place", () => {
	const raw = addCountIn(createRaw(8, 1), 1);
	expect(raw.upbeat).toBe(480);
	expect(raw[360]).toEqual(["b-1", { instrument: "ot_w", volume: 1 }]);
	expect(raw[480]).toEqual(["b0"]);
});

test("normalizeBarRange", () => {
	expect(normalizeBarRange({ from: 3, to: 2 }, 4)).toEqual({ from: 2, to: 3 });
	expect(normalizeBarRange({ from: 3, to: 8 }, 4)).toEqual({ from: 3, to: 4 });
	expect(normalizeBarRange({ from: 1, to: 4 }, 4)).toBeUndefined();
	expect(normalizeBarRange(undefined, 4)).toBeUndefined();
});

test("getRampSpeed", () => {
	const ramp = { step: 5, every: 2, target: 90 };
	expect([0, 1, 2, 4, 20].map((rounds) => getRampSpeed(78, ramp, rounds))).toEqual([78, 78, 83, 88, 90]);
	expect(getRampSpeed(100, ramp, 10)).toBe(100);
});
