<template>
  <div class="table-section history-registry">
    <header class="table-title">
      <wt-action-bar
        :include="[IconAction.FILTERS, IconAction.REFRESH, IconAction.COLUMNS, IconAction.VARIABLES]"
        mode="table"
        @click:refresh="loadDataList"
        @click:filters="emit('toggle:filters-panel')"
      >
        <template #filters="{ action, onClick }">
          <wt-badge
            :hidden="!anyFiltersOnFiltersPanel"
          >
            <wt-icon-action
              :action="action"
              @click="onClick"
            />
          </wt-badge>
        </template>
        <template #columns>
          <wt-table-column-select
            :headers="headers"
            enable-search
            @change="changeShownHeaders"
          />
        </template>
        <template #variables>
          <wt-table-variable-column-select
            :storage-key="`${namespace}/variable-headers`"
            :title="$t('variableColumnSelect.title')"
            @update:variable-headers="setVariableHeaders"
          />
        </template>
      </wt-action-bar>
    </header>
    <stt-popup
      :call="sttPopupCall"
      :shown="sttPopupCall"
      @close="sttPopupCall = null"
      @delete="handleTranscriptDelete({ callId: sttPopupCall?.id, transcript: $event })"
    />
    <div class="table-section__table-wrapper">
      <wt-loader v-show="isLoading" />
      <wt-table
        v-show="!isLoading"
        ref="wt-table"
        :data="dataList"
        :headers="shownHeaders"
        :selected="selected"
        sortable
        fixed-actions
        resizable-columns
        reorderable-columns
        @column-resize="columnResize"
        @column-reorder="columnReorder"
        @sort="updateSort"
        @update:selected="updateSelected"
      >
        <template #direction="{ item }">
          <table-direction :item="item" />
        </template>
        <template #mos="{ item }">
          <table-mos-metric :item="item" />
        </template>
        <template #from="{ item }">
          <div v-if="item.from">
            {{ item.from.number }}
          </div>
        </template>
        <template #to="{ item }">
          <div v-if="item.to">
            {{ item.to.number }}
          </div>
        </template>
        <template #user="{ item }">
          <div v-if="item.user">
            {{ item.user.name }}
          </div>
        </template>
        <template #gateway="{ item }">
          <div v-if="item.gateway">
            {{ item.gateway.name }}
          </div>
        </template>
        <template #agent="{ item }">
          <div v-if="item.agent">
            {{ item.agent.name }}
          </div>
        </template>
        <template #team="{ item }">
          <div v-if="item.team">
            {{ item.team.name }}
          </div>
        </template>
        <template #queue="{ item }">
          <div v-if="item.queue">
            {{ item.queue.name }}
          </div>
        </template>
        <template #member="{ item }">
          <div v-if="item.member">
            {{ item.member.name }}
          </div>
        </template>
        <template #grantee="{ item }">
          <div v-if="item.grantee">
            {{ item.grantee.name }}
          </div>
        </template>
        <template #ratedBy="{ item }">
          <!-- [Claude] "+N" — other auditors of a transferred call [WTEL-10932] -->
          <div
            v-if="item.ratedBy"
            class="history-registry__rated-by-cell"
          >
            {{ item.ratedBy.name }}
            <wt-chip v-if="item.ratedByMoreCount">
              +{{ item.ratedByMoreCount }}
            </wt-chip>
          </div>
        </template>
        <template #memberId="{ item }">
          <div v-if="item.member">
            {{ item.member.id }}
          </div>
        </template>
        <template #contact="{ item }">
          <div v-if="item.contact">
            {{ item.contact.name }}
          </div>
        </template>
        <template #hangupDisposition="{ item }">
          <div v-if="item.hangupDisposition">
            {{ $t(`hangupDisposition.${item.hangupDisposition}`) }}
          </div>
        </template>
        <template #tags="{ item }">
          <div v-if="item.tags">
            {{ item.tags.join(', ') }}
          </div>
        </template>
        <template #screenshots="{ item }">
          <screenshots-action
            :files="item.files"
          />
        </template>
        <template #screencast="{ item }">
          <wt-screen-recordings-action
            :files="item.files"
            @set-video="setScreenRecording"
          />
        </template>
        <template
          v-for="column in timeColumns"
          :key="column"
          #[column]="{ item }"
        >
          <wt-time-tooltip :text="item[column]" />
        </template>

        <template
          v-for="header in variableHeaders"
          #[header.value]="slotProps"
        >
          {{ getCallVariableValue(slotProps, header.value) }}
        </template>

        <template #column-filter="scope">
          <the-history-column-filter
            v-bind="scope"
            :filterable-extension-fields="variableFilterFields"
          />
        </template>

        <template #actions="{ item }">
          <wt-call-media-action
            :playing-file-id="currentlyMediaPlaying"
            :files="item.files"
            @play="handlePlayMedia"
            @stop="closePlayer"
          />

          <!--          v-if transcript can be added, exists, or already in progress -->
          <stt-action
            v-if="showItemStt(item)"
            :item="item"
            @open="sttPopupCall = item"
          />

          <router-link
            :to="`/${item.id}`"
          >
            <wt-icon-btn
              v-tooltip="$t('registry.call.callDetails')"
              icon="forks"
              icon-prefix="hs"
            />
          </router-link>
        </template>

        <template #empty>
          <wt-empty
            :image="emptyImage"
            :headline="emptyHeadline"
            :title="emptyTitle"
            :text="emptyText"
          />
        </template>
      </wt-table>

      <wt-pagination
        v-show="dataList.length"
        :next="next"
        :prev="page > 1"
        :size="size"
        debounce
        @change="updateSize"
        @next="updatePage(page+1)"
        @prev="updatePage(page-1)"
      />

    </div>
  </div>

  <wt-player
    v-if="audioData"
    :src="audioData.src"
    :id="audioData.id"
    position="fixed"
    @close="closePlayer"
    @play="isMediaPlayingNow = true"
  />

  <wt-vidstack-player
    v-if="currentScreenRecording"
    closable
    :size="ComponentSize.MD"
    :src="currentScreenRecording.video"
    :title="currentScreenRecording.text"
    @close="closeScreenRecording"
  />

  <wt-vidstack-player
    v-if="videoData"
    closable
    :src="videoData.src"
    :title="videoData.text"
    :size="ComponentSize.MD"
    @close="closePlayer"
  />
