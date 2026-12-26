<script lang="ts">
	/**
	 * Renders the notes of a pattern as a table, with a toolbar that allows to play the notes and various other actions,
	 * and the notes being editable (unless opened in read-only mode).
	 */
	export default {};
</script>

<script setup lang="ts">
	import config, { Instrument } from "../../config";
	import { BeatboxReference, createBeatbox, getPlayerById, patternToBeatbox } from "../../services/player";
	import { compressPattern, patternEquals, updateStroke } from "../../state/pattern";
	import { normalizePlaybackSettings, PlaybackSettings, updatePlaybackSettings } from "../../state/playbackSettings";
	import { createPattern, getPatternFromState } from "../../state/state";
	import { clone } from "../../utils";
	import defaultTunes from "../../defaultTunes";
	import { troupakadaTunes } from "../../troupakadaTunes";
	import { isRepertoireCategory } from "../../repertoireCategories";
	import { isEqual } from "lodash-es";
	import StrokeDropdown from "./stroke-dropdown.vue";
	import { injectStateRequired } from "../../services/state";
	import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
	import { showAlert, showConfirm } from "../utils/alert";
	import vTooltip from "../utils/tooltip";
	import { CustomPopover } from "../utils/popover.vue";
	import PatternPlayerToolbar from "./pattern-player-toolbar.vue";
	import MuteButton from "../playback-settings/mute-button.vue";
	import HeadphonesButton from "../playback-settings/headphones-button.vue";
	import AbstractPlayer, { PositionData } from "../utils/abstract-player.vue";
	import { useI18n } from "../../services/i18n";
	import { myInstrument } from "../../services/myInstrument";
	import { addCountIn, BarRange, BEATS_PER_BAR, countIn, cutToBars, getBarCount, getRampSpeed, normalizeBarRange, SpeedRamp } from "../../services/practice";
	import PracticePicker from "./practice-picker.vue";
	import MyInstrumentPicker from "../playback-settings/my-instrument-picker.vue";

	type StrokeDropdownInfo = {
		instr: Instrument,
		i: number,
		sequence?: string
	};

	const state = injectStateRequired();

	const props = withDefaults(defineProps<{
		player?: BeatboxReference;
		tuneName: string;
		patternName: string;
		readonly?: boolean;
		/** Réglages de la page qui ouvre la grille (tempo, instruments coupés...). Par défaut, ceux du state. */
		settings?: PlaybackSettings;
	}>(), {
		readonly: false
	});

	const emit = defineEmits<{
		"update:settings": [settings: PlaybackSettings];
	}>();

	const i18n = useI18n();

	const pattern = computed(() => getPatternFromState(state.value, props.tuneName, props.patternName)!);

	const playerRef = ref<BeatboxReference>(props.player || createBeatbox(true));
	const playbackSettings = ref<PlaybackSettings>({
		...normalizePlaybackSettings(clone(props.settings ?? state.value.playbackSettings)),
		speed: props.settings?.speed ?? pattern.value.speed,
		loop: pattern.value.loop || !!props.settings?.loop
	});
	const currentStrokeDropdown = ref<StrokeDropdownInfo>();

	const originalPattern = computed(() => defaultTunes.getPattern(props.tuneName, props.patternName));

	const upbeatBeats = computed(() => Math.ceil(pattern.value.upbeat / pattern.value.time));

	const containerRef = ref<HTMLElement>();
	const abstractPlayerRef = ref<InstanceType<typeof AbstractPlayer>>();

	watch(playbackSettings, () => {
		if (props.settings) {
			// La boucle propre au pattern ne doit pas devenir un réglage de la page
			const loop = pattern.value?.loop ? props.settings.loop : playbackSettings.value.loop;
			const settings = { ...clone(playbackSettings.value), loop };
			if (!isEqual(settings, props.settings))
				emit("update:settings", settings);
		}
	}, { deep: true });

	watch([
		() => playbackSettings.value.volume,
		() => playbackSettings.value.volumes
	], () => {
		if(!props.settings && (playbackSettings.value.volume != state.value.playbackSettings.volume || !isEqual(playbackSettings.value.volumes, state.value.playbackSettings.volumes))) {
			updatePlaybackSettings(state.value.playbackSettings, {
				volume: playbackSettings.value.volume,
				volumes: playbackSettings.value.volumes
			});
		}
	}, { deep: true });

	watch([
		() => state.value.playbackSettings.volume,
		() => state.value.playbackSettings.volumes
	], () => {
		if(playbackSettings.value.volume != state.value.playbackSettings.volume || !isEqual(playbackSettings.value.volumes, state.value.playbackSettings.volumes)) {
			playbackSettings.value.volume = state.value.playbackSettings.volume;
			playbackSettings.value.volumes = clone(state.value.playbackSettings.volumes);
		}
	}, { deep: true });

	const barCount = computed(() => getBarCount(pattern.value?.length ?? 0));
	const requestedRange = ref<BarRange>();
	const range = computed({
		// La longueur du pattern peut changer après coup dans Composer
		get: () => normalizeBarRange(requestedRange.value, barCount.value),
		set: (range) => {
			requestedRange.value = range;
		}
	});
	const ramp = ref<SpeedRamp>();
	/** Nombre de tours complets depuis le départ, pour le tempo progressif. */
	const rounds = ref(0);
	let lastBeat: number | undefined;

	const firstBeat = computed(() => range.value ? (range.value.from - 1) * BEATS_PER_BAR : 0);
	const lastBeatExclusive = computed(() => range.value ? Math.min(range.value.to * BEATS_PER_BAR, pattern.value.length) : pattern.value.length);

	const effectiveSettings = computed((): PlaybackSettings => ({
		...playbackSettings.value,
		speed: ramp.value ? getRampSpeed(playbackSettings.value.speed, ramp.value, rounds.value) : playbackSettings.value.speed,
		loop: playbackSettings.value.loop || !!range.value || !!ramp.value
	}));

	const fullRawPattern = computed(() => patternToBeatbox(pattern.value, { ...playbackSettings.value, loop: effectiveSettings.value.loop }));

	const rawPattern = computed(() => {
		const raw = range.value ? cutToBars(fullRawPattern.value, range.value) : fullRawPattern.value;
		return countIn.value ? addCountIn(raw, playbackSettings.value.volume) : raw;
	});

	// beatbox.js s'arrête en différé (fondu de 10 ms) et supporte mal de changer de pattern entre-temps
	const stopping = ref(false);

	const resetPosition = async () => {
		const player = getPlayerById(playerRef.value.id);
		rounds.value = 0;
		lastBeat = undefined;
		stopping.value = true;
		try {
			await player.stop();
			player.setPosition(0);
		} finally {
			stopping.value = false;
		}
	};

	// Ces réglages changent la durée de ce qui est joué : la position en cours n'a plus de sens, on repart du début.
	// "sync" pour arrêter le lecteur avant qu'il ne reçoive le nouveau pattern.
	watch([range, countIn], (value, oldValue) => {
		if (!isEqual(value, oldValue))
			void resetPosition();
	}, { flush: "sync" });

	// Ouverte pendant la lecture depuis la page, qui joue sans décompte
	if (countIn.value)
		void resetPosition();

	watch([ramp, () => playbackSettings.value.speed], () => {
		rounds.value = 0;
	});

	// Le lecteur est partagé avec la page, qui joue le pattern entier et sans décompte
	onBeforeUnmount(() => void resetPosition());

	const handlePosition = ({ beat, player }: PositionData) => {
		if (beat == null)
			rounds.value = 0;
		else if (player.playing === 1 && lastBeat != null && beat < lastBeat)
			rounds.value++;
		lastBeat = beat;

		// Pendant le décompte, aucun temps du pattern n'est encore joué
		if(beat == null || isOutsideRange(beat)) {
			containerRef.value!.querySelector(".beat.active")?.classList.remove("active");
		} else {
			const activeBeat = containerRef.value!.querySelector(".beat.active");
			const beatEl = containerRef.value!.querySelector(`.beat-i-${Math.floor(beat)}`);
			if (activeBeat && activeBeat !== beatEl) {
				activeBeat.classList.remove("active");
			}
			if (beatEl && beatEl !== activeBeat) {
				beatEl.classList.add("active");
			}
		}
	};

	const getPositionMarkerLeft = ({ beat }: PositionData<false>) => {
		// pattern.value peut devenir undefined si le pattern disparaît du state pendant que la
		// modale reste ouverte (ex. rechargement d'un state plus ancien depuis un autre onglet) —
		// éviter un crash plutôt que planter sur .time d'un pattern inexistant.
		if (!pattern.value)
			return 0;

		// Pendant le décompte, le repère attend sur la première case
		const start = range.value ? firstBeat.value : -pattern.value.upbeat / pattern.value.time;
		const stroke = Math.max(beat, start) * pattern.value.time;
		const strokeIdx = Math.floor(stroke);
		const strokeEl = containerRef.value!.querySelector<HTMLElement>(".stroke-i-"+strokeIdx);
		return strokeEl ? (strokeEl.offsetLeft + strokeEl.offsetWidth * (stroke - strokeIdx)) : 0;
	};

	const getScrollInset = () => containerRef.value!.querySelector<HTMLElement>("tbody th")?.offsetWidth ?? 0;

	const isOutsideRange = (beat: number) => !!range.value && (beat < firstBeat.value || beat >= lastBeatExclusive.value);

	const getBeatClass = (i: number) => {
		let positiveI = i;
		while(positiveI < 0) // Support negative numbers properly
			positiveI += 4;

		const ret = [ "beat-"+(positiveI%4), "beat-i-"+i ];
		if(positiveI%4 == 3)
			ret.push("before-bar");
		if(positiveI%4 == 0)
			ret.push("after-bar");
		if (isOutsideRange(i))
			ret.push("outside-range");
		return ret;
	};

	const getStrokeClass = (realI: number, instrumentKey: Instrument) => {
		let i = realI - pattern.value.upbeat;

		const ret = [
			"stroke-"+(i%pattern.value.time),
			"stroke-i-"+i
		];
		if((i+1)%pattern.value.time == 0)
			ret.push("before-beat");
		if(i%pattern.value.time == 0)
			ret.push("after-beat");
		if((i+1)%(pattern.value.time*4) == 0)
			ret.push("before-bar");
		if(i%(pattern.value.time*4) == 0)
			ret.push("after-bar");

		if(originalPattern.value && (originalPattern.value[instrumentKey][realI] || "").trim() != (pattern.value[instrumentKey][realI] || "").trim())
			ret.push("has-changes");
		if (isOutsideRange(i / pattern.value.time))
			ret.push("outside-range");

		return ret;
	};

	const setPosition = (event: MouseEvent) => {
		let tr = event.target instanceof HTMLElement ? event.target.closest("tr") : undefined;
		let firstBeatEl = tr?.querySelector("td.beat");

		if (tr && firstBeatEl) {
			const upbeat = pattern.value.upbeat / pattern.value.time;
			const trRect = tr.getBoundingClientRect();
			const beatRect = firstBeatEl.getBoundingClientRect();
			const beat = (pattern.value.length + upbeat) * (event.clientX - beatRect.left) / (tr.offsetWidth - beatRect.left + trRect.left) - upbeat;
			lastBeat = undefined; // Revenir en arrière à la main n'est pas un tour de plus
			abstractPlayerRef.value!.setBeat(isOutsideRange(beat) ? firstBeat.value : beat);
		}
	};

	const hasLocalChanges = computed(() => originalPattern.value && !patternEquals(originalPattern.value, pattern.value));

	// Un morceau/pattern flambant neuf (créé via "+ Nouveau morceau" ou "+" break, jamais encore
	// intégré) n'a pas d'original à comparer : hasLocalChanges resterait toujours faux pour lui.
	// On propose quand même "Enregistrer" dès qu'il contient au moins une frappe.
	const hasContent = computed(() => config.instrumentKeys.some((instr) => (pattern.value[instr] || []).some((stroke) => stroke && stroke.trim() !== "")));

	// "Enregistrer" écrit dans troupakadaTunes.json (voir CLAUDE.md) : ce fichier ne doit contenir que
	// les morceaux de Troup'akada, jamais un morceau officiel du répertoire RoR (ex. modifier un break
	// de "Xango" par erreur et cliquer "Enregistrer" y écrirait "Xango" à tort). On n'autorise donc le
	// bouton que pour un morceau déjà présent dans troupakadaTunes.json, ou un morceau entièrement
	// nouveau (absent de tout le répertoire par défaut, donc forcément créé par l'utilisateur·ice).
	const isTroupakadaTune = computed(() => Object.prototype.hasOwnProperty.call(troupakadaTunes, props.tuneName));
	const isTroupakadaOrNewTune = computed(() => isTroupakadaTune.value || !defaultTunes[props.tuneName]);
	const canSaveToJson = computed(() => isTroupakadaOrNewTune.value && (hasLocalChanges.value || (!originalPattern.value && hasContent.value)));

	const reset = async () => {
		if(await showConfirm({
			title: () => i18n.t("pattern-player.restore-title"),
			message: () => i18n.t("pattern-player.restore-message"),
			variant: "warning",
			okLabel: () => i18n.t("pattern-player.restore-ok")
		}))
			createPattern(state.value, props.tuneName, props.patternName, originalPattern.value || undefined);
	};

	// Ne fonctionne qu'avec `yarn dev-server` : écrit directement dans src/troupakadaTunes.json via
	// le plugin Vite troupakadaSavePlugin (vite.config.ts). Sans effet dans un build de production.
	const isDev = import.meta.env.DEV;
	const saving = ref(false);

	// Pour un morceau neuf : les cases Troup'akada / Combatucada / Les Frappas cochées dans Composer
	// (aucune cochée : "troupakada" par défaut, voir src/troupakadaTunes.ts).
	const newTuneCategories = computed(() => {
		const categories = isTroupakadaTune.value ? [] : (state.value.tunes[props.tuneName]?.categories ?? []).filter(isRepertoireCategory);
		return categories.length > 0 ? categories : undefined;
	});

	const saveToTroupakadaTunes = async () => {
		saving.value = true;
		try {
			const compressed = compressPattern(pattern.value, originalPattern.value || undefined, false);
			const response = await fetch("/__troupakada/save-pattern", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					tuneName: props.tuneName,
					patternName: props.patternName,
					pattern: compressed,
					categories: newTuneCategories.value
				})
			});
			const result = await response.json();
			if(!response.ok) {
				await showAlert({
					title: () => i18n.t("pattern-player.save-error-title"),
					message: (result.errors || [response.statusText]).join("\n"),
					variant: "danger"
				});
				return;
			}
			await showAlert({
				title: () => i18n.t("pattern-player.save-success-title"),
				message: () => i18n.t("pattern-player.save-success-message"),
				variant: "success"
			});
		} catch(e: any) {
			await showAlert({
				title: () => i18n.t("pattern-player.save-error-title"),
				message: e.message,
				variant: "danger"
			});
		} finally {
			saving.value = false;
		}
	};

	const clickStroke = (instrumentKey: Instrument, i: number) => {
		if(isEqual(currentStrokeDropdown.value, { instr: instrumentKey, i }))
			closeStrokeDropdown();
		else {
			openStrokeDropdown({ instr: instrumentKey, i });
		}
	};

	const onStrokeChange = (newStroke: string, prev: boolean) => {
		if(currentStrokeDropdown.value && (!prev || currentStrokeDropdown.value.i > 0))
			updateStroke(pattern.value, currentStrokeDropdown.value.instr, currentStrokeDropdown.value.i - (prev ? 1 : 0), newStroke);
	};

	const onStrokePrevNext = (previous: boolean = false) => {
		if(!currentStrokeDropdown.value || previous && currentStrokeDropdown.value.i == 0 || !previous && currentStrokeDropdown.value.i >= pattern.value.length*pattern.value.time - 1)
			return currentStrokeDropdown.value = undefined;

		openStrokeDropdown({
			instr: currentStrokeDropdown.value.instr,
			i: currentStrokeDropdown.value.i + (previous ? -1 : 1)
		});
	};

	const strokeDropdownRef = ref<HTMLElement>();
	const strokeDropdownPopover = ref<CustomPopover>();

	const openStrokeDropdown = (info: StrokeDropdownInfo) => {
		currentStrokeDropdown.value = info;
	};

	const closeStrokeDropdown = () => {
		currentStrokeDropdown.value = undefined;
	};

	watch(currentStrokeDropdown, () => {
		if (strokeDropdownPopover.value) {
			strokeDropdownPopover.value.dispose();
			strokeDropdownPopover.value = undefined;
		}

		void nextTick(() => {
			if (currentStrokeDropdown.value) {
				strokeDropdownPopover.value = new CustomPopover(`#bb-pattern-player-stroke-${currentStrokeDropdown.value.instr}-${currentStrokeDropdown.value.i}`, { content: strokeDropdownRef.value!, placement: 'bottom' });
				strokeDropdownPopover.value.show();
			}
		});
	}, { immediate: true });
