import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  askAgriAssistant,
  type AgriAssistantResponse,
} from '../../services/agriAssistantService';
import { checkIsOnline } from '../../services/sync/syncService';
import {
  AssistantSourceReferencesCard,
  AssistantStructuredResultCard,
  AssistantWarningCard,
} from './AssistantStructuredCards';

const BUTTON_SIZE = 60;
const EDGE_MARGIN = 16;
const BOTTOM_NAV_CLEARANCE = 90;
const TOP_HEADER_CLEARANCE = 110;
const TAP_THRESHOLD_PX = 6;

const WELCOME_BG = require('../../assets/images/assistant/assistant-welcome-background.webp');
const ROBOT_MASCOT = require('../../assets/images/assistant/assistant-robot-mascot.png');
const SHORTCUT_MY_CROPS = require('../../assets/images/assistant/assistant-my-crops.webp');
const SHORTCUT_TODAY_TASKS = require('../../assets/images/assistant/assistant-today-tasks.webp');
const SHORTCUT_CROP_HEALTH = require('../../assets/images/assistant/assistant-crop-health.webp');

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  status?: 'ok' | 'offline' | 'unavailable' | 'error' | 'auth_expired' | 'timeout';
  response?: AgriAssistantResponse;
  retryQuestion?: string;
  retryExplicitTool?: string | null;
}

function formatSafetyWarning(code: string, isTamil: boolean): string {
  switch (code) {
    case 'SOIL_MEASUREMENTS_ONLY_NO_AUTO_DOSAGE':
      return isTamil
        ? 'மண் அளவீடுகள் மட்டுமே; தானியங்கி உர அளவு பரிந்துரைக்கப்படவில்லை.'
        : 'Soil measurements only; automatic fertilizer dosage is not prescribed.';
    case 'NO_PREGNANCY_INFERENCE_FROM_BREEDING_DATES':
      return isTamil
        ? 'இனப்பெருக்கத் தேதிகளிலிருந்து கர்ப்ப நிலை கணிக்கப்படாது.'
        : 'Pregnancy status is not inferred from breeding dates.';
    case 'NO_VETERINARY_PRESCRIPTIONS':
      return isTamil
        ? 'கால்நடை மருந்து பரிந்துரைகள் வழங்கப்படாது; மருத்துவரை அணுகவும்.'
        : 'Veterinary medications are not prescribed; consult a veterinarian.';
    case 'MUTATION_TOOL_BLOCKED_IN_AI5':
    case 'READ_ONLY_POLICY_ENFORCED':
      return isTamil
        ? 'பாதுகாப்புக் காரணமாக படிக்க-மட்டுமே தரவு மட்டுமே இயக்கப்படுகிறது.'
        : 'Read-only safety mode: write actions are disabled in chat.';
    case 'CROSS_FARM_ACCESS_DENIED':
      return isTamil
        ? 'அங்கீகரிக்கப்படாத பண்ணை அணுகல் தடுக்கப்பட்டது.'
        : 'Unauthorized farm access blocked.';
    default:
      return code;
  }
}