</template>

<script lang="ts" setup>
import { getMediaUrl } from '@webitel/api-services/api';
import { EngineCallFileType } from '@webitel/api-services/gen/models';
import type { DatalistTableHeader } from '@webitel/ui-datalist';
import {
	isVariableFilterName,
	toVariableFilterFields,
	variableKeyFromFilterName,
	withVariableColumnFilters,
} from '@webitel/ui-datalist/filters';
import {
	WtActionBar,
	WtBadge,
	WtCallMediaAction,
	WtEmpty,
	WtIconAction,
	WtIconBtn,
	WtLoader,
	WtPagination,
	WtPlayer,
	WtScreenRecordingsAction,
	WtTable,
	WtTableColumnSelect,
	WtTimeTooltip,
	WtVidstackPlayer,
} from '@webitel/ui-sdk/components';
import { ComponentSize, IconAction } from '@webitel/ui-sdk/enums';
import {
	isVariableHeader,
	type TableVariableHeader,
	useTableVariableHeaders,
	WtTableVariableColumnSelect,
} from '@webitel/ui-sdk/modules/TableVariableColumnSelect';
import { isEmpty } from '@webitel/ui-sdk/scripts';
import { useTableEmpty } from '@webitel/ui-sdk/src/modules/TableComponentModule/composables/useTableEmpty';
import get from 'lodash-es/get';
import { storeToRefs } from 'pinia';
import { computed, ref, watch } from 'vue';
import type { EngineHistoryCall } from 'webitel-sdk';
import { getMediaUrlAuth } from '../../../../../app/scripts/getMediaUrlAuth';
import TheHistoryColumnFilter from '../../../../filters/components/the-history-column-filter.vue';
import { SearchMode } from '../../../../filters/enums/SearchMode';
import { usePlayMedia } from '../composables/usePlayMedia.ts';
import SttPopup from '../modules/stt/components/registry/stt-popup.vue';
import SttAction from '../modules/stt/components/registry/table-stt-action.vue';
import { namespace } from '../namespace.ts';
import { useRegistryStore } from '../store/new/registry.store.ts';
import TableDirection from './table-templates/table-direction.vue';
import TableMosMetric from './table-templates/table-mos-metric.vue';
import ScreenshotsAction from './table-templates/table-screenshots-action.vue';

const emit = defineEmits<{
	'toggle:filters-panel': [];
}>();

const timeColumns = [
	'createdAt',
	'answeredAt',
	'bridgedAt',
	'queueBridgedAt',
	'joinedAt',
	'leavingAt',
	'hangupAt',
	'reportingAt',
];

const tableStore = useRegistryStore();

const {
	dataList,
	selected,
	error,
	isLoading,
	page,
	size,
	next,
	headers,
	shownHeaders,

	filtersManager,
	isStoreSetUp,
} = storeToRefs(tableStore);

