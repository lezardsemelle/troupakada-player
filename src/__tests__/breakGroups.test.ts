import { expect, test, vi } from "vitest";
import { getHiddenBreaks, isBreakInCategory } from "../breakGroups";

vi.mock("../breakGroups.json", () => ({ default: { "Afoxe": { "Bra Break": [ "troupakada" ] }, "Olodum": { "Tune": [ "troupakada" ] } } }));

test("un break n'est masqué que pour les groupes qui ne le jouent pas", () => {
	expect(getHiddenBreaks("Afoxe", "troupakada")).toEqual([]);
	expect(getHiddenBreaks("Afoxe", "frappas")).toEqual([ "Bra Break" ]);
	for (const category of [ "ror", "all", "easy", undefined ] as const)
		expect(getHiddenBreaks("Afoxe", category)).toEqual([]);
});

test("l'étiquette ne vaut que pour ce morceau, et un break sans étiquette est commun", () => {
	expect(isBreakInCategory("Special Breaks", "Bra Break", "frappas")).toBe(true);
	expect(isBreakInCategory("Afoxe", "Wolf Break", "frappas")).toBe(true);
});

test("un morceau que le groupe ne joue pas est montré en entier", () => {
	expect(getHiddenBreaks("Olodum", "combatucada")).toEqual([]);
});
