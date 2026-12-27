<script lang="ts">
	/**
	 * Bouton soleil/lune. Il fixe le mode clair ou sombre ; le mode automatique reste dans le menu d'aide.
	 */
	export default {};
</script>

<script lang="ts" setup>
	import { computed } from "vue";
	import { theme, themePreference } from "../../services/bootstrap";
	import { useI18n } from "../../services/i18n";

	const i18n = useI18n();

	const isDark = computed(() => theme.value === "dark");
	const label = computed(() => isDark.value ? i18n.t("theme-toggle.light") : i18n.t("theme-toggle.dark"));

	const toggle = () => {
		themePreference.value = isDark.value ? "light" : "dark";
	};
</script>

<template>
	<button type="button" class="btn btn-link bb-theme-toggle" :aria-label="label" :title="label" @click="toggle()">
		<fa :icon="isDark ? 'sun' : 'moon'" fixed-width />
	</button>
</template>
