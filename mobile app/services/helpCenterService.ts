import AsyncStorage from '@react-native-async-storage/async-storage';
import { HELP_ARTICLES, HELP_CATEGORIES, HELP_FAQS } from '../data/helpArticles';
import type {
  HelpArticle,
  HelpCategory,
  HelpCategoryId,
  HelpFaqItem,
  HelpHelpfulVoteMap,
} from '../types/helpSupport';

const HELP_VOTES_KEY = 'krishiguard.help_helpful_votes.v1';
const RECENT_ARTICLES_KEY = 'krishiguard.help_recent_articles.v1';

export function getHelpCategories(): HelpCategory[] {
  return HELP_CATEGORIES;
}

export function getCategoryById(id?: string): HelpCategory | undefined {
  return HELP_CATEGORIES.find((c) => c.id === id);
}

export function getArticlesByCategory(categoryId?: HelpCategoryId | string): HelpArticle[] {
  if (!categoryId) return HELP_ARTICLES;
  return HELP_ARTICLES.filter((a) => a.categoryId === categoryId);
}

export function getPopularArticles(): HelpArticle[] {
  return HELP_ARTICLES.filter((a) => a.popular);
}

export function getArticleById(articleId?: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.id === articleId);
}

export function getRelatedArticles(article: HelpArticle): HelpArticle[] {
  return article.relatedIds
    .map((id) => getArticleById(id))
    .filter((item): item is HelpArticle => Boolean(item));
}

export function getFaqsByCategory(categoryId?: HelpCategoryId | string): HelpFaqItem[] {
  if (!categoryId) return HELP_FAQS;
  return HELP_FAQS.filter((f) => f.categoryId === categoryId);
}

export function searchHelpContent(query: string): {
  articles: HelpArticle[];
  faqs: HelpFaqItem[];
} {
  const q = query.trim().toLowerCase();
  if (!q) return { articles: [], faqs: [] };

  const articles = HELP_ARTICLES.filter((a) => {
    const haystack = [
      a.titleEn,
      a.titleTa,
      a.summaryEn,
      a.summaryTa,
      ...a.stepsEn,
      ...a.stepsTa,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const faqs = HELP_FAQS.filter((f) => {
    const haystack = [f.questionEn, f.questionTa, f.answerEn, f.answerTa].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  return { articles, faqs };
}

export async function loadHelpfulVotes(): Promise<HelpHelpfulVoteMap> {
  try {
    const raw = await AsyncStorage.getItem(HELP_VOTES_KEY);
    return raw ? (JSON.parse(raw) as HelpHelpfulVoteMap) : {};
  } catch {
    return {};
  }
}

export async function saveHelpfulVote(
  articleId: string,
  vote: 'yes' | 'no'
): Promise<HelpHelpfulVoteMap> {
  const current = await loadHelpfulVotes();
  const next = { ...current, [articleId]: vote };
  try {
    await AsyncStorage.setItem(HELP_VOTES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export async function recordRecentArticle(articleId: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_ARTICLES_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = [articleId, ...list.filter((id) => id !== articleId)].slice(0, 6);
    await AsyncStorage.setItem(RECENT_ARTICLES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
