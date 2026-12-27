<script setup lang="ts">
	import { stopAllPlayers } from "../services/player";
	import { ref, watch } from "vue";
	import Update from "./update.vue";
	import Help from "./help/help.vue";
	import ThemeToggle from "./help/theme-toggle.vue";
	import Listen from "./listen/listen.vue";
	import Home from "./home/home.vue";
	import Gestes from "./gestes/gestes.vue";
	import { History } from "../services/history";
	import { Route, useRouter } from "../services/router";
	import SharedTune from "./share/shared-tune.vue";
	import Compose from "./compose/compose.vue";
	import { useRefWithOverride } from "../utils";
	import { useI18n } from "../services/i18n";

	const props = defineProps<{
		storage: Record<string, string>;
		path?: string;
	}>();

	const emit = defineEmits<{
		"update:path": [path: string];
		"update:route": [route: Route];
	}>();

	const i18n = useI18n();

	const path = useRefWithOverride("", () => props.path, (path) => emit("update:path", path));

	const route = useRouter(path);

	watch(route, () => {
		emit("update:route", route.value);
	}, { deep: true, immediate: true });

	// Depuis un morceau d'Écouter, l'onglet ramène à la page d'arrivée
	const openListen = () => {
		if (route.value.tab === "listen")
			route.value = { tab: "listen" };
		else
			route.value = { tab: "listen", tuneName: route.value.tab === "compose" ? route.value.tuneName : undefined };
	};

	const history = new History(props.storage);

	const sidebarToggleContainer = ref<HTMLElement>();

	watch(() => route.value?.tab, () => {
		stopAllPlayers();
	});
</script>

<template>
	<div class="bb-overview">
		<Update />

		<span class="bb-overview-help">
			<ThemeToggle />
			<Help @about="route = { tab: 'home' }" />
		</span>

		<div class="nav nav-tabs">
			<span class="bb-sidebar-toggle-container" ref="sidebarToggleContainer"></span>
			<span class="nav-item"><a class="nav-link" :class="{ active: route.tab === 'listen' }" href="javascript:" @click="openListen()">{{i18n.t('overview.listen')}}</a></span>
			<span class="nav-item"><a class="nav-link" :class="{ active: route.tab === 'compose' }" href="javascript:" @click="route.tab = 'compose'">{{i18n.t('overview.compose')}}</a></span>
			<span class="nav-item"><a class="nav-link" :class="{ active: route.tab === 'gestes' }" href="javascript:" @click="route.tab = 'gestes'">{{i18n.t('overview.gestes')}}</a></span>
		</div>

		<div class="bb-overview-content">
			<template v-if="route.tab === 'home'">
				<Home />
			</template>

			<template v-if="route.tab === 'gestes'">
				<Gestes />
			</template>

			<template v-if="route.tab === 'shared'">
				<SharedTune
					:data="route.sharedTune"
					:history="history"
					@open="route = { tab: 'compose', tuneName: $event }"
				/>
			</template>

			<template v-if="route.tab === 'listen'">
				<Listen
					:tuneName="route.tuneName ?? null"
					@update:tuneName="route.tuneName = $event ?? undefined"
					v-model:editPattern="route.patternName"
					:sidebarToggleContainer="sidebarToggleContainer"
				/>
			</template>

			<template v-if="route.tab === 'compose'">
				<Compose
					:history="history"
					v-model:expandTune="route.tuneName"
					v-model:editPattern="route.patternName"
					v-model:importData="route.importData"
					:sidebarToggleContainer="sidebarToggleContainer"
				/>
			</template>
		</div>
	</div>
</template>

<style lang="scss">
	.bb-overview {
		display: flex;
		flex-direction: column;
		flex-grow: 1;
		max-height: 100vh;

		.bb-overview-toggle-patternList {
			position: absolute;
			top: 0.5em;
			left: 0.5em;
		}

		.bb-overview-help {
			position: absolute;
			top: 0.5em;
			right: 1em;
			display: flex;
		}

		> .nav {
			padding: 1em 1em 0 1em;

			@media (max-width: 767.98px) {
				/* À droite, la place des boutons d'affichage et d'aide, sinon ils recouvrent le dernier onglet */
				padding: 0.5em 6.5em 0 0.5em;

				.nav-link {
					padding-left: 0.3em;
					padding-right: 0.3em;
				}
			}
		}

		> .bb-overview-content {
			flex-grow: 1;
			display: flex;
			flex-direction: column;
			min-height: 0;
		}

		.bb-sidebar-toggle-container > :last-child {
			margin-right: 0.5em;
		}
	}
</style>