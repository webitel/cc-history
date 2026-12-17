// temporary: verifies the coverage report from reusable-workflows@v2 (do not merge)
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';
import { defineConfig, loadEnv } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import vueDevTools from 'vite-plugin-vue-devtools';
import { vite as vidstack } from 'vidstack/plugins';

// https://vitejs.dev/config/
export default ({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const isStagingEnv = env.VITE_STAGING_ENV === 'true';

	return defineConfig({
		base: '/history',
		build: {
			sourcemap: isStagingEnv,
			minify: !isStagingEnv, // Disable minification for readable debugging
		},
		server: {
			// host: true,  // uncomment me to enable localhost access by IP (including from other devices in the network)
		},
		css: {
			preprocessorOptions: {
				scss: {
					api: 'modern',
				},
			},
		},
		optimizeDeps: {
			include: [
				'clipboard-copy',
				'deep-equal',
				'deepmerge',
			],
			exclude: [
				'@webitel/ui-sdk/icons',
				'@webitel/styleguide',
			],
		},
		resolve: {
			dedupe: [
				'vue',
				'@vue/compat',
				'vidstack',
			],
			alias: {
				vue: '@vue/compat',
				'@': resolve(__dirname, 'src'),
				'lodash/fp': 'lodash-es',
				lodash: 'lodash-es',
				/* vue-datepicker v4 relies on date-fns v2
         where "/esm" dir still exists. need to update vue-datepicker to v8 at least */
				'date-fns/esm': 'date-fns',
			},
			// preserveSymlinks: false,
		},
		plugins: [
			vue({
				template: {
					compilerOptions: {
						compatConfig: {
							MODE: 2,
						},

						isCustomElement: (tag) => tag.startsWith('media-'),
					},
				},
			}),
			vidstack(),
			// https://www.npmjs.com/package/vite-plugin-node-polyfills
			nodePolyfills({
				// are needed for csv-parse
				include: [
					'buffer',
					'stream',
				],
				globals: {
					Buffer: true, // can also be 'build', 'dev', or false
				},
			}),
			vueDevTools(),
		],
		test: {
			globals: true,
			coverage: {
				enabled: true,
				reporter: 'json',
				// without `include` Vitest only reports files imported by tests,
				// so untested files would be invisible instead of 0%
				include: [
					'src/**/*.{js,ts,vue}',
				],
				exclude: [
					'**/*.d.ts',
					'**/*.{test,spec,config}.*',
					'**/{__tests__,tests,test,e2e,gen,gen-wire,locale}/**',
				],
			},
			server: {
				deps: {
					inline: [
						'@webitel/ui-sdk/src',
						'@webitel/api-services',
						'@webitel/ui-datalist',
					],
				},
			},
			alias: {
				/**
				 * override the default alias vue -> vue/compat for dev and prod,
				 * which is creating 2 vue instances while running tests :(
				 */
				vue: 'vue',
			},
			environment: 'happy-dom',
			setupFiles: [
				'./tests/config/config.js',
			],
		},
	});
};
