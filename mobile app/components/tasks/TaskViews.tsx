import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { getCropImageSource } from '../../data/cropCatalogue';
import type {
  CultivationCycle,
  FarmBriefingResponse,
  FarmTaskItem,
  TaskUiCategory,
} from '../../services/farmModulesService';
import type { FarmWeatherSnapshot } from '../../types/weather';
import { CheckCircleTaskIcon, ClockTaskIcon } from './TaskIcons';

const CALENDAR_BG = require('../../assets/images/farm-tasks/farm-calendar-background.webp');
const CUSTOM_BG = require('../../assets/images/farm-tasks/custom-task-background.webp');
const BRIEFING_BG = require('../../assets/images/farm-tasks/morning-briefing-background.webp');
const SOIL_ACTIVITY_IMG = require('../../assets/images/farm-memory/soil-memory.webp');

export const TASK_CAT_IMAGES: Record<TaskUiCategory, any> = {
  irrigation: require('../../assets/images/farm-tasks/irrigation.webp'),
  nutrition: require('../../assets/images/farm-tasks/nutrition.webp'),
  crop_protection: require('../../assets/images/farm-tasks/crop-protection.webp'),
  field_work: require('../../assets/images/farm-tasks/field-work.webp'),
  harvest: require('../../assets/images/farm-tasks/harvest.webp'),
  personal: require('../../assets/images/farm-tasks/personal-tasks.webp'),
};

export function getActivitySpecificImage(task: FarmTaskItem) {
  const lowerTitle = (task.title || '').toLowerCase();
  const lowerRule = (task.ruleRef || '').toLowerCase();
  if (lowerTitle.includes('soil') || lowerRule.includes('soil')) {
    return SOIL_ACTIVITY_IMG;
  }
  if (task.uiCategory === 'crop_protection' || lowerTitle.includes('inspect')) {
    return TASK_CAT_IMAGES.crop_protection;
  }
  if (task.uiCategory === 'irrigation' || lowerTitle.includes('moisture')) {
    return TASK_CAT_IMAGES.irrigation;
  }
  if (task.uiCategory === 'nutrition') return TASK_CAT_IMAGES.nutrition;
  if (task.uiCategory === 'harvest') return TASK_CAT_IMAGES.harvest;
  if (task.uiCategory === 'field_work') return TASK_CAT_IMAGES.field_work;
  return TASK_CAT_IMAGES.personal;
}

export function getTaskCatLabel(cat: TaskUiCategory, isTamil: boolean): string {
  const m: Record<TaskUiCategory, { en: string; ta: string }> = {
    irrigation: { en: 'Irrigation', ta: 'நீர்ப்பாசனம்' },
    nutrition: { en: 'Nutrition', ta: 'பயிர் ஊட்டச்சத்து' },
    crop_protection: { en: 'Crop Protection', ta: 'பயிர் பாதுகாப்பு' },
    field_work: { en: 'Field Work', ta: 'வயல் பணிகள்' },
    harvest: { en: 'Harvest', ta: 'அறுவடை' },
    personal: { en: 'Personal Tasks', ta: 'தனிப்பட்ட பணிகள்' },
  };
  return isTamil ? m[cat].ta : m[cat].en;
}

function getFarmerSourceLabel(src: FarmTaskItem['taskSource'], isTamil: boolean): string {
  if (src === 'cattle_auto_care') {
    return isTamil ? 'தானியங்கி கால்நடை பராமரிப்பு' : 'Automatic cattle care';
  }
  if (src === 'cattle_farmer_configured') {
    return isTamil ? 'விவசாயி அமைத்த பராமரிப்பு' : 'Farmer-configured routine';
  }
  if (src === 'cattle_event_review') {
    return isTamil ? 'மதிப்பாய்வு எச்சரிக்கை' : 'Review alert';
  }
  if (src === 'cattle_vet_confirmed') {
    return isTamil ? 'மருத்துவர் உறுதிப்படுத்திய நினைவூட்டல்' : 'Veterinary reminder';
  }
  if (src === 'adaptive_assessment') {
    return isTamil ? 'பயிரைச் சரிபார்க்கவும்' : 'Check your crop';
  }
  if (src === 'farmer_created') {
    return isTamil ? 'உங்கள் பணி' : 'Your reminder';
  }
  if (src === 'recurring_reminder') {
    return isTamil ? 'தொடர் நினைவூட்டல்' : 'Repeating reminder';
  }
  return isTamil ? 'திட்டமிட்ட பண்ணைப் பணி' : 'Scheduled farm work';
}

function localDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatTaskDayLabel(iso: string, isTamil: boolean): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return isTamil ? 'இன்று' : 'Today';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
  const diff = Math.round((startTarget - startToday) / 86400000);
  if (diff === 0) return isTamil ? 'இன்று' : 'Today';
  if (diff === -1) return isTamil ? 'நேற்று' : 'Yesterday';
  if (diff === 1) return isTamil ? 'நாளை' : 'Tomorrow';
  return parsed.toLocaleDateString(isTamil ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function TaskListCard({
  task,
  isTamil,
  onPressDetails,
  onPressRecord,
  onPressPostpone,
}: {
  task: FarmTaskItem;
  isTamil: boolean;
  onPressDetails: () => void;
  onPressRecord: () => void;
  onPressPostpone: () => void;
}) {
  const thumb = getActivitySpecificImage(task);
  const isDone = task.status === 'done';
  const cropLabel = (task.animalName || task.cropName || '').trim();
  const displayTitle = isTamil && task.titleTa ? task.titleTa : task.title;
  const displayWarning = isTamil && task.safetyWarningTa ? task.safetyWarningTa : task.safetyWarning;
  const titleHasCrop =
    cropLabel.length > 0 && displayTitle.toLowerCase().includes(cropLabel.toLowerCase());
  const catLabel =
    task.taskDomain === 'cattle_care'
      ? isTamil
        ? 'கால்நடை பராமரிப்பு'
        : 'Cattle Care'
      : task.taskDomain === 'cattle_feeding'
      ? isTamil
        ? 'கால்நடை தீவனம்'
        : 'Cattle Feeding'
      : getTaskCatLabel(task.uiCategory, isTamil);
  const dayLabel = formatTaskDayLabel(task.dueDate, isTamil);

  return (
    <Pressable onPress={onPressDetails} style={styles.taskCardOuter}>
      <View style={styles.taskCardTopRow}>
        <Image source={thumb} style={styles.taskThumb} contentFit="cover" />
        <View style={styles.taskInfoCol}>
          <Text style={[styles.taskTitle, isTamil && styles.tamilBold]} numberOfLines={2}>
            {displayTitle}
          </Text>
          {displayWarning ? (
            <Text style={{ fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#92400E' }} numberOfLines={1}>
              {displayWarning}
            </Text>
          ) : null}

          <View style={styles.metaPillRow}>
            {cropLabel && !titleHasCrop ? (
              <View style={styles.cropPill}>
                <Text style={[styles.cropPillText, isTamil && styles.tamilBold]}>
                  {cropLabel}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.taskCatText, isTamil && styles.tamilBody]} numberOfLines={1}>
              {catLabel}
            </Text>
            {task.priority === 'high' || task.priority === 'urgent' ? (
              <View style={[styles.priorityBadge, styles.priorityHigh]}>
                <Text style={[styles.priorityText, { color: '#C74343' }]}>
                  {task.priority}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.rowBetween}>
            <View style={styles.dateRowInline}>
              <ClockTaskIcon size={12} color={task.isOverdue ? '#C74343' : '#536052'} />
              <Text style={[styles.dateText, task.isOverdue && { color: '#C74343' }]}>
                {dayLabel}
                {task.dueTime ? ` · ${task.dueTime}` : ''}
              </Text>
            </View>
            <Text style={[styles.whyLinkText, isTamil && styles.tamilBold]}>
              {isTamil ? 'ஏன் இந்தப் பணி? ›' : 'Why this task? ›'}
            </Text>
          </View>
        </View>
      </View>

      {!isDone && task.status !== 'skipped' && task.status !== 'cancelled' ? (
        <View style={styles.cardBottomActionRow}>
          <Pressable
            onPress={onPressPostpone}
            style={styles.laterOutlineBtn}
            accessibilityRole="button"
          >
            <Text style={[styles.laterOutlineText, isTamil && styles.tamilBold]}>
              {isTamil ? 'பிறகு செய்யலாம்' : 'Do it later'}
            </Text>
          </Pressable>
          <Pressable
            onPress={onPressRecord}
            style={styles.recordGreenBtn}
            accessibilityRole="button"
          >
            <Text style={[styles.recordGreenText, isTamil && styles.tamilBold]}>
              {isTamil ? 'பணியைப் பதிவு செய்யுங்கள்' : 'Record work'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.doneRow}>
          <CheckCircleTaskIcon size={15} color="#08752B" />
          <Text style={styles.doneLabel}>{task.status}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Screen 2 — Today's Work
export function TodaysWorkView({
  tasks,
  weather,
  initialCategory,
  isTamil,
  onSelectTask,
  onRecordTask,
  onPostponeTask,
  onOpenAddCustom,
}: {
  tasks: FarmTaskItem[];
  weather: FarmWeatherSnapshot | null;
  initialCategory: 'all' | TaskUiCategory;
  isTamil: boolean;
  onSelectTask: (t: FarmTaskItem) => void;
  onRecordTask: (t: FarmTaskItem) => void;
  onPostponeTask: (t: FarmTaskItem) => void;
  onOpenAddCustom: () => void;
}) {
  const [statusTab, setStatusTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [domainFilter, setDomainFilter] = useState<'all' | 'crop' | 'cattle_care' | 'cattle_feeding'>('all');
  const [animalFilter, setAnimalFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<'all' | TaskUiCategory>(initialCategory);
  const [cropFilter, setCropFilter] = useState<string>('all');

  const animalNames = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.animalName || '').filter(Boolean))),
    [tasks]
  );

  const cropNames = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.cropName || '').filter(Boolean))),
    [tasks]
  );

  const todayKey = localDateKey(new Date().toISOString());

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const dom = t.taskDomain || 'crop';
      if (domainFilter !== 'all' && dom !== domainFilter) return false;
      if (animalFilter !== 'all' && t.animalName !== animalFilter) return false;
      if (catFilter !== 'all' && t.uiCategory !== catFilter) return false;
      if (cropFilter !== 'all' && t.cropName !== cropFilter) return false;
      const dk = localDateKey(t.dueDate);
      if (statusTab === 'today') {
        return (
          (dk === todayKey || t.isDueToday || t.isOverdue) &&
          t.status !== 'done' &&
          t.status !== 'skipped' &&
          t.status !== 'cancelled'
        );
      }
      if (statusTab === 'upcoming') {
        return dk > todayKey && t.status !== 'done' && t.status !== 'skipped' && t.status !== 'cancelled';
      }
      if (statusTab === 'overdue') {
        return Boolean(t.isOverdue);
      }
      return t.status === 'done';
    });
  }, [tasks, domainFilter, animalFilter, catFilter, cropFilter, statusTab, todayKey]);

  return (
    <View style={styles.stack}>
      <View style={styles.weatherStrip}>
        <Text style={styles.weatherStripText}>
          {new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}
        </Text>
        <Text style={styles.weatherStripTemp}>
          {weather?.current?.tempC !== undefined && weather?.current?.tempC !== null
            ? `${Math.round(weather.current.tempC)}°C · ${weather.current.conditionText || ''}`
            : isTamil
            ? 'வானிலை கிடைக்கவில்லை'
            : 'Weather unavailable'}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {(
          [
            { key: 'today', en: 'Today', ta: 'இன்று' },
            { key: 'upcoming', en: 'Upcoming', ta: 'வரவிருப்பவை' },
            { key: 'overdue', en: 'Overdue', ta: 'தாமதம்' },
            { key: 'completed', en: 'Completed', ta: 'முடிந்தவை' },
          ] as const
        ).map((tab) => (
          <Pressable
            key={tab.key}
            onPress={() => setStatusTab(tab.key)}
            style={[styles.chip, statusTab === tab.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, statusTab === tab.key && styles.chipTextActive]}>
              {isTamil ? tab.ta : tab.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {animalNames.length > 0 && (domainFilter === 'all' || domainFilter === 'cattle_care' || domainFilter === 'cattle_feeding') ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setAnimalFilter('all')}
            style={[styles.chip, animalFilter === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, animalFilter === 'all' && styles.chipTextActive]}>
              {isTamil ? 'அனைத்து கால்நடைகள்' : 'All Cattle'}
            </Text>
          </Pressable>
          {animalNames.map((aName) => (
            <Pressable
              key={aName}
              onPress={() => setAnimalFilter(aName)}
              style={[styles.chip, animalFilter === aName && styles.chipActive]}
            >
              <Text style={[styles.chipText, animalFilter === aName && styles.chipTextActive]}>
                {aName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {(
          [
            { key: 'all', en: 'All', ta: 'அனைத்தும்' },
            { key: 'crop', en: 'Crops', ta: 'பயிர்கள்' },
            { key: 'cattle_care', en: 'Cattle Care', ta: 'கால்நடை பராமரிப்பு' },
            { key: 'cattle_feeding', en: 'Feeding', ta: 'தீவனம்' },
          ] as const
        ).map((dom) => (
          <Pressable
            key={dom.key}
            onPress={() => setDomainFilter(dom.key)}
            style={[styles.chip, domainFilter === dom.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, domainFilter === dom.key && styles.chipTextActive]}>
              {isTamil ? dom.ta : dom.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {animalNames.length > 0 && (domainFilter === 'all' || domainFilter === 'cattle_care' || domainFilter === 'cattle_feeding') ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setAnimalFilter('all')}
            style={[styles.chip, animalFilter === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, animalFilter === 'all' && styles.chipTextActive]}>
              {isTamil ? 'அனைத்து கால்நடைகள்' : 'All Cattle'}
            </Text>
          </Pressable>
          {animalNames.map((aName) => (
            <Pressable
              key={aName}
              onPress={() => setAnimalFilter(aName)}
              style={[styles.chip, animalFilter === aName && styles.chipActive]}
            >
              <Text style={[styles.chipText, animalFilter === aName && styles.chipTextActive]}>
                {aName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setCatFilter('all')}
          style={[styles.chip, catFilter === 'all' && styles.chipActive]}
        >
          <Text style={[styles.chipText, catFilter === 'all' && styles.chipTextActive]}>
            {isTamil ? 'அனைத்து வகை' : 'All Categories'}
          </Text>
        </Pressable>
        {(
          ['irrigation', 'nutrition', 'crop_protection', 'field_work', 'harvest', 'personal'] as TaskUiCategory[]
        ).map((cat) => (
          <Pressable
            key={cat}
            onPress={() => setCatFilter(cat)}
            style={[styles.chip, catFilter === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, catFilter === cat && styles.chipTextActive]}>
              {getTaskCatLabel(cat, isTamil)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {cropNames.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setCropFilter('all')}
            style={[styles.chip, cropFilter === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, cropFilter === 'all' && styles.chipTextActive]}>
              {isTamil ? 'அனைத்து பயிர்கள்' : 'All Crops'}
            </Text>
          </Pressable>
          {cropNames.map((cn) => (
            <Pressable
              key={cn}
              onPress={() => setCropFilter(cn)}
              style={[styles.chip, cropFilter === cn && styles.chipActive]}
            >
              <Text style={[styles.chipText, cropFilter === cn && styles.chipTextActive]}>{cn}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {filtered.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {isTamil ? 'இந்தப் பிரிவில் பணிகள் இல்லை.' : 'No tasks in this filter.'}
          </Text>
        </View>
      ) : (
        filtered.map((t) => (
          <TaskListCard
            key={t.taskId}
            task={t}
            isTamil={isTamil}
            onPressDetails={() => onSelectTask(t)}
            onPressRecord={() => onRecordTask(t)}
            onPressPostpone={() => onPostponeTask(t)}
          />
        ))
      )}

      <Pressable style={styles.primaryBtn} onPress={onOpenAddCustom}>
        <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
          {isTamil ? '+ தனிப்பயன் பணி சேர்க்க' : '+ Add Custom Task'}
        </Text>
      </Pressable>
    </View>
  );
}

// Screen 3 — Task Details Modal
export function TaskDetailsModal({
  task,
  weather,
  isTamil,
  onClose,
  onRecordActivity,
  onPostpone,
  onSkip,
}: {
  task: FarmTaskItem | null;
  weather: FarmWeatherSnapshot | null;
  isTamil: boolean;
  onClose: () => void;
  onRecordActivity: (t: FarmTaskItem) => void;
  onPostpone: (t: FarmTaskItem) => void;
  onSkip: (t: FarmTaskItem) => void;
}) {
  if (!task) return null;
  const heroImg = task.cropName
    ? getCropImageSource(task.cropName)
    : TASK_CAT_IMAGES[task.uiCategory] || TASK_CAT_IMAGES.personal;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.modalRoot} contentContainerStyle={styles.modalScroll}>
        <View style={styles.detailHero}>
          <Image source={heroImg} style={styles.detailHeroImg} contentFit="cover" />
          <Pressable onPress={onClose} style={styles.detailBackBtn}>
            <Text style={styles.detailBackText}>←</Text>
          </Pressable>
          <View style={styles.detailHeroPill}>
            <Text style={styles.detailHeroPillText}>
              {task.cropName || getTaskCatLabel(task.uiCategory, isTamil)}
              {task.generationFactors?.cropStage ? ` · ${task.generationFactors.cropStage}` : ''}
            </Text>
          </View>
        </View>

        <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>{task.title}</Text>
        <Text style={styles.muted}>{task.description}</Text>

        <View style={styles.whyBox}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'ஏன் இந்தப் பணி?' : 'Why This Task?'}
          </Text>
          <Text style={styles.muted}>
            {task.generationReason || task.description}
          </Text>
          {task.ruleRef ? (
            <Text style={styles.ruleText}>
              Rule: {task.ruleRef} ({task.ruleVersion || 'v1.0'})
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{isTamil ? 'சூழல் & நேரம்' : 'Context & Timing'}</Text>
          <Text style={styles.muted}>
            {isTamil ? 'பரிந்துரைக்கப்பட்ட தேதி:' : 'Suggested Date:'}{' '}
            {new Date(task.dueDate).toLocaleDateString()}
            {task.dueTime ? ` (${task.dueTime})` : ''}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'வானிலை:' : 'Weather:'}{' '}
            {weather?.current?.tempC !== undefined && weather?.current?.tempC !== null
              ? `${Math.round(weather.current.tempC)}°C · ${weather.current.conditionText}`
              : 'Not available'}
          </Text>
          {task.generationFactors?.irrigationHistoryState ? (
            <Text style={styles.muted}>
              Irrigation history: {task.generationFactors.irrigationHistoryState}
            </Text>
          ) : null}
        </View>

        {task.status !== 'done' && task.status !== 'skipped' && task.status !== 'cancelled' ? (
          <View style={styles.detailActionStack}>
            <View style={styles.rowGap}>
              <Pressable
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => onPostpone(task)}
              >
                <Text style={styles.secondaryBtnText}>
                  {isTamil ? 'பிறகு செய்யலாம்' : 'Do it later'}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.secondaryBtn, { flex: 1, backgroundColor: '#FDECEC' }]}
                onPress={() => onSkip(task)}
              >
                <Text style={[styles.secondaryBtnText, { color: '#9B2C2C' }]}>
                  {isTamil ? 'தவிர்' : 'Skip'}
                </Text>
              </Pressable>
            </View>
            <Pressable style={styles.primaryBtn} onPress={() => onRecordActivity(task)}>
              <Text style={styles.primaryBtnText}>
                {isTamil ? 'பணியைப் பதிவு செய்யுங்கள்' : 'Record work'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </Modal>
  );
}

// Screen 4 — Record Activity Modal
export function RecordActivityModal({
  task,
  isTamil,
  isSaving,
  onClose,
  onSave,
  onOpenDiagnose,
}: {
  task: FarmTaskItem | null;
  isTamil: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
  onOpenDiagnose: () => void;
}) {
  const [outcome, setOutcome] = useState<string>('completed');
  const [method, setMethod] = useState<string>('drip');
  const [durationMinutes, setDurationMinutes] = useState<string>('30');
  const [waterVolumeLiters, setWaterVolumeLiters] = useState<string>('');
  const [productName, setProductName] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [unit, setUnit] = useState<string>('kg');
  const [costInr, setCostInr] = useState<string>('');
  const [fieldSubType, setFieldSubType] = useState<string>('Weeding');
  const [notes, setNotes] = useState<string>('');
  const [activityDateStr, setActivityDateStr] = useState<string>(
    localDateKey(new Date().toISOString())
  );
  const [dateError, setDateError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!task) return;
    setNotes('');
    setDateError(null);
    setActivityDateStr(localDateKey(task.originalDueDate || task.dueDate || new Date().toISOString()));
    if (task.uiCategory === 'irrigation') setOutcome('moisture_check');
    else if (task.uiCategory === 'nutrition') setOutcome('soil_assessment');
    else if (task.uiCategory === 'crop_protection') setOutcome('no_symptoms');
    else if (task.uiCategory === 'field_work') setOutcome('completed');
    else setOutcome('completed');
  }, [task]);

  if (!task) return null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.modalRoot} contentContainerStyle={styles.modalScroll}>
        <View style={styles.rowBetween}>
          <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'பணியைப் பதிவு செய்' : 'Record Activity'}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </Pressable>
        </View>
        <Text style={styles.muted}>
          {task.title} {task.cropName ? `· ${task.cropName}` : ''}
        </Text>

        {task.uiCategory === 'irrigation' ? (
          <View style={styles.stack}>
            <Text style={styles.cardTitle}>{isTamil ? 'நீங்கள் என்ன செய்தீர்கள்?' : 'What did you do?'}</Text>
            {[
              { key: 'moisture_check', en: 'Checked soil moisture only', ta: 'மண் ஈரப்பதம் மட்டும் பார்த்தேன்' },
              { key: 'irrigated', en: 'Irrigation performed', ta: 'நீர்ப்பாசனம் செய்தேன்' },
              { key: 'not_required', en: 'Irrigation not required', ta: 'நீர்ப்பாசனம் தேவையில்லை' },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setOutcome(opt.key)}
                style={[styles.radioCard, outcome === opt.key && styles.radioCardActive]}
              >
                <Text style={styles.radioText}>{isTamil ? opt.ta : opt.en}</Text>
              </Pressable>
            ))}
            {outcome === 'irrigated' ? (
              <View style={styles.stack}>
                <View style={styles.chipRow}>
                  {['drip', 'sprinkler', 'surface'].map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => setMethod(m)}
                      style={[styles.chip, method === m && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, method === m && styles.chipTextActive]}>{m}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={durationMinutes}
                  onChangeText={setDurationMinutes}
                  keyboardType="numeric"
                  style={styles.input}
                  placeholder="Duration (minutes)"
                />
                <TextInput
                  value={waterVolumeLiters}
                  onChangeText={setWaterVolumeLiters}
                  keyboardType="numeric"
                  style={styles.input}
                  placeholder="Water volume (liters, optional)"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {task.uiCategory === 'nutrition' ? (
          <View style={styles.stack}>
            {[
              { key: 'soil_assessment', en: 'Soil assessment only', ta: 'மண் ஆய்வு மட்டும்' },
              { key: 'fertilizer_applied', en: 'Fertilizer application performed', ta: 'உரமிட்டேன்' },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setOutcome(opt.key)}
                style={[styles.radioCard, outcome === opt.key && styles.radioCardActive]}
              >
                <Text style={styles.radioText}>{isTamil ? opt.ta : opt.en}</Text>
              </Pressable>
            ))}
            {outcome === 'fertilizer_applied' ? (
              <View style={styles.stack}>
                <TextInput
                  value={productName}
                  onChangeText={setProductName}
                  style={styles.input}
                  placeholder="Fertilizer / organic input name *"
                />
                <View style={styles.rowGap}>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="decimal-pad"
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Quantity"
                  />
                  <TextInput
                    value={unit}
                    onChangeText={setUnit}
                    style={[styles.input, { width: 84 }]}
                    placeholder="kg"
                  />
                </View>
                <TextInput
                  value={costInr}
                  onChangeText={setCostInr}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  placeholder="Expense ₹ (optional)"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {task.uiCategory === 'crop_protection' ? (
          <View style={styles.stack}>
            {[
              { key: 'no_symptoms', en: 'No symptoms observed', ta: 'அறிகுறிகள் இல்லை' },
              { key: 'symptoms_observed', en: 'Symptoms observed', ta: 'அறிகுறிகள் தென்பட்டன' },
              { key: 'treatment_performed', en: 'Treatment performed', ta: 'சிகிச்சை அளிக்கப்பட்டது' },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setOutcome(opt.key)}
                style={[styles.radioCard, outcome === opt.key && styles.radioCardActive]}
              >
                <Text style={styles.radioText}>{isTamil ? opt.ta : opt.en}</Text>
              </Pressable>
            ))}
            {outcome === 'symptoms_observed' ? (
              <Pressable style={styles.secondaryBtn} onPress={onOpenDiagnose}>
                <Text style={styles.secondaryBtnText}>
                  {isTamil ? 'நோய் பரிசோதனைக்குச் செல்க' : 'Open Plant Diagnostic Studio'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {task.uiCategory === 'field_work' ? (
          <View style={styles.chipRow}>
            {['Weeding', 'Land prep', 'Mulching', 'Pruning', 'Other'].map((fw) => (
              <Pressable
                key={fw}
                onPress={() => setFieldSubType(fw)}
                style={[styles.chip, fieldSubType === fw && styles.chipActive]}
              >
                <Text style={[styles.chipText, fieldSubType === fw && styles.chipTextActive]}>{fw}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {task.uiCategory === 'personal' ? (
          <View style={styles.rowGap}>
            {[
              { key: 'completed', en: 'Completed', ta: 'முடிந்தது' },
              { key: 'not_completed', en: 'Not completed', ta: 'முடியவில்லை' },
            ].map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => setOutcome(opt.key)}
                style={[styles.chip, outcome === opt.key && styles.chipActive]}
              >
                <Text style={[styles.chipText, outcome === opt.key && styles.chipTextActive]}>
                  {isTamil ? opt.ta : opt.en}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text style={styles.muted}>
          {isTamil ? 'செய்த தேதி (YYYY-MM-DD)' : 'Actual activity date (YYYY-MM-DD)'}
        </Text>
        <TextInput
          value={activityDateStr}
          onChangeText={(v) => {
            setActivityDateStr(v);
            setDateError(null);
          }}
          style={styles.input}
          placeholder="YYYY-MM-DD"
        />
        {dateError ? <Text style={{ color: '#C74343', fontSize: 12.5 }}>{dateError}</Text> : null}

        <TextInput
          value={notes}
          onChangeText={setNotes}
          style={[styles.input, { minHeight: 84, textAlignVertical: 'top' }]}
          multiline
          placeholder={isTamil ? 'குறிப்புகள் (விருப்பம்)...' : 'Notes / observations (optional)...'}
        />

        <Pressable
          style={[styles.primaryBtn, isSaving && { opacity: 0.6 }]}
          disabled={isSaving}
          onPress={() => {
            const parsed = new Date(`${activityDateStr || localDateKey(new Date().toISOString())}T08:00:00`);
            if (Number.isNaN(parsed.getTime())) {
              setDateError(isTamil ? 'சரியான தேதியை உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
              return;
            }
            if (parsed.getTime() > Date.now() + 86_400_000) {
              setDateError(
                isTamil
                  ? 'எதிர்காலத் தேதியைத் தேர்ந்தெடுக்க முடியாது.'
                  : 'Completion date cannot be in the future.'
              );
              return;
            }
            onSave({
              outcome,
              method,
              durationMinutes: Number(durationMinutes) || 30,
              waterVolumeLiters: waterVolumeLiters.trim() ? Number(waterVolumeLiters) : null,
              productName: productName.trim(),
              quantity: Number(quantity) || 0,
              unit,
              costInr: costInr.trim() ? Number(costInr) : null,
              activitySubType: fieldSubType,
              notes: notes.trim(),
              date: parsed.toISOString(),
              idempotencyKey: `confirm-${task.taskId}-${Date.now()}`,
            });
          }}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>{isTamil ? 'பணியைச் சேமி' : 'Save Activity'}</Text>
          )}
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

// Postpone Sheet Modal
export function PostponeTaskModal({
  task,
  isTamil,
  onClose,
  onConfirm,
}: {
  task: FarmTaskItem | null;
  isTamil: boolean;
  onClose: () => void;
  onConfirm: (revisedIso: string, reason: string) => Promise<void>;
}) {
  const [customDate, setCustomDate] = useState(
    localDateKey(new Date(Date.now() + 86_400_000).toISOString())
  );
  const [reason, setReason] = useState('');
  if (!task) return null;

  const tomorrowIso = new Date(Date.now() + 86_400_000).toISOString();
  const nextWeekIso = new Date(Date.now() + 3 * 86_400_000).toISOString();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={styles.sheetCard}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'பணியைத் தள்ளிவைக்கவும்' : 'Postpone Task'}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'அசல் தேதி:' : 'Original due:'} {new Date(task.dueDate).toLocaleDateString()}
          </Text>
          <View style={styles.rowGap}>
            <Pressable
              style={[styles.secondaryBtn, { flex: 1 }]}
              onPress={() => onConfirm(tomorrowIso, reason || 'Moved to tomorrow')}
            >
              <Text style={styles.secondaryBtnText}>{isTamil ? 'நாளை' : 'Tomorrow'}</Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryBtn, { flex: 1 }]}
              onPress={() => onConfirm(nextWeekIso, reason || 'Deferred by 3 days')}
            >
              <Text style={styles.secondaryBtnText}>{isTamil ? '+3 நாட்கள்' : '+3 Days'}</Text>
            </Pressable>
          </View>
          <TextInput
            value={customDate}
            onChangeText={setCustomDate}
            style={styles.input}
            placeholder="YYYY-MM-DD"
          />
          <TextInput
            value={reason}
            onChangeText={setReason}
            style={styles.input}
            placeholder={isTamil ? 'காரணம் (விருப்பம்)' : 'Reason (optional)'}
          />
          <View style={styles.rowGap}>
            <Pressable style={[styles.secondaryBtn, { flex: 1 }]} onPress={onClose}>
              <Text style={styles.secondaryBtnText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
            </Pressable>
            <Pressable
              style={[styles.primaryBtn, { flex: 1 }]}
              onPress={() => onConfirm(new Date(`${customDate}T08:00:00`).toISOString(), reason)}
            >
              <Text style={styles.primaryBtnText}>{isTamil ? 'உறுதிசெய்' : 'Confirm'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Screen 5 — Smart Farm Calendar
export function SmartFarmCalendarView({
  tasks,
  cycles,
  isTamil,
  onSelectTask,
}: {
  tasks: FarmTaskItem[];
  cycles: CultivationCycle[];
  isTamil: boolean;
  onSelectTask: (t: FarmTaskItem) => void;
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedKey, setSelectedKey] = useState(localDateKey(now.toISOString()));

  const dateMap = useMemo(() => {
    const map = new Map<string, Array<{ title: string; kind: 'task' | 'planting' | 'harvest_est'; task?: FarmTaskItem }>>();
    const push = (dk: string, item: any) => {
      if (!dk) return;
      const arr = map.get(dk) || [];
      arr.push(item);
      map.set(dk, arr);
    };
    for (const t of tasks) {
      push(localDateKey(t.dueDate), { title: t.title, kind: 'task', task: t });
    }
    for (const c of cycles) {
      if (c.plantingDate) {
        push(localDateKey(c.plantingDate), { title: `Planted: ${c.cropName}`, kind: 'planting' });
      }
      if (c.expectedHarvestDate) {
        push(localDateKey(c.expectedHarvestDate), {
          title: `Est. Harvest: ${c.cropName}`,
          kind: 'harvest_est',
        });
      }
    }
    return map;
  }, [tasks, cycles]);

  const monthStart = new Date(year, month, 1);
  const startOffset = (monthStart.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ day: number | null; key: string }> = [];
  for (let i = 0; i < startOffset; i++) cells.push({ day: null, key: `p-${i}` });
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      day: d,
      key: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    });
  }

  const selectedItems = dateMap.get(selectedKey) || [];

  return (
    <View style={styles.stack}>
      <View style={styles.plannerHero}>
        <Image source={CALENDAR_BG} style={styles.plannerHeroImg} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{isTamil ? 'பண்ணை நாட்காட்டி' : 'Smart Farm Calendar'}</Text>
          <Text style={styles.muted}>
            {monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            const t = new Date();
            setYear(t.getFullYear());
            setMonth(t.getMonth());
            setSelectedKey(localDateKey(t.toISOString()));
          }}
          style={styles.miniGreenBtn}
        >
          <Text style={styles.miniGreenText}>{isTamil ? 'இன்று' : 'Today'}</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Pressable
            onPress={() => {
              if (month === 0) { setYear((y) => y - 1); setMonth(11); }
              else setMonth((m) => m - 1);
            }}
            style={styles.calNavBtn}
          >
            <Text style={styles.calNavText}>‹</Text>
          </Pressable>
          <Text style={styles.cardTitle}>
            {monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </Text>
          <Pressable
            onPress={() => {
              if (month === 11) { setYear((y) => y + 1); setMonth(0); }
              else setMonth((m) => m + 1);
            }}
            style={styles.calNavBtn}
          >
            <Text style={styles.calNavText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.calGrid}>
          {cells.map((c) => {
            if (!c.day) return <View key={c.key} style={styles.calCell} />;
            const sel = c.key === selectedKey;
            const has = (dateMap.get(c.key)?.length || 0) > 0;
            return (
              <Pressable
                key={c.key}
                onPress={() => setSelectedKey(c.key)}
                style={[styles.calCell, sel && styles.calCellSel]}
              >
                <Text style={[styles.calDayText, sel && { color: '#FFFFFF' }]}>{c.day}</Text>
                {has ? <View style={[styles.calDot, sel && { backgroundColor: '#A3D95C' }]} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <Text style={styles.cardTitle}>
        {selectedKey} ({selectedItems.length})
      </Text>
      {selectedItems.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {isTamil ? 'இந்தத் தேதியில் நிகழ்வுகள் இல்லை.' : 'No planned tasks or events on this date.'}
          </Text>
        </View>
      ) : (
        selectedItems.map((it, idx) => (
          <Pressable
            key={idx}
            onPress={() => { if (it.task) onSelectTask(it.task); }}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>{it.title}</Text>
            <Text style={styles.muted}>
              {it.kind === 'harvest_est' ? 'Estimated Window' : it.kind === 'planting' ? 'Planting Date' : it.task?.status}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

// Screen 6 — Add Custom Task Modal
export function AddCustomTaskModal({
  visible,
  cycles,
  isTamil,
  isSaving,
  onClose,
  onSave,
}: {
  visible: boolean;
  cycles: CultivationCycle[];
  isTamil: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [uiCategory, setUiCategory] = useState<TaskUiCategory>('irrigation');
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState(localDateKey(new Date().toISOString()));
  const [dueTime, setDueTime] = useState('08:00');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [repeatFreq, setRepeatFreq] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!visible) return;
    setTitle('');
    setNotes('');
    setPriority('medium');
    setRepeatFreq('none');
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.modalRoot} contentContainerStyle={styles.modalScroll}>
        <View style={styles.rowBetween}>
          <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'புதிய பணி சேர்க்க' : 'Add Custom Task'}
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </Pressable>
        </View>
        <Image source={CUSTOM_BG} style={styles.customHeroImg} contentFit="cover" />

        <TextInput
          value={title}
          onChangeText={setTitle}
          style={styles.input}
          placeholder={isTamil ? 'பணியின் தலைப்பு *' : 'Task Title * (e.g. Clean irrigation filter)'}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(
            ['irrigation', 'nutrition', 'crop_protection', 'field_work', 'harvest', 'personal'] as TaskUiCategory[]
          ).map((c) => (
            <Pressable
              key={c}
              onPress={() => setUiCategory(c)}
              style={[styles.chip, uiCategory === c && styles.chipActive]}
            >
              <Text style={[styles.chipText, uiCategory === c && styles.chipTextActive]}>
                {getTaskCatLabel(c, isTamil)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setCycleId(null)}
            style={[styles.chip, cycleId === null && styles.chipActive]}
          >
            <Text style={[styles.chipText, cycleId === null && styles.chipTextActive]}>
              {isTamil ? 'பொதுப் பண்ணை' : 'Farm-level (No Crop)'}
            </Text>
          </Pressable>
          {cycles.map((c) => (
            <Pressable
              key={c.cycleId}
              onPress={() => setCycleId(c.cycleId)}
              style={[styles.chip, cycleId === c.cycleId && styles.chipActive]}
            >
              <Text style={[styles.chipText, cycleId === c.cycleId && styles.chipTextActive]}>
                {c.cropName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.rowGap}>
          <TextInput
            value={dueDate}
            onChangeText={setDueDate}
            style={[styles.input, { flex: 1 }]}
            placeholder="YYYY-MM-DD"
          />
          <TextInput
            value={dueTime}
            onChangeText={setDueTime}
            style={[styles.input, { width: 100 }]}
            placeholder="08:00"
          />
        </View>

        <View style={styles.rowGap}>
          {(['low', 'medium', 'high'] as const).map((p) => (
            <Pressable
              key={p}
              onPress={() => setPriority(p)}
              style={[styles.chip, { flex: 1, alignItems: 'center' }, priority === p && styles.chipActive]}
            >
              <Text style={[styles.chipText, priority === p && styles.chipTextActive]}>{p}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chipRow}>
          {(['none', 'daily', 'weekly', 'monthly'] as const).map((rf) => (
            <Pressable
              key={rf}
              onPress={() => setRepeatFreq(rf)}
              style={[styles.chip, repeatFreq === rf && styles.chipActive]}
            >
              <Text style={[styles.chipText, repeatFreq === rf && styles.chipTextActive]}>{rf}</Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          value={notes}
          onChangeText={setNotes}
          style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
          multiline
          placeholder={isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}
        />

        <Pressable
          style={[styles.primaryBtn, (!title.trim() || isSaving) && { opacity: 0.55 }]}
          disabled={!title.trim() || isSaving}
          onPress={() =>
            onSave({
              title: title.trim(),
              uiCategory,
              cycleId,
              dueDate: new Date(`${dueDate}T${dueTime || '08:00'}:00`).toISOString(),
              dueTime,
              priority,
              repeatFrequency: repeatFreq,
              notes: notes.trim(),
              idempotencyKey: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            })
          }
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>{isTamil ? 'பணியைச் சேர்' : 'Add Task'}</Text>
          )}
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

// Screen 7 — Activity History
export function ActivityHistoryView({
  tasks,
  isTamil,
  onSelectTask,
}: {
  tasks: FarmTaskItem[];
  isTamil: boolean;
  onSelectTask: (t: FarmTaskItem) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'done' | 'unconfirmed' | 'skipped' | 'postponed'>('all');
  const historyItems = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'all') {
        return (
          t.status === 'done' ||
          t.status === 'unconfirmed' ||
          t.status === 'skipped' ||
          t.status === 'postponed'
        );
      }
      return t.status === filter;
    });
  }, [tasks, filter]);

  return (
    <View style={styles.stack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {(
          [
            { key: 'all', en: 'All', ta: 'அனைத்தும்' },
            { key: 'done', en: 'Completed', ta: 'முடிந்தவை' },
            { key: 'unconfirmed', en: 'Unconfirmed', ta: 'உறுதிசெய்யாதவை' },
            { key: 'postponed', en: 'Postponed', ta: 'தள்ளிவைத்தவை' },
            { key: 'skipped', en: 'Skipped', ta: 'தவிர்த்தவை' },
          ] as const
        ).map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.chip, filter === f.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
              {isTamil ? f.ta : f.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {historyItems.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {isTamil ? 'பணி வரலாறு இன்னும் இல்லை.' : 'No completed, skipped or postponed activities yet.'}
          </Text>
        </View>
      ) : (
        historyItems.map((t) => (
          <Pressable key={t.taskId} onPress={() => onSelectTask(t)} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{t.title}</Text>
              <Text style={styles.miniGreenTextBadge}>{t.status}</Text>
            </View>
            <Text style={styles.muted}>
              {t.cropName ? `${t.cropName} · ` : ''}
              {isTamil ? 'அசல்:' : 'Scheduled:'}{' '}
              {new Date(t.originalDueDate || t.dueDate).toLocaleDateString()}
              {t.followUpDate
                ? ` · ${isTamil ? 'நினைவூட்டல்:' : 'Follow-up:'} ${new Date(t.followUpDate).toLocaleDateString()}`
                : ''}
              {t.completedDate
                ? ` · ${isTamil ? 'முடித்த தேதி:' : 'Done:'} ${new Date(t.completedDate).toLocaleDateString()}`
                : ''}
            </Text>
            {t.reasonCode ? (
              <Text style={styles.muted}>
                {isTamil ? 'காரணம்:' : 'Reason:'} {t.reasonCode.replace(/_/g, ' ')}
              </Text>
            ) : null}
            {t.remarks || t.completionNotes ? (
              <Text style={styles.taskDesc}>{t.remarks || t.completionNotes}</Text>
            ) : null}
          </Pressable>
        ))
      )}
    </View>
  );
}

// Screen 8 — Smart Farm Briefing
export function SmartBriefingView({
  briefing,
  farmerName,
  isTamil,
  onAskKrishiAi,
}: {
  briefing: FarmBriefingResponse['briefing'] | null;
  farmerName: string;
  isTamil: boolean;
  onAskKrishiAi: () => void;
}) {
  return (
    <View style={styles.stack}>
      <View style={styles.plannerHero}>
        <Image source={BRIEFING_BG} style={styles.plannerHeroImg} contentFit="cover" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? `வணக்கம், ${farmerName}!` : `Good Morning, ${farmerName}!`}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'இன்றைய பண்ணை சுருக்கம்' : "Here's your farm briefing for today."}
          </Text>
        </View>
      </View>

      {briefing ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {isTamil ? 'இன்றைய முக்கியத் தகவல்கள்' : "Today's Highlights"}
            </Text>
            {briefing.highlights.map((h, i) => (
              <Text key={i} style={styles.muted}>• {h}</Text>
            ))}
          </View>

          <View style={styles.whyBox}>
            <Text style={styles.cardTitle}>
              {isTamil ? 'அறிவுறுத்தல்கள்' : 'Grounded Recommendations'}
            </Text>
            {briefing.recommendations.map((r, i) => (
              <Text key={i} style={styles.muted}>• {r}</Text>
            ))}
          </View>
        </>
      ) : null}

      <Pressable style={styles.primaryBtn} onPress={onAskKrishiAi}>
        <Text style={styles.primaryBtnText}>
          {isTamil ? 'கிருஷி AI-யிடம் கேளுங்கள்' : 'Ask Krishi AI'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 6,
  },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  weatherStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  weatherStripText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  weatherStripTemp: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#164521' },
  taskCardOuter: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 11,
    minHeight: 132,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 8,
    shadowColor: '#142A10',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  taskCardTopRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  taskInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  taskThumb: { width: 60, height: 60, borderRadius: 12, flexShrink: 0 },
  taskHeaderLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  taskTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', lineHeight: 20 },
  taskCatText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  metaPillRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  cropPill: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  cropPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  taskDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', lineHeight: 18 },
  whyLinkText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  cardBottomActionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5EE',
  },
  laterOutlineBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  laterOutlineText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#164521', textAlign: 'center' },
  recordGreenBtn: {
    flex: 1.25,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  recordGreenText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF', textAlign: 'center' },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  priorityHigh: { backgroundColor: '#FEE2E2' },
  priorityMed: { backgroundColor: '#FEF3C7' },
  priorityText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5, color: '#92400E' },
  dateRowInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
  miniGreenBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  miniGreenText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#FFFFFF' },
  miniGreenTextBadge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneLabel: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#08752B' },
  primaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#164521' },
  modalRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  modalScroll: { padding: 18, paddingTop: 44, gap: 12 },
  modalTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { fontSize: 16, fontWeight: '700', color: '#164521' },
  detailHero: { height: 170, borderRadius: 20, overflow: 'hidden', justifyContent: 'flex-end' },
  detailHeroImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  detailBackBtn: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBackText: { fontSize: 18, fontWeight: '700', color: '#142A10' },
  detailHeroPill: {
    alignSelf: 'flex-start',
    margin: 12,
    backgroundColor: 'rgba(22,69,33,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  detailHeroPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  whyBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 6,
  },
  ruleText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#92400E' },
  detailActionStack: { gap: 10, marginTop: 6 },
  radioCard: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    padding: 13,
    backgroundColor: '#FFFFFF',
  },
  radioCardActive: { borderColor: '#164521', backgroundColor: '#EDF6E5' },
  radioText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 44,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
    backgroundColor: '#FAFDF9',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,24,12,0.48)',
    justifyContent: 'center',
    padding: 20,
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  plannerHero: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
  },
  plannerHeroImg: { width: 62, height: 62, borderRadius: 14 },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNavText: { fontSize: 20, fontWeight: '700', color: '#164521' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  calCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    gap: 2,
  },
  calCellSel: { backgroundColor: '#164521' },
  calDayText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  calDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#08752B' },
  customHeroImg: { width: '100%', height: 110, borderRadius: 16 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
