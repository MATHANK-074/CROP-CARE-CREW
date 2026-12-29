export const fontFamilies = {
  displaySemiBold: 'Sora_600SemiBold',
  displayBold: 'Sora_700Bold',
  displayExtraBold: 'Sora_800ExtraBold',
  bodyMedium: 'Manrope_500Medium',
  bodySemiBold: 'Manrope_600SemiBold',
  bodyBold: 'Manrope_700Bold',
  tamilMedium: 'NotoSansTamil_500Medium',
  tamilSemiBold: 'NotoSansTamil_600SemiBold',
  tamilBold: 'NotoSansTamil_700Bold',
  // Refined onboarding typography (Outfit + Figtree)
  outfitBold: 'Outfit_700Bold',
  outfitExtraBold: 'Outfit_800ExtraBold',
  figtreeRegular: 'Figtree_400Regular',
  figtreeSemiBold: 'Figtree_600SemiBold',
  figtreeBold: 'Figtree_700Bold',
} as const;

export const typography = {
  brandTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.6,
  },
  brandSubtitle: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 2.1,
  },
  heroHeadline: {
    fontFamily: fontFamilies.displayExtraBold,
    fontSize: 48,
    lineHeight: 51,
    letterSpacing: -1.4,
  },
  heroBody: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15.5,
    lineHeight: 23,
    letterSpacing: -0.1,
  },
  ctaLabel: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 17.5,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  screenTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
} as const;
