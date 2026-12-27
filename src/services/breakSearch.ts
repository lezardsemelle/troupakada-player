import { getHighlightedBreakName, highlightedBreaks } from "../highlightedBreaks";
import type { State } from "../state/state";
import { getSortedTuneList } from "../state/state";
import { isDraftTune } from "../troupakadaTunes";
import { getLocalizedDisplayName } from "./i18n";
import { normalizeText } from "../ui/pattern-list-filter.vue";

export type BreakSearchResult = {
	tuneName: string;
	patternName: string;
	name: string;
};

/** Au-delà (ex. « break »), mieux vaut préciser la recherche que faire défiler. */
export const MAX_BREAK_RESULTS = 20;

/** Le motif principal d'un morceau : la recherche par morceau le trouve déjà. */
const MAIN_PATTERN = "Tune";

/** Les breaks dont le nom contient le texte, sans tenir compte des accents. */
export function searchBreaks(state: State, text: string): BreakSearchResult[] {
	const search = normalizeText(text.trim());
	if (search.length < 2)
		return [];

	return getSortedTuneList(state).filter((tuneName) => !isDraftTune(tuneName)).flatMap((tuneName) => (
		Object.entries(state.tunes[tuneName].patterns).filter(([patternName]) => patternName !== MAIN_PATTERN).flatMap(([patternName, pattern]) => {
			const highlighted = highlightedBreaks.find((entry) => entry.tuneName === tuneName && entry.patternName === patternName);
			const name = highlighted ? getHighlightedBreakName(highlighted) : getLocalizedDisplayName(pattern.displayName || patternName);
			return [ name, patternName ].some((s) => normalizeText(s).includes(search)) ? [ { tuneName, patternName, name } ] : [];
		})
	));
}
