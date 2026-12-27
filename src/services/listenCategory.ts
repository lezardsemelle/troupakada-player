import type { Category } from "../config";
import { REPERTOIRE_CATEGORIES } from "../repertoireCategories";
import { reactiveLocalStorage } from "./localStorage";

const STORAGE_KEY = "troupaListenCategory";

/** Les répertoires proposés en grandes cartes à l'arrivée dans Écouter. */
export const LISTEN_GROUPS = [ ...REPERTOIRE_CATEGORIES, "ror" ] as const satisfies ReadonlyArray<Category>;

/** Seul un répertoire est retenu : un filtre comme « Facile » ou « Favoris » ne sert que sur le moment. */
const REMEMBERED: ReadonlyArray<Category> = [ ...LISTEN_GROUPS, "all" ];

/** Vrai pour un répertoire entier, faux pour un filtre comme « Facile » ou « Favoris ». */
export function isWholeRepertoire(category: Category): boolean {
	return REMEMBERED.includes(category);
}

/** Le répertoire choisi à la dernière visite, ou undefined si aucun ne l'a encore été. */
export function getListenCategory(): Category | undefined {
	return REMEMBERED.find((category) => category === reactiveLocalStorage[STORAGE_KEY]);
}

export function rememberListenCategory(category: Category): void {
	if (isWholeRepertoire(category))
		reactiveLocalStorage[STORAGE_KEY] = category;
}
