import { CallHistoryAPI } from '@webitel/api-services/api';
import { getDefaultGetListResponse } from '@webitel/api-services/api/defaults';
import {
	applyTransform,
	merge,
	snakeToCamel,
} from '@webitel/api-services/api/transformers';
import { extractVariableFilters } from '@webitel/ui-datalist/filters';
import { FormatDateMode } from '@webitel/ui-sdk/enums';
import { convertDuration, normalizeToTimestamp } from '@webitel/ui-sdk/scripts';
import * as converters from '@webitel/ui-sdk/scripts/caseConverters';
import { formatDate } from '@webitel/ui-sdk/utils';
import { startOfToday } from 'date-fns';
import uniqBy from 'lodash-es/uniqBy';

/** `variables` and `form_fields` keys are user data, not API fields. */
const doNotConvertKeys = [
	'variables',
	'form_fields',
];

// Функція не використовується
const computeDate = (timestamp) => {
	if (!timestamp) return null;
	const date = new Date(+timestamp);
	return formatDate(date, FormatDateMode.DATE);
};

const computeTime = (timestamp) => {
	if (!timestamp) return null;
	const date = new Date(+timestamp);
	return formatDate(date, FormatDateMode.TIME);
};

const computeTimeWithSec = (timestamp) => {
	if (!timestamp) return null;
	const date = new Date(+timestamp);
	return formatDate(date, FormatDateMode.TIME_SEC);
};

const computeDateAndTime = (timestamp) => {
	if (!timestamp) return null;
	const date = new Date(+timestamp);
	return formatDate(date, FormatDateMode.DATETIME);
};

const mapDefaultComments = (item) => {
	const defaultComment = {
		startSec: 0,
		endSec: 0,
		note: '',
	};

	return item.annotations
		? item.annotations.map((comment) => ({
				...defaultComment,
				...comment,
			}))
		: [];
};

const mapTranscripts = (item) => {
	return item.transcripts
		? item.transcripts.map((transcript) => ({
				...transcript,
				name: transcript.file?.name,
			}))
		: [];
};

const groupFilesByType = (files) => {
	if (!files) return {};
	return files.reduce((acc, file) => {
		acc[file.type] = acc[file.type] || [];
		acc[file.type].push(file);
		return acc;
	}, {});
};

const formatCallScore = (item) => {
	if (item.rates?.length) {
		const scores = item.rates
			.map((rate) => rate.scoreRequired?.toFixed(2))
			.filter(Boolean);
		return scores.length ? scores.join(', ') : null;
	}
	return item.scoreRequired ? item.scoreRequired.toFixed(2) : null;
};

// [Claude] distinct auditors of all agents' rates, for "Rated by" (first one + "+N" chip) [WTEL-10932]
const getCallRaters = (item) => {
	const raters = item.rates?.length
		? item.rates.map((rate) => rate.ratedBy)
		: [
				item.ratedBy,
			];
	return uniqBy(raters.filter(Boolean), 'id');
};

const transformResponseItems = (items) => {
	const defaultObject = {
		_isSelected: false,
	};
	return items.map((item) => ({
		...defaultObject,
		...item,
		// Epoch copies for hold markers: the same fields below become display strings.
		timestamps: {
			createdAt: item.createdAt,
			answeredAt: item.answeredAt,
			bridgedAt: item.bridgedAt,
			queueBridgedAt: item.queueBridgedAt,
			duration: item.duration,
			billSec: item.billSec,
		},
		createdAt: item.createdAt
			? formatDate(+item.createdAt, FormatDateMode.DATETIME)
			: null,
		bridgedAt: computeTimeWithSec(item.bridgedAt),
		queueBridgedAt: computeTimeWithSec(item.queueBridgedAt),
		answeredAt: computeTimeWithSec(item.answeredAt),
		joinedAt: computeTimeWithSec(item.joinedAt),
		leavingAt: computeTimeWithSec(item.leavingAt),
		hangupAt: computeTimeWithSec(item.hangupAt),
		reportingAt: computeTimeWithSec(item.reportingAt),
		duration: convertDuration(item.duration),
		holdSec: convertDuration(item.holdSec),
		waitSec: convertDuration(item.waitSec),
		billSec: convertDuration(item.billSec),
		talkSec: convertDuration(item.talkSec),
		reportingSec: convertDuration(item.reportingSec),
		queueWaitSec: convertDuration(item.queueWaitSec),
		queueDurationSec: convertDuration(item.queueDurationSec),
		annotations: mapDefaultComments(item),
		hangupDisposition: item.hangupDisposition
			? converters.snakeToCamel(item.hangupDisposition)
			: '',
		score: formatCallScore(item),
		raters: getCallRaters(item),
		transcripts: mapTranscripts(item),
		files: groupFilesByType(item.files),
	}));
};

/*
pass custom transformers to use "abstract" getList function in both UI and CSV export cases:
 same params, different transformers
 */
