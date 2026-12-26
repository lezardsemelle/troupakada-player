<script lang="ts" setup>
	import defaultTunes from "../../defaultTunes";
	import config from "../../config";
	import { dataUriToBlobUrl, useRefWithOverride } from "../../utils";
	import { computed, ref, watch } from "vue";
	import { injectStateRequired } from "../../services/state";
	import PlaybackSettingsPicker from "../playback-settings/playback-settings-picker.vue";
	import ExampleSongPlayer from "./example-song-player.vue";
	import PatternPlaceholder, { PatternPlaceholderItem } from "../pattern-placeholder.vue";
	import MaestrationSigns from "./maestration-signs.vue";
	import vTooltip from "../utils/tooltip";
	import { prepareDescriptionHtml } from "../../services/descriptions";
	import { useListenSettings } from "./use-listen-settings";
	import MyInstrumentPicker from "../playback-settings/my-instrument-picker.vue";
	import { download, ExportType } from "../utils/export";
	import { BeatboxReference, getPlayerById } from "../../services/player";
	import { getLocalizedDisplayName, getTuneDescriptionHtml, T, useI18n } from "../../services/i18n";

	const state = injectStateRequired();

	const props = defineProps<{
		tuneName: string;
		editPattern?: string;
	}>();

	const emit = defineEmits<{
		"update:editPattern": [patternName: string | undefined];
	}>();

	const i18n = useI18n();

	const editPattern = useRefWithOverride(undefined, () => props.editPattern, (patternName) => emit("update:editPattern", patternName));

	const tune = computed(() => props.tuneName && state.value.tunes[props.tuneName]);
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
		<h1>{{getLocalizedDisplayName(tune.displayName || tuneName)}}</h1>

		<div v-html="tuneDescriptionHtml"></div>

		<h2>{{i18n.t("tune-info.notation")}}</h2>
		<p>
			<em>
				<T k="tune-info.notation-info">
					<template #pen>
						<fa icon="pen"></fa>
					</template>
				</T>
			</em>
		</p>
		<p v-if="sheetUrl"><a :href="sheetUrl" target="_blank">{{i18n.t("tune-info.tune-sheet-pdf")}}</a></p>

		<div v-if="tune.video">
			<h2>{{i18n.t("tune-info.video")}}</h2>
			<div class="bb-tune-info-video">
				<iframe sandbox="allow-same-origin allow-scripts" :src="tune.video" frameborder="0" allowfullscreen></iframe>
			</div>
		</div>

		<MaestrationSigns :tune-name="tuneName" />

		<h2 v-if="defaultTunes[tuneName]?.descriptionFilename || tune.sheet" class="d-flex align-items-center">
			<span class="flex-grow-1">{{i18n.t("tune-info.sounds")}}</span>
			<PlaybackSettingsPicker v-model="playbackSettings" :default-speed="tune.speed" />
		</h2>

		<MyInstrumentPicker v-model:playbackSettings="playbackSettings" class="mb-3" />

		<ExampleSongPlayer
			v-if="tune.exampleSong"
			:tune-name="tuneName"
			:song="tune.exampleSong"
			:settings="playbackSettings"
		/>
		<PatternPlaceholder
			v-for="(pattern, patternName) in tune.patterns"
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
	</div>
</template>

<style lang="scss">
	.bb-tune-info {
		text-align: justify;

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