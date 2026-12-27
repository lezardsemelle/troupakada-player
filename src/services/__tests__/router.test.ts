import { expect, test } from "vitest";
import { getNavigation } from "../router";

test("ouvrir une page l'ajoute à l'historique", () => {
	expect(getNavigation("/listen/", "/listen/Techno/", undefined)).toBe("push");
	expect(getNavigation("/listen/Techno/", "/listen/Techno/Tune", "/listen/")).toBe("push");
});

test("revenir d'où l'on vient n'empile pas une page de plus", () => {
	expect(getNavigation("/listen/Techno/Tune", "/listen/Techno/", "/listen/Techno/")).toBe("back");
	expect(getNavigation("/listen/Techno/", "/listen/", "/listen/")).toBe("back");
});

test("fermer une grille ouverte directement ne la laisse pas derrière le bouton retour", () => {
	expect(getNavigation("/compose/Essai/Tune", "/compose/Essai/", "/compose/")).toBe("replace");
	expect(getNavigation("/listen/Special%20Breaks/Star%20Wars", "/listen/Special%20Breaks/", "/listen/")).toBe("replace");
});

test("regarder plusieurs breaks à la une ne compte que pour une page", () => {
	expect(getNavigation("/listen/__highlighted-breaks/a", "/listen/__highlighted-breaks/b", "/listen/")).toBe("replace");
	expect(getNavigation("/listen/__highlighted-breaks/a", "/listen/Techno/", "/listen/")).toBe("push");
});

test("l'adresse vide du démarrage n'est pas gardée", () => {
	expect(getNavigation("", "/listen/", undefined)).toBe("replace");
});
