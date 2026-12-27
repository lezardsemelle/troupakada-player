import { expect, test } from "vitest";
import defaultTunes from "../../defaultTunes";
import { troupakadaTunes } from "../../troupakadaTunes";
import { getListenCategory, rememberListenCategory } from "../listenCategory";
import { reactiveLocalStorage } from "../localStorage";

test("RoR contient tout le répertoire officiel, y compris ce que les groupes jouent", () => {
	for (const [tuneName, tune] of Object.entries(defaultTunes))
		expect(tune.categories.includes("ror"), tuneName).toBe(!(tuneName in troupakadaTunes));
	expect(defaultTunes["Afoxe"].categories).toEqual(expect.arrayContaining([ "troupakada", "ror" ]));
});

test("seul un répertoire est retenu d'une visite à l'autre", () => {
	expect(getListenCategory()).toBeUndefined();
	rememberListenCategory("frappas");
	rememberListenCategory("easy");
	rememberListenCategory("favorites");
	expect(getListenCategory()).toBe("frappas");
	reactiveLocalStorage.troupaListenCategory = "??";
	expect(getListenCategory()).toBeUndefined();
});
