import { expect, test } from "vitest";
import { applyListenMode, getListenMode, myInstrument } from "../myInstrument";
import { normalizePlaybackSettings } from "../../state/playbackSettings";
import { reactiveLocalStorage } from "../localStorage";

test("chaque mode d'écoute est reconnu une fois appliqué", () => {
	for (const mode of ["all", "solo", "without"] as const)
		expect(getListenMode(applyListenMode(normalizePlaybackSettings({ mute: { ag: true } }), mode, "re"), "re")).toBe(mode);
});

test("des instruments coupés autrement ne correspondent à aucun mode", () => {
	expect(getListenMode(normalizePlaybackSettings({ mute: { ag: true } }), "re")).toBeUndefined();
	expect(getListenMode(normalizePlaybackSettings({ headphones: ["re", "sn"] }), "re")).toBeUndefined();
	expect(getListenMode(normalizePlaybackSettings(), undefined)).toBe("all");
});

test("l'instrument choisi est retenu, une valeur inconnue ignorée", () => {
	myInstrument.value = "ta";
	expect(reactiveLocalStorage.troupaMyInstrument).toBe("ta");
	reactiveLocalStorage.troupaMyInstrument = "??";
	expect(myInstrument.value).toBeUndefined();
	myInstrument.value = undefined;
	expect(reactiveLocalStorage.troupaMyInstrument).toBeUndefined();
});
