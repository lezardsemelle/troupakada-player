import { ref, Ref, watch } from "vue";
import { PlaybackSettings } from "../../state/playbackSettings";
import { loadListenSettings, saveListenSettings } from "../../services/listenSettings";

/**
 * Réglages de lecture d'une page de l'onglet Écouter, retenus d'une visite à l'autre.
 * @param key Ce pour quoi le tempo est retenu : un morceau, ou un break à la une
 */
export function useListenSettings(key: () => string, defaultSpeed: () => number): Ref<PlaybackSettings> {
	const playbackSettings = ref(loadListenSettings(key(), defaultSpeed()));

	watch(key, () => {
		playbackSettings.value = loadListenSettings(key(), defaultSpeed());
	});

	watch(playbackSettings, () => {
		saveListenSettings(key(), playbackSettings.value, defaultSpeed());
	}, { deep: true });

	return playbackSettings;
}
