<template>
  <wt-app-header>
    <wt-logo
      :dark-mode="darkMode"
      :logo-href="startPageHref"
    />
    <wt-dark-mode-switcher @changed-mode="setTheme" />
    <user-notifications-widget />
    <wt-app-navigator
      :apps="apps"
      :current-app="currentApp"
      :dark-mode="darkMode"
    />
    <wt-header-actions
      :build-info="buildInfo"
      :user="userInfo"
      @logout="logoutUser"
      @settings="settings"
    />
  </wt-app-header>
</template>

<script
  setup
  lang="ts"
>
import {
	WtAppHeader,
	WtAppNavigator,
	WtHeaderActions,
	WtLogo,
} from '@webitel/ui-sdk/components';
import { WtApplication } from '@webitel/ui-sdk/enums';
import {
	UserNotificationsWidget,
	useUserNotificationsWidgetSocket,
} from '@webitel/ui-sdk/modules/UserNotificationsWidget';
import WtDarkModeSwitcher from '@webitel/ui-sdk/src/modules/Appearance/components/wt-dark-mode-switcher.vue';
import { storeToRefs } from 'pinia';
import { computed, inject } from 'vue';
import { useStore } from 'vuex';

import packageJson from '../../../../../package.json' with { type: 'json' };
import { useUserinfoStore } from '../../../../modules/userinfo/stores/userinfoStore';

const store = useStore();
const config = inject<{
	ON_SITE?: boolean;
}>('$config');

const userInfoStore = useUserinfoStore();
const { hasApplicationVisibility, logoutUser } = userInfoStore;
const { userInfo } = storeToRefs(userInfoStore);

useUserNotificationsWidgetSocket();

const currentApp = WtApplication.History;

const darkMode = computed(() => store.getters['appearance/DARK_MODE']);
const setTheme = (theme: string) =>
	store.dispatch('appearance/SET_THEME', theme);
const startPageHref = computed(() => import.meta.env.VITE_START_PAGE_URL);

const buildInfo = {
	release: packageJson.version,
	build: import.meta.env.VITE_BUILD_NUMBER,
};

const apps = computed(() => {
	const agent = {
		name: WtApplication.Agent,
		href: import.meta.env.VITE_AGENT_URL,
	};
	const supervisor = {
		name: WtApplication.Supervisor,
		href: import.meta.env.VITE_SUPERVISOR_URL,
	};
	const history = {
		name: WtApplication.History,
		href: import.meta.env.VITE_HISTORY_URL,
	};
	const audit = {
		name: WtApplication.Audit,
		href: import.meta.env.VITE_AUDIT_URL,
	};
	const admin = {
		name: WtApplication.Admin,
		href: import.meta.env.VITE_ADMIN_URL,
	};
	const grafana = {
		name: WtApplication.Analytics,
		href: import.meta.env.VITE_GRAFANA_URL,
	};
	const crm = {
		name: WtApplication.Crm,
		href: import.meta.env.VITE_CRM_URL,
	};
	const wfm = {
		name: WtApplication.Wfm,
		href: import.meta.env.VITE_WFM_URL,
	};

	const allApps: {
		name: WtApplication;
		href: string | undefined;
	}[] = [
		admin,
		supervisor,
		agent,
		history,
		audit,
		crm,
		wfm,
	];
	if (config?.ON_SITE) allApps.push(grafana);
	return allApps.filter(({ name }) => hasApplicationVisibility(name));
});

function settings() {
	const settingsUrl = import.meta.env.VITE_SETTINGS_URL;
	window.open(settingsUrl, '_blank', 'noopener,noreferrer');
}
</script>

<style scoped>
.wt-dark-mode-switcher {
  margin-right: auto;
}
</style>
