import type { AuthErrorCode, SupportedLanguage } from '../types';

export interface TranslationBundle {
  common: {
    back: string;
    continue: string;
    selected: string;
  };
  languageScreen: {
    headingTamil: string;
    headingEnglish: string;
    tamilLabel: string;
    englishLabel: string;
    tamilGlyph: string;
    englishGlyph: string;
    tamilA11yLabel: string;
    englishA11yLabel: string;
    continueA11yHint: string;
    backA11yLabel: string;
    saveErrorMessage: string;
  };
  auth: {
    heading: string;
    subheading: string;
    emailLabel: string;
    emailPlaceholder: string;
    emailHint: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    showPassword: string;
    hidePassword: string;
    forgotPassword: string;
    signInButton: string;
    signingInHint: string;
    orDivider: string;
    googleButton: string;
    newToApp: string;
    createAccount: string;
    backToLanguage: string;
    errors: Record<AuthErrorCode, string>;
  };
  register: {
    heading: string;
    subheading: string;
    googleHeading: string;
    googleSubheading: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    phonePrefix: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    submitButton: string;
    googleCompleteButton: string;
    orDivider: string;
    googleButton: string;
    alreadyHaveAccount: string;
    signInLink: string;
    backToSignIn: string;
    submitHint: string;
  };
  onboarding: {
    stepLabel: string; // Use {{step}} and {{total}}
    personalDetailsTitle: string;
    personalDetailsSubtitle: string;
    profilePhotoLabel: string;
    optionalTag: string;
    profilePhotoHint: string;
    photoUnavailableNotice: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailReadOnlyHint: string;
    mobileLabel: string;
    preferredNameLabel: string;
    preferredNamePlaceholder: string;
    continueButton: string;
    continueHint: string;
    retryButton: string;
    backLabel: string;
    farmingExperiencePlaceholderTitle: string;
    farmingExperiencePlaceholderSubtitle: string;
    farmingExperienceTitle: string;
    farmingExperienceQuestion: string;
    expNewTitle: string;
    expNewDesc: string;
    expBeginnerTitle: string;
    expBeginnerDesc: string;
    expExperiencedTitle: string;
    expExperiencedDesc: string;
    expSeniorTitle: string;
    expSeniorDesc: string;
    farmLocationPlaceholderTitle: string;
    farmLocationPlaceholderSubtitle: string;
    farmLocationTitle: string;
    farmLocationSubtitle: string;
    farmNameLabel: string;
    farmNamePlaceholder: string;
    gpsCardTitle: string;
    gpsCardDesc: string;
    mapCardTitle: string;
    mapCardDesc: string;
    manualCardTitle: string;
    manualCardDesc: string;
    multiFarmTitle: string;
    multiFarmDesc: string;
    skipAndAddLater: string;
    selectedLocationHeading: string;
    editLocation: string;
    clearLocation: string;
    locationRequiredError: string;
    gpsConfirmTitle: string;
    gpsConfirmQuestion: string;
    gpsConfirmYes: string;
    gpsConfirmNoUseMap: string;
    gpsLocating: string;
    gpsAccuracyLabel: string;
    gpsPoorAccuracyWarning: string;
    gpsPermissionDenied: string;
    gpsPermissionBlocked: string;
    gpsServicesDisabled: string;
    gpsTimeout: string;
    gpsUnavailable: string;
    manualModalTitle: string;
    selectDistrict: string;
    selectTaluk: string;
    selectVillage: string;
    searchDistrictPlaceholder: string;
    searchTalukPlaceholder: string;
    searchVillagePlaceholder: string;
    unlistedVillageOption: string;
    unlistedVillagePlaceholder: string;
    confirmLocation: string;
    resetSelection: string;
    mapSearchPlaceholder: string;
    mapHintMovePin: string;
    mapConfirmFarmLocation: string;
    mapLayerHybrid: string;
    mapLayerSatellite: string;
    mapLayerStreets: string;
    mapUnavailableTitle: string;
    mapUnavailableDesc: string;
    landDetailsPlaceholderTitle: string;
    landDetailsPlaceholderSubtitle: string;
    landDetailsEyebrow: string;
    landDetailsTitle: string;
    selectedFarmLabel: string;
    locationNotAddedYet: string;
    editLocationShort: string;
    totalLandAreaLabel: string;
    areaEquivalentLabel: string;
    unitAcres: string;
    unitCents: string;
    unitHectares: string;
    areaPlaceholder: string;
    landOwnershipLabel: string;
    landOwnershipHint: string;
    ownershipOwn: string;
    ownershipLeased: string;
    ownershipOwnAndLeased: string;
    ownershipPlanning: string;
    landDetailsValidationError: string;
    landDetailsInvalidAreaError: string;
    farmingPreferencesPlaceholderTitle: string;
    farmingPreferencesPlaceholderSubtitle: string;
    fpEyebrow: string;
    fpTitle: string;
    locationAddedStatus: string;
    fpMethodTitle: string;
    fpMethodSubtitle: string;
    fpMethodOrganic: string;
    fpMethodNatural: string;
    fpMethodConventional: string;
    fpMethodIntegrated: string;
    fpNotDecidedYet: string;
    fpPatternTitle: string;
    fpPatternSubtitle: string;
    fpPatternSingle: string;
    fpPatternMultiple: string;
    fpPatternIntercropping: string;
    fpPatternMixed: string;
    fpValidationError: string;
    waterResourcesPlaceholderTitle: string;
    waterResourcesPlaceholderSubtitle: string;
    wrEyebrow: string;
    wrTitle: string;
    wrSourceTitle: string;
    wrSourceSubtitle: string;
    wrSourceOpenWell: string;
    wrSourceBorewell: string;
    wrSourceCanal: string;
    wrSourceRainfed: string;
    wrSourceLakeTank: string;
    wrSourceOther: string;
    wrOtherSourcePlaceholder: string;
    wrNotSureYet: string;
    wrIrrigationTitle: string;
    wrIrrigationSubtitle: string;
    wrIrrigationDrip: string;
    wrIrrigationSprinkler: string;
    wrIrrigationSurface: string;
    wrIrrigationRainDependent: string;
    wrAvailabilityTitle: string;
    wrAvailabilityYearRound: string;
    wrAvailabilitySeasonal: string;
    wrAvailabilityLimited: string;
    wrAvailabilityUnknown: string;
    wrValidationError: string;
    wrMultipleSelectionBadge: string;
    wrSingleSelectionBadge: string;
    cropPreferencesPlaceholderTitle: string;
    cropPreferencesPlaceholderSubtitle: string;
    cpEyebrow: string;
    cpTitle: string;
    cpSubtitle: string;
    cpIntentTitle: string;
    cpIntentGrowing: string;
    cpIntentPlanning: string;
    cpIntentEmpty: string;
    cpNeedSuggestions: string;
    cpNeedSuggestionsDesc: string;
    cpSearchPlaceholder: string;
    cpCatAll: string;
    cpCatVegetables: string;
    cpCatSpices: string;
    cpCatCereals: string;
    cpCatMillets: string;
    cpCatOilseeds: string;
    cpCatCashCrops: string;
    cpEmptySearch: string;
    cpSelectedCountSingular: string;
    cpSelectedCountPlural: string;
    cpChooseTitle: string;
    cpViewAllCrops: string;
    cpShowLessCrops: string;
    cpValidationError: string;
    livestockPlaceholderTitle: string;
    livestockPlaceholderSubtitle: string;
  };
  registerPlaceholder: {
    badge: string;
    title: string;
    subtitle: string;
    backToSignIn: string;
  };
  homePlaceholder: {
    badge: string;
    welcomePrefix: string;
    subtitle: string;
    signOut: string;
  };
  home: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    greetingSubline: string;
    syncAllSynced: string;
    syncSyncing: string;
    syncOffline: string;
    syncPending: string;
    syncFailed: string;
    syncConflict: string;
    notificationsTitle: string;
    notificationsEmpty: string;
    farmCountSingular: string;
    farmCountPlural: string;
    addFarmAction: string;
    noFarmSelected: string;
    noFarmPrompt: string;
    selectFarmTitle: string;
    selectFarmSubtitle: string;
    locationAdded: string;
    locationNotAdded: string;
    weatherRainLabel: string;
    weatherRainNext24h: string;
    weatherRainCurrent: string;
    weatherHumidityLabel: string;
    weatherWindLabel: string;
    weatherElevationLabel: string;
    weatherSourceLabel: string;
    weatherUpdatedJustNow: string;
    weatherUpdatedMinsAgo: string;
    weatherUpdatedHoursAgo: string;
    weatherOfflineCacheBadge: string;
    weatherStaleBadge: string;
    weatherRefreshAction: string;
    weatherNoCoordsTitle: string;
    weatherNoCoordsDesc: string;
    weatherOfflineNoCacheTitle: string;
    weatherOfflineNoCacheDesc: string;
    weatherUnavailableTitle: string;
    weatherUnavailableDesc: string;
    weatherLoading: string;
    weatherConditions: {
      sunny: string;
      partly_cloudy: string;
      cloudy: string;
      rain: string;
      storm: string;
    };
    aiButtonA11y: string;
    aiPlaceholderTitle: string;
    aiPlaceholderDesc: string;
    aiPlaceholderClose: string;
  };
  nav: {
    home: string;
    myFarm: string;
    tasks: string;
    market: string;
    livestock: string;
    tools: string;
    moduleTitlePrefix: string;
    moduleReadyNote: string;
    toolsSyncTitle: string;
    toolsSyncDesc: string;
    toolsAccountTitle: string;
  };
  profile: {
    screenTitle: string;
    screenSubtitle: string;
    farmerIdentityLabel: string;
    editProfileButton: string;
    editProfileTitle: string;
    editProfileNameLabel: string;
    editProfileSave: string;
    editProfileCancel: string;
    editProfileSaved: string;
    editProfileError: string;
    phoneNotAdded: string;
    expLabel: string;
    memberSinceLabel: string;
    primaryFarmLabel: string;
    activeFarmLabel: string;
    notAvailable: string;
    expNew: string;
    expBeginner: string;
    expExperienced: string;
    expSenior: string;
    myFarmerProfileTitle: string;
    myFarmerProfileDesc: string;
    manageFarmsTitle: string;
    manageFarmsDesc: string;
    farmPrefsTitle: string;
    farmPrefsDesc: string;
    sectionAppPrefs: string;
    appLanguageTitle: string;
    notificationsTitle: string;
    voiceAssistantTitle: string;
    unitsFormatTitle: string;
    sectionDataConnectivity: string;
    syncSettingsTitle: string;
    syncSettingsDesc: string;
    offlineStorageTitle: string;
    offlineStorageDesc: string;
    dataUsageTitle: string;
    dataUsageDesc: string;
    sectionAccountSecurity: string;
    accountSecurityTitle: string;
    accountSecurityDesc: string;
    privacyDataTitle: string;
    privacyDataDesc: string;
    sectionHelpSupport: string;
    helpCenterTitle: string;
    helpCenterDesc: string;
    feedbackTitle: string;
    feedbackDesc: string;
    aboutTitle: string;
    aboutDesc: string;
    aboutVersionLabel: string;
    sectionAppUpdates: string;
    appUpdatesTitle: string;
    appUpdatesChecking: string;
    appUpdatesUpToDate: string;
    appUpdatesAvailableDesc: string;
    appUpdatesOfflineDesc: string;
    appUpdatesUnavailableDesc: string;
    appUpdatesCheckAction: string;
    appUpdatesOtaReadyStatus: string;
    updateRequiredBadge: string;
    updateOptionalBadge: string;
    updateOtaBadge: string;
    updateAvailableTitle: string;
    updateRequiredTitle: string;
    updateCurrentVersionLabel: string;
    updateReleaseNotesLabel: string;
    updateOtaReadyDesc: string;
    updateNow: string;
    updateRestartNow: string;
    updateRemindLater: string;
    updateRetry: string;
    updateOpenFailed: string;
    signOutButton: string;
    signOutConfirmTitle: string;
    signOutConfirmMessage: string;
    signOutConfirmAction: string;
    futureSettingBadge: string;
    futureSettingPrefix: string;
    languageModalTitle: string;
    languageEnglish: string;
    languageTamil: string;
    photoSheetTitle: string;
    photoTakePhoto: string;
    photoChooseGallery: string;
    photoRemovePhoto: string;
    photoPreviewTitle: string;
    photoSaveButton: string;
    photoUploading: string;
    photoRemoving: string;
    photoRemoveConfirmTitle: string;
    photoRemoveConfirmMessage: string;
    photoRemoveConfirmAction: string;
    photoPermissionDeniedTitle: string;
    photoPermissionCameraDenied: string;
    photoPermissionGalleryDenied: string;
    photoOpenSettings: string;
    photoOfflineError: string;
    photoUploadError: string;
    photoRemoveError: string;
    photoTooLargeError: string;
  };
  farmPreferences: {
    title: string;
    subtitle: string;
    activeFarmLabel: string;
    defaultFarmBadge: string;
    noActiveFarmTitle: string;
    noActiveFarmDesc: string;
    defaultFarmSelectionTitle: string;
    defaultFarmSelectionDesc: string;
    selectFarmPlaceholder: string;
    noFarmsAvailable: string;
    cropFieldDefaultsTitle: string;
    preferredCropTitle: string;
    preferredCropDesc: string;
    defaultFieldTitle: string;
    defaultFieldDesc: string;
    selectFieldPlaceholder: string;
    noFieldsForFarm: string;
    loadingFields: string;
    farmingMethodTitle: string;
    farmingMethodDesc: string;
    irrigationMethodTitle: string;
    irrigationMethodDesc: string;
    landMeasurementTitle: string;
    landMeasurementDesc: string;
    farmBehaviorTitle: string;
    rememberLastActiveTitle: string;
    rememberLastActiveDesc: string;
    savePreferencesButton: string;
    resetToDefaultButton: string;
    resetDialogTitle: string;
    resetDialogDesc: string;
    resetCancel: string;
    resetConfirm: string;
    unsavedTitle: string;
    unsavedDesc: string;
    unsavedDiscard: string;
    unsavedStay: string;
    previewSavedBanner: string;
    offlineQueuedBanner: string;
    loadingPreferences: string;
    loadError: string;
    saveError: string;
    conflictError: string;
    unsavedKeepEditing: string;
    unsavedSaveChanges: string;
    validationSelectFarm: string;
    notSelected: string;
    otherOption: string;
    methodConventional: string;
    methodOrganic: string;
    methodNatural: string;
    methodIntegrated: string;
    irrDrip: string;
    irrSprinkler: string;
    irrFlood: string;
    irrFurrow: string;
    irrRainfed: string;
    unitAcre: string;
    unitCent: string;
    unitHectare: string;
    unitSqFt: string;
    unitSqM: string;
  };
  notificationSettings: {
    title: string;
    subtitle: string;
    enableNotificationsTitle: string;
    enableNotificationsDesc: string;
    alertCategoriesTitle: string;
    catCropDiseaseTitle: string;
    catCropDiseaseDesc: string;
    catWeatherTitle: string;
    catWeatherDesc: string;
    catTasksTitle: string;
    catTasksDesc: string;
    catIrrigationTitle: string;
    catIrrigationDesc: string;
    catLivestockTitle: string;
    catLivestockDesc: string;
    catFeedInventoryTitle: string;
    catFeedInventoryDesc: string;
    catDairyFinanceTitle: string;
    catDairyFinanceDesc: string;
    catMarketTitle: string;
    catMarketDesc: string;
    catSystemSyncTitle: string;
    catSystemSyncDesc: string;
    deliveryTitle: string;
    pushTitle: string;
    pushDesc: string;
    inAppTitle: string;
    inAppDesc: string;
    preferencesTitle: string;
    soundTitle: string;
    soundDesc: string;
    soundDefault: string;
    soundSilent: string;
    vibrationTitle: string;
    vibrationDesc: string;
    quietHoursTitle: string;
    quietHoursDesc: string;
    startTimeLabel: string;
    endTimeLabel: string;
    languageTitle: string;
    languageDesc: string;
    langFollowApp: string;
    langEnglish: string;
    langTamil: string;
    farmNotificationsTitle: string;
    scopeAllFarms: string;
    scopeSelectedFarms: string;
    selectFarmsButton: string;
    selectedFarmsCount: string;
    noFarmsAvailable: string;
    farmModalTitle: string;
    farmModalDone: string;
    savePreferencesButton: string;
    resetToDefaultButton: string;
    resetDialogTitle: string;
    resetDialogDesc: string;
    resetCancel: string;
    resetConfirm: string;
    unsavedTitle: string;
    unsavedDesc: string;
    unsavedKeepEditing: string;
    unsavedDiscard: string;
    unsavedSavePreview: string;
    previewUpdatedToast: string;
    validationQuietHoursSame: string;
    validationSelectOneFarm: string;
  };
  unitsFormat: {
    title: string;
    subtitle: string;
    measurementUnitsTitle: string;
    landAreaTitle: string;
    landAreaDesc: string;
    weightTitle: string;
    weightDesc: string;
    liquidVolumeTitle: string;
    liquidVolumeDesc: string;
    temperatureTitle: string;
    temperatureDesc: string;
    dateTimeTitle: string;
    dateFormatTitle: string;
    dateFormatDesc: string;
    timeFormatTitle: string;
    timeFormatDesc: string;
    numberCurrencyTitle: string;
    numberFormatTitle: string;
    numberFormatDesc: string;
    decimalPrecisionTitle: string;
    decimalPrecisionDesc: string;
    currencyTitle: string;
    currencyDesc: string;
    currencyValue: string;
    livePreviewTitle: string;
    livePreviewNote: string;
    previewAmountLabel: string;
    savePreferencesButton: string;
    resetToDefaultButton: string;
    resetDialogTitle: string;
    resetDialogDesc: string;
    resetCancel: string;
    resetConfirm: string;
    unsavedTitle: string;
    unsavedDesc: string;
    unsavedKeepEditing: string;
    unsavedDiscard: string;
    unsavedSavePreview: string;
    previewUpdatedToast: string;
    optKg: string;
    optGram: string;
    optTonne: string;
    optLitre: string;
    optMillilitre: string;
    optCelsius: string;
    optFahrenheit: string;
    optTime12h: string;
    optTime24h: string;
    optNumIndian: string;
    optNumIntl: string;
    optDec0: string;
    optDec1: string;
    optDec2: string;
    optDec3: string;
  };
  syncSettings: {
    title: string;
    subtitle: string;
    syncNow: string;
    syncNowPendingBackend: string;
    lastSuccessfulSync: string;
    neverOrUnavailable: string;
    statusAllSynced: string;
    statusAllSyncedDesc: string;
    statusSynchronizing: string;
    statusSynchronizingDesc: string;
    statusPendingChanges: string;
    statusPendingChangesDesc: string;
    statusOffline: string;
    statusOfflineDesc: string;
    statusSyncFailed: string;
    statusSyncFailedDesc: string;
    statusNeedsAttention: string;
    statusNeedsAttentionDesc: string;
    statusUnavailable: string;
    statusUnavailableDesc: string;
    summaryPending: string;
    summarySynced: string;
    summaryFailed: string;
    summarySyncedNote: string;
    summaryUnavailable: string;
    preferencesTitle: string;
    automaticSyncTitle: string;
    automaticSyncDesc: string;
    syncOnReconnectTitle: string;
    syncOnReconnectDesc: string;
    statusIdle: string;
    savedOnDevice: string;
    pendingServerSync: string;
    retryScheduled: string;
    triggerManual: string;
    triggerAutomatic: string;
    triggerReconnection: string;
    triggerBackground: string;
    openSourceModule: string;
    syncResultSuccess: string;
    syncResultPartial: string;
    backgroundSyncTitle: string;
    backgroundSyncDesc: string;
    syncIntervalTitle: string;
    syncIntervalPreferredNote: string;
    interval15m: string;
    interval30m: string;
    interval1h: string;
    managementTitle: string;
    pendingOperationsTitle: string;
    pendingOperationsDesc: string;
    syncHistoryTitle: string;
    syncHistoryDesc: string;
    failedOperationsTitle: string;
    failedOperationsDesc: string;
    safeBannerTitle: string;
    safeBannerDesc: string;
    savePreferences: string;
    resetToDefault: string;
    previewSavedToast: string;
    resetDialogTitle: string;
    resetDialogDesc: string;
    resetCancel: string;
    resetConfirm: string;
    unsavedTitle: string;
    unsavedDesc: string;
    unsavedKeepEditing: string;
    unsavedDiscard: string;
    unsavedSavePreview: string;
    filterAll: string;
    filterModule: string;
    filterFarm: string;
    filterStatus: string;
    filterDateRange: string;
    searchPlaceholder: string;
    moduleFarms: string;
    modulePlots: string;
    moduleDairyFinance: string;
    moduleFeedInventory: string;
    moduleOther: string;
    pendingSubtitle: string;
    pendingCountLabel: string;
    pendingEmptyTitle: string;
    pendingEmptyDesc: string;
    pendingStatusPending: string;
    pendingStatusWaitingNetwork: string;
    pendingStatusProcessing: string;
    pendingStatusRetryScheduled: string;
    pendingStatusNeedsAttention: string;
    attemptsLabel: string;
    createdAtLabel: string;
    historySubtitle: string;
    historyPendingIntegrationTitle: string;
    historyPendingIntegrationDesc: string;
    historyEmptyTitle: string;
    historyEmptyDesc: string;
    historyErrorTitle: string;
    historyRange7d: string;
    historyRange30d: string;
    historyRangeAll: string;
    historyResultSynced: string;
    historyResultFailed: string;
    failedSubtitle: string;
    failedCountLabel: string;
    needsAttentionCountLabel: string;
    failedEmptyTitle: string;
    failedEmptyDesc: string;
    failureCategoryNetwork: string;
    failureCategoryValidation: string;
    failureCategoryConflict: string;
    lastAttemptLabel: string;
    retry: string;
    retryAll: string;
    retryPendingBackend: string;
  };
  offlineStorage: {
    title: string;
    subtitle: string;
    totalLocalStorage: string;
    databaseStorage: string;
    cachedMediaStorage: string;
    tempCache: string;
    otherLocalData: string;
    notAvailable: string;
    protectedRecords: string;
    pendingOperations: string;
    storageBreakdown: string;
    catFarmCrop: string;
    catLivestock: string;
    catFeedMilk: string;
    catFinancial: string;
    catCachedMedia: string;
    catTempCache: string;
    catOtherLocal: string;
    sharedDatabaseNote: string;
    managementTitle: string;
    clearTempCache: string;
    clearTempCacheDesc: string;
    manageOfflineMedia: string;
    manageOfflineMediaDesc: string;
    pendingRecords: string;
    pendingRecordsDesc: string;
    refreshStorageDetails: string;
    refreshStorageSuccess: string;
    clearDialogTitle: string;
    clearDialogDesc: string;
    clearCancel: string;
    clearConfirm: string;
    clearPendingBackend: string;
    protectionTitle: string;
    protectionDesc: string;
    mediaTitle: string;
    mediaSubtitle: string;
    mediaTotalLabel: string;
    mediaSearchPlaceholder: string;
    mediaAll: string;
    mediaCatRemovable: string;
    mediaCatEssential: string;
    mediaCatPending: string;
    mediaCatReferenced: string;
    mediaProtectedBadge: string;
    mediaEmptyTitle: string;
    mediaEmptyDesc: string;
    mediaDeletePendingBackend: string;
  };
  dataUsage: {
    title: string;
    subtitle: string;
    estimatedUsage: string;
    downloadedData: string;
    uploadedData: string;
    appEstimateNote: string;
    notAvailable: string;
    periodToday: string;
    period7d: string;
    periodMonth: string;
    mobileData: string;
    wifiData: string;
    dailyChartTitle: string;
    dailyChartUnavailable: string;
    preferencesTitle: string;
    dataSaverTitle: string;
    dataSaverDesc: string;
    dataSaverActiveNote: string;
    autoDownloadTitle: string;
    autoDownloadDesc: string;
    preloadTitle: string;
    preloadDesc: string;
    imageQualityTitle: string;
    imageQualityDesc: string;
    imageQualityAiNote: string;
    qualityLow: string;
    qualityStandard: string;
    qualityHigh: string;
    moduleBreakdownTitle: string;
    moduleBreakdownUnavailable: string;
    modMyFarm: string;
    modCrop: string;
    modWeather: string;
    modMarket: string;
    modLivestock: string;
    modFeedInventory: string;
    modMilkProduction: string;
    modDairyFinance: string;
    modOther: string;
    savePreferences: string;
    resetToDefault: string;
    previewSavedToast: string;
    resetDialogTitle: string;
    resetDialogDesc: string;
    resetCancel: string;
    resetConfirm: string;
    unsavedTitle: string;
    unsavedDesc: string;
    unsavedKeepEditing: string;
    unsavedDiscard: string;
    unsavedSavePreview: string;
  };
  accountSecurity: {
    title: string;
    subtitle: string;
    protectionTitle: string;
    protectionDesc: string;
    verificationStatusLabel: string;
    statusProtected: string;
    statusVerificationRequired: string;
    statusUnavailable: string;
    sectionVerification: string;
    emailAddress: string;
    mobileNumber: string;
    mobileNotAdded: string;
    verifyAction: string;
    addAction: string;
    verified: string;
    notVerified: string;
    verificationPending: string;
    sectionSignInAuth: string;
    changePassword: string;
    changePasswordDesc: string;
    connectedMethods: string;
    connectedMethodsDesc: string;
    methodsCountOne: string;
    methodsCountMany: string;
    twoStepVerification: string;
    twoStepDesc: string;
    twoStepEnabled: string;
    twoStepDisabled: string;
    sectionDevicesActivity: string;
    activeSessions: string;
    activeSessionsDesc: string;
    securityActivity: string;
    securityActivityDesc: string;
    accountRecovery: string;
    accountRecoveryDesc: string;
    signOutOthers: string;
    signOutOthersTitle: string;
    signOutOthersDesc: string;
    signOutOthersConfirm: string;
    cancel: string;
    backendPendingNotice: string;
    offlineActionNotice: string;
    safeTitle: string;
    safeDesc: string;
    verifyEmailTitle: string;
    verifyEmailSubtitle: string;
    verifyEmailInstructions: string;
    sendCodeBtn: string;
    resendCode: string;
    verifyEmailBtn: string;
    otpPlaceholderNote: string;
    verifyMobileTitle: string;
    verifyMobileSubtitle: string;
    countryCodeLabel: string;
    mobileInputLabel: string;
    mobileInputPlaceholder: string;
    mobileValidationError: string;
    sendOtpBtn: string;
    editNumberBtn: string;
    changePasswordTitle: string;
    changePasswordSubtitle: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
    show: string;
    hide: string;
    strengthTitle: string;
    strengthWeak: string;
    strengthFair: string;
    strengthStrong: string;
    passwordReqMin: string;
    passwordReqDiff: string;
    passwordReqMatch: string;
    updatePasswordBtn: string;
    forgotPasswordDesc: string;
    verifyResetOtpTitle: string;
    verifyResetOtpSubtitle: string;
    changeEmailAction: string;
    resetPasswordTitle: string;
    resetPasswordSubtitle: string;
    passwordResetSuccessTitle: string;
    passwordResetSuccessDesc: string;
    signInWithNewPasswordBtn: string;
    stepOfTotal: string;
    backToLogin: string;
    retryAction: string;
    providerNoPasswordNote: string;
    signInMethodsTitle: string;
    signInMethodsSubtitle: string;
    methodEmailPassword: string;
    methodGoogle: string;
    methodMobileOtp: string;
    statusConnected: string;
    statusNotConnected: string;
    statusNotSupported: string;
    connectAction: string;
    disconnectAction: string;
    disconnectConfirmTitle: string;
    disconnectConfirmDesc: string;
    lastMethodWarning: string;
    twoStepTitle: string;
    twoStepSubtitle: string;
    twoStepExplain: string;
    twoStepSetupBtn: string;
    twoStepMethodAuthenticator: string;
    twoStepMethodEmail: string;
    twoStepMethodSms: string;
    twoStepPlannedNote: string;
    activeSessionsTitle: string;
    activeSessionsSubtitle: string;
    currentDeviceTitle: string;
    otherDevicesTitle: string;
    currentBadge: string;
    sessionsUnavailableTitle: string;
    sessionsUnavailableDesc: string;
    signOutDeviceBtn: string;
    signOutDeviceConfirmTitle: string;
    signOutDeviceConfirmDesc: string;
    securityActivityTitle: string;
    securityActivitySubtitle: string;
    activityRange7d: string;
    activityRange30d: string;
    activityRangeAll: string;
    activityUnavailableTitle: string;
    activityUnavailableDesc: string;
    accountRecoveryTitle: string;
    accountRecoverySubtitle: string;
    recoveryEmailTitle: string;
    recoveryMobileTitle: string;
    recoveryCodesTitle: string;
    recoveryNotConfigured: string;
    forgotPasswordAction: string;
    forgotPasswordNote: string;
  };
  privacyData: {
    hubTitle: string;
    hubSubtitle: string;
    legalSection: string;
    privacyPolicyTitle: string;
    privacyPolicyDesc: string;
    termsTitle: string;
    termsDesc: string;
    controlsSection: string;
    permissionsTitle: string;
    permissionsDesc: string;
    downloadDataTitle: string;
    downloadDataDesc: string;
    privacyPrefsTitle: string;
    privacyPrefsDesc: string;
    dangerSection: string;
    deleteAccountTitle: string;
    deleteAccountDesc: string;
    draftBadge: string;
    previewBadge: string;
    savedLocallyMsg: string;
    savePreferences: string;
    resetDefaults: string;
    permGranted: string;
    permDenied: string;
    permUndetermined: string;
    permNotSupported: string;
    permUnavailable: string;
    permRequestBtn: string;
    permOpenSettingsBtn: string;
    permRefreshBtn: string;
    exportPrepareBtn: string;
    exportNoticeTitle: string;
    exportNoticeBody: string;
    exportFormatTitle: string;
    exportCategoriesTitle: string;
    deleteWarningTitle: string;
    deleteWarningBody: string;
    deletePendingSyncTitle: string;
    deletePendingSyncBody: string;
    deleteReasonTitle: string;
    deleteConfirmInputLabel: string;
    deleteConfirmPlaceholder: string;
    deleteAckLabel: string;
    deletePreviewBtn: string;
    deletePreviewBannerTitle: string;
    deletePreviewBannerBody: string;
  };
  helpCenter: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    offlineBadge: string;
    categoriesSection: string;
    popularSection: string;
    faqSection: string;
    noResultsTitle: string;
    noResultsBody: string;
    clearSearch: string;
    articlesCountSuffix: string;
    readTimeSuffix: string;
    stepsHeading: string;
    tipsHeading: string;
    relatedHeading: string;
    helpfulPrompt: string;
    helpfulYes: string;
    helpfulNo: string;
    helpfulThanks: string;
    stillNeedHelpTitle: string;
    stillNeedHelpBody: string;
    sendFeedbackBtn: string;
  };
  feedback: {
    title: string;
    subtitle: string;
    draftNoticeTitle: string;
    draftNoticeBody: string;
    categoryLabel: string;
    ratingLabel: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    attachmentsLabel: string;
    addScreenshotBtn: string;
    removeAttachment: string;
    deviceInfoToggle: string;
    deviceInfoSub: string;
    saveDraftBtn: string;
    saveLocalRecordBtn: string;
    clearDraftBtn: string;
    viewHistoryBtn: string;
    draftSavedToast: string;
    localSavedToast: string;
    validationSubjectRequired: string;
    validationDescriptionRequired: string;
    historyTitle: string;
    historySubtitle: string;
    historyEmptyTitle: string;
    historyEmptyBody: string;
    statusSavedLocally: string;
    detailsTitle: string;
    detailsSubtitle: string;
    deleteRecordBtn: string;
  };
  about: {
    title: string;
    subtitle: string;
    versionLabel: string;
    platformLabel: string;
    missionTitle: string;
    missionBody: string;
    exploreSection: string;
    ourTeamTitle: string;
    ourTeamDesc: string;
    appFeaturesTitle: string;
    appFeaturesDesc: string;
    whatsNewTitle: string;
    whatsNewDesc: string;
    licensesTitle: string;
    licensesDesc: string;
    contactTitle: string;
    contactDesc: string;
    shareAppBtn: string;
    shareMessagePrefix: string;
    teamNoticeTitle: string;
    teamNoticeBody: string;
    licensesNoticeTitle: string;
    licensesNoticeBody: string;
    contactNoticeTitle: string;
    contactNoticeBody: string;
  };
  tools: {
    dashboardTitle: string;
    dashboardSubtitle: string;
    searchPlaceholder: string;
    noSearchTitle: string;
    noSearchBody: string;
    clearSearch: string;
    featuredTitle: string;
    featuredDesc: string;
    featuredCta: string;
    savedAdvisoriesBtn: string;
    predictionHistoryBtn: string;
    backendPendingTitle: string;
    backendPendingBody: string;
    calculateBtn: string;
    resetBtn: string;
    saveAdvisoryBtn: string;
    savedToast: string;
    cameraBtn: string;
    galleryBtn: string;
    replaceBtn: string;
    removeBtn: string;
  };
  myFarm: {
    title: string;
    subtitle: string;
    activeBadge: string;
    addFarmButton: string;
    emptyTitle: string;
    emptySubtitle: string;
    addFirstFarmButton: string;
    offlineNotice: string;
    retryButton: string;
    totalLandLabel: string;
    cultivatedLandLabel: string;
    availableLandLabel: string;
    cropCyclesLabel: string;
    notRecorded: string;
    unavailable: string;
    unitAcres: string;
    unitCents: string;
    unitHectares: string;
    locationNotAdded: string;
    manageFarmsLink: string;
  };
  myFarms: {
    title: string;
    subtitle: string;
    addFarm: string;
    totalFarmsLabel: string;
    totalLandLabel: string;
    incompleteTotalNote: string;
    viewFarm: string;
    switchFarm: string;
    activeFarmBadge: string;
    editDetails: string;
    menuTitle: string;
    setDefaultUpcoming: string;
    changeCoverUpcoming: string;
    archiveUpcoming: string;
    upcomingNote: string;
    cachedBanner: string;
    apiErrorNotice: string;
    ownershipOwn: string;
    ownershipLeased: string;
    ownershipOwnLeased: string;
    ownershipPlanning: string;
    ownershipNotSet: string;
    areaNotRecorded: string;
    defaultFarmBadge: string;
    setDefaultAction: string;
    defaultUpdatedToast: string;
    defaultOfflineError: string;
    archiveAction: string;
    archiveConfirmTitle: string;
    archiveConfirmMessage: string;
    archiveActiveCultivationError: string;
    archiveSuccessToast: string;
    archiveOfflineError: string;
    archivedFarmsSection: string;
    restoreAction: string;
    restoreSuccessToast: string;
    noArchivedFarms: string;
    coverPhotoAction: string;
    coverPhotoTitle: string;
    coverTakePhoto: string;
    coverChooseGallery: string;
    coverRemovePhoto: string;
    coverRemoveConfirmTitle: string;
    coverRemoveConfirmMessage: string;
    coverSaveButton: string;
    coverUploadError: string;
  };
  addFarm: {
    title: string;
    reviewTitle: string;
    reviewSubtitle: string;
    reviewStepLabel: string;
    editSection: string;
    saveFarmButton: string;
    savingFarm: string;
    setAsActiveLabel: string;
    saveAndExit: string;
    discardDraft: string;
    discardConfirmTitle: string;
    discardConfirmMessage: string;
    resumeBannerTitle: string;
    resumeButton: string;
    startFreshButton: string;
    notAdded: string;
    farmNameRequiredError: string;
    locationRequiredToSave: string;
    offlineSaveError: string;
    saveError: string;
    successToast: string;
    sectionFarmLocation: string;
    sectionLandDetails: string;
    sectionFarmingMethod: string;
    sectionCultivationPattern: string;
    sectionWaterSources: string;
    sectionIrrigation: string;
    sectionCrops: string;
    sectionLivestock: string;
  };
  editFarm: {
    title: string;
    subtitle: string;
    saveChanges: string;
    savingChanges: string;
    applyChanges: string;
    unsavedTitle: string;
    unsavedMessage: string;
    continueEditing: string;
    saveDraftExit: string;
    discardChanges: string;
    successToast: string;
    networkRequired: string;
    editConflict: string;
    allocationConflict: string;
    archivedConflict: string;
    offlineSaved: string;
    conflictReviewTitle: string;
    keepMine: string;
    useLatest: string;
    mergedNotice: string;
    reloadFarm: string;
    saveError: string;
    noChanges: string;
    resumeDraftBanner: string;
  };
  plots: {
    sectionTitle: string;
    viewAll: string;
    viewMap: string;
    addPlot: string;
    editPlot: string;
    title: string;
    subtitle: string;
    activeTab: string;
    archivedTab: string;
    allocatedLabel: string;
    availableLabel: string;
    farmAreaMissing: string;
    emptyTitle: string;
    emptySubtitle: string;
    emptyArchivedTitle: string;
    emptyArchivedSubtitle: string;
    boundaryTagged: string;
    noBoundary: string;
    soilLabel: string;
    irrigationLabel: string;
    notesLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    areaLabel: string;
    areaPlaceholder: string;
    unitLabel: string;
    soilPlaceholder: string;
    irrigationMethodLabel: string;
    irrigationSourceLabel: string;
    irrigationSourcePlaceholder: string;
    notesPlaceholder: string;
    boundaryTitle: string;
    drawBoundary: string;
    editBoundary: string;
    clearBoundary: string;
    boundaryPointsCount: string;
    savePlot: string;
    savingPlot: string;
    archivePlot: string;
    restorePlot: string;
    archiveConfirmTitle: string;
    archiveConfirmMessage: string;
    archiveSuccess: string;
    restoreSuccess: string;
    saveSuccess: string;
    exceedsFarmAreaError: string;
    editConflictError: string;
    reloadLatest: string;
    nameRequiredError: string;
    invalidAreaError: string;
    mapTitle: string;
    mapSubtitle: string;
    tapToDrawHint: string;
    undoPoint: string;
    confirmBoundary: string;
    needThreePoints: string;
  };
}

