const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
// node-fetch v3 is ESM only - either use import or downgrade to v2
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));
const { createServer } = require('http');
const { Server } = require('socket.io');
const schedule = require('node-schedule');

const path = require('path');

// Load environment variables from .env in server folder
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:5173", "http://localhost:5174","https://ai-farming-assistant.vercel.app/","agri-tech-app-hv70.onrender.com"], // Multiple frontend URLs
    methods: ["GET", "POST"]
  }
});

app.use(cors());

// Configure headers for OAuth compatibility
app.use((req, res, next) => {
  // In development, relax COOP to avoid blocking window.postMessage (dev tools, HMR, etc.)
  if (process.env.NODE_ENV === 'development') {
    res.setHeader('Cross-Origin-Opener-Policy', 'unsafe-none');
  } else {
    // Production: keep OAuth-compatible isolation while allowing popups
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  }

  // Remove problematic headers that interfere with OAuth flows
  res.removeHeader('Cross-Origin-Embedder-Policy');
  res.removeHeader('Cross-Origin-Resource-Policy');

  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));



// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Make io available to routes
app.set('io', io);

// Health check endpoints for client-side connection testing
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'KrishiGuard Backend',
    status: 'healthy',
  });
});

app.get('/api/health-check', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

// Connect to MongoDB
const { startMarketScheduler, stopMarketScheduler } = require('./services/marketSchedulerService');
const { reconcileActiveFeedAlerts } = require('./services/livestock/feedAlertService');
const { reconcilePendingFeedFinance } = require('./services/livestock/feedFinanceService');
const { reconcilePendingFeedUsage } = require('./services/livestock/feedInventoryService');
const { processDuePushDeliveries } = require('./services/notifications/notificationWorker');
const { reconcilePendingMilkFinance } = require('./services/livestock/milkProductionService');
const { reconcileDairyFinance } = require('./services/livestock/dairyFinanceService');
mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true, family: 4 })
  .then(() => {
    console.log('MongoDB connected');
    startMarketScheduler({ readyState: mongoose.connection.readyState });
    reconcileActiveFeedAlerts().catch((err) => {
      console.error('Non-fatal startup feed alert reconciliation error:', err?.message || err);
    });
    reconcilePendingFeedFinance().catch((err) => {
      console.error('Non-fatal startup feed finance reconciliation error:', err?.message || err);
    });
    reconcilePendingMilkFinance().catch((err) => {
      console.error('Non-fatal startup milk finance reconciliation error:', err?.message || err);
    });
    reconcileDairyFinance().catch((err) => {
      console.error('Non-fatal startup dairy finance reconciliation error:', err?.message || err);
    });
    reconcilePendingFeedUsage().catch((err) => {
      console.error('Non-fatal startup feed usage reconciliation error:', err?.message || err);
    });
    processDuePushDeliveries().catch((err) => {
      console.error('Non-fatal startup notification worker error:', err?.message || err);
    });
    const notifTimer = setInterval(() => {
      processDuePushDeliveries().catch(() => {});
    }, 60_000);
    if (typeof notifTimer.unref === 'function') notifTimer.unref();
  })
  .catch(err => console.error('MongoDB error:', err));

process.on('SIGINT', () => {
  stopMarketScheduler();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopMarketScheduler();
  process.exit(0);
});

// Routes

