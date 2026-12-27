<script lang="ts" setup>
	import { computed, nextTick, ref, TeleportProps, watch } from "vue";
	import { normalizeState } from "../../state/state";
	import { stopAllPlayers } from "../../services/player";
	import { provideState } from "../../services/state";
	import TuneInfo from "./tune-info.vue";
	import HighlightedBreaksInfo from "./highlighted-breaks-info.vue";
	import { HIGHLIGHTED_BREAKS_TUNE_NAME } from "../../highlightedBreaks";
	import { useRefWithOverride } from "../../utils";
	import { getListenCategory, LISTEN_GROUPS, rememberListenCategory } from "../../services/listenCategory";
	import { DEFAULT_FILTER, Filter } from "../pattern-list-filter.vue";
	import config, { type Category } from "../../config";
	import { useI18n } from "../../services/i18n";
	import ListenHome from "./listen-home.vue";
	import TuneList from "./tune-list.vue";
	import HybridSidebar from "../utils/hybrid-sidebar.vue";

	const props = defineProps<{
		/** null shows the start page */
		tuneName?: string | null;
		editPattern?: string;
		sidebarToggleContainer?: TeleportProps['to'];
	}>();

	const emit = defineEmits<{
		"update:tuneName": [tuneName: string | null | undefined];
		"update:editPattern": [patternName: string | undefined];
	}>();

	const tuneName = useRefWithOverride(undefined, () => props.tuneName, (tuneName) => emit("update:tuneName", tuneName));
	const editPattern = useRefWithOverride(undefined, () => props.editPattern, (patternName) => emit("update:editPattern", patternName));

	const i18n = useI18n();

	const state = ref(normalizeState());
	provideState(state);

	const isSidebarExpanded = ref(false);
	const infoRef = ref<HTMLElement>();

	const filter = ref<Filter>({ ...DEFAULT_FILTER, cat: getListenCategory() ?? DEFAULT_FILTER.cat });

	// Un morceau inconnu (vieux lien, morceau créé dans Composer) ramène aussi à la page d'arrivée
	const isHomeTune = (name: string | null | undefined) => !name || (name !== HIGHLIGHTED_BREAKS_TUNE_NAME && !state.value.tunes[name]);
	const isHome = computed(() => isHomeTune(tuneName.value));

	// La page d'arrivée retrouve sa recherche et sa position au retour d'un morceau
	const homeText = ref("");
	let homeScroll = 0;

	watch(tuneName, (newTuneName, oldTuneName) => {
		isSidebarExpanded.value = false;
		stopAllPlayers();

		if (infoRef.value && isHomeTune(oldTuneName))
			homeScroll = infoRef.value.scrollTop;

		// La page d'arrivée et les morceaux défilent dans le même bloc : sans ça, un morceau s'ouvrirait au milieu
		void nextTick(() => {
			infoRef.value?.scrollTo({ top: isHomeTune(newTuneName) ? homeScroll : 0, behavior: "instant" });
		});
	}, { immediate: true });

	const handleCategory = (category: Category) => {
		filter.value = { text: "", cat: category };
		rememberListenCategory(category);
	};

	const handleSelect = (newTuneName: string, category?: Category, patternName?: string) => {
		filter.value = { text: "", cat: category ?? getListenCategory() ?? DEFAULT_FILTER.cat };
		editPattern.value = patternName;
		tuneName.value = newTuneName;
	};

	const isGroup = (category: Category) => LISTEN_GROUPS.some((group) => group === category);

	const handleHome = () => {
		// Arriver sur la liste d'où vient le morceau, même après un lien direct
		if (isGroup(filter.value.cat))
			rememberListenCategory(filter.value.cat);
		editPattern.value = undefined;
		tuneName.value = undefined;
	};
</script>

<template>
	<div class="bb-listen">
		<HybridSidebar v-if="!isHome" v-model:isExpanded="isSidebarExpanded" :toggleContainer="sidebarToggleContainer">
			<TuneList v-model:filter="filter" v-model:tuneName="tuneName" v-model:editPattern="editPattern" />

			<template v-slot:toggle>
				<button type="button" class="btn btn-secondary" @click="isSidebarExpanded = !isSidebarExpanded">
					<fa icon="bars" />
				</button>
			</template>
		</HybridSidebar>

		<div class="bb-listen-info" ref="infoRef">
			<button v-if="!isHome" type="button" class="btn btn-link bb-listen-back" @click="handleHome()">‹ {{isGroup(filter.cat) ? config.filterCats[filter.cat]() : i18n.t("listen.back")}}</button>
			<ListenHome v-if="isHome" v-model:text="homeText" @select="handleSelect" />
			<HighlightedBreaksInfo v-else-if="tuneName === HIGHLIGHTED_BREAKS_TUNE_NAME" v-model:selectedKey="editPattern" :category="filter.cat" @update:category="handleCategory($event)" @open-tune="handleSelect($event, filter.cat)" />
			<TuneInfo v-else-if="tuneName" :tuneName="tuneName" :category="filter.cat" v-model:editPattern="editPattern" />
		</div>
	</div>
</template>

<style lang="scss">
	.bb-listen {
		display: flex;
		flex-grow: 1;
		min-height: 0;

		.bb-tune-list {
			flex-grow: 1;
		}

		.bb-listen-info {
			width: 0;
			flex-grow: 1;
			padding: 1.2em;
			overflow: auto;

			.bb-listen-back {
				display: block;
				max-width: 740px;
				width: 100%;
				min-height: 44px;
				margin: -0.75rem auto 0;
				padding: 0;
				text-align: left;
				text-decoration: none;
			}

			.bb-tune-info {
				max-width: 740px;
				margin: 0 auto;
			}
		}
	}
</style>