import { expect, test } from "vitest";
import { addSharedTune, decodeSharedTune, encodeSharedTune } from "../shareTune";
import { normalizeState } from "../../state/state";
import { normalizeTune } from "../../state/tune";
import { patternEquals } from "../../state/pattern";
import { objectToString } from "../../utils";
import defaultTunes from "../../defaultTunes";

const tune = () => normalizeTune({
	speed: 92,
	patterns: {
		"Tune": { length: 4, time: 4, loop: true, ls: ["X", " ", " ", "X"], volumeHack: { ls: { 0: 0.5 } } },
		"Break de l'été": { length: 2, time: 4, upbeat: 1, sn: ["X", "X"] }
	}
});

test("un morceau partagé arrive entier", () => {
	const data = encodeSharedTune({ name: "Été ’26 🥁", author: " Zoé ", tune: tune() });
	expect(data).toMatch(/^[-_a-zA-Z0-9]+$/);

	const shared = decodeSharedTune(data);
	expect(shared.name).toBe("Été ’26 🥁");
	expect(shared.author).toBe("Zoé");
	expect(shared.tune.speed).toBe(92);
	expect(shared.tune.patterns["Tune"].loop).toBe(true);
	for (const [name, pattern] of Object.entries(tune().patterns))
		expect(patternEquals(shared.tune.patterns[name], pattern), name).toBe(true);
});

test("tous les morceaux du répertoire survivent au partage", () => {
	for (const [name, original] of Object.entries(normalizeState().tunes).filter(([, t]) => Object.keys(t.patterns).length > 0)) {
		const shared = decodeSharedTune(encodeSharedTune({ name, tune: original }));
		const received = Object.values(shared.tune.patterns);
		expect(received.length, name).toBe(Object.keys(original.patterns).length);
		Object.entries(original.patterns).forEach(([patternName, pattern], i) => {
			expect(patternEquals(received[i], pattern), `${name} / ${patternName}`).toBe(true);
		});
	}
});

test("un break arrive sous le nom affiché", () => {
	const renamed = normalizeTune({ patterns: { "Bra Break": { displayName: "Call Break" } } });
	expect(Object.keys(decodeSharedTune(encodeSharedTune({ name: "Test", tune: renamed })).tune.patterns)).toEqual(["Call Break"]);
});

test("un lien abîmé ou vide est refusé", () => {
	const data = encodeSharedTune({ name: "Test", tune: tune() });
	expect(() => decodeSharedTune(data.slice(0, -20))).toThrow();
	expect(() => decodeSharedTune("n'importe quoi")).toThrow();
	expect(() => decodeSharedTune(objectToString({ name: "Vide", patterns: {} }))).toThrow();
});

test("ajouter un morceau reçu ne touche pas à ceux de la personne", () => {
	const state = normalizeState();
	const officialName = Object.keys(state.tunes).find((name) => defaultTunes[name])!;
	const official = state.tunes[officialName];
	const count = Object.keys(state.tunes).length;

	expect(addSharedTune(state, { name: officialName, tune: tune() })).toBe(`${officialName} (2)`);
	expect(state.tunes[officialName]).toBe(official);
	// Une deuxième fois : rien de plus
	expect(addSharedTune(state, { name: officialName, tune: tune() })).toBe(`${officialName} (2)`);
	expect(Object.keys(state.tunes).length).toBe(count + 1);
});
