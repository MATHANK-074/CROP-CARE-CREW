import React, { useState } from 'react';
import { useTranslation } from 'react-i18next'
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { getRecommendations, validateInput, createSensorData } from '../data/cropRecommendationEngine';

function Croprecommation() {
  const { t } = useTranslation()

  // Toggle between basic and detailed forms
  const [formType, setFormType] = useState('basic');

  // Basic form state
  const [basicForm, setBasicForm] = useState({
    soil: "Loamy",
    season: "Kharif",
    water: "Medium",
    landSize: "",
    previousCrop: "",
    location: ""
  });

  // Detailed form state
  const [detailedForm, setDetailedForm] = useState({
    soil: "Loamy",
    season: "Kharif",
    location: "",
    landSize: "",
    phLevel: "",
    nitrogen: "",
    phosphorus: "",
    potassium: "",
    organicMatter: "",
    soilMoisture: "",
    soilDepth: "",
    drainage: "good",
    rainfall: "",
    minTemp: "",
    maxTemp: "",
    irrigationType: "drip",
    cropHistory: { year1: "", year2: "", year3: "" },
    fertilizerUsed: "organic"
  });

  const [loading, setLoading] = useState(false);
  const [recommendedCrops, setRecommendedCrops] = useState([]);
  const [error, setError] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const [isOffline, setIsOffline] = useState(false);
  const [fetchStatus, setFetchStatus] = useState(null); // null | 'success' | 'failed'
  const [dataSource, setDataSource] = useState('manual'); // 'manual' | 'simulation' | 'esp32' | 'cached'
  const [sensorData, setSensorData] = useState(null);

  const handleBasicChange = (e) => {
    const { name, value } = e.target;
    setBasicForm((prev) => ({ ...prev, [name]: value }));
    if (validationErrors[name]) {
      setValidationErrors(prev => { const n = { ...prev }; delete n[name]; return n; });
    }
  };

  const handleDetailedChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith('cropHistory.')) {
      const year = name.split('.')[1];
      setDetailedForm(prev => ({
        ...prev,
        cropHistory: { ...prev.cropHistory, [year]: value }
      }));
    } else {
      setDetailedForm(prev => ({ ...prev, [name]: value }));
    }
    if (validationErrors[name]) {
      setValidationErrors(prev => { const n = { ...prev }; delete n[name]; return n; });
    }
  };

  // Fetch live weather data from Open-Meteo using GPS
  const handleFetchData = async () => {
    setFetchStatus(null);
    setLoading(true);
    try {
      // Get GPS location
      const position = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('Geolocation not supported'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 });
      });

      const { latitude, longitude } = position.coords;

      // Fetch weather from Open-Meteo
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
      );

      if (!res.ok) throw new Error('Weather API failed');

      const data = await res.json();

      // Reverse geocode for location name (optional)
      let locationName = '';
      try {
        const geoRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}`);
        const geoData = await geoRes.json();
        locationName = `${geoData.city || geoData.locality || ''}, ${geoData.principalSubdivision || 'Tamil Nadu'}`;
      } catch {
        locationName = 'Tamil Nadu';
      }

      // Annual rainfall estimate
      const weeklyRain = data.daily.precipitation_sum.reduce((sum, v) => sum + (v || 0), 0);
      const annualRainfallEstimate = Math.round(weeklyRain * 52);

      const weatherUpdate = {
        minTemp: Math.round(Math.min(...data.daily.temperature_2m_min)),
        maxTemp: Math.round(Math.max(...data.daily.temperature_2m_max)),
        rainfall: annualRainfallEstimate > 0 ? annualRainfallEstimate.toString() : '',
        location: locationName,
      };

      // Store cache of real data
      localStorage.setItem(
        'weatherCache',
        JSON.stringify({ data: weatherUpdate, source: 'open-meteo', timestamp: new Date().toISOString() })
      );

      if (formType === 'detailed') {
        setDetailedForm(prev => ({
          ...prev,
          ...weatherUpdate,
          minTemp: weatherUpdate.minTemp.toString(),
          maxTemp: weatherUpdate.maxTemp.toString(),
        }));
      } else {
        setBasicForm(prev => ({
          ...prev,
          location: weatherUpdate.location,
        }));
      }

      setFetchStatus('success');
      setIsOffline(false);
      setDataSource('manual');
      toast.success(t('data_fetched_successfully') || '✓ Environmental data updated');
    } catch (err) {
      console.warn('Fetch data failed:', err);
      // Attempt cached data fallback
      const cacheRaw = localStorage.getItem('weatherCache');
      if (cacheRaw) {
        const { data: cached, timestamp } = JSON.parse(cacheRaw);
        if (formType === 'detailed') {
          setDetailedForm(prev => ({
            ...prev,
            ...cached,
            minTemp: cached.minTemp.toString(),
            maxTemp: cached.maxTemp.toString(),
          }));
        } else {
          setBasicForm(prev => ({
            ...prev,
            location: cached.location,
          }));
        }
        setFetchStatus('success');
        setIsOffline(false);
        setDataSource('cached');
        toast.info(`🟡 Using cached weather data (${new Date(timestamp).toLocaleString()})`);
      } else {
        setFetchStatus('failed');
        setIsOffline(true);
        setDataSource('unavailable');
        toast.error('Live weather data is currently unavailable. Please enter verified values manually or use available cached data.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setRecommendedCrops([]);

    const currentForm = formType === 'detailed' ? detailedForm : basicForm;

    // Validate
    const { valid, errors } = validateInput(currentForm, formType);
    if (!valid) {
      setValidationErrors(errors);
      setError(t('fix_validation_errors') || 'Please fix the errors below before submitting.');
      return;
    }

    setValidationErrors({});
    setLoading(true);

    // Simulate a brief processing delay for UX
    setTimeout(() => {
      try {
        // Prepare form data for the engine
        const formData = formType === 'detailed' ? {
          ...detailedForm,
          water: detailedForm.irrigationType === 'flood' ? 'High' :
            detailedForm.irrigationType === 'rainfed' ? 'Low' : 'Medium',
          previousCrop: detailedForm.cropHistory?.year1 || '',
        } : {
          ...basicForm,
        };

        const results = getRecommendations(formData, sensorData);

        if (results.length === 0) {
          setError(t('no_suitable_crops') || 'No suitable crops found for your conditions.');
        } else {
          setRecommendedCrops(results);
          toast.success(t('recommendations_generated') || '✓ Crop recommendations generated');
        }
      } catch (err) {
        console.error('Recommendation engine error:', err);
        setError(t('recommendation_error') || 'Unable to generate recommendations. Please check your inputs.');
      } finally {
        setLoading(false);
      }
    }, 600);
  };

  const handleAddCrop = async (cropName) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/crops`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: cropName, price: 0 })
      });
      if (!res.ok) throw new Error('Failed to add crop');
      toast.success(t('add_crop_success') || `${cropName} added to your crops!`);
    } catch {
      toast.error(t('add_crop_failed') || 'Failed to add crop');
    }
  };

  // Inline validation helper
  const fieldError = (field) => validationErrors[field] ? (
    <p className="text-red-500 text-xs mt-1">⚠ {validationErrors[field]}</p>
  ) : null;

  // Data source badge
  const DataSourceBadge = () => {
    const badges = {
      manual: { color: 'bg-blue-100 text-blue-700', icon: '🔵', label: t('manual_input') || 'Manual Input' },
      simulation: { color: 'bg-yellow-100 text-yellow-700', icon: '🟡', label: t('simulation_mode') || 'Simulation Mode' },
      esp32: { color: 'bg-green-100 text-green-700', icon: '🟢', label: t('live_sensor') || 'Live Sensor Data' },
      cached: { color: 'bg-gray-100 text-gray-700', icon: '🟠', label: t('cached_data') || 'Cached Data' },
    };
    const b = badges[dataSource] || badges.manual;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${b.color}`}>
        {b.icon} {b.label}
      </span>
    );
  };

  // Score bar component
  const ScoreBar = ({ score }) => {
    const color = score >= 80 ? 'bg-green-500' : score >= 60 ? 'bg-yellow-500' : 'bg-red-400';
    return (
      <div className="w-full bg-gray-200 rounded-full h-2.5">
        <div className={`${color} h-2.5 rounded-full transition-all duration-500`} style={{ width: `${score}%` }}></div>
      </div>
    );
  };

  // ============================================================
  // BASIC FORM
  // ============================================================
  const renderBasicForm = () => (
    <form onSubmit={handleSubmit}>
      <div className="px-1 py-3 mb-4">
        <h3 className="font-semibold text-lg text-gray-800">{t('basic_information')}</h3>
      </div>

      {/* Offline Mode Banner */}
      {isOffline && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-xs text-yellow-800 flex items-center gap-2">
          🟡 <strong>{t('offline_mode') || 'Offline Mode'}</strong> — {t('offline_message') || 'Live environmental data unavailable. Recommendations are based on available local soil and farm data.'}
        </div>
      )}

      {/* Soil Type */}
      <div className="mb-4">
        <label htmlFor="soil" className="block text-xs mb-1 font-medium text-gray-700">{t('soil_type')}</label>
        <div className="relative h-10">
          <select
            id="soil" name="soil"
            className={`w-full h-full text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 focus:border-green-500 appearance-none ${validationErrors.soil ? 'border-red-400' : 'border-gray-200'}`}
            value={basicForm.soil} onChange={handleBasicChange}
          >
            <option value="Loamy">{t('loamy') || 'Loamy'}</option>
            <option value="Sandy">{t('sandy') || 'Sandy'}</option>
            <option value="Clayey">{t('clay') || 'Clay'}</option>
            <option value="Black Cotton">{t('black_cotton') || 'Black Soil'}</option>
            <option value="Red">{t('red_soil') || 'Red Soil'}</option>
            <option value="Alluvial">{t('aluvi') || 'Alluvial'}</option>
            <option value="Laterite">{t('laterite') || 'Laterite'}</option>
            <option value="Silty">{t('silty') || 'Silty'}</option>
          </select>
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </div>
        </div>
        {fieldError('soil')}
      </div>

      {/* Season & Water */}
      <fieldset className="mb-4 bg-white p-4 rounded-xl shadow-sm">
        <legend className="text-xs font-medium text-gray-700 px-1">{t('growing_conditions')}</legend>
        <div className="space-y-3">
          {/* Season */}
          <div>
            <p className="text-xs mb-2 font-medium text-gray-700">{t('season')}</p>
            <div className="flex items-center flex-wrap gap-2 text-xs">
              {['Kharif', 'Rabi', 'Summer', 'Perennial'].map(s => (
                <label key={s} className="flex items-center space-x-2 bg-white px-3 py-2 border rounded-xl cursor-pointer hover:bg-green-50 transition">
                  <input type="radio" name="season" value={s}
                    checked={basicForm.season === s} onChange={handleBasicChange}
                    className="text-green-500 focus:ring-green-400" />
                  <span>{t(s.toLowerCase()) || s}</span>
                </label>
              ))}
            </div>
            {fieldError('season')}
          </div>

          {/* Water Availability */}
          <div>
            <p className="text-xs mb-2 font-medium text-gray-700">{t('water_availability')}</p>
            <div className="flex items-center gap-2 text-xs">
              {['High', 'Medium', 'Low'].map(w => (
                <label key={w} className={`flex items-center space-x-2 px-3 py-2 border rounded-xl cursor-pointer transition ${basicForm.water === w ? 'bg-green-50 border-green-300' : 'bg-white hover:bg-gray-50'}`}>
                  <input type="radio" name="water" value={w}
                    checked={basicForm.water === w} onChange={handleBasicChange}
                    className="text-green-500 focus:ring-green-400" />
                  <span>{t(w.toLowerCase()) || w}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </fieldset>

      {/* Land Size & Previous Crop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label htmlFor="landSize" className="block text-xs mb-1 font-medium text-gray-700">{t('land_size')} ({t('acres') || 'Acres'})</label>
          <input type="number" id="landSize" name="landSize" value={basicForm.landSize} onChange={handleBasicChange}
            className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 focus:border-green-500 ${validationErrors.landSize ? 'border-red-400' : 'border-gray-200'}`}
            min="0" placeholder="e.g. 2" />
          {fieldError('landSize')}
        </div>
        <div>
          <label htmlFor="previousCrop" className="block text-xs mb-1 font-medium text-gray-700">{t('previous_crop')}</label>
          <input type="text" id="previousCrop" name="previousCrop" value={basicForm.previousCrop} onChange={handleBasicChange}
            className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500 focus:border-green-500"
            placeholder={t('previous_crop_placeholder') || 'e.g. Rice'} />
        </div>
      </div>

      {/* Location */}
      <div className="mb-6">
        <label htmlFor="location" className="block text-xs mb-1 font-medium text-gray-700">{t('location_label')}</label>
        <input type="text" id="location" name="location" value={basicForm.location} onChange={handleBasicChange}
          className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500 focus:border-green-500"
          placeholder={t('location_placeholder') || 'e.g. Karur, Tamil Nadu'} />
      </div>

      {/* Buttons */}
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={handleFetchData} disabled={loading}
          className="bg-blue-500 text-white px-4 py-2 rounded-xl shadow-sm hover:bg-blue-600 font-medium text-sm flex items-center gap-1 transition-colors disabled:opacity-50">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          {t('fetch_data') || 'Fetch Data'}
        </button>

        <button type="submit" disabled={loading}
          className="bg-green-500 text-white px-4 py-2 rounded-xl shadow-sm hover:bg-green-600 font-medium text-sm flex items-center gap-1 transition-colors disabled:opacity-50">
          {loading ? (
            <><svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> {t('analyzing') || 'Analyzing...'}</>
          ) : (
            <><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg> {t('submit')}</>
          )}
        </button>
      </div>

      {/* Fetch Status */}
      {fetchStatus === 'success' && (
        <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 text-center">
          ✓ {t('env_data_updated') || 'Environmental data updated'}
        </div>
      )}
      {fetchStatus === 'failed' && (
        <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-700 text-center">
          ⚠ {t('weather_fetch_failed') || 'Live weather unavailable. You can continue using manual inputs.'}
        </div>
      )}
    </form>
  );

  // ============================================================
  // DETAILED FORM
  // ============================================================
  const renderDetailedForm = () => (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Offline banner */}
      {isOffline && (
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-xs text-yellow-800 flex items-center gap-2">
          🟡 <strong>{t('offline_mode') || 'Offline Mode'}</strong> — {t('offline_message') || 'Recommendations based on available local data.'}
        </div>
      )}

      {/* Basic Information */}
      <div className="px-1 py-3 mb-4">
        <h3 className="font-semibold text-gray-800 text-lg">{t('basic_information')}</h3>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs mb-1">{t('soil_type')}</label>
          <select name="soil" className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 appearance-none ${validationErrors.soil ? 'border-red-400' : 'border-gray-200'}`}
            value={detailedForm.soil} onChange={handleDetailedChange}>
            <option value="Loamy">Loamy</option>
            <option value="Sandy">Sandy</option>
            <option value="Clayey">Clay</option>
            <option value="Black Cotton">Black Soil</option>
            <option value="Red">Red</option>
            <option value="Alluvial">Alluvial</option>
            <option value="Laterite">Laterite</option>
          </select>
          {fieldError('soil')}
        </div>
        <div>
          <label className="block text-xs mb-1">{t('season')}</label>
          <select name="season" className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 appearance-none ${validationErrors.season ? 'border-red-400' : 'border-gray-200'}`}
            value={detailedForm.season} onChange={handleDetailedChange}>
            <option value="Kharif">{t('kharif') || 'Kharif'}</option>
            <option value="Rabi">{t('rabi') || 'Rabi'}</option>
            <option value="Summer">{t('summer') || 'Summer'}</option>
            <option value="Perennial">{t('perennial') || 'Perennial'}</option>
          </select>
          {fieldError('season')}
        </div>

        <div>
          <label className="block text-xs mb-1">{t('land_size')} ({t('acres') || 'Acres'})</label>
          <input type="number" name="landSize" value={detailedForm.landSize} onChange={handleDetailedChange}
            className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.landSize ? 'border-red-400' : 'border-gray-200'}`}
            min="0" placeholder="e.g. 2" />
          {fieldError('landSize')}
        </div>
        <div>
          <label className="block text-xs mb-1">{t('location_label')}</label>
          <input type="text" name="location" value={detailedForm.location} onChange={handleDetailedChange}
            className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
            placeholder={t('location_placeholder') || 'e.g. Karur, Tamil Nadu'} />
        </div>
      </div>

      {/* Soil Composition */}
      <div className="px-1 py-3 mb-4">
        <h3 className="font-semibold text-lg text-gray-800 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-600" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2 17.5 9.134a1 1 0 010 1.732l-3.354 1.935-1.18 4.455a1 1 0 01-1.933 0L9.854 12.8 6.5 10.866a1 1 0 010-1.732l3.354-1.935 1.18-4.455A1 1 0 0112 2z" clipRule="evenodd" /></svg>
          {t('soil_composition')}
        </h3>
      </div>
      <div className="p-4 bg-white rounded-xl shadow-sm mb-5">
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs mb-1">{t('ph_level')}</label>
            <input type="number" name="phLevel" value={detailedForm.phLevel} onChange={handleDetailedChange}
              className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.phLevel ? 'border-red-400' : 'border-gray-200'}`}
              min="0" max="14" step="0.1" placeholder={t('soil_ph_placeholder') || '0-14'} />
            {fieldError('phLevel')}
          </div>
          <div>
            <label className="block text-xs mb-1">{t('organic_matter')}</label>
            <input type="number" name="organicMatter" value={detailedForm.organicMatter} onChange={handleDetailedChange}
              className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.organicMatter ? 'border-red-400' : 'border-gray-200'}`}
              min="0" max="100" step="0.1" placeholder={t('organic_matter_placeholder') || '%'} />
            {fieldError('organicMatter')}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3">
          {[['nitrogen', t('nitrogen_content')], ['phosphorus', t('phosphorus_content')], ['potassium', t('potassium_content')]].map(([field, label]) => (
            <div key={field}>
              <label className="block text-xs mb-1">{label}</label>
              <input type="number" name={field} value={detailedForm[field]} onChange={handleDetailedChange}
                className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors[field] ? 'border-red-400' : 'border-gray-200'}`}
                min="0" step="0.1" placeholder="mg/kg" />
              {fieldError(field)}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-xs mb-1">{t('soil_moisture')}</label>
            <input type="number" name="soilMoisture" value={detailedForm.soilMoisture} onChange={handleDetailedChange}
              className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.soilMoisture ? 'border-red-400' : 'border-gray-200'}`}
              min="0" max="100" step="0.1" placeholder="%" />
            {fieldError('soilMoisture')}
          </div>
          <div>
            <label className="block text-xs mb-1">{t('soil_depth')}</label>
            <input type="number" name="soilDepth" value={detailedForm.soilDepth} onChange={handleDetailedChange}
              className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
              min="0" placeholder="cm" />
          </div>
          <div>
            <label className="block text-xs mb-1">{t('drainage')}</label>
            <select name="drainage" className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
              value={detailedForm.drainage} onChange={handleDetailedChange}>
              <option value="good">{t('good_drainage') || 'Good'}</option>
              <option value="moderate">{t('moderate_drainage') || 'Moderate'}</option>
              <option value="poor">{t('poor_drainage') || 'Poor'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Climate Data */}
      <div className="px-1 py-3 mb-4">
        <h3 className="font-semibold text-lg text-gray-800 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" viewBox="0 0 20 20" fill="currentColor"><path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" /></svg>
          {t('temperature_range') || 'Climate Data'}
        </h3>
      </div>
      <div className="p-4 bg-white rounded-xl shadow-sm mb-5">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs mb-1">{t('rainfall_annual')}</label>
            <input type="number" name="rainfall" value={detailedForm.rainfall} onChange={handleDetailedChange}
              className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.rainfall ? 'border-red-400' : 'border-gray-200'}`}
              min="0" placeholder="mm" />
            {fieldError('rainfall')}
          </div>
          <div>
            <label className="block text-xs mb-1">{t('min_temperature')}</label>
            <input type="number" name="minTemp" value={detailedForm.minTemp} onChange={handleDetailedChange}
              className={`w-full h-10 text-xs rounded-xl border px-4 py-2 focus:ring-1 focus:ring-green-500 ${validationErrors.minTemp ? 'border-red-400' : 'border-gray-200'}`}
              placeholder="°C" />
            {fieldError('minTemp')}
          </div>
          <div>
            <label className="block text-xs mb-1">{t('max_temperature')}</label>
            <input type="number" name="maxTemp" value={detailedForm.maxTemp} onChange={handleDetailedChange}
              className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
              placeholder="°C" />
          </div>
        </div>
      </div>

      {/* Irrigation & Farming History */}
      <div className="px-1 py-3 mb-4">
        <h3 className="font-semibold text-lg text-gray-800 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-amber-600" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M7 2a1 1 0 00-.707 1.707L7 4.414v3.758a1 1 0 01-.293.707l-4 4C.817 14.769 2.156 18 4.828 18h10.343c2.673 0 4.012-3.231 2.122-5.121l-4-4A1 1 0 0113 8.172V4.414l.707-.707A1 1 0 0013 2H7z" clipRule="evenodd" /></svg>
          {t('farming_infrastructure')}
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs mb-1">{t('irrigation_type')}</label>
          <select name="irrigationType" className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
            value={detailedForm.irrigationType} onChange={handleDetailedChange}>
            <option value="drip">{t('drip_irrigation') || 'Drip'}</option>
            <option value="sprinkler">{t('sprinkler_irrigation') || 'Sprinkler'}</option>
            <option value="flood">{t('flood_irrigation') || 'Flood'}</option>
            <option value="rainfed">{t('rainfed') || 'Rainfed'}</option>
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1">{t('fertilizer_used')}</label>
          <select name="fertilizerUsed" className="w-full h-10 text-xs rounded-xl border border-gray-200 px-4 py-2 focus:ring-1 focus:ring-green-500"
            value={detailedForm.fertilizerUsed} onChange={handleDetailedChange}>
            <option value="organic">{t('organic_fertilizer') || 'Organic'}</option>
            <option value="chemical">{t('chemical_fertilizer') || 'Chemical'}</option>
            <option value="mixed">{t('mixed_fertilizer') || 'Mixed'}</option>
            <option value="none">{t('no_fertilizer') || 'None'}</option>
          </select>
        </div>

        <div className="col-span-2">
          <label className="block text-xs mb-2">{t('crop_history')}</label>
          <div className="grid grid-cols-3 gap-2">
            <input type="text" name="cropHistory.year1" value={detailedForm.cropHistory.year1} onChange={handleDetailedChange}
              className="w-full text-xs rounded border border-gray-300 px-2 py-1" placeholder={t('year_1') || 'Year 1 (Recent)'} />
            <input type="text" name="cropHistory.year2" value={detailedForm.cropHistory.year2} onChange={handleDetailedChange}
              className="w-full text-xs rounded border border-gray-300 px-2 py-1" placeholder={t('year_2') || 'Year 2'} />
            <input type="text" name="cropHistory.year3" value={detailedForm.cropHistory.year3} onChange={handleDetailedChange}
              className="w-full text-xs rounded border border-gray-300 px-2 py-1" placeholder={t('year_3') || 'Year 3'} />
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="flex flex-wrap justify-center gap-3 mt-4">
        <button type="button" onClick={handleFetchData} disabled={loading}
          className="bg-blue-500 text-white px-4 py-2 rounded-xl shadow-sm hover:bg-blue-600 font-medium text-sm flex items-center gap-1 transition-colors disabled:opacity-50">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          {t('fetch_data') || 'Fetch Data'}
        </button>

        <button type="submit" disabled={loading}
          className="bg-green-500 text-white px-4 py-2 rounded-xl shadow-sm hover:bg-green-600 font-medium text-sm flex items-center gap-1 transition-colors disabled:opacity-50">
          {loading ? (
            <><svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> {t('analyzing') || 'Analyzing...'}</>
          ) : (
            <><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg> {t('submit')}</>
          )}
        </button>
      </div>

      {fetchStatus === 'success' && (
        <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 text-center">✓ Environmental data updated</div>
      )}
      {fetchStatus === 'failed' && (
        <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-700 text-center">⚠ Live weather unavailable. Continue using manual inputs.</div>
      )}
    </form>
  );

  // ============================================================
  // RESULT CARD
  // ============================================================
  const renderCropCard = (crop, idx) => {
    const borderColors = ['border-green-200', 'border-blue-200', 'border-amber-200', 'border-purple-200', 'border-cyan-200'];
    const borderColor = borderColors[idx % 5];
    const medalIcons = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

    return (
      <article key={crop.crop + idx} className={`bg-white ${borderColor} p-5 rounded-2xl shadow-sm flex flex-col border`}>
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <span className="text-lg">{medalIcons[idx]}</span>
            <div>
              <h3 className="font-bold text-sm text-gray-800">{crop.crop}</h3>
              {crop.cropTA && <p className="text-xs text-gray-500">{crop.cropTA}</p>}
            </div>
          </div>
          <div className="text-right">
            <span className={`text-lg font-bold ${crop.score >= 80 ? 'text-green-600' : crop.score >= 60 ? 'text-yellow-600' : 'text-red-500'}`}>
              {crop.score}%
            </span>
            <p className="text-xs text-gray-500">{t('suitability') || 'Suitability'}</p>
          </div>
        </div>

        {/* Score bar */}
        <div className="mb-3">
          <ScoreBar score={crop.score} />
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            <strong>{t('water_req') || 'Water'}:</strong> {crop.waterRequirement}
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
            <strong>{t('season') || 'Season'}:</strong> {crop.season}
          </div>
          {crop.expectedYield && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <strong>{t('yield') || 'Yield'}:</strong> {crop.expectedYield}
            </div>
          )}
          {crop.growthDays && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
              <strong>{t('days') || 'Days'}:</strong> {crop.growthDays}
            </div>
          )}
        </div>

        {/* Reasons (Why Recommended) */}
        {crop.reasons.length > 0 && (
          <div className="mb-2">
            <p className="text-xs font-medium text-gray-600 mb-1">{t('why_recommended') || 'Why Recommended'}:</p>
            <ul className="space-y-0.5">
              {crop.reasons.map((r, i) => (
                <li key={i} className="text-xs text-green-700 flex items-start gap-1">
                  <span className="mt-0.5">✓</span> {r}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Warnings */}
        {crop.warnings.length > 0 && (
          <div className="mb-3">
            <p className="text-xs font-medium text-gray-600 mb-1">{t('potential_concerns') || 'Potential Concerns'}:</p>
            <ul className="space-y-0.5">
              {crop.warnings.map((w, i) => (
                <li key={i} className="text-xs text-amber-600 flex items-start gap-1">
                  <span className="mt-0.5">⚠</span> {w}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Add button */}
        <div className="pt-2 border-t border-gray-200 mt-auto">
          <button onClick={() => handleAddCrop(crop.crop)}
            className="bg-green-500 hover:bg-green-600 transition-colors text-white px-2 py-1.5 rounded-lg shadow-sm font-medium text-xs flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            {t('add') || 'Add to My Crops'}
          </button>
        </div>
      </article>
    );
  };

  // ============================================================
  // MAIN RENDER
  // ============================================================
  return (
    <main className="min-h-screen bg-gray-50 py-6 md:px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white p-5 sm:p-6 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-xl font-bold text-gray-800 mb-1 tracking-tight">{t('crop_recommendation')}</h1>
              <p className="text-gray-500 text-sm">{t('get_personalized_crop_recommendations') || 'Get personalized crop recommendations based on your soil and climate conditions'}</p>
            </div>
            <DataSourceBadge />
          </div>
        </div>

        <ToastContainer position="bottom-right" autoClose={3000} hideProgressBar={false} newestOnTop closeOnClick pauseOnHover
          toastClassName="!bg-green-600 !text-white" bodyClassName="!text-white" />

        {/* Layout */}
        <div className="flex flex-col md:flex-row gap-6 min-h-[600px]">
          {/* Left: Input */}
          <section className="bg-white px-3 md:px-4 xl:px-6 w-full max-w-md py-3 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-green-50 to-green-100 text-green-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                </div>
                <h2 className="font-bold text-lg text-gray-800">{t('input_your_data')}</h2>
              </div>

              {/* Form Type Toggle */}
              <div className="flex gap-1 bg-gray-100 max-h-14 p-1 rounded-xl shadow-inner">
                <button type="button" onClick={() => setFormType('basic')}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${formType === 'basic' ? 'bg-white text-green-600 shadow-sm' : 'text-gray-600 hover:bg-gray-200'}`}>
                  {t('basic_form')}
                </button>
                <button type="button" onClick={() => setFormType('detailed')}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${formType === 'detailed' ? 'bg-white text-green-600 shadow-sm' : 'text-gray-600 hover:bg-gray-200'}`}>
                  {t('detailed_form')}
                </button>
              </div>
            </div>

            {formType === 'basic' ? renderBasicForm() : renderDetailedForm()}

            {error && <div className="text-red-500 text-xs mt-2 p-2 bg-red-50 rounded-lg">⚠ {error}</div>}
          </section>

          {/* Right: Results */}
          <section className="flex-1 bg-white p-6 shadow-sm rounded-2xl flex flex-col md:sticky md:top-6 self-start">
            <div className="mb-5">
              <h2 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-600">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>
                </div>
                {formType === 'detailed' ? t('soil_recommendations') : t('suggested_crops')}
              </h2>
            </div>

            {loading && (
              <div className="flex-grow flex items-center justify-center min-h-[300px]">
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 border-4 border-gray-100 border-t-green-500 rounded-full animate-spin mb-4"></div>
                  <p className="text-gray-500">{t('analyzing_soil') || 'Analyzing soil and growing conditions...'}</p>
                </div>
              </div>
            )}

            <div className={`${loading ? 'hidden' : 'flex-grow'} min-h-[300px] grid grid-cols-1 gap-4 auto-rows-min`}>
              {recommendedCrops.length === 0 && !loading ? (
                <div className="flex-grow flex flex-col items-center justify-center p-8 rounded-2xl border border-gray-200 bg-white">
                  <div className="bg-gray-100 rounded-full p-4 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <p className="text-sm text-gray-700 mb-1 font-medium">{t('no_recommendations_yet')}</p>
                  <p className="text-xs text-gray-500 text-center max-w-xs">{t('fill_form_prompt')}</p>
                  <div className="mt-4 flex items-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-500 mr-2 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16l-4-4m0 0l4-4m-4 4h18" />
                    </svg>
                    <span className="text-xs text-green-500">{t('fill_form')}</span>
                  </div>
                </div>
              ) : (
                recommendedCrops.map((crop, idx) => renderCropCard(crop, idx))
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default Croprecommation;