</script>

<template>
	<div>
		<PatternPlayerToolbar
			:tuneName="tuneName"
			:patternName="patternName"
			:player="playerRef"
			v-model:playbackSettings="playbackSettings"
			:readonly="readonly"
		>
			<PracticePicker v-model:range="range" v-model:ramp="ramp" :bar-count="barCount" :speed="playbackSettings.speed" :tune-speed="pattern.speed" />
			<strong v-if="ramp" class="bb-ramp-speed" role="status">{{effectiveSettings.speed}} BPM</strong>
			<MyInstrumentPicker v-model:playbackSettings="playbackSettings" />

			<slot />

			<button v-if="canSaveToJson && isDev" type="button" class="btn btn-success" :disabled="saving" @click="saveToTroupakadaTunes()"><fa icon="save"/>{{" "}}{{i18n.t("pattern-player.save")}}</button>
			<button v-if="hasLocalChanges" type="button" class="btn btn-warning" @click="reset()"><fa icon="eraser"/>{{" "}}{{i18n.t("pattern-player.restore")}}</button>
		</PatternPlayerToolbar>

		<div class="bb-pattern-player-container" ref="containerRef">
			<table class="bb-pattern-player" :class="`time-${pattern.time}`">
				<thead>
					<tr>
						<th></th>
						<td class="instrument-operations">
							<MuteButton instrument="all" v-model:playbackSettings="playbackSettings"/>
						</td>
						<td v-for="i in upbeatBeats" :key="i" :colspan="i == 1 ? (pattern.upbeat-1) % pattern.time + 1 : pattern.time" class="beat" :class="getBeatClass(i-1 - upbeatBeats)" @click="setPosition($event)"><span>{{i - upbeatBeats}}</span></td>
						<td v-for="i in pattern.length" :key="i" :colspan="pattern.time" class="beat" :class="getBeatClass(i-1)" @click="setPosition($event)"><span>{{i}}</span></td>
					</tr>
				</thead>
				<tbody>
					<tr v-for="instrumentKey in config.instrumentKeys" :key="instrumentKey" :class="{ 'my-instrument': instrumentKey === myInstrument }">
						<th>{{config.instruments[instrumentKey].name()}}</th>
						<td class="instrument-operations">
							<HeadphonesButton :instrument="instrumentKey" v-model:playbackSettings="playbackSettings" groupSurdos />
							<MuteButton :instrument="instrumentKey" v-model:playbackSettings="playbackSettings" />
						</td>
						<td v-for="i in pattern.length*pattern.time + pattern.upbeat" :key="i" class="stroke" :class="getStrokeClass(i-1, instrumentKey)" v-tooltip="config.strokesDescription[pattern[instrumentKey][i-1]]?.() || ''">
							<span v-if="readonly" class="stroke-inner">{{config.strokes[pattern[instrumentKey][i-1]] || '\xa0'}}</span>
							<a v-if="!readonly"
								href="javascript:" class="stroke-inner"
								:id="`bb-pattern-player-stroke-${instrumentKey}-${i-1}`"
								@click="clickStroke(instrumentKey, i-1)"
								draggable="false"
							>
								{{config.strokes[pattern[instrumentKey][i-1]] || '\xa0'}}
							</a>
						</td>
					</tr>
				</tbody>
			</table>

			<AbstractPlayer
				:player="playerRef"
				:rawPattern="rawPattern"
				:playbackSettings="effectiveSettings"
				:firstBeat="firstBeat"
				:passive="stopping"
				:getScrollInset="getScrollInset"
				:getLeft="getPositionMarkerLeft"
				@position="handlePosition"
				ref="abstractPlayerRef"
			/>

			<div v-if="currentStrokeDropdown" class="popover bs-popover-auto fade" ref="strokeDropdownRef">
				<div class="popover-arrow"></div>
				<div class="popover-body">
					<StrokeDropdown :instrument="currentStrokeDropdown.instr" :model-value="pattern[currentStrokeDropdown.instr][currentStrokeDropdown.i] || ' '" @change="onStrokeChange($event, false)" @change-prev="onStrokeChange($event, true)" @prev="onStrokePrevNext(true)" @next="onStrokePrevNext(false)" @close="closeStrokeDropdown()" />
				</div>
			</div>
		</div>
	</div>
