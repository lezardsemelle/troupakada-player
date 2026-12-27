<script lang="ts">
	/**
	 * Page d'arrivée d'Écouter : chercher un morceau, ou choisir un répertoire et voir ses morceaux.
	 */
	export default {};
</script>

<script setup lang="ts">
	import { computed, ref } from "vue";
	import config, { Category } from "../../config";
	import { BREAK_COLLECTIONS, getHighlightedBreaks, getTuneDisplayName, HIGHLIGHTED_BREAKS_TUNE_NAME, isBreakCollection } from "../../highlightedBreaks";
	import { getLocalizedDisplayName, useI18n } from "../../services/i18n";
	import { getListenCategory, LISTEN_GROUPS, rememberListenCategory } from "../../services/listenCategory";
	import { injectStateRequired } from "../../services/state";
	import { isDraftTune } from "../../troupakadaTunes";
	import { isRepertoireCategory } from "../../repertoireCategories";
	import InstallInvite from "../help/install-invite.vue";
	import { filterPatternList } from "../pattern-list-filter.vue";
	import { MAX_BREAK_RESULTS, searchBreaks } from "../../services/breakSearch";

	const emit = defineEmits<{
		/** category : le répertoire d'où vient le choix, pour que la liste du morceau affiche le même */
		select: [tuneName: string, category?: Category, patternName?: string];
	}>();

	/** Recherche en cours, gardée par le parent pour la retrouver au retour d'un morceau */
	const text = defineModel<string>("text", { default: "" });

	const i18n = useI18n();
	const state = injectStateRequired();

	const category = ref(getListenCategory());

	const getTunes = (cat: Category, search = "") => filterPatternList(state.value, { text: search, cat }).filter((tuneName) => !isDraftTune(tuneName));

	/** Les morceaux d'un répertoire. Les recueils de breaks ont leur propre rubrique, sauf s'ils sont en favoris. */
	const getGroupTunes = (cat: Category) => getTunes(cat).filter((tuneName) => cat === "favorites" || !isBreakCollection(tuneName));

	const groups = computed(() => LISTEN_GROUPS.map((key) => ({
		key,
		name: config.filterCats[key](),
		count: getGroupTunes(key).length
	})));

	const isSearching = computed(() => text.value.trim() !== "");

	const tuneNames = computed(() => {
		if (isSearching.value)
			return getTunes("all", text.value);
		return category.value ? getGroupTunes(category.value) : undefined;
	});

	const breaks = computed(() => isSearching.value ? searchBreaks(state.value, text.value) : []);

	/** Le groupe affiché, si ce n'est ni RoR ni une recherche : ses breaks sont alors en tête de ses morceaux. */
	const breaksGroup = computed(() => !isSearching.value && category.value && isRepertoireCategory(category.value) ? category.value : undefined);
	const breakCount = computed(() => getHighlightedBreaks(breaksGroup.value).length);

	const selectCategory = (newCategory: Category) => {
		text.value = "";
		category.value = newCategory;
		rememberListenCategory(newCategory);
	};
</script>

