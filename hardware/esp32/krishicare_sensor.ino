/**
 * KrishiCare 360 — ESP32 Sensor Firmware
 * 
 * Reads soil moisture, pH, NPK (RS485), and water sensors.
 * Displays live values on I2C LCD.
 * POSTs JSON to the backend API over WiFi.
 * Buffers data in SPIFFS when offline and syncs on reconnect.
 * 
 * Hardware:
 *   ESP32 DevKit | NPK RS485 Sensor | MAX485 TTL Converter
 *   Capacitive Soil Moisture (GPIO 34) | pH Sensor (GPIO 35)
 *   Water Sensor (GPIO 32) | I2C LCD 16x2 (SDA 21, SCL 22)
 * 
 * Libraries required (install via Arduino Library Manager):
 *   - LiquidCrystal_I2C
 *   - ArduinoJson (v6 or v7)
 *   - WiFi (built-in ESP32)
 *   - HTTPClient (built-in ESP32)
 *   - SPIFFS (built-in ESP32)
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <SPIFFS.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <ArduinoJson.h>
#include "config.h"

// ─── GLOBALS ─────────────────────────────────────────────────────────
LiquidCrystal_I2C lcd(LCD_I2C_ADDR, LCD_COLS, LCD_ROWS);

// UART2 for RS485 NPK sensor
HardwareSerial modbusSerial(2);

// Latest sensor readings
float soilMoisture = 0;
float phValue = 0;
int nitrogen = 0;
int phosphorus = 0;
int potassium = 0;
bool waterDetected = false;

// Timing
unsigned long lastSensorRead = 0;
unsigned long lastUpload = 0;
unsigned long lastLCDUpdate = 0;
unsigned long lastSPIFFSSync = 0;
int lcdPage = 0;  // Rotates through display pages

// WiFi state
bool wifiConnected = false;


// ─── SETUP ───────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("=========================================");
  Serial.println("  KrishiCare 360 — ESP32 Sensor Hub");
  Serial.println("  Device: " DEVICE_ID);
  Serial.println("=========================================");

  // Initialize I2C LCD
  Wire.begin(LCD_SDA_PIN, LCD_SCL_PIN);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("KrishiCare 360");
  lcd.setCursor(0, 1);
  lcd.print("Starting...");

  // Initialize pins
  pinMode(SOIL_MOISTURE_PIN, INPUT);
  pinMode(WATER_SENSOR_PIN, INPUT);
  pinMode(PH_SENSOR_PIN, INPUT);
  pinMode(RS485_DE_RE_PIN, OUTPUT);
  digitalWrite(RS485_DE_RE_PIN, LOW);  // RS485 receive mode

  // Initialize UART2 for RS485
  modbusSerial.begin(9600, SERIAL_8N1, RS485_RX_PIN, RS485_TX_PIN);
  Serial.println("[RS485] UART2 initialized (9600 baud)");

  // Initialize SPIFFS for offline buffering
  if (!SPIFFS.begin(true)) {
    Serial.println("[SPIFFS] Mount failed! Offline buffering disabled.");
  } else {
    Serial.println("[SPIFFS] Mounted OK");
  }

  // Connect to WiFi
  connectWiFi();

  Serial.println("[SETUP] ESP32 STARTED — all sensors ready");
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Sensors Ready!");
  delay(1500);
}


// ─── MAIN LOOP ───────────────────────────────────────────────────────
void loop() {
  unsigned long now = millis();

  // 1. Read sensors periodically
  if (now - lastSensorRead >= SENSOR_READ_INTERVAL_MS || lastSensorRead == 0) {
    lastSensorRead = now;
    readAllSensors();
    printSensorData();
  }

  // 2. Upload data periodically
  if (now - lastUpload >= UPLOAD_INTERVAL_MS || lastUpload == 0) {
    lastUpload = now;
    uploadSensorData();
  }

  // 3. Rotate LCD display
  if (now - lastLCDUpdate >= LCD_UPDATE_INTERVAL_MS) {
    lastLCDUpdate = now;
    updateLCD();
  }

  // 4. Try syncing offline data
  if (now - lastSPIFFSSync >= SPIFFS_SYNC_INTERVAL_MS) {
    lastSPIFFSSync = now;
    syncOfflineData();
  }

  delay(100);  // Small delay to prevent watchdog issues
}


// ─── SENSOR READING FUNCTIONS ────────────────────────────────────────

void readAllSensors() {
  Serial.println("[SENSOR] Reading all sensors...");

  // 1. Soil Moisture (capacitive, analog)
  int rawMoisture = analogRead(SOIL_MOISTURE_PIN);
  soilMoisture = map(rawMoisture, MOISTURE_DRY_RAW, MOISTURE_WET_RAW, 0, 100);
  soilMoisture = constrain(soilMoisture, 0, 100);

  // 2. pH Sensor (analog via voltage divider)
  float phTotal = 0;
  for (int i = 0; i < PH_SAMPLES; i++) {
    phTotal += analogRead(PH_SENSOR_PIN);
    delay(10);
  }
  float phAvgRaw = phTotal / PH_SAMPLES;
  float phVoltage = phAvgRaw * (3.3 / 4095.0);  // ESP32 is 3.3V, 12-bit ADC
  phValue = PH_SLOPE * phVoltage + PH_OFFSET;
  phValue = constrain(phValue, 0.0, 14.0);

  // 3. Water Sensor (digital)
  waterDetected = (digitalRead(WATER_SENSOR_PIN) == LOW);  // LOW = water detected (common)

  // 4. NPK Sensor (RS485 Modbus)
  nitrogen = readNPKValue(NITROGEN_REQ, sizeof(NITROGEN_REQ));
  delay(200);
  phosphorus = readNPKValue(PHOSPHORUS_REQ, sizeof(PHOSPHORUS_REQ));
  delay(200);
  potassium = readNPKValue(POTASSIUM_REQ, sizeof(POTASSIUM_REQ));
  delay(200);
}

/**
 * Read a single NPK value via RS485 Modbus RTU
 */
