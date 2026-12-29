import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircleIcon, CloseIcon, LocationPinIcon } from './HomeIcons';
import { useLanguage } from '../../hooks';
import type { FarmRecord } from '../../types/location';

interface FarmSelectorModalProps {
  visible: boolean;
  farms: FarmRecord[];
  activeFarmId: string | null;
  onSelectFarm: (farmId: string) => void;
  onAddFarm: () => void;
  onClose: () => void;
}

export function FarmSelectorModal({
  visible,
  farms,
  activeFarmId,
  onSelectFarm,
  onAddFarm,
  onClose,
}: FarmSelectorModalProps) {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={[styles.title, isTamil && styles.tamilBold]}>
                {t.home.selectFarmTitle}
              </Text>
              <Text style={[styles.subtitle, isTamil && styles.tamilBody]}>
                {t.home.selectFarmSubtitle}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <CloseIcon size={18} color="#142A10" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {farms.map((farm) => {
              const isSelected = farm.farmId === activeFarmId;
              const placeParts = [farm.village, farm.district].filter(Boolean);
              const placeText =
                placeParts.length > 0
                  ? placeParts.join(', ')
                  : typeof farm.latitude === 'number'
                  ? t.home.locationAdded
                  : t.home.locationNotAdded;

              return (
                <Pressable
                  key={farm.farmId}
                  onPress={() => {
                    onSelectFarm(farm.farmId);
                    onClose();
                  }}
                  style={[styles.farmRow, isSelected && styles.farmRowSelected]}
                >
                  <View style={styles.farmIcon}>
                    <LocationPinIcon
                      size={18}
                      color={isSelected ? '#164521' : '#52634D'}
                    />
                  </View>
                  <View style={styles.farmInfo}>
                    <Text style={[styles.farmName, isTamil && styles.tamilBold]}>
                      {farm.name}
                    </Text>
                    <Text style={[styles.farmPlace, isTamil && styles.tamilBody]}>
                      {placeText}
                    </Text>
                  </View>
                  {isSelected ? (
                    <CheckCircleIcon size={20} color="#164521" />
                  ) : (
                    <View style={styles.emptyRadio} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={styles.addFarmButton}
            onPress={() => {
              onClose();
              onAddFarm();
            }}
          >
            <Text style={[styles.addFarmText, isTamil && styles.tamilBold]}>
              {`+ ${t.home.addFarmAction}`}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 21, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '72%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  subtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#52634D',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    maxHeight: 280,
  },
  listContent: {
    gap: 10,
    paddingBottom: 12,
  },
  farmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
  },
  farmRowSelected: {
    backgroundColor: '#EDF6E5',
    borderColor: '#164521',
  },
  farmIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F4F8F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  farmInfo: {
    flex: 1,
  },
  farmName: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14.5,
    color: '#142A10',
  },
  farmPlace: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#52634D',
    marginTop: 1,
  },
  emptyRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#C5D3BE',
  },
  addFarmButton: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 50,
    paddingHorizontal: 18,
  },
  addFarmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
