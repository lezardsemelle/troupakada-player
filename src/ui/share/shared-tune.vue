<script lang="ts">
	/**
	 * Page d'écoute d'un morceau reçu par un lien de partage. Rien n'est ajouté aux morceaux de la personne tant
	 * qu'elle ne le demande pas.
	 */
	export default {};
</script>

<script setup lang="ts">
	import { computed, ref, watch } from "vue";
	import config from "../../config";
	import { normalizeState } from "../../state/state";
	import { History } from "../../services/history";
	import { provideState } from "../../services/state";
	import { addSharedTune, decodeSharedTune, SharedTune } from "../../services/shareTune";
	import { stopAllPlayers } from "../../services/player";
	import { useI18n } from "../../services/i18n";
	import { useListenSettings } from "../listen/use-listen-settings";
	import MyInstrumentPicker from "../playback-settings/my-instrument-picker.vue";
	import PlaybackSettingsPicker from "../playback-settings/playback-settings-picker.vue";
	import PatternPlaceholder from "../pattern-placeholder.vue";

	const props = defineProps<{
		data: string;
		history: History;
	}>();

	const emit = defineEmits<{
		open: [tuneName: string];
	}>();

	const i18n = useI18n();

	const shared = computed<SharedTune | undefined>(() => {
		try {
			return decodeSharedTune(props.data);
		} catch (e: unknown) {
			// eslint-disable-next-line no-console
			console.error("Lien de partage illisible", e);
			return undefined;
		}
	});

	// Un état à part : écouter un morceau reçu ne doit pas modifier les morceaux de la personne
	const state = computed(() => normalizeState({
		tunes: shared.value ? { [shared.value.name]: shared.value.tune } : {}
	}));
	provideState(state);

	const defaultSpeed = computed(() => shared.value?.tune.speed ?? config.defaultSpeed);
	const playbackSettings = useListenSettings(() => `partage/${shared.value?.name}`, () => defaultSpeed.value);

	const addedAs = ref<string>();

	watch(() => props.data, () => {
		stopAllPlayers();
		addedAs.value = undefined;
	});

	const add = () => {
		addedAs.value = addSharedTune(props.history.state.value, shared.value!);
	};
</script>

<template>
	<div class="bb-shared-tune">
		<div v-if="shared" class="bb-shared-tune-content">
			<h1>{{shared.name}}</h1>
			<p class="text-body-secondary">{{shared.author ? i18n.t("shared-tune.by", { author: shared.author }) : i18n.t("shared-tune.intro")}}</p>

			<div class="mb-4">
				<button v-if="!addedAs" type="button" class="btn btn-primary" @click="add()"><fa icon="plus"/>{{" "}}{{i18n.t("shared-tune.add")}}</button>
				<div v-else class="alert alert-success d-flex flex-wrap align-items-center gap-2 mb-0" role="status">
					<span class="flex-grow-1">{{i18n.t("shared-tune.added", { tuneName: addedAs })}}</span>
					<button type="button" class="btn btn-success btn-sm" @click="emit('open', addedAs)">{{i18n.t("shared-tune.open")}}</button>
				</div>
			</div>

			<h2 class="d-flex align-items-center">
				<span class="flex-grow-1">{{i18n.t("tune-info.sounds")}}</span>
				<PlaybackSettingsPicker v-model="playbackSettings" :default-speed="defaultSpeed" />
			</h2>

			<MyInstrumentPicker v-model:playbackSettings="playbackSettings" class="mb-3" />

			<PatternPlaceholder
				v-for="(pattern, patternName) in shared.tune.patterns"
				:key="`${data}/${patternName}`"
				:tune-name="shared.name"
				:pattern-name="patternName"
				:readonly="true"
				v-model:settings="playbackSettings"
			/>
		</div>
		<div v-else class="alert alert-warning" role="alert">{{i18n.t("shared-tune.invalid")}}</div>
	</div>
</template>

<style lang="scss">
	.bb-shared-tune {
		flex-grow: 1;
		padding: 1.2em;
		overflow: auto;

		.bb-shared-tune-content {
			max-width: 740px;
			margin: 0 auto;
		}

		h1 {
			overflow-wrap: anywhere;
		}

		.bb-pattern-placeholder {
			margin-bottom: .5em;
		}
	}
</style>
