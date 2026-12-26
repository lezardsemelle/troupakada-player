<script lang="ts">
	/**
	 * Practice tools of the pattern player: count-in, loop over a few bars and gradually rising tempo.
	 */
	export default {};
</script>

<script setup lang="ts">
	import { computed } from "vue";
	import HybridPopoverButton from "../utils/hybrid-popover-button.vue";
	import { BarRange, countIn, normalizeBarRange, SpeedRamp } from "../../services/practice";
	import { useI18n } from "../../services/i18n";
	import { generateId } from "../../utils";

	const props = defineProps<{
		barCount: number;
		range?: BarRange;
		ramp?: SpeedRamp;
		/** Tempo de départ, choisi dans les paramètres de lecture. */
		speed: number;
		/** Tempo du morceau, proposé comme tempo à atteindre. */
		tuneSpeed: number;
	}>();

	const emit = defineEmits<{
		"update:range": [range: BarRange | undefined];
		"update:ramp": [ramp: SpeedRamp | undefined];
	}>();

	const i18n = useI18n();
	const id = `bb-practice-${generateId()}`;

	const from = computed({
		get: () => props.range?.from ?? 1,
		set: (from) => {
			emit("update:range", normalizeBarRange({ from, to: Math.max(from, to.value) }, props.barCount));
		}
	});

	const to = computed({
		get: () => props.range?.to ?? props.barCount,
		set: (to) => {
			emit("update:range", normalizeBarRange({ from: Math.min(from.value, to), to }, props.barCount));
		}
	});

	const rampEnabled = computed({
		get: () => !!props.ramp,
		set: (enabled) => {
			emit("update:ramp", enabled ? {
				step: 5,
				every: 2,
				target: Math.min(MAX_SPEED, props.tuneSpeed > props.speed ? props.tuneSpeed : props.speed + 20)
			} : undefined);
		}
	});

	const MAX_SPEED = 180;

	const updateRamp = (key: keyof SpeedRamp, event: Event, min: number, max: number) => {
		const input = event.target as HTMLInputElement;
		const value = Math.round(Number(input.value));
		const valid = input.value !== "" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : props.ramp![key];
		input.value = `${valid}`;
		emit("update:ramp", { ...props.ramp!, [key]: valid });
	};
</script>

<template>
	<HybridPopoverButton custom-class="bb-practice-picker" :variant="countIn || range || ramp ? 'info' : 'secondary'" :title="i18n.t('practice.title')">
		<template #button>
			<fa icon="clock"/>{{" "}}{{i18n.t("practice.button")}}{{" "}}<fa icon="caret-down"/>
		</template>

		<div class="form-check">
			<input :id="`${id}-count-in`" type="checkbox" class="form-check-input" v-model="countIn"/>
			<label :for="`${id}-count-in`" class="form-check-label">{{i18n.t("practice.count-in")}}</label>
		</div>

		<template v-if="barCount > 1">
			<hr/>
			<div class="bb-practice-row">
				<label :for="`${id}-from`">{{i18n.t("practice.loop-from")}}</label>
				<select :id="`${id}-from`" class="form-select form-select-sm" v-model.number="from">
					<option v-for="i in barCount" :key="i" :value="i">{{i}}</option>
				</select>
				<label :for="`${id}-to`">{{i18n.t("practice.loop-to")}}</label>
				<select :id="`${id}-to`" class="form-select form-select-sm" v-model.number="to">
					<option v-for="i in barCount" :key="i" :value="i">{{i}}</option>
				</select>
				<button v-if="range" type="button" class="btn btn-secondary btn-sm" @click="emit('update:range', undefined)">{{i18n.t("practice.loop-all")}}</button>
			</div>
			<small class="text-body-secondary">{{i18n.t("practice.loop-help")}}</small>
		</template>

		<hr/>
		<div class="form-check">
			<input :id="`${id}-ramp`" type="checkbox" class="form-check-input" v-model="rampEnabled"/>
			<label :for="`${id}-ramp`" class="form-check-label">{{i18n.t("practice.ramp")}}</label>
		</div>
		<template v-if="ramp">
			<div class="bb-practice-row">
				<label :for="`${id}-step`">{{i18n.t("practice.ramp-step")}}</label>
				<input :id="`${id}-step`" type="number" class="form-control form-control-sm" min="1" max="50" :value="ramp.step" @change="updateRamp('step', $event, 1, 50)"/>
				<span>BPM</span>
			</div>
			<div class="bb-practice-row">
				<label :for="`${id}-every`">{{i18n.t("practice.ramp-every")}}</label>
				<input :id="`${id}-every`" type="number" class="form-control form-control-sm" min="1" max="50" :value="ramp.every" @change="updateRamp('every', $event, 1, 50)"/>
				<span>{{i18n.t("practice.ramp-rounds")}}</span>
			</div>
			<div class="bb-practice-row">
				<label :for="`${id}-target`">{{i18n.t("practice.ramp-target")}}</label>
				<input :id="`${id}-target`" type="number" class="form-control form-control-sm" min="30" :max="MAX_SPEED" :value="ramp.target" @change="updateRamp('target', $event, 30, MAX_SPEED)"/>
				<span>BPM</span>
			</div>
			<small v-if="ramp.target <= speed" class="text-danger">{{i18n.t("practice.ramp-too-low", { speed })}}</small>
			<small v-else class="text-body-secondary">{{i18n.t("practice.ramp-help", { speed })}}</small>
		</template>
	</HybridPopoverButton>
</template>

<style lang="scss">
	.bb-practice-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.25rem 0;

		.form-select {
			width: auto;
		}

		.form-control {
			width: 5em;
		}
	}
</style>