const {
	loadDataList,
	updateSelected,
	updatePage,
	updateSize,
	updateSort,
	updateShownHeaders,
	columnResize,
	columnReorder,
	deleteFilter,
} = tableStore;

const changeShownHeaders = (
	value: {
		value: string;
		show: boolean;
	}[],
) => {
	updateShownHeaders(value as DatalistTableHeader[]);
};

/*
 * show "toggle filters panel" badge if any filters are applied...
 * */
const anyFiltersOnFiltersPanel = computed(() => {
	/*
	 * ...excluding search filters, which shown in other panel
	 * */
	return filtersManager.value.getAllKeys().some((filterName) => {
		if (isVariableFilterName(filterName)) return false;

		return !Object.values(SearchMode).some((mode) => mode === filterName);
	});
});

const { updateVariableHeaders } = useTableVariableHeaders({
	headers,
	updateShownHeaders,
});

const setVariableHeaders = (variableHeaders: TableVariableHeader[]) => {
	const variableFields = new Set(
		variableHeaders.map((header) => header.field ?? header.value),
	);

	filtersManager.value
		.getAllKeys()
		.filter((name) => isVariableFilterName(name) && !variableFields.has(name))
		.forEach((name) => {
			deleteFilter({
				name,
			});
		});

	updateVariableHeaders(withVariableColumnFilters(variableHeaders));
};

const variableHeaders = computed(() =>
	(shownHeaders.value || []).filter(isVariableHeader),
);

const variableFilterFields = computed(() =>
	toVariableFilterFields(variableHeaders.value),
);

const getCallVariableValue = (slotProps: unknown, field: string) => {
	const item = (
		slotProps as {
			item?: EngineHistoryCall;
		}
	).item;

	return get(item, [
		'variables',
		variableKeyFromFilterName(field),
	]);
};

const {
	image: emptyImage,
	headline: emptyHeadline,
	title: emptyTitle,
	text: emptyText,
} = useTableEmpty({
	dataList,
	error,
	filters: computed(() => filtersManager.value.getAllValues()),
	isLoading,
});

// @o.chorpita
// [WTEL-8649](https://webitel.atlassian.net/browse/WTEL-8649)
/// Wait for store setup to finish so request fields are taken filters,
// not the default ones.
watch(
	() => isStoreSetUp.value,
	(isSetUp) => {
		if (!isSetUp) return;
		loadDataList();
	},
	{
		immediate: true,
	},
);

const {
	audioData,
	videoData,
	currentlyMediaPlaying,
	isMediaPlayingNow,

	play,
	closePlayer,
} = usePlayMedia();

const sttPopupCall = ref<EngineHistoryCall | null>(null);

// TODO: Remove this after transcription via video is added
const showItemStt = (item: EngineHistoryCall) => {
	const hasAudio = !isEmpty(item.files?.[EngineCallFileType.FileTypeAudio]);

	return hasAudio || item.transcripts?.length;
};

const handleTranscriptDelete = ({
	callId,
	transcript,
}: {
	callId: string;
	transcript;
}) => {
	const call = dataList.value.find(({ id }) => id === callId);
	// should find transcript instead of indexOf cause transcript source is not that call
	call.transcripts.splice(
		call.transcripts.findIndex(({ id }) => id === transcript.id),
		1,
	);
};

const currentScreenRecording = ref(null);
const isScreenRecordingOpen = ref(false);

const closeScreenRecording = () => {
	currentScreenRecording.value = null;
	isScreenRecordingOpen.value = false;
};
const setScreenRecording = (data) => {
	currentScreenRecording.value = data;
	currentScreenRecording.value.video = getMediaUrl(data.id, {
		auth: getMediaUrlAuth(),
	});
	closePlayer();
	isScreenRecordingOpen.value = true;
};

const handlePlayMedia = (mediaData) => {
	closeScreenRecording();
	play(mediaData);
};
</script>

<style scoped>
.history-registry__rated-by-cell {
  display: flex;
  align-items: center;
  gap: var(--spacing-2xs);
}

.wt-action-bar {
  margin-left: auto;
}

.wt-pagination {
  margin-left: auto;
}

.table-action {
  margin-left: var(--spacing-xs);
  line-height: 0;

  &:first-child {
    margin-left: 0;
  }
}

.media-select {
  position: absolute;
  right: 28px;
}

.wt-player {
  right: var(--spacing-xs);
  left: var(--spacing-xs);
  bottom: var(--spacing-xs);
}
</style>
