<script lang="ts">
	/**
	 * Marche à suivre pour installer le player, selon le navigateur. Ne s'affiche que si le navigateur n'a pas sa propre
	 * fenêtre d'installation (voir services/install.ts).
	 */
	export default {};
</script>

<script lang="ts" setup>
	import { computed, onBeforeUnmount, ref } from "vue";
	import config from "../../config";
	import { getAppInstructionsHtml, useI18n } from "../../services/i18n";
	import { InstallTarget, installTarget } from "../../services/install";
	import { closeOnBack } from "../../services/router";
	import { useModal } from "../utils/modal";

	const emit = defineEmits<{
		hidden: [];
	}>();

	const i18n = useI18n();

	let stopCloseOnBack: ReturnType<typeof closeOnBack> | undefined = closeOnBack(() => {
		stopCloseOnBack = undefined;
		emit("hidden");
	});

	const modalRef = ref<HTMLElement>();
	useModal(modalRef, {
		onHidden: () => {
			stopCloseOnBack?.();
			stopCloseOnBack = undefined;
			emit("hidden");
		}
	});

	onBeforeUnmount(() => {
		stopCloseOnBack?.({ leavePage: true });
	});

	const STEPS: Record<InstallTarget, () => string[]> = {
		"in-app-ios": () => [i18n.t("install.in-app-menu"), i18n.t("install.in-app-ios"), i18n.t("install.in-app-again")],
		"in-app-android": () => [i18n.t("install.in-app-menu"), i18n.t("install.in-app-android"), i18n.t("install.in-app-again")],
		"ios-safari": () => [i18n.t("install.ios-safari-share"), i18n.t("install.ios-add"), i18n.t("install.ios-confirm")],
		"ios-other": () => [i18n.t("install.ios-other-share"), i18n.t("install.ios-add"), i18n.t("install.ios-confirm")],
		"android-firefox": () => [i18n.t("install.android-menu"), i18n.t("install.android-add"), i18n.t("install.confirm")],
		"android-chromium": () => [i18n.t("install.android-menu"), i18n.t("install.android-add"), i18n.t("install.confirm")],
		"mac-safari": () => [i18n.t("install.mac-menu"), i18n.t("install.confirm")],
		"windows-firefox": () => [i18n.t("install.windows-firefox"), i18n.t("install.windows-firefox-pin")],
		"desktop-chromium": () => [i18n.t("install.desktop-icon"), i18n.t("install.confirm")],
		"unsupported": () => []
	};
	const steps = computed(() => STEPS[installTarget]());

	const isInApp = installTarget.startsWith("in-app");
	const showOthers = ref(false);
</script>

<template>
	<Teleport to="body">
		<div class="modal fade bb-install-dialog" tabindex="-1" aria-hidden="true" ref="modalRef">
			<div class="modal-dialog modal-dialog-scrollable">
				<div class="modal-content">
					<div class="modal-header">
						<h1 class="modal-title fs-5">{{i18n.t("install.title")}}</h1>
						<button type="button" class="btn-close" data-bs-dismiss="modal" :aria-label="i18n.t('general.dialog-close')"></button>
					</div>
					<div class="modal-body">
						<p>{{i18n.t("install.why", { appName: config.appName })}}</p>
						<p v-if="isInApp"><strong>{{i18n.t("install.in-app")}}</strong></p>
						<p v-if="steps.length === 0"><strong>{{i18n.t("install.unsupported")}}</strong></p>
						<ol v-else>
							<li v-for="step in steps" :key="step">{{step}}</li>
						</ol>

						<button type="button" class="btn btn-link px-0" :aria-expanded="showOthers" @click="showOthers = !showOthers">{{i18n.t("install.others")}}</button>
						<div v-if="showOthers" v-html="getAppInstructionsHtml()"></div>
					</div>
					<div class="modal-footer">
						<button type="button" class="btn btn-primary" data-bs-dismiss="modal">{{i18n.t("general.dialog-ok")}}</button>
					</div>
				</div>
			</div>
		</div>
	</Teleport>
</template>

<style lang="scss">
	.bb-install-dialog ol {
		padding-left: 1.5rem;
		font-size: 1.1rem;

		li {
			margin-bottom: 0.75rem;
		}
	}
</style>