app.use('/api/auth', require('./routes/auth'));
app.use('/api/app', require('./routes/appVersion'));
app.use('/api/profile/account-security', require('./routes/accountSecurity'));
app.use('/api/profile', require('./routes/profilePreferences'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/farms', require('./routes/farms'));
app.use('/api/farms/:farmId/plots', require('./routes/plots'));
app.use('/api/farms/:farmId', require('./routes/farmModules'));
app.use('/api/weather', require('./routes/weather'));
app.use('/api/farms', require('./routes/soilHealth'));
app.use('/api/farms', require('./routes/riskAssessment'));
app.use('/api/farms', require('./routes/farmAlerts'));
app.use('/api', require('./routes/tnCropRecommendations'));
app.use('/api', require('./routes/tnFertilizer'));
app.use('/api/crops', require('./routes/crops'));
app.use('/api/disease', require('./routes/disease'));
app.use('/api/tools/disease', require('./routes/toolsDisease'));
app.use('/api/tools/pest', require('./routes/toolsPest'));
app.use('/api/tools/recovery', require('./routes/toolsRecovery'));
app.use('/api/tools/nutrients', require('./routes/toolsNutrients'));
app.use('/api/tools/treatment-recovery', require('./routes/treatmentRecovery'));
app.use('/api/activities', require('./routes/activities'));
// Market prices proxy
app.use('/api/market', require('./routes/market'));
// Government API crop prices
app.use('/api/prices', require('./routes/prices'));
// Use full task API with daily tasks support
app.use('/api/tasks', require('./routes/tasks'));
// Farming assistant chatbot
app.use('/api/chat', require('./routes/chat'));
// Government Schemes module
app.use('/api/schemes', require('./routes/schemes'));
// Livestock module
app.use('/api/livestock', require('./routes/livestock'));
// Feed module
app.use('/api/feed', require('./routes/feed'));
app.use('/api/feed-optimization', require('./routes/feedOptimization'));
app.use('/api/farm-settings', require('./routes/farmSettings'));
app.use('/api/ml', require('./routes/ml'));
// Reproductive AI module
app.use('/api/reproductive', require('./routes/reproductive'));
// ML-Ready Intelligence & Farm Data Center
app.use('/api/intelligence', require('./routes/intelligence'));
// Hardware Telemetry
app.use('/api/hardware', require('./routes/hardware'));
app.use('/api/sensor', require('./routes/sensor'));
// Soil & Nutrient Advisory module
app.use('/api/soil', require('./routes/soil'));
app.use('/api/tools/soil', require('./routes/toolsSoilHealth'));
app.use('/api/tools/agri-assistant', require('./routes/agriAssistant'));
// Fertilizer Advisory module
app.use('/api/fertilizer', require('./routes/fertilizer'));

// Simple task generation endpoint
app.post('/api/tasks/generate', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Simple response for now
    res.status(200).json({
      success: true,
      message: 'Tasks available via /api/tasks endpoint',
      generated: true
    });

  } catch (error) {
    console.error('Error generating tasks:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to generate tasks',
      error: error.message
    });
  }
});

// Error handling middleware

app.post('/api/weather-analysis', async (req, res) => {
  try {
    const { weatherData } = req.body;

    const prompt = `Given the following weather data, provide comprehensive farming advice including irrigation recommendations. Return ONLY a JSON object with these fields: "advice", "disease_risk", "recommendations", "precautions", "irrigation_advice", "soil_moisture_tips", "watering_schedule". 

    Weather data: ${JSON.stringify(weatherData)}

    Provide specific irrigation advice based on:
    - Current temperature and humidity
    - Expected rainfall in coming days
    - Soil moisture considerations
    - Optimal watering times
    - Water conservation tips`;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    if (!geminiResponse.ok) {
      throw new Error('Failed to get AI analysis');
    }

    const data = await geminiResponse.json();
    const geminiText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    let result = null;
    try {
      result = JSON.parse(geminiText);
    } catch {
      // fallback: try to extract JSON from the response
      const match = geminiText.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          result = JSON.parse(match[0]);
        } catch {
          throw new Error('Invalid response format');
        }
      } else {
        throw new Error('No valid JSON found in response');
      }
    }

    if (result && result.advice) {
      res.json(result);
    } else {
      throw new Error('Invalid analysis format');
    }
  } catch (error) {
    console.error('Weather analysis error:', error);
    res.status(500).json({ error: error.message || 'Failed to analyze weather' });
  }
});

// Ensure unknown /api/* routes always return JSON instead of static HTML
app.use('/api', (req, res) => {
  return res.status(404).json({ success: false, message: 'API endpoint not found' });
});

// Root health fallback (legacy standalone web SPA removed; Expo mobile/web runs on port 8081)
app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.send('Krish Care 360 Simple API Running');
});

// Self-unregistering kill-switch for any legacy PWA Service Worker cached on localhost:5001
app.get(['/sw.js', '/service-worker.js'], (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Clear-Site-Data', '"cache", "storage"');
  res.status(200).send(
    [
      'self.addEventListener("install", () => self.skipWaiting());',
      'self.addEventListener("activate", (event) => {',
      '  event.waitUntil((async () => {',
      '    const keys = await caches.keys();',
      '    await Promise.all(keys.map((k) => caches.delete(k)));',
      '    await self.registration.unregister();',
      '    const clients = await self.clients.matchAll({ type: "window" });',
      '    clients.forEach((client) => client.navigate(client.url));',
      '  })());',
      '});',
    ].join('\n')
  );
});

