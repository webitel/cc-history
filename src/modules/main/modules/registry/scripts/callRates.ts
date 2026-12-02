import type {
	EngineHistoryCallRate,
	EngineLookup,
} from '@webitel/api-services/gen/models';

/**
 * [Claude] History row after snakeToCamel: a transferred call can carry
 * several rates (one per agent) in `rates`, while single fields hold the latest rate.
 * [WTEL-10932]
 */
interface CallRatesSource {
	rates?: EngineHistoryCallRate[];
	scoreRequired?: number;
	ratedBy?: EngineLookup;
}

const formatScore = (score?: number) =>
	typeof score === 'number' ? score.toFixed(2) : null;

/**
 * [Claude] Scores of all rated agents, comma-separated; falls back to the single score.
 */
export const formatCallScore = (item: CallRatesSource): string | null => {
	if (item.rates?.length) {
		const scores = item.rates
			.map((rate) => formatScore(rate.scoreRequired))
			.filter(Boolean);
		return scores.length ? scores.join(', ') : null;
	}
	return item.scoreRequired ? formatScore(item.scoreRequired) : null;
};

/**
 * [Claude] First auditor of the call and how many other distinct auditors rated it ("+N" chip).
 */
export const getCallRaters = (
	item: CallRatesSource,
): {
	ratedBy?: EngineLookup;
	ratedByMoreCount: number;
} => {
	if (!item.rates?.length) {
		return {
			ratedBy: item.ratedBy,
			ratedByMoreCount: 0,
		};
	}
	const auditorIds = new Set(
		item.rates.map((rate) => rate.ratedBy?.id).filter(Boolean),
	);
	return {
		ratedBy: item.rates[0].ratedBy ?? item.ratedBy,
		ratedByMoreCount: Math.max(auditorIds.size - 1, 0),
	};
};
