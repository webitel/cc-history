<template>
  <section class="call-evaluation">
    <select-scorecard-popup
      v-if="isScorecardSelectOpened"
      :call="call"
      :user-id="selectedAgent?.user?.id"
      @change="setScorecard"
      @close="toggleScorecardsPopup"
    />

    <wt-single-select
      v-if="showAgentSelect"
      :model-value="selectedAgentOption"
      :options="agentOptions"
      :label="t('fields.agent')"
      :disabled="isLoading"
      :show-clear="false"
      class="call-evaluation__agent-select"
      @update:model-value="selectAgent"
    />

    <wt-loader v-show="isLoading" />

    <template v-if="!isLoading">
      <empty-audit-rate
        v-if="hasNoEvaluation"
        :has-audit-form-read-access="hasAuditFormReadAccess"
        :has-rating-create-access="hasRatingCreateAccess"
        @rate="toggleScorecardsPopup"
      />
      <call-audit-form
        v-if="showEvaluationForm"
        :scorecard="scorecard"
        :call-id="ratedCallId"
        :namespace="namespace"
        @result:save="saveEvaluationResult"
        @close="closeEvaluationForm"
      />
      <audit-rate-result
        v-if="showEvaluationResult"
        :rate="result"
        @rate:edit="startEditingEvaluationResult"
        @rate:delete="deleteEvaluationResult"
      />
    </template>
  </section>
</template>

<script lang="ts" setup>
import type { EngineAuditRate } from '@webitel/api-services/gen/models';
import { WtObject } from '@webitel/ui-sdk/enums';
import getNamespacedState from '@webitel/ui-sdk/src/store/helpers/getNamespacedState';
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import { useUserAccessControl } from '../../../../../../../../../app/composables/useUserAccessControl';
import AuditFormAPI from '../api/AuditFormAPI';
import { useEvaluationAgents } from '../composables/useEvaluationAgents';
import type { AuditScorecard } from '../types/audit-rate.types';
import EmptyAuditRate from './empty-audit-rate/empty-audit-rate.vue';
import SelectScorecardPopup from './empty-audit-rate/select-scorecard-popup.vue';
import CallAuditForm from './form/call-audit-form.vue';
import AuditRateResult from './rate/audit-rate-result.vue';

const props = defineProps({
	call: {
		type: Object,
		required: true,
	},
	namespace: {
		type: String,
	},
});

const isScorecardSelectOpened = ref(false);
const scorecard = ref<AuditScorecard>({});

const isEditingEvaluationResult = ref(false);

const {
	hasCreateAccess: hasRatingCreateAccess,
	hasUpdateAccess: hasRatingUpdateAccess,
} = useUserAccessControl(WtObject.AuditRating);

const { hasReadAccess: hasAuditFormReadAccess } = useUserAccessControl(
	WtObject.AuditForm,
);

const store = useStore();
const { t } = useI18n();

const emit = defineEmits<{
	'rate:change': [];
}>();

const {
	agents,
	selectedAgent,
	agentOptions,
	selectedAgentOption,
	selectAgent,
} = useEvaluationAgents(() => props.call.evaluationAgents);

const rateId = computed(() => {
	const id = selectedAgent.value
		? selectedAgent.value.rateId
		: props.call.rateId;
	return id === '0' ? undefined : id;
});

const showAgentSelect = computed(() => agents.value.length > 1);

// [Claude] only a call with evaluation agents has their rate ids to re-fetch
const emitRateChange = () => {
	if (agents.value.length) emit('rate:change');
};

const ratedCallId = computed(
	() => selectedAgent.value?.callId ?? props.call.id,
);

const isLoading = computed(() => {
	return getNamespacedState(store.state, props.namespace).isEvaluationLoading;
});

const result = computed(() => {
	return getNamespacedState(store.state, props.namespace).result;
});

const hasNoEvaluation = computed(() => {
	return !result.value.id && !scorecard.value.questions;
});

const showEvaluationResult = computed(() => {
	return result.value.id && !isEditingEvaluationResult.value;
});

const showEvaluationForm = computed(() => {
	const alreadyRated = !!result.value.id;

	// Check if the scorecard has questions; if not, the evaluation form cannot be shown
	if (!scorecard.value.questions) {
		return false;
		// not rated, BUT user cant rate it anyway
	} else if (!alreadyRated && !hasRatingCreateAccess.value) {
		return false;
		// rated, BUT user cant update it anyway OR user isnt editing this rate
	} else if (
		alreadyRated &&
		(!isEditingEvaluationResult.value || !hasRatingUpdateAccess.value)
	) {
		return false;
	}

	return true;
});

const loadEvaluationResult = async (payload) => {
	await store.dispatch(`${props.namespace}/GET_EVALUATION`, payload);
};

const addEvaluationResult = async (evaluationResult: EngineAuditRate) => {
	await store.dispatch(`${props.namespace}/ADD_EVALUATION`, evaluationResult);
	emitRateChange();
};

const updateEvaluationResult = async (evaluationResult: EngineAuditRate) => {
	await store.dispatch(
		`${props.namespace}/UPDATE_EVALUATION`,
		evaluationResult,
	);
};

const deleteEvaluationResult = async () => {
	await store.dispatch(`${props.namespace}/DELETE_EVALUATION`);
	emitRateChange();
	clearScorecard();
};

const saveEvaluationResult = async (evaluationResult: EngineAuditRate) => {
	if (result.value.id) {
		await updateEvaluationResult(evaluationResult);
		isEditingEvaluationResult.value = false;
	} else {
		await addEvaluationResult(evaluationResult);
	}
};

const setScorecard = (value: AuditScorecard) => {
	scorecard.value = value;
};

const closeEvaluationForm = () => {
	if (isEditingEvaluationResult.value) {
		isEditingEvaluationResult.value = false;
	} else {
		clearScorecard();
	}
};

const clearScorecard = () => {
	scorecard.value = {};
};

const toggleScorecardsPopup = () => {
	isScorecardSelectOpened.value = !isScorecardSelectOpened.value;
};

const startEditingEvaluationResult = () => {
	isEditingEvaluationResult.value = true;
};

const loadAgentRate = async () => {
	await store.dispatch(`${props.namespace}/RESET_EVALUATION_RESULT`);
	clearScorecard();
	isEditingEvaluationResult.value = false;

	if (!rateId.value) return;

	await loadEvaluationResult(rateId.value);
	const fetchedScorecard = await AuditFormAPI.get({
		itemId: result.value.form.id,
	});
	scorecard.value = fetchedScorecard;
};

watch(() => selectedAgent.value?.callId, loadAgentRate);

onMounted(loadAgentRate);
</script>

<style lang="scss" scoped>
.call-evaluation__agent-select {
  max-width: 50%;
  margin-bottom: var(--spacing-sm);
}
</style>
