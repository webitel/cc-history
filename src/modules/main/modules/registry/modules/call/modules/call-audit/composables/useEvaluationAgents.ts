import type { EngineHistoryCallEvaluationAgent } from '@webitel/api-services/gen/models';
import { computed, type MaybeRefOrGetter, ref, toValue } from 'vue';
import { useStore } from 'vuex';

/**
 * [Claude] Agents of a transferred call that can be rated separately, and the agent selected for rating.
 * Agents come from the API sorted by the first bridge with the client. [WTEL-10932]
 * @param callNamespace - namespace of the call store module
 */
export const useEvaluationAgents = (
	callNamespace: MaybeRefOrGetter<string | undefined>,
) => {
	const store = useStore();

	const agents = computed<EngineHistoryCallEvaluationAgent[]>(
		() => store.getters[`${toValue(callNamespace)}/EVALUATION_AGENTS`],
	);

	const selectedAgentCallId = ref<string>();

	// [Claude] falls back to the first agent when nothing is selected or the selected one is gone
	const selectedAgent = computed<EngineHistoryCallEvaluationAgent | undefined>(
		() =>
			agents.value.find(
				(agent) => agent.callId === selectedAgentCallId.value,
			) ?? agents.value[0],
	);

	const agentOptions = computed(() =>
		agents.value.map((agent) => ({
			id: agent.callId,
			name: agent.user?.name,
		})),
	);

	const selectedAgentOption = computed(() =>
		agentOptions.value.find(
			(option) => option.id === selectedAgent.value?.callId,
		),
	);

	const selectAgent = (option: { id?: string }) => {
		selectedAgentCallId.value = option?.id;
	};

	// [Claude] keeps agent's rate id in sync after rate add/delete, without reloading the call
	const setSelectedAgentRateId = (rateId?: string) => {
		if (!selectedAgent.value) return;
		return store.dispatch(
			`${toValue(callNamespace)}/SET_EVALUATION_AGENT_RATE_ID`,
			{
				callId: selectedAgent.value.callId,
				rateId,
			},
		);
	};

	return {
		agents,
		selectedAgent,
		agentOptions,
		selectedAgentOption,
		selectAgent,
		setSelectedAgentRateId,
	};
};
