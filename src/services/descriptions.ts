const HEADINGS = "h1,h2,h3,h4,h5,h6";

/** Une ligne de gabarit pas encore remplie, par ex. "**Surdos:**" sans rien derrière. */
function isUnfilledListItem(li: Element): boolean {
	return !li.querySelector("img,ul,ol") && /^[^:]*:?$/.test(li.textContent!.trim()) && (
		li.textContent!.trim() === "" || (li.children.length === 1 && li.firstElementChild!.matches("strong") && li.textContent!.trim().endsWith(":"))
	);
}

/**
 * Retire d'une description les rubriques pas encore remplies : lignes "**Surdos:**" sans texte, puis titres
 * sans contenu. Un titre qui ne contient que des sous-titres remplis est conservé.
 */
export function removeEmptySections(container: Element): void {
	for (const li of [...container.querySelectorAll("li")]) {
		if (isUnfilledListItem(li))
			li.remove();
	}

	for (const el of [...container.querySelectorAll("ul,ol,p")]) {
		if (!el.querySelector("img") && el.textContent!.trim() === "")
			el.remove();
	}

	// Du dernier au premier, pour qu'un titre dont tous les sous-titres viennent d'être retirés le soit aussi
	for (const heading of [...container.querySelectorAll(HEADINGS)].reverse()) {
		const next = heading.nextElementSibling;
		if (!next || (next.matches(HEADINGS) && next.tagName <= heading.tagName))
			heading.remove();
	}
}

/** Prépare une description (HTML issu du Markdown) pour l'affichage. */
export function prepareDescriptionHtml(html: string): string {
	const el = document.createElement("div");
	el.innerHTML = html;
	removeEmptySections(el);
	for (const link of el.querySelectorAll("a")) {
		link.setAttribute("target", "_blank");
	}
	return el.innerHTML;
}
