<template>
  <wt-popup
    class="select-scorecard-popup"
    width="480"
    overflow
    @close="$emit('close')"
  >
    <template #header>
      {{ $t('registry.call.evaluation.selectTheScorecard') }}
    </template>
    <template #main>
      <wt-single-select
        v-model:model-value="scorecard"
        :label="$t('registry.call.evaluation.scorecard')"
        :search-method="loadScorecards"
        :show-clear="false"
      />
    </template>
    <template #actions>
      <wt-button
        :disabled="!scorecard"
        @click="selectScorecard"
      >
        {{ $t('reusable.start') }}
      </wt-button>
      <wt-button
        color="secondary"
        @click="$emit('close')"
      >
        {{ $t('reusable.cancel') }}
      </wt-button>
    </template>
  </wt-popup>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import AuditFormAPI from '../../api/AuditFormAPI.js';

interface Scorecard {
	id: string;
	name: string;
	questions?: unknown;
}

interface CallParticipant {
	id?: string;
}

interface Props {
	/** [Claude] agent selected for rating in a transferred call; scorecards are filtered by their team */
	userId?: string;
	call: {
		user?: CallParticipant;
		from?: CallParticipant;
		to?: CallParticipant;
	};
}

interface Emits {
	(e: 'close'): void;
	(e: 'change', scorecard: Scorecard): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const scorecardIdCacheKey = 'history-last-used-scorecard-id';

const scorecard = ref<Scorecard | null>(null);

const selectScorecard = () => {
	if (scorecard.value) {
		emit('change', scorecard.value);
		cacheScorecardId(scorecard.value.id);
		emit('close');
	}
};

const cacheScorecardId = (id: string) => {
	localStorage.setItem(scorecardIdCacheKey, id);
};

const setScorecardFromCache = async () => {
	const scorecardId = localStorage.getItem(scorecardIdCacheKey);
	if (scorecardId) {
		const response = await AuditFormAPI.get({
			itemId: scorecardId,
		});
		scorecard.value = response;
	}
};

//NOTE: call?.user?.id can be undefined so to add team filter backend need from?.id or to?.id
const teamFilter = computed(() => {
	return (
		props.userId ||
		props.call?.user?.id ||
		props.call?.from?.id ||
		props.call?.to?.id
	);
});

const loadScorecards = (params) =>
	AuditFormAPI.getLookup({
		...params,
		fields: [
			'id',
			'name',
			'questions',
		],
		enabled: true,
		active: true,
		teamFilter: teamFilter.value,
	});

onMounted(() => {
	setScorecardFromCache();
});
</script>

<style lang="scss" scoped>
</style>
