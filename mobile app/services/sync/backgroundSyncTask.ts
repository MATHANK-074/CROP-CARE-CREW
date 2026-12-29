import { Platform } from 'react-native';
import { loadSecureSession } from '../authSessionStorage';
import { checkIsOnline } from './syncService';
import { getLocalFarms } from './farmSyncDb';
import { getCachedSyncPreferences } from '../syncSettingsService';
import { runCentralSync } from './syncCoordinator';

export const KRISHIGUARD_BG_SYNC_TASK = 'KRISHIGUARD_BACKGROUND_SYNC_TASK';

let taskDefined = false;
let registeredIntervalMinutes: number | null = null;

function ensureTaskDefined(): void {
  if (Platform.OS === 'web' || taskDefined) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const TaskManager = require('expo-task-manager') as {
      defineTask?: (name: string, task: () => Promise<unknown>) => void;
      isTaskDefined?: (name: string) => boolean;
    };
    if (
      TaskManager?.defineTask &&
      TaskManager?.isTaskDefined &&
      !TaskManager.isTaskDefined(KRISHIGUARD_BG_SYNC_TASK)
    ) {
      TaskManager.defineTask(KRISHIGUARD_BG_SYNC_TASK, async () => {
        try {
          const session = await loadSecureSession();
          if (!session?.token || !session.user?.id) return;
          const cachedPrefs = await getCachedSyncPreferences(session.user.id);
          if (!cachedPrefs?.preferences) return;
          const prefs = cachedPrefs.preferences;
          if (!prefs.automaticSyncEnabled || !prefs.backgroundSyncEnabled) return;
          const online = await checkIsOnline();
          if (!online) return;
          const farms = await getLocalFarms(session.user.id);
          await runCentralSync({
            session,
            farms,
            preferences: prefs,
            trigger: 'background',
          });
        } catch {
          // Safe no-op on background wakeup error
        }
      });
    }
    taskDefined = true;
  } catch {
    // Unsupported in Expo Go / restricted runtime
  }
}

ensureTaskDefined();

export async function syncBackgroundTaskRegistration(params: {
  authenticated: boolean;
  automaticSyncEnabled: boolean;
  backgroundSyncEnabled: boolean;
  preferredSyncIntervalMinutes: 15 | 30 | 60;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  const shouldEnable =
    params.authenticated && params.automaticSyncEnabled && params.backgroundSyncEnabled;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const BackgroundTask = require('expo-background-task') as {
      registerTaskAsync?: (name: string, opts: { minimumInterval: number }) => Promise<void>;
      unregisterTaskAsync?: (name: string) => Promise<void>;
    };

    if (!shouldEnable) {
      if (registeredIntervalMinutes !== null && BackgroundTask?.unregisterTaskAsync) {
        await BackgroundTask.unregisterTaskAsync(KRISHIGUARD_BG_SYNC_TASK).catch(() => {});
      }
      registeredIntervalMinutes = null;
      return;
    }

    ensureTaskDefined();

    if (
      registeredIntervalMinutes === params.preferredSyncIntervalMinutes ||
      !BackgroundTask?.registerTaskAsync
    ) {
      return;
    }

    await BackgroundTask.registerTaskAsync(KRISHIGUARD_BG_SYNC_TASK, {
      minimumInterval: params.preferredSyncIntervalMinutes * 60,
    }).catch(() => {});
    registeredIntervalMinutes = params.preferredSyncIntervalMinutes;
  } catch {
    // Unsupported in Expo Go / web
  }
}
