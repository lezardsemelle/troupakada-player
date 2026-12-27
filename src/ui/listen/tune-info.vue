<script lang="ts" setup>
	import defaultTunes from "../../defaultTunes";
	import config, { Category } from "../../config";
	import { isBreakCollection } from "../../highlightedBreaks";
	import { getHiddenBreaks } from "../../breakGroups";
	import { dataUriToBlobUrl, useRefWithOverride } from "../../utils";
	import { computed, ref, watch } from "vue";
	import { injectStateRequired } from "../../services/state";
	import PlaybackSettingsPicker from "../playback-settings/playback-settings-picker.vue";
	import ExampleSongPlayer from "./example-song-player.vue";
	import PatternPlaceholder, { PatternPlaceholderItem } from "../pattern-placeholder.vue";
	import MaestrationSigns from "./maestration-signs.vue";
	import vTooltip from "../utils/tooltip";
	import { prepareDescriptionHtml } from "../../services/descriptions";
	import { isFavorite, toggleFavorite } from "../../services/favorites";
	import { useListenSettings } from "./use-listen-settings";
	import MyInstrumentPicker from "../playback-settings/my-instrument-picker.vue";
	import { download, ExportType } from "../utils/export";
	import { BeatboxReference, getPlayerById } from "../../services/player";
	import { getLocalizedDisplayName, getTuneDescriptionHtml, T, useI18n } from "../../services/i18n";

	const state = injectStateRequired();

	const props = defineProps<{
		tuneName: string;
		editPattern?: string;
		/** Répertoire choisi : les breaks que ce groupe ne joue pas sont repliés */
		category?: Category;
	}>();

	const emit = defineEmits<{
		"update:editPattern": [patternName: string | undefined];
	}>();

	const i18n = useI18n();

	const editPattern = useRefWithOverride(undefined, () => props.editPattern, (patternName) => emit("update:editPattern", patternName));

	const tune = computed(() => props.tuneName && state.value.tunes[props.tuneName]);
	const hiddenBreaks = computed(() => getHiddenBreaks(props.tuneName, props.category));
	const showHiddenBreaks = ref(false);

	// Un lien direct vers un break replié doit quand même l'ouvrir
	watch([() => props.tuneName, () => props.category, editPattern], ([tuneName, category], [oldTuneName, oldCategory]) => {
		if (editPattern.value && hiddenBreaks.value.includes(editPattern.value))
			showHiddenBreaks.value = true;
		else if (tuneName !== oldTuneName || category !== oldCategory)
			showHiddenBreaks.value = false;
	}, { immediate: true });

	const patternNames = computed(() => tune.value ? Object.keys(tune.value.patterns).filter((patternName) => showHiddenBreaks.value || !hiddenBreaks.value.includes(patternName)) : []);

	const tuneDescriptionHtml = computed(() => {
		if(!defaultTunes[props.tuneName]?.descriptionFilename)
			return null;

		return prepareDescriptionHtml(getTuneDescriptionHtml(defaultTunes[props.tuneName].descriptionFilename!));
	});

	// Chrome refuses to navigate a link to a data: URL — troupakadaTunes.ts's own generated sheets are bundled
	// as data: URIs (vite-plugin-singlefile), so they need converting to a blob: URL to be clickable.
	const sheetUrl = ref<string>();
	watch(() => tune.value && tune.value.sheet, async (sheet, previousSheet, onCleanup) => {
		if (!sheet) {
			sheetUrl.value = undefined;
			return;
		}
		if (!sheet.startsWith("data:")) {
			sheetUrl.value = sheet;
			return;
		}

		const blobUrl = await dataUriToBlobUrl(sheet);
		onCleanup(() => URL.revokeObjectURL(blobUrl));
		sheetUrl.value = blobUrl;
	}, { immediate: true });

	// Les sons passent avant tout le reste : un raccourci en haut mène à la fiche et à l'histoire du morceau
	const aboutRef = ref<HTMLElement>();
	const hasAbout = computed(() => !!tuneDescriptionHtml.value || !!sheetUrl.value);

	const aboutLabel = computed(() => isBreakCollection(props.tuneName) ? i18n.t("tune-info.about-breaks") : i18n.t("tune-info.about"));

	const defaultSpeed = computed(() => (tune.value && tune.value.speed) || config.defaultSpeed);

	const playbackSettings = useListenSettings(() => props.tuneName, () => defaultSpeed.value);

	const handleDownload = (patternName: string, playerRef: BeatboxReference) => {
		void download({
			type: ExportType.MP3,
			player: getPlayerById(playerRef.id),
			filename: `${props.tuneName} - ${patternName}`
		});
	};

	const handleEditorDialog = (patternName: string, show: boolean) => {
		if (show) {
			editPattern.value = patternName;
		} else if (editPattern.value === patternName) {
			editPattern.value = undefined;
		}
	};
</script>

