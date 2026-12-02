import { EngineCallFileType } from '@webitel/api-services/gen/models';
import BaseStoreModule from '@webitel/ui-sdk/src/store/BaseStoreModules/BaseStoreModule';

import APIRepository from '../../../../../../../app/api/APIRepository';
import { headers } from '../../../store/headers/headers';
import evaluation from '../modules/call-audit/store/evaluation.js';

const historyAPI = APIRepository.history;
const annotationsAPI = APIRepository.annotations;
const REQUIRED_MAIN_CALL_FIELDS = [
	'variables',
	'has_children',
	'agent_description',
	'files',
	'files_job',
	'transcripts',
	'direction',
	'from',
	'to',
	'destination',
	'hold',
	'amd_ai_logs',
	'amd_result',
	'rate_id',
	'allow_evaluation',
	'evaluation_agents',
	'forms',
	'quality_metrics',
	'answered_at',
	'bridged_at',
	'queue_bridged_at',
];
const REQUIRED_DATA_FIELDS = [
	'id',
	'parent_id',
	'transfer_from',
	'transfer_to',
	'annotations',
];

const state = {
	mainCallId: null,
	mainCall: {},
	fileId: null,
	legsData: [],
	isLoading: false,
	isLegsDataLoading: false,

	selectedRecordingFile: {},
};

const getters = {
	GET_REQUEST_PARAMS: (state, getters) => ({
		fields: getters.DATA_FIELDS,
		dependencyId: state.mainCallId,
		createdAt: {
			from: 0, // get all
		},
		sort: '+created_at',
		size: 100,
		skipParent: false,
	}),

	GET_MAIN_CALL_REQUEST_PARAMS:
		(state, getters) =>
		(params = {}) => ({
			fields: [
				...REQUIRED_MAIN_CALL_FIELDS,
				...getters.DATA_FIELDS,
			],
			createdAt: {
				// https://webitel.atlassian.net/browse/WTEL-6386
				from: 0, // get all
			},
			id: [
				state.mainCallId,
			],
			...params,
		}),

	DATA_FIELDS: () => {
		const fields = headers.map((header) => header.field).filter(Boolean);
		return [
			...new Set([
				...REQUIRED_DATA_FIELDS,
				...fields,
			]),
		];
	},

	RECORDING_FILE_SELECT_OPTIONS: (state) =>
		state.mainCall.files ||
		state.mainCall.transcripts ||
		state.mainCall.filesJob ||
		[].map(({ id }) => ({
			id,
			name: id,
		})),

	CALL_ANNOTATIONS: (state) => state.mainCall.annotations || [],

	EVALUATION_AGENTS: (state) => state.mainCall.evaluationAgents || [],
};

