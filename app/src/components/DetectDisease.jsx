import React, { use, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next'
import advisoriesDB from '../data/advisories.json'

const DISEASE_API_URL = import.meta.env.VITE_DISEASE_API_URL || "http://127.0.0.1:8000";

function DetectDisease() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [image, setImage] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSpreadable, setIsSpreadable] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [locationType, setLocationType] = useState('current');
  const [crops, setCrops] = useState([]);
  const [selectedCropId, setSelectedCropId] = useState('');
  const [cropsLoading, setCropsLoading] = useState(false);
  const [plantType, setPlantType] = useState('Any');
  const fileInputRef = useRef(null);

  // Fetch user's crops for disease reporting
  const fetchUserCrops = async () => {
    setCropsLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/crops`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const userCrops = await response.json();
        // Filter to only growing crops where disease can be reported
        const activeCrops = userCrops.filter(crop =>
          crop.status === 'Growing' || crop.status === 'Planning'
        );
        setCrops(activeCrops);
      }
    } catch (error) {
      console.error('Error fetching crops:', error);
    } finally {
      setCropsLoading(false);
    }
  };

  // Function to store disease in crop's pest/disease history
  const storeDiseaseInCrop = async (cropId, diseaseData) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return false;

      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/crops/${cropId}/pest-disease`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(diseaseData)
      });

      return response.ok;
    } catch (error) {
      console.error('Error storing disease in crop:', error);
      return false;
    }
  };

  const handleRetake = () => {
    setImage("")
    setAnalysis(null)
    setIsSpreadable(false)
    setReportSubmitted(false)
    setError("")
  }

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  React.useEffect(() => {
    fetchUserCrops();
  }, []);

  const handleReportIssue = async () => {
    if (!analysis || !isSpreadable) return;

    setReportLoading(true);
    try {
      let userLocation = null;

      if (locationType === 'field') {
        try {
          const userLocationStr = localStorage.getItem('userLocation');
          if (userLocationStr) {
            const storedLocation = JSON.parse(userLocationStr);
            if (storedLocation && storedLocation.type === 'Point' && Array.isArray(storedLocation.coordinates)) {
              userLocation = storedLocation;
            } else {
              toast.error(t('field_location_not_set') || 'Field location not set in your profile. Please update your profile first.');
              setReportLoading(false);
              return;
            }
          } else {
            toast.error(t('field_location_not_set') || 'Field location not set in your profile. Please update your profile first.');
            setReportLoading(false);
            return;
          }
        } catch (parseError) {
          console.error('Error parsing user location:', parseError);
          toast.error(t('error_fetching_field_location') || 'Error fetching field location. Please try current location instead.');
          setReportLoading(false);
          return;
        }
      } else {
        if (navigator.geolocation) {
          await new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                userLocation = {
                  type: 'Point',
                  coordinates: [pos.coords.longitude, pos.coords.latitude]
                };
                resolve();
              },
              () => resolve()
            );
          });
        }
      }

      if (userLocation) {
        if (selectedCropId) {
          const diseaseData = {
            date: new Date().toISOString(),
            type: 'disease',
            name: analysis.disease,
            severity: 5,
            affectedArea: 'Detected via AI analysis',
            treatment: analysis.advisory?.treatment ? {
              product: '',
              applicationDate: null,
              amount: 0,
              method: analysis.advisory.treatment[0] || ""
            } : null,
            effectiveness: null,
            notes: `Evidence-based detection: ${analysis.disease}.`
          };

          const cropStoreSuccess = await storeDiseaseInCrop(selectedCropId, diseaseData);
          if (cropStoreSuccess) {
            console.log('Disease successfully stored in crop history');
          } else {
            console.error('Failed to store disease in crop history');
          }
        }

        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/disease/report`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            disease: analysis.disease,
            description: "Evidence-based detection from verified model.",
            location: userLocation,
            locationType: locationType,
            selectedCropId: selectedCropId
          })
        });

        const responseText = await response.text();
        if (response.ok) {
          const successMessage = selectedCropId
            ? t('disease_recorded_and_reported') || 'Disease recorded in your crop history and nearby farmers notified!'
            : t('disease_reported_successfully') || 'Disease reported successfully! Nearby farmers will be notified.';
          toast.success(successMessage);
          setReportSubmitted(true);
        } else {
          console.error('Report failed:', responseText);
          toast.error(t('report_failed') || `Failed to report disease: ${responseText}`);
        }
      } else {
        toast.error(t('location_required') || 'Location access required to report disease outbreak.');
      }
    } catch (error) {
      console.error('Report error:', error);
      toast.error(t('report_error') || `Error reporting disease: ${error.message}. Please check console for details.`);
    } finally {
      setReportLoading(false);
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = async (ev) => {
        const imageDataUrl = ev.target.result
        setImage(imageDataUrl)
        setLoading(true);
        setError("");
        setAnalysis(null);

        const formData = new FormData();
        formData.append("file", file);
        formData.append("crop_filter", plantType); // Send crop filter to backend

        try {
          const res = await fetch(`${DISEASE_API_URL}/predict`, {
            method: "POST",
            body: formData,
          });

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            setError(errorData.detail || "Unknown error from prediction API");
            setLoading(false);
            return;
          }

          const result = await res.json();
          
          if (result.status !== "supported") {
             setError(result.message || "Unsupported prediction");
             setAnalysis({
               disease: result.disease || "Unknown",
               confidence: result.confidence,
               status: result.status
             });
          } else {
             // HYBRID RAG Check: If online, fetch enriched data from backend
             if (navigator.onLine) {
                 try {
                     const ragRes = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5002'}/api/disease/rag`, {
                         method: 'POST',
                         headers: {'Content-Type': 'application/json'},
                         body: JSON.stringify({ disease: result.disease, crop: result.crop })
                     });
                     if (ragRes.ok) {
                         const ragData = await ragRes.json();
                         if (ragData.advisory) {
                             result.advisory = ragData.advisory;
                             result.advisory.source.organization = "Krish Care 360 AI (Online RAG)";
                         }
                     }
                 } catch (e) {
                     console.log("RAG failed, falling back to local JSON", e);
                 }
             }

             setAnalysis(result);
             
             // Check if it's a spreadable disease by name to show the reporting tool
             const diseaseLower = result.disease.toLowerCase();
             if (diseaseLower.includes("blight") || diseaseLower.includes("rust") || diseaseLower.includes("mold") || diseaseLower.includes("spot")) {
                setIsSpreadable(true);
             } else {
                setIsSpreadable(false);
             }
          }

        } catch (err) {
          console.error(err);
          setError("Failed to communicate with disease API");
        } finally {
          setLoading(false);
        }
      }
      reader.readAsDataURL(file)
    }
  }


  const card = "bg-white sm:p-1  rounded-md sm:px-1 md:px-3 xl:px-6 shadow shadow-sm shadow-gray-200 p-4  m-0";
  const sectionTitle = "text-xl font-bold text-gray-800 mb-2 tracking-tight";
  const buttonPrimary = "bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg shadow transition";
  const iconBox = "flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-green-50 to-green-100 shadow text-green-600 text-2xl";

  return (
    <div className="min-h-screen bg-gray-50   sm:px-0 md:px-3 xl:px-6 py-6">
      <div className="max-w-7xl mx-auto">
        <div className={`${card} w-full`}>
          <div className="flex items-center gap-4 sm:gap-0 mb-4">
            <div className={iconBox}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <div className='pl-4'>
              <h2 className={`${sectionTitle}   `}>{t('disease_detection')}</h2>
              <p className="text-gray-500 text-sm">{t('upload_plant_images')}</p>
            </div>
          </div>

          {/* CROP PRE-FILTERING FOR ACCURACY */}
          <div className="w-full mb-6">
             <label className="block text-gray-700 font-medium mb-2">Select Crop Type (Filters AI for Accuracy):</label>
             <select 
               value={plantType} 
               onChange={(e) => setPlantType(e.target.value)} 
               className="w-full max-w-sm p-3 border border-green-300 rounded-lg shadow-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
             >
                <option value="Any">Any Crop</option>
                <option value="Tomato">Tomato</option>
                <option value="Potato">Potato</option>
                <option value="Pepper,_bell">Bell Pepper</option>
                <option value="Corn">Corn / Maize</option>
                <option value="Apple">Apple</option>
                <option value="Strawberry">Strawberry</option>
                <option value="Grape">Grape</option>
             </select>
          </div>

          <div className="w-full mb-6 overflow-visible">
            <div className="overflow-visible">
              {image ? (
                <div className=" rounded-lg overflow-hidden shadow-lg border border-gray-200 h-80 w-full max-w-3xl mx-auto">
                  <img
                    src={image}
                    alt="Uploaded plant leaf"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-2 right-2">
                    <button
                      className="bg-white/80 hover:bg-white p-2 rounded-full shadow-md transition"
                      onClick={handleRetake}
                      title={t('retake_photo')}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-700" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-dashed border-gray-300 rounded-lg h-80 w-full max-w-3xl mx-auto hover:border-green-500 transition duration-300 cursor-pointer overflow-visible" onClick={handleUploadClick}>
                  <div className="text-center p-6">
                    <div className="mb-4 bg-green-50 p-4 rounded-full inline-flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-700 mb-2">{t('upload_plant_images')}</h3>
                    <p className="text-sm text-gray-500 mb-4">{t('drag_and_drop') || 'Drag and drop your image here or click to browse'}</p>
                    <button className={buttonPrimary + " inline-flex items-center"}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      {t('upload_new_image')}
                    </button>
                  </div>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          <div className="w-full clear-both">
            <div className="mb-4 flex justify-between items-center">
              <h3 className={`${sectionTitle} `}>{t('ai_analysis_results')}</h3>
            </div>

            {loading ? (
              <div className="p-6 flex flex-col items-center justify-center">
                <div className="w-12 h-12 border-4 border-gray-200 border-t-green-600 rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600">{t('analyzing')}</p>
              </div>
            ) : analysis && analysis.status === "supported" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6">
                {/* Check if current language is Tamil and we have the tamil advisory */}
                {(() => {
                  const currentAdvisory = (i18n.language === 'ta' || i18n.language === 'tamil') && analysis.advisory_tamil 
                    ? analysis.advisory_tamil 
                    : analysis.advisory;
                  
                  return (
                    <>
                      {/* 1. Disease Detected */}
                      <div className="bg-white rounded-lg p-4 border-l-4 border-l-red-500 shadow-sm">
                        <h4 className="font-bold text-gray-800 mb-1">{t('disease_detected') || 'Disease Detected'}</h4>
                        <p className="text-gray-700 text-lg">{analysis.crop} - {analysis.disease}</p>
                      </div>

                      {/* 2. Confidence */}
                      <div className="bg-white rounded-lg p-4 border-l-4 border-l-blue-500 shadow-sm">
                        <h4 className="font-bold text-gray-800 mb-1">{t('confidence') || 'Confidence'}</h4>
                        <p className="text-gray-700 text-lg">{(analysis.confidence * 100).toFixed(2)}%</p>
                      </div>

                      {/* 3. Symptoms */}
                      {currentAdvisory?.symptoms?.length > 0 && (
                        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm md:col-span-2">
                          <h4 className="font-bold text-gray-800 mb-2 border-b pb-1">
                            {i18n.language === 'ta' || i18n.language === 'tamil' ? 'அறிகுறிகள் (Symptoms)' : 'What is it? (Symptoms)'}
                          </h4>
                          <ul className="list-disc pl-5 space-y-1">
                            {currentAdvisory.symptoms.map((item, i) => (
                              <li key={i} className="text-gray-700">{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 4. What should I do now? */}
                      {currentAdvisory?.immediate_actions?.length > 0 && (
                        <div className="bg-red-50 rounded-lg p-4 border border-red-100 shadow-sm">
                          <h4 className="font-bold text-red-800 mb-2 border-b border-red-200 pb-1">
                            {i18n.language === 'ta' || i18n.language === 'tamil' ? 'உடனடி நடவடிக்கைகள் (Immediate Actions)' : 'What should I do now?'}
                          </h4>
                          <ul className="list-disc pl-5 space-y-1">
                            {currentAdvisory.immediate_actions.map((item, i) => (
                              <li key={i} className="text-red-700">{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 5. Prevention */}
                      {currentAdvisory?.prevention?.length > 0 && (
                        <div className="bg-green-50 rounded-lg p-4 border border-green-100 shadow-sm">
                          <h4 className="font-bold text-green-800 mb-2 border-b border-green-200 pb-1">
                            {i18n.language === 'ta' || i18n.language === 'tamil' ? 'தடுப்பு முறைகள் (Prevention)' : 'How can I prevent it?'}
                          </h4>
                          <ul className="list-disc pl-5 space-y-1">
                            {currentAdvisory.prevention.map((item, i) => (
                              <li key={i} className="text-green-700">{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 6. Treatment */}
                      {currentAdvisory?.treatment?.length > 0 && (
                        <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-100 shadow-sm md:col-span-2">
                          <h4 className="font-bold text-yellow-800 mb-2 border-b border-yellow-200 pb-1">
                            {i18n.language === 'ta' || i18n.language === 'tamil' ? 'சிகிச்சை மற்றும் மேலாண்மை (Treatment / Management)' : 'Treatment / Management'}
                          </h4>
                          <ul className="list-disc pl-5 space-y-1">
                            {currentAdvisory.treatment.map((item, i) => (
                              <li key={i} className="text-yellow-700">{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* 7. Source */}
                      {currentAdvisory?.source && (
                        <div className="bg-gray-100 rounded-lg p-3 border border-gray-200 shadow-sm md:col-span-2 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-gray-600 text-sm block mb-1">Source Information</span>
                            <p className="text-gray-700 text-sm">
                              <span className="font-semibold">{currentAdvisory.source.organization}</span> - {currentAdvisory.source.title}
                            </p>
                          </div>
                          {currentAdvisory.source.url && currentAdvisory.source.url !== "#" && (
                            <a href={currentAdvisory.source.url} target="_blank" rel="noopener noreferrer" className="bg-blue-100 text-blue-700 px-3 py-1 rounded text-sm hover:bg-blue-200">
                              Verify Source
                            </a>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            ) : null}

            {error && (
              <div className="bg-red-50 text-red-600 p-4 mt-6 rounded-lg border border-red-100 shadow-sm">
                <div className="flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <span className="font-bold block text-lg">Error / Advisory Unavailable</span>
                    <span>{error}</span>
                    {analysis?.disease && analysis.disease !== "Unknown" && (
                      <p className="mt-2 text-sm">Model prediction: {analysis.disease} ({(analysis.confidence * 100).toFixed(1)}%)</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {analysis && !loading && isSpreadable && analysis.status === "supported" && (
              <div className="mt-6 bg-orange-50 border border-orange-200 rounded-lg p-4 shadow-sm">
                <div className="flex items-center mb-3">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-orange-500 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span className="text-orange-800 font-medium">
                    {t('spreadable_disease_warning') || 'Warning: This disease can spread to other plants'}
                  </span>
                </div>
                <p className="text-orange-700 mb-4">
                  {t('report_help_farmers') || 'Report this issue to help alert nearby farmers and prevent further spread.'}
                </p>

                <div className="space-y-3 mt-2">
                  <p className="text-orange-800 font-medium">
                    {t('select_detection_location') || 'Where was this disease detected?'}
                  </p>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 cursor-pointer hover:bg-orange-100 p-2 rounded-lg transition">
                      <input
                        type="radio"
                        value="current"
                        checked={locationType === 'current'}
                        onChange={(e) => setLocationType(e.target.value)}
                        className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                      />
                      <span className="text-orange-700">
                        {t('current_location') || 'Current Location (GPS)'}
                      </span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer hover:bg-orange-100 p-2 rounded-lg transition">
                      <input
                        type="radio"
                        value="field"
                        checked={locationType === 'field'}
                        onChange={(e) => setLocationType(e.target.value)}
                        className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                      />
                      <span className="text-orange-700">
                        {t('my_field') || 'My Field/Farm'}
                      </span>
                    </label>
                  </div>
                  {locationType === 'field' && (
                    <p className="text-orange-600 bg-orange-100 p-3 rounded-lg">
                      {t('field_location_note') || 'This will use your saved field location from your profile.'}
                    </p>
                  )}
                </div>

                <div className="space-y-3 mt-4">
                  <p className="text-orange-800 font-medium">
                    {t('select_affected_crop') || 'Which crop is affected? (Optional)'}
                  </p>
                  {cropsLoading ? (
                    <div className="flex items-center gap-2 p-3 bg-orange-100 rounded-lg">
                      <div className="w-4 h-4 border-2 border-orange-600 border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-orange-700">{t('loading_crops') || 'Loading your crops...'}</span>
                    </div>
                  ) : crops.length > 0 ? (
                    <select
                      value={selectedCropId}
                      onChange={(e) => setSelectedCropId(e.target.value)}
                      className="w-full p-3 border border-orange-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                    >
                      <option value="">{t('no_specific_crop') || 'No specific crop (general area)'}</option>
                      {crops.map(crop => (
                        <option key={crop._id} value={crop._id}>
                          {crop.name} {crop.variety ? `(${crop.variety})` : ''} - {crop.status}
                          {crop.location && ` • ${crop.location}`}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="bg-gray-100 p-3 rounded-lg">
                      <p className="text-gray-600">
                        {t('no_active_crops') || 'No active crops found. The disease will be reported as a general area issue.'}
                      </p>
                    </div>
                  )}
                  {selectedCropId && (
                    <p className="text-orange-600 bg-orange-100 p-3 rounded-lg text-sm">
                      <strong>{t('note') || 'Note'}:</strong> {t('crop_disease_record_note') || 'This disease will be recorded in your crop history for tracking and management purposes.'}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleReportIssue}
                  disabled={reportLoading || reportSubmitted}
                  className={`w-full mt-4 font-medium py-2 px-4 rounded-lg shadow transition-colors ${reportSubmitted
                    ? 'bg-green-600 text-white cursor-not-allowed'
                    : reportLoading
                      ? 'bg-orange-400 text-white cursor-not-allowed'
                      : 'bg-orange-600 hover:bg-orange-700 text-white'
                    }`}
                >
                  {reportSubmitted ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                      </svg>
                      {t('report_submitted') || 'Report Submitted Successfully'}
                    </span>
                  ) : reportLoading ? (
                     <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      {t('reporting') || 'Reporting...'}
                    </span>
                  ) : (
                    t('report_disease_outbreak') || 'Report Disease Outbreak'
                  )}
                </button>

                {/* Integration Link to Soil & Farm Decision Engine */}
                <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-emerald-900 text-base">Complete Your Farm Assessment</h4>
                    <p className="text-xs text-emerald-700 mt-0.5">Combine this disease result with soil NPK & irrigation analysis for a total Farm Action Plan.</p>
                  </div>
                  <button
                    onClick={() => {
                      localStorage.setItem('activeDiseaseResult', JSON.stringify({
                        crop: analysis.crop,
                        disease: analysis.disease,
                        confidence: analysis.confidence,
                        status: analysis.status,
                        advisory: analysis.advisory,
                        advisory_tamil: analysis.advisory_tamil
                      }));
                      toast.info('Disease context saved to Farm Decision Engine!');
                      navigate('/soil-advisory');
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-5 rounded-xl shadow-sm transition flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>🌱 Check Soil & Complete Farm Assessment</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DetectDisease;
