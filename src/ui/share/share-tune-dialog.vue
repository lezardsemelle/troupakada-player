<script lang="ts">
	/**
	 * Partage d'un morceau entier en un geste : envoi par l'appli de son choix, ou copie du lien.
	 */
	export default {};
</script>

<script setup lang="ts">
	import { computed, ref } from "vue";
	import { injectStateRequired } from "../../services/state";
	import { encodeSharedTune, shareAuthor } from "../../services/shareTune";
	import { makeAbsoluteUrl } from "../../services/utils";
	import { useModal } from "../utils/modal";
	import { useI18n } from "../../services/i18n";

	const props = defineProps<{
		tuneName: string;
	}>();

	const emit = defineEmits<{
		hidden: [];
	}>();

	const i18n = useI18n();
	const state = injectStateRequired();

	const modalRef = ref<HTMLElement>();
	const modal = useModal(modalRef, {
		onHidden: () => {
			emit("hidden");
		}
	});

	const tune = computed(() => state.value.tunes[props.tuneName]);
	const speed = ref(tune.value.speed ?? state.value.playbackSettings.speed);

	const url = computed(() => makeAbsoluteUrl(`#/partage/${encodeSharedTune({
		name: props.tuneName,
		author: shareAuthor.value,
		tune: { ...tune.value, speed: speed.value }
	})}`));

	const text = computed(() => shareAuthor.value.trim()
		? i18n.t("share-tune.message-author", { tuneName: props.tuneName, author: shareAuthor.value.trim() })
		: i18n.t("share-tune.message", { tuneName: props.tuneName }));

	// Absent de certains navigateurs d'ordinateur : il reste alors la copie du lien.
	const canSend = !!navigator.share;

	const send = async () => {
		try {
			await navigator.share({ title: props.tuneName, text: text.value, url: url.value });
			modal.hide();
		} catch (e: unknown) {
			// AbortError : la personne a refermé le menu de partage
			if (!(e instanceof DOMException && e.name === "AbortError"))
				await copy();
		}
	};

	const linkRef = ref<HTMLInputElement>();
	const copyState = ref<"copied" | "failed">();

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url.value);
			copyState.value = "copied";
		} catch {
			// navigator.clipboard n'existe qu'en HTTPS (pas en essai par le wifi) et manque dans certaines applis
			linkRef.value?.select();
			copyState.value = document.execCommand("copy") ? "copied" : "failed";
		}
	};
</script>

<template>
	<Teleport to="body">
		<div class="modal fade bb-share-tune-dialog" tabindex="-1" aria-hidden="true" ref="modalRef">
			<div class="modal-dialog">
				<div class="modal-content">
					<div class="modal-header">
						<h1 class="modal-title fs-5">{{i18n.t("share-tune.title", { tuneName })}}</h1>
						<button type="button" class="btn-close" data-bs-dismiss="modal" :aria-label="i18n.t('general.dialog-close')"></button>
					</div>
					<div class="modal-body">
						<div class="mb-3">
							<label class="form-label" for="bb-share-author">{{i18n.t("share-tune.author")}}</label>
							<input id="bb-share-author" type="text" class="form-control" maxlength="60" v-model="shareAuthor" @input="copyState = undefined" />
						</div>
						<div class="mb-3">
							<label class="form-label" for="bb-share-speed">{{i18n.t("share-tune.speed", { speed })}}</label>
							<input id="bb-share-speed" type="range" class="form-range" min="30" max="180" v-model.number="speed" @input="copyState = undefined" />
						</div>
						<div class="d-grid gap-2 mb-3">
							<button v-if="canSend" type="button" class="btn btn-primary" @click="send()"><fa icon="share"/>{{" "}}{{i18n.t("share-tune.send")}}</button>
							<button type="button" class="btn" :class="canSend ? 'btn-secondary' : 'btn-primary'" @click="copy()">
								<fa :icon="copyState === 'copied' ? 'check' : 'copy'"/>{{" "}}{{copyState === "copied" ? i18n.t("share-tune.copied") : i18n.t("share-tune.copy")}}
							</button>
						</div>
						<input ref="linkRef" type="text" readonly class="form-control form-control-sm" :value="url" :aria-label="i18n.t('share-tune.link')" />
						<small v-if="copyState === 'failed'" class="text-danger" role="status">{{i18n.t("share-tune.copy-failed")}}</small>
						<small v-else class="text-body-secondary">{{i18n.t("share-tune.help")}}</small>
					</div>
				</div>
			</div>
		</div>
	</Teleport>
</template>
