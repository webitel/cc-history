import { createMemoryHistory, createRouter } from 'vue-router';

import callViewRoute from '../call-view';

const router = createRouter({
	history: createMemoryHistory(),
	routes: callViewRoute,
});

describe('call view route', () => {
	it.each([
		'/view/call_view/1f0c2b7e-9d4a-4c55-8a2e-3b1d6f7a9c10',
		'/view/call_view/1f0c2b7e-9d4a-4c55-8a2e-3b1d6f7a9c10/call-info',
	])('matches %s', (path) => {
		expect(router.resolve(path).params.pathMatch).toBe(
			'1f0c2b7e-9d4a-4c55-8a2e-3b1d6f7a9c10',
		);
	});

	it.each([
		'/view/call_view/..%2F..%2Fx',
		'/view/call_view/..',
		'/view/call_view/a/b',
	])('does not match %s', (path) => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		expect(router.resolve(path).matched).toHaveLength(0);
	});
});
