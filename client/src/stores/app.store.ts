import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useAppStore = defineStore('app', () => {
  const sidebarOpen = ref(true);
  const mobileSidebarOpen = ref(false);
  const pageTitle = ref('Dashboard');

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value;
  }

  function toggleMobileSidebar() {
    mobileSidebarOpen.value = !mobileSidebarOpen.value;
  }

  function setPageTitle(title: string) {
    pageTitle.value = title;
    document.title = `${title} | API Gateway Konawe Selatan`;
  }

  return {
    sidebarOpen,
    mobileSidebarOpen,
    pageTitle,
    toggleSidebar,
    toggleMobileSidebar,
    setPageTitle,
  };
});

