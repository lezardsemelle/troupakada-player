<script lang="ts">
	/** Invitation à installer le player, en haut d'Écouter. Une fois fermée, elle ne revient plus. */
	export default {};
</script>

<script lang="ts" setup>
	import { useI18n } from "../../services/i18n";
	import { dismissInstallInvite, install, showInstallInvite } from "../../services/install";

	const i18n = useI18n();
</script>

<template>
	<div v-if="showInstallInvite" class="bb-install-invite">
		<fa icon="mobile-alt" />
		<span>{{i18n.t("install.invite")}}</span>
		<button type="button" class="btn btn-primary btn-sm" @click="install()">{{i18n.t("install.install")}}</button>
		<button type="button" class="btn-close" :aria-label="i18n.t('install.dismiss')" @click="dismissInstallInvite()"></button>
	</div>
</template>

<style lang="scss">
	.bb-install-invite {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--bs-border-color);
		border-radius: var(--bs-border-radius);

		> span {
			flex-grow: 1;
		}

		.btn {
			white-space: nowrap;
			min-height: 36px;
		}

		.btn-close {
			flex-shrink: 0;
			padding: 10px;
		}
	}
</style>
