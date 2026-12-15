<template>
  <wt-notifications-bar />
  <router-view />
</template>

<script lang="ts" setup>
import {
	applyTheme,
	getCachedTheme,
} from '@webitel/ui-sdk/modules/Appearance';
import { computed, onMounted, provide } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import { useUserinfoStore } from './modules/userinfo/stores/userinfoStore';

const store = useStore();
store.dispatch('appearance/SET_THEME', applyTheme(getCachedTheme()));
const darkMode = computed(() => store.getters['appearance/DARK_MODE']);
provide('darkMode', darkMode);

const { locale, fallbackLocale } = useI18n();
const { showUserNotifications } = useUserinfoStore();

const setLanguage = () => {
	const lang = localStorage.getItem('lang');
	if (lang) {
		locale.value = lang;
	}
	const fallbackLang = localStorage.getItem('fallbackLang');
	if (fallbackLang && fallbackLocale) {
		fallbackLocale.value = fallbackLang;
	}
};

onMounted(() => {
	setLanguage();
	showUserNotifications();
});
</script>

<style lang="scss"></style>
