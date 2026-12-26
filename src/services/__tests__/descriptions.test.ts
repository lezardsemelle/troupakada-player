import { expect, test } from "vitest";
import { prepareDescriptionHtml } from "../descriptions";

test("retire un gabarit entièrement vide", () => {
	expect(prepareDescriptionHtml(
		"<h2>Signe</h2>\n<h2>Contexte</h2>\n<h2>Difficulté :</h2>\n<ul>\n<li><strong>Surdos:</strong></li>\n<li><strong>Repi:</strong> </li>\n</ul>\n<h2>Break :</h2>\n"
	).trim()).toBe("");
});

test("garde les rubriques et lignes remplies", () => {
	const html = prepareDescriptionHtml(
		"<h2>Signe</h2><p><img src=\"x.jpg\"></p><h2>Contexte</h2><h2>Difficulté :</h2><ul><li><strong>Surdos:</strong> facile</li><li><strong>Repi:</strong></li></ul>"
	);
	expect(html).toBe("<h2>Signe</h2><p><img src=\"x.jpg\"></p><h2>Difficulté :</h2><ul><li><strong>Surdos:</strong> facile</li></ul>");
});

test("garde un titre dont un sous-titre est rempli, retire celui dont tous sont vides", () => {
	expect(prepareDescriptionHtml("<h2>A</h2><h3>B</h3><p>texte</p><h2>C</h2><h3>D</h3>")).toBe("<h2>A</h2><h3>B</h3><p>texte</p>");
});

test("garde une liste ordinaire", () => {
	const html = "<ul><li>Un</li><li><strong>Deux</strong></li><li>Trois :<ul><li>a</li></ul></li></ul>";
	expect(prepareDescriptionHtml(html)).toBe(html);
});