export const translations: Record<SupportedLanguage, TranslationBundle> = {
  ta: {
    common: {
      back: 'பின்செல்',
      continue: 'தொடரவும்',
      selected: 'தேர்ந்தெடுக்கப்பட்டது',
    },
    languageScreen: {
      headingTamil: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
      headingEnglish: 'Choose your language',
      tamilLabel: 'தமிழ்',
      englishLabel: 'English',
      tamilGlyph: 'அ',
      englishGlyph: 'Aa',
      tamilA11yLabel: 'தமிழ் மொழி',
      englishA11yLabel: 'ஆங்கில மொழி',
      continueA11yHint: 'தேர்ந்தெடுத்த மொழியைச் சேமித்து அடுத்த பக்கத்திற்குச் செல்லும்',
      backA11yLabel: 'வரவேற்புப் பக்கத்திற்குத் திரும்பு',
      saveErrorMessage: 'மொழியைச் சேமிக்க முடியவில்லை. மீண்டும் தொடரவும்.',
    },
    auth: {
      heading: 'மீண்டும் வரவேற்கிறோம்!',
      subheading: 'உங்கள் பண்ணைக் கணக்கில் உள்நுழையவும்.',
      emailLabel: 'மின்னஞ்சல்',
      emailPlaceholder: 'மின்னஞ்சல் முகவரி',
      emailHint: 'தற்போதைய கணக்கில் மின்னஞ்சல் மூலம் உள்நுழையலாம்',
      passwordLabel: 'கடவுச்சொல்',
      passwordPlaceholder: 'கடவுச்சொல்',
      showPassword: 'கடவுச்சொல்லைக் காட்டு',
      hidePassword: 'கடவுச்சொல்லை மறை',
      forgotPassword: 'கடவுச்சொல் மறந்துவிட்டதா?',
      signInButton: 'உள்நுழையவும்',
      signingInHint: 'உங்கள் பண்ணைக் கணக்கில் உள்நுழையும்',
      orDivider: 'அல்லது',
      googleButton: 'Google மூலம் தொடரவும்',
      newToApp: 'புதிய பயனரா?',
      createAccount: 'கணக்கை உருவாக்கவும்',
      backToLanguage: 'மொழித் தேர்வுக்குத் திரும்பு',
      errors: {
        missing_fields: 'அனைத்து தேவையான தகவல்களையும் உள்ளிடவும்.',
        invalid_email: 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.',
        invalid_credentials: 'உங்கள் மின்னஞ்சல் அல்லது கடவுச்சொல் தவறாக உள்ளது.',
        password_too_short: 'கடவுச்சொல் குறைந்தது 15 எழுத்துகள் இருக்க வேண்டும்.',
        password_mismatch: 'இரண்டு கடவுச்சொற்களும் பொருந்தவில்லை.',
        invalid_phone: 'சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும்.',
        user_exists: 'இந்த மின்னஞ்சல் ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது.',
        user_not_found: 'இந்த மின்னஞ்சலுக்கு கணக்கு இல்லை.',
        device_offline: 'இணைய இணைப்பு இல்லை. உங்கள் வைஃபை அல்லது மொபைல் டேட்டாவைச் சரிபார்க்கவும்.',
        backend_unreachable: 'சேவையகத்துடன் இணைக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
        invalid_api_config: 'சேவையக முகவரி சரியாக அமைக்கப்படவில்லை.',
        invalid_server_response: 'சேவையகத்திலிருந்து தவறான பதில் வந்தது. மீண்டும் முயற்சிக்கவும்.',
        network_error: 'சேவையகத்துடன் இணைக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
        timeout: 'சேவையகம் பதிலளிக்க நேரம் ஆகிறது. மீண்டும் முயற்சிக்கவும்.',
        server_error: 'தற்போது சேமிக்க முடியவில்லை. சிறிது நேரம் கழித்து முயற்சிக்கவும்.',
        session_expired: 'உங்கள் அமர்வு முடிந்தது. மீண்டும் உள்நுழையவும்.',
        oauth_not_configured: 'மொபைல் Google உள்நுழைவு இன்னும் அமைக்கப்படவில்லை. மின்னஞ்சல் மூலம் உள்நுழையவும்.',
        oauth_cancelled: 'Google உள்நுழைவு ரத்து செய்யப்பட்டது.',
        oauth_needs_registration: 'தொடர கைபேசி எண்ணுடன் பதிவை நிறைவு செய்யவும்.',
        password_recovery_unavailable: 'கடவுச்சொல் மீட்பு வசதி இன்னும் சேர்க்கப்படவில்லை.',
        unknown: 'செயல்பாட்டில் சிக்கல் ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.',
      },
    },
    register: {
      heading: 'உங்கள் கணக்கை உருவாக்குங்கள்',
      subheading: 'கிரிஷிகார்டுடன் உங்கள் புத்திசாலித்தனமான விவசாயப் பயணத்தைத் தொடங்குங்கள்.',
      googleHeading: 'பதிவை நிறைவு செய்யுங்கள்',
      googleSubheading: 'உங்கள் Google கணக்கை இணைக்க கைபேசி எண்ணை உள்ளிடவும்.',
      fullNameLabel: 'முழு பெயர்',
      fullNamePlaceholder: 'உங்கள் முழு பெயரை உள்ளிடவும்',
      emailLabel: 'மின்னஞ்சல் முகவரி',
      emailPlaceholder: 'மின்னஞ்சல் முகவரியை உள்ளிடவும்',
      phoneLabel: 'கைபேசி எண்',
      phonePlaceholder: 'கைபேசி எண்ணை உள்ளிடவும்',
      phonePrefix: '+91',
      passwordLabel: 'கடவுச்சொல்',
      passwordPlaceholder: 'கடவுச்சொல்லை உருவாக்கவும்',
      confirmPasswordLabel: 'கடவுச்சொல்லை உறுதிப்படுத்துங்கள்',
      confirmPasswordPlaceholder: 'மீண்டும் உள்ளிடவும்',
      submitButton: 'கணக்கை உருவாக்குங்கள்',
      googleCompleteButton: 'பதிவை நிறைவு செய்யுங்கள்',
      orDivider: 'அல்லது',
      googleButton: 'Google மூலம் தொடரவும்',
      alreadyHaveAccount: 'ஏற்கனவே கணக்கு உள்ளதா?',
      signInLink: 'உள்நுழையுங்கள்',
      backToSignIn: 'உள்நுழைவுப் பக்கத்திற்குத் திரும்பு',
      submitHint: 'புதிய KrishiGuard பண்ணைக் கணக்கை உருவாக்கும்',
    },
    onboarding: {
      stepLabel: 'படி {{step}} / {{total}}',
      personalDetailsTitle: 'தனிப்பட்ட விவரங்கள்',
      personalDetailsSubtitle: 'உங்களுக்கு ஏற்ற விவசாய வழிகாட்டுதலை வழங்க உங்கள் அடிப்படை விவரங்களைப் பதிவு செய்யுங்கள்.',
      profilePhotoLabel: 'சுயவிவரப் படம்',
      optionalTag: '(விருப்பத்தேர்வு)',
      profilePhotoHint: 'உங்கள் கணக்கிற்கு ஒரு புகைப்படத்தைச் சேர்க்கவும்.',
      photoUnavailableNotice: 'புகைப்படப் பதிவேற்ற வசதி அடுத்த build-ல் சேர்க்கப்படும். இப்போதைக்கு இதைத் தவிர்த்து தொடரலாம்.',
      fullNameLabel: 'முழு பெயர்',
      fullNamePlaceholder: 'உங்கள் முழு பெயரை உள்ளிடவும்',
      emailLabel: 'மின்னஞ்சல் முகவரி',
      emailReadOnlyHint: 'கணக்கு மின்னஞ்சலை இங்கு மாற்ற முடியாது',
      mobileLabel: 'கைபேசி எண்',
      preferredNameLabel: 'விருப்பமான பெயர்',
      preferredNamePlaceholder: 'உங்களை எப்படி அழைக்க வேண்டும்?',
      continueButton: 'தொடரவும்',
      continueHint: 'விவரங்களைச் சேமித்து அடுத்த படிக்குச் செல்லும்',
      retryButton: 'மீண்டும் முயற்சிக்கவும்',
      backLabel: 'பின்செல்',
      farmingExperiencePlaceholderTitle: 'விவசாய அனுபவம்',
      farmingExperiencePlaceholderSubtitle: 'படி 1 வெற்றிகரமாகச் சேமிக்கப்பட்டது. படி 2 (விவசாய அனுபவம்) அடுத்த கட்டத்தில் வடிவமைக்கப்படும்.',
      farmingExperienceTitle: 'விவசாய அனுபவம்',
      farmingExperienceQuestion: 'உங்களுக்கு எத்தனை வருட விவசாய அனுபவம் உள்ளது?',
      expNewTitle: 'விவசாயத்திற்குப் புதியவர்',
      expNewDesc: 'இப்போதுதான் விவசாயத்தைத் தொடங்குகிறேன்',
      expBeginnerTitle: '5 வருடங்களுக்குக் குறைவாக',
      expBeginnerDesc: 'விவசாய அனுபவத்தை வளர்த்து வருகிறேன்',
      expExperiencedTitle: '5–10 வருடங்கள்',
      expExperiencedDesc: 'அனுபவமுள்ள விவசாயி',
      expSeniorTitle: '10 வருடங்களுக்கு மேல்',
      expSeniorDesc: 'நீண்டகால விவசாய அனுபவம்',
      farmLocationPlaceholderTitle: 'பண்ணை இடம்',
      farmLocationPlaceholderSubtitle: 'படி 2 (விவசாய அனுபவம்) வெற்றிகரமாகச் சேமிக்கப்பட்டது. படி 3 (பண்ணை இடம்) அடுத்த கட்டத்தில் உருவாக்கப்படும்.',
      farmLocationTitle: 'உங்கள் விவசாய நிலம் எங்கு உள்ளது?',
      farmLocationSubtitle: 'உங்கள் நிலத்திற்கேற்ற வானிலை மற்றும் விவசாய ஆலோசனைகளைப் பெற நிலத்தின் இருப்பிடத்தைச் சேர்க்கவும்.',
      farmNameLabel: 'பண்ணையின் பெயர் (விருப்பத்தேர்வு)',
      farmNamePlaceholder: 'உதா. வீட்டுத் தோட்டம்',
      gpsCardTitle: 'தற்போதைய இருப்பிடத்தைப் பயன்படுத்தவும்',
      gpsCardDesc: 'நீங்கள் தற்போது நிலத்தில் இருந்தால் GPS மூலம் தேர்வு செய்யவும்.',
      mapCardTitle: 'வரைபடத்தில் நிலத்தைத் தேர்வு செய்யவும்',
      mapCardDesc: 'செயற்கைக்கோள் வரைபடத்தில் உங்கள் நிலத்தைத் தேர்ந்தெடுக்கவும்.',
      manualCardTitle: 'மாவட்டம் & கிராமத்தைத் தேர்ந்தெடுக்கவும்',
      manualCardDesc: 'உங்கள் மாவட்டம், தாலுகா மற்றும் கிராமத்தைத் தேர்ந்தெடுக்கவும்.',
      multiFarmTitle: 'ஒன்றுக்கு மேற்பட்ட பண்ணைகள் உள்ளதா?',
      multiFarmDesc: 'பின்னர் என் பண்ணை பகுதியில் கூடுதல் பண்ணைகளைச் சேர்க்கலாம்.',
      skipAndAddLater: 'தவிர்த்து பின்னர் சேர்க்கவும்',
      selectedLocationHeading: 'தேர்ந்தெடுக்கப்பட்ட பண்ணை இடம்',
      editLocation: 'மாற்று',
      clearLocation: 'நீக்கு',
      locationRequiredError: 'தொடர, உங்கள் பண்ணையின் இருப்பிடத்தைத் தேர்ந்தெடுக்கவும் அல்லது கீழே தவிர்க்கவும்.',
      gpsConfirmTitle: 'பண்ணை இருப்பிட உறுதிப்படுத்தல்',
      gpsConfirmQuestion: 'நீங்கள் தற்போது உங்கள் விவசாய நிலத்தில் இருக்கிறீர்களா?',
      gpsConfirmYes: 'ஆம், நான் நிலத்தில் இருக்கிறேன்',
      gpsConfirmNoUseMap: 'இல்லை, வரைபடத்தில் தேர்வு செய்கிறேன்',
      gpsLocating: 'உங்கள் GPS இருப்பிடம் பெறப்படுகிறது…',
      gpsAccuracyLabel: 'துல்லியம்',
      gpsPoorAccuracyWarning: 'GPS சிக்னல் துல்லியம் குறைவாக உள்ளது. வரைபடத்தில் சரியான இடத்தைச் சரிபார்க்க பரிந்துரைக்கப்படுகிறது.',
      gpsPermissionDenied: 'GPS இருப்பிட அனுமதி மறுக்கப்பட்டது. வரைபடம் அல்லது மாவட்டம்/கிராமத் தேர்வைப் பயன்படுத்தலாம்.',
      gpsPermissionBlocked: 'அமைப்புகளில் இருப்பிட அனுமதி முடக்கப்பட்டுள்ளது. அமைப்புகளில் அனுமதிக்கவும் அல்லது வேறு வழியைத் தேர்வு செய்யவும்.',
      gpsServicesDisabled: 'உங்கள் சாதனத்தில் GPS / Location இயக்கப்படவில்லை. அதை இயக்கவும் அல்லது கைமுறையாகத் தேர்ந்தெடுக்கவும்.',
      gpsTimeout: 'GPS சிக்னல் கிடைக்க அதிக நேரம் எடுத்தது. திறந்த வெளியில் முயற்சிக்கவும் அல்லது வரைபடத்தைப் பயன்படுத்தவும்.',
      gpsUnavailable: 'தற்போதைய இருப்பிடத்தைப் பெற முடியவில்லை. வரைபடம் அல்லது கிராமத் தேர்வைப் பயன்படுத்தவும்.',
      manualModalTitle: 'மாவட்டம், தாலுகா, கிராமம்',
      selectDistrict: 'மாவட்டம்',
      selectTaluk: 'தாலுகா',
      selectVillage: 'கிராமம்',
      searchDistrictPlaceholder: 'மாவட்டத்தைத் தேடுங்கள்…',
      searchTalukPlaceholder: 'தாலுகாவைத் தேடுங்கள்…',
      searchVillagePlaceholder: 'கிராமத்தைத் தேடுங்கள்…',
      unlistedVillageOption: 'என் கிராமம் பட்டியலில் இல்லை',
      unlistedVillagePlaceholder: 'உங்கள் ஊர் / கிராமத்தின் பெயரை உள்ளிடவும்',
      confirmLocation: 'இருப்பிடத்தை உறுதி செய்',
      resetSelection: 'மீட்டமை',
      mapSearchPlaceholder: 'கிராமம், ஊர் அல்லது மாவட்டத்தைத் தேடுங்கள்…',
      mapHintMovePin: 'உங்கள் நிலத்தின் மீது ஊசியை நகர்த்தி உறுதி செய்யவும்',
      mapConfirmFarmLocation: 'பண்ணை இடத்தை உறுதி செய்',
      mapLayerHybrid: 'கலப்பு',
      mapLayerSatellite: 'செயற்கைக்கோள்',
      mapLayerStreets: 'சாலை',
      mapUnavailableTitle: 'ஊடாடும் வரைபடம் இந்த முன்னோட்டத்தில் இல்லை',
      mapUnavailableDesc: 'முழு MapLibre செயற்கைக்கோள் வரைபடத்திற்கு Android Development Build தேவை. இப்போது GPS அல்லது மாவட்டம் → தாலுகா → கிராமத் தேர்வைப் பயன்படுத்தலாம்.',
      landDetailsPlaceholderTitle: 'நில விவரங்கள்',
      landDetailsPlaceholderSubtitle: 'படி 3 (பண்ணை இடம்) பதிவு செய்யப்பட்டது. படி 4 (நில விவரங்கள்) அடுத்த அங்கீகரிக்கப்பட்ட கட்டத்தில் உருவாக்கப்படும்.',
      landDetailsEyebrow: 'நில விவரங்கள்',
      landDetailsTitle: 'உங்கள் விவசாய நிலம் பற்றித் தெரிவிக்கவும்',
      selectedFarmLabel: 'தேர்ந்தெடுக்கப்பட்ட பண்ணை',
      locationNotAddedYet: 'இருப்பிடம் இன்னும் சேர்க்கப்படவில்லை',
      editLocationShort: 'மாற்று',
      totalLandAreaLabel: 'மொத்த நிலப்பரப்பு',
      areaEquivalentLabel: 'சமமான நிலப்பரப்பு',
      unitAcres: 'ஏக்கர்',
      unitCents: 'சென்ட்',
      unitHectares: 'ஹெக்டேர்',
      areaPlaceholder: '0.00',
      landOwnershipLabel: 'நிலத்தின் உரிமை',
      landOwnershipHint: 'உங்கள் நிலத்திற்குப் பொருத்தமானதைத் தேர்ந்தெடுக்கவும்',
      ownershipOwn: 'சொந்த நிலம்',
      ownershipLeased: 'குத்தகை நிலம்',
      ownershipOwnAndLeased: 'சொந்த மற்றும் குத்தகை நிலம்',
      ownershipPlanning: 'விவசாயம் செய்யத் திட்டமிடுகிறேன்',
      landDetailsValidationError: 'தொடர, நிலத்தின் உரிமை அல்லது நிலப்பரப்பை உள்ளிடவும் — அல்லது கீழே தவிர்க்கவும்.',
      landDetailsInvalidAreaError: 'செல்லுபடியாகும் நேர்மறை நிலப்பரப்பை உள்ளிடவும்.',
      farmingPreferencesPlaceholderTitle: 'விவசாய விருப்பங்கள்',
      farmingPreferencesPlaceholderSubtitle: 'படி 4 (நில விவரங்கள்) பதிவு செய்யப்பட்டது. படி 5 (விவசாய விருப்பங்கள்) அடுத்த அங்கீகரிக்கப்பட்ட கட்டத்தில் உருவாக்கப்படும்.',
      fpEyebrow: 'விவசாய விருப்பங்கள்',
      fpTitle: 'உங்கள் விவசாய முறையைத் தெரிவிக்கவும்',
      locationAddedStatus: 'இருப்பிடம் சேர்க்கப்பட்டது',
      fpMethodTitle: 'விவசாய முறை',
      fpMethodSubtitle: 'உங்கள் முதன்மை விவசாய முறையைத் தேர்ந்தெடுக்கவும்.',
      fpMethodOrganic: 'அங்கக விவசாயம்',
      fpMethodNatural: 'இயற்கை விவசாயம்',
      fpMethodConventional: 'வழக்கமான விவசாயம்',
      fpMethodIntegrated: 'ஒருங்கிணைந்த இடுபொருள் மேலாண்மை',
      fpNotDecidedYet: 'இன்னும் முடிவு செய்யவில்லை',
      fpPatternTitle: 'பயிரிடும் முறை',
      fpPatternSubtitle: 'ஒன்றுக்கு மேற்பட்டவற்றையும் தேர்ந்தெடுக்கலாம்.',
      fpPatternSingle: 'தனிப்பயிர்',
      fpPatternMultiple: 'பகுதி வாரியான பயிரிடுதல்',
      fpPatternIntercropping: 'ஊடுபயிர்',
      fpPatternMixed: 'கலப்புப் பயிர்',
      fpValidationError: 'தொடர, விவசாய முறை மற்றும் பயிரிடும் முறை இரண்டிலும் குறைந்தது ஒன்றைத் தேர்ந்தெடுக்கவும் (அல்லது தவிர்க்கவும்).',
      waterResourcesPlaceholderTitle: 'நீர் மற்றும் வளங்கள்',
      waterResourcesPlaceholderSubtitle: 'படி 5 (விவசாய விருப்பங்கள்) பதிவு செய்யப்பட்டது. படி 6 (நீர் மற்றும் வளங்கள்) அடுத்த அங்கீகரிக்கப்பட்ட கட்டத்தில் உருவாக்கப்படும்.',
      wrEyebrow: 'நீர் மற்றும் வளங்கள்',
      wrTitle: 'உங்கள் நீர் ஆதாரங்கள் பற்றித் தெரிவிக்கவும்',
      wrSourceTitle: 'நீர் ஆதாரம்',
      wrSourceSubtitle: 'உங்கள் பண்ணையில் உள்ள அனைத்து நீர் ஆதாரங்களையும் தேர்ந்தெடுக்கவும்.',
      wrSourceOpenWell: 'திறந்தவெளிக் கிணறு',
      wrSourceBorewell: 'ஆழ்துளைக் கிணறு',
      wrSourceCanal: 'கால்வாய்',
      wrSourceRainfed: 'மழைநீர் சார்ந்த விவசாயம்',
      wrSourceLakeTank: 'ஏரி / குளம்',
      wrSourceOther: 'பிற நீர் ஆதாரங்கள்',
      wrOtherSourcePlaceholder: 'பிற நீர் ஆதாரத்தைச் சுருக்கமாகக் குறிப்பிடவும் (விருப்பத்தேர்வு)',
      wrNotSureYet: 'இன்னும் உறுதியாகத் தெரியவில்லை',
      wrIrrigationTitle: 'பாசன முறை',
      wrIrrigationSubtitle: 'நீங்கள் பயன்படுத்தும் பாசன முறைகளைத் தேர்ந்தெடுக்கவும்.',
      wrIrrigationDrip: 'சொட்டு நீர்ப்பாசனம்',
      wrIrrigationSprinkler: 'தெளிப்பு நீர்ப்பாசனம்',
      wrIrrigationSurface: 'மேற்பரப்பு நீர்ப்பாசனம்',
      wrIrrigationRainDependent: 'மழையைச் சார்ந்த விவசாயம்',
      wrAvailabilityTitle: 'நீர் கிடைக்கும் நிலை',
      wrAvailabilityYearRound: 'ஆண்டு முழுவதும் கிடைக்கும்',
      wrAvailabilitySeasonal: 'பருவகாலங்களில் கிடைக்கும்',
      wrAvailabilityLimited: 'குறைந்த அளவு நீர் கிடைக்கும்',
      wrAvailabilityUnknown: 'இன்னும் தெரியவில்லை',
      wrValidationError: 'தொடர, மூன்று பிரிவுகளிலும் குறைந்தது ஒன்றைத் தேர்ந்தெடுக்கவும் (அல்லது தவிர்க்கவும்).',
      wrMultipleSelectionBadge: 'பல தேர்வுகள்',
      wrSingleSelectionBadge: 'ஒரு தேர்வு',
      cropPreferencesPlaceholderTitle: 'பயிர் விருப்பங்கள்',
      cropPreferencesPlaceholderSubtitle: 'படி 6 (நீர் மற்றும் வளங்கள்) பதிவு செய்யப்பட்டது. படி 7 (பயிர் விருப்பங்கள்) அடுத்த அங்கீகரிக்கப்பட்ட கட்டத்தில் உருவாக்கப்படும்.',
      cpEyebrow: 'பயிர் விருப்பங்கள்',
      cpTitle: 'உங்கள் பயிர் விருப்பங்கள்',
      cpSubtitle: 'நீங்கள் பயிரிட விரும்பும் பயிர்களைத் தேர்ந்தெடுக்கவும்.',
      cpIntentTitle: 'இந்தப் பண்ணைக்கு உங்கள் திட்டம் என்ன?',
      cpIntentGrowing: 'தற்போது பயிர் வளர்கிறது',
      cpIntentPlanning: 'பயிரிடத் திட்டமிடுகிறேன்',
      cpIntentEmpty: 'நிலம் தற்போது காலியாக உள்ளது',
      cpNeedSuggestions: 'எனக்குப் பயிர் பரிந்துரைகள் தேவை',
      cpNeedSuggestionsDesc: 'உங்கள் மண் மற்றும் நீருக்கு ஏற்ற பயிர் ஆலோசனைகளைப் பெறுங்கள்.',
      cpSearchPlaceholder: 'பயிர்களைத் தேடுங்கள்...',
      cpCatAll: 'அனைத்துப் பயிர்கள்',
      cpCatVegetables: 'காய்கறிகள்',
      cpCatSpices: 'மசாலாப் பயிர்கள்',
      cpCatCereals: 'தானியங்கள்',
      cpCatMillets: 'சிறுதானியங்கள்',
      cpCatOilseeds: 'எண்ணெய் வித்துக்கள்',
      cpCatCashCrops: 'பணப்பயிர்கள்',
      cpEmptySearch: 'உங்கள் தேடலுக்குப் பொருந்தும் பயிர்கள் இல்லை.',
      cpSelectedCountSingular: '1 பயிர் தேர்ந்தெடுக்கப்பட்டது',
      cpSelectedCountPlural: 'பயிர்கள் தேர்ந்தெடுக்கப்பட்டன',
      cpChooseTitle: 'நீங்கள் விரும்பும் பயிர்களைத் தேர்ந்தெடுக்கவும்',
      cpViewAllCrops: 'அனைத்துப் பயிர்களையும் காண்க',
      cpShowLessCrops: 'குறைவாகக் காட்டு',
      cpValidationError: 'தொடர, குறைந்தது ஒரு பயிரைத் தேர்ந்தெடுக்கவும் அல்லது பயிர் பரிந்துரைகள் தேவை என்பதைத் தேர்வு செய்யவும் (அல்லது தவிர்க்கவும்).',
      livestockPlaceholderTitle: 'கால்நடை விவரங்கள்',
      livestockPlaceholderSubtitle: 'படி 7 (பயிர் விருப்பங்கள்) பதிவு செய்யப்பட்டது. படி 8 (கால்நடை விவரங்கள் - விருப்பத்தேர்வு) அடுத்த கட்டத்தில் உருவாக்கப்படும்.',
    },
    registerPlaceholder: {
      badge: 'தற்காலிகப் பக்கம்',
      title: 'கணக்கை உருவாக்கவும்',
      subtitle: 'வழிசெலுத்தல் சரிபார்க்கப்பட்டது. முழு பதிவுப் பக்கம் அடுத்த கட்டத்தில் உருவாக்கப்படும்.',
      backToSignIn: 'உள்நுழைவுப் பக்கத்திற்குத் திரும்பு',
    },
    homePlaceholder: {
      badge: 'உள்நுழைவு வெற்றி',
      welcomePrefix: 'வணக்கம்,',
      subtitle: 'உங்கள் அமர்வு பாதுகாப்பாகச் சேமிக்கப்பட்டுள்ளது. முதன்மை முகப்பு அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      signOut: 'வெளியேறு',
    },
    home: {
      greetingMorning: 'காலை வணக்கம்,',
      greetingAfternoon: 'மதிய வணக்கம்,',
      greetingEvening: 'மாலை வணக்கம்,',
      greetingSubline: 'இன்று உங்கள் பண்ணையைப் பராமரிப்போம்',
      syncAllSynced: 'ஒத்திசைக்கப்பட்டது',
      syncSyncing: 'ஒத்திசைக்கிறது…',
      syncOffline: 'ஆஃப்லைன்',
      syncPending: 'மாற்றங்கள் நிலுவையில்',
      syncFailed: 'ஒத்திசைவு தோல்வி',
      syncConflict: 'முரண்பாடு — சரிபார்க்கவும்',
      notificationsTitle: 'அறிவிப்புகள்',
      notificationsEmpty: 'புதிய பண்ணை அறிவிப்புகள் எதுவும் இல்லை.',
      farmCountSingular: '1 பண்ணை',
      farmCountPlural: '{{count}} பண்ணைகள்',
      addFarmAction: 'பண்ணை சேர்',
      noFarmSelected: 'பண்ணை இன்னும் சேர்க்கப்படவில்லை',
      noFarmPrompt: 'உங்கள் நிலத்தின் வானிலையைப் பார்க்க பண்ணையைச் சேர்க்கவும்.',
      selectFarmTitle: 'செயலில் உள்ள பண்ணையைத் தேர்ந்தெடுக்கவும்',
      selectFarmSubtitle: 'தேர்ந்தெடுக்கப்பட்ட பண்ணைக்கான வானிலை மற்றும் உயரம் காட்டப்படும்.',
      locationAdded: 'இடம் சேர்க்கப்பட்டது',
      locationNotAdded: 'இடம் சேர்க்கப்படவில்லை',
      weatherRainLabel: 'மழை',
      weatherRainNext24h: 'அடுத்த 24 மணி',
      weatherRainCurrent: 'தற்போது',
      weatherHumidityLabel: 'ஈரப்பதம்',
      weatherWindLabel: 'காற்று',
      weatherElevationLabel: 'உயரம்',
      weatherSourceLabel: 'ஆதாரம்',
      weatherUpdatedJustNow: 'இப்போது புதுப்பிக்கப்பட்டது',
      weatherUpdatedMinsAgo: '{{mins}} நிமி முன்',
      weatherUpdatedHoursAgo: '{{hours}} மணி முன்',
      weatherOfflineCacheBadge: 'ஆஃப்லைன் சேமிப்பு',
      weatherStaleBadge: 'பழைய தகவல்',
      weatherRefreshAction: 'புதுப்பி',
      weatherNoCoordsTitle: 'பண்ணை இடம் இன்னும் அமைக்கப்படவில்லை',
      weatherNoCoordsDesc: 'துல்லியமான வானிலை மற்றும் உயரத்தைப் பெற பண்ணை இருப்பிடத்தைச் சேர்க்கவும்.',
      weatherOfflineNoCacheTitle: 'ஆஃப்லைன் — வானிலை சேமிப்பு இல்லை',
      weatherOfflineNoCacheDesc: 'இந்தப் பண்ணைக்கான வானிலையைப் பெற இணையத்துடன் இணையவும்.',
      weatherUnavailableTitle: 'வானிலை இப்போது கிடைக்கவில்லை',
      weatherUnavailableDesc: 'மீண்டும் முயற்சிக்க புதுப்பிக்கவும்.',
      weatherLoading: 'பண்ணை வானிலை ஏற்றப்படுகிறது…',
      weatherConditions: {
        sunny: 'தெளிவான வானம்',
        partly_cloudy: 'பகுதி மேகமூட்டம்',
        cloudy: 'மேகமூட்டம்',
        rain: 'மழை',
        storm: 'இடியுடன் மழை',
      },
      aiButtonA11y: 'கிருஷி AI உதவியாளர்',
      aiPlaceholderTitle: 'கிருஷி AI உதவியாளர்',
      aiPlaceholderDesc: 'தனிப்பயனாக்கப்பட்ட பண்ணை AI உரையாடல் அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      aiPlaceholderClose: 'சரி',
    },
    nav: {
      home: 'முகப்பு',
      myFarm: 'என் பண்ணை',
      tasks: 'பணிகள்',
      market: 'சந்தை',
      livestock: 'கால்நடை',
      tools: 'கருவிகள்',
      moduleTitlePrefix: 'KrishiGuard',
      moduleReadyNote: 'இந்தப் பகுதி அடுத்த கட்டத்தில் முழுமையாகச் சேர்க்கப்படும்.',
      toolsSyncTitle: 'ஒத்திசைவு & ஆஃப்லைன் வானிலை சேமிப்பு',
      toolsSyncDesc: 'வானிலை தானியங்கி ஒத்திசைவு ஒவ்வொரு 2 மணி நேரத்திற்கும் இயங்குகிறது.',
      toolsAccountTitle: 'கணக்கு',
    },
    profile: {
      screenTitle: 'சுயவிவரம் & அமைப்புகள்',
      screenSubtitle: 'உங்கள் கணக்கு, பண்ணைகள் மற்றும் பயன்பாட்டு விருப்பங்களை நிர்வகிக்கவும்.',
      farmerIdentityLabel: 'KrishiGuard விவசாயி',
      editProfileButton: 'சுயவிவரத்தைத் திருத்து',
      editProfileTitle: 'சுயவிவரத்தைத் திருத்து',
      editProfileNameLabel: 'முழு பெயர்',
      editProfileSave: 'சேமி',
      editProfileCancel: 'ரத்து செய்',
      editProfileSaved: 'சுயவிவரம் புதுப்பிக்கப்பட்டது.',
      editProfileError: 'சுயவிவரத்தை இப்போது புதுப்பிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      phoneNotAdded: 'கைபேசி எண் சேர்க்கப்படவில்லை',
      expLabel: 'விவசாய அனுபவம்',
      memberSinceLabel: 'உறுப்பினர் தொடக்கம்',
      primaryFarmLabel: 'முதன்மைப் பண்ணை',
      activeFarmLabel: 'செயலில் உள்ள பண்ணை',
      notAvailable: 'கிடைக்கவில்லை',
      expNew: 'விவசாயத்திற்குப் புதியவர்',
      expBeginner: '5 ஆண்டுகளுக்குக் குறைவு',
      expExperienced: '5–10 ஆண்டுகள்',
      expSenior: '10 ஆண்டுகளுக்கு மேல்',
      myFarmerProfileTitle: 'என் விவசாயி சுயவிவரம்',
      myFarmerProfileDesc: 'உங்கள் தனிப்பட்ட மற்றும் விவசாய விவரங்கள்.',
      manageFarmsTitle: 'பண்ணைகளை நிர்வகிக்கவும்',
      manageFarmsDesc: 'பண்ணைகளைச் சேர்க்கவும், திருத்தவும் மற்றும் மாற்றவும்.',
      farmPrefsTitle: 'பண்ணை விருப்பங்கள்',
      farmPrefsDesc: 'முதன்மைப் பண்ணை, பயிர்கள் மற்றும் வயல் அமைப்புகள்.',
      sectionAppPrefs: 'பயன்பாட்டு விருப்பங்கள்',
      appLanguageTitle: 'பயன்பாட்டு மொழி',
      notificationsTitle: 'அறிவிப்புகள்',
      voiceAssistantTitle: 'குரல் உதவியாளர்',
      unitsFormatTitle: 'அலகுகள் & வடிவம்',
      sectionDataConnectivity: 'தரவு & இணைப்பு',
      syncSettingsTitle: 'ஒத்திசைவு அமைப்புகள்',
      syncSettingsDesc: 'தானியங்கி ஒத்திசைவு மற்றும் பின்னணி புதுப்பிப்புகள்',
      offlineStorageTitle: 'ஆஃப்லைன் சேமிப்பு',
      offlineStorageDesc: 'உள்ளூர் தரவுத்தளம் மற்றும் சேமிப்பு விவரங்கள்',
      dataUsageTitle: 'தரவு பயன்பாடு',
      dataUsageDesc: 'இணையப் பயன்பாடு மற்றும் தரவு சேமிப்பு விருப்பங்களை நிர்வகிக்கவும்',
      sectionAccountSecurity: 'கணக்கு & பாதுகாப்பு',
      accountSecurityTitle: 'கணக்கு பாதுகாப்பு',
      accountSecurityDesc: 'உள்நுழைவு முறைகள் மற்றும் கணக்கு சரிபார்ப்பு',
      privacyDataTitle: 'தனியுரிமை & தரவு',
      privacyDataDesc: 'தனியுரிமைக் கொள்கை, விதிமுறைகள் மற்றும் அனுமதிகள்',
      sectionHelpSupport: 'உதவி & ஆதரவு',
      helpCenterTitle: 'உதவி மையம்',
      helpCenterDesc: 'வழிகாட்டிகள் மற்றும் அடிக்கடி கேட்கப்படும் கேள்விகள்',
      feedbackTitle: 'கருத்து தெரிவிக்கவும்',
      feedbackDesc: 'பரிந்துரைகள் மற்றும் சிக்கல் அறிக்கைகள்',
      aboutTitle: 'KrishiGuard பற்றி',
      aboutDesc: 'பயன்பாட்டுத் தகவல், பதிப்பு மற்றும் விவரங்கள்',
      aboutVersionLabel: 'பதிப்பு',
      sectionAppUpdates: 'பயன்பாட்டு புதுப்பிப்புகள்',
      appUpdatesTitle: 'புதுப்பிப்புகளைச் சரிபார்க்கவும்',
      appUpdatesChecking: 'புதுப்பிப்புகள் சரிபார்க்கப்படுகின்றன...',
      appUpdatesUpToDate: 'KrishiGuard புதுப்பிக்கப்பட்ட நிலையில் உள்ளது',
      appUpdatesAvailableDesc: 'புதிய பதிப்பு பதிவிறக்கத்திற்குக் கிடைக்கிறது',
      appUpdatesOfflineDesc: 'ஆஃப்லைனில் உள்ளது. புதுப்பிப்புகளைச் சரிபார்க்க இணையம் தேவை.',
      appUpdatesUnavailableDesc: 'தற்போது புதுப்பிப்பு சேவையகத்தை அணுக முடியவில்லை.',
      appUpdatesCheckAction: 'சரிபார்',
      appUpdatesOtaReadyStatus: 'சிறிய புதுப்பிப்பு தயாராக உள்ளது. பயன்படுத்த மறுதொடக்கம் செய்யவும்.',
      updateRequiredBadge: 'கட்டாயப் புதுப்பிப்பு',
      updateOptionalBadge: 'புதிய பதிப்பு கிடைக்கிறது',
      updateOtaBadge: 'புதுப்பிப்பு தயார்',
      updateAvailableTitle: 'புதிய KrishiGuard பதிப்பு',
      updateRequiredTitle: 'புதுப்பிப்பு அவசியம்',
      updateCurrentVersionLabel: 'தற்போதைய பதிப்பு',
      updateReleaseNotesLabel: 'புதிய மாற்றங்கள்',
      updateOtaReadyDesc: 'சிறிய செயல்திறன் மற்றும் நிலைத்தன்மை புதுப்பிப்பு பதிவிறக்கப்பட்டுள்ளது. பயன்படுத்த இப்போதே மறுதொடக்கம் செய்யவும்.',
      updateNow: 'இப்போது புதுப்பிக்கவும்',
      updateRestartNow: 'இப்போது மறுதொடக்கம் செய்யவும்',
      updateRemindLater: 'பின்னர் நினைவூட்டு',
      updateRetry: 'மீண்டும் முயற்சிக்கவும்',
      updateOpenFailed: 'பாதுகாப்பான வெளியீட்டு இணைப்பைத் திறக்க முடியவில்லை.',
      signOutButton: 'வெளியேறு',
      signOutConfirmTitle: 'கணக்கிலிருந்து வெளியேறவா?',
      signOutConfirmMessage: 'உங்கள் நிறைவடைந்த பண்ணை அமைப்புகள் பாதுகாப்பாக இருக்கும். மீண்டும் உள்நுழையலாம்.',
      signOutConfirmAction: 'வெளியேறு',
      futureSettingBadge: 'அடுத்த கட்டத்தில்',
      futureSettingPrefix: 'இந்த அமைப்புகள் அடுத்த கட்டத்தில் இணைக்கப்படும்:',
      languageModalTitle: 'பயன்பாட்டு மொழியைத் தேர்ந்தெடுக்கவும்',
      languageEnglish: 'English',
      languageTamil: 'தமிழ்',
      photoSheetTitle: 'சுயவிவரப் படம்',
      photoTakePhoto: 'புகைப்படம் எடு',
      photoChooseGallery: 'கேலரியிலிருந்து தேர்ந்தெடு',
      photoRemovePhoto: 'படத்தை நீக்கு',
      photoPreviewTitle: 'சுயவிவரப் பட முன்னோட்டம்',
      photoSaveButton: 'படத்தைச் சேமி',
      photoUploading: 'படம் பதிவேற்றப்படுகிறது…',
      photoRemoving: 'படம் நீக்கப்படுகிறது…',
      photoRemoveConfirmTitle: 'சுயவிவரப் படத்தை நீக்கவா?',
      photoRemoveConfirmMessage: 'உங்கள் சுயவிவரப் படம் நீக்கப்பட்டு, அதற்குப் பதிலாக உங்கள் பெயரின் முதல் எழுத்துக்கள் காட்டப்படும்.',
      photoRemoveConfirmAction: 'நீக்கு',
      photoPermissionDeniedTitle: 'அனுமதி தேவை',
      photoPermissionCameraDenied: 'புகைப்படம் எடுக்க கேமரா அனுமதி தேவை. சாதன அமைப்புகளில் அனுமதிக்கவும்.',
      photoPermissionGalleryDenied: 'புகைப்படத்தைத் தேர்ந்தெடுக்க கேலரி அனுமதி தேவை. சாதன அமைப்புகளில் அனுமதிக்கவும்.',
      photoOpenSettings: 'அமைப்புகளைத் திற',
      photoOfflineError: 'சுயவிவரப் படத்தைப் புதுப்பிக்க இணைய இணைப்பு தேவை.',
      photoUploadError: 'படத்தைப் பதிவேற்ற முடியவில்லை. உங்கள் பழைய படம் பாதுகாப்பாக உள்ளது.',
      photoRemoveError: 'படத்தை நீக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      photoTooLargeError: 'படம் மிகவும் பெரியதாக உள்ளது. 5 MB-க்கு குறைவான படத்தைத் தேர்ந்தெடுக்கவும்.',
    },
    farmPreferences: {
      title: 'பண்ணை விருப்பங்கள்',
      subtitle: 'உங்கள் விவசாய அனுபவத்தைத் தனிப்பயனாக்குங்கள்.',
      activeFarmLabel: 'செயலில் உள்ள பண்ணை',
      defaultFarmBadge: 'இயல்புநிலை பண்ணை',
      noActiveFarmTitle: 'பண்ணை தேர்ந்தெடுக்கப்படவில்லை',
      noActiveFarmDesc: 'இயல்புநிலைகளை அமைக்க முதலில் ஒரு பண்ணையைச் சேர்க்கவும்.',
      defaultFarmSelectionTitle: 'இயல்புநிலை பண்ணை தேர்வு',
      defaultFarmSelectionDesc: 'உள்நுழைந்த பிறகு தானாகத் தேர்ந்தெடுக்கப்படும்.',
      selectFarmPlaceholder: 'பண்ணையைத் தேர்ந்தெடுக்கவும்',
      noFarmsAvailable: 'பதிவு செய்யப்பட்ட பண்ணைகள் இல்லை',
      cropFieldDefaultsTitle: 'பயிர் மற்றும் வயல் இயல்புநிலைகள்',
      preferredCropTitle: 'விருப்பமான பயிர்',
      preferredCropDesc: 'புதிய பதிவுகளுக்கான இயல்புநிலை பயிர்.',
      defaultFieldTitle: 'இயல்புநிலை வயல்',
      defaultFieldDesc: 'பயிர் மற்றும் பணி படிவங்களில் முன்னதாகத் தேர்ந்தெடுக்கும்.',
      selectFieldPlaceholder: 'வயலைத் தேர்ந்தெடுக்கவும்',
      noFieldsForFarm: 'இந்தப் பண்ணையில் வயல்கள் பதிவு செய்யப்படவில்லை',
      loadingFields: 'வயல்கள் ஏற்றப்படுகின்றன…',
      farmingMethodTitle: 'விவசாய முறை',
      farmingMethodDesc: 'உங்கள் முதன்மை விவசாய அணுகுமுறை.',
      irrigationMethodTitle: 'பாசன முறை',
      irrigationMethodDesc: 'இயல்புநிலை பாசன வகை.',
      landMeasurementTitle: 'நில அளவீடு',
      landMeasurementDesc: 'விருப்பமான நிலப் பரப்பு அலகு.',
      farmBehaviorTitle: 'பண்ணை அமைப்புகள்',
      rememberLastActiveTitle: 'கடைசியாக பயன்படுத்திய பண்ணையை நினைவில் கொள்',
      rememberLastActiveDesc: 'முன்பு தேர்ந்தெடுத்த பண்ணையை மீண்டும் மீட்டெடுக்கும்.',
      savePreferencesButton: 'விருப்பங்களைச் சேமி',
      resetToDefaultButton: 'இயல்புநிலைக்கு மீட்டமை',
      resetDialogTitle: 'பண்ணை விருப்பங்களை மீட்டமைக்கவா?',
      resetDialogDesc: 'இயல்புநிலை தேர்வுகளை மீட்டெடுக்கவும்.',
      resetCancel: 'ரத்து செய்',
      resetConfirm: 'மீட்டமை',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedDesc: 'உங்கள் உள்ளூர் மாற்றங்கள் இன்னும் முன்னோட்டத்தில் சேமிக்கப்படவில்லை. வெளியேறவா?',
      unsavedDiscard: 'வெளியேறு',
      unsavedStay: 'இங்கேயே இரு',
      previewSavedBanner: 'பண்ணை விருப்பங்கள் சேமிக்கப்பட்டன.',
      offlineQueuedBanner: 'விருப்பங்கள் இந்த சாதனத்தில் சேமிக்கப்பட்டன. ஒத்திசைவு நிலுவையில் உள்ளது.',
      loadingPreferences: 'விருப்பங்கள் ஏற்றப்படுகின்றன…',
      loadError: 'பண்ணை விருப்பங்களை ஏற்ற முடியவில்லை.',
      saveError: 'விருப்பங்களைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      conflictError: 'வேறொரு சாதனத்தில் விருப்பங்கள் மாற்றப்பட்டுள்ளன. புதிய மதிப்புகள் ஏற்றப்பட்டன.',
      unsavedKeepEditing: 'தொடர்ந்து திருத்து',
      unsavedSaveChanges: 'மாற்றங்களைச் சேமி',
      validationSelectFarm: 'குறைந்தது ஒரு பண்ணையையாவது தேர்ந்தெடுக்கவும்.',
      notSelected: 'தேர்ந்தெடுக்கப்படவில்லை',
      otherOption: 'மற்றவை',
      methodConventional: 'வழக்கமான விவசாயம்',
      methodOrganic: 'இயற்கை / அங்கக விவசாயம்',
      methodNatural: 'இயற்கை வேளாண்மை',
      methodIntegrated: 'ஒருங்கிணைந்த விவசாயம்',
      irrDrip: 'சொட்டு நீர் பாசனம்',
      irrSprinkler: 'தெளிப்பு நீர் பாசனம்',
      irrFlood: 'வெள்ளப் பாசனம்',
      irrFurrow: 'சால் பாசனம்',
      irrRainfed: 'மானாவாரி',
      unitAcre: 'ஏக்கர்',
      unitCent: 'சென்ட்',
      unitHectare: 'ஹெக்டேர்',
      unitSqFt: 'சதுர அடி',
      unitSqM: 'சதுர மீட்டர்',
    },
    notificationSettings: {
      title: 'அறிவிப்புகள்',
      subtitle: 'உங்கள் பண்ணை எச்சரிக்கைகள் மற்றும் நினைவூட்டல்களை நிர்வகிக்கவும்',
      enableNotificationsTitle: 'அறிவிப்புகளை இயக்கு',
      enableNotificationsDesc: 'உங்கள் பண்ணை, கால்நடை மற்றும் சந்தை தகவல்களைப் பெறுங்கள்.',
      alertCategoriesTitle: 'எச்சரிக்கை வகைகள்',
      catCropDiseaseTitle: 'பயிர் மற்றும் நோய் எச்சரிக்கைகள்',
      catCropDiseaseDesc: 'பயிர் ஆரோக்கியம், பூச்சி மற்றும் நோய் எச்சரிக்கைகள்',
      catWeatherTitle: 'வானிலை எச்சரிக்கைகள்',
      catWeatherDesc: 'மழை, வெப்பநிலை மற்றும் கடுமையான வானிலை தகவல்கள்',
      catTasksTitle: 'பணி நினைவூட்டல்கள்',
      catTasksDesc: 'வரவிருக்கும் மற்றும் தாமதமான விவசாய பணிகள்',
      catIrrigationTitle: 'பாசன நினைவூட்டல்கள்',
      catIrrigationDesc: 'நீர் பாய்ச்சும் அட்டவணை மற்றும் பாசன எச்சரிக்கைகள்',
      catLivestockTitle: 'கால்நடை எச்சரிக்கைகள்',
      catLivestockDesc: 'ஆரோக்கியம், தடுப்பூசி மற்றும் இனப்பெருக்க நினைவூட்டல்கள்',
      catFeedInventoryTitle: 'தீவன இருப்பு எச்சரிக்கைகள்',
      catFeedInventoryDesc: 'குறைந்த இருப்பு மற்றும் நிரப்புதல் நினைவூட்டல்கள்',
      catDairyFinanceTitle: 'பால் பண்ணை நிதி எச்சரிக்கைகள்',
      catDairyFinanceDesc: 'நிலுவைத் தொகை மற்றும் நிதி நினைவூட்டல்கள்',
      catMarketTitle: 'சந்தை தகவல்கள்',
      catMarketDesc: 'பயிர் விலைகள் மற்றும் சந்தை விவரங்கள்',
      catSystemSyncTitle: 'கணினி & ஒத்திசைவு எச்சரிக்கைகள்',
      catSystemSyncDesc: 'ஒத்திசைவு தோல்விகள் மற்றும் ஆஃப்லைன் பதிவுகள்',
      deliveryTitle: 'அறிவிப்பு விநியோகம்',
      pushTitle: 'புஷ் அறிவிப்புகள்',
      pushDesc: 'உங்கள் கைபேசியில் எச்சரிக்கைகளைப் பெறுங்கள்.',
      inAppTitle: 'செயலி உள் அறிவிப்புகள்',
      inAppDesc: 'KrishiGuard செயலிக்குள் எச்சரிக்கைகளைப் பெறுங்கள்.',
      preferencesTitle: 'அறிவிப்பு விருப்பங்கள்',
      soundTitle: 'அறிவிப்பு ஒலி',
      soundDesc: 'எச்சரிக்கை ஒலியை நிர்வகிக்கவும்',
      soundDefault: 'இயல்புநிலை',
      soundSilent: 'அமைதி',
      vibrationTitle: 'அதிர்வு',
      vibrationDesc: 'முக்கியமான எச்சரிக்கைகளுக்கு அதிர்வு',
      quietHoursTitle: 'அமைதி நேரம்',
      quietHoursDesc: 'அவசரமற்ற அறிவிப்புகளை இடைநிறுத்து',
      startTimeLabel: 'தொடங்கும் நேரம்',
      endTimeLabel: 'முடியும் நேரம்',
      languageTitle: 'அறிவிப்பு மொழி',
      languageDesc: 'உங்கள் அறிவிப்பு மொழியைத் தேர்ந்தெடுக்கவும்',
      langFollowApp: 'செயலி மொழியைப் பின்பற்று',
      langEnglish: 'English',
      langTamil: 'தமிழ்',
      farmNotificationsTitle: 'பண்ணை அறிவிப்புகள்',
      scopeAllFarms: 'எனது அனைத்து பண்ணைகளும்',
      scopeSelectedFarms: 'தேர்ந்தெடுத்த பண்ணைகள்',
      selectFarmsButton: 'பண்ணைகளைத் தேர்ந்தெடுக்கவும்',
      selectedFarmsCount: 'தேர்ந்தெடுக்கப்பட்ட பண்ணைகள்',
      noFarmsAvailable: 'பதிவு செய்யப்பட்ட பண்ணைகள் இல்லை',
      farmModalTitle: 'பண்ணைகளைத் தேர்ந்தெடுக்கவும்',
      farmModalDone: 'முடிந்தது',
      savePreferencesButton: 'விருப்பங்களைச் சேமி',
      resetToDefaultButton: 'இயல்புநிலைக்கு மீட்டமை',
      resetDialogTitle: 'அறிவிப்பு விருப்பங்களை மீட்டமைக்கவா?',
      resetDialogDesc: 'இயல்புநிலை அறிவிப்பு அமைப்புகளை மீட்டெடுக்கவும்.',
      resetCancel: 'ரத்து செய்',
      resetConfirm: 'மீட்டமை',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedDesc: 'உங்கள் அறிவிப்பு மாற்றங்கள் இன்னும் முன்னோட்டத்தில் சேமிக்கப்படவில்லை.',
      unsavedKeepEditing: 'தொடர்ந்து திருத்து',
      unsavedDiscard: 'மாற்றங்களை நிராகரி',
      unsavedSavePreview: 'முன்னோட்டத்தைச் சேமி',
      previewUpdatedToast: 'முன்னோட்ட விருப்பங்கள் புதுப்பிக்கப்பட்டன.',
      validationQuietHoursSame: 'அமைதி நேரத்தின் தொடக்கமும் முடிவும் ஒன்றாக இருக்கக் கூடாது.',
      validationSelectOneFarm: 'குறைந்தது ஒரு பண்ணையையாவது தேர்ந்தெடுக்கவும்.',
    },
    unitsFormat: {
      title: 'அலகுகள் மற்றும் வடிவமைப்பு',
      subtitle: 'உங்கள் அளவீட்டு விருப்பங்களைத் தனிப்பயனாக்குங்கள்.',
      measurementUnitsTitle: 'அளவீட்டு அலகுகள்',
      landAreaTitle: 'நிலப்பரப்பு',
      landAreaDesc: 'பண்ணை மற்றும் வயல் பரப்பளவு அலகு.',
      weightTitle: 'எடை',
      weightDesc: 'விளைச்சல், தீவனம் மற்றும் உர அளவுகள்.',
      liquidVolumeTitle: 'திரவ அளவு',
      liquidVolumeDesc: 'பால், நீர் மற்றும் தெளிப்பு அளவுகள்.',
      temperatureTitle: 'வெப்பநிலை',
      temperatureDesc: 'வானிலை மற்றும் கால்நடை வெப்பநிலை.',
      dateTimeTitle: 'தேதி & நேரம்',
      dateFormatTitle: 'தேதி வடிவம்',
      dateFormatDesc: 'பதிவுகளில் தேதி காட்டப்படும் முறை.',
      timeFormatTitle: 'நேர வடிவம்',
      timeFormatDesc: '12 மணி அல்லது 24 மணி நேர முறை.',
      numberCurrencyTitle: 'எண் & நாணயம்',
      numberFormatTitle: 'எண் வடிவம்',
      numberFormatDesc: 'ஆயிரம் மற்றும் லட்சம் பிரிப்பு முறை.',
      decimalPrecisionTitle: 'தசம இலக்கங்கள்',
      decimalPrecisionDesc: 'அளவீடு முன்னோட்டத்தில் தசம துல்லியம்.',
      currencyTitle: 'நாணயம்',
      currencyDesc: 'பண்ணை நிதிப் பதிவுகளுக்கான நாணயம்.',
      currencyValue: 'இந்திய ரூபாய் (₹ INR)',
      livePreviewTitle: 'நேரடி வடிவ முன்னோட்டம்',
      livePreviewNote: 'உதாரண மதிப்புகள் மட்டுமே (உண்மையான பண்ணைத் தரவு அல்ல).',
      previewAmountLabel: 'தொகை',
      savePreferencesButton: 'விருப்பங்களைச் சேமி',
      resetToDefaultButton: 'இயல்புநிலைக்கு மீட்டமை',
      resetDialogTitle: 'அலகுகளை இயல்புநிலைக்கு மீட்டமைக்கவா?',
      resetDialogDesc: 'இயல்புநிலை அளவீடு மற்றும் வடிவமைப்பு தேர்வுகளை மீட்டெடுக்கவும்.',
      resetCancel: 'ரத்து செய்',
      resetConfirm: 'மீட்டமை',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedDesc: 'உங்கள் அளவீட்டு மாற்றங்கள் இன்னும் முன்னோட்டத்தில் சேமிக்கப்படவில்லை.',
      unsavedKeepEditing: 'தொடர்ந்து திருத்து',
      unsavedDiscard: 'மாற்றங்களை நிராகரி',
      unsavedSavePreview: 'முன்னோட்டத்தைச் சேமி',
      previewUpdatedToast: 'முன்னோட்ட விருப்பங்கள் புதுப்பிக்கப்பட்டன.',
      optKg: 'கிலோகிராம் (kg)',
      optGram: 'கிராம் (g)',
      optTonne: 'டன் (t)',
      optLitre: 'லிட்டர் (L)',
      optMillilitre: 'மில்லிலிட்டர் (mL)',
      optCelsius: 'செல்சியஸ் (°C)',
      optFahrenheit: 'ஃபாரன்ஹீட் (°F)',
      optTime12h: '12-மணி நேரம்',
      optTime24h: '24-மணி நேரம்',
      optNumIndian: 'இந்திய முறை (1,25,000)',
      optNumIntl: 'சர்வதேச முறை (125,000)',
      optDec0: '0 தசம இலக்கங்கள்',
      optDec1: '1 தசம இலக்கம்',
      optDec2: '2 தசம இலக்கங்கள்',
      optDec3: '3 தசம இலக்கங்கள்',
    },
    syncSettings: {
      title: 'ஒத்திசைவு அமைப்புகள்',
      subtitle: 'உங்கள் பண்ணை தரவை புதுப்பித்த நிலையில் வைத்திருங்கள்',
      syncNow: 'இப்போது ஒத்திசைக்கவும்',
      syncNowPendingBackend: 'கைமுறை ஒத்திசைவு அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      lastSuccessfulSync: 'கடைசி வெற்றிகரமான ஒத்திசைவு',
      neverOrUnavailable: 'இன்னும் பதிவு செய்யப்படவில்லை',
      statusAllSynced: 'அனைத்தும் ஒத்திசைக்கப்பட்டன',
      statusAllSyncedDesc: 'நிலுவையில் உள்ள உள்ளூர் மாற்றங்கள் எதுவும் இல்லை.',
      statusSynchronizing: 'ஒத்திசைக்கப்படுகிறது',
      statusSynchronizingDesc: 'உங்கள் பண்ணை பதிவுகள் புதுப்பிக்கப்படுகின்றன.',
      statusPendingChanges: 'நிலுவையிலுள்ள மாற்றங்கள்',
      statusPendingChangesDesc: 'உள்ளூர் மாற்றங்கள் பதிவேற்றத்திற்காக காத்திருக்கின்றன.',
      statusOffline: 'ஆஃப்லைன்',
      statusOfflineDesc: 'இணைய இணைப்பு இல்லை. பதிவுகள் உள்ளூரில் பாதுகாப்பாக உள்ளன.',
      statusSyncFailed: 'ஒத்திசைவு தோல்வியடைந்தது',
      statusSyncFailedDesc: 'சில பதிவுகளைப் பதிவேற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      statusNeedsAttention: 'கவனம் தேவை',
      statusNeedsAttentionDesc: 'சில பதிவுகளில் முரண்பாடுகள் அல்லது சரிபார்ப்பு சிக்கல்கள் உள்ளன.',
      statusUnavailable: 'நிலை கிடைக்கவில்லை',
      statusUnavailableDesc: 'தற்போதைய ஒத்திசைவு நிலையைப் படிக்க முடியவில்லை.',
      summaryPending: 'நிலுவை',
      summarySynced: 'ஒத்திசைந்தது',
      summaryFailed: 'தோல்வி',
      summarySyncedNote: 'கடந்த 24 மணி நேரம்',
      summaryUnavailable: 'கிடைக்கவில்லை',
      preferencesTitle: 'ஒத்திசைவு விருப்பங்கள்',
      automaticSyncTitle: 'தானியங்கி ஒத்திசைவு',
      automaticSyncDesc: 'பண்ணை பதிவுகளை தானாக ஒத்திசைக்கவும்.',
      syncOnReconnectTitle: 'இணையம் மீண்டும் இணைந்ததும் ஒத்திசைவு',
      syncOnReconnectDesc: 'இணையம் திரும்பியதும் நிலுவையில் உள்ள பதிவேற்றங்களைத் தொடரவும்.',
      statusIdle: 'தயார்',
      savedOnDevice: 'சாதனத்தில் சேமிக்கப்பட்டது',
      pendingServerSync: 'சர்வர் ஒத்திசைவு நிலுவையில் உள்ளது',
      retryScheduled: 'மீண்டும் முயற்சி திட்டமிடப்பட்டது',
      triggerManual: 'கைமுறை',
      triggerAutomatic: 'தானியங்கி',
      triggerReconnection: 'மறுஇணைப்பு',
      triggerBackground: 'பின்னணி',
      openSourceModule: 'பகுதியைத் திற',
      syncResultSuccess: 'ஒத்திசைவு முடிந்தது',
      syncResultPartial: 'பகுதியளவு ஒத்திசைக்கப்பட்டது',
      backgroundSyncTitle: 'பின்னணி ஒத்திசைவு',
      backgroundSyncDesc: 'பின்னணியில் ஒத்திசைக்க அனுமதிக்கவும்.',
      syncIntervalTitle: 'விருப்ப ஒத்திசைவு இடைவெளி',
      syncIntervalPreferredNote: 'இது விருப்பமான இடைவெளி மட்டுமே; உறுதியான கால அட்டவணை அல்ல.',
      interval15m: '15 நிமிடங்கள்',
      interval30m: '30 நிமிடங்கள்',
      interval1h: '1 மணி நேரம்',
      managementTitle: 'ஒத்திசைவு மேலாண்மை',
      pendingOperationsTitle: 'நிலுவையிலுள்ள செயல்பாடுகள்',
      pendingOperationsDesc: 'ஒத்திசைவுக்காக காத்திருக்கும் பதிவுகளைப் பார்க்கவும்.',
      syncHistoryTitle: 'ஒத்திசைவு வரலாறு',
      syncHistoryDesc: 'சமீபத்திய ஒத்திசைவு செயல்பாடுகளைப் பார்க்கவும்.',
      failedOperationsTitle: 'தோல்வியடைந்த செயல்பாடுகள்',
      failedOperationsDesc: 'தோல்வியடைந்த பதிவேற்றங்களை மதிப்பாய்வு செய்து மீண்டும் முயற்சிக்கவும்.',
      safeBannerTitle: 'உங்கள் பண்ணை தரவு பாதுகாப்பாக உள்ளது.',
      safeBannerDesc: 'ஆஃப்லைனில் தொடர்ந்து பணியாற்றுங்கள். ஒத்திசைவு முடியும் வரை பதிவுகள் உள்ளூரில் சேமிக்கப்படும்.',
      savePreferences: 'விருப்பங்களைச் சேமி',
      resetToDefault: 'இயல்புநிலைக்கு மீட்டமை',
      previewSavedToast: 'ஒத்திசைவு விருப்பங்களின் முன்னோட்டம் புதுப்பிக்கப்பட்டது.',
      resetDialogTitle: 'விருப்பங்களை மீட்டமைக்கவா?',
      resetDialogDesc: 'இது ஒத்திசைவு விருப்பங்களை மட்டுமே இயல்புநிலைக்கு மீட்டமைக்கும். நிலுவை அல்லது சேமிக்கப்பட்ட பண்ணை தரவு அழிக்கப்படாது.',
      resetCancel: 'ரத்து செய்',
      resetConfirm: 'மீட்டமை',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedDesc: 'உங்கள் ஒத்திசைவு விருப்பங்களில் சேமிக்கப்படாத மாற்றங்கள் உள்ளன.',
      unsavedKeepEditing: 'தொடர்ந்து திருத்து',
      unsavedDiscard: 'மாற்றங்களை நிராகரி',
      unsavedSavePreview: 'முன்னோட்டத்தைச் சேமி',
      filterAll: 'அனைத்தும்',
      filterModule: 'பகுதி',
      filterFarm: 'பண்ணை',
      filterStatus: 'நிலை',
      filterDateRange: 'கால அளவு',
      searchPlaceholder: 'செயல்பாடு அல்லது பண்ணையைத் தேடு...',
      moduleFarms: 'பண்ணைகள்',
      modulePlots: 'நிலங்கள்',
      moduleDairyFinance: 'பால்பண்ணை நிதி',
      moduleFeedInventory: 'தீவன இருப்பு',
      moduleOther: 'மற்றவை',
      pendingSubtitle: 'ஒத்திசைவுக்காக காத்திருக்கும் உள்ளூர் பதிவுகள்',
      pendingCountLabel: 'நிலுவையில் உள்ளவை',
      pendingEmptyTitle: 'நிலுவையிலுள்ள செயல்பாடுகள் இல்லை',
      pendingEmptyDesc: 'உங்கள் உள்ளூர் மாற்றங்கள் எதுவும் பதிவேற்றத்திற்காக காத்திருக்கவில்லை.',
      pendingStatusPending: 'நிலுவையில்',
      pendingStatusWaitingNetwork: 'இணையத்திற்காக காத்திருக்கிறது',
      pendingStatusProcessing: 'செயலாக்கப்படுகிறது',
      pendingStatusRetryScheduled: 'மீண்டும் முயற்சி திட்டமிடப்பட்டது',
      pendingStatusNeedsAttention: 'கவனம் தேவை',
      attemptsLabel: 'முயற்சிகள்',
      createdAtLabel: 'உருவாக்கப்பட்டது',
      historySubtitle: 'சமீபத்திய ஒத்திசைவு செயல்பாட்டுப் பதிவுகள்',
      historyPendingIntegrationTitle: 'ஒத்திசைவு வரலாறு ஒருங்கிணைப்பு நிலுவையில் உள்ளது',
      historyPendingIntegrationDesc: 'நிரந்தர ஒத்திசைவு வரலாற்றுப் பதிவுகள் அடுத்த கட்டத்தில் இணைக்கப்படும். தற்போதைய நிலுவை மற்றும் தோல்விப் பதிவுகளை மற்ற திரைகளில் பார்க்கலாம்.',
      historyEmptyTitle: 'ஒத்திசைவு வரலாறு இல்லை',
      historyEmptyDesc: 'தேர்ந்தெடுக்கப்பட்ட வடிப்பான்களுக்கு செயல்பாடுகள் எதுவும் இல்லை.',
      historyErrorTitle: 'ஒத்திசைவு வரலாற்றை ஏற்ற முடியவில்லை',
      historyRange7d: 'கடந்த 7 நாட்கள்',
      historyRange30d: 'கடந்த 30 நாட்கள்',
      historyRangeAll: 'அனைத்து நேரம்',
      historyResultSynced: 'ஒத்திசைந்தது',
      historyResultFailed: 'தோல்வி',
      failedSubtitle: 'தோல்வியடைந்த அல்லது கவனம் தேவைப்படும் பதிவுகள்',
      failedCountLabel: 'தோல்வியடைந்தவை',
      needsAttentionCountLabel: 'கவனம் தேவை',
      failedEmptyTitle: 'தோல்வியடைந்த செயல்பாடுகள் இல்லை',
      failedEmptyDesc: 'தோல்வியடைந்த பதிவேற்றங்கள் எதுவும் இல்லை.',
      failureCategoryNetwork: 'இணையப் பிழை (மீண்டும் முயற்சிக்கலாம்)',
      failureCategoryValidation: 'சரிபார்ப்பு பிழை',
      failureCategoryConflict: 'முரண்பாடு (கவனம் தேவை)',
      lastAttemptLabel: 'கடைசி முயற்சி',
      retry: 'மீண்டும் முயற்சி',
      retryAll: 'தகுதியான அனைத்தையும் முயற்சி',
      retryPendingBackend: 'மீண்டும் முயற்சி செய்யும் வசதி அடுத்த கட்டத்தில் இணைக்கப்படும்.',
    },
    offlineStorage: {
      title: 'இணையமில்லா சேமிப்பு',
      subtitle: 'உள்ளூரில் சேமிக்கப்பட்ட பண்ணை தரவை நிர்வகிக்கவும்',
      totalLocalStorage: 'மொத்த உள்ளூர் சேமிப்பு',
      databaseStorage: 'தரவுத்தள சேமிப்பு',
      cachedMediaStorage: 'சேமிக்கப்பட்ட ஊடகம்',
      tempCache: 'தற்காலிக சேமிப்பு',
      otherLocalData: 'மற்ற உள்ளூர் தரவு',
      notAvailable: 'கிடைக்கவில்லை',
      protectedRecords: 'பாதுகாக்கப்பட்ட தரவு',
      pendingOperations: 'நிலுவையிலுள்ள பதிவுகள்',
      storageBreakdown: 'சேமிப்பு விவரங்கள்',
      catFarmCrop: 'பண்ணை & பயிர் பதிவுகள்',
      catLivestock: 'கால்நடை பதிவுகள்',
      catFeedMilk: 'தீவனம் & பால் பதிவுகள்',
      catFinancial: 'நிதி பதிவுகள்',
      catCachedMedia: 'சேமிக்கப்பட்ட படங்கள் & ஊடகம்',
      catTempCache: 'தற்காலிக சேமிப்பு',
      catOtherLocal: 'மற்ற உள்ளூர் தரவு',
      sharedDatabaseNote: 'பகிரப்பட்ட உள்ளூர் சேமிப்பில் உள்ளது; தனிப்பட்ட பகுதி அளவு கிடைக்கவில்லை.',
      managementTitle: 'சேமிப்பு மேலாண்மை',
      clearTempCache: 'தற்காலிகச் சேமிப்பை அழி',
      clearTempCacheDesc: 'தற்காலிகமாக சேமிக்கப்பட்ட தகவல்களை மட்டும் நீக்கவும்.',
      manageOfflineMedia: 'இணையமில்லா ஊடக மேலாண்மை',
      manageOfflineMediaDesc: 'பதிவிறக்கப்பட்ட மற்றும் நிலுவை ஊடகங்களைப் பார்க்கவும்.',
      pendingRecords: 'நிலுவையிலுள்ள பதிவுகள்',
      pendingRecordsDesc: 'ஒத்திசைக்க காத்திருக்கும் பதிவுகளைப் பார்க்கவும்.',
      refreshStorageDetails: 'சேமிப்பு விவரங்களைப் புதுப்பி',
      refreshStorageSuccess: 'சேமிப்பு அளவீடுகள் புதுப்பிக்கப்பட்டன.',
      clearDialogTitle: 'தற்காலிகச் சேமிப்பை அழிக்கவா?',
      clearDialogDesc: 'தற்காலிக சேமிப்பு மட்டுமே நீக்கப்படும். நிலுவையிலுள்ள பண்ணை பதிவுகள் மற்றும் முக்கிய உள்ளூர் தரவு பாதுகாப்பாக இருக்கும்.',
      clearCancel: 'ரத்து செய்',
      clearConfirm: 'தொடர்',
      clearPendingBackend: 'தற்காலிகச் சேமிப்பை நீக்கும் வசதி அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      protectionTitle: 'பாதுகாக்கப்பட்ட தரவு',
      protectionDesc: 'ஒத்திசைக்கப்படாத பண்ணை பதிவுகள் மற்றும் அத்தியாவசிய உள்ளூர் தரவு பாதுகாக்கப்படுகின்றன.',
      mediaTitle: 'இணையமில்லா ஊடக மேலாண்மை',
      mediaSubtitle: 'சாதனத்தில் சேமிக்கப்பட்ட மற்றும் நிலுவை ஊடகங்கள்',
      mediaTotalLabel: 'அளவிடப்பட்ட ஊடக சேமிப்பு',
      mediaSearchPlaceholder: 'ஊடகத்தைத் தேடு...',
      mediaAll: 'அனைத்தும்',
      mediaCatRemovable: 'நீக்கக்கூடிய சேமிப்பு',
      mediaCatEssential: 'அத்தியாவசிய ஊடகம்',
      mediaCatPending: 'பதிவேற்ற நிலுவை',
      mediaCatReferenced: 'நிலுவை பதிவுடன் இணைந்தது',
      mediaProtectedBadge: 'பாதுகாக்கப்பட்டது',
      mediaEmptyTitle: 'சேமிக்கப்பட்ட ஊடகங்கள் இல்லை',
      mediaEmptyDesc: 'தேர்ந்தெடுக்கப்பட்ட வடிப்பான்களுக்கு இணையமில்லா ஊடகங்கள் எதுவும் இல்லை.',
      mediaDeletePendingBackend: 'ஊடக நீக்கம் அடுத்த கட்டத்தில் இணைக்கப்படும்.',
    },
    dataUsage: {
      title: 'தரவுப் பயன்பாடு',
      subtitle: 'உங்கள் இணையப் பயன்பாட்டை நிர்வகிக்கவும்',
      estimatedUsage: 'மதிப்பிடப்பட்ட செயலி தரவுப் பயன்பாடு',
      downloadedData: 'பதிவிறக்கப்பட்டது',
      uploadedData: 'பதிவேற்றப்பட்டது',
      appEstimateNote: 'KrishiGuard செயலி மதிப்பீடு மட்டுமே; சாதனத்தின் மொத்த தரவு அல்ல.',
      notAvailable: 'கிடைக்கவில்லை',
      periodToday: 'இன்று',
      period7d: 'கடந்த 7 நாட்கள்',
      periodMonth: 'இந்த மாதம்',
      mobileData: 'மொபைல் தரவு',
      wifiData: 'Wi-Fi தரவு',
      dailyChartTitle: 'தினசரி தரவுப் பயன்பாடு',
      dailyChartUnavailable: 'தரவுப் பயன்பாட்டு அளவீடு இன்னும் இணைக்கப்படவில்லை.',
      preferencesTitle: 'தரவு சேமிப்பு விருப்பங்கள்',
      dataSaverTitle: 'தரவு சேமிப்பு முறை',
      dataSaverDesc: 'தேவையற்ற இணையக் கோரிக்கைகளைக் குறைக்கவும்.',
      dataSaverActiveNote: 'விருப்பமான பதிவிறக்கங்கள் மற்றும் முன்கூட்டிய ஏற்றம் குறைக்கப்படும். அத்தியாவசிய ஒத்திசைவு தொடர்ந்து செயல்படும்.',
      autoDownloadTitle: 'ஊடகங்களைத் தானாகப் பதிவிறக்கு',
      autoDownloadDesc: 'விருப்பமான படங்கள் மற்றும் ஊடகங்களைத் தானாகப் பதிவிறக்கவும்.',
      preloadTitle: 'உள்ளடக்கத்தை முன்கூட்டியே ஏற்று',
      preloadDesc: 'விருப்பமான உள்ளடக்கத்தை முன்கூட்டியே ஏற்றவும்.',
      imageQualityTitle: 'படப் பதிவேற்றத் தரம்',
      imageQualityDesc: 'சாதாரண பண்ணைப் புகைப்படங்களின் பதிவேற்றத் தரத்தைத் தேர்ந்தெடுக்கவும்.',
      imageQualityAiNote: 'பயிர் நோய் கண்டறிதல் படங்களுக்குப் பொருந்தாது.',
      qualityLow: 'குறைவு',
      qualityStandard: 'சாதாரணம்',
      qualityHigh: 'உயர்வு',
      moduleBreakdownTitle: 'பகுதி வாரியான பயன்பாடு',
      moduleBreakdownUnavailable: 'பகுதி வாரியான தரவு அளவீடு இன்னும் இணைக்கப்படவில்லை.',
      modMyFarm: 'என் பண்ணை',
      modCrop: 'பயிர் மேலாண்மை',
      modWeather: 'வானிலை',
      modMarket: 'சந்தை',
      modLivestock: 'கால்நடை மேலாண்மை',
      modFeedInventory: 'தீவன இருப்பு',
      modMilkProduction: 'பால் உற்பத்தி',
      modDairyFinance: 'பால்பண்ணை நிதி',
      modOther: 'மற்ற பகுதிகள்',
      savePreferences: 'விருப்பங்களைச் சேமி',
      resetToDefault: 'இயல்புநிலைக்கு மீட்டமை',
      previewSavedToast: 'தரவுப் பயன்பாட்டு விருப்பங்களின் முன்னோட்டம் புதுப்பிக்கப்பட்டது.',
      resetDialogTitle: 'விருப்பங்களை மீட்டமைக்கவா?',
      resetDialogDesc: 'இது தரவுப் பயன்பாட்டு விருப்பங்களை மட்டுமே இயல்புநிலைக்கு மீட்டமைக்கும்.',
      resetCancel: 'ரத்து செய்',
      resetConfirm: 'மீட்டமை',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedDesc: 'உங்கள் தரவுப் பயன்பாட்டு விருப்பங்களில் சேமிக்கப்படாத மாற்றங்கள் உள்ளன.',
      unsavedKeepEditing: 'தொடர்ந்து திருத்து',
      unsavedDiscard: 'மாற்றங்களை நிராகரி',
      unsavedSavePreview: 'முன்னோட்டத்தைச் சேமி',
    },
    accountSecurity: {
      title: 'கணக்கு பாதுகாப்பு',
      subtitle: 'உங்கள் கணக்குப் பாதுகாப்பை நிர்வகிக்கவும்',
      protectionTitle: 'கணக்குப் பாதுகாப்பு',
      protectionDesc: 'உங்கள் சரிபார்ப்பு மற்றும் பாதுகாப்பு அமைப்புகளை மதிப்பாய்வு செய்யவும்.',
      verificationStatusLabel: 'சரிபார்ப்பு நிலை',
      statusProtected: 'பாதுகாக்கப்பட்டது',
      statusVerificationRequired: 'சரிபார்ப்பு தேவை',
      statusUnavailable: 'நிலை கிடைக்கவில்லை',
      sectionVerification: 'கணக்கு சரிபார்ப்பு',
      emailAddress: 'மின்னஞ்சல் முகவரி',
      mobileNumber: 'மொபைல் எண்',
      mobileNotAdded: 'மொபைல் எண் சேர்க்கப்படவில்லை',
      verifyAction: 'சரிபார்',
      addAction: 'சேர்',
      verified: 'சரிபார்க்கப்பட்டது',
      notVerified: 'சரிபார்க்கப்படவில்லை',
      verificationPending: 'சரிபார்ப்பு நிலுவையில் உள்ளது',
      sectionSignInAuth: 'உள்நுழைவு & அங்கீகாரம்',
      changePassword: 'கடவுச்சொல்லை மாற்று',
      changePasswordDesc: 'உங்கள் கணக்கு கடவுச்சொல்லைப் புதுப்பிக்கவும்',
      connectedMethods: 'இணைக்கப்பட்ட உள்நுழைவு முறைகள்',
      connectedMethodsDesc: 'இணைக்கப்பட்ட அங்கீகார முறைகளை நிர்வகிக்கவும்',
      methodsCountOne: '1 முறை',
      methodsCountMany: '{{count}} முறைகள்',
      twoStepVerification: 'இரு-படி சரிபார்ப்பு',
      twoStepDesc: 'கூடுதல் பாதுகாப்பு அடுக்கைச் சேர்க்கவும்',
      twoStepEnabled: 'இயக்கப்பட்டது',
      twoStepDisabled: 'முடக்கப்பட்டது',
      sectionDevicesActivity: 'சாதனங்கள் & செயல்பாடுகள்',
      activeSessions: 'செயலில் உள்ள அமர்வுகள்',
      activeSessionsDesc: 'உங்கள் கணக்கில் உள்நுழைந்துள்ள சாதனங்களை நிர்வகிக்கவும்',
      securityActivity: 'சமீபத்திய பாதுகாப்பு செயல்பாடுகள்',
      securityActivityDesc: 'உள்நுழைவுகள் மற்றும் கணக்கு மாற்றங்களைப் பார்க்கவும்',
      accountRecovery: 'கணக்கு மீட்பு',
      accountRecoveryDesc: 'கணக்கு மீட்பு விருப்பங்களை நிர்வகிக்கவும்',
      signOutOthers: 'பிற சாதனங்களிலிருந்து வெளியேறு',
      signOutOthersTitle: 'பிற சாதனங்களிலிருந்து வெளியேறவா?',
      signOutOthersDesc: 'இது தற்போதைய சாதனத்தை உள்நுழைந்த நிலையில் வைத்திருக்கும்போது பிற அமர்வுகளை முடிக்கும்.',
      signOutOthersConfirm: 'பிற சாதனங்களிலிருந்து வெளியேறு',
      cancel: 'ரத்து செய்',
      backendPendingNotice: 'இந்த பாதுகாப்பு வசதி அடுத்த கட்டத்தில் சர்வருடன் இணைக்கப்படும்.',
      offlineActionNotice: 'இந்த பாதுகாப்பு செயலுக்கு இணைய இணைப்பு தேவை.',
      safeTitle: 'உங்கள் பண்ணை தரவைப் பாதுகாப்பாக வைத்திருங்கள்',
      safeDesc: 'உங்கள் கடவுச்சொல் அல்லது சரிபார்ப்புக் குறியீடுகளை யாருடனும் பகிர வேண்டாம்.',
      verifyEmailTitle: 'மின்னஞ்சல் முகவரியைச் சரிபார்',
      verifyEmailSubtitle: 'மின்னஞ்சல் உரிமையை உறுதிப்படுத்தவும்',
      verifyEmailInstructions: 'உங்கள் மின்னஞ்சலுக்கு அனுப்பப்படும் 6 இலக்க சரிபார்ப்புக் குறியீட்டை உள்ளிடவும்.',
      sendCodeBtn: 'சரிபார்ப்புக் குறியீட்டை அனுப்பு',
      resendCode: 'குறியீட்டை மீண்டும் அனுப்பு',
      verifyEmailBtn: 'மின்னஞ்சலைச் சரிபார்',
      otpPlaceholderNote: 'முன்னோட்ட இடைமுகம்: உண்மையான மின்னஞ்சல் அனுப்புதல் சர்வர் இணைப்பின்போது செயல்படும்.',
      verifyMobileTitle: 'மொபைல் எண்ணைச் சேர் அல்லது சரிபார்',
      verifyMobileSubtitle: 'உங்கள் 10 இலக்க மொபைல் எண்ணைச் சரிபார்க்கவும்',
      countryCodeLabel: 'நாட்டுக் குறியீடு',
      mobileInputLabel: 'மொபைல் எண்',
      mobileInputPlaceholder: '10 இலக்க மொபைல் எண்',
      mobileValidationError: 'சரியான 10 இலக்க இந்திய மொபைல் எண்ணை உள்ளிடவும்.',
      sendOtpBtn: 'OTP அனுப்பு',
      editNumberBtn: 'எண்ணைத் திருத்து',
      changePasswordTitle: 'கடவுச்சொல்லை மாற்று',
      changePasswordSubtitle: 'வலுவான புதிய கடவுச்சொல்லை உருவாக்கவும்',
      currentPassword: 'தற்போதைய கடவுச்சொல்',
      newPassword: 'புதிய கடவுச்சொல்',
      confirmPassword: 'புதிய கடவுச்சொல்லை உறுதிப்படுத்து',
      show: 'காட்டு',
      hide: 'மறை',
      strengthTitle: 'கடவுச்சொல் வலிமை',
      strengthWeak: 'பலவீனம்',
      strengthFair: 'நடுத்தரம்',
      strengthStrong: 'வலுவானது',
      passwordReqMin: 'குறைந்தது 15 எழுத்துகள் இருக்க வேண்டும்',
      passwordReqDiff: 'தற்போதைய கடவுச்சொல்லிலிருந்து வேறுபட வேண்டும்',
      passwordReqMatch: 'புதிய கடவுச்சொல்லுடன் பொருந்த வேண்டும்',
      updatePasswordBtn: 'கடவுச்சொல்லைப் புதுப்பி',
      forgotPasswordDesc: '6 இலக்க சரிபார்ப்புக் குறியீட்டைப் பெற உங்கள் பதிவுசெய்யப்பட்ட மின்னஞ்சல் முகவரியை உள்ளிடவும்.',
      verifyResetOtpTitle: 'மின்னஞ்சல் OTP சரிபார்ப்பு',
      verifyResetOtpSubtitle: 'உங்கள் மின்னஞ்சலுக்கு அனுப்பப்பட்ட 6 இலக்கக் குறியீட்டை உள்ளிடவும்',
      changeEmailAction: 'மின்னஞ்சல் முகவரியை மாற்று',
      resetPasswordTitle: 'கடவுச்சொல்லை மீட்டமை',
      resetPasswordSubtitle: 'உங்கள் கணக்கிற்கு வலுவான புதிய கடவுச்சொல்லை உருவாக்கவும்',
      passwordResetSuccessTitle: 'கடவுச்சொல் வெற்றிகரமாக மீட்டமைக்கப்பட்டது',
      passwordResetSuccessDesc: 'உங்கள் KrishiGuard கடவுச்சொல் புதுப்பிக்கப்பட்டது. உங்கள் பாதுகாப்பிற்காக பிற செயலில் உள்ள அமர்வுகள் முடிக்கப்பட்டுள்ளன. புதிய கடவுச்சொல்லுடன் உள்நுழையவும்.',
      signInWithNewPasswordBtn: 'புதிய கடவுச்சொல்லுடன் உள்நுழைக',
      stepOfTotal: 'படி {{current}} / {{total}}',
      backToLogin: 'உள்நுழைவுக்குத் திரும்பு',
      retryAction: 'மீண்டும் முயற்சி',
      providerNoPasswordNote: 'வெளிப்புற உள்நுழைவு முறையில் உள்ளூர் கடவுச்சொல் இல்லாமல் இருக்கலாம்.',
      signInMethodsTitle: 'இணைக்கப்பட்ட உள்நுழைவு முறைகள்',
      signInMethodsSubtitle: 'உங்கள் கணக்குடன் இணைக்கப்பட்ட முறைகள்',
      methodEmailPassword: 'மின்னஞ்சல் & கடவுச்சொல்',
      methodGoogle: 'Google உள்நுழைவு',
      methodMobileOtp: 'மொபைல் OTP உள்நுழைவு',
      statusConnected: 'இணைக்கப்பட்டது',
      statusNotConnected: 'இணைக்கப்படவில்லை',
      statusNotSupported: 'ஆதரிக்கப்படவில்லை',
      connectAction: 'இணை',
      disconnectAction: 'துண்டி',
      disconnectConfirmTitle: 'உள்நுழைவு முறையைத் துண்டிக்கவா?',
      disconnectConfirmDesc: 'இந்த முறையைத் துண்டித்தால் அதன் மூலம் உள்நுழைய முடியாது.',
      lastMethodWarning: 'கடைசி உள்நுழைவு முறையை நீக்க முடியாது.',
      twoStepTitle: 'இரு-படி சரிபார்ப்பு',
      twoStepSubtitle: 'கூடுதல் கணக்குப் பாதுகாப்பு',
      twoStepExplain: 'உள்நுழையும்போது கடவுச்சொல்லுடன் கூடுதல் சரிபார்ப்பு தேவைப்படும்.',
      twoStepSetupBtn: 'இரு-படி சரிபார்ப்பை அமை',
      twoStepMethodAuthenticator: 'Authenticator செயலி',
      twoStepMethodEmail: 'மின்னஞ்சல் குறியீடு',
      twoStepMethodSms: 'SMS குறியீடு',
      twoStepPlannedNote: 'பதிவு மற்றும் மீட்புக் குறியீடுகள் சர்வர் இணைப்பின்போது செயல்படுத்தப்படும்.',
      activeSessionsTitle: 'செயலில் உள்ள அமர்வுகள்',
      activeSessionsSubtitle: 'தற்போது உள்நுழைந்துள்ள சாதனங்கள்',
      currentDeviceTitle: 'தற்போதைய சாதனம்',
      otherDevicesTitle: 'பிற சாதனங்கள்',
      currentBadge: 'இந்த சாதனம்',
      sessionsUnavailableTitle: 'பிற அமர்வு விவரங்கள் கிடைக்கவில்லை',
      sessionsUnavailableDesc: 'பிற சாதன அமர்வுப் பட்டியல் சர்வர் ஒருங்கிணைப்புக்குப் பிறகு காட்டப்படும்.',
      signOutDeviceBtn: 'வெளியேறு',
      signOutDeviceConfirmTitle: 'இந்த சாதனத்திலிருந்து வெளியேறவா?',
      signOutDeviceConfirmDesc: 'தேர்ந்தெடுக்கப்பட்ட சாதனத்தின் அமர்வு முடிக்கப்படும்.',
      securityActivityTitle: 'சமீபத்திய பாதுகாப்பு செயல்பாடுகள்',
      securityActivitySubtitle: 'உள்நுழைவுகள் மற்றும் பாதுகாப்பு மாற்றங்கள்',
      activityRange7d: 'கடந்த 7 நாட்கள்',
      activityRange30d: 'கடந்த 30 நாட்கள்',
      activityRangeAll: 'அனைத்து நேரம்',
      activityUnavailableTitle: 'பாதுகாப்பு செயல்பாட்டுப் பதிவு கிடைக்கவில்லை',
      activityUnavailableDesc: 'பாதுகாப்பு நிகழ்வு வரலாறு சர்வர் ஒருங்கிணைப்புக்குப் பிறகு காட்டப்படும்.',
      accountRecoveryTitle: 'கணக்கு மீட்பு',
      accountRecoverySubtitle: 'கணக்கை மீட்டெடுக்கும் வழிகள்',
      recoveryEmailTitle: 'மீட்பு மின்னஞ்சல்',
      recoveryMobileTitle: 'மீட்பு மொபைல் எண்',
      recoveryCodesTitle: 'மீட்புக் குறியீடுகள்',
      recoveryNotConfigured: 'அமைக்கப்படவில்லை',
      forgotPasswordAction: 'கடவுச்சொல் மறந்துவிட்டதா?',
      forgotPasswordNote: 'கடவுச்சொல் மீட்பு சர்வர் இணைப்பின்போது செயல்படுத்தப்படும்.',
    },
    privacyData: {
      hubTitle: 'தனியுரிமை & தரவு',
      hubSubtitle: 'அனுமதிகள், கொள்கைகள் மற்றும் உங்கள் தரவுக் கட்டுப்பாடு',
      legalSection: 'சட்ட & கொள்கை வரைவுகள்',
      privacyPolicyTitle: 'தனியுரிமைக் கொள்கை',
      privacyPolicyDesc: 'தரவு சேகரிப்பு மற்றும் ஆஃப்லைன் சேமிப்பு விவரங்கள்',
      termsTitle: 'விதிமுறைகள் & நிபந்தனைகள்',
      termsDesc: 'பயன்பாட்டு விதிகள் மற்றும் வேளாண் ஆலோசனை வரம்புகள்',
      controlsSection: 'தரவு & சாதனக் கட்டுப்பாடுகள்',
      permissionsTitle: 'பயன்பாட்டு அனுமதிகள்',
      permissionsDesc: 'இருப்பிடம், அறிவிப்புகள் மற்றும் கேமரா நிலை',
      downloadDataTitle: 'என் தரவைப் பதிவிறக்கு',
      downloadDataDesc: 'பண்ணை மற்றும் கால்நடை தரவு ஏற்றுமதி முன்னோட்டம்',
      privacyPrefsTitle: 'தனியுரிமை விருப்பங்கள்',
      privacyPrefsDesc: 'விருப்பத் தரவுப் பகிர்வு மற்றும் இருப்பிட அமைப்புகள்',
      dangerSection: 'கணக்கு நடவடிக்கை',
      deleteAccountTitle: 'கணக்கை நீக்கு',
      deleteAccountDesc: 'கணக்கு நீக்க சரிபார்ப்பு மற்றும் பாதுகாப்பு முன்னோட்டம்',
      draftBadge: 'வரைவு',
      previewBadge: 'முன்னோட்டம்',
      savedLocallyMsg: 'விருப்பங்கள் சாதனத்தில் உள்ளூரில் சேமிக்கப்பட்டன.',
      savePreferences: 'விருப்பங்களைச் சேமி',
      resetDefaults: 'இயல்புநிலைக்கு மீட்டமை',
      permGranted: 'அனுமதிக்கப்பட்டது',
      permDenied: 'மறுக்கப்பட்டது',
      permUndetermined: 'கேட்கப்படவில்லை',
      permNotSupported: 'ஆதரிக்கப்படவில்லை',
      permUnavailable: 'கிடைக்கவில்லை',
      permRequestBtn: 'அனுமதி கோரு',
      permOpenSettingsBtn: 'சாதன அமைப்புகள்',
      permRefreshBtn: 'நிலையைப் புதுப்பி',
      exportPrepareBtn: 'ஏற்றுமதி முன்னோட்டத்தைத் தயார் செய்',
      exportNoticeTitle: 'முன்மாதிரி முன்னோட்டம்',
      exportNoticeBody: 'முழு சேவையகத் தரவு ஏற்றுமதி இன்னும் இணைக்கப்படவில்லை. தேர்ந்தெடுத்த பிரிவுகள் கீழே முன்னோட்டமாகக் காட்டப்படும்.',
      exportFormatTitle: 'கோப்பு வடிவம்',
      exportCategoriesTitle: 'சேர்க்க வேண்டிய தரவு பிரிவுகள்',
      deleteWarningTitle: 'நிரந்தர கணக்கு நீக்கம் (முன்னோட்டம்)',
      deleteWarningBody: 'உண்மையான கணக்கு நீக்கம் இந்த முன்மாதிரியில் முடக்கப்பட்டுள்ளது. எந்தவொரு சேவையகத் தரவும் நீக்கப்படாது.',
      deletePendingSyncTitle: 'ஒத்திசைக்கப்படாத ஆஃப்லைன் பதிவுகள் உள்ளன',
      deletePendingSyncBody: 'சாதனத்தில் இன்னும் ஒத்திசைக்கப்படாத பதிவுகள் உள்ளன. கணக்கை நீக்கும் முன் ஒத்திசைக்கவும்.',
      deleteReasonTitle: 'காரணத்தைத் தேர்ந்தெடுக்கவும் (விருப்பம்)',
      deleteConfirmInputLabel: 'உறுதிப்படுத்த DELETE என தட்டச்சு செய்யவும்',
      deleteConfirmPlaceholder: 'DELETE என தட்டச்சு செய்யவும்',
      deleteAckLabel: 'இது முன்மாதிரி சரிபார்ப்பு மட்டுமே என்பதைப் புரிந்துகொண்டேன்.',
      deletePreviewBtn: 'கணக்கு நீக்க முன்னோட்டத்தைச் சரிபார்',
      deletePreviewBannerTitle: 'நீக்கம் செயல்படுத்தப்படவில்லை',
      deletePreviewBannerBody: 'இந்த UI சரிபார்ப்பு முடிந்தது. உங்கள் கணக்கும் பண்ணைத் தரவும் பாதுகாப்பாக உள்ளன.',
    },
    helpCenter: {
      title: 'உதவி மையம்',
      subtitle: 'ஆஃப்லைன் வழிகாட்டிகள் & அடிக்கடி கேட்கப்படும் கேள்விகள்',
      searchPlaceholder: 'வழிகாட்டிகள், பயிர்கள், மாடு, ஒத்திசைவு தேடுக...',
      offlineBadge: 'ஆஃப்லைனில் கிடைக்கும்',
      categoriesSection: 'உதவிப் பிரிவுகள்',
      popularSection: 'முக்கிய வழிகாட்டிகள்',
      faqSection: 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
      noResultsTitle: 'பொருந்தும் கட்டுரைகள் இல்லை',
      noResultsBody: 'வேறு முக்கியச் சொல்லை முயற்சிக்கவும் அல்லது தேடலை அழிக்கவும்.',
      clearSearch: 'தேடலை அழி',
      articlesCountSuffix: 'கட்டுரைகள்',
      readTimeSuffix: 'நிமிட வாசிப்பு',
      stepsHeading: 'படிப்படியான வழிகாட்டி',
      tipsHeading: 'முக்கியக் குறிப்புகள்',
      relatedHeading: 'தொடர்புடைய கட்டுரைகள்',
      helpfulPrompt: 'இந்த வழிகாட்டி பயனுள்ளதாக இருந்ததா?',
      helpfulYes: 'ஆம், பயனுள்ளது',
      helpfulNo: 'இல்லை',
      helpfulThanks: 'உங்கள் உள்ளூர் கருத்திற்கு நன்றி.',
      stillNeedHelpTitle: 'இன்னும் உதவி தேவையா?',
      stillNeedHelpBody: 'கருத்து அல்லது சிக்கல் வரைவைச் சேமிக்க Feedback பகுதிக்குச் செல்லவும்.',
      sendFeedbackBtn: 'கருத்து அனுப்பு',
    },
    feedback: {
      title: 'கருத்து அனுப்பு',
      subtitle: 'சிக்கல்கள் மற்றும் ஆலோசனைகளை உள்ளூரில் வரைவாகச் சேமிக்கவும்',
      draftNoticeTitle: 'உள்ளூர் வரைவு முறை',
      draftNoticeBody: 'சர்வர் சமர்ப்பிப்பு இன்னும் இணைக்கப்படவில்லை. உங்கள் கருத்து சாதனத்தில் உள்ளூரில் சேமிக்கப்படும்.',
      categoryLabel: 'கருத்து வகை',
      ratingLabel: 'அனுபவ மதிப்பீடு (விருப்பம்)',
      subjectLabel: 'தலைப்பு',
      subjectPlaceholder: 'சுருக்கமான தலைப்பை உள்ளிடவும்',
      descriptionLabel: 'விவரம்',
      descriptionPlaceholder: 'நீங்கள் பார்த்த சிக்கல் அல்லது ஆலோசனையை விளக்கவும்...',
      attachmentsLabel: 'திரைப்படம் / படம் (அதிகபட்சம் 3)',
      addScreenshotBtn: 'படம் சேர்',
      removeAttachment: 'நீக்கு',
      deviceInfoToggle: 'சாதன சுருக்கத்தைச் சேர்',
      deviceInfoSub: 'பயன்பாட்டு பதிப்பு மற்றும் இயங்குதளத் தகவலை இணைக்கும்',
      saveDraftBtn: 'வரைவாகச் சேமி',
      saveLocalRecordBtn: 'உள்ளூர் கருத்தாகச் சேமி',
      clearDraftBtn: 'வரைவை அழி',
      viewHistoryBtn: 'சேமித்த பதிவுகள்',
      draftSavedToast: 'வரைவு சாதனத்தில் சேமிக்கப்பட்டது.',
      localSavedToast: 'கருத்து உள்ளூர் வரலாற்றில் சேமிக்கப்பட்டது.',
      validationSubjectRequired: 'தயவுசெய்து தலைப்பை உள்ளிடவும்.',
      validationDescriptionRequired: 'தயவுசெய்து விவரத்தை உள்ளிடவும்.',
      historyTitle: 'உள்ளூர் கருத்து வரலாறு',
      historySubtitle: 'சாதனத்தில் சேமிக்கப்பட்ட வரைவுகள் & பதிவுகள்',
      historyEmptyTitle: 'சேமித்த கருத்துகள் இல்லை',
      historyEmptyBody: 'நீங்கள் சேமிக்கும் கருத்து பதிவுகள் இங்கே காட்டப்படும்.',
      statusSavedLocally: 'உள்ளூரில் சேமிக்கப்பட்டது',
      detailsTitle: 'கருத்து விவரம்',
      detailsSubtitle: 'உள்ளூரில் சேமிக்கப்பட்ட கருத்துப் பதிவு',
      deleteRecordBtn: 'உள்ளூர் பதிவை நீக்கு',
    },
    about: {
      title: 'KrishiGuard பற்றி',
      subtitle: 'விவசாயிகள் மற்றும் பால் பண்ணையாளர்களுக்கான ஸ்மார்ட் துணை',
      versionLabel: 'பதிப்பு',
      platformLabel: 'தளம்',
      missionTitle: 'எங்கள் நோக்கம்',
      missionBody: 'தமிழ்நாடு விவசாயிகள் மற்றும் பால் பண்ணையாளர்களுக்கு நம்பகமான, ஆஃப்லைன்-முதல் பயிர் பராமரிப்பு, கால்நடை வழிகாட்டுதல் மற்றும் சந்தை விலைத் தகவல்களை வழங்குவதே KrishiGuard இன் நோக்கமாகும்.',
      exploreSection: 'பயன்பாட்டு விவரங்கள்',
      ourTeamTitle: 'எங்கள் குழு & திட்டம்',
      ourTeamDesc: 'திட்ட நோக்கம் மற்றும் ஒத்துழைப்பு விவரங்கள்',
      appFeaturesTitle: 'முக்கிய அம்சங்கள்',
      appFeaturesDesc: 'பயிர், கால்நடை, சந்தை மற்றும் ஆஃப்லைன் திறன்கள்',
      whatsNewTitle: 'புதிய அம்சங்கள்',
      whatsNewDesc: 'சமீபத்திய தொகுதி மேம்பாடுகள்',
      licensesTitle: 'திறந்த மூல உரிமங்கள்',
      licensesDesc: 'பயன்படுத்தப்படும் நூலகங்கள் மற்றும் உரிமங்கள்',
      contactTitle: 'உதவி & தொடர்பு',
      contactDesc: 'உதவி மையம், கருத்து மற்றும் தொடர்பு நிலை',
      shareAppBtn: 'KrishiGuard தகவலைப் பகிர்',
      shareMessagePrefix: 'KrishiGuard - விவசாயிகள் மற்றும் பால் பண்ணையாளர்களுக்கான ஸ்மார்ட் துணை',
      teamNoticeTitle: 'குழு விவரம் நிலுவையில் உள்ளது',
      teamNoticeBody: 'பங்களிப்பாளர் பெயர்கள் மற்றும் அதிகாரப்பூர்வ குழுப் பட்டியல் திட்ட உரிமையாளரால் சேர்க்கப்படும்.',
      licensesNoticeTitle: 'சரிபார்க்கப்பட்ட தொகுப்பு உரிமங்கள்',
      licensesNoticeBody: 'கீழே உள்ள பட்டியல் mobile app/package.json கோப்பிலிருந்து எடுக்கப்பட்ட உண்மையான நூலகங்களைக் காட்டுகிறது.',
      contactNoticeTitle: 'தொடர்பு நிலை',
      contactNoticeBody: 'தற்போதைக்கு ஆஃப்லைன் உதவி மையம் மற்றும் உள்ளூர் கருத்து வரைவைப் பயன்படுத்தலாம்.',
    },
    tools: {
      dashboardTitle: 'வேளாண் கருவிகள்',
      dashboardSubtitle: 'சிறந்த முடிவுகள். ஆரோக்கியமான பயிர்கள்.',
      searchPlaceholder: 'கருவிகள், உரம், நோய், பாசனம் தேடுக...',
      noSearchTitle: 'பொருந்தும் கருவிகள் இல்லை',
      noSearchBody: 'வேறு முக்கியச் சொல்லை முயற்சிக்கவும் அல்லது தேடலை அழிக்கவும்.',
      clearSearch: 'தேடலை அழி',
      featuredTitle: 'பயிர் நோய் கணிப்பு & ஆலோசனை',
      featuredDesc: 'பயிர் படத்தைப் பதிவேற்றி சாத்தியமான நோய்கள் மற்றும் மீட்பு வழிகாட்டலைப் பாருங்கள்.',
      featuredCta: 'இப்போது பரிசோதிக்கவும்',
      savedAdvisoriesBtn: 'சேமித்த ஆலோசனைகள்',
      predictionHistoryBtn: 'பரிசோதனை வரலாறு',
      backendPendingTitle: 'AI சேவை இன்னும் இணைக்கப்படவில்லை',
      backendPendingBody: 'இந்த முன்மாதிரி UI தயாராக உள்ளது; AI கணிப்பு மற்றும் பரிந்துரைகள் பின்புல இணைப்பில் செயல்படும்.',
      calculateBtn: 'கணக்கிடு',
      resetBtn: 'மீட்டமை',
      saveAdvisoryBtn: 'உள்ளூரில் சேமி',
      savedToast: 'சேமித்த ஆலோசனைகளில் சேர்க்கப்பட்டது.',
      cameraBtn: 'கேமரா',
      galleryBtn: 'படத்தொகுப்பு',
      replaceBtn: 'மாற்று',
      removeBtn: 'நீக்கு',
    },
    myFarm: {
      title: 'என் பண்ணை',
      subtitle: 'உங்கள் பண்ணைகள், பயிர்கள் மற்றும் நிலத்தை நிர்வகிக்கவும்',
      activeBadge: 'செயலில்',
      addFarmButton: 'பண்ணை சேர்',
      emptyTitle: 'பண்ணைகள் இன்னும் பதிவு செய்யப்படவில்லை',
      emptySubtitle: 'நிலப் பரப்பு மற்றும் பயிர் விவரங்களைப் பார்க்க உங்கள் முதல் பண்ணையைச் சேர்க்கவும்.',
      addFirstFarmButton: 'முதல் பண்ணையைச் சேர்க்கவும்',
      offlineNotice: 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். பண்ணை விவரங்களைப் பெற இணையத்துடன் இணையவும்.',
      retryButton: 'மீண்டும் முயற்சி',
      totalLandLabel: 'மொத்த நிலம்',
      cultivatedLandLabel: 'சாகுபடி நிலம்',
      availableLandLabel: 'மீதமுள்ள நிலம்',
      cropCyclesLabel: 'முடிந்த பயிர் சுழற்சிகள்',
      notRecorded: 'பதிவு இல்லை',
      unavailable: 'கிடைக்கவில்லை',
      unitAcres: 'ஏக்கர்',
      unitCents: 'சென்ட்',
      unitHectares: 'ஹெக்டேர்',
      locationNotAdded: 'இடம் சேர்க்கப்படவில்லை',
      manageFarmsLink: 'அனைத்து பண்ணைகள்',
    },
    myFarms: {
      title: 'என் பண்ணைகள்',
      subtitle: 'உங்கள் விவசாய நிலங்களை நிர்வகிக்கவும்',
      addFarm: 'பண்ணை சேர்',
      totalFarmsLabel: 'மொத்த பண்ணைகள்',
      totalLandLabel: 'மொத்த நிலம்',
      incompleteTotalNote: 'சில பண்ணைகளில் பரப்பளவு பதிவு இல்லை',
      viewFarm: 'பண்ணையைப் பார்',
      switchFarm: 'பண்ணையை மாற்று',
      activeFarmBadge: 'செயலில் உள்ள பண்ணை',
      editDetails: 'விவரங்களைத் திருத்து',
      menuTitle: 'பண்ணை விருப்பங்கள்',
      setDefaultUpcoming: 'முதன்மைப் பண்ணையாக அமை (விரைவில்)',
      changeCoverUpcoming: 'பண்ணைப் படத்தை மாற்று (விரைவில்)',
      archiveUpcoming: 'பண்ணையைக் காப்பகப்படுத்து (விரைவில்)',
      upcomingNote: 'இந்த வசதிகள் அடுத்த கட்டத்தில் இணைக்கப்படும்.',
      cachedBanner: 'ஆஃப்லைன் — சேமிக்கப்பட்ட பண்ணை விவரங்கள் காட்டப்படுகின்றன.',
      apiErrorNotice: 'பண்ணைகளைப் புதுப்பிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      ownershipOwn: 'சொந்த நிலம்',
      ownershipLeased: 'குத்தகை நிலம்',
      ownershipOwnLeased: 'சொந்தம் & குத்தகை',
      ownershipPlanning: 'விவசாயம் திட்டமிடல்',
      ownershipNotSet: 'உரிமைப் பதிவு இல்லை',
      areaNotRecorded: 'பரப்பளவு பதிவு இல்லை',
      defaultFarmBadge: 'முதன்மைப் பண்ணை',
      setDefaultAction: 'முதன்மைப் பண்ணையாக அமை',
      defaultUpdatedToast: 'முதன்மைப் பண்ணை புதுப்பிக்கப்பட்டது.',
      defaultOfflineError: 'முதன்மைப் பண்ணையை மாற்ற இணைய இணைப்பு தேவை.',
      archiveAction: 'பண்ணையைக் காப்பகப்படுத்து',
      archiveConfirmTitle: 'பண்ணையைக் காப்பகப்படுத்தவா?',
      archiveConfirmMessage: 'வரலாற்றுப் பதிவுகள் அனைத்தும் பாதுகாக்கப்படும். பின்னர் எப்போது வேண்டுமானாலும் மீட்டெடுக்கலாம்.',
      archiveActiveCultivationError: 'செயலில் உள்ள பயிர்கள் இருக்கும்போது பண்ணையைக் காப்பகப்படுத்த முடியாது.',
      archiveSuccessToast: 'பண்ணை காப்பகப்படுத்தப்பட்டது.',
      archiveOfflineError: 'பண்ணையைக் காப்பகப்படுத்த இணைய இணைப்பு தேவை.',
      archivedFarmsSection: 'காப்பகப்படுத்தப்பட்ட பண்ணைகள்',
      restoreAction: 'மீட்டெடு',
      restoreSuccessToast: 'பண்ணை மீண்டும் செயலுக்குக் கொண்டுவரப்பட்டது.',
      noArchivedFarms: 'காப்பகப்படுத்தப்பட்ட பண்ணைகள் இல்லை.',
      coverPhotoAction: 'பண்ணைப் படத்தை மாற்று',
      coverPhotoTitle: 'பண்ணை முகப்புப் படம்',
      coverTakePhoto: 'புகைப்படம் எடு',
      coverChooseGallery: 'கேலரியிலிருந்து தேர்ந்தெடு',
      coverRemovePhoto: 'படத்தை நீக்கு',
      coverRemoveConfirmTitle: 'பண்ணைப் படத்தை நீக்கவா?',
      coverRemoveConfirmMessage: 'உங்கள் பண்ணைப் படம் நீக்கப்பட்டு, இயல்புநிலை விவசாயப் படம் காட்டப்படும்.',
      coverSaveButton: 'படத்தைச் சேமி',
      coverUploadError: 'படத்தைப் பதிவேற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    },
    addFarm: {
      title: 'புதிய பண்ணை சேர்',
      reviewTitle: 'பண்ணை விவரங்களைச் சரிபார்க்கவும்',
      reviewSubtitle: 'சேமிப்பதற்கு முன் உங்கள் புதிய பண்ணை விவரங்களைச் சரிபார்க்கவும்.',
      reviewStepLabel: 'சரிபார்ப்பு & சேமிப்பு',
      editSection: 'திருத்து',
      saveFarmButton: 'பண்ணையைச் சேமி',
      savingFarm: 'பண்ணை சேமிக்கப்படுகிறது…',
      setAsActiveLabel: 'செயலில் உள்ள பண்ணையாக அமைக்கவும்',
      saveAndExit: 'சேமித்து வெளியேறு',
      discardDraft: 'வரைவை நீக்கு',
      discardConfirmTitle: 'பண்ணை வரைவை நீக்கவா?',
      discardConfirmMessage: 'நிரப்பப்பட்ட புதிய பண்ணை விவரங்கள் நீக்கப்படும்.',
      resumeBannerTitle: 'முடிக்கப்படாத பண்ணைப் பதிவு உள்ளது',
      resumeButton: 'தொடர்க',
      startFreshButton: 'புதிதாகத் தொடங்கு',
      notAdded: 'சேர்க்கப்படவில்லை',
      farmNameRequiredError: 'தொடர, பண்ணையின் பெயரை உள்ளிடவும்.',
      locationRequiredToSave: 'பண்ணையைச் சேமிக்க, பண்ணை இருப்பிடத்தைச் சேர்க்கவும்.',
      offlineSaveError: 'இணைய இணைப்பு இல்லை. உங்கள் வரைவு பாதுகாப்பாக உள்ளது — இணையம் கிடைத்ததும் மீண்டும் சேமிக்கவும்.',
      saveError: 'பண்ணையைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      successToast: 'பண்ணை வெற்றிகரமாகச் சேர்க்கப்பட்டது.',
      sectionFarmLocation: 'பண்ணை பெயர் & இடம்',
      sectionLandDetails: 'நில அளவு & உரிமை',
      sectionFarmingMethod: 'விவசாய முறை',
      sectionCultivationPattern: 'சாகுபடி முறை',
      sectionWaterSources: 'நீர் ஆதாரங்கள்',
      sectionIrrigation: 'பாசன முறை',
      sectionCrops: 'விரும்பும் பயிர்கள்',
      sectionLivestock: 'கால்நடை விவரங்கள்',
    },
    editFarm: {
      title: 'பண்ணை விவரங்களைத் திருத்து',
      subtitle: 'பதிவுசெய்யப்பட்ட பண்ணைத் தகவல்களைப் பார்த்துப் புதுப்பிக்கவும்.',
      saveChanges: 'மாற்றங்களைச் சேமி',
      savingChanges: 'சேமிக்கப்படுகிறது…',
      applyChanges: 'மாற்றங்களைப் பயன்படுத்து',
      unsavedTitle: 'சேமிக்கப்படாத மாற்றங்கள்',
      unsavedMessage: 'இந்தப் பண்ணையில் சேமிக்கப்படாத மாற்றங்கள் உள்ளன.',
      continueEditing: 'தொடர்ந்து திருத்து',
      saveDraftExit: 'வரைவைச் சேமித்து வெளியேறு',
      discardChanges: 'மாற்றங்களை நிராகரி',
      successToast: 'பண்ணை விவரங்கள் வெற்றிகரமாகப் புதுப்பிக்கப்பட்டன.',
      networkRequired: 'பண்ணை மாற்றங்களைச் சேமிக்க இணைய இணைப்பு தேவை. உங்கள் வரைவு உள்ளூரில் சேமிக்கப்பட்டுள்ளது.',
      editConflict: 'சில பண்ணை விவரங்கள் மாறியுள்ளன. சேமிப்பதற்கு முன் புதிய தகவலைப் பார்க்கவும்.',
      allocationConflict: 'தற்போது பயன்பாட்டில் உள்ள நிலத்தை விட பண்ணை பரப்பளவு குறைவாக இருக்க முடியாது.',
      archivedConflict: 'காப்பகப்படுத்தப்பட்ட பண்ணையைத் திருத்துவதற்கு முன் மீட்டெடுக்கவும்.',
      offlineSaved: 'மாற்றங்கள் இந்தச் சாதனத்தில் சேமிக்கப்பட்டன. இணையம் இணைந்ததும் ஒத்திசைக்கப்படும்.',
      conflictReviewTitle: 'முரண்பட்ட மாற்றங்களைத் தேர்ந்தெடுக்கவும்',
      keepMine: 'என் மாற்றம்',
      useLatest: 'புதிய சர்வர் மதிப்பு',
      mergedNotice: 'சர்வரில் வந்த மற்ற மாற்றங்கள் இணைக்கப்பட்டன. உங்கள் திருத்தங்கள் பாதுகாக்கப்பட்டுள்ளன.',
      reloadFarm: 'புதிய விவரங்களை ஏற்று',
      saveError: 'மாற்றங்களைச் சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
      noChanges: 'சேமிக்க புதிய மாற்றங்கள் எதுவும் இல்லை.',
      resumeDraftBanner: 'இந்தப் பண்ணைக்குச் சேமிக்கப்படாத திருத்த வரைவு உள்ளது.',
    },
    plots: {
      sectionTitle: 'என் நிலப் பிரிவுகள்',
      viewAll: 'அனைத்தையும் பார்',
      viewMap: 'வரைபடம்',
      addPlot: 'பிரிவு சேர்',
      editPlot: 'பிரிவைத் திருத்து',
      title: 'நிலப் பிரிவுகள்',
      subtitle: 'உங்கள் பண்ணையின் இயற்பியல் பிரிவுகள் மற்றும் எல்லைகளை நிர்வகிக்கவும்.',
      activeTab: 'செயலில் உள்ளவை',
      archivedTab: 'காப்பகப்படுத்தப்பட்டவை',
      allocatedLabel: 'ஒதுக்கப்பட்டது',
      availableLabel: 'மீதமுள்ள நிலம்',
      farmAreaMissing: 'பிரிவுகளைச் சேர்க்க முதலில் பண்ணை பரப்பளவைப் பதிவு செய்யவும்.',
      emptyTitle: 'இன்னும் பிரிவுகள் இல்லை',
      emptySubtitle: 'பயிர் சுழற்சி மற்றும் மண் வரலாற்றைக் கண்காணிக்க உங்கள் முதல் பிரிவைச் சேர்க்கவும்.',
      emptyArchivedTitle: 'காப்பகப்படுத்தப்பட்ட பிரிவுகள் இல்லை',
      emptyArchivedSubtitle: 'காப்பகப்படுத்தப்பட்ட பிரிவுகள் இங்கே தோன்றும்.',
      boundaryTagged: 'எல்லை குறிக்கப்பட்டது',
      noBoundary: 'எல்லை இல்லை',
      soilLabel: 'மண் வகை',
      irrigationLabel: 'நீர்ப்பாசனம்',
      notesLabel: 'குறிப்புகள்',
      nameLabel: 'பிரிவு பெயர்',
      namePlaceholder: 'எ.கா. வடக்குத் தோட்டம், பிரிவு A',
      areaLabel: 'பிரிவு பரப்பளவு',
      areaPlaceholder: 'பரப்பளவை உள்ளிடவும்',
      unitLabel: 'அலகு',
      soilPlaceholder: 'எ.கா. செம்மண், கரிசல் மண்',
      irrigationMethodLabel: 'நீர்ப்பாசன முறை',
      irrigationSourceLabel: 'நீர் ஆதாரம்',
      irrigationSourcePlaceholder: 'எ.கா. ஆழ்துளைக் கிணறு, கால்வாய்',
      notesPlaceholder: 'நிலத்தின் சிறப்புக் குறிப்புகள்...',
      boundaryTitle: 'வரைபட எல்லை (விருப்பத்தேர்வு)',
      drawBoundary: 'வரைபடத்தில் எல்லையைக் குறி',
      editBoundary: 'எல்லையைத் திருத்து',
      clearBoundary: 'எல்லையை நீக்கு',
      boundaryPointsCount: 'புள்ளிகள் குறிக்கப்பட்டன',
      savePlot: 'பிரிவைச் சேமி',
      savingPlot: 'சேமிக்கப்படுகிறது…',
      archivePlot: 'காப்பகப்படுத்து',
      restorePlot: 'மீட்டெடு',
      archiveConfirmTitle: 'இந்தப் பிரிவைக் காப்பகப்படுத்தவா?',
      archiveConfirmMessage: 'பழைய பதிவுகள் பாதுகாக்கப்படும். பின்னர் எப்போது வேண்டுமானாலும் மீட்டெடுக்கலாம்.',
      archiveSuccess: 'பிரிவு காப்பகப்படுத்தப்பட்டது.',
      restoreSuccess: 'பிரிவு மீட்டெடுக்கப்பட்டது.',
      saveSuccess: 'பிரிவு விவரங்கள் சேமிக்கப்பட்டன.',
      exceedsFarmAreaError: 'பிரிவுகளின் மொத்த பரப்பளவு பண்ணையின் மொத்த நிலத்தை விட அதிகமாக இருக்க முடியாது.',
      editConflictError: 'இந்தப் பிரிவு வேறொரு இடத்தில் மாற்றப்பட்டுள்ளது. புதிய விவரங்களை ஏற்றவும்.',
      reloadLatest: 'புதிய விவரங்களை ஏற்று',
      nameRequiredError: 'பிரிவு பெயரை உள்ளிடவும்.',
      invalidAreaError: 'சரியான பரப்பளவை உள்ளிடவும் (குறைந்தது 0.01).',
      mapTitle: 'பண்ணை & பிரிவு வரைபடம்',
      mapSubtitle: 'பிரிவு எல்லையைக் குறிக்க வரைபடத்தில் தட்டவும்.',
      tapToDrawHint: 'மூலைப் புள்ளிகளைச் சேர்க்க வரைபடத்தில் தட்டவும் (குறைந்தது 3).',
      undoPoint: 'கடைசி புள்ளி நீக்கு',
      confirmBoundary: 'எல்லையை உறுதி செய்',
      needThreePoints: 'எல்லையை உருவாக்க குறைந்தது 3 புள்ளிகளைக் குறிக்கவும்.',
    },
  },
  en: {
    common: {
      back: 'Back',
      continue: 'Continue',
      selected: 'Selected',
    },
    languageScreen: {
      headingTamil: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
      headingEnglish: 'Choose your language',
      tamilLabel: 'தமிழ்',
      englishLabel: 'English',
      tamilGlyph: 'அ',
      englishGlyph: 'Aa',
      tamilA11yLabel: 'Tamil language',
      englishA11yLabel: 'English language',
      continueA11yHint: 'Saves your selected language and continues to sign in',
      backA11yLabel: 'Go back to welcome screen',
      saveErrorMessage: 'Could not save your language preference. You can still continue.',
    },
    auth: {
      heading: 'Welcome back!',
      subheading: 'Sign in to your farm.',
      emailLabel: 'Email',
      emailPlaceholder: 'you@example.com',
      emailHint: 'Sign in with your registered email address',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Enter your password',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      forgotPassword: 'Forgot password?',
      signInButton: 'Sign in',
      signingInHint: 'Signs you into your KrishiGuard farm account',
      orDivider: 'or',
      googleButton: 'Continue with Google',
      newToApp: 'New to KrishiGuard?',
      createAccount: 'Create account',
      backToLanguage: 'Back to language selection',
      errors: {
        missing_fields: 'Please fill in all required fields.',
        invalid_email: 'Please enter a valid email address.',
        invalid_credentials: 'Your email or password is incorrect.',
        password_too_short: 'Password must be at least 15 characters long.',
        password_mismatch: 'Passwords do not match.',
        invalid_phone: 'Please enter a valid 10-digit Indian mobile number.',
        user_exists: 'An account with this email already exists. Please sign in.',
        user_not_found: 'No account found with this email address.',
        device_offline: 'Your device appears to be offline. Check Wi-Fi or mobile data and try again.',
        backend_unreachable: 'Unable to connect to the server. Please try again.',
        invalid_api_config: 'Server address is not configured for this device.',
        invalid_server_response: 'Received an unexpected response from the server. Please try again.',
        network_error: 'Unable to connect to the server. Please try again.',
        timeout: 'The server is taking too long to respond. Please try again.',
        server_error: 'Could not save right now. Please try again shortly.',
        session_expired: 'Your session has expired. Please sign in again.',
        oauth_not_configured: 'Google sign-in is not yet configured for mobile. Please use email and password.',
        oauth_cancelled: 'Google sign-in was cancelled.',
        oauth_needs_registration: 'Please add your mobile number to finish connecting your Google account.',
        password_recovery_unavailable: 'Password recovery is not yet available in this version.',
        unknown: 'Unable to complete this request right now. Please try again.',
      },
    },
    register: {
      heading: 'Create Your Account',
      subheading: 'Join KrishiGuard and start your smarter farming journey.',
      googleHeading: 'Complete Your Account',
      googleSubheading: 'Add your mobile number to finish connecting your Google account.',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'Enter your full name',
      emailLabel: 'Email Address',
      emailPlaceholder: 'Enter your email address',
      phoneLabel: 'Mobile Number',
      phonePlaceholder: 'Enter your mobile number',
      phonePrefix: '+91',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Create a password',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter your password',
      submitButton: 'Create Account',
      googleCompleteButton: 'Complete Registration',
      orDivider: 'or',
      googleButton: 'Continue with Google',
      alreadyHaveAccount: 'Already have an account?',
      signInLink: 'Sign In',
      backToSignIn: 'Back to Sign In',
      submitHint: 'Creates your new KrishiGuard farming account',
    },
    onboarding: {
      stepLabel: 'Step {{step}} of {{total}}',
      personalDetailsTitle: 'Personal Details',
      personalDetailsSubtitle: "Let's create your basic farmer profile to personalize your experience.",
      profilePhotoLabel: 'Profile Photo',
      optionalTag: '(Optional)',
      profilePhotoHint: 'Add a photo to personalize your account.',
      photoUnavailableNotice: 'Photo picker requires a native module not yet included in this build. You can skip this optional step for now.',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'Enter your full name',
      emailLabel: 'Email Address',
      emailReadOnlyHint: 'Your account email cannot be changed here',
      mobileLabel: 'Mobile Number',
      preferredNameLabel: 'Preferred Name',
      preferredNamePlaceholder: 'How should we call you?',
      continueButton: 'Continue',
      continueHint: 'Saves your personal details and continues to step 2',
      retryButton: 'Retry',
      backLabel: 'Back',
      farmingExperiencePlaceholderTitle: 'Farming Experience',
      farmingExperiencePlaceholderSubtitle: 'Step 1 (Personal Details) saved. Step 2 (Farming Experience) will be built in the next approved phase.',
      farmingExperienceTitle: 'Farming Experience',
      farmingExperienceQuestion: 'How long have you been farming?',
      expNewTitle: 'New to Farming',
      expNewDesc: 'Just getting started',
      expBeginnerTitle: 'Less than 5 years',
      expBeginnerDesc: 'Learning and growing',
      expExperiencedTitle: '5–10 years',
      expExperiencedDesc: 'Experienced farmer',
      expSeniorTitle: 'More than 10 years',
      expSeniorDesc: 'Highly experienced farmer',
      farmLocationPlaceholderTitle: 'Farm Location',
      farmLocationPlaceholderSubtitle: 'Step 2 (Farming Experience) saved. Step 3 (Farm Location) will be implemented in the next approved phase.',
      farmLocationTitle: 'Where is your farm?',
      farmLocationSubtitle: 'Add your farm location to receive personalized weather, crop guidance and farming insights.',
      farmNameLabel: 'Farm Name (Optional)',
      farmNamePlaceholder: 'e.g. Home Farm',
      gpsCardTitle: 'Use Current Location',
      gpsCardDesc: 'Use GPS if you are currently at your farm.',
      mapCardTitle: 'Locate on Map',
      mapCardDesc: 'Find and select your farm using satellite maps.',
      manualCardTitle: 'Select District & Village',
      manualCardDesc: 'Choose your District, Taluk and Village.',
      multiFarmTitle: 'Have more than one farm?',
      multiFarmDesc: 'You can add additional farms later in My Farm.',
      skipAndAddLater: 'Skip & Add Later',
      selectedLocationHeading: 'Selected Farm Location',
      editLocation: 'Change',
      clearLocation: 'Clear',
      locationRequiredError: 'Please choose a farm location to continue, or tap Skip & Add Later.',
      gpsConfirmTitle: 'Confirm Farm Location',
      gpsConfirmQuestion: 'Are you currently at your agricultural land?',
      gpsConfirmYes: 'Yes, I am at my farm',
      gpsConfirmNoUseMap: 'No, pick on map instead',
      gpsLocating: 'Getting your GPS coordinates…',
      gpsAccuracyLabel: 'Accuracy',
      gpsPoorAccuracyWarning: 'GPS signal accuracy is low. We recommend verifying your exact plot on the map.',
      gpsPermissionDenied: 'Location permission was denied. You can use the map or select District & Village instead.',
      gpsPermissionBlocked: 'Location permission is blocked in device settings. Enable it in Settings or choose another method.',
      gpsServicesDisabled: 'Device GPS / Location services are turned off. Enable GPS or select your farm manually.',
      gpsTimeout: 'GPS took too long to respond. Try in an open area or use the map/manual selector.',
      gpsUnavailable: 'Could not read current GPS coordinates. Please use the map or District & Village selector.',
      manualModalTitle: 'District, Taluk & Village',
      selectDistrict: 'District',
      selectTaluk: 'Taluk',
      selectVillage: 'Village',
      searchDistrictPlaceholder: 'Search district…',
      searchTalukPlaceholder: 'Search taluk…',
      searchVillagePlaceholder: 'Search village…',
      unlistedVillageOption: 'My village is not listed',
      unlistedVillagePlaceholder: 'Enter your village / locality name',
      confirmLocation: 'Confirm Location',
      resetSelection: 'Reset',
      mapSearchPlaceholder: 'Search village, town or district…',
      mapHintMovePin: 'Move the map so the pin rests on your farm, then confirm',
      mapConfirmFarmLocation: 'Confirm Farm Location',
      mapLayerHybrid: 'Hybrid',
      mapLayerSatellite: 'Satellite',
      mapLayerStreets: 'Streets',
      mapUnavailableTitle: 'Interactive Map Unavailable Here',
      mapUnavailableDesc: 'The native MapLibre satellite map requires an Android Development Build. Please use GPS or District → Taluk → Village selection here.',
      landDetailsPlaceholderTitle: 'Land Details',
      landDetailsPlaceholderSubtitle: 'Step 3 (Farm Location) recorded. Step 4 (Land Details) will be built in the next approved phase.',
      landDetailsEyebrow: 'LAND DETAILS',
      landDetailsTitle: 'Tell us about your land',
      selectedFarmLabel: 'Selected Farm',
      locationNotAddedYet: 'Location Not Added Yet',
      editLocationShort: 'Edit',
      totalLandAreaLabel: 'Total Land Area',
      areaEquivalentLabel: 'Area Equivalent',
      unitAcres: 'Acres',
      unitCents: 'Cents',
      unitHectares: 'Hectares',
      areaPlaceholder: '0.00',
      landOwnershipLabel: 'Land Ownership',
      landOwnershipHint: 'Select the option that best describes your land',
      ownershipOwn: 'Own Land',
      ownershipLeased: 'Leased Land',
      ownershipOwnAndLeased: 'Own & Leased',
      ownershipPlanning: 'Planning to Farm',
      landDetailsValidationError: 'Please enter your land area and ownership to continue, or tap Skip & Add Later.',
      landDetailsInvalidAreaError: 'Please enter a valid positive land area.',
      farmingPreferencesPlaceholderTitle: 'Farming Preferences',
      farmingPreferencesPlaceholderSubtitle: 'Step 4 (Land Details) saved. Step 5 (Farming Preferences) will be implemented in the next approved phase.',
      fpEyebrow: 'FARMING PREFERENCES',
      fpTitle: 'Your farming approach',
      locationAddedStatus: 'Location Added',
      fpMethodTitle: 'Farming Method',
      fpMethodSubtitle: 'Choose your primary farming method.',
      fpMethodOrganic: 'Organic Farming',
      fpMethodNatural: 'Natural Farming',
      fpMethodConventional: 'Conventional Farming',
      fpMethodIntegrated: 'Integrated Approach',
      fpNotDecidedYet: 'Not Decided Yet',
      fpPatternTitle: 'Cultivation Pattern',
      fpPatternSubtitle: 'You can select more than one.',
      fpPatternSingle: 'Single Crop',
      fpPatternMultiple: 'Multiple Crop Plots',
      fpPatternIntercropping: 'Intercropping',
      fpPatternMixed: 'Mixed Cropping',
      fpValidationError: 'Please select an option in both Farming Method and Cultivation Pattern, or tap Skip & Add Later.',
      waterResourcesPlaceholderTitle: 'Water & Resources',
      waterResourcesPlaceholderSubtitle: 'Step 5 (Farming Preferences) saved. Step 6 (Water & Resources) will be implemented in the next approved phase.',
      wrEyebrow: 'WATER & RESOURCES',
      wrTitle: 'Tell us about your water resources',
      wrSourceTitle: 'Water Source',
      wrSourceSubtitle: 'Select all the water sources available to your farm.',
      wrSourceOpenWell: 'Open Well',
      wrSourceBorewell: 'Borewell',
      wrSourceCanal: 'Canal',
      wrSourceRainfed: 'Rainfed',
      wrSourceLakeTank: 'Lake / Tank',
      wrSourceOther: 'Other Sources',
      wrOtherSourcePlaceholder: 'Describe other water source (optional)',
      wrNotSureYet: 'Not Sure Yet',
      wrIrrigationTitle: 'Irrigation Method',
      wrIrrigationSubtitle: 'Select the irrigation methods you use.',
      wrIrrigationDrip: 'Drip Irrigation',
      wrIrrigationSprinkler: 'Sprinkler Irrigation',
      wrIrrigationSurface: 'Surface Irrigation',
      wrIrrigationRainDependent: 'Rain Dependent',
      wrAvailabilityTitle: 'Water Availability',
      wrAvailabilityYearRound: 'Available throughout the year',
      wrAvailabilitySeasonal: 'Seasonal availability',
      wrAvailabilityLimited: 'Limited water availability',
      wrAvailabilityUnknown: 'Not sure yet',
      wrValidationError: 'Please select an option in all three sections to continue, or tap Skip & Add Later.',
      wrMultipleSelectionBadge: 'Multiple Selection',
      wrSingleSelectionBadge: 'Single Selection',
      cropPreferencesPlaceholderTitle: 'Crop Preferences',
      cropPreferencesPlaceholderSubtitle: 'Step 6 (Water & Resources) saved. Step 7 (Crop Preferences) will be implemented in the next approved phase.',
      cpEyebrow: 'CROP PREFERENCES',
      cpTitle: 'Your crop preferences',
      cpSubtitle: 'Choose the crops you are interested in growing.',
      cpIntentTitle: 'What are you planning for this farm?',
      cpIntentGrowing: 'Currently Growing Crops',
      cpIntentPlanning: 'Planning to Grow',
      cpIntentEmpty: 'Land Currently Empty',
      cpNeedSuggestions: 'I need crop suggestions',
      cpNeedSuggestionsDesc: 'Receive personalized crop ideas suited to your farm.',
      cpSearchPlaceholder: 'Search crops...',
      cpCatAll: 'All Crops',
      cpCatVegetables: 'Vegetables',
      cpCatSpices: 'Spices',
      cpCatCereals: 'Cereals',
      cpCatMillets: 'Millets',
      cpCatOilseeds: 'Oilseeds',
      cpCatCashCrops: 'Cash Crops',
      cpEmptySearch: 'No crops match your search.',
      cpSelectedCountSingular: '1 crop selected',
      cpSelectedCountPlural: 'crops selected',
      cpChooseTitle: 'Choose your preferred crops',
      cpViewAllCrops: 'View All Crops',
      cpShowLessCrops: 'Show Less',
      cpValidationError: 'Please select at least one crop or choose "I need crop suggestions" to continue, or tap Skip & Add Later.',
      livestockPlaceholderTitle: 'Livestock Details',
      livestockPlaceholderSubtitle: 'Step 7 (Crop Preferences) saved. Step 8 (Livestock Details — Optional) will be implemented in the next approved phase.',
    },
    registerPlaceholder: {
      badge: 'TEMPORARY DESTINATION',
      title: 'Create account',
      subtitle: 'Navigation from Sign-in is verified. The full registration flow will be built in the next phase.',
      backToSignIn: 'Back to Sign in',
    },
    homePlaceholder: {
      badge: 'AUTHENTICATED',
      welcomePrefix: 'Welcome,',
      subtitle: 'Your session is stored securely on this device. The full farm dashboard will be connected next.',
      signOut: 'Sign out',
    },
    home: {
      greetingMorning: 'Good Morning,',
      greetingAfternoon: 'Good Afternoon,',
      greetingEvening: 'Good Evening,',
      greetingSubline: "Let's take care of your farms today",
      syncAllSynced: 'All Synced',
      syncSyncing: 'Syncing…',
      syncOffline: 'Offline',
      syncPending: 'Pending Sync',
      syncFailed: 'Sync Failed',
      syncConflict: 'Conflict Requires Review',
      notificationsTitle: 'Notifications',
      notificationsEmpty: 'No new farm alerts right now.',
      farmCountSingular: '1 Farm',
      farmCountPlural: '{{count}} Farms',
      addFarmAction: 'Add Farm',
      noFarmSelected: 'No Farm Added Yet',
      noFarmPrompt: 'Add your farm location to see local weather and elevation.',
      selectFarmTitle: 'Select Active Farm',
      selectFarmSubtitle: 'Weather and elevation update for the selected farm.',
      locationAdded: 'Location Added',
      locationNotAdded: 'Location Not Added',
      weatherRainLabel: 'Rain',
      weatherRainNext24h: 'next 24h',
      weatherRainCurrent: 'current',
      weatherHumidityLabel: 'Humidity',
      weatherWindLabel: 'Wind',
      weatherElevationLabel: 'Elevation',
      weatherSourceLabel: 'Source',
      weatherUpdatedJustNow: 'Updated just now',
      weatherUpdatedMinsAgo: 'Updated {{mins}} min ago',
      weatherUpdatedHoursAgo: 'Updated {{hours}}h ago',
      weatherOfflineCacheBadge: 'Offline Cache',
      weatherStaleBadge: 'Stale Cache',
      weatherRefreshAction: 'Refresh',
      weatherNoCoordsTitle: 'Farm location not set',
      weatherNoCoordsDesc: 'Add GPS or map coordinates for this farm to load weather and elevation.',
      weatherOfflineNoCacheTitle: 'Offline — No cached weather',
      weatherOfflineNoCacheDesc: 'Connect to the internet once to cache weather for this farm.',
      weatherUnavailableTitle: 'Weather unavailable',
      weatherUnavailableDesc: 'Tap refresh to retry loading farm weather.',
      weatherLoading: 'Loading farm weather…',
      weatherConditions: {
        sunny: 'Clear Sky',
        partly_cloudy: 'Partly Cloudy',
        cloudy: 'Cloudy',
        rain: 'Rain',
        storm: 'Thunderstorm',
      },
      aiButtonA11y: 'Krishi AI Assistant',
      aiPlaceholderTitle: 'Krishi AI Assistant',
      aiPlaceholderDesc: 'Voice and text farm AI guidance will be connected in an upcoming phase.',
      aiPlaceholderClose: 'OK',
    },
    nav: {
      home: 'Home',
      myFarm: 'My Farm',
      tasks: 'Tasks',
      market: 'Market',
      livestock: 'Livestock',
      tools: 'Tools',
      moduleTitlePrefix: 'KrishiGuard',
      moduleReadyNote: 'This section will be connected in an upcoming phase.',
      toolsSyncTitle: 'Sync & Offline Weather Cache',
      toolsSyncDesc: 'Background weather refresh is scheduled every 120 minutes when online.',
      toolsAccountTitle: 'Account',
    },
    profile: {
      screenTitle: 'Profile & Settings',
      screenSubtitle: 'Manage your account, farms and app preferences.',
      farmerIdentityLabel: 'KrishiGuard Farmer',
      editProfileButton: 'Edit Profile',
      editProfileTitle: 'Edit Profile',
      editProfileNameLabel: 'Full Name',
      editProfileSave: 'Save',
      editProfileCancel: 'Cancel',
      editProfileSaved: 'Profile updated.',
      editProfileError: 'Could not update your profile right now. Please try again.',
      phoneNotAdded: 'Mobile number not added',
      expLabel: 'Farming Experience',
      memberSinceLabel: 'Member Since',
      primaryFarmLabel: 'Primary Farm',
      activeFarmLabel: 'Active Farm',
      notAvailable: 'Not available',
      expNew: 'New to Farming',
      expBeginner: 'Less than 5 Years',
      expExperienced: '5–10 Years',
      expSenior: 'More than 10 Years',
      myFarmerProfileTitle: 'My Farmer Profile',
      myFarmerProfileDesc: 'Your personal and farming information.',
      manageFarmsTitle: 'Manage Farms',
      manageFarmsDesc: 'Add, edit and switch between your farms.',
      farmPrefsTitle: 'Farm Preferences',
      farmPrefsDesc: 'Default farm, crops and field settings.',
      sectionAppPrefs: 'App Preferences',
      appLanguageTitle: 'App Language',
      notificationsTitle: 'Notifications',
      voiceAssistantTitle: 'Voice Assistant',
      unitsFormatTitle: 'Units & Format',
      sectionDataConnectivity: 'Data & Connectivity',
      syncSettingsTitle: 'Sync Settings',
      syncSettingsDesc: 'Automatic sync and background refresh',
      offlineStorageTitle: 'Offline Storage',
      offlineStorageDesc: 'Local database and cached data details',
      dataUsageTitle: 'Data Usage',
      dataUsageDesc: 'Manage internet usage and data saving preferences',
      sectionAccountSecurity: 'Account & Security',
      accountSecurityTitle: 'Account Security',
      accountSecurityDesc: 'Connected sign-in methods and verification',
      privacyDataTitle: 'Privacy & Data',
      privacyDataDesc: 'Privacy policy, terms and app permissions',
      sectionHelpSupport: 'Help & Support',
      helpCenterTitle: 'Help Center',
      helpCenterDesc: 'Guides and frequently asked questions',
      feedbackTitle: 'Feedback',
      feedbackDesc: 'Suggestions and issue reporting',
      aboutTitle: 'About KrishiGuard',
      aboutDesc: 'App information, version and credits',
      aboutVersionLabel: 'Version',
      sectionAppUpdates: 'App Updates',
      appUpdatesTitle: 'Check for Updates',
      appUpdatesChecking: 'Checking for updates...',
      appUpdatesUpToDate: 'KrishiGuard is up to date',
      appUpdatesAvailableDesc: 'A newer version is available to download',
      appUpdatesOfflineDesc: 'Offline. Connect to the internet to check for updates.',
      appUpdatesUnavailableDesc: 'Update server is currently unavailable.',
      appUpdatesCheckAction: 'Check',
      appUpdatesOtaReadyStatus: 'An over-the-air update is ready. Restart to apply.',
      updateRequiredBadge: 'Required Update',
      updateOptionalBadge: 'Update Available',
      updateOtaBadge: 'Update Ready',
      updateAvailableTitle: 'New KrishiGuard Update',
      updateRequiredTitle: 'Update Required',
      updateCurrentVersionLabel: 'Current Version',
      updateReleaseNotesLabel: 'What’s New',
      updateOtaReadyDesc: 'A lightweight performance and reliability update has been downloaded. Restart now to apply it.',
      updateNow: 'Update Now',
      updateRestartNow: 'Restart Now',
      updateRemindLater: 'Remind Me Later',
      updateRetry: 'Retry',
      updateOpenFailed: 'Unable to open the verified release link.',
      signOutButton: 'Sign Out',
      signOutConfirmTitle: 'Sign out of KrishiGuard?',
      signOutConfirmMessage: 'Your completed farm setup remains saved. You can sign in again anytime.',
      signOutConfirmAction: 'Sign Out',
      futureSettingBadge: 'Upcoming',
      futureSettingPrefix: 'These preferences will be connected in an upcoming phase:',
      languageModalTitle: 'Choose App Language',
      languageEnglish: 'English',
      languageTamil: 'தமிழ்',
      photoSheetTitle: 'Profile Photo',
      photoTakePhoto: 'Take Photo',
      photoChooseGallery: 'Choose from Gallery',
      photoRemovePhoto: 'Remove Photo',
      photoPreviewTitle: 'Preview Profile Photo',
      photoSaveButton: 'Save Photo',
      photoUploading: 'Uploading photo…',
      photoRemoving: 'Removing photo…',
      photoRemoveConfirmTitle: 'Remove profile photo?',
      photoRemoveConfirmMessage: 'Your profile photo will be removed and your initials will be displayed instead.',
      photoRemoveConfirmAction: 'Remove',
      photoPermissionDeniedTitle: 'Permission required',
      photoPermissionCameraDenied: 'Camera access is needed to take a profile photo. Please enable it in device settings.',
      photoPermissionGalleryDenied: 'Photo library access is needed to choose a profile photo. Please enable it in device settings.',
      photoOpenSettings: 'Open Settings',
      photoOfflineError: 'Internet connection is required to update your profile photo.',
      photoUploadError: 'Could not upload your photo. Your previous photo has been kept.',
      photoRemoveError: 'Could not remove your photo. Please try again.',
      photoTooLargeError: 'Selected image is too large. Please choose an image under 5 MB.',
    },
    farmPreferences: {
      title: 'Farm Preferences',
      subtitle: 'Customize your farming experience.',
      activeFarmLabel: 'Active Farm',
      defaultFarmBadge: 'Default Farm',
      noActiveFarmTitle: 'No Farm Selected',
      noActiveFarmDesc: 'Add or select a farm to configure defaults.',
      defaultFarmSelectionTitle: 'Default Farm Selection',
      defaultFarmSelectionDesc: 'Automatically selected after login.',
      selectFarmPlaceholder: 'Select a farm',
      noFarmsAvailable: 'No registered farms available',
      cropFieldDefaultsTitle: 'Crop & Field Defaults',
      preferredCropTitle: 'Preferred Crop',
      preferredCropDesc: 'Default crop for new records.',
      defaultFieldTitle: 'Default Field',
      defaultFieldDesc: 'Preselect field in crop and task forms.',
      selectFieldPlaceholder: 'Select a field',
      noFieldsForFarm: 'No registered fields for this farm',
      loadingFields: 'Loading fields…',
      farmingMethodTitle: 'Farming Method',
      farmingMethodDesc: 'Your primary farming approach.',
      irrigationMethodTitle: 'Irrigation Method',
      irrigationMethodDesc: 'Default irrigation type.',
      landMeasurementTitle: 'Land Measurement',
      landMeasurementDesc: 'Preferred land area unit.',
      farmBehaviorTitle: 'Farm Behavior',
      rememberLastActiveTitle: 'Remember Last Active Farm',
      rememberLastActiveDesc: 'Restore your previously selected farm.',
      savePreferencesButton: 'Save Preferences',
      resetToDefaultButton: 'Reset to Default',
      resetDialogTitle: 'Reset Farm Preferences?',
      resetDialogDesc: 'Restore the default preference selections.',
      resetCancel: 'Cancel',
      resetConfirm: 'Reset',
      unsavedTitle: 'Unsaved Changes',
      unsavedDesc: 'Your local draft has unsaved changes. Leave without previewing?',
      unsavedDiscard: 'Leave',
      unsavedStay: 'Stay',
      previewSavedBanner: 'Farm preferences saved.',
      offlineQueuedBanner: 'Preferences saved on this device. Sync pending.',
      loadingPreferences: 'Loading preferences…',
      loadError: 'Could not load farm preferences.',
      saveError: 'Could not save preferences. Please try again.',
      conflictError: 'Preferences were updated elsewhere. Latest values loaded.',
      unsavedKeepEditing: 'Keep Editing',
      unsavedSaveChanges: 'Save Changes',
      validationSelectFarm: 'Please select a farm before saving.',
      notSelected: 'Not selected',
      otherOption: 'Other',
      methodConventional: 'Conventional Farming',
      methodOrganic: 'Organic Farming',
      methodNatural: 'Natural Farming',
      methodIntegrated: 'Integrated Farming',
      irrDrip: 'Drip Irrigation',
      irrSprinkler: 'Sprinkler Irrigation',
      irrFlood: 'Flood Irrigation',
      irrFurrow: 'Furrow Irrigation',
      irrRainfed: 'Rainfed',
      unitAcre: 'Acre',
      unitCent: 'Cent',
      unitHectare: 'Hectare',
      unitSqFt: 'Square Feet',
      unitSqM: 'Square Metre',
    },
    notificationSettings: {
      title: 'Notifications',
      subtitle: 'Manage your farming alerts and reminders',
      enableNotificationsTitle: 'Enable Notifications',
      enableNotificationsDesc: 'Stay informed about your farm, livestock and market updates.',
      alertCategoriesTitle: 'Alert Categories',
      catCropDiseaseTitle: 'Crop & Disease Alerts',
      catCropDiseaseDesc: 'Crop health, pest and disease warnings',
      catWeatherTitle: 'Weather Alerts',
      catWeatherDesc: 'Rainfall, temperature and severe weather updates',
      catTasksTitle: 'Task Reminders',
      catTasksDesc: 'Upcoming and overdue farming tasks',
      catIrrigationTitle: 'Irrigation Reminders',
      catIrrigationDesc: 'Watering schedules and irrigation alerts',
      catLivestockTitle: 'Livestock Alerts',
      catLivestockDesc: 'Health, vaccination and breeding reminders',
      catFeedInventoryTitle: 'Feed Inventory Alerts',
      catFeedInventoryDesc: 'Low stock and replenishment reminders',
      catDairyFinanceTitle: 'Dairy Finance Alerts',
      catDairyFinanceDesc: 'Outstanding payments and financial reminders',
      catMarketTitle: 'Market Updates',
      catMarketDesc: 'Crop prices and market information',
      catSystemSyncTitle: 'System & Sync Alerts',
      catSystemSyncDesc: 'Synchronization failures and pending offline records',
      deliveryTitle: 'Notification Delivery',
      pushTitle: 'Push Notifications',
      pushDesc: 'Receive alerts on your mobile device.',
      inAppTitle: 'In-App Notifications',
      inAppDesc: 'Receive alerts inside KrishiGuard.',
      preferencesTitle: 'Notification Preferences',
      soundTitle: 'Notification Sound',
      soundDesc: 'Manage alert sound',
      soundDefault: 'Default',
      soundSilent: 'Silent',
      vibrationTitle: 'Vibration',
      vibrationDesc: 'Vibrate for important alerts',
      quietHoursTitle: 'Quiet Hours',
      quietHoursDesc: 'Pause non-urgent notifications',
      startTimeLabel: 'Start Time',
      endTimeLabel: 'End Time',
      languageTitle: 'Notification Language',
      languageDesc: 'Choose your notification language',
      langFollowApp: 'Follow App Language',
      langEnglish: 'English',
      langTamil: 'தமிழ்',
      farmNotificationsTitle: 'Farm Notifications',
      scopeAllFarms: 'All My Farms',
      scopeSelectedFarms: 'Selected Farms',
      selectFarmsButton: 'Select Farms',
      selectedFarmsCount: 'Selected Farms',
      noFarmsAvailable: 'No registered farms available',
      farmModalTitle: 'Select Farms',
      farmModalDone: 'Done',
      savePreferencesButton: 'Save Preferences',
      resetToDefaultButton: 'Reset to Default',
      resetDialogTitle: 'Reset Notification Settings?',
      resetDialogDesc: 'Restore the default notification preference selections.',
      resetCancel: 'Cancel',
      resetConfirm: 'Reset',
      unsavedTitle: 'Unsaved Changes',
      unsavedDesc: 'Your notification preferences have unsaved changes.',
      unsavedKeepEditing: 'Keep Editing',
      unsavedDiscard: 'Discard Changes',
      unsavedSavePreview: 'Save Preview',
      previewUpdatedToast: 'Preview preferences updated.',
      validationQuietHoursSame: 'Quiet Hours start time and end time cannot be identical.',
      validationSelectOneFarm: 'Please select at least one valid farm.',
    },
    unitsFormat: {
      title: 'Units & Format',
      subtitle: 'Customize your measurement preferences.',
      measurementUnitsTitle: 'Measurement Units',
      landAreaTitle: 'Land Area',
      landAreaDesc: 'Unit for farm and field area.',
      weightTitle: 'Weight',
      weightDesc: 'Harvest, feed and fertilizer quantities.',
      liquidVolumeTitle: 'Liquid Volume',
      liquidVolumeDesc: 'Milk, water and spray measurements.',
      temperatureTitle: 'Temperature',
      temperatureDesc: 'Weather and livestock temperature.',
      dateTimeTitle: 'Date & Time',
      dateFormatTitle: 'Date Format',
      dateFormatDesc: 'How dates appear in records.',
      timeFormatTitle: 'Time Format',
      timeFormatDesc: '12-hour or 24-hour clock.',
      numberCurrencyTitle: 'Number & Currency',
      numberFormatTitle: 'Number Format',
      numberFormatDesc: 'Comma grouping style for numbers.',
      decimalPrecisionTitle: 'Decimal Precision',
      decimalPrecisionDesc: 'Decimal places in measurement previews.',
      currencyTitle: 'Currency',
      currencyDesc: 'Default currency for farm finance.',
      currencyValue: 'Indian Rupee (₹ INR)',
      livePreviewTitle: 'Live Format Preview',
      livePreviewNote: 'Illustrative sample values only (not actual farmer data).',
      previewAmountLabel: 'Amount',
      savePreferencesButton: 'Save Preferences',
      resetToDefaultButton: 'Reset to Default',
      resetDialogTitle: 'Reset Units & Format?',
      resetDialogDesc: 'Restore the default measurement and formatting selections.',
      resetCancel: 'Cancel',
      resetConfirm: 'Reset',
      unsavedTitle: 'Unsaved Changes',
      unsavedDesc: 'Your unit & format draft has unsaved changes.',
      unsavedKeepEditing: 'Keep Editing',
      unsavedDiscard: 'Discard Changes',
      unsavedSavePreview: 'Save Preview',
      previewUpdatedToast: 'Preview preferences updated.',
      optKg: 'Kilogram (kg)',
      optGram: 'Gram (g)',
      optTonne: 'Tonne (t)',
      optLitre: 'Litre (L)',
      optMillilitre: 'Millilitre (mL)',
      optCelsius: 'Celsius (°C)',
      optFahrenheit: 'Fahrenheit (°F)',
      optTime12h: '12-hour',
      optTime24h: '24-hour',
      optNumIndian: 'Indian (1,25,000)',
      optNumIntl: 'International (125,000)',
      optDec0: '0 decimal places',
      optDec1: '1 decimal place',
      optDec2: '2 decimal places',
      optDec3: '3 decimal places',
    },
    syncSettings: {
      title: 'Sync Settings',
      subtitle: 'Keep your farm data up to date',
      syncNow: 'Sync Now',
      syncNowPendingBackend: 'Manual sync will be connected in backend integration.',
      lastSuccessfulSync: 'Last Successful Sync',
      neverOrUnavailable: 'Not yet recorded',
      statusAllSynced: 'All Synced',
      statusAllSyncedDesc: 'No pending local changes waiting to upload.',
      statusSynchronizing: 'Synchronizing',
      statusSynchronizingDesc: 'Updating your farm records with the server.',
      statusPendingChanges: 'Pending Changes',
      statusPendingChangesDesc: 'Local farm updates are waiting to synchronize.',
      statusOffline: 'Offline',
      statusOfflineDesc: 'No internet connection. Records remain safely stored locally.',
      statusSyncFailed: 'Sync Failed',
      statusSyncFailedDesc: 'Some records could not be uploaded. Review and retry.',
      statusNeedsAttention: 'Needs Attention',
      statusNeedsAttentionDesc: 'Some records have conflicts or validation issues.',
      statusUnavailable: 'Status Unavailable',
      statusUnavailableDesc: 'Unable to determine current synchronization status.',
      summaryPending: 'Pending',
      summarySynced: 'Synced',
      summaryFailed: 'Failed',
      summarySyncedNote: 'Last 24 hours',
      summaryUnavailable: 'Unavailable',
      preferencesTitle: 'Synchronization Preferences',
      automaticSyncTitle: 'Automatic Sync',
      automaticSyncDesc: 'Automatically synchronize farm records.',
      syncOnReconnectTitle: 'Sync on Reconnection',
      syncOnReconnectDesc: 'Resume pending uploads when internet returns.',
      statusIdle: 'Idle',
      savedOnDevice: 'Saved on Device',
      pendingServerSync: 'Pending Server Synchronization',
      retryScheduled: 'Retry Scheduled',
      triggerManual: 'Manual',
      triggerAutomatic: 'Automatic',
      triggerReconnection: 'Reconnection',
      triggerBackground: 'Background',
      openSourceModule: 'Open Module',
      syncResultSuccess: 'Synchronization completed',
      syncResultPartial: 'Partially synchronized',
      backgroundSyncTitle: 'Background Sync',
      backgroundSyncDesc: 'Allow synchronization in the background.',
      syncIntervalTitle: 'Preferred Sync Interval',
      syncIntervalPreferredNote: 'Preferred interval only, not a guaranteed execution schedule.',
      interval15m: '15 minutes',
      interval30m: '30 minutes',
      interval1h: '1 hour',
      managementTitle: 'Sync Management',
      pendingOperationsTitle: 'Pending Operations',
      pendingOperationsDesc: 'View records waiting to synchronize.',
      syncHistoryTitle: 'Sync History',
      syncHistoryDesc: 'View recent synchronization activity.',
      failedOperationsTitle: 'Failed Operations',
      failedOperationsDesc: 'Review and retry unsuccessful uploads.',
      safeBannerTitle: 'Your farm data stays safe.',
      safeBannerDesc: 'Continue working offline. Pending records remain stored locally until synchronization succeeds.',
      savePreferences: 'Save Preferences',
      resetToDefault: 'Reset to Default',
      previewSavedToast: 'Sync preference preview updated.',
      resetDialogTitle: 'Reset Preferences?',
      resetDialogDesc: 'This resets sync preference selections only. Pending operations, history, and offline farm data will not be deleted.',
      resetCancel: 'Cancel',
      resetConfirm: 'Reset',
      unsavedTitle: 'Unsaved Changes',
      unsavedDesc: 'You have unsaved changes in Sync Settings.',
      unsavedKeepEditing: 'Keep Editing',
      unsavedDiscard: 'Discard Changes',
      unsavedSavePreview: 'Save Preview',
      filterAll: 'All',
      filterModule: 'Module',
      filterFarm: 'Farm',
      filterStatus: 'Status',
      filterDateRange: 'Date Range',
      searchPlaceholder: 'Search operation or farm...',
      moduleFarms: 'Farms',
      modulePlots: 'Fields & Plots',
      moduleDairyFinance: 'Dairy Finance',
      moduleFeedInventory: 'Feed Inventory',
      moduleOther: 'Other',
      pendingSubtitle: 'Local records waiting to synchronize',
      pendingCountLabel: 'Pending Operations',
      pendingEmptyTitle: 'No Pending Operations',
      pendingEmptyDesc: 'All readable local queues are clear with no pending uploads.',
      pendingStatusPending: 'Pending',
      pendingStatusWaitingNetwork: 'Waiting for Network',
      pendingStatusProcessing: 'Processing',
      pendingStatusRetryScheduled: 'Retry Scheduled',
      pendingStatusNeedsAttention: 'Needs Attention',
      attemptsLabel: 'Attempts',
      createdAtLabel: 'Created',
      historySubtitle: 'Recent synchronization activity log',
      historyPendingIntegrationTitle: 'Sync History Pending Integration',
      historyPendingIntegrationDesc: 'Durable synchronization history logging is not yet implemented. You can inspect active pending and failed records in the other management screens.',
      historyEmptyTitle: 'No Sync History',
      historyEmptyDesc: 'No synchronization activity matches the selected filters.',
      historyErrorTitle: 'Unable to Load Sync History',
      historyRange7d: 'Last 7 Days',
      historyRange30d: 'Last 30 Days',
      historyRangeAll: 'All Time',
      historyResultSynced: 'Synced',
      historyResultFailed: 'Failed',
      failedSubtitle: 'Unsuccessful uploads & items needing attention',
      failedCountLabel: 'Failed',
      needsAttentionCountLabel: 'Needs Attention',
      failedEmptyTitle: 'No Failed Operations',
      failedEmptyDesc: 'No failed or conflicted uploads were found in readable local queues.',
      failureCategoryNetwork: 'Network Failure (Retryable)',
      failureCategoryValidation: 'Validation Failure',
      failureCategoryConflict: 'Sync Conflict (Needs Attention)',
      lastAttemptLabel: 'Last Attempt',
      retry: 'Retry',
      retryAll: 'Retry All Eligible',
      retryPendingBackend: 'Retry actions will be connected during backend integration.',
    },
    offlineStorage: {
      title: 'Offline Storage',
      subtitle: 'Manage your locally stored farm data',
      totalLocalStorage: 'Total Local Storage',
      databaseStorage: 'Database Storage',
      cachedMediaStorage: 'Cached Media',
      tempCache: 'Temporary Cache',
      otherLocalData: 'Other Local Data',
      notAvailable: 'Not Available',
      protectedRecords: 'Protected Local Records',
      pendingOperations: 'Pending Operations',
      storageBreakdown: 'Storage Breakdown',
      catFarmCrop: 'Farm & Crop Records',
      catLivestock: 'Livestock Records',
      catFeedMilk: 'Feed & Milk Records',
      catFinancial: 'Financial Records',
      catCachedMedia: 'Cached Images & Media',
      catTempCache: 'Temporary Cache',
      catOtherLocal: 'Other Local Data',
      sharedDatabaseNote: 'Stored in shared local database; isolated module size unavailable.',
      managementTitle: 'Storage Management',
      clearTempCache: 'Clear Temporary Cache',
      clearTempCacheDesc: 'Remove disposable temporary cache only.',
      manageOfflineMedia: 'Manage Offline Media',
      manageOfflineMediaDesc: 'Review downloaded and pending media.',
      pendingRecords: 'Pending Records',
      pendingRecordsDesc: 'View records waiting to synchronize.',
      refreshStorageDetails: 'Refresh Storage Details',
      refreshStorageSuccess: 'Storage measurements refreshed.',
      clearDialogTitle: 'Clear Temporary Cache?',
      clearDialogDesc: 'Only disposable temporary cache will be targeted. Unsynchronized farm records and essential offline data remain protected.',
      clearCancel: 'Cancel',
      clearConfirm: 'Continue',
      clearPendingBackend: 'Cache cleanup execution will be connected during functionality implementation.',
      protectionTitle: 'Protected Data',
      protectionDesc: 'Unsynchronized agricultural records and essential offline data remain protected.',
      mediaTitle: 'Manage Offline Media',
      mediaSubtitle: 'Locally stored and pending upload media',
      mediaTotalLabel: 'Measured Media Storage',
      mediaSearchPlaceholder: 'Search media...',
      mediaAll: 'All',
      mediaCatRemovable: 'Removable Cache',
      mediaCatEssential: 'Essential Offline',
      mediaCatPending: 'Pending Upload',
      mediaCatReferenced: 'Referenced by Unsynced',
      mediaProtectedBadge: 'Protected',
      mediaEmptyTitle: 'No Offline Media Found',
      mediaEmptyDesc: 'No offline media items match the selected filters.',
      mediaDeletePendingBackend: 'Media cleanup will be connected during functionality implementation.',
    },
    dataUsage: {
      title: 'Data Usage',
      subtitle: 'Manage your internet consumption',
      estimatedUsage: 'Estimated Application Data Usage',
      downloadedData: 'Downloaded',
      uploadedData: 'Uploaded',
      appEstimateNote: 'Application-level estimate only; excludes total device or telecom usage.',
      notAvailable: 'Not Available',
      periodToday: 'Today',
      period7d: 'Last 7 Days',
      periodMonth: 'This Month',
      mobileData: 'Mobile Data',
      wifiData: 'Wi-Fi Data',
      dailyChartTitle: 'Daily Data Usage',
      dailyChartUnavailable: 'Daily usage instrumentation is not yet implemented.',
      preferencesTitle: 'Data Saving Preferences',
      dataSaverTitle: 'Data Saver Mode',
      dataSaverDesc: 'Reduce unnecessary network requests.',
      dataSaverActiveNote: 'Optional media downloads and preloading are reduced. Essential sync, Sync Now, and agricultural uploads remain active.',
      autoDownloadTitle: 'Auto-download Media',
      autoDownloadDesc: 'Automatically download optional images and media.',
      preloadTitle: 'Preload Content',
      preloadDesc: 'Load optional content in advance.',
      imageQualityTitle: 'Image Upload Quality',
      imageQualityDesc: 'Choose upload quality for ordinary farm photographs.',
      imageQualityAiNote: 'Does not alter AI crop disease detection image inputs.',
      qualityLow: 'Low',
      qualityStandard: 'Standard',
      qualityHigh: 'High',
      moduleBreakdownTitle: 'Usage by Module',
      moduleBreakdownUnavailable: 'Module-level request instrumentation is not yet implemented.',
      modMyFarm: 'My Farm',
      modCrop: 'Crop Management',
      modWeather: 'Weather',
      modMarket: 'Market',
      modLivestock: 'Livestock Management',
      modFeedInventory: 'Feed Inventory',
      modMilkProduction: 'Milk Production',
      modDairyFinance: 'Dairy Finance',
      modOther: 'Other Modules',
      savePreferences: 'Save Preferences',
      resetToDefault: 'Reset to Default',
      previewSavedToast: 'Data usage preference preview updated.',
      resetDialogTitle: 'Reset Preferences?',
      resetDialogDesc: 'This resets Data Usage preference selections only. Usage history, offline records, and sync settings will not be affected.',
      resetCancel: 'Cancel',
      resetConfirm: 'Reset',
      unsavedTitle: 'Unsaved Changes',
      unsavedDesc: 'You have unsaved changes in Data Usage.',
      unsavedKeepEditing: 'Keep Editing',
      unsavedDiscard: 'Discard Changes',
      unsavedSavePreview: 'Save Preview',
    },
    accountSecurity: {
      title: 'Account Security',
      subtitle: 'Manage your account protection',
      protectionTitle: 'Account Protection',
      protectionDesc: 'Review your verification and security settings.',
      verificationStatusLabel: 'Verification status',
      statusProtected: 'Protected',
      statusVerificationRequired: 'Verification required',
      statusUnavailable: 'Status unavailable',
      sectionVerification: 'Account Verification',
      emailAddress: 'Email Address',
      mobileNumber: 'Mobile Number',
      mobileNotAdded: 'Mobile number not added',
      verifyAction: 'Verify',
      addAction: 'Add',
      verified: 'Verified',
      notVerified: 'Not Verified',
      verificationPending: 'Verification Pending',
      sectionSignInAuth: 'Sign-in & Authentication',
      changePassword: 'Change Password',
      changePasswordDesc: 'Update your account password',
      connectedMethods: 'Connected Sign-in Methods',
      connectedMethodsDesc: 'Manage linked authentication methods',
      methodsCountOne: '1 method',
      methodsCountMany: '{{count}} methods',
      twoStepVerification: 'Two-Step Verification',
      twoStepDesc: 'Add an extra layer of protection',
      twoStepEnabled: 'Enabled',
      twoStepDisabled: 'Disabled',
      sectionDevicesActivity: 'Devices & Activity',
      activeSessions: 'Active Sessions',
      activeSessionsDesc: 'Manage devices signed into your account',
      securityActivity: 'Recent Security Activity',
      securityActivityDesc: 'Review sign-ins and account changes',
      accountRecovery: 'Account Recovery',
      accountRecoveryDesc: 'Manage account recovery options',
      signOutOthers: 'Sign Out from Other Devices',
      signOutOthersTitle: 'Sign Out from Other Devices?',
      signOutOthersDesc: 'This will end other authenticated sessions while keeping your current device signed in.',
      signOutOthersConfirm: 'Sign Out Other Devices',
      cancel: 'Cancel',
      backendPendingNotice: 'This security action requires backend integration.',
      offlineActionNotice: 'Internet connection is required for this security action.',
      safeTitle: 'Keep Your Farm Data Safe',
      safeDesc: 'Never share your password or verification codes with anyone.',
      verifyEmailTitle: 'Verify Email Address',
      verifyEmailSubtitle: 'Confirm ownership of your email',
      verifyEmailInstructions: 'Enter the 6-digit verification code sent to your registered email address.',
      sendCodeBtn: 'Send Verification Code',
      resendCode: 'Resend Code',
      verifyEmailBtn: 'Verify Email',
      otpPlaceholderNote: 'Frontend preview: real email OTP delivery will be connected in backend integration.',
      verifyMobileTitle: 'Add or Verify Mobile Number',
      verifyMobileSubtitle: 'Verify your 10-digit mobile number',
      countryCodeLabel: 'Country Code',
      mobileInputLabel: 'Mobile Number',
      mobileInputPlaceholder: '10-digit mobile number',
      mobileValidationError: 'Enter a valid 10-digit Indian mobile number.',
      sendOtpBtn: 'Send OTP',
      editNumberBtn: 'Edit Number',
      changePasswordTitle: 'Change Password',
      changePasswordSubtitle: 'Choose a strong new password',
      currentPassword: 'Current Password',
      newPassword: 'New Password',
      confirmPassword: 'Confirm New Password',
      show: 'Show',
      hide: 'Hide',
      strengthTitle: 'Password strength',
      strengthWeak: 'Weak',
      strengthFair: 'Fair',
      strengthStrong: 'Strong',
      passwordReqMin: 'At least 15 characters',
      passwordReqDiff: 'Different from current password',
      passwordReqMatch: 'Matches new password',
      updatePasswordBtn: 'Update Password',
      forgotPasswordDesc: 'Enter your registered email address to receive a 6-digit verification code.',
      verifyResetOtpTitle: 'Verify Email OTP',
      verifyResetOtpSubtitle: 'Enter the 6-digit code sent to your email',
      changeEmailAction: 'Change email address',
      resetPasswordTitle: 'Reset Password',
      resetPasswordSubtitle: 'Create a strong new password for your account',
      passwordResetSuccessTitle: 'Password Reset Successful',
      passwordResetSuccessDesc: 'Your KrishiGuard password has been updated. For your security, existing sessions have been signed out. Please sign in with your new password.',
      signInWithNewPasswordBtn: 'Sign In with New Password',
      stepOfTotal: 'Step {{current}} of {{total}}',
      backToLogin: 'Back to Sign In',
      retryAction: 'Retry',
      providerNoPasswordNote: 'Accounts using external sign-in only may not have a local password.',
      signInMethodsTitle: 'Connected Sign-in Methods',
      signInMethodsSubtitle: 'Authentication methods linked to your account',
      methodEmailPassword: 'Email and Password',
      methodGoogle: 'Google Sign-in',
      methodMobileOtp: 'Mobile OTP Sign-in',
      statusConnected: 'Connected',
      statusNotConnected: 'Not Connected',
      statusNotSupported: 'Not Supported',
      connectAction: 'Connect',
      disconnectAction: 'Disconnect',
      disconnectConfirmTitle: 'Disconnect Sign-in Method?',
      disconnectConfirmDesc: 'You will no longer be able to sign in using this method.',
      lastMethodWarning: 'Your final usable authentication method cannot be removed.',
      twoStepTitle: 'Two-Step Verification',
      twoStepSubtitle: 'Extra protection for your account',
      twoStepExplain: 'Requires a second verification step when signing in to your account.',
      twoStepSetupBtn: 'Set Up Two-Step Verification',
      twoStepMethodAuthenticator: 'Authenticator App',
      twoStepMethodEmail: 'Email Verification Code',
      twoStepMethodSms: 'SMS Verification Code',
      twoStepPlannedNote: 'Enrollment and recovery codes will be enabled during backend integration.',
      activeSessionsTitle: 'Active Sessions',
      activeSessionsSubtitle: 'Devices signed into your account',
      currentDeviceTitle: 'Current Device',
      otherDevicesTitle: 'Other Devices',
      currentBadge: 'This Device',
      sessionsUnavailableTitle: 'Other Sessions Unavailable',
      sessionsUnavailableDesc: 'Multi-device session listing will be available after backend integration.',
      signOutDeviceBtn: 'Sign Out',
      signOutDeviceConfirmTitle: 'Sign Out Device?',
      signOutDeviceConfirmDesc: 'This will end the selected authenticated session.',
      securityActivityTitle: 'Security Activity',
      securityActivitySubtitle: 'Recent sign-ins and account changes',
      activityRange7d: 'Last 7 Days',
      activityRange30d: 'Last 30 Days',
      activityRangeAll: 'All Time',
      activityUnavailableTitle: 'Security Activity Unavailable',
      activityUnavailableDesc: 'Chronological security events will appear once backend audit logging is connected.',
      accountRecoveryTitle: 'Account Recovery',
      accountRecoverySubtitle: 'Manage account recovery options',
      recoveryEmailTitle: 'Recovery Email',
      recoveryMobileTitle: 'Recovery Mobile Number',
      recoveryCodesTitle: 'Recovery Codes',
      recoveryNotConfigured: 'Not configured',
      forgotPasswordAction: 'Forgot Password',
      forgotPasswordNote: 'Password recovery will be connected during backend integration.',
    },
    privacyData: {
      hubTitle: 'Privacy & Data',
      hubSubtitle: 'Manage permissions, policies, and your farm data controls',
      legalSection: 'Policy & Legal Drafts',
      privacyPolicyTitle: 'Privacy Policy',
      privacyPolicyDesc: 'How farm, cattle, and offline cache data are handled',
      termsTitle: 'Terms & Conditions',
      termsDesc: 'Usage guidelines and agricultural guidance disclaimers',
      controlsSection: 'Data & Device Controls',
      permissionsTitle: 'App Permissions',
      permissionsDesc: 'Check Location, Notifications, Camera, and Photos status',
      downloadDataTitle: 'Download My Data',
      downloadDataDesc: 'Select farm categories and preview data export',
      privacyPrefsTitle: 'Privacy Preferences',
      privacyPrefsDesc: 'Manage optional diagnostics and location relevance',
      dangerSection: 'Account Action',
      deleteAccountTitle: 'Delete Account',
      deleteAccountDesc: 'Safety checklist and account deletion preview',
      draftBadge: 'Draft',
      previewBadge: 'Preview',
      savedLocallyMsg: 'Privacy preferences saved locally on this device.',
      savePreferences: 'Save Preferences',
      resetDefaults: 'Reset to Default',
      permGranted: 'Granted',
      permDenied: 'Denied',
      permUndetermined: 'Not Asked',
      permNotSupported: 'Not Supported',
      permUnavailable: 'Unavailable',
      permRequestBtn: 'Request',
      permOpenSettingsBtn: 'Open Settings',
      permRefreshBtn: 'Refresh Status',
      exportPrepareBtn: 'Prepare Export Preview',
      exportNoticeTitle: 'Frontend Preview Only',
      exportNoticeBody: 'Server-side export packaging is not connected yet. Your selected scope and format are previewed below without generating a fake download.',
      exportFormatTitle: 'Preferred Format',
      exportCategoriesTitle: 'Data Categories to Include',
      deleteWarningTitle: 'Permanent Account Deletion (Preview)',
      deleteWarningBody: 'Actual account deletion is disabled in this frontend build. No account or farm data will be erased.',
      deletePendingSyncTitle: 'Unsynced Offline Records Detected',
      deletePendingSyncBody: 'You have pending offline changes waiting to sync. Always sync before deleting an account.',
      deleteReasonTitle: 'Reason for Leaving (Optional)',
      deleteConfirmInputLabel: 'Type DELETE to enable preview check',
      deleteConfirmPlaceholder: 'Type DELETE',
      deleteAckLabel: 'I understand this is a frontend preview and no deletion will occur.',
      deletePreviewBtn: 'Check Deletion Preview',
      deletePreviewBannerTitle: 'Deletion Not Executed',
      deletePreviewBannerBody: 'Preview validation passed. Your account and farm records remain untouched.',
    },
    helpCenter: {
      title: 'Help Center',
      subtitle: 'Offline farming guides, tutorials & FAQs',
      searchPlaceholder: 'Search guides, crops, cattle, sync...',
      offlineBadge: 'Available Offline',
      categoriesSection: 'Browse by Category',
      popularSection: 'Popular Guides',
      faqSection: 'Frequently Asked Questions',
      noResultsTitle: 'No matching guides found',
      noResultsBody: 'Try searching another keyword or clear your search filter.',
      clearSearch: 'Clear Search',
      articlesCountSuffix: 'guides',
      readTimeSuffix: 'min read',
      stepsHeading: 'Step-by-Step Guide',
      tipsHeading: 'Helpful Tips',
      relatedHeading: 'Related Guides',
      helpfulPrompt: 'Was this guide helpful?',
      helpfulYes: 'Yes, helpful',
      helpfulNo: 'Not really',
      helpfulThanks: 'Thanks for your feedback (saved locally).',
      stillNeedHelpTitle: 'Still need help?',
      stillNeedHelpBody: 'Draft an issue report or suggestion in the Feedback screen.',
      sendFeedbackBtn: 'Send Feedback',
    },
    feedback: {
      title: 'Send Feedback',
      subtitle: 'Draft suggestions and issue reports locally',
      draftNoticeTitle: 'Local Draft Mode',
      draftNoticeBody: 'Backend feedback submission is not connected yet. Feedback is saved locally on your device without fake ticket IDs.',
      categoryLabel: 'Feedback Category',
      ratingLabel: 'Experience Rating (Optional)',
      subjectLabel: 'Subject',
      subjectPlaceholder: 'Brief summary of your feedback',
      descriptionLabel: 'Description',
      descriptionPlaceholder: 'Describe what happened or what improvement you would like...',
      attachmentsLabel: 'Screenshots / Photos (up to 3)',
      addScreenshotBtn: 'Add Image',
      removeAttachment: 'Remove',
      deviceInfoToggle: 'Include Device Summary',
      deviceInfoSub: 'Attaches app version and OS platform only',
      saveDraftBtn: 'Save Draft',
      saveLocalRecordBtn: 'Save Locally',
      clearDraftBtn: 'Clear Draft',
      viewHistoryBtn: 'Saved History',
      draftSavedToast: 'Draft saved on this device.',
      localSavedToast: 'Feedback saved to local history.',
      validationSubjectRequired: 'Please enter a subject.',
      validationDescriptionRequired: 'Please enter a description.',
      historyTitle: 'Local Feedback History',
      historySubtitle: 'Drafts and feedback saved on this device',
      historyEmptyTitle: 'No Saved Feedback Yet',
      historyEmptyBody: 'Feedback items you save locally will appear here.',
      statusSavedLocally: 'Saved Locally',
      detailsTitle: 'Feedback Details',
      detailsSubtitle: 'Locally saved feedback entry',
      deleteRecordBtn: 'Delete Local Entry',
    },
    about: {
      title: 'About KrishiGuard',
      subtitle: 'Smart farming assistant for Tamil Nadu farmers & dairy producers',
      versionLabel: 'Version',
      platformLabel: 'Platform',
      missionTitle: 'Our Mission',
      missionBody: 'KrishiGuard helps farmers and dairy producers manage crop care schedules, livestock health, milk yield, feed inventory, and district market prices with reliable offline-first tools in English and Tamil.',
      exploreSection: 'App Information',
      ourTeamTitle: 'Our Team & Project',
      ourTeamDesc: 'Project purpose and contributor status',
      appFeaturesTitle: 'App Features',
      appFeaturesDesc: 'Crop, livestock, market, and offline capabilities',
      whatsNewTitle: "What's New",
      whatsNewDesc: 'Recent module milestones and updates',
      licensesTitle: 'Open Source Licenses',
      licensesDesc: 'Verified packages and software attributions',
      contactTitle: 'Contact & Support',
      contactDesc: 'Help Center, feedback drafts, and support status',
      shareAppBtn: 'Share KrishiGuard Info',
      shareMessagePrefix: 'KrishiGuard — Smart Farming & Dairy Assistant',
      teamNoticeTitle: 'Team Roster Pending Owner Input',
      teamNoticeBody: 'Individual contributor names and roles are not hardcoded in this build and will be added when approved by the project owner.',
      licensesNoticeTitle: 'Verified Package Attributions',
      licensesNoticeBody: 'Dependencies and licenses below are sourced directly from mobile app/package.json.',
      contactNoticeTitle: 'Support Channel Status',
      contactNoticeBody: 'Use the offline Help Center or local Feedback composer while direct support email and helpline details are pending configuration.',
    },
    tools: {
      dashboardTitle: 'Farming Tools',
      dashboardSubtitle: 'Better decisions. Healthier crops.',
      searchPlaceholder: 'Search tools, fertilizers, disease, irrigation...',
      noSearchTitle: 'No matching tools found',
      noSearchBody: 'Try another keyword in English or Tamil, or clear your search.',
      clearSearch: 'Clear Search',
      featuredTitle: 'Crop Disease Prediction & Advisory',
      featuredDesc: 'Upload a crop image, identify possible diseases and explore recovery guidance.',
      featuredCta: 'Scan Crop Now',
      savedAdvisoriesBtn: 'Saved Advisories',
      predictionHistoryBtn: 'Prediction History',
      backendPendingTitle: 'AI Prediction Service Not Connected Yet',
      backendPendingBody: 'This screen is ready for backend integration. No fabricated predictions or confidence scores are shown.',
      calculateBtn: 'Calculate',
      resetBtn: 'Reset',
      saveAdvisoryBtn: 'Save Locally',
      savedToast: 'Saved to local Saved Advisories.',
      cameraBtn: 'Camera',
      galleryBtn: 'Gallery',
      replaceBtn: 'Replace Image',
      removeBtn: 'Remove Image',
    },
    myFarm: {
      title: 'My Farm',
      subtitle: 'Manage your farms, crops and land',
      activeBadge: 'Active',
      addFarmButton: 'Add Farm',
      emptyTitle: 'No farms registered yet',
      emptySubtitle: 'Add your first farm to manage your land area, plots and crop cycles.',
      addFirstFarmButton: 'Add Your First Farm',
      offlineNotice: 'You are offline. Connect to load or refresh your farm records.',
      retryButton: 'Retry',
      totalLandLabel: 'Total Land',
      cultivatedLandLabel: 'Cultivated Land',
      availableLandLabel: 'Available Land',
      cropCyclesLabel: 'Completed Crop Cycles',
      notRecorded: 'Not recorded',
      unavailable: 'Unavailable',
      unitAcres: 'Acres',
      unitCents: 'Cents',
      unitHectares: 'Hectares',
      locationNotAdded: 'Location not added',
      manageFarmsLink: 'All Farms',
    },
    myFarms: {
      title: 'My Farms',
      subtitle: 'Manage your agricultural lands',
      addFarm: 'Add Farm',
      totalFarmsLabel: 'Total Farms',
      totalLandLabel: 'Total Land',
      incompleteTotalNote: 'Some farms have no recorded area',
      viewFarm: 'View Farm',
      switchFarm: 'Switch Farm',
      activeFarmBadge: 'Active Farm',
      editDetails: 'Edit Farm Details',
      menuTitle: 'Farm Options',
      setDefaultUpcoming: 'Set Default Farm (Upcoming)',
      changeCoverUpcoming: 'Change Cover Photo (Upcoming)',
      archiveUpcoming: 'Archive Farm (Upcoming)',
      upcomingNote: 'These management actions will be enabled in upcoming phases.',
      cachedBanner: 'Offline — showing cached farm records.',
      apiErrorNotice: 'Could not refresh farm records. Please try again.',
      ownershipOwn: 'Own Land',
      ownershipLeased: 'Leased Land',
      ownershipOwnLeased: 'Own & Leased',
      ownershipPlanning: 'Planning to Farm',
      ownershipNotSet: 'Ownership not set',
      areaNotRecorded: 'Area not recorded',
      defaultFarmBadge: 'Default Farm',
      setDefaultAction: 'Set as Default Farm',
      defaultUpdatedToast: 'Default farm updated.',
      defaultOfflineError: 'Internet connection is required to update your default farm.',
      archiveAction: 'Archive Farm',
      archiveConfirmTitle: 'Archive this farm?',
      archiveConfirmMessage: 'All historical records will be preserved safely. You can restore this farm anytime.',
      archiveActiveCultivationError: 'Cannot archive this farm while active cultivations exist.',
      archiveSuccessToast: 'Farm archived safely.',
      archiveOfflineError: 'Internet connection is required to archive or restore a farm.',
      archivedFarmsSection: 'Archived Farms',
      restoreAction: 'Restore Farm',
      restoreSuccessToast: 'Farm restored to active farms.',
      noArchivedFarms: 'No archived farms.',
      coverPhotoAction: 'Change Cover Photo',
      coverPhotoTitle: 'Farm Cover Photo',
      coverTakePhoto: 'Take Photo',
      coverChooseGallery: 'Choose from Gallery',
      coverRemovePhoto: 'Remove Photo',
      coverRemoveConfirmTitle: 'Remove farm cover photo?',
      coverRemoveConfirmMessage: 'Your uploaded cover photo will be removed and the default farm illustration will be shown.',
      coverSaveButton: 'Save Cover Photo',
      coverUploadError: 'Could not upload farm cover photo. Please try again.',
    },
    addFarm: {
      title: 'Add New Farm',
      reviewTitle: 'Review & Save Farm',
      reviewSubtitle: 'Review your farm details before saving.',
      reviewStepLabel: 'Review & Save',
      editSection: 'Edit',
      saveFarmButton: 'Save Farm',
      savingFarm: 'Saving Farm…',
      setAsActiveLabel: 'Set as Active Farm',
      saveAndExit: 'Save & Exit',
      discardDraft: 'Discard Draft',
      discardConfirmTitle: 'Discard farm draft?',
      discardConfirmMessage: 'Your unfinished new farm details will be removed.',
      resumeBannerTitle: 'You have an unfinished farm registration',
      resumeButton: 'Resume',
      startFreshButton: 'Start Fresh',
      notAdded: 'Not Added',
      farmNameRequiredError: 'Please enter a farm name to continue.',
      locationRequiredToSave: 'Please add a farm location before saving.',
      offlineSaveError: 'You are offline. Your draft is saved locally — connect to the internet and tap Save Farm to finish.',
      saveError: 'Could not save farm right now. Please try again.',
      successToast: 'Farm created successfully.',
      sectionFarmLocation: 'Farm Name & Location',
      sectionLandDetails: 'Land Area & Ownership',
      sectionFarmingMethod: 'Farming Method',
      sectionCultivationPattern: 'Cultivation Pattern',
      sectionWaterSources: 'Water Sources',
      sectionIrrigation: 'Irrigation Methods',
      sectionCrops: 'Preferred Crops',
      sectionLivestock: 'Livestock Details',
    },
    editFarm: {
      title: 'Edit Farm Details',
      subtitle: 'View and update your registered farm information.',
      saveChanges: 'Save Changes',
      savingChanges: 'Saving Changes…',
      applyChanges: 'Apply Changes',
      unsavedTitle: 'Unsaved changes',
      unsavedMessage: 'You have unsaved changes to this farm.',
      continueEditing: 'Continue Editing',
      saveDraftExit: 'Save Draft & Exit',
      discardChanges: 'Discard Changes',
      successToast: 'Farm updated successfully.',
      networkRequired: 'Network connection is required to save changes. Your edit draft is preserved locally.',
      editConflict: 'Some farm details have changed. Review the latest information before saving.',
      allocationConflict: 'The farm area cannot be smaller than the land currently in use.',
      archivedConflict: 'Restore this archived farm before editing its details.',
      offlineSaved: 'Changes saved on this device. They will sync when you reconnect.',
      conflictReviewTitle: 'Resolve Conflicting Changes',
      keepMine: 'Keep Mine',
      useLatest: 'Use Latest',
      mergedNotice: 'Latest server changes were merged while keeping your edits.',
      reloadFarm: 'Reload Latest Farm',
      saveError: 'Could not update farm details. Please try again.',
      noChanges: 'No changes to save.',
      resumeDraftBanner: 'You have an unsaved edit draft for this farm.',
    },
    plots: {
      sectionTitle: 'My Plots',
      viewAll: 'Manage Plots',
      viewMap: 'View Map',
      addPlot: 'Add Plot',
      editPlot: 'Edit Plot',
      title: 'Physical Plots',
      subtitle: 'Manage physical land divisions and boundaries for this farm.',
      activeTab: 'Active',
      archivedTab: 'Archived',
      allocatedLabel: 'Allocated',
      availableLabel: 'Available',
      farmAreaMissing: 'Set the farm land area first before allocating physical plots.',
      emptyTitle: 'No physical plots yet',
      emptySubtitle: 'Divide your farm into physical plots to track cultivation cycles and soil history.',
      emptyArchivedTitle: 'No archived plots',
      emptyArchivedSubtitle: 'Archived plots will appear here for historical reference.',
      boundaryTagged: 'Boundary Mapped',
      noBoundary: 'No Boundary',
      soilLabel: 'Soil Type',
      irrigationLabel: 'Irrigation',
      notesLabel: 'Notes',
      nameLabel: 'Plot Name',
      namePlaceholder: 'e.g. North Field, Plot A',
      areaLabel: 'Plot Area',
      areaPlaceholder: 'Enter area',
      unitLabel: 'Unit',
      soilPlaceholder: 'e.g. Red Loam, Black Clay',
      irrigationMethodLabel: 'Irrigation Method',
      irrigationSourceLabel: 'Water Source',
      irrigationSourcePlaceholder: 'e.g. Borewell, Canal',
      notesPlaceholder: 'Optional notes about slope, drainage, or access...',
      boundaryTitle: 'Plot Boundary (Optional)',
      drawBoundary: 'Draw Boundary on Map',
      editBoundary: 'Edit Boundary',
      clearBoundary: 'Clear Boundary',
      boundaryPointsCount: 'vertices mapped',
      savePlot: 'Save Plot',
      savingPlot: 'Saving Plot…',
      archivePlot: 'Archive Plot',
      restorePlot: 'Restore Plot',
      archiveConfirmTitle: 'Archive this physical plot?',
      archiveConfirmMessage: 'Historical records are preserved and you can restore this plot anytime.',
      archiveSuccess: 'Plot archived.',
      restoreSuccess: 'Plot restored.',
      saveSuccess: 'Plot saved successfully.',
      exceedsFarmAreaError: 'Total active plot area cannot exceed registered farm area.',
      editConflictError: 'This plot was modified elsewhere. Reload the latest details before saving.',
      reloadLatest: 'Reload Latest',
      nameRequiredError: 'Please enter a plot name.',
      invalidAreaError: 'Please enter a valid area of at least 0.01.',
      mapTitle: 'Farm & Plot Map',
      mapSubtitle: 'View farm plots or tap to map a plot boundary.',
      tapToDrawHint: 'Tap on the map to add corner points (minimum 3).',
      undoPoint: 'Undo Point',
      confirmBoundary: 'Confirm Boundary',
      needThreePoints: 'Tap at least 3 points on the map to form a boundary.',
    },
  },
};
