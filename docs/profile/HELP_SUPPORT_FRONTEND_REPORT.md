# KrishiGuard — Help Center, Feedback & About KrishiGuard Frontend Report

## 1. Scope & Architecture
- **Mode:** Strictly frontend-only (offline bundled guides/FAQs, local `AsyncStorage` feedback drafts & history, package-verified license attributions, no fake support emails/phones or fake ticket IDs).
- **Parent Integration:** Replaced `Help Center`, `Send Feedback`, and `About KrishiGuard` placeholder popups in `mobile app/app/profile.tsx` with direct navigation to `/profile/help-center`, `/profile/feedback`, and `/profile/about`.

## 2. Implemented Routes

### Help Center (Offline Bilingual Knowledge Base)
1. `/profile/help-center` (`app/profile/help-center.tsx`) — Real-time EN/TA search across guides and FAQs, 6 category cards, Popular Guides, expandable FAQs, and Feedback CTA.
2. `/profile/help-category` (`app/profile/help-category.tsx`) — Category-filtered articles and FAQs.
3. `/profile/help-article` (`app/profile/help-article.tsx`) — Step-by-step guide, tips, local helpfulness voting (`AsyncStorage`), and related guides.
- **Bundled Data:** `mobile app/data/helpArticles.ts` (6 categories, 24 bilingual articles, 15 bilingual FAQs).

### Feedback (Local Drafts & History)
4. `/profile/feedback` (`app/profile/feedback.tsx`) — Category chips, optional 1–5 star rating, subject & description validation, up to 3 image attachments via `expo-image-picker`, optional device summary toggle, and local draft/record persistence.
5. `/profile/feedback-history` (`app/profile/feedback-history.tsx`) — Lists locally saved feedback records.
6. `/profile/feedback-details` (`app/profile/feedback-details.tsx`) — Displays saved feedback details and supports local entry deletion.

### About KrishiGuard
7. `/profile/about` (`app/profile/about.tsx`) — Dynamic version/platform via `expo-constants` (`Constants.expoConfig?.version`), mission statement, navigation hub, and native `Share` action.
8. `/profile/our-team` (`app/profile/our-team.tsx`) — Project principles and honest notice that individual team roster is pending owner input.
9. `/profile/app-features` (`app/profile/app-features.tsx`) — Overview of active KrishiGuard modules.
10. `/profile/whats-new` (`app/profile/whats-new.tsx`) — Recent milestone highlights without fabricated release dates.
11. `/profile/open-source-licenses` (`app/profile/open-source-licenses.tsx`) — Dependencies and licenses sourced directly from `mobile app/package.json`.
12. `/profile/contact-us` (`app/profile/contact-us.tsx`) — Routes to offline Help Center and local Feedback composer while marking direct email/helpline as pending configuration.

## 3. Shared Files
- `mobile app/types/helpSupport.ts`, `feedback.ts`, `about.ts`
- `mobile app/services/helpCenterService.ts`, `feedbackService.ts`, `aboutService.ts`
- `mobile app/components/profile/support/SupportShared.tsx`
- `mobile app/locales/translations.ts` (`helpCenter`, `feedback`, `about` EN & TA keys)

## 4. Verification & Limitations
- Verified with `npx tsc --noEmit` in `mobile app/`.
- Backend feedback submission, remote ticket tracking, and live support channels are not connected in this frontend-only phase.
- Manual visual/browser inspection and physical Android testing remain pending.
