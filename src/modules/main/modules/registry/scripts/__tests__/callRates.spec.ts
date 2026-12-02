import { describe, expect, it } from 'vitest';
import { formatCallScore, getCallRaters } from '../callRates';

const auditor = (id: string) => ({
	id,
	name: `Auditor ${id}`,
});

describe('formatCallScore', () => {
	it('joins scores of all rates', () => {
		expect(
			formatCallScore({
				rates: [
					{
						scoreRequired: 50,
					},
					{
						scoreRequired: 100,
					},
				],
				scoreRequired: 100,
			}),
		).toBe('50.00, 100.00');
	});

	it('falls back to the single score without rates', () => {
		expect(
			formatCallScore({
				scoreRequired: 87.5,
			}),
		).toBe('87.50');
	});

	it('returns null for a not rated call', () => {
		expect(formatCallScore({})).toBeNull();
	});
});

describe('getCallRaters', () => {
	it('returns the first auditor and count of other distinct auditors', () => {
		expect(
			getCallRaters({
				rates: [
					{
						ratedBy: auditor('1'),
					},
					{
						ratedBy: auditor('2'),
					},
					{
						ratedBy: auditor('3'),
					},
				],
			}),
		).toEqual({
			ratedBy: auditor('1'),
			ratedByMoreCount: 2,
		});
	});

	it('shows only the auditor when one auditor rated all agents', () => {
		expect(
			getCallRaters({
				rates: [
					{
						ratedBy: auditor('1'),
					},
					{
						ratedBy: auditor('1'),
					},
				],
			}),
		).toEqual({
			ratedBy: auditor('1'),
			ratedByMoreCount: 0,
		});
	});

	it('falls back to ratedBy without rates', () => {
		expect(
			getCallRaters({
				ratedBy: auditor('1'),
			}),
		).toEqual({
			ratedBy: auditor('1'),
			ratedByMoreCount: 0,
		});
	});
});
