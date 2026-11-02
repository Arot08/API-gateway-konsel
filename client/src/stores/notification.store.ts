import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
}

export const useNotificationStore = defineStore('notification', () => {
  const toasts = ref<ToastItem[]>([]);

  function addToast(toast: Omit<ToastItem, 'id'>) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = {
      id,
      duration: 4000,
      ...toast,
    };

    toasts.value.push(newToast);

    if (newToast.duration && newToast.duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, newToast.duration);
    }
  }

  function removeToast(id: string) {
    const index = toasts.value.findIndex((t) => t.id === id);
    if (index !== -1) {
      toasts.value.splice(index, 1);
    }
  }

  function success(title: string, message?: string) {
    addToast({ type: 'success', title, message });
  }

  function error(title: string, message?: string) {
    addToast({ type: 'error', title, message });
  }

  function warning(title: string, message?: string) {
    addToast({ type: 'warning', title, message });
  }

  function info(title: string, message?: string) {
    addToast({ type: 'info', title, message });
  }

  return {
    toasts,
    addToast,
    removeToast,
    success,
    error,
    warning,
    info,
  };
});