function RobotAvatarSvg({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 54 54" fill="none">
      <Defs>
        <RadialGradient id="aiGradSmall" cx="50%" cy="35%" r="65%">
          <Stop offset="0%" stopColor="#2A7C3D" />
          <Stop offset="100%" stopColor="#142A10" />
        </RadialGradient>
      </Defs>
      <Circle cx="27" cy="27" r="26.5" fill="url(#aiGradSmall)" />
      <Path
        d="M27 16C27 10.2 31.6 6.5 36.8 6.5C36.8 12.2 32.8 16 27 16Z"
        fill="#A3D95C"
      />
      <Path
        d="M27 16C27 11.4 23.2 8.2 18.6 8.2C18.6 12.8 22.4 16 27 16Z"
        fill="#C8EE8B"
      />
      <Path
        d="M17.5 20.5C17.5 18 19.5 16 22 16H32C34.5 16 36.5 18 36.5 20.5V28.5C36.5 31 34.5 33 32 33H22C19.5 33 17.5 31 17.5 28.5V20.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.4"
      />
      <Circle cx="23" cy="24.5" r="2.1" fill="#A3D95C" />
      <Circle cx="31" cy="24.5" r="2.1" fill="#A3D95C" />
      <Path
        d="M20 40.5V38.5M23.5 42V37.5M27 43V36.5M30.5 42V37.5M34 40.5V38.5"
        stroke="#A3D95C"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function FloatingKrishiAI() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { activeFarmId, activeFarm } = useFarm();
  const { language, t } = useLanguage();
  const [chatLang, setChatLang] = useState<'en' | 'ta'>(language === 'ta' ? 'ta' : 'en');
  const isTamil = chatLang === 'ta';

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [sessionNonce, setSessionNonce] = useState(1);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const popupAnim = useRef(new Animated.Value(0)).current;
  const requestEpochRef = useRef(0);
  const inFlightRef = useRef(false);
  const prevFarmIdRef = useRef<string | null | undefined>(activeFarmId);
  const prevUserIdRef = useRef<string | null | undefined>(session?.user?.id);

  // Reset farm-scoped context when switching farms; invalidate pending requests
  useEffect(() => {
    if (prevFarmIdRef.current !== activeFarmId) {
      prevFarmIdRef.current = activeFarmId;
      requestEpochRef.current += 1;
      inFlightRef.current = false;
      setIsSending(false);
      setMessages([]);
      setSessionNonce((n) => n + 1);
    }
  }, [activeFarmId]);

  // Clear private state on logout or user switch
  useEffect(() => {
    const currentUserId = session?.token ? session?.user?.id : null;
    if (prevUserIdRef.current !== currentUserId) {
      prevUserIdRef.current = currentUserId;
      requestEpochRef.current += 1;
      inFlightRef.current = false;
      setIsSending(false);
      setMessages([]);
      setDraftText('');
      setIsOpen(false);
      setSessionNonce((n) => n + 1);
    }
  }, [session?.token, session?.user?.id]);

  useEffect(() => {
    setChatLang(language === 'ta' ? 'ta' : 'en');
  }, [language]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const s2 = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  useEffect(() => {
    Animated.timing(popupAnim, {
      toValue: isOpen ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [isOpen, popupAnim]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setIsOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [isOpen]);

  const bounds = useMemo(() => {
    const minX = EDGE_MARGIN;
    const maxX = Math.max(minX, width - BUTTON_SIZE - EDGE_MARGIN);
    const minY = Math.max(TOP_HEADER_CLEARANCE, insets.top + 88);
    const maxY = Math.max(minY, height - BUTTON_SIZE - BOTTOM_NAV_CLEARANCE - insets.bottom);
    return { minX, maxX, minY, maxY };
  }, [height, insets.bottom, insets.top, width]);

  const initialX = bounds.maxX;
  const initialY = bounds.maxY;

  const pan = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;
  const currentPos = useRef({ x: initialX, y: initialY });
  const dragStartPos = useRef({ x: initialX, y: initialY });

  const clamp = (val: number, min: number, max: number) => Math.min(Math.max(val, min), max);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStartPos.current = { ...currentPos.current };
        },
        onPanResponderMove: (_evt, gestureState) => {
          const nextX = clamp(dragStartPos.current.x + gestureState.dx, bounds.minX, bounds.maxX);
          const nextY = clamp(dragStartPos.current.y + gestureState.dy, bounds.minY, bounds.maxY);
          currentPos.current = { x: nextX, y: nextY };
          pan.setValue({ x: nextX, y: nextY });
        },
        onPanResponderRelease: (_evt, gestureState) => {
          const movedDistance = Math.hypot(gestureState.dx, gestureState.dy);
          if (movedDistance < TAP_THRESHOLD_PX) {
            setIsOpen(true);
            return;
          }

          const midX = (bounds.minX + bounds.maxX) / 2;
          const snapX = currentPos.current.x < midX ? bounds.minX : bounds.maxX;
          const snapY = clamp(currentPos.current.y, bounds.minY, bounds.maxY);
          currentPos.current = { x: snapX, y: snapY };

          Animated.spring(pan, {
            toValue: { x: snapX, y: snapY },
            useNativeDriver: false,
            friction: 7,
            tension: 60,
          }).start();
        },
      }),
    [bounds.maxX, bounds.maxY, bounds.minX, bounds.minY, pan]
  );

  const sendQuestion = async (rawQuestion: string, explicitTool: string | null = null) => {
    const clean = rawQuestion.trim();
    if (!clean || isSending || inFlightRef.current) return;

    inFlightRef.current = true;
    const myEpoch = requestEpochRef.current;
    const sessionId = `mobile_${activeFarmId || 'nofarm'}_${sessionNonce}`;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setDraftText('');
    setIsSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);

    try {
      const online = await checkIsOnline().catch(() => false);
      if (myEpoch !== requestEpochRef.current) return;
      if (!online) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            status: 'offline',
            text: isTamil
              ? 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். முழு வேளாண் உதவியாளருக்கு இணைய இணைப்பு தேவை.'
              : 'You are currently offline. Live Farm Assistant responses require an internet connection.',
            retryQuestion: clean,
            retryExplicitTool: explicitTool,
          },
        ]);
        return;
      }

      if (!session?.token || !session?.user?.id) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            status: 'auth_expired',
            text: isTamil
              ? 'உங்கள் உள்நுழைவு அமர்வு காலாவதியானது. மீண்டும் உள்நுழையவும்.'
              : 'Your session is missing or expired. Please sign in again.',
          },
        ]);
        return;
      }

      const res = await askAgriAssistant({
        token: session.token,
        userId: session.user.id,
        farmId: activeFarmId || null,
        sessionId,
        language: chatLang,
        question: clean,
        explicitTool,
      });

      if (myEpoch !== requestEpochRef.current) return;

      if (res.errorType === 'auth_expired') {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            status: 'auth_expired',
            text: isTamil
              ? 'அங்கீகார அமர்வு காலாவதியானது. மீண்டும் உள்நுழையவும்.'
              : 'Authentication expired. Please sign in again to continue.',
          },
        ]);
        return;
      }

      if (res.errorType === 'timeout' || res.errorType === 'backend_unavailable' || res.mode === 'device_offline') {
        const offlineNote = res.claims?.[0]?.text || '';
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            status: res.errorType === 'timeout' ? 'timeout' : 'unavailable',
            text:
              res.errorType === 'timeout'
                ? isTamil
                  ? 'சேவையக பதில் நேரம் முடிந்தது. மீண்டும் முயற்சிக்கவும்.'
                  : 'Request timed out while contacting the Farm Assistant. Please retry.'
                : isTamil
                  ? `பண்ணை உதவியாளர் சேவை தற்போது கிடைக்கவில்லை.${offlineNote ? `\n\nஆஃப்லைன் குறிப்பு: ${offlineNote}` : ''}`
                  : `Farm Assistant backend is currently unavailable.${offlineNote ? `\n\nOffline note: ${offlineNote}` : ''}`,
            response: res,
            retryQuestion: clean,
            retryExplicitTool: explicitTool,
          },
        ]);
        return;
      }

      const combinedText = res.answer || res.claims.map((c) => c.text).join('\n\n');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          status: 'ok',
          text:
            combinedText ||
            (isTamil
              ? 'இந்தக் கேள்விக்கு போதுமான சரிபார்க்கப்பட்ட ஆதாரம் இல்லை.'
              : 'Insufficient verified agricultural evidence for this question.'),
          response: res,
        },
      ]);
    } catch {
      if (myEpoch !== requestEpochRef.current) return;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          status: 'error',
          text: isTamil
            ? 'சேவை இணைப்பில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.'
            : 'Unable to reach Farm Assistant service. Please retry.',
          retryQuestion: clean,
          retryExplicitTool: explicitTool,
        },
      ]);
    } finally {
      if (myEpoch === requestEpochRef.current) {
        inFlightRef.current = false;
        setIsSending(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    }
  };

  const handleClearChat = () => {
    requestEpochRef.current += 1;
    inFlightRef.current = false;
    setIsSending(false);
    setMessages([]);
    setSessionNonce((n) => n + 1);
  };

  const handleClose = () => {
    requestEpochRef.current += 1;
    inFlightRef.current = false;
    setIsSending(false);
    setIsOpen(false);
    setMessages([]);
    setDraftText('');
    setSessionNonce((n) => n + 1);
  };

  const popupWidth = Math.min(width >= 600 ? 440 : 400, Math.max(288, Math.round(width - 20)));
  const popupRight = width < 360 ? Math.max(10, Math.round((width - popupWidth) / 2)) : EDGE_MARGIN;
  const bottomOffset =
    keyboardHeight > 0
      ? keyboardHeight + 12
      : BOTTOM_NAV_CLEARANCE + Math.max(insets.bottom, 6);
  const availablePopupHeight = Math.max(
    240,
    height - bottomOffset - Math.max(insets.top, 12) - 8
  );
  const maxPopupHeight = Math.min(
    availablePopupHeight,
    Math.max(280, Math.min(520, Math.round(height * 0.58)))
  );

  const shortcuts = [
    {
      id: 'crops',
      title: isTamil ? 'என் பயிர்கள்' : 'My Crops',
      image: SHORTCUT_MY_CROPS,
      question: isTamil ? 'என் பயிர்கள் எப்படி உள்ளன?' : 'How are my crops doing?',
      explicitTool: 'list_active_crops',
    },
    {
      id: 'tasks',
      title: isTamil ? 'இன்றைய பணிகள்' : "Today's Tasks",
      image: SHORTCUT_TODAY_TASKS,
      question: isTamil ? 'இன்று நான் என்ன செய்ய வேண்டும்?' : 'What should I do today?',
      explicitTool: 'get_farm_tasks',
    },
    {
      id: 'health',
      title: isTamil ? 'பயிர் ஆரோக்கியம்' : 'Crop Health',
      image: SHORTCUT_CROP_HEALTH,
      question: isTamil
        ? 'என் பயிர் ஆரோக்கியத்தைச் சரிபார்க்க உதவ முடியுமா?'
        : 'Can you help me check my crop health?',
      explicitTool: null,
    },
  ];

  const extraChips = [
    {
      id: 'weather',
      label: isTamil ? 'வானிலை' : 'Weather',
      question: isTamil ? 'இன்றைய பண்ணை வானிலை என்ன?' : 'What is the current weather on my farm?',
      explicitTool: 'get_farm_weather',
    },
    {
      id: 'soil',
      label: isTamil ? 'மண் அறிக்கை' : 'Soil Report',
      question: isTamil ? 'சமீபத்திய மண் அறிக்கையைக் காட்டு' : 'Show my latest soil report',
      explicitTool: 'get_latest_soil_report',
    },
    {
      id: 'market',
      label: isTamil ? 'சந்தை விலை' : 'Market',
      question: isTamil ? 'சமீபத்திய சந்தை விலை என்ன?' : 'Show latest market prices',
      explicitTool: 'get_market_prices',
    },
    {
      id: 'livestock',
      label: isTamil ? 'கால்நடை' : 'Livestock',
      question: isTamil ? 'கால்நடை மற்றும் தீவன சுருக்கம்' : 'Show my livestock summary',
      explicitTool: 'get_livestock_summary',
    },
  ];

  return (
    <>
      {!isOpen ? (
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.floatingContainer,
            { transform: [{ translateX: pan.x }, { translateY: pan.y }] },
          ]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t.home.aiButtonA11y}
        >
          <View style={styles.outerRing}>
            <View style={styles.innerCircle}>
              <RobotAvatarSvg size={53} />
            </View>
          </View>
        </Animated.View>
      ) : null}

      {isOpen ? (
        <Animated.View
          style={[
            styles.popupOverlay,
            {
              width: popupWidth,
              height: maxPopupHeight,
              right: popupRight,
              bottom: bottomOffset,
              opacity: popupAnim,
              transform: [
                {
                  translateY: popupAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {/* Header (#17532E) */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconRing}>
                <RobotAvatarSvg size={28} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {isTamil ? 'பண்ணை உதவியாளர்' : 'Farm Assistant'}
                </Text>
                {activeFarm?.name ? (
                  <Text style={styles.headerFarmSub} numberOfLines={1}>
                    {activeFarm.name}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.headerRight}>
              {messages.length > 0 ? (
                <Pressable
                  onPress={handleClearChat}
                  style={styles.langSwitch}
                  accessibilityRole="button"
                  accessibilityLabel="Clear conversation"
                >
                  <Text style={styles.langSwitchText}>{isTamil ? 'அழி' : 'Clear'}</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => setChatLang((prev) => (prev === 'en' ? 'ta' : 'en'))}
                style={styles.langSwitch}
                accessibilityRole="button"
                accessibilityLabel="Toggle language"
              >
                <Text style={styles.langSwitchText}>{chatLang === 'en' ? 'தமிழ்' : 'EN'}</Text>
              </Pressable>

              <Pressable
                onPress={() => setIsOpen(false)}
                style={styles.headerBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Minimize"
              >
                <Text style={styles.headerBtnText}>—</Text>
              </Pressable>

              <Pressable
                onPress={handleClose}
                style={styles.headerBtn}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Text style={styles.headerBtnText}>✕</Text>
              </Pressable>
            </View>
          </View>

          {/* Body: Welcome + Shortcuts OR Conversation */}
          <ScrollView
            ref={scrollRef}
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={styles.welcomeWrap}>
                {/* Welcome Hero Banner (~104px) */}
                <View style={styles.heroBanner}>
                  <Image source={WELCOME_BG} style={styles.heroBg} contentFit="cover" />
                  <LinearGradient
                    colors={['rgba(16,46,24,0.78)', 'rgba(16,46,24,0.22)']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.heroScrim}
                  />
                  <View style={styles.heroTextCol}>
                    <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? 'வணக்கம்!' : 'Vanakkam!'}
                    </Text>
                    <Text style={[styles.heroSub, isTamil && styles.tamilBody]} numberOfLines={2}>
                      {isTamil
                        ? 'உங்கள் பண்ணைக்கு எவ்வாறு உதவலாம்?'
                        : 'How can I help your farm?'}
                    </Text>
                  </View>
                  <Image
                    source={ROBOT_MASCOT}
                    style={styles.mascotImg}
                    contentFit="contain"
                  />
                </View>

                {/* 3 Quick Suggestion Cards */}
                <View style={styles.shortcutsList}>
                  {shortcuts.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => void sendQuestion(item.question, item.explicitTool)}
                      style={({ pressed }) => [
                        styles.shortcutCard,
                        pressed && styles.shortcutPressed,
                      ]}
                    >
                      <Image
                        source={item.image}
                        style={styles.shortcutThumb}
                        contentFit="cover"
                      />
                      <Text
                        style={[styles.shortcutTitle, isTamil && styles.tamilBold]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text style={styles.shortcutChevron}>›</Text>
                    </Pressable>
                  ))}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {extraChips.map((chip) => (
                    <Pressable
                      key={chip.id}
                      onPress={() => void sendQuestion(chip.question, chip.explicitTool)}
                      style={({ pressed }) => [styles.chipBtn, pressed && styles.shortcutPressed]}
                    >
                      <Text style={[styles.chipText, isTamil && styles.tamilBody]}>
                        {chip.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.chatList}>
                {messages.map((msg) =>
                  msg.role === 'user' ? (
                    <View key={msg.id} style={styles.userBubble}>
                      <Text style={[styles.userText, isTamil && styles.tamilBody]}>{msg.text}</Text>
                    </View>
                  ) : (
                    <View key={msg.id} style={styles.assistantRow}>
                      <View style={styles.smallBotAvatar}>
                        <RobotAvatarSvg size={24} />
                      </View>
                      <View style={styles.assistantBubble}>
                        <Text style={[styles.assistantText, isTamil && styles.tamilBody]}>
                          {msg.text}
                        </Text>
                        {msg.response?.structuredData ? (
                          <AssistantStructuredResultCard
                            data={msg.response.structuredData}
                            isTamil={isTamil}
                          />
                        ) : null}
                        {msg.response?.clarificationQuestion &&
                        msg.response.clarificationQuestion !== msg.text ? (
                          <AssistantWarningCard
                            message={msg.response.clarificationQuestion}
                            isTamil={isTamil}
                          />
                        ) : null}
                        {msg.response?.safetyWarnings && msg.response.safetyWarnings.length > 0 ? (
                          <AssistantWarningCard
                            message={msg.response.safetyWarnings
                              .map((w) => formatSafetyWarning(w, isTamil))
                              .join(' • ')}
                            isTamil={isTamil}
                          />
                        ) : null}
                        {msg.response?.sources && msg.response.sources.length > 0 ? (
                          <AssistantSourceReferencesCard
                            sources={msg.response.sources}
                            isTamil={isTamil}
                          />
                        ) : null}
                        {msg.status && msg.status !== 'ok' ? (
                          <AssistantWarningCard
                            message={
                              isTamil
                                ? 'சேவை நிலை: நேரடி சேவையக பதில் கிடைக்கவில்லை.'
                                : 'Service notice: live backend response was not received.'
                            }
                            isTamil={isTamil}
                          />
                        ) : null}
                        {msg.retryQuestion ? (
                          <Pressable
                            onPress={() =>
                              void sendQuestion(msg.retryQuestion!, msg.retryExplicitTool || null)
                            }
                            style={styles.retryBtn}
                          >
                            <Text style={[styles.retryText, isTamil && styles.tamilBold]}>
                              {isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  )
                )}

                {isSending ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#195C32" />
                    <Text style={[styles.loadingText, isTamil && styles.tamilBody]}>
                      {isTamil ? 'பதிலை சரிபார்க்கிறது...' : 'Checking verified guidance...'}
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>

          {/* Fixed Bottom Composer */}
          <View style={styles.composerRow}>
            <TextInput
              value={draftText}
              onChangeText={setDraftText}
              placeholder={
                isTamil
                  ? 'தமிழ் / ஆங்கிலத்தில் கேளுங்கள்...'
                  : 'Ask in English or Tamil...'
              }
              placeholderTextColor="#6B756D"
              multiline
              maxLength={400}
              style={[styles.input, isTamil && styles.tamilBody]}
            />
            <Pressable
              onPress={() => void sendQuestion(draftText)}
              disabled={!draftText.trim() || isSending}
              style={[
                styles.sendBtn,
                (!draftText.trim() || isSending) && styles.sendBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send"
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"
                  stroke="#FFFFFF"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    zIndex: 50,
  },
  outerRing: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#A3D95C',
    padding: 3.5,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 8,
  },
  innerCircle: {
    flex: 1,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupOverlay: {
    position: 'absolute',
    zIndex: 60,
    backgroundColor: '#F8FAF7',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E1E8DF',
    overflow: 'hidden',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 14,
  },
  header: {
    backgroundColor: '#17532E',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  headerIconRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#A3D65C',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langSwitch: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  langSwitchText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  headerBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: '#F8FAF7',
  },
  bodyContent: {
    padding: 12,
    gap: 10,
  },
  welcomeWrap: {
    gap: 10,
  },
  heroBanner: {
    height: 104,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroTextCol: {
    flex: 1,
    paddingRight: 78,
    gap: 3,
  },
  heroTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
  },
  heroSub: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#F1F7EE',
  },
  mascotImg: {
    position: 'absolute',
    right: 4,
    bottom: 0,
    width: 82,
    height: 92,
  },
  shortcutsList: {
    gap: 8,
  },
  shortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 8,
    gap: 10,
  },
  shortcutPressed: {
    backgroundColor: '#EDF6E5',
  },
  shortcutThumb: {
    width: 48,
    height: 44,
    borderRadius: 10,
  },
  shortcutTitle: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#15291B',
  },
  shortcutChevron: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 18,
    color: '#195C32',
    paddingRight: 4,
  },
  chatList: {
    gap: 10,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    backgroundColor: '#E4F2D7',
    borderRadius: 16,
    borderBottomRightRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  userText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 19,
    color: '#15291B',
  },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    maxWidth: '92%',
  },
  smallBotAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    overflow: 'hidden',
    marginTop: 2,
  },
  assistantBubble: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E1E8DF',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  assistantText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18.5,
    color: '#15291B',
  },
  retryBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#E4F2D7',
  },
  retryText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#195C32',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  loadingText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#6B756D',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E1E8DF',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 86,
    backgroundColor: '#F8FAF7',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E1E8DF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#15291B',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#195C32',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#B8C9BC',
  },
  headerFarmSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 10.5,
    color: '#CFE8D4',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 2,
    paddingBottom: 2,
  },
  chipBtn: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#CBE0C1',
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: '#17532E',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
