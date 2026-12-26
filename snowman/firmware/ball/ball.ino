// The ball of the Talking Ball -- Adafruit ESP32-S3 TFT Feather (#5483) or Feather (#5477): same pins, same code.
// It waits for an answer from the stand, fetches the voice from the server, speaks it, and moves its light mouth.
// Driving is separate: the CyberBrick board and its remote do that.
//
// Arduino IDE: board package "esp32 by Espressif" 3.x, and the board that matches the one you soldered.
// Libraries: "Adafruit NeoPixel", "ArduinoJson" (7.x), "Adafruit MAX1704X" (battery gauge).
// Copy secrets.example.h to secrets.h and fill it in. Wiring: see ../README-ball.md.
#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ESP_I2S.h>
#include <esp_now.h>
#include <Adafruit_NeoPixel.h>
#include <Adafruit_MAX1704X.h>
#include <ArduinoJson.h>
#include "secrets.h"
#include "link.h"

const int PIN_RING     = 6;   // D6   mouth ring DIN
const int PIN_SPK_BCLK = 18;  // A0   amp BCLK
const int PIN_SPK_LRC  = 17;  // A1   amp LRC
const int PIN_SPK_DIN  = 16;  // A2   amp DIN
const int VOICE_RATE   = 24000;
const char *URL = "https://qourlite.xyz/api/snowman?do=say&bot=ball";

Adafruit_NeoPixel ring(12, PIN_RING, NEO_GRB + NEO_KHZ800);
Adafruit_MAX17048 gauge;
WiFiMulti wifi;
I2SClass spk;
TextBuilder inbox;

volatile Mode mode = BOOT;        // what the ball itself is doing
volatile Mode standMode = IDLE;   // what the stand is doing
volatile float level = 0;         // loudness of the voice right now, 0..1
volatile bool ready = false;      // a complete answer is waiting in inbox.text
uint8_t battery = 255;
const uint8_t EVERYONE[6] = {255, 255, 255, 255, 255, 255};

void onRadio(const esp_now_recv_info_t *, const uint8_t *data, int len) {
  if (!linkValid(data, len)) return;
  Packet p; memcpy(&p, data, sizeof p);
  if (p.kind == TO_BALL_MODE) standMode = (Mode)p.mode;
  if (p.kind == TO_BALL_TEXT && !ready && inbox.add(p)) ready = true;
}

// Says "I am here", how loud it is talking and how full the battery is: 20 times a second while talking, else twice.
void reportTask(void *) {
  for (uint32_t n = 0;; n++) {
    if (mode == TALK || n % 10 == 0) {
      Packet p = {};
      p.magic = LINK_MAGIC; p.kind = FROM_BALL; p.mode = mode; p.level = level * 255; p.battery = battery;
      esp_now_send(EVERYONE, (uint8_t *)&p, sizeof p);
    }
    vTaskDelay(pdMS_TO_TICKS(50));
  }
}

// The mouth: 12 LEDs behind the shell. It opens with the voice, the same amount left and right.
void mouthTask(void *) {
  float open = 0;
  for (int t = 0;; t += 25, vTaskDelay(pdMS_TO_TICKS(25))) {
    open += (level - open) * (level > open ? 0.7f : 0.3f);
    float breathe = 0.10f + 0.06f * sinf(t / 950.0f);
    for (int i = 0; i < 12; i++) {
      float side = min(i, 12 - i) / 6.0f;                 // 0 at the bottom LED, 1 at the top
      float k = breathe;
      if (mode == TALK) k = side <= 0.15f + open ? 0.35f + 0.65f * open : 0.03f;
      else if (standMode == LISTEN) k = 0.45f;             // wide awake while you talk
      else if (standMode == THINK) k = (i == (t / 70) % 12 || i == (t / 70 + 6) % 12) ? 0.7f : 0.05f;
      if (battery < 15 && mode != TALK) ring.setPixelColor(i, 90 * k, 32 * k, 4 * k);     // orange: charge me
      else ring.setPixelColor(i, 15 * k, 150 * k, 200 * k);
    }
    ring.show();
  }
}

