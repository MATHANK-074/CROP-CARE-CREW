import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChartLine, faRobot, faDisease, faTemperatureHigh, faCloudSunRain, faExclamationTriangle, faLeaf } from '@fortawesome/free-solid-svg-icons';
import { useTranslation } from 'react-i18next';

const PLFAnalyticsDashboard = () => {
  const { t } = useTranslation();
  const [analyzing, setAnalyzing] = useState(false);
  const [insights, setInsights] = useState(null);

  const runAdvancedAnalytics = () => {
    setAnalyzing(true);
    // Simulate AI API call
    setTimeout(() => {
      setInsights({
        diseaseRisks: [
          {
            target: 'Poultry Flock A',
            disease: 'Avian Influenza Risk',
            probability: 'Medium (45%)',
            reason: 'High local humidity (82%) combined with recent temperature drop. 3 birds logged with reduced feed intake.',
            action: 'Increase coop ventilation and monitor water consumption closely.'
          },
          {
            target: 'Cow #102',
            disease: 'Clinical Mastitis',
            probability: 'High (80%)',
            reason: 'Milk yield dropped by 15% over 3 days. Elevated resting time detected.',
            action: 'Perform immediate CMT (California Mastitis Test) and isolate if positive.'
          }
        ],
        yieldForecast: {
          milk: { current: '420 L/day', predicted: '405 L/day', trend: 'down', reason: 'Approaching dry period for 3 high-yield cows.' },
          eggs: { current: '480 /day', predicted: '495 /day', trend: 'up', reason: 'Flock B entering peak lay phase.' }
        },
        feedEfficiency: {
          status: 'Sub-optimal',
          recommendation: 'Increase protein ratio by 2% for Layer Hens (Flock B) to support peak egg production.'
        }
      });
      setAnalyzing(false);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-slate-900 rounded-2xl p-8 relative overflow-hidden shadow-lg">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500 rounded-full opacity-10 blur-3xl -translate-y-1/2 translate-x-1/3"></div>
        <div className="relative z-10 flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-extrabold text-white flex items-center mb-2">
              <FontAwesomeIcon icon={faRobot} className="text-emerald-400 mr-4" />
              Precision AI Analytics
            </h2>
            <p className="text-slate-400 font-medium">Cloud-Edge AI analyzing herd health, climate data, and production trends.</p>
          </div>
          <button 
            onClick={runAdvancedAnalytics}
            disabled={analyzing}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-6 rounded-xl shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {analyzing ? (
              <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-3"></div> Computing...</>
            ) : (
              <><FontAwesomeIcon icon={faChartLine} className="mr-2" /> Run AI Analysis</>
            )}
          </button>
        </div>
      </div>

      {!insights && !analyzing && (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/60 shadow-[var(--shadow-card)]">
          <FontAwesomeIcon icon={faCloudSunRain} className="text-6xl text-slate-200 mb-4" />
          <h3 className="text-xl font-bold text-slate-600 mb-2">Awaiting Analysis</h3>
          <p className="text-slate-500">Run the AI engine to correlate weather data, feed logs, and medical history.</p>
        </div>
      )}

      {analyzing && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1,2,3].map(i => (
            <div key={i} className="bg-white rounded-2xl p-6 border border-slate-200/60 shadow-[var(--shadow-card)] animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-1/3 mb-4"></div>
              <div className="h-10 bg-slate-100 rounded w-full mb-2"></div>
              <div className="h-10 bg-slate-100 rounded w-full"></div>
            </div>
          ))}
        </div>
      )}

      {insights && !analyzing && (
        <div className="space-y-6">
          
          {/* Predictive Disease Risk */}
          <div className="bg-white rounded-2xl shadow-[var(--shadow-card)] border border-slate-200/60 overflow-hidden">
            <div className="bg-red-50 p-4 border-b border-red-100 flex items-center">
              <FontAwesomeIcon icon={faDisease} className="text-red-500 text-xl mr-3" />
              <h3 className="font-bold text-red-900 text-lg">Predictive Biosecurity & Health Risks</h3>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {insights.diseaseRisks.map((risk, idx) => (
                <div key={idx} className="border border-slate-100 rounded-xl p-5 bg-slate-50">
                  <div className="flex justify-between items-start mb-3">
                    <span className="font-bold text-slate-800">{risk.target}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${risk.probability.includes('High') ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                      {risk.probability}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-700 text-lg mb-2">{risk.disease}</h4>
                  <p className="text-sm text-slate-600 mb-4 bg-white p-3 rounded-lg border border-slate-200"><span className="font-semibold text-slate-700">AI Trigger:</span> {risk.reason}</p>
                  <div className="flex items-start text-sm text-red-700 font-medium">
                    <FontAwesomeIcon icon={faExclamationTriangle} className="mt-1 mr-2" />
                    {risk.action}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Yield Forecasting */}
            <div className="bg-white rounded-2xl shadow-[var(--shadow-card)] border border-slate-200/60 overflow-hidden">
              <div className="bg-blue-50 p-4 border-b border-blue-100 flex items-center">
                <FontAwesomeIcon icon={faChartLine} className="text-blue-600 text-xl mr-3" />
                <h3 className="font-bold text-blue-900 text-lg">Yield Forecast (30 Days)</h3>
              </div>
              <div className="p-6 space-y-6">
                
                {/* Milk */}
                <div>
                  <div className="flex justify-between items-end mb-2">
                    <h4 className="font-bold text-slate-700">Dairy Production</h4>
                    <span className={`text-sm font-bold ${insights.yieldForecast.milk.trend === 'up' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {insights.yieldForecast.milk.trend === 'up' ? '↗ Increasing' : '↘ Decreasing'}
                    </span>
                  </div>
                  <div className="flex gap-4 mb-2">
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 flex-1">
                      <div className="text-xs text-slate-500 uppercase font-bold mb-1">Current</div>
                      <div className="text-xl font-extrabold text-slate-800">{insights.yieldForecast.milk.current}</div>
                    </div>
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 flex-1">
                      <div className="text-xs text-blue-500 uppercase font-bold mb-1">Predicted</div>
                      <div className="text-xl font-extrabold text-blue-800">{insights.yieldForecast.milk.predicted}</div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 italic">AI Note: {insights.yieldForecast.milk.reason}</p>
                </div>

                <hr className="border-slate-100" />

                {/* Eggs */}
                <div>
                  <div className="flex justify-between items-end mb-2">
                    <h4 className="font-bold text-slate-700">Poultry Production</h4>
                    <span className={`text-sm font-bold ${insights.yieldForecast.eggs.trend === 'up' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {insights.yieldForecast.eggs.trend === 'up' ? '↗ Increasing' : '↘ Decreasing'}
                    </span>
                  </div>
                  <div className="flex gap-4 mb-2">
                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 flex-1">
                      <div className="text-xs text-slate-500 uppercase font-bold mb-1">Current</div>
                      <div className="text-xl font-extrabold text-slate-800">{insights.yieldForecast.eggs.current}</div>
                    </div>
                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 flex-1">
                      <div className="text-xs text-blue-500 uppercase font-bold mb-1">Predicted</div>
                      <div className="text-xl font-extrabold text-blue-800">{insights.yieldForecast.eggs.predicted}</div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 italic">AI Note: {insights.yieldForecast.eggs.reason}</p>
                </div>

              </div>
            </div>

            {/* Precision Feeding */}
            <div className="bg-white rounded-2xl shadow-[var(--shadow-card)] border border-slate-200/60 overflow-hidden flex flex-col">
              <div className="bg-emerald-50 p-4 border-b border-emerald-100 flex items-center">
                <FontAwesomeIcon icon={faLeaf} className="text-emerald-600 text-xl mr-3" />
                <h3 className="font-bold text-emerald-900 text-lg">Precision Feeding AI</h3>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-center">
                <div className="text-center mb-6">
                  <div className="inline-flex items-center justify-center w-20 h-20 bg-amber-100 rounded-full mb-4">
                    <FontAwesomeIcon icon={faTemperatureHigh} className="text-3xl text-amber-500" />
                  </div>
                  <h4 className="text-xl font-bold text-slate-800 mb-2">FCR Status: {insights.feedEfficiency.status}</h4>
                  <p className="text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    "{insights.feedEfficiency.recommendation}"
                  </p>
                </div>
                <button className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl transition-colors">
                  Apply New Ration Plan
                </button>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
};

export default PLFAnalyticsDashboard;