<template>
	<div class="bb-listen-home">
		<InstallInvite />

		<h1>{{i18n.t("listen-home.title")}}</h1>

		<input type="search" class="form-control form-control-lg" v-model="text" :placeholder="i18n.t('listen-home.search')" :aria-label="i18n.t('listen-home.search')" />

		<div class="bb-listen-home-groups">
			<button
				v-for="group in groups"
				:key="group.key"
				type="button"
				class="btn btn-outline-primary"
				:class="{ active: !isSearching && category === group.key }"
				:aria-pressed="!isSearching && category === group.key"
				@click="selectCategory(group.key)"
			>
				<strong>{{group.name}}</strong>
				<small>{{i18n.t("listen-home.tune-count", { count: group.count })}}</small>
			</button>
		</div>

		<div class="bb-listen-home-shortcuts">
			<button type="button" class="btn btn-secondary" :class="{ active: !isSearching && category === 'favorites' }" :aria-pressed="!isSearching && category === 'favorites'" @click="selectCategory('favorites')"><fa icon="star"/>{{" "}}{{i18n.t("listen-home.favorites")}}</button>
			<button v-if="!breaksGroup && breakCount > 0" type="button" class="btn btn-secondary" @click="emit('select', HIGHLIGHTED_BREAKS_TUNE_NAME, 'all')"><fa icon="music"/>{{" "}}{{i18n.t("highlighted-breaks.title")}}</button>
		</div>

		<section v-if="!isSearching" class="bb-listen-home-collections">
			<h2>{{i18n.t("listen-home.break-collections")}}</h2>
			<div>
				<button v-for="tuneName in BREAK_COLLECTIONS" :key="tuneName" type="button" class="btn btn-secondary" @click="emit('select', tuneName, category)">
					{{getTuneDisplayName(tuneName)}}
				</button>
			</div>
		</section>

		<template v-if="tuneNames">
			<h2 v-if="!isSearching || tuneNames.length > 0 || breaks.length === 0">{{isSearching ? i18n.t("listen-home.results") : config.filterCats[category!]()}}</h2>
			<button v-if="breaksGroup && breakCount > 0" type="button" class="btn btn-outline-primary w-100 mb-2" @click="emit('select', HIGHLIGHTED_BREAKS_TUNE_NAME, breaksGroup)">
				<fa icon="music"/>{{" "}}{{i18n.t("highlighted-breaks.title")}} ({{breakCount}})
			</button>
			<div v-if="tuneNames.length > 0" class="bb-listen-home-tunes">
				<button v-for="tuneName in tuneNames" :key="tuneName" type="button" class="btn btn-secondary" @click="emit('select', tuneName, isSearching ? undefined : category)">
					{{getLocalizedDisplayName(state.tunes[tuneName].displayName || tuneName)}}
				</button>
			</div>
			<p v-else-if="breaks.length === 0" class="text-body-secondary">{{isSearching ? i18n.t("listen-home.no-results") : i18n.t("listen-home.no-favorites")}}</p>
			<template v-if="breaks.length > 0">
				<h2 class="mt-4">{{i18n.t("listen-home.breaks")}}</h2>
				<div class="bb-listen-home-tunes">
					<button v-for="item in breaks.slice(0, MAX_BREAK_RESULTS)" :key="`${item.tuneName}/${item.patternName}`" type="button" class="btn btn-secondary" @click="emit('select', item.tuneName, undefined, item.patternName)">
						<strong>{{item.name}}</strong><br />
						<small>{{getTuneDisplayName(item.tuneName)}}</small>
					</button>
				</div>
				<p v-if="breaks.length > MAX_BREAK_RESULTS" class="text-body-secondary mt-2">{{i18n.t("listen-home.more-breaks", { count: breaks.length - MAX_BREAK_RESULTS })}}</p>
			</template>
		</template>
		<p v-else-if="!isSearching" class="text-body-secondary">{{i18n.t("listen-home.choose")}}</p>
	</div>
</template>

<style lang="scss">
	.bb-listen-home {
		max-width: 740px;
		margin: 0 auto;

		.bb-listen-home-groups {
			display: grid;
			grid-template-columns: repeat(2, 1fr);
			gap: 0.75rem;
			margin: 1rem 0 0.75rem;

			@media (min-width: 768px) {
				grid-template-columns: repeat(4, 1fr);
			}

			.btn {
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: center;
				min-height: 5rem;
			}
		}

		.bb-listen-home-shortcuts {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
			margin-bottom: 1.5rem;
		}

		.bb-listen-home-collections {
			margin-bottom: 1.5rem;

			h2 {
				font-size: 1.1rem;
			}

			> div {
				display: grid;
				grid-template-columns: repeat(3, 1fr);
				gap: 0.5rem;
			}
		}

		.bb-listen-home-tunes {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
			gap: 0.5rem;

			.btn {
				min-height: 2.75rem;
				overflow-wrap: anywhere;
			}
		}
	}
</style>
