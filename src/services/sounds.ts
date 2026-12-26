import { inflateRaw } from "pako";
import Beatbox from "beatbox.js";
import { decode } from "base64-arraybuffer";

/** En dessous de cette fraction du pic du son, le début du fichier est considéré comme du silence. */
const SILENCE_THRESHOLD = 0.01;
/** Marge gardée avant l'attaque, en secondes. */
const ATTACK_MARGIN = 0.001;

/** Nombre d'échantillons de silence à retirer au début d'un son. */
export function getLeadingSilence(channels: Float32Array[], sampleRate: number): number {
	// Boucles simples : cette fonction parcourt tous les sons au démarrage
	let peak = 0;
	for (const channel of channels) {
		for (let i = 0; i < channel.length; i++) {
			const value = Math.abs(channel[i]);
			if (value > peak)
				peak = value;
		}
	}
	if (peak === 0)
		return 0;

	let onset = Infinity;
	for (const channel of channels) {
		let i = 0;
		while (i < channel.length && Math.abs(channel[i]) <= peak * SILENCE_THRESHOLD)
			i++;
		onset = Math.min(onset, i);
	}
	return Math.max(0, onset - Math.round(ATTACK_MARGIN * sampleRate));
}

/**
 * Certains MP3 (timbal, quelques voix) commencent par ~25 ms de silence ajoutées à l'encodage, que le navigateur
 * ne retire pas toujours : la frappe s'entend en retard sur les autres instruments.
 */
function trimLeadingSilence(audioContext: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
	const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
	const start = getLeadingSilence(channels, buffer.sampleRate);
	if (start === 0)
		return buffer;

	const trimmed = audioContext.createBuffer(buffer.numberOfChannels, buffer.length - start, buffer.sampleRate);
	channels.forEach((channel, i) => trimmed.copyToChannel(channel.subarray(start) as Float32Array<ArrayBuffer>, i));
	return trimmed;
}

/**
 * Décode tous les sons avec un seul AudioContext. Beatbox.registerInstrument() en ouvre un par son (130 au
 * démarrage), une ressource que les téléphones limitent.
 */
export async function registerAudioFiles(audioFiles: Record<string, string>): Promise<void> {
	const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
	if (!AudioContextClass)
		return;

	const audioContext: AudioContext = new AudioContextClass();
	await Promise.all(Object.keys(audioFiles).map(async (filename) => {
		const m = filename.match(/^(.*?)_([a-f0-9]+)\.mp3$/i);
		if (!m) {
			// eslint-disable-next-line no-console
			console.warn(`Unexpected audio file name: ${filename}`);
			return;
		}

		const key = `${m[1]}_${String.fromCodePoint(parseInt(m[2], 16))}`;
		try {
			const data = inflateRaw(new Uint8Array(decode(audioFiles[filename]))).buffer as ArrayBuffer;
			const audioBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
				void audioContext.decodeAudioData(data, resolve, reject);
			});
			Beatbox._instruments[key] = { key, audioBuffer: trimLeadingSilence(audioContext, audioBuffer) };
		} catch (err) {
			// eslint-disable-next-line no-console
			console.error(`Error decoding ${filename}`, err);
		}
	}));
	await audioContext.close();
}

/** Réglages mesurés sur les morceaux du répertoire, tous instruments ensemble : plus d'écrêtage au volume par défaut. */
const LIMITER = { gain: 1.5, threshold: -9, knee: 6, ratio: 20, attack: 0, release: 0.08, output: 0.9 };

const limitedContexts = new WeakSet<BaseAudioContext>();

/**
 * Ajoute un limiteur en sortie. Quand tous les instruments frappent ensemble, leur somme atteint environ 3 fois
 * le maximum possible : sans limiteur, le navigateur écrête et le son sature.
 */
function ensureLimiter(audioContext: BaseAudioContext): void {
	if (limitedContexts.has(audioContext))
		return;
	limitedContexts.add(audioContext);

	const destination = audioContext.destination;
	const input = audioContext.createGain();
	input.gain.value = LIMITER.gain;
	const limiter = audioContext.createDynamicsCompressor();
	limiter.threshold.value = LIMITER.threshold;
	limiter.knee.value = LIMITER.knee;
	limiter.ratio.value = LIMITER.ratio;
	limiter.attack.value = LIMITER.attack;
	limiter.release.value = LIMITER.release;
	const output = audioContext.createGain();
	output.gain.value = LIMITER.output;
	input.connect(limiter).connect(output).connect(destination);

	// beatbox.js branche chaque son directement sur audioContext.destination
	Object.defineProperty(audioContext, "destination", { value: input });
}

/** S'applique à tous les lecteurs, y compris celui que beatbox.js-export crée pour l'export MP3/WAV. */
export function installLimiter(): void {
	const scheduleSound = Beatbox.prototype._scheduleSound;
	Beatbox.prototype._scheduleSound = function(...args) {
		ensureLimiter(this._audioContext!);
		return scheduleSound.apply(this, args);
	};
}

/** Sur iPhone, le bouton « silencieux » coupe le son des pages web sauf si elles se déclarent comme lecteur audio. */
export function requestPlaybackAudioSession(): void {
	const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
	if (audioSession)
		audioSession.type = "playback";
}
