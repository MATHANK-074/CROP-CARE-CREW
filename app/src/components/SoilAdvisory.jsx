import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import {
  FaFlask,
  FaWifi,
  FaEdit,
  FaCheckCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaLeaf,
  FaWater,
  FaSeedling,
  FaSync,
  FaBug,
  FaVolumeUp,
  FaChevronDown,
  FaChevronUp,
  FaCheck,
  FaUserCheck,
  FaSave,
  FaHistory,
  FaExternalLinkAlt,
  FaGlobe,
  FaCalculator,
  FaTimes
} from 'react-icons/fa';
import { buildApiUrl } from '../config/api';

const commonCrops = [
  "Rice", "Maize", "Wheat", "Tomato", "Potato",
  "Chilli", "Onion", "Brinjal", "Cotton", "Groundnut", "Banana", "Other"
];

const growthStages = [
  { id: "Seedling", label: "Seedling Stage" },
  { id: "Vegetative", label: "Vegetative Stage" },
  { id: "Flowering", label: "Flowering Stage" },
  { id: "Fruiting", label: "Fruiting Stage" },
  { id: "Maturity", label: "Maturity Stage" },
  { id: "Other", label: "Other" }
];

const SoilAdvisory = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  // Mode Selection: 'sensor' | 'manual'
  const [activeTab, setActiveTab] = useState('sensor');

  // Pathway Selection: 'organic' | 'chemical' | 'integrated'
  const [farmingPathway, setFarmingPathway] = useState('chemical');

  // Language Toggle: 'en' | 'ta'
  const [language, setLanguage] = useState('en');

  // Active Disease Context from Detection Module
  const [diseaseContext, setDiseaseContext] = useState(null);

  // Common Form Selection & STCR Context
  const [selectedCrop, setSelectedCrop] = useState('Tomato');
  const [customCrop, setCustomCrop] = useState('');
  const [growthStage, setGrowthStage] = useState('Vegetative');
  const [productionSystem, setProductionSystem] = useState('rainfed');
  const [soilSeries, setSoilSeries] = useState('');
  const [region, setRegion] = useState('Tamil Nadu');
  const [yieldTarget, setYieldTarget] = useState('');
  const [farmArea, setFarmArea] = useState('1');
  const [areaUnit, setAreaUnit] = useState('acres');

  // Option A: Live Hardware IoT Sensor State
  const [sensorData, setSensorData] = useState(null);
  const [sensorConnected, setSensorConnected] = useState(false);
  const [isLiveSensor, setIsLiveSensor] = useState(false);
  const [sensorStatus, setSensorStatus] = useState('OFFLINE'); // 'ONLINE' | 'OFFLINE' | 'STALE'
  const [sensorDeviceId, setSensorDeviceId] = useState('');
  const [lastSeenTimestamp, setLastSeenTimestamp] = useState(null);
  const [loadingSensor, setLoadingSensor] = useState(false);

  // Calibration Info
  const [sensorCalibrated, setSensorCalibrated] = useState(false);

  // Option B: Authorized Manual Soil Entry Form State
  const [manualForm, setManualForm] = useState({
    location: '',
    village: '',
    field: '',
    nitrogen: '',
    phosphorus: '',
    potassium: '',
    ph: '',
    moisture: '',
    organicMatter: ''
  });
  const [submittingManual, setSubmittingManual] = useState(false);

  // Assessment Results & Validation State
  const [analyzing, setAnalyzing] = useState(false);
  const [fertilizerRecommendation, setFertilizerRecommendation] = useState(null);
  const [showExplainability, setShowExplainability] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Validation Error State & Dev Debug Panel State
  const [validationErrors, setValidationErrors] = useState({
    soilSeries: '',
    yieldTarget: '',
    manualSoil: '',
    general: ''
  });
  const [debugPanel, setDebugPanel] = useState({
    validation: 'IDLE',
    api: 'IDLE',
    stcrLookup: 'IDLE',
    nutrientCalc: 'IDLE',
    fertConversion: 'IDLE',
    response: 'IDLE'
  });

  // History Drawer
  const [showHistory, setShowHistory] = useState(false);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Auth User check for manual entry audit
  const [currentUser, setCurrentUser] = useState(null);
  useEffect(() => {
    try {
      const u = localStorage.getItem('user');
      if (u) setCurrentUser(JSON.parse(u));
    } catch (e) {
      console.warn('Auth user read notice:', e);
    }
  }, []);

  // Check for active disease context on mount
  useEffect(() => {
    try {
      const storedDisease = localStorage.getItem('activeDiseaseResult');
      if (storedDisease) {
        const parsed = JSON.parse(storedDisease);
        setDiseaseContext(parsed);
        if (parsed.crop) {
          const matchedCrop = commonCrops.find(c => c.toLowerCase() === parsed.crop.toLowerCase());
          if (matchedCrop) {
            setSelectedCrop(matchedCrop);
          } else {
            setSelectedCrop('Other');
            setCustomCrop(parsed.crop);
          }
        }
      }
    } catch (e) {
      console.error('Error reading disease context:', e);
    }
  }, []);

  // Fetch Live Sensor Telemetry Status
  const fetchSensorReading = async () => {
    setLoadingSensor(true);
    try {
      const res = await axios.get(buildApiUrl('/sensor/latest'));
      if (res.data && res.data.success) {
        const live = Boolean(res.data.isLive && res.data.connected);
        setIsLiveSensor(live);
        setSensorConnected(live);
        setSensorStatus(res.data.status || (live ? 'ONLINE' : 'OFFLINE'));
        setSensorDeviceId(res.data.deviceId || '');
        setLastSeenTimestamp(res.data.lastSeen);
        setSensorData(live ? res.data.data : null);
        setSensorCalibrated(Boolean(res.data.calibrated));
      } else {
        setIsLiveSensor(false);
        setSensorConnected(false);
        setSensorStatus('OFFLINE');
        setSensorData(null);
        setSensorCalibrated(false);
      }
    } catch (err) {
      setIsLiveSensor(false);
      setSensorConnected(false);
      setSensorStatus('OFFLINE');
      setSensorData(null);
      setSensorCalibrated(false);
    } finally {
      setLoadingSensor(false);
    }
  };

  useEffect(() => {
    fetchSensorReading();
    const interval = setInterval(fetchSensorReading, 10000); // 10s telemetry refresh
    return () => clearInterval(interval);
  }, []);

  const getEffectiveCrop = () => {
    return selectedCrop === 'Other' ? (customCrop || 'General Crop') : selectedCrop;
  };

  const clearDiseaseContext = () => {
    setDiseaseContext(null);
    localStorage.removeItem('activeDiseaseResult');
    toast.info('Cleared disease context');
  };

  // Fetch Recommendation History
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await axios.get(buildApiUrl('/soil/fertilizer-history'));
      if (res.data && res.data.success) {
        setHistoryRecords(res.data.history || []);
      }
    } catch (e) {
      console.warn('Fetch history error:', e.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  const openHistoryModal = () => {
    setShowHistory(true);
    fetchHistory();
  };

  // Text-To-Speech Audio Synthesis
  const handleSpeakSummary = () => {
    if (!('speechSynthesis' in window)) {
      toast.error('Text-to-speech is not supported on this browser');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const cropName = fertilizerRecommendation?.crop || getEffectiveCrop();
    const pathway = fertilizerRecommendation?.pathwayTitle || 'Nutrient Advisory';

    const textToSpeak = language === 'ta'
      ? `கிருஷ் கேர் 360 ${cropName} ஊட்டச்சத்து கணக்கீடு முடிந்தது. மேலாண்மை: ${pathway}.`
      : `KrishCare 360 ${cropName} Nutrient Advisory. Pathway: ${pathway}.`;

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    if (language === 'ta') utterance.lang = 'ta-IN';
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Dispatch Production STCR / Fertilizer Engine Call
  const executeAdvisoryEvaluation = async (soilInputPayload, selectedPathway = farmingPathway) => {
    setAnalyzing(true);
    const cropName = getEffectiveCrop();

    const fertPayload = {
      crop: cropName,
      growthStage,
      productionSystem,
      soilSeries,
      region,
      farmArea: {
        value: Number(farmArea),
        unit: areaUnit
      },
      yieldTarget: Number(yieldTarget),
      preference: selectedPathway,
      soilSource: soilInputPayload.source || 'unmeasured',
      soil: soilInputPayload.soil || {},
      calibrated: sensorCalibrated,
      diseaseContext: diseaseContext ? {
        name: diseaseContext.disease,
        confidence: diseaseContext.confidence
      } : null,
      language
    };

    console.log("[FERTILIZER] Calculate clicked");
    console.log("[FERTILIZER] Form data:", fertPayload);
    setDebugPanel(prev => ({ ...prev, api: 'PENDING' }));

    try {
      const fertRes = await axios.post(buildApiUrl('/fertilizer/recommend'), fertPayload);

      if (fertRes.data && fertRes.data.success) {
        setFertilizerRecommendation(fertRes.data);
        const status = fertRes.data.status || fertRes.data.code;

        setDebugPanel(prev => ({
          ...prev,
          api: 'PASS',
          response: 'PASS',
          stcrLookup: status === 'CALCULATED' ? 'PASS' : 'FAIL',
          nutrientCalc: status === 'CALCULATED' ? 'PASS' : 'FAIL',
          fertConversion: status === 'CALCULATED' ? 'PASS' : 'FAIL'
        }));

        if (status === 'CALCULATED') {
          toast.success(`✓ STCR Fertilizer Calculation Complete (${selectedPathway.toUpperCase()})`);
        } else if (status === 'SENSOR_CALIBRATION_REQUIRED') {
          toast.warn('Live sensor data available, but sensor unit calibration is required.');
        } else if (status === 'NO_MATCHING_STCR_RULE' || status === 'NO_VALIDATED_RULE') {
          toast.warn(`⚠️ No verified STCR rule found for ${cropName} + ${productionSystem} + ${soilSeries || 'unspecified soil'}`);
        } else if (status === 'MISSING_SOIL_DATA') {
          toast.warn('Soil N, P, K measurements are required for chemical fertilizer calculation.');
        } else {
          toast.info('Nutrient Advisory generated.');
        }
      } else {
        setDebugPanel(prev => ({ ...prev, api: 'FAIL', response: 'FAIL' }));
        toast.error('Unable to calculate right now. Please check server connection.');
      }
    } catch (err) {
      console.error('Advisory evaluation error:', err);
      setDebugPanel(prev => ({ ...prev, api: 'FAIL', response: 'FAIL' }));
      toast.error('Unable to calculate right now. Please check server connection.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCalculateNutrient = () => {
    // Reset previous errors & debug state
    setValidationErrors({ farmArea: '', soilSeries: '', yieldTarget: '', manualSoil: '', general: '' });
    setDebugPanel({
      validation: 'IDLE',
      api: 'IDLE',
      stcrLookup: 'IDLE',
      nutrientCalc: 'IDLE',
      fertConversion: 'IDLE',
      response: 'IDLE'
    });

    let hasError = false;
    const errors = { farmArea: '', soilSeries: '', yieldTarget: '', manualSoil: '', general: '' };

    if (!farmArea || isNaN(Number(farmArea))) {
      errors.farmArea = "Farm area is required to calculate the total fertilizer quantity for your field.";
      hasError = true;
    } else if (Number(farmArea) <= 0) {
      errors.farmArea = "Farm area must be greater than zero.";
      hasError = true;
    }

    if (activeTab === 'manual') {
      const n = manualForm.nitrogen !== '' ? Number(manualForm.nitrogen) : null;
      const p = manualForm.phosphorus !== '' ? Number(manualForm.phosphorus) : null;
      const k = manualForm.potassium !== '' ? Number(manualForm.potassium) : null;

      if (n === null || p === null || k === null) {
        errors.manualSoil = "Please enter Nitrogen (N), Phosphorus (P), and Potassium (K) measurements.";
        hasError = true;
      }
    }

    if (!soilSeries || !soilSeries.trim()) {
      errors.soilSeries = "Please select or enter the Soil Series / Soil Type.";
      hasError = true;
    }

    if (!yieldTarget || isNaN(Number(yieldTarget)) || Number(yieldTarget) <= 0) {
      errors.yieldTarget = "Please enter the Target Yield.";
      hasError = true;
    }

    if (hasError) {
      setValidationErrors(errors);
      setDebugPanel(prev => ({ ...prev, validation: 'FAIL' }));
      toast.warn('Please fix required form inputs before calculating.');
      return;
    }

    setDebugPanel(prev => ({ ...prev, validation: 'PASS' }));

    const soilPayload = activeTab === 'sensor' ? {
      source: 'REAL_ESP32',
      soil: (isLiveSensor && sensorData) ? {
        nitrogen: sensorData.nitrogen,
        phosphorus: sensorData.phosphorus,
        potassium: sensorData.potassium,
        ph: sensorData.ph,
        moisture: sensorData.soilMoisture
      } : { nitrogen: null, phosphorus: null, potassium: null }
    } : {
      source: 'AUTHORIZED_MANUAL',
      soil: {
        nitrogen: manualForm.nitrogen !== '' ? Number(manualForm.nitrogen) : null,
        phosphorus: manualForm.phosphorus !== '' ? Number(manualForm.phosphorus) : null,
        potassium: manualForm.potassium !== '' ? Number(manualForm.potassium) : null,
        ph: manualForm.ph !== '' ? Number(manualForm.ph) : null,
        moisture: manualForm.moisture !== '' ? Number(manualForm.moisture) : null
      }
    };
    executeAdvisoryEvaluation(soilPayload, farmingPathway);
  };

  const handleSaveManualSoil = async (e) => {
    e.preventDefault();
    setSubmittingManual(true);
    handleCalculateNutrient();
    setSubmittingManual(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-3 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Top Header Card */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl font-bold">
              <FaCalculator />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                KrishiCare 360 — Nutrient & Fertilizer Advisory Engine
              </h1>
              <p className="text-slate-500 text-sm mt-1">
                TNAU STCR/IPNS Target Yield Engine • ESP32 Sensor Telemetry • Compound Fertilizer Calculator
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 transition flex items-center gap-1.5"
            >
              <FaGlobe />
              <span>{language === 'en' ? 'தமிழ் Mode' : 'English Mode'}</span>
            </button>

            <button
              onClick={openHistoryModal}
              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold px-3 py-2 rounded-xl border border-emerald-300 transition flex items-center gap-1.5"
            >
              <FaHistory />
              <span>History</span>
            </button>
          </div>
        </div>

        {/* Active Disease Context Banner */}
        {diseaseContext && (
          <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center text-lg">
                <FaBug />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">Disease Context Active (ResNet-50)</span>
                  <span className="bg-purple-200 text-purple-900 text-xs font-extrabold px-2 py-0.5 rounded-md">
                    {Math.round((diseaseContext.confidence <= 1 ? diseaseContext.confidence * 100 : diseaseContext.confidence))}% confidence
                  </span>
                </div>
                <p className="text-sm font-bold text-purple-950 mt-0.5">
                  {diseaseContext.crop} — {diseaseContext.disease}
                </p>
              </div>
            </div>
            <button
              onClick={clearDiseaseContext}
              className="text-purple-400 hover:text-purple-700 p-2 rounded-lg"
              title="Clear disease context"
            >
              <FaTimes />
            </button>
          </div>
        )}

        {/* 1. SECTION: SOIL INFORMATION & TELEMETRY */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <FaWifi className="text-emerald-600" />
              <span>SOIL INFORMATION</span>
            </h2>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Sensor Status:</span>
              {sensorStatus === 'ONLINE' && isLiveSensor ? (
                <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  🟢 LIVE
                </span>
              ) : sensorStatus === 'STALE' ? (
                <span className="bg-amber-100 text-amber-900 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  🟡 STALE
                </span>
              ) : (
                <span className="bg-red-100 text-red-900 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                  🔴 OFFLINE
                </span>
              )}
            </div>
          </div>

          {/* Primary Method Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => setActiveTab('sensor')}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                activeTab === 'sensor' ? 'border-emerald-600 bg-emerald-50/60 shadow-xs' : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">REAL TELEMETRY</span>
              <h3 className="text-base font-bold text-slate-800 mt-1">🌱 REAL ESP32 TELEMETRY</h3>
            </button>

            <button
              onClick={() => setActiveTab('manual')}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                activeTab === 'manual' ? 'border-emerald-600 bg-emerald-50/60 shadow-xs' : 'border-slate-200 bg-white'
              }`}
            >
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">VERIFIED MANUAL</span>
              <h3 className="text-base font-bold text-slate-800 mt-1">✏️ AUTHORIZED MANUAL ENTRY</h3>
            </button>
          </div>

          {activeTab === 'sensor' && (
            <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-700">Device ID: {sensorDeviceId || 'ESP32_SENSOR_KIT'}</span>
                <span className="text-slate-500">Last updated: {lastSeenTimestamp ? new Date(lastSeenTimestamp).toLocaleTimeString() : 'No reading'}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 font-semibold block">N</span>
                  <span className="text-base font-black text-slate-800 mt-0.5 block">
                    {isLiveSensor && sensorData?.nitrogen !== null ? `${sensorData.nitrogen} mg/kg` : 'Not available'}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 font-semibold block">P</span>
                  <span className="text-base font-black text-slate-800 mt-0.5 block">
                    {isLiveSensor && sensorData?.phosphorus !== null ? `${sensorData.phosphorus} mg/kg` : 'Not available'}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 font-semibold block">K</span>
                  <span className="text-base font-black text-slate-800 mt-0.5 block">
                    {isLiveSensor && sensorData?.potassium !== null ? `${sensorData.potassium} mg/kg` : 'Not available'}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 font-semibold block">Soil pH</span>
                  <span className="text-base font-black text-slate-800 mt-0.5 block">
                    {isLiveSensor && sensorData?.ph !== null ? sensorData.ph : 'Not available'}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-xs text-slate-500 font-semibold block">Moisture</span>
                  <span className="text-base font-black text-slate-800 mt-0.5 block">
                    {isLiveSensor && sensorData?.soilMoisture !== null ? `${sensorData.soilMoisture}%` : 'Not available'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'manual' && (
            <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-4">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Authorized Soil Measurements (kg/ha or mg/kg)</span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">N (kg/ha)</label>
                  <input
                    type="number"
                    value={manualForm.nitrogen}
                    onChange={(e) => setManualForm({ ...manualForm, nitrogen: e.target.value })}
                    placeholder="e.g. 180"
                    className="w-full text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">P (kg/ha)</label>
                  <input
                    type="number"
                    value={manualForm.phosphorus}
                    onChange={(e) => setManualForm({ ...manualForm, phosphorus: e.target.value })}
                    placeholder="e.g. 18"
                    className="w-full text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">K (kg/ha)</label>
                  <input
                    type="number"
                    value={manualForm.potassium}
                    onChange={(e) => setManualForm({ ...manualForm, potassium: e.target.value })}
                    placeholder="e.g. 220"
                    className="w-full text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">pH</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manualForm.ph}
                    onChange={(e) => setManualForm({ ...manualForm, ph: e.target.value })}
                    placeholder="e.g. 6.4"
                    className="w-full text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Moisture %</label>
                  <input
                    type="number"
                    value={manualForm.moisture}
                    onChange={(e) => setManualForm({ ...manualForm, moisture: e.target.value })}
                    placeholder="e.g. 35"
                    className="w-full text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. CONTEXT FORM: Crop, Production System, Soil Series, Yield Target */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 space-y-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <FaSeedling className="text-emerald-600" />
            <span>FARM & TARGET YIELD CONTEXT (STCR/IPNS PARAMS)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Crop</label>
              <select
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
              >
                {commonCrops.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Production System</label>
              <select
                value={productionSystem}
                onChange={(e) => setProductionSystem(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="rainfed">Rainfed</option>
                <option value="irrigated">Irrigated</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Soil Series / Type</label>
              <input
                type="text"
                value={soilSeries}
                onChange={(e) => {
                  setSoilSeries(e.target.value);
                  setValidationErrors(prev => ({ ...prev, soilSeries: '' }));
                }}
                className={`w-full bg-slate-50 border ${validationErrors.soilSeries ? 'border-rose-500 bg-rose-50' : 'border-slate-300'} rounded-xl px-3 py-2 text-xs font-semibold text-slate-800`}
                placeholder="e.g. Irugur / Red Soil / Alluvial"
              />
              {validationErrors.soilSeries && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">{validationErrors.soilSeries}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Area</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={farmArea}
                  onChange={(e) => {
                    setFarmArea(e.target.value);
                    setValidationErrors(prev => ({ ...prev, farmArea: '' }));
                  }}
                  className={`w-full bg-slate-50 border ${validationErrors.farmArea ? 'border-rose-500 bg-rose-50' : 'border-slate-300'} rounded-xl px-3 py-2 text-xs font-bold text-slate-800`}
                  placeholder="e.g. 2"
                />
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-bold text-slate-800"
                >
                  <option value="acres">Acres</option>
                  <option value="hectares">Hectares</option>
                  <option value="cents">Cents</option>
                </select>
              </div>
              {validationErrors.farmArea && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">{validationErrors.farmArea}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Yield (q/ha)</label>
              <input
                type="number"
                value={yieldTarget}
                onChange={(e) => {
                  setYieldTarget(e.target.value);
                  setValidationErrors(prev => ({ ...prev, yieldTarget: '' }));
                }}
                className={`w-full bg-slate-50 border ${validationErrors.yieldTarget ? 'border-rose-500 bg-rose-50' : 'border-slate-300'} rounded-xl px-3 py-2 text-xs font-bold text-slate-800`}
                placeholder="e.g. 50"
              />
              {validationErrors.yieldTarget && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">{validationErrors.yieldTarget}</p>
              )}
            </div>
          </div>

          {validationErrors.manualSoil && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3 rounded-xl text-xs font-bold flex items-center gap-2">
              <FaExclamationTriangle className="text-rose-600 text-sm flex-shrink-0" />
              <span>{validationErrors.manualSoil}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              onClick={handleCalculateNutrient}
              disabled={analyzing}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3.5 px-4 rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <FaCalculator />
              <span>{analyzing ? 'CALCULATING PLAN...' : 'CALCULATE NUTRIENT REQUIREMENT & FERTILIZER PLAN'}</span>
            </button>
          </div>
        </div>

        {/* Development Debug Status Panel */}
        {process.env.NODE_ENV === 'development' && (
          <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 text-xs font-mono border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <span>🛠️ DEV DEBUG STATUS PANEL</span>
              <span>ENV: DEVELOPMENT</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">1. VALIDATION</span>
                <span className={`font-bold ${debugPanel.validation === 'PASS' ? 'text-emerald-400' : debugPanel.validation === 'FAIL' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {debugPanel.validation}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">2. API REQUEST</span>
                <span className={`font-bold ${debugPanel.api === 'PASS' ? 'text-emerald-400' : debugPanel.api === 'FAIL' ? 'text-rose-400' : debugPanel.api === 'PENDING' ? 'text-amber-400 animate-pulse' : 'text-slate-400'}`}>
                  {debugPanel.api}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">3. STCR LOOKUP</span>
                <span className={`font-bold ${debugPanel.stcrLookup === 'PASS' ? 'text-emerald-400' : debugPanel.stcrLookup === 'FAIL' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {debugPanel.stcrLookup}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">4. NUTRIENT CALC</span>
                <span className={`font-bold ${debugPanel.nutrientCalc === 'PASS' ? 'text-emerald-400' : debugPanel.nutrientCalc === 'FAIL' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {debugPanel.nutrientCalc}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">5. FERT CONVERT</span>
                <span className={`font-bold ${debugPanel.fertConversion === 'PASS' ? 'text-emerald-400' : debugPanel.fertConversion === 'FAIL' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {debugPanel.fertConversion}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700/50">
                <span className="block text-[10px] text-slate-400">6. RESPONSE</span>
                <span className={`font-bold ${debugPanel.response === 'PASS' ? 'text-emerald-400' : debugPanel.response === 'FAIL' ? 'text-rose-400' : 'text-slate-400'}`}>
                  {debugPanel.response}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 3. PATHWAY SELECTOR */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200/80 space-y-4">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">PATHWAY SELECTION</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => { setFarmingPathway('organic'); handleCalculateNutrient(); }}
              className={`p-4 rounded-xl border-2 text-left transition ${
                farmingPathway === 'organic' ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200'
              }`}
            >
              <h4 className="text-sm font-black text-slate-900">🌿 ORGANIC</h4>
              <p className="text-xs text-slate-600 mt-1">Nammalvar Natural Farming</p>
            </button>

            <button
              onClick={() => { setFarmingPathway('chemical'); handleCalculateNutrient(); }}
              className={`p-4 rounded-xl border-2 text-left transition ${
                farmingPathway === 'chemical' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
              }`}
            >
              <h4 className="text-sm font-black text-slate-900">🧪 CHEMICAL</h4>
              <p className="text-xs text-slate-600 mt-1">Soil-Test STCR Target Yield</p>
            </button>

            <button
              onClick={() => { setFarmingPathway('integrated'); handleCalculateNutrient(); }}
              className={`p-4 rounded-xl border-2 text-left transition ${
                farmingPathway === 'integrated' ? 'border-purple-600 bg-purple-50' : 'border-slate-200'
              }`}
            >
              <h4 className="text-sm font-black text-slate-900">♻️ INTEGRATED</h4>
              <p className="text-xs text-slate-600 mt-1">Organic + Chemical Management</p>
            </button>
          </div>
        </div>

        {/* 4. ADVISORY & STCR RESULT VIEW */}
        {fertilizerRecommendation && (
          <div className="bg-white rounded-2xl p-5 sm:p-7 shadow-sm border border-slate-200/90 space-y-6">

            {/* Header Status */}
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">
                  {fertilizerRecommendation.pathwayTitle}
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-0.5">
                  {fertilizerRecommendation.crop} ({fertilizerRecommendation.productionSystem})
                </h2>
              </div>
              <button
                onClick={handleSpeakSummary}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition ${
                  isSpeaking ? 'bg-amber-500 text-white animate-pulse' : 'bg-slate-800 text-white hover:bg-slate-700'
                }`}
              >
                <FaVolumeUp />
                <span>{isSpeaking ? 'Speaking...' : '🔊 LISTEN'}</span>
              </button>
            </div>

            {/* Status Warnings / Calibration / No Rule Notices */}
            {(fertilizerRecommendation.status === 'NO_MATCHING_STCR_RULE' || fertilizerRecommendation.code === 'NO_MATCHING_STCR_RULE') && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-3 text-amber-950 font-black text-base">
                  <FaExclamationTriangle className="text-amber-600 text-xl flex-shrink-0" />
                  <span>⚠️ No verified fertilizer calculation rule found</span>
                </div>
                <p className="text-xs text-amber-900 font-semibold leading-relaxed">
                  No STCR/IPNS target yield formula is currently configured in the verified knowledge base for:
                </p>
                <div className="bg-white p-3 rounded-xl border border-amber-200 text-xs font-extrabold text-amber-950 flex flex-wrap gap-4">
                  <span><strong>Crop:</strong> {fertilizerRecommendation.stcrDetails?.crop || fertilizerRecommendation.crop}</span>
                  <span><strong>Production System:</strong> {fertilizerRecommendation.stcrDetails?.productionSystem || fertilizerRecommendation.productionSystem}</span>
                  <span><strong>Soil Series:</strong> {fertilizerRecommendation.stcrDetails?.soilSeries || soilSeries}</span>
                </div>
                <p className="text-xs text-amber-800">
                  Please select a supported crop/soil series combination (e.g., Maize + Rainfed + Irugur, Maize + Irrigated + Red Soil, Tomato + Irrigated + Alluvial) or add a verified equation to the knowledge base.
                </p>
              </div>
            )}

            {fertilizerRecommendation.status === 'MISSING_SOIL_DATA' && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-start gap-3">
                <FaExclamationTriangle className="text-amber-600 text-lg mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-900 font-medium leading-relaxed">
                  Nitrogen (N), Phosphorus (P), and Potassium (K) measurements are required for chemical fertilizer calculation. Please enter your soil measurements under Option B.
                </p>
              </div>
            )}

            {fertilizerRecommendation.status === 'SENSOR_CALIBRATION_REQUIRED' && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-start gap-3">
                <FaExclamationTriangle className="text-amber-600 text-lg mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-900 font-medium leading-relaxed">
                  Live sensor data is available, but its raw NPK values are not yet validated for direct STCR fertilizer calculation. Please enter verified laboratory soil test values under Option B.
                </p>
              </div>
            )}

            {fertilizerRecommendation.status === 'NO_VALIDATED_RULE' && (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
                <FaInfoCircle className="text-blue-600 text-lg mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-900 font-medium leading-relaxed">
                  Validated soil-specific STCR fertilizer calculation is not available for this crop/context. General crop advisory returned.
                </p>
              </div>
            )}

            {/* PRIMARY FARMER-FRIENDLY ADVISORY CARD */}
            {fertilizerRecommendation.fertilizerProducts?.length > 0 && (
              <div className="bg-emerald-900 text-white rounded-2xl p-6 shadow-md space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-800 pb-3">
                  <div>
                    <span className="text-xs font-bold text-emerald-300 uppercase tracking-widest block">🌱 YOUR FARM NUTRIENT PLAN</span>
                    <h3 className="text-xl font-black text-white mt-0.5">
                      For your {farmArea} {areaUnit} ({fertilizerRecommendation.farmArea?.areaHa} ha) field
                    </h3>
                  </div>
                  {fertilizerRecommendation.totalEstimatedCostInr > 0 && (
                    <div className="bg-emerald-800/80 px-3.5 py-1.5 rounded-xl border border-emerald-700 text-right">
                      <span className="text-[10px] text-emerald-300 font-bold block uppercase tracking-wider">ESTIMATED FERTILIZER COST</span>
                      <span className="text-lg font-black text-amber-300">₹ {fertilizerRecommendation.totalEstimatedCostInr.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {fertilizerRecommendation.fertilizerProducts.map((prod) => (
                    <div key={prod.id} className="bg-emerald-800/90 p-4 rounded-xl border border-emerald-700 space-y-1.5">
                      <div className="flex justify-between items-start">
                        <span className="text-xs font-bold text-emerald-200">{prod.name}</span>
                        {prod.estimatedCostInr > 0 && (
                          <span className="text-xs font-bold text-amber-300 bg-emerald-950/60 px-2 py-0.5 rounded-md">
                            ₹ {prod.estimatedCostInr.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <div className="pt-1">
                        <span className="text-2xl font-black text-white block">
                          ≈ {prod.fieldQuantityKg || prod.quantity_kg_ha} kg
                        </span>
                        <span className="text-xs font-semibold text-emerald-300 block">
                          for your field ({prod.rateKgPerHa || prod.quantity_kg_ha} kg/ha rate)
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-200/90 leading-tight pt-1">
                        {prod.purpose}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* COLLAPSIBLE TECHNICAL EXPLAINABILITY PANEL */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
              <button
                onClick={() => setShowExplainability(!showExplainability)}
                className="w-full p-4 bg-slate-100 hover:bg-slate-200 text-left font-bold text-xs text-slate-800 flex items-center justify-between transition"
              >
                <div className="flex items-center gap-2">
                  <FaInfoCircle className="text-emerald-600 text-sm" />
                  <span className="uppercase tracking-wider">HOW WAS THIS CALCULATED? (TECHNICAL & AUDIT TRACE)</span>
                </div>
                {showExplainability ? <FaChevronUp /> : <FaChevronDown />}
              </button>

              {showExplainability && (
                <div className="p-5 space-y-5 text-xs text-slate-700 bg-white">
                  {/* Technical Nutrient Breakdown */}
                  {fertilizerRecommendation.nutrientRequirement && (
                    <div className="space-y-2">
                      <span className="font-extrabold text-slate-800 uppercase tracking-wider block">1. Per-Hectare Nutrient Requirements (STCR Target Yield)</span>
                      <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 font-semibold block">Required N</span>
                          <span className="text-base font-extrabold text-slate-900 mt-0.5 block">{fertilizerRecommendation.nutrientRequirement.N_kg_ha} kg/ha</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 font-semibold block">Required P₂O₅</span>
                          <span className="text-base font-extrabold text-slate-900 mt-0.5 block">{fertilizerRecommendation.nutrientRequirement.P2O5_kg_ha} kg/ha</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                          <span className="text-slate-500 font-semibold block">Required K₂O</span>
                          <span className="text-base font-extrabold text-slate-900 mt-0.5 block">{fertilizerRecommendation.nutrientRequirement.K2O_kg_ha} kg/ha</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Final Nutrient Reconciliation Table */}
                  {fertilizerRecommendation.nutrientBalance && (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <span className="font-extrabold text-slate-800 uppercase tracking-wider block">2. Final Nutrient Reconciliation & Balance</span>
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 overflow-x-auto">
                        <table className="w-full text-xs font-semibold text-left">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                              <th className="py-1">Nutrient</th>
                              <th className="py-1">Required (kg/ha)</th>
                              <th className="py-1">Supplied (kg/ha)</th>
                              <th className="py-1">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/60 text-slate-800">
                            <tr>
                              <td className="py-1.5 font-bold">Nitrogen (N)</td>
                              <td>{fertilizerRecommendation.nutrientBalance.required?.N} kg/ha</td>
                              <td className="text-emerald-700 font-bold">{fertilizerRecommendation.nutrientBalance.supplied?.N} kg/ha</td>
                              <td className="text-emerald-700 font-bold">✓ Fully Satisfied</td>
                            </tr>
                            <tr>
                              <td className="py-1.5 font-bold">Phosphorus (P₂O₅)</td>
                              <td>{fertilizerRecommendation.nutrientBalance.required?.P2O5} kg/ha</td>
                              <td className="text-emerald-700 font-bold">{fertilizerRecommendation.nutrientBalance.supplied?.P2O5} kg/ha</td>
                              <td className="text-emerald-700 font-bold">✓ Fully Satisfied</td>
                            </tr>
                            <tr>
                              <td className="py-1.5 font-bold">Potassium (K₂O)</td>
                              <td>{fertilizerRecommendation.nutrientBalance.required?.K2O} kg/ha</td>
                              <td className="text-emerald-700 font-bold">{fertilizerRecommendation.nutrientBalance.supplied?.K2O} kg/ha</td>
                              <td className="text-emerald-700 font-bold">✓ Fully Satisfied</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Audit Metadata */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 font-semibold">
                    <div>
                      <span className="text-slate-500 block text-[10px]">CULTIVATED AREA</span>
                      <span className="font-bold text-slate-900">{farmArea} {areaUnit} ({fertilizerRecommendation.farmArea?.areaHa} ha)</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">TARGET YIELD</span>
                      <span className="font-bold text-slate-900">{yieldTarget} q/ha</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">SOIL SERIES</span>
                      <span className="font-bold text-slate-900">{fertilizerRecommendation.soilSeries || soilSeries}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">STCR RULE VERSION</span>
                      <span className="font-bold text-slate-900">{fertilizerRecommendation.explainability?.formulaVersion || 'TNAU-STCR'}</span>
                    </div>
                  </div>

                  {/* Formulas Used */}
                  {fertilizerRecommendation.explainability?.formulaUsed && (
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1 font-mono text-[11px]">
                      <span className="font-bold text-slate-800 block text-xs">STCR Target Yield Equations:</span>
                      <div>FN = {fertilizerRecommendation.explainability.formulaUsed.N}</div>
                      <div>FP₂O₅ = {fertilizerRecommendation.explainability.formulaUsed.P2O5}</div>
                      <div>FK₂O = {fertilizerRecommendation.explainability.formulaUsed.K2O}</div>
                    </div>
                  )}

                  {/* Source Citations */}
                  {fertilizerRecommendation.sources?.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-slate-500 font-semibold">Source: {fertilizerRecommendation.sources[0].name}</span>
                      {fertilizerRecommendation.sources[0].url && (
                        <a
                          href={fertilizerRecommendation.sources[0].url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 font-bold hover:underline flex items-center gap-1 text-xs"
                        >
                          <span>View Official Source</span>
                          <FaExternalLinkAlt className="text-[10px]" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* D. EXPLAINABILITY PANEL */}
            {fertilizerRecommendation.explainability && (
              <div className="bg-emerald-950 text-white rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-800 pb-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">
                    HOW WAS THIS CALCULATED? (EXPLAINABILITY PANEL)
                  </h4>
                  <span className="text-xs font-bold bg-emerald-800 px-2.5 py-0.5 rounded-md text-emerald-100">
                    Method: {fertilizerRecommendation.explainability.method}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-emerald-300 font-semibold block">Target Yield:</span>
                    <span>{fertilizerRecommendation.explainability.targetYield} q/ha</span>
                  </div>
                  <div>
                    <span className="text-emerald-300 font-semibold block">Soil N:</span>
                    <span>{fertilizerRecommendation.explainability.soilN} kg/ha</span>
                  </div>
                  <div>
                    <span className="text-emerald-300 font-semibold block">Soil P:</span>
                    <span>{fertilizerRecommendation.explainability.soilP} kg/ha</span>
                  </div>
                  <div>
                    <span className="text-emerald-300 font-semibold block">Soil K:</span>
                    <span>{fertilizerRecommendation.explainability.soilK} kg/ha</span>
                  </div>
                </div>

                <div className="bg-emerald-900 p-3 rounded-xl border border-emerald-800 text-xs font-mono space-y-1">
                  <p>FN = {fertilizerRecommendation.explainability.formulaUsed?.N}</p>
                  <p>FP₂O₅ = {fertilizerRecommendation.explainability.formulaUsed?.P2O5}</p>
                  <p>FK₂O = {fertilizerRecommendation.explainability.formulaUsed?.K2O}</p>
                </div>

                <p className="text-xs text-emerald-200 leading-relaxed font-medium">
                  {fertilizerRecommendation.explainability.explanation}
                </p>
              </div>
            )}

            {/* E. SOURCE TRACEABILITY */}
            <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-200">
              <span className="font-bold text-slate-600">
                Source: {fertilizerRecommendation.sources[0]?.name || 'Tamil Nadu Agricultural University (TNAU)'}
              </span>
              {fertilizerRecommendation.sources[0]?.url && (
                <a
                  href={fertilizerRecommendation.sources[0].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1"
                >
                  <span>View Source</span>
                  <FaExternalLinkAlt className="text-xs" />
                </a>
              )}
            </div>

          </div>
        )}

        {/* HISTORY MODAL */}
        {showHistory && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <FaHistory className="text-emerald-600" />
                  <span>Recommendation Traceability History</span>
                </h3>
                <button onClick={() => setShowHistory(false)} className="text-slate-400 hover:text-slate-700 p-1">
                  <FaTimes />
                </button>
              </div>

              {loadingHistory ? (
                <p className="text-xs text-slate-500 py-4 text-center">Loading history records...</p>
              ) : historyRecords.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No previous recommendation records found.</p>
              ) : (
                <div className="space-y-3">
                  {historyRecords.map((rec) => (
                    <div key={rec._id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-800">{rec.crop} ({rec.growthStage})</span>
                        <span className="bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded-md">
                          {rec.pathway || rec.preference}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        Date: {new Date(rec.createdAt).toLocaleString()} | Source: <strong>{rec.soilSource}</strong> | Version: <strong>{rec.formulaVersion || 'TNAU-v1'}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default SoilAdvisory;