const getList =
	({
		paramsTransformers = [],
		responseTransformers = [],
		responseItemsTransformers = [],
	}) =>
	async (params) => {
		const transformedParams = applyTransform(params, paramsTransformers);

		const {
			page,
			size,
			createdAt,
			user,
			rated,
			ratedBy,
			agent,
			queue,
			team,
			gateway,
			member,
			totalDuration,
			talkDuration,
			skipParent,
			parentId,
			cause,
			fields,
			sort = '-created_at',
			direction,
			search,
			id,
			dependencyId,
			tag,
			amdResult,
			fts,
			hangupDisposition,
			hasFile,
			hasTranscription,
			description,
			grantee,
			talkSec, // Це теж не використовується
			score,
			variable,
			contact,
		} = transformedParams;

		const queryVariables = variable?.split('&').reduce((vars, currVar) => {
			const [key, value] = currVar.split('=');
			/*
         This if else statement is needed for sending ''
          to backend when user writes not valid variableSearch, so we can display dummy image.
         */
			vars[key] = value !== undefined ? value : '';
			return vars;
		}, {});

		const mergedVariables = {
			...queryVariables,
			...extractVariableFilters(transformedParams),
		};

		const variables = Object.keys(mergedVariables).length
			? mergedVariables
			: undefined;

		const setupCreatedAt = (createdAt) => {
			if (typeof createdAt === 'string') {
				return {
					from: normalizeToTimestamp(createdAt, {
						round: 'start',
					}),
					to: normalizeToTimestamp(createdAt, {
						round: 'end',
					}),
				};
			}

			if (!createdAt) {
				return {
					from: normalizeToTimestamp(startOfToday().getTime()),
				};
			}

			return createdAt;
		};

		const data = {
			page,
			size,
			sort,
			fields: [
				'id',
				...fields,
			],
			created_at: setupCreatedAt(createdAt),
			user_id: user,
			agent_id: agent,
			queue_id: queue,
			team_id: team,
			member_id: member,
			gateway_id: gateway,
			duration: totalDuration,
			talk: talkDuration,
			skip_parent: skipParent ?? true,
			parent_id: parentId,
			cause,
			has_file: hasFile !== undefined ? hasFile : undefined,
			number: search,
			direction,
			id,
			dependency_id: dependencyId,
			tags: tag,
			amd_result: amdResult,
			fts,
			directions: hangupDisposition,
			has_transcript:
				hasTranscription !== undefined ? hasTranscription : undefined,
			agent_description: description,
			grantee_id: grantee,
			rated: rated !== undefined ? rated : undefined,
			rated_by: ratedBy,
			score_required: score,
			variables,
			contact_id: contact,
		};

		const { items, next } = await CallHistoryAPI.getListPost({
			data,
			doNotConvertKeys,
			responseTransformers,
		});
		return {
			items: applyTransform(items, responseItemsTransformers),
			next,
		};
	};

const RATES_DEPENDENT_FIELDS = [
	'score_required',
	'rated_by',
];

const getHistory = (requestParams) => {
	const requestFields = [
		'files',
		'files_job',
		'transcripts',
		'conversation_id',
		...requestParams.fields,
	];
	if (requestFields.some((field) => RATES_DEPENDENT_FIELDS.includes(field))) {
		requestFields.push('rates');
	}
	return getList({
		paramsTransformers: [],
		responseTransformers: [
			snakeToCamel(doNotConvertKeys),
			merge(getDefaultGetListResponse()),
		],
		responseItemsTransformers: [
			transformResponseItems,
		],
	})({
		...requestParams,
		fields: requestFields,
	});
};

const exportHistoryToFile = getList({
	responseTransformers: [
		merge(getDefaultGetListResponse()),
	],
	responseItemsTransformers: [
		(items) =>
			items.map((item) => {
				const convertedItem = {
					...item,
				};

				if (item.created_at) {
					// Це було закоментовано 8 місяців тому. Можливо прибрати?
					// convertedItem.date = computeDate(item.created_at);
					// convertedItem.time = computeTime(item.created_at);
					convertedItem.created_at = computeDateAndTime(item.created_at);
				}

				if (item.bridged_at) {
					convertedItem.bridged_at = computeDateAndTime(item.bridged_at);
				}

				if (item.queue_bridged_at) {
					convertedItem.queue_bridged_at = computeDateAndTime(
						item.queue_bridged_at,
					);
				}

				if (item.answered_at) {
					convertedItem.answered_at = computeDateAndTime(item.answered_at);
				}

				if (item.joined_at) {
					convertedItem.joined_at = computeDateAndTime(item.joined_at);
				}

				if (item.leaving_at) {
					convertedItem.leaving_at = computeDateAndTime(item.leaving_at);
				}

				if (item.hangup_at) {
					convertedItem.hangup_at = computeDateAndTime(item.hangup_at);
				}

				if (item.reporting_at) {
					convertedItem.reporting_at = computeDateAndTime(item.reporting_at);
				}

				if (item.duration) {
					convertedItem.duration = convertDuration(item.duration);
				}

				if (item.hold_sec) {
					convertedItem.hold_sec = convertDuration(item.hold_sec);
				}

				if (item.wait_sec) {
					convertedItem.wait_sec = convertDuration(item.wait_sec);
				}

				if (item.bill_sec) {
					convertedItem.bill_sec = convertDuration(item.bill_sec);
				}

				if (item.talk_sec) {
					convertedItem.talk_sec = convertDuration(item.talk_sec);
				}

				if (item.reporting_sec) {
					convertedItem.reporting_sec = convertDuration(item.reporting_sec);
				}

				if (item.queue_wait_sec) {
					convertedItem.queue_wait_sec = convertDuration(item.queue_wait_sec);
				}

				if (item.queue_duration_sec) {
					convertedItem.queue_duration_sec = convertDuration(
						item.queue_duration_sec,
					);
				}

				if (item.from) {
					convertedItem.from = item.from.number;
				}

				return convertedItem;
			}),
	],
});

const RegistryAPIRepository = {
	getHistory,
	exportHistoryToFile,
};

export default RegistryAPIRepository;
