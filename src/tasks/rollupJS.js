import environments from 'gulp-environments';
import { rollup, watch } from 'rollup';
import { babel } from '@rollup/plugin-babel';
import commonjs from '@rollup/plugin-commonjs';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import cleanup from 'rollup-plugin-cleanup';
import postcss from 'rollup-plugin-postcss';
import svg from 'rollup-plugin-svg';
import log from 'fancy-log';
import hash from '../util/RollupHashPlugin.js';
import Config from '../config.js';

const isDev = environments.development;
const isProd = environments.production;

export default async (
	options = {
		inputOptions: {},
		outputOptions: {},
		babelOptions: {},
		resolveOptions: {},
		postcssOptions: {},
		commonjsOptions: {},
		cleanupOptions: {},
		watchOptions: {},
	},
) => {
	const versionManifest = Config.versionManifest;
	const manifestOptions = { ...versionManifest };
	if (options.versionPattern !== undefined) {
		manifestOptions.versionPattern = options.versionPattern;
	}

	const inputOptions = {
		input: '',
		plugins: [
			nodeResolve({ preferBuiltins: false, ...options.resolveOptions }),
			postcss({ ...options.postcssOptions }),
			svg(),
			commonjs({ ...options.commonjsOptions }),
			babel({ ...options.babelOptions }),
			versionManifest !== false && hash(manifestOptions),
			isProd() && cleanup({ ...options.cleanupOptions }),
			isProd() && terser(),
		],
		onwarn(warning, warn) {
			if (warning.code === 'UNRESOLVED_IMPORT') {
				const message = `'${warning.source}' is imported by ${warning.importer}, but could not be resolved. If this is an external dependency (https://rollupjs.org/guide/en/#warning-treating-module-as-external-dependency) - please add it to inputOptions.external (https://rollupjs.org/guide/en/#external)`;
				throw new Error(message);
			}

			// Use default for everything else
			warn(warning);
		},
		...options.inputOptions,
	};
	const outputOptions = {
		dir: 'public',
		entryFileNames: '[name].js',
		format: 'es',
		sourcemap: true,
		...options.outputOptions,
	};

	if (isDev() && options.watchOptions !== false) {
		return new Promise((resolve) => {
			const watcher = watch({
				...inputOptions,
				output: [outputOptions],
				watch: {
					...options.watchOptions,
				},
			});
			watcher.on('event', (event) => {
				if (event.code === 'START') {
					log(Config.projectTitle, 'Starting "rollup"...');
				}
				if (event.code === 'BUNDLE_END') {
					log(Config.projectTitle, 'END "rollup" after ' + (event.duration / 1000).toFixed(2) + ' s');
					if (event.result) {
						event.result.close();
					}
				}
				if (event.code === 'END') {
					resolve();
				}
				if (event.code === 'ERROR' || event.code === 'FATAL') {
					log.error('rollup watch ERROR', event);
				}
			});
		});
	} else {
		const bundle = await rollup(inputOptions);
		return await bundle.write(outputOptions);
	}
};
