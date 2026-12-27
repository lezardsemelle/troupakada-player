import { expect, test } from "vitest";
import { compressPattern, normalizePattern, patternEquals, patternFromCompressed } from "../state/pattern";

test("avec une levée, un instrument identique à un autre garde ses derniers coups", () => {
	const line = ["X", "s", "X", " ", "X", "X"];
	const pattern = normalizePattern({ length: 1, time: 4, upbeat: 2, ls: line, ms: line });
	expect(patternEquals(patternFromCompressed(compressPattern(pattern, undefined, true)), pattern)).toBe(true);
});
