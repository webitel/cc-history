import { shallowMount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';

import Pdfs from '../pdfs.vue';

vi.mock('../../../../../../composables/useVideocallFilesAccess', () => ({
	useVideocallFilesAccess: () => ({
		hasDeleteAccess: true,
	}),
}));

vi.mock('vue-router', () => ({
	useRoute: () => ({
		params: {
			pathMatch: 'route-id',
		},
	}),
}));

describe('call pdfs tab', () => {
	it('requests files by the id of the loaded call', () => {
		const pinia = createPinia();
		setActivePinia(pinia);

		const wrapper = shallowMount(Pdfs, {
			props: {
				call: {
					id: 'call-id',
				},
			},
			global: {
				plugins: [
					pinia,
				],
				stubs: {
					AgentPdfsTabSdk: {
						name: 'agent-pdfs-tab-sdk',
						props: [
							'entityIdValue',
						],
						template: '<div />',
					},
				},
			},
		});

		expect(
			wrapper
				.findComponent({
					name: 'agent-pdfs-tab-sdk',
				})
				.props('entityIdValue'),
		).toBe('call-id');
	});
});
