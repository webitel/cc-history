import { normalizeMessages } from '../normalizeMessages';

const message = (fromId?: string) => ({
	id: '1',
	date: '0',
	text: 'hello',
	from: fromId
		? {
				id: fromId,
				name: 'name',
			}
		: undefined,
});

describe('normalizeMessages', () => {
	it('takes the member type from the matching peer', () => {
		const [result] = normalizeMessages(
			[
				message('1'),
			],
			[
				{
					type: 'bot',
				},
			],
		);

		expect(result.member).toMatchObject({
			type: 'bot',
			self: true,
		});
	});

	it.each([
		[
			'the peer index is out of range',
			message('5'),
			[
				{
					type: 'user',
				},
			],
		],
		[
			'the message has no sender',
			message(),
			[
				{
					type: 'user',
				},
			],
		],
		[
			'peers are missing',
			message('1'),
			undefined,
		],
	])('keeps the message when %s', (_, item, peers) => {
		const [result] = normalizeMessages(
			[
				item,
			],
			peers,
		);

		expect(result.text).toBe('hello');
		expect(result.member).toMatchObject({
			type: undefined,
			self: false,
		});
	});
});
