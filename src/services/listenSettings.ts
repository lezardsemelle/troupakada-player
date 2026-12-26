import { normalizePlaybackSettings, PlaybackSettings, playbackSettingsValidator } from "../state/playbackSettings";
import { reactiveLocalStorage } from "./localStorage";
import { omit } from "lodash-es";
import * as z from "zod";

const STORAGE_KEY = "troupaListenSettings";

const listenSettingsValidator = z.object({
	/** Réglages communs à tous les morceaux (volumes, instruments coupés, sifflet...). */
	settings: playbackSettingsValidator,
	/** Tempo choisi par morceau, seulement s'il diffère de celui du morceau. */
	speeds: z.record(z.string(), z.number()).default(() => ({}))
});

type ListenSettings = z.infer<typeof listenSettingsValidator>;

function readListenSettings(): ListenSettings {
	try {
		return listenSettingsValidator.parse(JSON.parse(reactiveLocalStorage[STORAGE_KEY] ?? "{}"));
	} catch {
		return { settings: normalizePlaybackSettings(), speeds: {} };
	}
}

/** Réglages de lecture de l'onglet Écouter pour un morceau, tels que laissés à la dernière visite. */
export function loadListenSettings(tuneName: string, defaultSpeed: number): PlaybackSettings {
	const { settings, speeds } = readListenSettings();
	return { ...settings, speed: Object.prototype.hasOwnProperty.call(speeds, tuneName) ? speeds[tuneName] : defaultSpeed };
}

export function saveListenSettings(tuneName: string, settings: PlaybackSettings, defaultSpeed: number): void {
	const { speed, ...common } = settings;
	const speeds = omit(readListenSettings().speeds, tuneName);
	reactiveLocalStorage[STORAGE_KEY] = JSON.stringify({
		settings: common,
		speeds: speed === defaultSpeed ? speeds : { ...speeds, [tuneName]: speed }
	});
}
