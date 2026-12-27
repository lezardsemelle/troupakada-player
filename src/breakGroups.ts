import type { Category } from "./config";
import defaultTunes from "./defaultTunes";
import { isRepertoireCategory, RepertoireCategory } from "./repertoireCategories";
import rawBreakGroups from "./breakGroups.json";

/**
 * Les groupes qui jouent un break, par morceau puis par break (breakGroups.json). Un break absent du fichier
 * est commun à tous. L'étiquette vaut pour ce break de ce morceau, pas pour ceux du même nom ailleurs, et ne
 * change rien au break lui-même : il reste dans son morceau, et toujours visible hors d'un groupe (RoR, tous
 * les morceaux, Composer).
 */
const breakGroups = rawBreakGroups as Record<string, Record<string, RepertoireCategory[]>>;

for (const [tuneName, breaks] of Object.entries(breakGroups)) {
	for (const patternName of Object.keys(breaks)) {
		if (!defaultTunes[tuneName]?.patterns[patternName]) {
			// eslint-disable-next-line no-console
			console.error(`Break inconnu dans breakGroups.json : ${patternName} (${tuneName})`);
		}
	}
}

/** false seulement si le répertoire choisi est celui d'un groupe qui ne joue pas ce break. */
export function isBreakInCategory(tuneName: string, patternName: string, category?: Category): boolean {
	const groups = breakGroups[tuneName]?.[patternName];
	return !groups || !category || !isRepertoireCategory(category) || groups.includes(category);
}

/**
 * Les breaks d'un morceau que le groupe choisi ne joue pas. Vide si le groupe ne joue pas le morceau du tout :
 * la personne l'a alors cherché exprès, autant lui montrer en entier.
 */
export function getHiddenBreaks(tuneName: string, category?: Category): string[] {
	const tune = defaultTunes[tuneName];
	if (!tune || !category || !tune.categories.includes(category))
		return [];
	return Object.keys(tune.patterns).filter((patternName) => !isBreakInCategory(tuneName, patternName, category));
}
