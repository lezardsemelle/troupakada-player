import { defineConfig } from 'vite';
import vuePlugin from '@vitejs/plugin-vue';
import { plugin as mdPlugin, Mode } from 'vite-plugin-markdown';
import audioFilesPlugin from './rollup-audio-files';
import { viteSingleFile } from "vite-plugin-singlefile";
import troupakadaSaveTunePlugin from './scripts/vite-plugin-save-tune';

export default defineConfig(({ mode }) => ({
	define: {
		'process.env.DISABLE_SW': String(mode === 'development')
	},
	resolve: {
		// beatbox.js-export embarque sinon sa propre copie de beatbox.js, sans aucun son enregistré : MP3 exportés muets
		dedupe: ['beatbox.js']
	},
	plugins: [
		vuePlugin(),
		mdPlugin({ mode: [Mode.HTML] }),
		audioFilesPlugin(),
		viteSingleFile(),
		troupakadaSaveTunePlugin()
	],
	build: {
		sourcemap: true,
		target: ["es2022", "chrome89", "edge89", "safari15", "firefox89", "opera75"],
	},
	test: {
		environment: 'happy-dom'
	}
}));
