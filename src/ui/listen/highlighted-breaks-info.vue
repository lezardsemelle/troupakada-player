<script setup lang="ts">
	import { computed, ref, watch } from "vue";
	import { getHighlightedBreakKey, getHighlightedBreakName, getHighlightedBreaks, getOtherTunesWithBreak, getTuneDisplayName, HighlightedBreak, highlightedBreaks, isBreakCollection } from "../../highlightedBreaks";
	import { injectStateRequired } from "../../services/state";
	import PatternPlaceholder, { PatternPlaceholderItem } from "../pattern-placeholder.vue";
	import { useListenSettings } from "./use-listen-settings";
	import { loadListenSettings } from "../../services/listenSettings";
	import PlaybackSettingsPicker from "../playback-settings/playback-settings-picker.vue";
	import MyInstrumentPicker from "../playback-settings/my-instrument-picker.vue";
	import config, { Category } from "../../config";
	import { isRepertoireCategory, REPERTOIRE_CATEGORIES } from "../../repertoireCategories";
	import { prepareDescriptionHtml } from "../../services/descriptions";
	import vTooltip from "../utils/tooltip";
	import { download, ExportType } from "../utils/export";
	import { BeatboxReference, getPlayerById } from "../../services/player";
	import { getBreakDescriptionHtml, getHighlightedBreaksIntroHtml, useI18n } from "../../services/i18n";

	const props = defineProps<{
		/** Clé (voir getHighlightedBreakKey) du break à afficher. Si absente ou invalide (break
		 * renommé/supprimé depuis), le premier de la liste est choisi et reflété ici via l'event. */
		selectedKey?: string;
		/** Répertoire choisi : ses breaks et les breaks communs sont listés. Tous les breaks si ce n'est pas un groupe. */
		category: Category;
	}>();

	const emit = defineEmits<{
		"update:selectedKey": [key: string | undefined];
		"update:category": [category: Category];
		openTune: [tuneName: string];
	}>();

	const state = injectStateRequired();
	const i18n = useI18n();

	const introHtml = computed(() => {
		const html = getHighlightedBreaksIntroHtml();
		return html ? prepareDescriptionHtml(html) : null;
	});

	const items = computed(() => highlightedBreaks
		// Un lien direct vers le break d'un autre groupe l'affiche quand même
		.filter((entry) => getHighlightedBreaks(props.category).includes(entry) || getHighlightedBreakKey(entry) === props.selectedKey)
		.map((entry) => ({
			...entry,
			key: getHighlightedBreakKey(entry),
			name: getHighlightedBreakName(entry),
			origin: getTuneDisplayName(entry.tuneName)
		})));

	const selectedItem = computed(() => {
		const item = items.value.find((item) => item.key === props.selectedKey);
		return item && {
			...item,
			isFromCollection: isBreakCollection(item.tuneName),
			otherTunes: getOtherTunesWithBreak(item).map((tuneName) => ({ tuneName, name: getTuneDisplayName(tuneName) })),
			descriptionHtml: item.descriptionFilename ? prepareDescriptionHtml(getBreakDescriptionHtml(item.descriptionFilename)) : null
		};
	});

	const categories = computed(() => [ ...REPERTOIRE_CATEGORIES, "all" as const ].map((key) => ({
		key,
		name: key === "all" ? i18n.t("highlighted-breaks.all") : config.filterCats[key](),
		isActive: key === "all" ? !isRepertoireCategory(props.category) : props.category === key
	})));

	const selectCategory = (category: Category) => {
		emit("update:category", category);
		// Garder le break ouvert s'il est aussi dans la nouvelle liste
		if (props.selectedKey && !getHighlightedBreaks(category).map(getHighlightedBreakKey).includes(props.selectedKey))
			emit("update:selectedKey", undefined);
	};

	// Tempo retenu par break, à partir de celui de son morceau
	const getDefaultSpeed = ({ tuneName, patternName }: Pick<HighlightedBreak, "tuneName" | "patternName">) => state.value.tunes[tuneName].patterns[patternName].speed;
	const defaultSpeed = computed(() => selectedItem.value ? getDefaultSpeed(selectedItem.value) : config.defaultSpeed);
	const playbackSettings = useListenSettings(() => selectedItem.value?.key ?? "", () => defaultSpeed.value);
	const getSettings = (item: typeof items.value[number]) => item.key === selectedItem.value?.key ? playbackSettings.value : {
		...playbackSettings.value,
		speed: loadListenSettings(item.key, getDefaultSpeed(item)).speed
	};

	const select = (key: string) => {
		if (key !== props.selectedKey)
			emit("update:selectedKey", key);
	};

	// Break choisi ailleurs (lien direct, liste ☰) : l'amener à l'écran
	const listRef = ref<HTMLElement>();
	watch(() => props.selectedKey, () => {
		requestAnimationFrame(() => {
			listRef.value?.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
		});
	}, { immediate: true });

	const handleDownload = (tuneName: string, patternName: string, playerRef: BeatboxReference) => {
		void download({
			type: ExportType.MP3,
			player: getPlayerById(playerRef.id),
			filename: `${tuneName} - ${patternName}`
		});
	};
