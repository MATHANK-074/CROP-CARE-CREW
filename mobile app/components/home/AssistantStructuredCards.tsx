import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AssistantStructuredData } from '../../services/agriAssistantService';

export interface SourceReferenceItem {
  sourceId: string;
  title: string;
  publisher?: string;
}

export interface TaskPreviewItem {
  title: string;
  dueLabel?: string;
  cropName?: string;
}

export interface SoilSummaryItem {
  label: string;
  value: string;
}

export function AssistantSourceReferencesCard({
  sources,
  isTamil,
}: {
  sources: SourceReferenceItem[];
  isTamil?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!sources || sources.length === 0) return null;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.expandHeader}
        accessibilityRole="button"
      >
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil
            ? `வேளாண் ஆதாரங்கள் (${sources.length})`
            : `Agricultural Sources (${sources.length})`}
        </Text>
        <Text style={styles.expandIcon}>{expanded ? '▲' : '▼'}</Text>
      </Pressable>
      {expanded
        ? sources.map((s) => (
            <Text key={s.sourceId} style={[styles.cardLine, isTamil && styles.tamilBody]}>
              {`• ${s.title}${s.publisher ? ` (${s.publisher})` : ''}`}
            </Text>
          ))
        : null}
    </View>
  );
}

export function AssistantTaskPreviewCard({
  tasks,
  isTamil,
}: {
  tasks: TaskPreviewItem[];
  isTamil?: boolean;
}) {
  if (!tasks || tasks.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'பண்ணை பணிகள்' : 'Farm Tasks'}
      </Text>
      {tasks.map((t, idx) => (
        <Text key={idx} style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {`• ${t.title}${t.dueLabel ? ` (${t.dueLabel})` : ''}`}
        </Text>
      ))}
    </View>
  );
}

export function AssistantSoilSummaryCard({
  items,
  isTamil,
}: {
  items: SoilSummaryItem[];
  isTamil?: boolean;
}) {
  if (!items || items.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
        {isTamil ? 'மண் அறிக்கை சுருக்கம்' : 'Soil Report Summary'}
      </Text>
      {items.map((item, idx) => (
        <Text key={idx} style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {`${item.label}: ${item.value}`}
        </Text>
      ))}
    </View>
  );
}