int readNPKValue(const byte* request, size_t len) {
  byte response[7];

  // Switch to transmit mode
  digitalWrite(RS485_DE_RE_PIN, HIGH);
  delay(5);

  // Send Modbus request
  modbusSerial.write(request, len);
  modbusSerial.flush();

  // Switch to receive mode
  digitalWrite(RS485_DE_RE_PIN, LOW);
  delay(100);

  // Read response
  int bytesRead = 0;
  unsigned long startTime = millis();
  while (bytesRead < 7 && (millis() - startTime) < 500) {
    if (modbusSerial.available()) {
      response[bytesRead++] = modbusSerial.read();
    }
  }

  // Clear any remaining bytes
  while (modbusSerial.available()) {
    modbusSerial.read();
  }

  if (bytesRead >= 5) {
    // Value is at bytes 3-4 (big-endian)
    int value = (response[3] << 8) | response[4];
    return value;
  }

  Serial.println("[NPK] Read failed (timeout or insufficient bytes)");
  return -1;
}


// ─── DATA UPLOAD ─────────────────────────────────────────────────────

void uploadSensorData() {
  // Build JSON payload
  String payload = buildPayload();

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnected = true;
    bool success = postToBackend(payload);

    if (success) {
      Serial.println("[UPLOAD] DATA UPLOADED successfully");
    } else {
      Serial.println("[UPLOAD] Failed — saving to SPIFFS");
      saveToSPIFFS(payload);
    }
  } else {
    wifiConnected = false;
    Serial.println("[UPLOAD] WiFi disconnected — saving to SPIFFS");
    saveToSPIFFS(payload);

    // Try to reconnect
    connectWiFi();
  }
}

/**
 * Build the JSON payload matching the backend SensorReading schema
 */
String buildPayload() {
  StaticJsonDocument<512> doc;

  doc["device_id"] = DEVICE_ID;
  doc["timestamp"] = getISOTimestamp();
  doc["soil_moisture"] = round(soilMoisture * 100) / 100.0;
  doc["ph"] = round(phValue * 100) / 100.0;
  doc["nitrogen"] = nitrogen;
  doc["phosphorus"] = phosphorus;
  doc["potassium"] = potassium;
  doc["water_detected"] = waterDetected;

  String output;
  serializeJson(doc, output);
  return output;
}

/**
 * POST JSON payload to the backend API
 */
bool postToBackend(const String& payload) {
  HTTPClient http;
  http.begin(BACKEND_URL);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(HTTP_TIMEOUT_MS);

  Serial.print("[HTTP] POST → ");
  Serial.println(BACKEND_URL);
  Serial.print("[HTTP] Payload: ");
  Serial.println(payload);

  int httpCode = http.POST(payload);

  if (httpCode == 200 || httpCode == 201) {
    String response = http.getString();
    Serial.print("[HTTP] Response: ");
    Serial.println(response);
    http.end();
    return true;
  } else {
    Serial.print("[HTTP] Error code: ");
    Serial.println(httpCode);
    if (httpCode > 0) {
      Serial.print("[HTTP] Body: ");
      Serial.println(http.getString());
    }
    http.end();
    return false;
  }
}


// ─── OFFLINE SPIFFS BUFFER ──────────────────────────────────────────