const actions = {
	LOAD_LEGS_DATA_LIST: async (context, { fields }) => {
		context.commit('SET_LEGS_DATA_LOADING', true);
		const params = await context.getters.GET_REQUEST_PARAMS;

		try {
			const { items } = await historyAPI.getHistory({
				...params,
				fields: [
					...new Set([
						...(params.fields || []),
						...(fields || []),
					]),
				],
			});
			context.commit('SET_LEGS_DATA_LIST', items);
		} catch (err) {
			context.commit('SET_LEGS_DATA_LIST', []);
			throw err;
		} finally {
			context.commit('SET_LEGS_DATA_LOADING', false);
		}
	},

	LOAD_MAIN_CALL: async (context, { fields, skipParent } = {}) => {
		context.commit('SET_LOADING', true);
		const params = await context.getters.GET_MAIN_CALL_REQUEST_PARAMS({
			skipParent,
		});
		params.fields = [
			...new Set([
				...params.fields,
				...(fields || []),
			]),
		];
		try {
			const { items } = await historyAPI.getHistory(params);
			const mainCall = items[0];
			context.commit('SET_MAIN_CALL', mainCall);
			if (!state.fileId && mainCall.files) {
				await context.dispatch(
					'SET_FILE_ID',
					mainCall.files[EngineCallFileType.FileTypeAudio]?.[0]?.id,
				);
			}
			if (context.getters.RECORDING_FILE_SELECT_OPTIONS) {
				// we should initialize recording file before opening "call visualization" tab
				// so that player would initialize correctly
				await context.dispatch('INITIALIZE_RECORDING_FILE');
			}
		} finally {
			context.commit('SET_LOADING', false);
		}
	},

	SET_FILE_ID: (context, fileId) => {
		context.commit('SET_FILE_ID', fileId);
	},

	SET_OPENED_CALL: async (context, item) => {
		const mainCallId = item.id;
		context.commit('SET_CALL_ID', mainCallId);
		await context.dispatch('LOAD_MAIN_CALL', item);
	},

	RESET_OPENED_CALL: async (context) => {
		context.commit('RESET_CALL_ID');
		context.commit('RESET_MAIN_CALL');
		context.commit('RESET_FILE_ID');
		context.commit('RESET_LEGS_DATA_LIST');
		await context.dispatch('SET_RECORDING_FILE', {});
		await context.dispatch('evaluation/RESET_EVALUATION_RESULT');
	},

	ADD_ANNOTATION: async (context, annotationDraft) => {
		const responseAnnotation = await annotationsAPI.add({
			itemInstance: annotationDraft,
		});
		context.commit('SET_MAIN_CALL', {
			...context.state.mainCall,
			annotations: [
				// A call without comments comes without the field.
				...(context.state.mainCall.annotations || []),
				responseAnnotation,
			],
		});
	},
	EDIT_ANNOTATION: async (context, annotationDraft) => {
		const responseAnnotation = await annotationsAPI.update({
			itemInstance: annotationDraft,
		});
		const editedAnnotationIndex = context.state.mainCall.annotations.findIndex(
			(annotation) => annotation.id === annotationDraft.id,
		);

		if (editedAnnotationIndex !== -1) {
			const newAnnotations = [
				...context.state.mainCall.annotations,
			];
			newAnnotations[editedAnnotationIndex] = responseAnnotation;
			context.commit('SET_MAIN_CALL', {
				...context.state.mainCall,
				annotations: newAnnotations,
			});
		} else {
			await context.dispatch('LOAD_MAIN_CALL');
		}
	},
	DELETE_ANNOTATION: async (context, annotationDraft) => {
		const responseAnnotation = await annotationsAPI.delete({
			itemInstance: annotationDraft,
		});
		context.commit('SET_MAIN_CALL', {
			...context.state.mainCall,
			annotations: context.state.mainCall.annotations.filter(
				(annotation) => annotation.id !== responseAnnotation.id,
			),
		});
	},

	INITIALIZE_RECORDING_FILE: (context) => {
		context.dispatch(
			'SET_RECORDING_FILE',
			context.getters.RECORDING_FILE_SELECT_OPTIONS?.[
				EngineCallFileType.FileTypeAudio
			]?.[0],
		);
	},
	SET_RECORDING_FILE: (context, file) =>
		context.commit('SET_RECORDING_FILE', file),

	SET_EVALUATION_AGENT_RATE_ID: (context, { callId, rateId }) =>
		context.commit('SET_EVALUATION_AGENT_RATE_ID', {
			callId,
			rateId,
		}),
};

const mutations = {
	SET_MAIN_CALL: (state, mainCall) => {
		state.mainCall = mainCall;
	},
	SET_FILE_ID: (state, fileId) => {
		state.fileId = fileId;
	},

	RESET_MAIN_CALL: (state) => {
		state.mainCall = {};
	},

	SET_LEGS_DATA_LIST: (state, legsData) => {
		state.legsData = legsData;
	},

	RESET_LEGS_DATA_LIST: (state) => {
		state.legsData = [];
	},

	SET_LOADING: (state, isLoading) => {
		state.isLoading = isLoading;
	},

	SET_LEGS_DATA_LOADING: (state, isLoading) => {
		state.isLegsDataLoading = isLoading;
	},

	SET_CALL_ID: (state, mainCallId) => {
		state.mainCallId = mainCallId;
	},

	RESET_CALL_ID: (state) => {
		state.mainCallId = null;
	},
	RESET_FILE_ID: (state) => {
		state.fileId = null;
	},

	SET_RECORDING_FILE: (state, file) => {
		state.selectedRecordingFile = file;
	},

	SET_EVALUATION_AGENT_RATE_ID: (state, { callId, rateId }) => {
		if (!state.mainCall.evaluationAgents) return;
		state.mainCall = {
			...state.mainCall,
			evaluationAgents: state.mainCall.evaluationAgents.map((agent) =>
				agent.callId === callId
					? {
							...agent,
							rateId,
						}
					: agent,
			),
		};
	},
};

const call = new BaseStoreModule()
	.setChildModules({
		evaluation,
	})
	.getModule({
		state,
		getters,
		actions,
		mutations,
	});

export default call;
