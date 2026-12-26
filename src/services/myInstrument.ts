import { computed } from "vue";
import config, { Instrument, instrumentValidator } from "../config";
import { PlaybackSettings } from "../state/playbackSettings";
import { reactiveLocalStorage } from "./localStorage";

const STORAGE_KEY = "troupaMyInstrument";

/** "all" : tout le monde, "solo" : mon instrument seul, "without" : tous sauf le mien, pour jouer par-dessus. */
export type ListenMode = "all" | "solo" | "without";

/** Les instruments qu'une personne peut tenir : tous sauf la ligne des voix. */
export const playableInstruments: Instrument[] = config.instrumentKeys.filter((instr) => instr !== "ot");

export const myInstrument = computed<Instrument | undefined>({
	get: () => {
		const parsed = instrumentValidator.safeParse(reactiveLocalStorage[STORAGE_KEY]);
		return parsed.success ? parsed.data : undefined;
	},
	set: (instrument) => {
		if (instrument)
			reactiveLocalStorage[STORAGE_KEY] = instrument;
		else
			delete reactiveLocalStorage[STORAGE_KEY];
	}
});

/** Le mode d'écoute en cours, ou undefined si les instruments ont été coupés autrement. */
export function getListenMode(settings: PlaybackSettings, instrument: Instrument | undefined): ListenMode | undefined {
	const muted = Object.entries(settings.mute).filter(([, mute]) => mute).map(([instr]) => instr);
	if (settings.headphones.length === 0 && muted.length === 0)
		return "all";
	if (instrument && muted.length === 0 && settings.headphones.length === 1 && settings.headphones[0] === instrument)
		return "solo";
	if (instrument && settings.headphones.length === 0 && muted.length === 1 && muted[0] === instrument)
		return "without";
	return undefined;
}

export function applyListenMode(settings: PlaybackSettings, mode: ListenMode, instrument: Instrument | undefined): PlaybackSettings {
	return {
		...settings,
		headphones: mode === "solo" && instrument ? [instrument] : [],
		mute: mode === "without" && instrument ? { [instrument]: true } : {}
	};
}
