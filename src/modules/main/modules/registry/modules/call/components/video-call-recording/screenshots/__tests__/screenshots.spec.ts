import { flushPromises, shallowMount } from '@vue/test-utils';
import { PdfServicesAPI } from '@webitel/api-services/api';
import { createStore } from 'vuex';

import Screenshots from '../screenshots.vue';

vi.mock('@webitel/api-services/api', () => ({
	downloadFile: vi.fn(),
	getMediaUrl: vi.fn(() => ''),
	FileServicesAPI: {
		delete: vi.fn(),
	},
	PdfServicesAPI: {
		createCallExport: vi.fn(() => Promise.resolve()),
	},
}));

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

describe('call screenshots tab', () => {
	it('creates the pdf export for the id of the loaded call', async () => {
		const wrapper = shallowMount(Screenshots, {
			props: {
				call: {
					id: 'call-id',
					files: {},
				},
				namespace: 'call',
			},
			global: {
				plugins: [
					createStore({
						state: {
							call: {
								isLoading: false,
							},
						},
					}),
				],
				stubs: {
					'wt-action-bar': {
						name: 'wt-action-bar',
						emits: [
							'click:download-pdf',
						],
						template: '<div />',
					},
				},
			},
		});

		wrapper
			.findComponent({
				name: 'wt-action-bar',
			})
			.vm.$emit('click:download-pdf');
		await flushPromises();

		expect(PdfServicesAPI.createCallExport).toHaveBeenCalledWith(
			expect.objectContaining({
				callId: 'call-id',
			}),
		);
	});
});