// JSON 404 fallback for any non-API route (including legacy /login, /register paths)
app.use((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Clear-Site-Data', '"cache", "storage"');
  return res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// Socket.io connection handling
let connectionCount = 0;
const isDev = process.env.NODE_ENV === 'development';

io.on('connection', (socket) => {
  connectionCount++;

  // Only log every 10th connection in production, all in development
  if (isDev || connectionCount % 10 === 0) {
    console.log(`🔗 User connected: ${socket.id} (Total: ${connectionCount})`);
  }

  // Join user to their personal room for targeted alerts
  socket.on('join-user-room', (userId) => {
    socket.join(`user-${userId}`);
    if (isDev && Math.random() < 0.2) {
      console.log(`👤 User ${userId} joined room`);
    }
  });

  socket.on('disconnect', () => {
    connectionCount = Math.max(0, connectionCount - 1);
    if (isDev || connectionCount % 10 === 0) {
      console.log(`🔌 User disconnected: ${socket.id} (Active: ${connectionCount})`);
    }
  });
});

// Global error handler middleware - must be after all routes
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  console.error('Error stack:', err.stack);
  res.status(500).json({
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'production' ? 'Something went wrong' : err.message
  });
});

// Process-level error handling
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  console.error(error.stack);
  // In production, you might want to restart the server or perform cleanup here
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // In production, you might want to restart the server or perform cleanup here
});

// Import task recommendation generator
const { generateAllUserTaskRecommendations } = require('./utils/taskRecommendationGenerator');
const User = require('./models/User');

// DISABLED: Schedule daily task recommendation generation to prevent rate limits
// Only generate tasks when users actually visit the site
// 
// schedule.scheduleJob('0 5 * * *', async function () {
//   console.log('Running scheduled daily task recommendation generation...');

//   try {
//     // Get all active users
//     const users = await User.find().select('_id location');

//     let totalTasksGenerated = 0;

//     // Generate recommendations for each user
//     for (const user of users) {
//       try {
//         // Enhanced options for better task generation
//         const enhancedOptions = {
//           includeWeatherTasks: true,
//           includeGrowthStageTasks: true,
//           includeDiseaseTasks: true,
//           includeSeasonalTasks: true,
//           daysToLookAhead: 7,
//           prioritizeUrgentTasks: true,
//           weatherData: await getWeatherDataSafely(user.location), // Safely get weather data
//           diseaseRisks: {} // Could be enhanced with disease detection API
//         };

//         const result = await generateAllUserTaskRecommendations(user._id, enhancedOptions);
//         totalTasksGenerated += result.taskCount;
//         console.log(`Generated ${result.taskCount} tasks for user ${user._id} (${result.cropResults.length} crops)`);
//       } catch (error) {
//         console.error(`Error generating tasks for user ${user._id}:`, error.message);
//       }
//     }

//     console.log(`Daily task generation complete. Generated ${totalTasksGenerated} tasks across ${users.length} users.`);

//     // Log completion with timestamp for monitoring
//     console.log(`Task generation completed at: ${new Date().toISOString()}`);
//   } catch (error) {
//     console.error('Error in scheduled task generation:', error);
//   }
// });

// Helper function to safely get weather data (with fallback)
async function getWeatherDataSafely(location) {
  try {
    // If you have a weather API, implement it here
    // For now, return a basic structure that won't break the system
    return {
      temp: 25, // Default temperature
      humidity: 60,
      daily: [
        {
          time: new Date().toISOString(),
          values: {
            temperatureMax: 28,
            temperatureMin: 18,
            precipitation: 0,
            precipitationProbability: 10
          }
        }
      ]
    };
  } catch (error) {
    console.warn('Weather data not available, using defaults:', error.message);
    return { temp: 25, daily: [] };
  }
}

const PORT = process.env.PORT || 5000;
// Bind host explicitly so PaaS port scans detect the listening socket
const HOST = process.env.HOST || '0.0.0.0';

// Global error handler middleware - must be after all routes
app.use((err, req, res, next) => {
  console.error('❌ Unhandled error:', err);
  console.error('❌ Error stack:', err.stack);
  console.error('❌ Request URL:', req.url);
  console.error('❌ Request method:', req.method);
  console.error('❌ Request body:', req.body);

  res.status(500).json({
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Process-level error handling
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  console.error(error.stack);
  // In production, you might want to restart the server or perform cleanup here
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  // Application specific logging, throwing an error, or other logic here
});

server.listen(PORT, HOST, () => {
  console.log(`🚀 Server running on ${HOST}:${PORT}`);

  // Check critical environment variables
  const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET'];
  const missing = requiredEnvVars.filter(env => !process.env[env]);

  if (missing.length > 0) {
    console.error('❌ Missing required environment variables:', missing);
    console.error('❌ Server may not function properly!');
  } else {
    console.log('✅ All required environment variables are set');
  }
});

