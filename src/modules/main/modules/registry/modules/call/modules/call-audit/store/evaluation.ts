import { AuditRatesAPI } from '@webitel/api-services/api';
import type { EngineAuditRate } from '@webitel/api-services/gen/models';
import BaseStoreModule from '@webitel/ui-sdk/src/store/BaseStoreModules/BaseStoreModule';

const state = {
	result: {} as EngineAuditRate,
	isEvaluationLoading: false,
};

const actions = {
	// todo: rename "evaluation" -> "audit rate"
	GET_EVALUATION: async (context, id) => {
		context.commit('SET_LOADING', true);
		try {
			const result = await AuditRatesAPI.get(id);
			context.commit('SET_RESULT', result);
		} finally {
			context.commit('SET_LOADING', false);
		}
	},
	// todo: rename "evaluation" -> "audit rate"
	ADD_EVALUATION: async (context, evaluation: EngineAuditRate) => {
		context.commit('SET_LOADING', true);
		try {
			const result = await AuditRatesAPI.add(evaluation);
			context.commit('SET_RESULT', result);
			return result;
		} finally {
			context.commit('SET_LOADING', false);
		}
	},
	// todo: rename "evaluation" -> "audit rate"
	UPDATE_EVALUATION: async (context, itemInstance: EngineAuditRate) => {
		context.commit('SET_LOADING', true);
		try {
			const result = await AuditRatesAPI.update({
				itemId: context.state.result.id,
				itemInstance,
			});
			context.commit('SET_RESULT', result);
		} finally {
			context.commit('SET_LOADING', false);
		}
	},
	// todo: rename "evaluation" -> "audit rate"
	DELETE_EVALUATION: async (
		context,
		payload?: {
			id?: string;
		},
	) => {
		const rateId = payload?.id || context.state.result.id;
		context.commit('SET_LOADING', true);
		try {
			await AuditRatesAPI.delete(rateId);
			await context.dispatch('RESET_EVALUATION_RESULT');
		} finally {
			context.commit('SET_LOADING', false);
		}
	},
	// todo: rename "evaluation" -> "audit rate"
	RESET_EVALUATION_RESULT: (context, payload) =>
		context.commit('RESET_EVALUATION_RESULT', payload),
};

const mutations = {
	SET_RESULT: (state, result) => {
		state.result = result;
	},
	SET_LOADING: (state, value) => {
		state.isEvaluationLoading = value;
	},
	RESET_EVALUATION_RESULT: (state) => {
		state.result = {};
	},
};

const evaluation = new BaseStoreModule().getModule({
	state,
	actions,
	mutations,
});

export default evaluation;
