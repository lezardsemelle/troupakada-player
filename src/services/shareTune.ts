import { compressPattern, instrumentVolumeHackValidator, patternEquals, patternFromCompressed } from "../state/pattern";
import { instrumentValidator } from "../config";
import { State } from "../state/state";
import { normalizeTune, Tune } from "../state/tune";
import { objectToString, stringToObject } from "../utils";
import { reactiveLocalStorage } from "./localStorage";
import { computed } from "vue";
import * as z from "zod";

const STORAGE_KEY = "troupaAuthor";

/** Bornes larges : un lien abîmé ou trafiqué ne doit pas faire construire une grille démesurée. */
const sharedPatternValidator = z.object({
	length: z.number().int().min(1).max(1000),
	time: z.number().int().min(1).max(100).optional(),
	upbeat: z.number().int().min(0).max(1000).optional(),
	loop: z.boolean().optional(),
	volumeHack: instrumentVolumeHackValidator.optional(),
	notes: z.record(instrumentValidator, z.string())
});

/**
 * Contenu d'un lien de partage : un seul morceau, complet. Les breaks y sont écrits en entier, sans référence au
 * répertoire, pour que le lien reste lisible même si le répertoire change ensuite.
 */
const sharedTuneValidator = z.object({
	name: z.string().trim().min(1).refine((name) => name !== "__proto__"),
	author: z.string().trim().optional(),
	speed: z.number().min(30).max(180).optional(),
	patterns: z.record(z.string(), sharedPatternValidator).refine((patterns) => Object.keys(patterns).length > 0)
});

export type SharedTune = {
	name: string;
	author?: string;
	tune: Tune;
};

/** Le nom ou pseudo mis sur les morceaux partagés, retenu d'un partage à l'autre. */
export const shareAuthor = computed<string>({
	get: () => reactiveLocalStorage[STORAGE_KEY] ?? "",
	set: (author) => {
		if (author.trim())
			reactiveLocalStorage[STORAGE_KEY] = author;
		else
			delete reactiveLocalStorage[STORAGE_KEY];
	}
});

/** Le nom affiché d'un break (un morceau copié peut en avoir un différent), sauf si un autre break le porte déjà. */
function getSharedPatternName(tune: Tune, patternName: string): string {
	const displayName = tune.patterns[patternName].displayName;
	const isTaken = !displayName || Object.entries(tune.patterns).some(([name, pattern]) => name !== patternName && (name === displayName || pattern.displayName === displayName));
	return isTaken ? patternName : displayName;
}

export function encodeSharedTune({ name, author, tune }: SharedTune): string {
	return objectToString({
		name,
		author: author?.trim() || undefined,
		speed: tune.speed,
		patterns: Object.fromEntries(Object.entries(tune.patterns).map(([patternName, pattern]) => {
			const { length, time, upbeat, ...notes } = compressPattern(pattern, undefined, true);
			// compressPattern() ne garde ni la boucle ni les volumes par coup
			return [getSharedPatternName(tune, patternName), { length, time, upbeat, loop: pattern.loop || undefined, volumeHack: pattern.volumeHack, notes }];
		}))
	});
}

/** @throws si le lien est abîmé ou incomplet */
export function decodeSharedTune(data: string): SharedTune {
	const { name, author, speed, patterns } = sharedTuneValidator.parse(stringToObject(data));
	return {
		name,
		author: author || undefined,
		tune: normalizeTune({
			speed,
			patterns: Object.fromEntries(Object.entries(patterns).map(([patternName, { notes, loop, ...properties }]) => [patternName, {
				...patternFromCompressed({ ...properties, ...notes }),
				loop: loop ?? false
			}]))
		})
	};
}

function hasSamePatterns(tune1: Tune, tune2: Tune): boolean {
	const names = Object.keys(tune1.patterns);
	return names.length === Object.keys(tune2.patterns).length
		&& names.every((name) => tune2.patterns[name] && patternEquals(tune1.patterns[name], tune2.patterns[name]));
}

/**
 * Ajoute un morceau reçu à ceux de la personne, sans toucher aux siens : si le nom est pris par un autre morceau,
 * un numéro est ajouté. Un morceau déjà ajouté ne l'est pas une deuxième fois.
 * @returns Le nom sous lequel le morceau se trouve dans la liste
 */
export function addSharedTune(state: State, { name, tune }: SharedTune): string {
	let tuneName = name;
	for (let i = 2; state.tunes[tuneName]; i++) {
		if (hasSamePatterns(state.tunes[tuneName], tune))
			return tuneName;
		tuneName = `${name} (${i})`;
	}
	state.tunes[tuneName] = normalizeTune(tune);
	return tuneName;
}
