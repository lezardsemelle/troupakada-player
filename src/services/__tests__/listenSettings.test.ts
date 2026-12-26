import { beforeEach, expect, test } from "vitest";
import { loadListenSettings, saveListenSettings } from "../listenSettings";
import { reactiveLocalStorage } from "../localStorage";

beforeEach(() => {
	delete reactiveLocalStorage.troupaListenSettings;
});

test("le tempo est retenu par morceau, les instruments coupés pour tous", () => {
	saveListenSettings("Techno", { ...loadListenSettings("Techno", 130), speed: 80, mute: { ag: true } }, 130);

	expect(loadListenSettings("Techno", 130)).toMatchObject({ speed: 80, mute: { ag: true } });
	expect(loadListenSettings("Olodum", 100)).toMatchObject({ speed: 100, mute: { ag: true } });
});

test("revenir au tempo du morceau oublie le tempo choisi", () => {
	saveListenSettings("Techno", { ...loadListenSettings("Techno", 130), speed: 80 }, 130);
	saveListenSettings("Techno", { ...loadListenSettings("Techno", 130), speed: 130 }, 130);

	expect(loadListenSettings("Techno", 125).speed).toBe(125);
});

test("un contenu illisible est ignoré", () => {
	reactiveLocalStorage.troupaListenSettings = "{oups";
	expect(loadListenSettings("Techno", 130)).toMatchObject({ speed: 130, mute: {}, headphones: [] });
});
