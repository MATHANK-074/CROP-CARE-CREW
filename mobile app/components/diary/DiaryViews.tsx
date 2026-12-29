import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { getCropImageSource } from '../../data/cropCatalogue';
import type {
  CultivationCycle,
  DiaryCategory,
  UnifiedDiaryEvent,
} from '../../services/farmModulesService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import { ActivityDonutChart, MonthlyTrendBarChart } from './DiaryCharts';
import {
  CloseXIcon,
  EditPencilIcon,
  MicIcon,
  PlusOutlineIcon,
  SearchOutlineIcon,
} from './DiaryIcons';

export const DIARY_CATEGORY_IMAGES: Record<DiaryCategory, any> = {
  observation: require('../../assets/images/farm-diary/crop-observation.webp'),
  activity: require('../../assets/images/farm-diary/farm-activity.webp'),
  issue: require('../../assets/images/farm-diary/problems-issues.webp'),
  memory: require('../../assets/images/farm-diary/farm-memories.webp'),
  irrigation: require('../../assets/images/farm-diary/irrigation.webp'),
  fertilizer: require('../../assets/images/farm-diary/fertilizer-application.webp'),
  planting: require('../../assets/images/farm-diary/planting.webp'),
  harvest: require('../../assets/images/farm-diary/harvest.webp'),
  other: require('../../assets/images/farm-diary/farm-activity.webp'),
};

const HERO_IMG = require('../../assets/images/farm-diary/diary-hero.webp');

export function getCategoryLabel(cat: DiaryCategory, isTamil: boolean): string {
  const map: Record<DiaryCategory, { en: string; ta: string }> = {
    observation: { en: 'Observation', ta: 'கண்காணிப்பு' },
    activity: { en: 'Farm Activity', ta: 'பண்ணைப் பணி' },
    issue: { en: 'Problem / Issue', ta: 'பிரச்சனை' },
    memory: { en: 'Farm Memory', ta: 'நினைவு' },
    irrigation: { en: 'Irrigation', ta: 'நீர்ப்பாசனம்' },
    fertilizer: { en: 'Fertilizer', ta: 'உரமிடுதல்' },
    planting: { en: 'Planting', ta: 'நடவு' },
    harvest: { en: 'Harvest', ta: 'அறுவடை' },
    other: { en: 'Other', ta: 'மற்றவை' },
  };
  return isTamil ? map[cat].ta : map[cat].en;
}

function localDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDayHeading(dateKey: string, isTamil: boolean): string {
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString(isTamil ? 'ta-IN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export function TimelineEventRow({
  event,
  isTamil,
  onEdit,
}: {
  event: UnifiedDiaryEvent;
  isTamil: boolean;
  onEdit?: (event: UnifiedDiaryEvent) => void;
}) {
  const thumb =
    event.photos.length > 0
      ? { uri: resolveProfileImageUrl(event.photos[0]) || event.photos[0] }
      : DIARY_CATEGORY_IMAGES[event.category] || DIARY_CATEGORY_IMAGES.observation;

  return (
    <View style={styles.eventCard}>
      <Image source={thumb} style={styles.eventThumb} contentFit="cover" />
      <View style={styles.eventBody}>
        <View style={styles.eventTopRow}>
          <View style={[styles.badgePill, event.isAutomatic && styles.badgeAuto]}>
            <Text style={[styles.badgeText, event.isAutomatic && styles.badgeAutoText]}>
              {event.isAutomatic
                ? isTamil
                  ? 'தானியங்கி'
                  : 'Auto'
                : isTamil
                ? 'கைமுறை'
                : 'Manual'}
            </Text>
          </View>
          <Text style={styles.eventTime}>{formatTime(event.date)}</Text>
        </View>

        <Text style={[styles.eventTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={[styles.eventDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
          {event.description}
        </Text>

        <View style={styles.eventFooter}>
          <Text style={styles.eventCatLabel}>
            {event.customCategory || getCategoryLabel(event.category, isTamil)}
            {event.cropName ? ` · ${event.cropName}` : ''}
          </Text>
          {!event.isAutomatic && onEdit ? (
            <Pressable onPress={() => onEdit(event)} style={styles.editIconBtn}>
              <EditPencilIcon size={14} color="#164521" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function DiaryEmptyState({
  isTamil,
  onAddEntry,
  onVoiceEntry,
}: {
  isTamil: boolean;
  onAddEntry: () => void;
  onVoiceEntry: () => void;
}) {
  return (
    <View style={styles.emptyCard}>
      <Image source={HERO_IMG} style={styles.emptyImg} contentFit="cover" />
      <View style={styles.emptyBody}>
        <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'உங்கள் விவசாயக் கதை இங்கே தொடங்குகிறது.' : 'Your farming story starts here.'}
        </Text>
        <Text style={[styles.emptyDesc, isTamil && styles.tamilBody]}>
          {isTamil
            ? 'இன்றைய பணிகளைப் பதிவு செய்து, பயிர்களைக் கண்காணித்து, உங்கள் பண்ணை நினைவுகளைப் பாதுகாக்கவும்.'
            : "Record today's work, observe your crops and preserve your farming memories."}
        </Text>
        <Pressable style={styles.primaryBtn} onPress={onAddEntry}>
          <PlusOutlineIcon size={16} color="#FFFFFF" />
          <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
            {isTamil ? 'முதல் பதிவைச் சேர்க்க' : 'Add First Entry'}
          </Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={onVoiceEntry}>
          <MicIcon size={16} color="#164521" />
          <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
            {isTamil ? 'குரல் பதிவு' : 'Voice Entry'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export function DiaryTimelineView({
  events,
  isTamil,
  onEdit,
}: {
  events: UnifiedDiaryEvent[];
  isTamil: boolean;
  onEdit: (event: UnifiedDiaryEvent) => void;
}) {
  const [catFilter, setCatFilter] = useState<'all' | DiaryCategory>('all');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [pageSize, setPageSize] = useState(20);

  const filterChips: Array<{ key: 'all' | DiaryCategory; en: string; ta: string }> = [
    { key: 'all', en: 'All', ta: 'அனைத்தும்' },
    { key: 'observation', en: 'Observations', ta: 'கண்காணிப்பு' },
    { key: 'activity', en: 'Farm Activities', ta: 'பண்ணைப் பணிகள்' },
    { key: 'irrigation', en: 'Irrigation', ta: 'நீர்ப்பாசனம்' },
    { key: 'fertilizer', en: 'Fertilizer', ta: 'உரம்' },
    { key: 'issue', en: 'Problems', ta: 'பிரச்சனைகள்' },
    { key: 'planting', en: 'Planting', ta: 'நடவு' },
    { key: 'harvest', en: 'Harvest', ta: 'அறுவடை' },
    { key: 'memory', en: 'Memories', ta: 'நினைவுகள்' },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (catFilter !== 'all' && ev.category !== catFilter) return false;
      const dk = localDateKey(ev.date);
      if (fromDate.trim() && dk < fromDate.trim()) return false;
      if (toDate.trim() && dk > toDate.trim()) return false;
      if (q) {
        const hay = `${ev.title} ${ev.description} ${ev.cropName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, catFilter, search, fromDate, toDate]);

  const visibleEvents = filtered.slice(0, pageSize);
  const grouped = useMemo(() => {
    const groups: Array<{ dateKey: string; items: UnifiedDiaryEvent[] }> = [];
    for (const ev of visibleEvents) {
      const dk = localDateKey(ev.date) || 'unknown';
      const last = groups[groups.length - 1];
      if (last && last.dateKey === dk) last.items.push(ev);
      else groups.push({ dateKey: dk, items: [ev] });
    }
    return groups;
  }, [visibleEvents]);

  return (
    <View style={styles.sectionStack}>
      <View style={styles.searchBox}>
        <SearchOutlineIcon size={16} color="#536052" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          style={styles.searchInput}
          placeholder={isTamil ? 'பதிவுகளைத் தேடு...' : 'Search entries or crops...'}
          placeholderTextColor="#8A9688"
        />
      </View>

      <View style={styles.dateFilterRow}>
        <TextInput
          value={fromDate}
          onChangeText={setFromDate}
          style={styles.dateMiniInput}
          placeholder={isTamil ? 'முதல் (YYYY-MM-DD)' : 'From YYYY-MM-DD'}
          placeholderTextColor="#8A9688"
        />
        <TextInput
          value={toDate}
          onChangeText={setToDate}
          style={styles.dateMiniInput}
          placeholder={isTamil ? 'வரை (YYYY-MM-DD)' : 'To YYYY-MM-DD'}
          placeholderTextColor="#8A9688"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {filterChips.map((chip) => {
          const active = catFilter === chip.key;
          return (
            <Pressable
              key={chip.key}
              onPress={() => setCatFilter(chip.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {isTamil ? chip.ta : chip.en}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {grouped.length === 0 ? (
        <View style={styles.cardBox}>
          <Text style={[styles.mutedText, isTamil && styles.tamilBody]}>
            {isTamil ? 'பொருந்தும் பதிவுகள் இல்லை.' : 'No matching diary activities found.'}
          </Text>
        </View>
      ) : (
        grouped.map((grp) => (
          <View key={grp.dateKey} style={styles.dateGroup}>
            <Text style={[styles.dateGroupTitle, isTamil && styles.tamilBold]}>
              {formatDayHeading(grp.dateKey, isTamil)}
            </Text>
            {grp.items.map((ev) => (
              <TimelineEventRow key={ev.eventId} event={ev} isTamil={isTamil} onEdit={onEdit} />
            ))}
          </View>
        ))
      )}

      {filtered.length > visibleEvents.length ? (
        <Pressable style={styles.secondaryBtn} onPress={() => setPageSize((p) => p + 20)}>
          <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
            {isTamil ? 'மேலும் காண்க' : 'Load More'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function DiaryCalendarView({
  events,
  isTamil,
  onAddForDate,
  onEdit,
}: {
  events: UnifiedDiaryEvent[];
  isTamil: boolean;
  onAddForDate: (dateIso: string) => void;
  onEdit: (event: UnifiedDiaryEvent) => void;
}) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedKey, setSelectedKey] = useState(localDateKey(now.toISOString()));

  const eventsByDate = useMemo(() => {
    const map = new Map<string, UnifiedDiaryEvent[]>();
    for (const ev of events) {
      const k = localDateKey(ev.date);
      if (!k) continue;
      const list = map.get(k) || [];
      list.push(ev);
      map.set(k, list);
    }
    return map;
  }, [events]);

  const monthStart = new Date(viewYear, viewMonth, 1);
  const startOffset = (monthStart.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: Array<{ day: number | null; key: string }> = [];
  for (let i = 0; i < startOffset; i++) cells.push({ day: null, key: `pad-${i}` });
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, key });
  }

  const monthLabel = monthStart.toLocaleDateString(isTamil ? 'ta-IN' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });
  const selectedEvents = eventsByDate.get(selectedKey) || [];

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else setViewMonth((m) => m + 1);
  };

  return (
    <View style={styles.sectionStack}>
      <View style={styles.cardBox}>
        <View style={styles.calHeader}>
          <Pressable onPress={prevMonth} style={styles.calNavBtn}>
            <Text style={styles.calNavText}>‹</Text>
          </Pressable>
          <Text style={[styles.calTitle, isTamil && styles.tamilBold]}>{monthLabel}</Text>
          <Pressable
            onPress={() => {
              const t = new Date();
              setViewYear(t.getFullYear());
              setViewMonth(t.getMonth());
              setSelectedKey(localDateKey(t.toISOString()));
            }}
            style={styles.todayPill}
          >
            <Text style={styles.todayPillText}>{isTamil ? 'இன்று' : 'Today'}</Text>
          </Pressable>
          <Pressable onPress={nextMonth} style={styles.calNavBtn}>
            <Text style={styles.calNavText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((wd) => (
            <Text key={wd} style={styles.weekDay}>
              {wd}
            </Text>
          ))}
        </View>

        <View style={styles.calGrid}>
          {cells.map((cell) => {
            if (!cell.day) return <View key={cell.key} style={styles.calCell} />;
            const isSel = cell.key === selectedKey;
            const hasEvents = (eventsByDate.get(cell.key)?.length || 0) > 0;
            return (
              <Pressable
                key={cell.key}
                onPress={() => setSelectedKey(cell.key)}
                style={[styles.calCell, isSel && styles.calCellSelected]}
              >
                <Text style={[styles.calDayText, isSel && styles.calDaySelectedText]}>
                  {cell.day}
                </Text>
                {hasEvents ? (
                  <View style={[styles.calDot, isSel && { backgroundColor: '#A3D95C' }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.rowBetween}>
        <Text style={[styles.dateGroupTitle, isTamil && styles.tamilBold]}>
          {formatDayHeading(selectedKey, isTamil)} ({selectedEvents.length})
        </Text>
        <Pressable
          style={styles.smallGreenBtn}
          onPress={() => onAddForDate(`${selectedKey}T08:00:00.000Z`)}
        >
          <Text style={styles.smallGreenBtnText}>{isTamil ? '+ சேர்' : '+ Add Entry'}</Text>
        </Pressable>
      </View>

      {selectedEvents.length === 0 ? (
        <View style={styles.cardBox}>
          <Text style={[styles.mutedText, isTamil && styles.tamilBody]}>
            {isTamil ? 'இந்தத் தேதியில் பதிவுகள் இல்லை.' : 'No entries recorded for this date.'}
          </Text>
        </View>
      ) : (
        selectedEvents.map((ev) => (
          <TimelineEventRow key={ev.eventId} event={ev} isTamil={isTamil} onEdit={onEdit} />
        ))
      )}
    </View>
  );
}

export function CropDiaryView({
  cycles,
  events,
  selectedCycleId,
  onSelectCycle,
  isTamil,
  onEdit,
}: {
  cycles: CultivationCycle[];
  events: UnifiedDiaryEvent[];
  selectedCycleId: string | null;
  onSelectCycle: (cycleId: string) => void;
  isTamil: boolean;
  onEdit: (event: UnifiedDiaryEvent) => void;
}) {
  const [tab, setTab] = useState<'diary' | 'growth' | 'insights' | 'gallery'>('diary');
  const activeCycle =
    cycles.find((c) => c.cycleId === selectedCycleId) || cycles[0] || null;

  if (!activeCycle) {
    return (
      <View style={styles.cardBox}>
        <Text style={[styles.mutedText, isTamil && styles.tamilBody]}>
          {isTamil ? 'பயிர் சாகுபடி சுழற்சிகள் இன்னும் இல்லை.' : 'No cultivation cycles recorded yet.'}
        </Text>
      </View>
    );
  }

  const cycleEvents = events.filter((e) => e.cycleId === activeCycle.cycleId);
  const daysSincePlanting = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(activeCycle.plantingDate).getTime()) / 86_400_000
    )
  );
  const cyclePhotos = cycleEvents.flatMap((e) =>
    e.photos.map((p) => ({ uri: p, title: e.title, date: e.date }))
  );

  return (
    <View style={styles.sectionStack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {cycles.map((c) => {
          const active = c.cycleId === activeCycle.cycleId;
          return (
            <Pressable
              key={c.cycleId}
              onPress={() => onSelectCycle(c.cycleId)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {`${c.cropName} · ${new Date(c.plantingDate).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}`}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.cropHeaderCard}>
        <Image
          source={getCropImageSource(activeCycle.cropName)}
          style={styles.cropHeaderImg}
          contentFit="cover"
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.cropHeaderTitle, isTamil && styles.tamilBold]}>
            {activeCycle.cropName}
          </Text>
          <Text style={styles.mutedText}>
            {activeCycle.area ? `${activeCycle.area} ${activeCycle.areaUnit || 'acres'} · ` : ''}
            {activeCycle.status}
          </Text>
          <Text style={styles.cropHeaderMeta}>
            {isTamil ? `நாள் ${daysSincePlanting}` : `Day ${daysSincePlanting}`} ·{' '}
            {activeCycle.stage?.replace(/_/g, ' ') || 'Vegetative'}
          </Text>
        </View>
      </View>

      <View style={styles.subTabRow}>
        {(
          [
            { key: 'diary', en: 'Diary', ta: 'நாட்குறிப்பு' },
            { key: 'growth', en: 'Growth', ta: 'வளர்ச்சி' },
            { key: 'insights', en: 'Insights', ta: 'தகவல்கள்' },
            { key: 'gallery', en: 'Gallery', ta: 'படங்கள்' },
          ] as const
        ).map((tItem) => (
          <Pressable
            key={tItem.key}
            onPress={() => setTab(tItem.key)}
            style={[styles.subTab, tab === tItem.key && styles.subTabActive]}
          >
            <Text style={[styles.subTabText, tab === tItem.key && styles.subTabTextActive]}>
              {isTamil ? tItem.ta : tItem.en}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'diary' ? (
        cycleEvents.length === 0 ? (
          <View style={styles.cardBox}>
            <Text style={styles.mutedText}>
              {isTamil ? 'இந்தப் பயிருக்கு பதிவுகள் இல்லை.' : 'No diary events for this crop cycle yet.'}
            </Text>
          </View>
        ) : (
          cycleEvents.map((ev) => (
            <TimelineEventRow key={ev.eventId} event={ev} isTamil={isTamil} onEdit={onEdit} />
          ))
        )
      ) : null}

      {tab === 'growth' ? (
        <View style={styles.cardBox}>
          <Text style={styles.dateGroupTitle}>
            {isTamil ? 'உறுதிசெய்யப்பட்ட வளர்ச்சி நிலைகள்' : 'Confirmed Growth Stages'}
          </Text>
          {activeCycle.stageHistory?.length ? (
            activeCycle.stageHistory.map((sh, i) => (
              <Text key={i} style={styles.mutedText}>
                • {sh.stage.replace(/_/g, ' ')} — {new Date(sh.recordedAt).toLocaleDateString()}
              </Text>
            ))
          ) : (
            <Text style={styles.mutedText}>
              {isTamil ? 'வளர்ச்சி நிலைகள் இன்னும் பதிவு செய்யப்படவில்லை.' : 'No stage updates recorded yet.'}
            </Text>
          )}
        </View>
      ) : null}

      {tab === 'insights' ? (
        <View style={styles.cardBox}>
          <Text style={styles.dateGroupTitle}>
            {isTamil ? 'பயிர் சுருக்க விவரம்' : 'Crop Cycle Summary'}
          </Text>
          <Text style={styles.mutedText}>
            {isTamil ? 'மொத்த பதிவுகள்:' : 'Total activities:'} {cycleEvents.length}
          </Text>
          <Text style={styles.mutedText}>
            {isTamil ? 'அறுவடைகள்:' : 'Recorded harvests:'} {activeCycle.harvestRecords?.length || 0}
          </Text>
          <Text style={styles.mutedText}>
            {isTamil ? 'நீர்ப்பாசனம்:' : 'Irrigation events:'}{' '}
            {cycleEvents.filter((e) => e.category === 'irrigation').length}
          </Text>
        </View>
      ) : null}

      {tab === 'gallery' ? (
        cyclePhotos.length === 0 ? (
          <View style={styles.cardBox}>
            <Text style={styles.mutedText}>
              {isTamil ? 'இந்தப் பயிருக்கு புகைப்படங்கள் இல்லை.' : 'No farmer-uploaded photos for this cycle.'}
            </Text>
          </View>
        ) : (
          <View style={styles.galleryGrid}>
            {cyclePhotos.map((ph, i) => (
              <Image
                key={i}
                source={{ uri: resolveProfileImageUrl(ph.uri) || ph.uri }}
                style={styles.galleryTile}
                contentFit="cover"
              />
            ))}
          </View>
        )
      ) : null}
    </View>
  );
}

export function FarmMemoriesView({
  events,
  isTamil,
  onAddMemory,
}: {
  events: UnifiedDiaryEvent[];
  isTamil: boolean;
  onAddMemory: () => void;
}) {
  const [filter, setFilter] = useState<string>('all');
  const [viewerPhoto, setViewerPhoto] = useState<{
    uri: string;
    title: string;
    caption: string;
    date: string;
  } | null>(null);

  const photosList = useMemo(() => {
    const items: Array<{
      uri: string;
      title: string;
      caption: string;
      date: string;
      cropName: string;
    }> = [];
    for (const ev of events) {
      if (!ev.photos || ev.photos.length === 0) continue;
      for (const p of ev.photos) {
        items.push({
          uri: p,
          title: ev.title,
          caption: ev.description,
          date: ev.date,
          cropName: ev.cropName || '',
        });
      }
    }
    return items;
  }, [events]);

  const cropTabs = useMemo(() => {
    const names = Array.from(new Set(photosList.map((p) => p.cropName).filter(Boolean)));
    return names;
  }, [photosList]);

  const filteredPhotos = photosList.filter((p) => {
    if (filter === 'all') return true;
    if (filter === 'general') return !p.cropName;
    return p.cropName === filter;
  });

  return (
    <View style={styles.sectionStack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setFilter('all')}
          style={[styles.chip, filter === 'all' && styles.chipActive]}
        >
          <Text style={[styles.chipText, filter === 'all' && styles.chipTextActive]}>
            {isTamil ? 'அனைத்துப் படங்கள்' : 'All Photos'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setFilter('general')}
          style={[styles.chip, filter === 'general' && styles.chipActive]}
        >
          <Text style={[styles.chipText, filter === 'general' && styles.chipTextActive]}>
            {isTamil ? 'பொதுப் பண்ணை' : 'General Farm'}
          </Text>
        </Pressable>
        {cropTabs.map((cn) => (
          <Pressable
            key={cn}
            onPress={() => setFilter(cn)}
            style={[styles.chip, filter === cn && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === cn && styles.chipTextActive]}>{cn}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {filteredPhotos.length === 0 ? (
        <View style={styles.cardBox}>
          <Text style={[styles.mutedText, isTamil && styles.tamilBody]}>
            {isTamil
              ? 'நீங்கள் பதிவேற்றிய பண்ணை நினைவுப் படங்கள் இன்னும் இல்லை.'
              : 'No farmer-uploaded farm memories yet.'}
          </Text>
        </View>
      ) : (
        <View style={styles.galleryGrid}>
          {filteredPhotos.map((p, idx) => {
            const uri = resolveProfileImageUrl(p.uri) || p.uri;
            return (
              <Pressable
                key={`${p.uri}-${idx}`}
                onPress={() =>
                  setViewerPhoto({ uri, title: p.title, caption: p.caption, date: p.date })
                }
                style={styles.galleryTileWrap}
              >
                <Image source={{ uri }} style={styles.galleryTile} contentFit="cover" />
              </Pressable>
            );
          })}
        </View>
      )}

      <Pressable style={styles.primaryBtn} onPress={onAddMemory}>
        <PlusOutlineIcon size={16} color="#FFFFFF" />
        <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
          {isTamil ? 'நினைவுப் படம் சேர்' : 'Add Memory'}
        </Text>
      </Pressable>

      <Modal visible={Boolean(viewerPhoto)} transparent animationType="fade" onRequestClose={() => setViewerPhoto(null)}>
        <View style={styles.viewerBackdrop}>
          <Pressable onPress={() => setViewerPhoto(null)} style={styles.viewerClose}>
            <CloseXIcon size={20} color="#FFFFFF" />
          </Pressable>
          {viewerPhoto ? (
            <View style={styles.viewerContent}>
              <Image source={{ uri: viewerPhoto.uri }} style={styles.viewerImg} contentFit="contain" />
              <Text style={styles.viewerTitle}>{viewerPhoto.title}</Text>
              <Text style={styles.viewerCaption}>{viewerPhoto.caption}</Text>
              <Text style={styles.viewerDate}>
                {new Date(viewerPhoto.date).toLocaleDateString()}
              </Text>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

export function DiaryInsightsView({
  events,
  isTamil,
}: {
  events: UnifiedDiaryEvent[];
  isTamil: boolean;
}) {
  const [range, setRange] = useState<'7d' | '30d' | 'season' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const filtered = useMemo(() => {
    const now = Date.now();
    return events.filter((ev) => {
      const ms = new Date(ev.date).getTime();
      if (range === '7d') return ms >= now - 7 * 86_400_000;
      if (range === '30d') return ms >= now - 30 * 86_400_000;
      if (range === 'season') return ms >= now - 120 * 86_400_000;
      const dk = localDateKey(ev.date);
      if (customFrom.trim() && dk < customFrom.trim()) return false;
      if (customTo.trim() && dk > customTo.trim()) return false;
      return true;
    });
  }, [events, range, customFrom, customTo]);

  const obsCount = filtered.filter((e) => e.category === 'observation').length;
  const issueCount = filtered.filter((e) => e.category === 'issue').length;
  const harvestCount = filtered.filter((e) => e.category === 'harvest').length;

  const slices = [
    { key: 'irrigation', label: getCategoryLabel('irrigation', isTamil), count: filtered.filter((e) => e.category === 'irrigation').length, color: '#2879C7' },
    { key: 'fertilizer', label: getCategoryLabel('fertilizer', isTamil), count: filtered.filter((e) => e.category === 'fertilizer').length, color: '#E87924' },
    { key: 'observation', label: getCategoryLabel('observation', isTamil), count: obsCount, color: '#08752B' },
    { key: 'planting', label: getCategoryLabel('planting', isTamil), count: filtered.filter((e) => e.category === 'planting').length, color: '#A3D95C' },
    { key: 'issue', label: getCategoryLabel('issue', isTamil), count: issueCount, color: '#C83D3D' },
    { key: 'other', label: getCategoryLabel('activity', isTamil), count: filtered.filter((e) => ['activity', 'memory', 'harvest', 'other'].includes(e.category)).length, color: '#7955C7' },
  ];

  const monthlyBars = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of filtered) {
      const d = new Date(ev.date);
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries())
      .slice(0, 6)
      .map(([label, count]) => ({ label, count }));
  }, [filtered]);

  const cropCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of filtered) {
      const name = ev.cropName || (isTamil ? 'பொதுப் பண்ணை' : 'General Farm');
      map.set(name, (map.get(name) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtered, isTamil]);

  return (
    <View style={styles.sectionStack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {(
          [
            { key: '7d', en: 'Last 7 Days', ta: 'கடந்த 7 நாட்கள்' },
            { key: '30d', en: 'Last 30 Days', ta: 'கடந்த 30 நாட்கள்' },
            { key: 'season', en: 'This Season', ta: 'இந்தப் பருவம்' },
            { key: 'custom', en: 'Custom', ta: 'தனிப்பயன்' },
          ] as const
        ).map((r) => (
          <Pressable
            key={r.key}
            onPress={() => setRange(r.key)}
            style={[styles.chip, range === r.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, range === r.key && styles.chipTextActive]}>
              {isTamil ? r.ta : r.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {range === 'custom' ? (
        <View style={styles.dateFilterRow}>
          <TextInput
            value={customFrom}
            onChangeText={setCustomFrom}
            style={styles.dateMiniInput}
            placeholder="From YYYY-MM-DD"
          />
          <TextInput
            value={customTo}
            onChangeText={setCustomTo}
            style={styles.dateMiniInput}
            placeholder="To YYYY-MM-DD"
          />
        </View>
      ) : null}

      <View style={styles.statGrid}>
        <View style={styles.statMiniCard}>
          <Text style={styles.statValue}>{filtered.length}</Text>
          <Text style={styles.statLabel}>{isTamil ? 'செயல்பாடுகள்' : 'Activities'}</Text>
        </View>
        <View style={styles.statMiniCard}>
          <Text style={styles.statValue}>{obsCount}</Text>
          <Text style={styles.statLabel}>{isTamil ? 'கண்காணிப்பு' : 'Observations'}</Text>
        </View>
        <View style={styles.statMiniCard}>
          <Text style={[styles.statValue, { color: '#C83D3D' }]}>{issueCount}</Text>
          <Text style={styles.statLabel}>{isTamil ? 'பிரச்சனைகள்' : 'Problems'}</Text>
        </View>
        <View style={styles.statMiniCard}>
          <Text style={styles.statValue}>{harvestCount}</Text>
          <Text style={styles.statLabel}>{isTamil ? 'அறுவடைகள்' : 'Harvests'}</Text>
        </View>
      </View>

      <View style={styles.cardBox}>
        <Text style={[styles.dateGroupTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'செயல்பாட்டுப் பகிர்வு' : 'Activity Distribution'}
        </Text>
        <ActivityDonutChart
          slices={slices}
          totalLabel={isTamil ? 'பதிவுகள்' : 'Entries'}
          totalValue={filtered.length}
          isTamil={isTamil}
        />
      </View>

      {monthlyBars.length > 0 ? (
        <View style={styles.cardBox}>
          <Text style={[styles.dateGroupTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'மாதாந்திர போக்கு' : 'Monthly Activity Trends'}
          </Text>
          <MonthlyTrendBarChart bars={monthlyBars} />
        </View>
      ) : null}

      <View style={styles.cardBox}>
        <Text style={[styles.dateGroupTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'பயிர் வாரியான செயல்பாடுகள்' : 'Crop-wise Activity Comparison'}
        </Text>
        {cropCounts.length === 0 ? (
          <Text style={styles.mutedText}>
            {isTamil ? 'தரவுகள் இல்லை.' : 'No recorded activities in this period.'}
          </Text>
        ) : (
          cropCounts.map(([name, count]) => (
            <View key={name} style={styles.rowBetween}>
              <Text style={styles.mutedText}>{name}</Text>
              <Text style={styles.statInline}>{count}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

export function SeasonalJournalView({
  cycles,
  events,
  isTamil,
  onOpenCycle,
  onStartNewSeason,
}: {
  cycles: CultivationCycle[];
  events: UnifiedDiaryEvent[];
  isTamil: boolean;
  onOpenCycle: (cycleId: string) => void;
  onStartNewSeason: () => void;
}) {
  return (
    <View style={styles.sectionStack}>
      {cycles.length === 0 ? (
        <View style={styles.cardBox}>
          <Text style={[styles.mutedText, isTamil && styles.tamilBody]}>
            {isTamil ? 'பருவ சாகுபடி வரலாறு இன்னும் இல்லை.' : 'No recorded crop seasons yet.'}
          </Text>
        </View>
      ) : (
        cycles.map((c) => {
          const entryCount = events.filter((e) => e.cycleId === c.cycleId).length;
          const harvestCount = c.harvestRecords?.length || 0;
          const startStr = new Date(c.plantingDate).toLocaleDateString('en-US', {
            month: 'short',
            year: 'numeric',
          });
          const endStr = c.actualHarvestDate
            ? new Date(c.actualHarvestDate).toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              })
            : isTamil
            ? 'நடப்பில்'
            : 'Ongoing';

          return (
            <Pressable
              key={c.cycleId}
              onPress={() => onOpenCycle(c.cycleId)}
              style={styles.seasonCard}
            >
              <Image
                source={getCropImageSource(c.cropName)}
                style={styles.seasonImg}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.eventTitle, isTamil && styles.tamilBold]}>{c.cropName}</Text>
                <Text style={styles.mutedText}>
                  {startStr} – {endStr}
                </Text>
                <Text style={styles.eventCatLabel}>
                  {entryCount} {isTamil ? 'பதிவுகள்' : 'entries'} · {harvestCount}{' '}
                  {isTamil ? 'அறுவடைகள்' : 'harvests'} · {c.status}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          );
        })
      )}

      <Pressable style={styles.secondaryBtn} onPress={onStartNewSeason}>
        <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
          {isTamil ? '+ புதிய பருவத்தைத் தொடங்கு' : '+ Start a New Season'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionStack: { gap: 12 },
  cardBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mutedText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  statInline: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 12,
    backgroundColor: '#FAFDF9',
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
  },
  dateFilterRow: { flexDirection: 'row', gap: 8 },
  dateMiniInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 12,
    paddingHorizontal: 10,
    minHeight: 38,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#142A10',
    backgroundColor: '#FFFFFF',
  },
  chipRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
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
  dateGroup: { gap: 8 },
  dateGroupTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  eventCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
    alignItems: 'center',
  },
  eventThumb: { width: 64, height: 64, borderRadius: 12 },
  eventBody: { flex: 1, gap: 3 },
  eventTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badgePill: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeAuto: { backgroundColor: '#E0F2FE' },
  badgeText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5, color: '#164521' },
  badgeAutoText: { color: '#0369A1' },
  eventTime: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  eventTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  eventDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  eventFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventCatLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#164521' },
  editIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNavText: { fontSize: 20, color: '#164521', fontWeight: '700' },
  calTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  todayPill: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  todayPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#164521' },
  weekRow: { flexDirection: 'row' },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#536052',
  },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 2,
  },
  calCellSelected: { backgroundColor: '#164521' },
  calDayText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  calDaySelectedText: { color: '#FFFFFF' },
  calDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#08752B' },
  smallGreenBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  smallGreenBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  cropHeaderCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
  },
  cropHeaderImg: { width: 68, height: 68, borderRadius: 14 },
  cropHeaderTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  cropHeaderMeta: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  subTabRow: { flexDirection: 'row', gap: 6 },
  subTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabActive: { backgroundColor: '#164521' },
  subTabText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  subTabTextActive: { color: '#FFFFFF' },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  galleryTileWrap: { width: '48.5%', aspectRatio: 1.15, borderRadius: 14, overflow: 'hidden' },
  galleryTile: { width: '100%', height: '100%', borderRadius: 14 },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 24, 12, 0.92)',
    justifyContent: 'center',
    padding: 20,
  },
  viewerClose: {
    position: 'absolute',
    top: 44,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  viewerContent: { gap: 10, alignItems: 'center' },
  viewerImg: { width: '100%', height: 320, borderRadius: 16 },
  viewerTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#FFFFFF' },
  viewerCaption: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#E3E9DF', textAlign: 'center' },
  viewerDate: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#A3D95C' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statMiniCard: {
    width: '48.5%',
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 2,
  },
  statValue: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  statLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  seasonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  seasonImg: { width: 58, height: 58, borderRadius: 12 },
  chevron: { fontSize: 22, color: '#536052', fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  emptyImg: { width: '100%', height: 156 },
  emptyBody: { padding: 18, gap: 10 },
  emptyTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  emptyDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#164521' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