</script>

<template>
	<div class="bb-tune-info bb-highlighted-breaks-info">
		<h1>{{i18n.t("highlighted-breaks.title")}}</h1>

		<div v-if="introHtml" v-html="introHtml"></div>

		<div class="btn-group flex-wrap mb-3" role="group">
			<button
				v-for="item in categories"
				:key="item.key"
				type="button"
				class="btn btn-outline-primary btn-sm"
				:class="{ active: item.isActive }"
				:aria-pressed="item.isActive"
				@click="selectCategory(item.key)"
			>{{item.name}}</button>
		</div>

		<MyInstrumentPicker v-model:playbackSettings="playbackSettings" class="mb-3" />

		<div class="bb-highlighted-breaks-list" ref="listRef">
			<div v-for="item in items" :key="item.key" class="bb-highlighted-break" :class="{ 'is-selected': item.key === selectedItem?.key }">
				<!-- .capture : l'adresse du break est posée avant que la grille s'ouvre, le bouton retour y revient -->
				<div @click.capture="select(item.key)">
					<PatternPlaceholder
						:settings="getSettings(item)"
						@update:settings="playbackSettings = $event"
						:tune-name="item.tuneName"
						:pattern-name="item.patternName"
						:label="{ title: item.name, subtitle: item.origin }"
						:readonly="true"
						v-slot="{ getPlayer }"
					>
						<PatternPlaceholderItem><a href="javascript:" v-tooltip="i18n.t('tune-info.download-mp3')" @click="handleDownload(item.tuneName, item.patternName, getPlayer())" draggable="false"><fa icon="download"/></a></PatternPlaceholderItem>
					</PatternPlaceholder>
				</div>

				<div v-if="item.key === selectedItem?.key" class="bb-highlighted-break-details">
					<div>
						{{selectedItem.isFromCollection ? i18n.t("highlighted-breaks.any-tune") : i18n.t("highlighted-breaks.origin")}}
						<a href="javascript:" @click="emit('openTune', selectedItem.tuneName)">{{selectedItem.origin}}</a>
						<template v-if="selectedItem.otherTunes.length > 0">
							<br />{{i18n.t("highlighted-breaks.also-in")}}
							<template v-for="(tune, i) in selectedItem.otherTunes" :key="tune.tuneName"><template v-if="i > 0">, </template><a href="javascript:" @click="emit('openTune', tune.tuneName)">{{tune.name}}</a></template>
						</template>
						<div v-if="selectedItem.descriptionHtml" v-html="selectedItem.descriptionHtml"></div>
					</div>
					<PlaybackSettingsPicker v-model="playbackSettings" :default-speed="defaultSpeed" />
				</div>
			</div>
		</div>
	</div>
</template>

<style lang="scss">
	.bb-highlighted-breaks-info {
		.bb-highlighted-break {
			margin-bottom: 0.5rem;

			&.is-selected .pattern-button {
				border-color: var(--bs-link-color);
			}
		}

		.bb-highlighted-break-details {
			display: flex;
			align-items: flex-start;
			justify-content: space-between;
			gap: 0.75rem;

			.btn {
				white-space: nowrap;
			}
			padding: 0.5rem 0 0.75rem 12px;
		}
	}
</style>