void saveToSPIFFS(const String& payload) {
  File file = SPIFFS.open(OFFLINE_FILE, FILE_APPEND);
  if (!file) {
    Serial.println("[SPIFFS] Failed to open file for writing");
    return;
  }

  file.println(payload);  // One JSON per line
  file.close();
  Serial.println("[SPIFFS] Data saved for later sync");
}

/**
 * Try to sync any buffered offline data to the backend
 */
void syncOfflineData() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (!SPIFFS.exists(OFFLINE_FILE)) return;

  File file = SPIFFS.open(OFFLINE_FILE, FILE_READ);
  if (!file || file.size() == 0) {
    file.close();
    return;
  }

  Serial.println("[SYNC] Syncing offline data...");
  int synced = 0;
  int failed = 0;

  // Read line by line and POST each
  String failedLines = "";
  while (file.available()) {
    String line = file.readStringUntil('\n');
    line.trim();
    if (line.length() < 10) continue;  // Skip empty/corrupt lines

    if (postToBackend(line)) {
      synced++;
    } else {
      failed++;
      failedLines += line + "\n";
    }
    delay(500);  // Don't spam the server
  }
  file.close();

  // Rewrite file with only the failed lines
  if (failed > 0) {
    File rewrite = SPIFFS.open(OFFLINE_FILE, FILE_WRITE);
    if (rewrite) {
      rewrite.print(failedLines);
      rewrite.close();
    }
  } else {
    SPIFFS.remove(OFFLINE_FILE);
  }

  Serial.printf("[SYNC] SYNC COMPLETE — %d uploaded, %d still pending\n", synced, failed);
}


// ─── LCD DISPLAY ─────────────────────────────────────────────────────

void updateLCD() {
  lcd.clear();

  switch (lcdPage) {
    case 0:
      lcd.setCursor(0, 0);
      lcd.print("Moisture: ");
      lcd.print((int)soilMoisture);
      lcd.print("%");
      lcd.setCursor(0, 1);
      lcd.print("pH: ");
      lcd.print(phValue, 1);
      lcd.print("  W:");
      lcd.print(waterDetected ? "YES" : "NO");
      break;

    case 1:
      lcd.setCursor(0, 0);
      lcd.print("N:");
      lcd.print(nitrogen);
      lcd.print(" P:");
      lcd.print(phosphorus);
      lcd.print(" K:");
      lcd.print(potassium);
      lcd.setCursor(0, 1);
      lcd.print(wifiConnected ? "WiFi: OK" : "WiFi: OFFLINE");
      break;

    case 2:
      lcd.setCursor(0, 0);
      lcd.print("KrishiCare 360");
      lcd.setCursor(0, 1);
      lcd.print(DEVICE_ID);
      break;
  }

  lcdPage = (lcdPage + 1) % 3;
}


// ─── WiFi ────────────────────────────────────────────────────────────

void connectWiFi() {
  Serial.print("[WiFi] Connecting to ");
  Serial.print(WIFI_SSID);

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("WiFi...");
  lcd.setCursor(0, 1);
  lcd.print(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - startAttempt) < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    wifiConnected = true;
    Serial.println();
    Serial.print("[WiFi] WiFi CONNECTED — IP: ");
    Serial.println(WiFi.localIP());

    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi Connected!");
    lcd.setCursor(0, 1);
    lcd.print(WiFi.localIP());
    delay(2000);
  } else {
    wifiConnected = false;
    Serial.println();
    Serial.println("[WiFi] Connection failed — running in OFFLINE mode");

    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi Failed!");
    lcd.setCursor(0, 1);
    lcd.print("Offline Mode");
    delay(2000);
  }
}


// ─── UTILITIES ───────────────────────────────────────────────────────

/**
 * Get a simple ISO-like timestamp (ESP32 has no RTC by default)
 * Returns millis-based placeholder; replace with NTP if you add it
 */
String getISOTimestamp() {
  // If WiFi is connected, you could use NTP here for real timestamps
  // For now, return empty and let the server use its own timestamp
  return "";
}

void printSensorData() {
  Serial.println("────────────────────────────────────────");
  Serial.printf("  Soil Moisture : %.1f%%\n", soilMoisture);
  Serial.printf("  pH            : %.2f\n", phValue);
  Serial.printf("  Nitrogen  (N) : %d mg/kg\n", nitrogen);
  Serial.printf("  Phosphorus(P) : %d mg/kg\n", phosphorus);
  Serial.printf("  Potassium (K) : %d mg/kg\n", potassium);
  Serial.printf("  Water Detect  : %s\n", waterDetected ? "YES" : "NO");
  Serial.printf("  WiFi          : %s\n", wifiConnected ? "Connected" : "Offline");
  Serial.println("────────────────────────────────────────");
}