export function AssistantStructuredResultCard({
  data,
  isTamil,
}: {
  data: AssistantStructuredData;
  isTamil?: boolean;
}) {
  if (!data) return null;

  if (data.type === 'weather') {
    const isForecast = data.mode === 'forecast';
    const timeLabel = data.timestamp ? data.timestamp.slice(0, 16).replace('T', ' ') : '';
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil
            ? `${data.farmName} — ${isForecast ? 'வானிலை முன்னறிவிப்பு' : 'தற்போதைய வானிலை'}`
            : `${data.farmName} — ${isForecast ? 'Weather Forecast' : 'Current Weather'}`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {isTamil ? `தேதி: ${data.date}` : `Date: ${data.date}`}
        </Text>
        {isForecast ? (
          <>
            <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
              {isTamil
                ? `வெப்பநிலை: ${data.tempMin ?? '--'}–${data.tempMax ?? '--'}°C`
                : `Temp: ${data.tempMin ?? '--'}–${data.tempMax ?? '--'}°C`}
            </Text>
            <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
              {isTamil
                ? `மழை வாய்ப்பு: ${data.rainProbability ?? '--'}% (${data.rainMm ?? '--'} mm)`
                : `Rain probability: ${data.rainProbability ?? '--'}% (${data.rainMm ?? '--'} mm)`}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
              {isTamil
                ? `வெப்பநிலை: ${data.tempCurrent ?? '--'}°C | ஈரப்பதம்: ${data.humidity ?? '--'}%`
                : `Temp: ${data.tempCurrent ?? '--'}°C | Humidity: ${data.humidity ?? '--'}%`}
            </Text>
            {data.windSpeed != null ? (
              <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
                {isTamil ? `காற்று: ${data.windSpeed} km/h` : `Wind: ${data.windSpeed} km/h`}
              </Text>
            ) : null}
          </>
        )}
        <Text style={styles.metaText}>{`${data.source} • ${timeLabel}`}</Text>
      </View>
    );
  }

  if (data.type === 'crops') {
    if (!data.crops.length) return null;
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? `${data.farmName} — செயலில் உள்ள பயிர்கள்` : `${data.farmName} — Active Crops`}
        </Text>
        {data.crops.map((c, idx) => (
          <Text key={idx} style={[styles.cardLine, isTamil && styles.tamilBody]}>
            {`• ${c.cropName}${c.currentStage ? ` (${c.currentStage})` : ''}`}
          </Text>
        ))}
      </View>
    );
  }

  if (data.type === 'tasks') {
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? `${data.farmName} — பணிகள்` : `${data.farmName} — Tasks`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {isTamil
            ? `இன்று நிலுவை: ${data.pendingToday} | முடிந்தன: ${data.completedToday} | முந்தைய நிலுவை: ${data.overdue}`
            : `Pending today: ${data.pendingToday} | Completed: ${data.completedToday} | Overdue: ${data.overdue}`}
        </Text>
        {data.tasks.map((title, idx) => (
          <Text key={idx} style={[styles.cardLine, isTamil && styles.tamilBody]}>
            {`• ${title}`}
          </Text>
        ))}
      </View>
    );
  }

  if (data.type === 'soil') {
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? `${data.farmName} — மண் அறிக்கை` : `${data.farmName} — Soil Report`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {`pH: ${data.ph ?? '--'} | EC: ${data.ec ?? '--'}${data.ecUnit ? ` ${data.ecUnit}` : ''} | OC: ${data.organicCarbon ?? '--'}%`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {`N: ${data.n ?? '--'} | P: ${data.p ?? '--'} | K: ${data.k ?? '--'} (${data.npkUnit})`}
        </Text>
        <Text style={styles.metaText}>{`${data.source} • ${data.sampleDate}`}</Text>
      </View>
    );
  }

  if (data.type === 'market') {
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {`${data.commodity}${data.market ? ` — ${data.market}` : ''}`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {isTamil
            ? `சராசரி விலை: ₹${data.modalPricePerKg ?? '--'}/kg (குறை: ₹${data.minPricePerKg ?? '--'}, அதிக: ₹${data.maxPricePerKg ?? '--'})`
            : `Modal: ₹${data.modalPricePerKg ?? '--'}/kg (Min: ₹${data.minPricePerKg ?? '--'}, Max: ₹${data.maxPricePerKg ?? '--'})`}
        </Text>
        <Text style={styles.metaText}>
          {`${isTamil ? 'பதிவு தேதி' : 'Observation date'}: ${data.observationDate}${
            data.isStale ? (isTamil ? ' (பழைய பதிவு)' : ' (dated observation)') : ''
          }`}
        </Text>
      </View>
    );
  }

  if (data.type === 'livestock') {
    return (
      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? `${data.farmName} — கால்நடை சுருக்கம்` : `${data.farmName} — Livestock Summary`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {isTamil
            ? `கால்நடைகள்: ${data.animalCount} | தீவன வகைகள்: ${data.feedItemCount} (குறைவு: ${data.lowStockCount})`
            : `Animals: ${data.animalCount} | Feed items: ${data.feedItemCount} (${data.lowStockCount} low stock)`}
        </Text>
        <Text style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {isTamil
            ? `சமீபத்திய இனப்பெருக்க பதிவுகள்: ${data.recentBreedingCount} | பால் பதிவுகள்: ${data.recentMilkCount}`
            : `Recent breeding logs: ${data.recentBreedingCount} | Milk logs: ${data.recentMilkCount}`}
        </Text>
      </View>
    );
  }

  return null;
}

export function AssistantRecommendationCard({
  heading,
  lines,
  isTamil,
}: {
  heading: string;
  lines: string[];
  isTamil?: boolean;
}) {
  if (!lines || lines.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>{heading}</Text>
      {lines.map((line, idx) => (
        <Text key={idx} style={[styles.cardLine, isTamil && styles.tamilBody]}>
          {`• ${line}`}
        </Text>
      ))}
    </View>
  );
}

export function AssistantWarningCard({
  message,
  isTamil,
}: {
  message: string;
  isTamil?: boolean;
}) {
  if (!message) return null;
  return (
    <View style={styles.warnCard}>
      <Text style={[styles.warnText, isTamil && styles.tamilBody]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E8DF',
    borderRadius: 12,
    padding: 10,
    gap: 4,
    marginTop: 6,
  },
  expandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  expandIcon: {
    fontSize: 10,
    color: '#17532E',
  },
  cardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12,
    color: '#17532E',
    flexShrink: 1,
  },
  cardLine: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: '#15291B',
  },
  metaText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 10.5,
    color: '#5B6B5E',
    marginTop: 2,
  },
  warnCard: {
    backgroundColor: '#FEF7EA',
    borderWidth: 1,
    borderColor: '#F1DFBA',
    borderRadius: 10,
    padding: 8,
    marginTop: 6,
  },
  warnText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    lineHeight: 16,
    color: '#7A5410',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_400Regular',
  },
});
