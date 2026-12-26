<script lang="ts">
	/**
	 * Lets the user pick the instrument that they play (remembered for all tunes) and listen to everyone, to their
	 * instrument alone or to everyone else.
	 */
	export default {};
</script>

<script setup lang="ts">
	import { computed } from "vue";
	import config, { Instrument } from "../../config";
	import { PlaybackSettings } from "../../state/playbackSettings";
	import { applyListenMode, getListenMode, ListenMode, myInstrument, playableInstruments } from "../../services/myInstrument";
	import { useI18n } from "../../services/i18n";

	const props = defineProps<{
		playbackSettings: PlaybackSettings;
	}>();

	const emit = defineEmits<{
		"update:playbackSettings": [playbackSettings: PlaybackSettings];
	}>();

	const i18n = useI18n();

	const mode = computed(() => getListenMode(props.playbackSettings, myInstrument.value));

	const setMode = (newMode: ListenMode) => {
		emit("update:playbackSettings", applyListenMode(props.playbackSettings, newMode, myInstrument.value));
	};

	const handleInstrument = (event: Event) => {
		const previousMode = mode.value;
		myInstrument.value = ((event.target as HTMLSelectElement).value || undefined) as Instrument | undefined;
		// « Seul » et « Sans » suivent le nouvel instrument
		if (previousMode === "solo" || previousMode === "without")
			setMode(myInstrument.value ? previousMode : "all");
	};

	const modes = computed(() => [
		{ key: "all" as const, label: i18n.t("my-instrument.all"), tooltip: i18n.t("my-instrument.all-tooltip") },
		{ key: "solo" as const, label: i18n.t("my-instrument.solo"), tooltip: i18n.t("my-instrument.solo-tooltip") },
		{ key: "without" as const, label: i18n.t("my-instrument.without"), tooltip: i18n.t("my-instrument.without-tooltip") }
	]);
</script>

<template>
	<div class="bb-my-instrument-picker">
		<select class="form-select" :value="myInstrument ?? ''" :aria-label="i18n.t('my-instrument.label')" @change="handleInstrument($event)">
			<option value="">{{i18n.t("my-instrument.choose")}}</option>
			<option v-for="instrumentKey in playableInstruments" :key="instrumentKey" :value="instrumentKey">{{config.instruments[instrumentKey].name()}}</option>
		</select>
		<div v-if="myInstrument" class="btn-group">
			<button
				v-for="item in modes"
				:key="item.key"
				type="button"
				class="btn btn-secondary"
				:class="{ active: mode === item.key }"
				:aria-pressed="mode === item.key"
				:title="item.tooltip"
				@click="setMode(item.key)"
			>{{item.label}}</button>
		</div>
		<button v-else-if="mode !== 'all'" type="button" class="btn btn-secondary" @click="setMode('all')">{{i18n.t("tune-info.unmute-all")}}</button>
		<span v-if="!mode" class="text-body-secondary"><fa icon="volume-mute"/>{{" "}}{{i18n.t("tune-info.muted-instruments")}}</span>
	</div>
</template>

<style lang="scss">
	.bb-my-instrument-picker {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;

		.form-select {
			width: auto;
		}
	}
</style>
