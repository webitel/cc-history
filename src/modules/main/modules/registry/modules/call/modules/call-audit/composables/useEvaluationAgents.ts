import type { EngineHistoryCallEvaluationAgent } from '@webitel/api-services/gen/models';
import { computed, type MaybeRefOrGetter, ref, toValue } from 'vue';

/**
 * [Claude] Agents of a transferred call that can be rated separately, and the agent selected for rating.
 * Agents come from the API sorted by the first bridge with the client. [WTEL-10932]
 * @param evaluationAgents - `evaluationAgents` of the opened (root) call
 */
export const useEvaluationAgents = (
	evaluationAgents: MaybeRefOrGetter<
		EngineHistoryCallEvaluationAgent[] | undefined
	>,
) => {
	const agents = computed(() => toValue(evaluationAgents) || []);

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

	return {
		agents,
		selectedAgent,
		agentOptions,
		selectedAgentOption,
		selectAgent,
	};
};
