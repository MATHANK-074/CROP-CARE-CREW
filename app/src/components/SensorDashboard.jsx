// app/src/components/SensorDashboard.jsx
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';

const SensorDashboard = () => {
  const [reading, setReading] = useState(null);
  const deviceId = localStorage.getItem('deviceId') || 'KRISHICARE_ESP32_01'; // fallback

  const fetchReading = async () => {
    try {
      const res = await axios.get(`${process.env.VITE_API_BASE_URL}/api/sensor/latest`, {
        params: { device_id: deviceId }
      });
      if (res.data.success) {
        setReading(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch sensor data', err);
      toast.error('Unable to load sensor data');
    }
  };

  useEffect(() => {
    fetchReading();
    const interval = setInterval(fetchReading, 300000); // refresh every 5 min
    return () => clearInterval(interval);
  }, []);

  if (!reading) {
    return <div className="p-4">Loading sensor data...</div>;
  }

  const { soilMoisture, ph, nitrogen, phosphorus, potassium, waterDetected, timestamp } = reading;

  const formatDate = (dateStr) => new Date(dateStr).toLocaleString();

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-xl font-semibold">Device: {deviceId}</h2>
      <p>Last Update: {formatDate(timestamp)}</p>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">Soil Moisture</h3>
          <p>{soilMoisture}%</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">pH</h3>
          <p>{ph}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">Nitrogen (N)</h3>
          <p>{nitrogen}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">Phosphorus (P)</h3>
          <p>{phosphorus}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">Potassium (K)</h3>
          <p>{potassium}</p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-medium">Water Detected</h3>
          <p>{waterDetected ? 'Yes' : 'No'}</p>
        </div>
      </div>
    </div>
  );
};

export default SensorDashboard;
