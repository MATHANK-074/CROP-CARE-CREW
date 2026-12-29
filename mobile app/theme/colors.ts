export const colors = {
  forestBlack: '#0B1B0D',
  deepForest: '#142A10',
  primaryGreen: '#314D25',
  naturalLime: '#A3D95C',
  naturalLimePressed: '#92C84B',
  sage: '#A9BE9B',
  warmIvory: '#F5F7F0',
  white: '#FFFFFF',

  // Scrims & overlays derived strictly from Forest Black / Deep Forest
  topScrimStart: 'rgba(11, 27, 13, 0.50)',
  topScrimEnd: 'rgba(11, 27, 13, 0)',
  bottomScrimClear: 'rgba(11, 27, 13, 0)',
  bottomScrimMid: 'rgba(11, 27, 13, 0.52)',
  bottomScrimDeep: 'rgba(11, 27, 13, 0.88)',
  bottomScrimSolid: '#0B1B0D',

  // Subtle borders / surfaces
  surfaceSubtle: 'rgba(245, 247, 240, 0.10)',
  borderSubtle: 'rgba(169, 190, 155, 0.24)',

  // Light warm-ivory surface tokens (Phase 2+)
  ivorySurface: '#F6F7F1',
  ivoryCard: '#FBFBF7',
  ivoryCardBorder: '#D2DACD',
  selectedCardBg: '#E6F0D8',
  selectedCardTint: '#D8E8C2',
  selectedCardBorder: '#2C5822',
  headingDark: '#163112',
  headingMuted: '#4A5B46',
  leafAccent: '#4B8328',
  cardHillFar: 'rgba(163, 217, 92, 0.22)',
  cardHillNear: 'rgba(75, 131, 40, 0.18)',
  backBtnLightBg: 'rgba(246, 247, 241, 0.78)',
  backBtnLightBorder: 'rgba(20, 42, 16, 0.14)',
  skyScrimTop: 'rgba(246, 247, 241, 0.72)',
  skyScrimMid: 'rgba(246, 247, 241, 0.36)',
  skyScrimClear: 'rgba(246, 247, 241, 0)',

  // Auth form tokens
  inputBg: '#FCFCF9',
  inputBorder: '#CFD7CA',
  inputBorderFocused: '#2C5822',
  inputBorderError: '#9E3A26',
  inputText: '#142A10',
  inputPlaceholder: '#6B7867',
  dividerLine: '#D6DDD1',
  errorBg: '#FBECE8',
  errorBorder: '#E4B7AC',
  errorText: '#8A2F1D',
  infoBg: '#ECF3E5',
  infoBorder: '#C7DAB7',
  infoText: '#23471B',

  // Refined Onboarding Palette (Phase 5 visual polish)
  onboardingForest: '#143D24',
  onboardingDeepGreen: '#0B2615',
  onboardingLime: '#A8DC59',
  onboardingSage: '#E4ECDF',
  onboardingBg: '#F7F9F3',
  onboardingInput: '#FFFFFF',
  onboardingText: '#14281A',
  onboardingTextMuted: '#657264',
  onboardingBorder: '#D6DED2',
} as const;

export type AppColor = (typeof colors)[keyof typeof colors];