void speakerOn() {
  spk.setPins(PIN_SPK_BCLK, PIN_SPK_LRC, PIN_SPK_DIN);
  spk.begin(I2S_MODE_STD, VOICE_RATE, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_MONO);
}

// A short glide between two notes, made here, so the ball has a voice even without the internet.
void chirp(float from, float to, int ms) {
  int16_t buf[240];
  float phase = 0;
  int n = VOICE_RATE * ms / 1000;
  for (int i = 0; i < n;) {
    int k = 0;
    for (; k < 240 && i < n; k++, i++) {
      float x = (float)i / n;
      phase += 6.2832f * (from + (to - from) * x) / VOICE_RATE;
      buf[k] = 7000 * sinf(phase) * sinf(3.1416f * x);
    }
    spk.write((uint8_t *)buf, k * 2);
  }
}

float loudness(const uint8_t *data, int bytes) {
  const int16_t *s = (const int16_t *)data;
  float sum = 0;
  int n = bytes / 2;
  for (int i = 0; i < n; i++) sum += (float)s[i] * s[i];
  float v = n ? sqrtf(sum / n) / 7000 : 0;
  return v > 1 ? 1 : v;
}

// Fetches the voice (24 kHz 16-bit mono) and plays it as it arrives.
bool say(const char *text) {
  JsonDocument req; req["text"] = text; req["fmt"] = "pcm";
  String json; serializeJson(req, json);
  WiFiClientSecure tls; tls.setInsecure();  // see README.md
  HTTPClient http;
  http.setTimeout(30000);
  http.begin(tls, URL);
  http.addHeader("content-type", "application/json");
  http.addHeader("x-snowman-key", SNOWMAN_KEY);
  int code = http.POST(json);
  if (code != 200) { Serial.printf("say -> %d\n", code); http.end(); return false; }
  WiFiClient *s = http.getStreamPtr();
  int left = http.getSize();  // the server always sends the length
  alignas(2) uint8_t buf[1024];
  uint32_t heard = millis();
  mode = TALK;
  while (left > 0 && (http.connected() || s->available()) && millis() - heard < 5000) {
    size_t want = min(min((size_t)s->available(), sizeof buf), (size_t)left) & ~1u;  // whole samples only
    if (!want) { delay(1); continue; }
    int got = s->readBytes(buf, want);
    level = loudness(buf, got);
    spk.write(buf, got);
    left -= got;
    heard = millis();
  }
  http.end();
  level = 0;
  return true;
}

void setup() {
  Serial.begin(115200);
  ring.begin(); ring.setBrightness(120); ring.show();
  xTaskCreatePinnedToCore(mouthTask, "mouth", 4096, nullptr, 1, nullptr, 0);
  speakerOn();
  chirp(500, 900, 140);  // awake
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // a sleeping radio misses the stand's messages
  wifi.addAP(WIFI_SSID, WIFI_PASS);
  if (strlen(WIFI_SSID2)) wifi.addAP(WIFI_SSID2, WIFI_PASS2);
  esp_now_init();
  esp_now_register_recv_cb(onRadio);
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, EVERYONE, 6);
  esp_now_add_peer(&peer);
  xTaskCreatePinnedToCore(reportTask, "report", 3072, nullptr, 1, nullptr, 0);
}

void loop() {
  static uint32_t checked = 0;
  static bool hasGauge = gauge.begin();
  if (hasGauge && (!checked || millis() - checked > 20000)) {
    battery = constrain((int)gauge.cellPercent(), 0, 100);
    checked = millis();
    if (battery < 15) chirp(500, 300, 200);
  }
  if (wifi.run() != WL_CONNECTED) { mode = BOOT; delay(500); return; }
  if (mode == BOOT) { mode = IDLE; chirp(700, 1200, 120); chirp(1200, 1600, 120); }  // online
  if (!ready) { delay(10); return; }
  if (!say(inbox.text)) { chirp(600, 250, 350); }
  mode = IDLE;
  ready = false;
}