</template>

<style lang="scss">
	.bb-pattern-player-container {
		width: 100%;
		overflow-x: auto;
		padding: 1em 0;
		position: relative;

		.bb-pattern-player {
			table-layout: fixed;

			.stroke {
				border-right: 1px solid var(--bs-border-color);
				text-align: center;
				position: relative;

				&.has-changes {
					background-color: var(--bb-modified);
					// --bb-modified est une teinte claire/moyenne dans les deux thèmes ; le texte
					// hérité (clair en thème sombre) devient illisible dessus sans cette couleur fixe.
					color: #212529;
				}
			}

			.stroke-inner {
				display: inline-block;
				min-width: 2.7ex;
				min-height: 1em;
				text-decoration: none;
				color: inherit;
			}

			thead td {
				border-bottom: 1px solid var(--bb-strong-border-color);
				padding-bottom: .5ex;
			}

			.beat, .stroke.before-beat {
				border-right: 1px solid var(--bb-strong-border-color);
			}

			.instrument-operations, .stroke.before-bar, .beat.before-bar {
				border-right: 2px solid var(--bb-strong-border-color);
			}

			.instrument-operations {
				text-align: right;

				a + a {
					margin-left: 0.25rem;
				}
			}

			.beat {
				cursor: pointer;
			}

			.beat span {
				display: inline-block;
				padding: 0 .5ex;
				border-radius: 10px;
				transition: background-color 1s, color 1s;
			}

			.beat.active span {
				background-color: var(--bb-active-beat-bg);
				color: var(--bb-active-beat-color);
				transition: none;
			}

			tbody th {
				padding-right: 1ex;
			}

			tbody th, td.instrument-operations {
				white-space: nowrap;
			}

			// Les noms d'instruments restent visibles quand la grille défile
			th {
				position: sticky;
				left: 0;
				z-index: 1;
				background-color: var(--bs-body-bg);
			}

			.my-instrument {
				// Dégradé uni : se superpose au fond opaque de la colonne figée
				> * {
					background-image: linear-gradient(var(--bb-my-instrument), var(--bb-my-instrument));
				}

				> .has-changes {
					background-image: none;
				}
			}

			.outside-range {
				opacity: 0.3;
			}

			&.time-2 {
				.stroke-inner {
					min-width: 5.4ex;
				}
			}

			&.time-8 {
				// Group the 8 croches of a beat visually into pairs, keeping only the light default
				// border between pairs (not the stronger beat/bar border) instead of one after every stroke
				.stroke-0, .stroke-2, .stroke-4, .stroke-6 {
					border-right: none;
				}
			}

			&.time-12 {
				.stroke-inner {
					// 1ex d'origine rendait les cases quasi illisibles (bien plus étroites qu'en 8/8) :
					// les triolets/quintolets ont plus de cases par temps que les autres subdivisions,
					// mais le conteneur défile déjà horizontalement (overflow-x: auto plus haut), donc
					// autant garder des cases lisibles plutôt que les comprimer au minimum.
					min-width: 1.8ex;
				}

				.stroke-0, .stroke-1, .stroke-3, .stroke-4, .stroke-6, .stroke-7, .stroke-9, .stroke-10 {
					border-right: none;
				}
			}

			&.time-20 {
				.stroke-inner {
					// 1ex d'origine rendait les cases quasi illisibles (bien plus étroites qu'en 8/8) :
					// les triolets/quintolets ont plus de cases par temps que les autres subdivisions,
					// mais le conteneur défile déjà horizontalement (overflow-x: auto plus haut), donc
					// autant garder des cases lisibles plutôt que les comprimer au minimum.
					min-width: 1.8ex;
				}

				.stroke-0, .stroke-1, .stroke-2, .stroke-3,
				.stroke-5, .stroke-6, .stroke-7, .stroke-8,
				.stroke-10,.stroke-11,.stroke-12,.stroke-13,
				.stroke-15,.stroke-16,.stroke-17,.stroke-18 {
					border-right: none;
				}
			}
		}
	}
</style>