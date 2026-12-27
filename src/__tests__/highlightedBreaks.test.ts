import { expect, test } from "vitest";
import { getHighlightedBreaks, getOtherTunesWithBreak, highlightedBreaks } from "../highlightedBreaks";

test("un groupe voit ses breaks et les breaks communs", () => {
	expect(getHighlightedBreaks("troupakada").some(({ tuneName }) => tuneName === "Olodum")).toBe(true);
	expect(getHighlightedBreaks("frappas").some(({ tuneName }) => tuneName === "Olodum")).toBe(false);
	expect(getHighlightedBreaks("frappas").some(({ tuneName }) => tuneName === "Afoxe")).toBe(true);
	expect(getHighlightedBreaks("ror")).toEqual(highlightedBreaks);
	expect(getHighlightedBreaks()).toEqual(highlightedBreaks);
});

test("un break repris dans un autre morceau est retrouvé, même sous un autre nom", () => {
	expect(getOtherTunesWithBreak({ tuneName: "Afoxe", patternName: "Wolf Break" })).toContain("Special Breaks");
});
