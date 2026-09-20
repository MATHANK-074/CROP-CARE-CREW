/**
 * KrishiCare 360 — ESP32 Sensor Configuration
 * 
 * Edit these values for your WiFi, backend server, and calibration.
 * All constants are configurable — nothing is hard-coded in the main sketch.
 */

#ifndef CONFIG_H
#define CONFIG_H

// ─── DEVICE IDENTITY ─────────────────────────────────────────────────
#define DEVICE_ID          "KRISHICARE_ESP32_01"

// ─── WiFi CREDENTIALS ────────────────────────────────────────────────
#define WIFI_SSID          "YOUR_WIFI_SSID"
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"
#define WIFI_TIMEOUT_MS    15000    // Max wait for WiFi connect (ms)

// ─── BACKEND SERVER ──────────────────────────────────────────────────
#define BACKEND_URL        "http://192.168.1.100:5000/api/sensor"
// Change to your computer's local IP when testing, or your deployed URL

// ─── SENSOR PIN MAP (ESP32) ──────────────────────────────────────────
// LCD I2C
#define LCD_SDA_PIN        21
#define LCD_SCL_PIN        22
#define LCD_I2C_ADDR       0x27    // Common address for PCF8574 modules
#define LCD_COLS           16
#define LCD_ROWS           2

// Soil Moisture (Capacitive, Analog)
#define SOIL_MOISTURE_PIN  34      // ADC1_CH6 (GPIO 34)

// Water Sensor (Digital)
#define WATER_SENSOR_PIN   32      // GPIO 32

// pH Sensor (Analog via voltage divider)
#define PH_SENSOR_PIN      35      // ADC1_CH7 (GPIO 35)

// MAX485 RS485 (for NPK Sensor) — uses UART2
#define RS485_RX_PIN       16      // RO → GPIO 16 (UART2 RX)
#define RS485_TX_PIN       17      // DI → GPIO 17 (UART2 TX)
#define RS485_DE_RE_PIN    4       // DE & RE tied together → GPIO 4

// ─── CALIBRATION CONSTANTS ───────────────────────────────────────────
// Soil Moisture — ADC raw values (capacitive sensor in air vs water)
#define MOISTURE_DRY_RAW   4095    // ADC reading when sensor is in air (dry)
#define MOISTURE_WET_RAW   1200    // ADC reading when sensor is in water (wet)

// pH Sensor — linear calibration (pH = SLOPE * voltage + OFFSET)
// Calibrate with pH 4.0 and pH 7.0 buffer solutions
#define PH_SLOPE           -5.70   // Adjust after calibration
#define PH_OFFSET          21.34   // Adjust after calibration
#define PH_SAMPLES         10      // Number of ADC samples to average

// ─── TIMING ──────────────────────────────────────────────────────────
#define SENSOR_READ_INTERVAL_MS   30000    // Read sensors every 30 seconds
#define UPLOAD_INTERVAL_MS        60000    // Upload data every 60 seconds
#define LCD_UPDATE_INTERVAL_MS    5000     // Rotate LCD display every 5 seconds
#define SPIFFS_SYNC_INTERVAL_MS   120000   // Try to sync offline data every 2 min
#define HTTP_TIMEOUT_MS           10000    // HTTP request timeout

// ─── OFFLINE BUFFER ──────────────────────────────────────────────────
#define OFFLINE_FILE       "/offline_data.json"
#define MAX_OFFLINE_RECORDS 50     // Max readings stored in SPIFFS

// ─── MODBUS NPK REQUEST FRAMES ──────────────────────────────────────
// Standard RS485 NPK sensor commands (Modbus RTU)
// Address 0x01, Function 0x03 (Read Holding Registers)
const byte NITROGEN_REQ[]   = {0x01, 0x03, 0x00, 0x1E, 0x00, 0x01, 0xE4, 0x0C};
const byte PHOSPHORUS_REQ[] = {0x01, 0x03, 0x00, 0x1F, 0x00, 0x01, 0xB5, 0xCC};
const byte POTASSIUM_REQ[]  = {0x01, 0x03, 0x00, 0x20, 0x00, 0x01, 0x85, 0xC0};

#endif // CONFIG_H
