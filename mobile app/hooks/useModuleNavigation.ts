import { useCallback, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

export interface UseModuleNavigationOptions<T extends string> {
  initialTab: T;
  fallbackRoute?: string;
  onCustomBack?: () => boolean;
}

/**
 * Shared internal navigation hook for My Farm modules.
 * Maintains a single deduplicated tab history stack so header Back and
 * Android hardware Back step through visited tabs/sub-views before exiting
 * to the previous route (or fallbackRoute on direct/refreshed entry).
 */
export function useModuleNavigation<T extends string>({
  initialTab,
  fallbackRoute = '/my-farm',
  onCustomBack,
}: UseModuleNavigationOptions<T>) {
  const router = useRouter();
  const [history, setHistory] = useState<T[]>([initialTab]);

  const historyRef = useRef<T[]>(history);
  historyRef.current = history;

  const onCustomBackRef = useRef(onCustomBack);
  onCustomBackRef.current = onCustomBack;

  const activeTab = history[history.length - 1];

  const navigateToTab = useCallback((nextTab: T) => {
    setHistory((prev) => {
      if (prev[prev.length - 1] === nextTab) {
        return prev;
      }
      return [...prev, nextTab];
    });
  }, []);

  const replaceTab = useCallback((tab: T) => {
    setHistory((prev) => {
      if (prev.length <= 1) return [tab];
      if (prev[prev.length - 1] === tab) return prev;
      return [...prev.slice(0, -1), tab];
    });
  }, []);

  const resetHistory = useCallback((tab: T = initialTab) => {
    setHistory([tab]);
  }, [initialTab]);

  const handleBack = useCallback(() => {
    if (onCustomBackRef.current?.()) {
      return true;
    }
    if (historyRef.current.length > 1) {
      setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
      return true;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackRoute as any);
    }
    return true;
  }, [fallbackRoute, router]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        return handleBack();
      });
      return () => sub.remove();
    }, [handleBack])
  );

  return {
    activeTab,
    tabHistory: history,
    canGoBackInternal: history.length > 1,
    navigateToTab,
    replaceTab,
    resetHistory,
    handleBack,
  };
}
