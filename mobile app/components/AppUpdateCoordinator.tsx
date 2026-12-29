import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useAuth, useLanguage } from '../hooks';
import {
  applyReadyOtaUpdate,
  checkForAppUpdates,
  dismissOptionalUpdateForSession,
  isOptionalUpdateDismissedInSession,
  openTrustedReleaseDownload,
  type AppUpdateCheckResult,
} from '../services/appUpdateService';
import { UpdateAvailableModal } from './UpdateAvailableModal';

export function AppUpdateCoordinator() {
  const { isHydrating } = useAuth();
  const { t } = useLanguage();
  const [result, setResult] = useState<AppUpdateCheckResult | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const appStateRef = useRef<AppStateStatus>(
    (AppState.currentState as AppStateStatus) || 'active'
  );
  const startupCheckedRef = useRef(false);

  const runCheck = useCallback(async (force = false) => {
    const check = await checkForAppUpdates({ force });
    if (check.status !== 'checked') {
      return;
    }

    setResult(check);

    if (check.kind === 'apk_required') {
      setErrorMessage(null);
      setModalVisible(true);
      return;
    }

    if (check.kind === 'apk_optional' && check.metadata) {
      if (!isOptionalUpdateDismissedInSession(check.metadata.latestVersionCode)) {
        setErrorMessage(null);
        setModalVisible(true);
      }
      return;
    }

    if (check.kind === 'ota_ready') {
      setErrorMessage(null);
      setModalVisible(true);
    }
  }, []);

  useEffect(() => {
    if (isHydrating || startupCheckedRef.current) return;
    startupCheckedRef.current = true;
    void runCheck(false);
  }, [isHydrating, runCheck]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if ((prev === 'background' || prev === 'inactive') && nextState === 'active') {
        void runCheck(false);
      }
    });
    return () => sub.remove();
  }, [runCheck]);

  const handleUpdateNow = async () => {
    if (!result) return;
    setErrorMessage(null);
    setIsApplying(true);
    try {
      if (result.kind === 'ota_ready') {
        const applied = await applyReadyOtaUpdate();
        if (!applied) {
          setErrorMessage(t.profile.updateOpenFailed);
        }
        return;
      }

      if (result.metadata?.downloadUrl) {
        const opened = await openTrustedReleaseDownload(result.metadata.downloadUrl);
        if (!opened) {
          setErrorMessage(t.profile.updateOpenFailed);
        } else if (result.kind === 'apk_optional') {
          setModalVisible(false);
        }
      }
    } finally {
      setIsApplying(false);
    }
  };

  const handleRemindLater = () => {
    if (result?.kind === 'apk_required' && !errorMessage) return;
    if (result?.metadata?.latestVersionCode) {
      dismissOptionalUpdateForSession(result.metadata.latestVersionCode);
    }
    setModalVisible(false);
  };

  if (!result || result.kind === 'up_to_date') {
    return null;
  }

  return (
    <UpdateAvailableModal
      visible={modalVisible}
      kind={result.kind}
      metadata={result.metadata}
      currentVersion={result.installed.appVersion}
      isApplying={isApplying}
      errorMessage={errorMessage}
      onUpdateNow={() => void handleUpdateNow()}
      onRemindLater={handleRemindLater}
      onRetry={() => void handleUpdateNow()}
    />
  );
}