<template>
	<div class="bb-tune-info" v-if="tune">
		<div class="bb-tune-info-title">
			<h1>{{getLocalizedDisplayName(tune.displayName || tuneName)}}</h1>
			<button
				type="button"
				class="btn btn-link bb-tune-info-favorite"
				:class="{ active: isFavorite(tuneName) }"
				:aria-pressed="isFavorite(tuneName)"
				:aria-label="i18n.t('tune-list.add-favorite')"
				:title="isFavorite(tuneName) ? i18n.t('tune-list.remove-favorite') : i18n.t('tune-list.add-favorite')"
				@click="toggleFavorite(tuneName)"
			><fa icon="star" /></button>
		</div>

		<button v-if="hasAbout" type="button" class="btn btn-link px-0 bb-tune-info-more" @click="aboutRef?.scrollIntoView({ behavior: 'smooth' })">{{aboutLabel}}{{" "}}<fa icon="caret-down" /></button>

		<h2 v-if="defaultTunes[tuneName]?.descriptionFilename || tune.sheet" class="d-flex align-items-center">
			<span class="flex-grow-1">{{i18n.t("tune-info.sounds")}}</span>
			<PlaybackSettingsPicker v-model="playbackSettings" :default-speed="tune.speed" />
		</h2>

		<p class="text-body-secondary">
			<T k="tune-info.notation-info">
				<template #pen>
					<fa icon="pen"></fa>
				</template>
			</T>
		</p>

		<MyInstrumentPicker v-model:playbackSettings="playbackSettings" class="mb-3" />

		<ExampleSongPlayer
			v-if="tune.exampleSong"
			:tune-name="tuneName"
			:song="tune.exampleSong"
			:settings="playbackSettings"
		/>
		<PatternPlaceholder
			v-for="patternName in patternNames"
			:tune-name="tuneName"
			:pattern-name="patternName"
			:readonly="true"
			:key="patternName"
			v-model:settings="playbackSettings"
			v-slot="{ getPlayer }"
			:showEditorDialog="editPattern === patternName"
			@update:showEditorDialog="handleEditorDialog(patternName, $event)"
		>
			<PatternPlaceholderItem><a href="javascript:" v-tooltip="i18n.t('tune-info.download-mp3')" @click="handleDownload(patternName, getPlayer())" draggable="false"><fa icon="download"/></a></PatternPlaceholderItem>
		</PatternPlaceholder>
		<button v-if="hiddenBreaks.length > 0" type="button" class="btn btn-link px-0" :aria-expanded="showHiddenBreaks" @click="showHiddenBreaks = !showHiddenBreaks">
			{{showHiddenBreaks ? i18n.t("tune-info.hide-other-breaks") : i18n.t("tune-info.show-other-breaks", { count: hiddenBreaks.length })}}
		</button>

		<div ref="aboutRef" class="bb-tune-info-about">
			<h2 v-if="hasAbout">{{aboutLabel}}</h2>
			<p v-if="sheetUrl"><a :href="sheetUrl" target="_blank">{{i18n.t("tune-info.tune-sheet-pdf")}}</a></p>
			<div v-html="tuneDescriptionHtml"></div>
		</div>

		<MaestrationSigns :tune-name="tuneName" />

		<div v-if="tune.video">
			<h2>{{i18n.t("tune-info.video")}}</h2>
			<div class="bb-tune-info-video">
				<iframe sandbox="allow-same-origin allow-scripts" :src="tune.video" frameborder="0" allowfullscreen></iframe>
			</div>
		</div>
	</div>
</template>

<style lang="scss">
	.bb-tune-info {
		.bb-tune-info-about {
			margin-top: 2rem;
			text-align: justify;
		}

		.bb-tune-info-title {
			display: flex;
			align-items: flex-start;
			gap: 0.5rem;

			h1 {
				flex-grow: 1;
				min-width: 0;
				margin: 0;
				overflow-wrap: anywhere;
			}
		}

		.bb-tune-info-favorite {
			min-width: 44px;
			min-height: 44px;
			font-size: 1.5rem;
			line-height: 1;
			color: var(--bb-disabled-link-color);

			&.active {
				color: #f5c518;
			}
		}

		.bb-pattern-placeholder {
			margin-bottom: .5em;
		}

		.bb-tune-info-video {
			width: 100%;
			padding-top: 56.25%;
			position: relative;

			iframe {
				position: absolute;
				top: 0;
				left: 0;
				width: 100%;
				height: 100%;
			}
		}

		.bb-pattern-placeholder.bb-pattern-placeholder.bb-pattern-placeholder .actions {
			font-size: 28px;
			line-height: 28px;
			top: 0;
			height: 100%;
			display: flex;
			align-items: center;
			background: transparent !important;

			> *:not(:first-child) {
				margin-left: 7px;
			}
		}

		.bb-example-song {
			margin-bottom: 1em;
		}
	}
</style>