import { expect, test } from "vitest";
import { getLeadingSilence } from "../sounds";

test("getLeadingSilence", () => {
	const late = new Float32Array(3000);
	late[1200] = 0.5;
	const early = new Float32Array(3000);
	early[1100] = 0.5;

	// 1 ms de marge à 44100 Hz : 44 échantillons
	expect(getLeadingSilence([late], 44100)).toBe(1156);
	expect(getLeadingSilence([late, early], 44100)).toBe(1056);
	expect(getLeadingSilence([new Float32Array([0.5, 0.2])], 44100)).toBe(0);
	expect(getLeadingSilence([new Float32Array(100)], 44100)).toBe(0);
});
