import React, { createContext, useCallback, useContext, useState } from 'react';
import type { CowRecord } from '../services/livestockService';
import type { FeedCatalogueItem, FeedRecommendationResult } from '../services/feedRecommendationService';
import type { RecommendationMode } from '../services/feedRecommendationLabels';
import type { CattleFeedPlan, FeedPlanEntry } from '../services/cattleFeedPlanService';

function getTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

interface FeedPlanFlowContextValue {
  selectedCow: CowRecord | null;
  setSelectedCow: React.Dispatch<React.SetStateAction<CowRecord | null>>;
  selectedFeedIds: string[];
  setSelectedFeedIds: React.Dispatch<React.SetStateAction<string[]>>;
  customFeeds: FeedCatalogueItem[];
  setCustomFeeds: React.Dispatch<React.SetStateAction<FeedCatalogueItem[]>>;
  recommendationMode: RecommendationMode;
  setRecommendationMode: React.Dispatch<React.SetStateAction<RecommendationMode>>;
  recommendation: FeedRecommendationResult | null;
  setRecommendation: React.Dispatch<React.SetStateAction<FeedRecommendationResult | null>>;
  editingPlan: CattleFeedPlan | null;
  setEditingPlan: React.Dispatch<React.SetStateAction<CattleFeedPlan | null>>;
  planName: string;
  setPlanName: React.Dispatch<React.SetStateAction<string>>;
  effectiveStartDate: string;
  setEffectiveStartDate: React.Dispatch<React.SetStateAction<string>>;
  effectiveEndDate: string;
  setEffectiveEndDate: React.Dispatch<React.SetStateAction<string>>;
  planSource: 'f3_guided' | 'manual_farmer_practice';
  setPlanSource: React.Dispatch<React.SetStateAction<'f3_guided' | 'manual_farmer_practice'>>;
  entries: FeedPlanEntry[];
  setEntries: React.Dispatch<React.SetStateAction<FeedPlanEntry[]>>;
  resetFlow: (cow?: CowRecord | null) => void;
  startEditFromPlan: (cow: CowRecord, plan: CattleFeedPlan) => void;
}

const FeedPlanFlowContext = createContext<FeedPlanFlowContextValue | null>(null);

export function FeedPlanFlowProvider({ children }: { children: React.ReactNode }) {
  const [selectedCow, setSelectedCow] = useState<CowRecord | null>(null);
  const [selectedFeedIds, setSelectedFeedIds] = useState<string[]>([]);
  const [customFeeds, setCustomFeeds] = useState<FeedCatalogueItem[]>([]);
  const [recommendationMode, setRecommendationMode] = useState<RecommendationMode>('available_feed');
  const [recommendation, setRecommendation] = useState<FeedRecommendationResult | null>(null);
  const [editingPlan, setEditingPlan] = useState<CattleFeedPlan | null>(null);
  const [planName, setPlanName] = useState('');
  const [effectiveStartDate, setEffectiveStartDate] = useState(getTodayIso());
  const [effectiveEndDate, setEffectiveEndDate] = useState('');
  const [planSource, setPlanSource] = useState<'f3_guided' | 'manual_farmer_practice'>('f3_guided');
  const [entries, setEntries] = useState<FeedPlanEntry[]>([]);

  const resetFlow = useCallback((cow: CowRecord | null = null) => {
    setSelectedCow(cow);
    setSelectedFeedIds([]);
    setCustomFeeds([]);
    setRecommendationMode('available_feed');
    setRecommendation(null);
    setEditingPlan(null);
    setPlanName(cow ? `${cow.name || cow.tagId} Feed Plan` : '');
    setEffectiveStartDate(getTodayIso());
    setEffectiveEndDate('');
    setPlanSource('f3_guided');
    setEntries([]);
  }, []);

  const startEditFromPlan = useCallback((cow: CowRecord, plan: CattleFeedPlan) => {
    setSelectedCow(cow);
    setEditingPlan(plan);
    setPlanName(plan.planName);
    setEffectiveStartDate(plan.effectiveStartDate || getTodayIso());
    setEffectiveEndDate(plan.effectiveEndDate || '');
    setPlanSource(
      plan.planSource === 'manual_farmer_practice' ? 'manual_farmer_practice' : 'f3_guided'
    );
    setEntries(Array.isArray(plan.entries) ? [...plan.entries] : []);
    setSelectedFeedIds(
      Array.from(new Set((plan.entries || []).map((e) => e.feedId)))
    );
  }, []);

  return (
    <FeedPlanFlowContext.Provider
      value={{
        selectedCow,
        setSelectedCow,
        selectedFeedIds,
        setSelectedFeedIds,
        customFeeds,
        setCustomFeeds,
        recommendationMode,
        setRecommendationMode,
        recommendation,
        setRecommendation,
        editingPlan,
        setEditingPlan,
        planName,
        setPlanName,
        effectiveStartDate,
        setEffectiveStartDate,
        effectiveEndDate,
        setEffectiveEndDate,
        planSource,
        setPlanSource,
        entries,
        setEntries,
        resetFlow,
        startEditFromPlan,
      }}
    >
      {children}
    </FeedPlanFlowContext.Provider>
  );
}

export function useFeedPlanFlow() {
  const ctx = useContext(FeedPlanFlowContext);
  if (!ctx) {
    throw new Error('useFeedPlanFlow must be used inside FeedPlanFlowProvider');
  }
  return ctx;
}
