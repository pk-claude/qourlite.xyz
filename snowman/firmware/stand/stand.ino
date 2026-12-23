// The stand of the Talking Ball -- Adafruit ESP32-S3 Feather (#5477).
// Hold the big button and talk, then let go. The stand records you, asks the server, and radios the answer to
// the ball, which speaks it. Meanwhile the glyph dial turns and the lights show what the robot is doing.
//
// Arduino IDE: board package "esp32 by Espressif" 3.x, board "Adafruit Feather ESP32-S3 2MB PSRAM".
// Libraries: "Adafruit NeoPixel" and "ArduinoJson" (7.x).
// Copy secrets.example.h to secrets.h and fill it in. Wiring: see ../README-ball.md.
#include <WiFi.h>
#include <WiFiMulti.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ESP_I2S.h>
#include <esp_now.h>
#include <Adafruit_NeoPixel.h>
#include <ArduinoJson.h>
#include "secrets.h"
#include "lights.h"

// Pins, with the label printed on the Feather
const int PIN_BUTTON  = 5;                   // D5   button, other leg to GND
const int PIN_LIGHTS  = 6;                   // D6   LED strip data, through the 74AHCT125 level shifter
const int PIN_MIC_CLK = 9;                   // D9   mic CLK
const int PIN_MIC_DAT = 10;                  // D10  mic DAT
const int PIN_DIAL[4] = {11, 12, 13, 15};    // D11 D12 D13 A3 -> ULN2003 IN1..IN4

// Lights: one chain, in this order. Count the LEDs you really fitted and change the numbers.
// Every ring starts at the back, where the wires come up, and runs clockwise seen from above.
struct Strip { Zone zone; int count; };
const Strip STRIPS[] = {{COLLAR, 48}, {SLITS, 40}, {NECK, 30}, {BASE, 94}};
const int LED_TOTAL = 48 + 40 + 30 + 94;
const int LED_MILLIAMPS = 900;               // the strip is dimmed so that it never draws more than about this

// Dial: 28BYJ-48 (4076 half steps a turn), 10 teeth driving 58, 27 glyphs on the ring
const float STEPS_PER_GLYPH = 4076.0f * 58 / 10 / 27;

const int  RATE = 16000, MAX_SEC = 8;        // recording
const int  MIC_GAIN = 4;                     // raise if transcripts come back empty, lower if they sound distorted
const char *URL = "https://qourlite.xyz/api/snowman?do=ask&bot=ball";

Adafruit_NeoPixel leds(LED_TOTAL, PIN_LIGHTS, NEO_GRB + NEO_KHZ800);
WiFiMulti wifi;
I2SClass mic;
int16_t *rec;                                // 44-byte WAV header + samples, in PSRAM

volatile Mode mode = BOOT;
volatile float level = 0;                    // your voice while recording, the ball's voice while it talks
volatile int locks = 0;                      // orange marks lit on the dial ring
volatile long dialGoal = 0, dialPos = 0;     // in half steps
volatile uint32_t ballSeen = 0;              // when the ball was last heard
volatile Mode ballMode = IDLE;
volatile uint8_t ballBattery = 255;

const uint8_t EVERYONE[6] = {255, 255, 255, 255, 255, 255};

// ---------- the dial: one half step per tick while there is somewhere to go ----------
void dialTask(void *) {
  const uint8_t phase[8] = {1, 3, 2, 6, 4, 12, 8, 9};
  int run = 0, rest = 0;
  for (;;) {
    long left = dialGoal - dialPos;
    if (left) {
      dialPos += left > 0 ? 1 : -1;
      uint8_t on = phase[dialPos & 7];
      for (int i = 0; i < 4; i++) digitalWrite(PIN_DIAL[i], on >> i & 1);
      rest = 0;
      vTaskDelay(pdMS_TO_TICKS(run < 100 || labs(left) < 100 ? 2 : 1));  // start and stop gently
      run++;
    } else {
      run = 0;
      if (rest < 200 && ++rest == 200) for (int pin : PIN_DIAL) digitalWrite(pin, LOW);  // coils off: silent and cool
      vTaskDelay(1);
    }
  }
}

// While the robot thinks: glyph, lock, glyph, lock ... back and forth, like dialling an address.
void dialling() {
  static int way = 1;
  if (dialPos != dialGoal) return;
  if (locks < 9) locks = locks + 1;
  way = -way;
  dialGoal = dialGoal + way * lroundf(STEPS_PER_GLYPH * (1 + esp_random() % 2));
}

// ---------- the lights: every LED asks lightAt() for its colour, 40 times a second ----------
uint8_t gammaByte(float x) { x = clamp01(x); return (uint8_t)(x * x * 255 + 0.5f); }

void lightTask(void *) {
  static uint8_t px[LED_TOTAL][3];
  float shown = 0;
  for (;; vTaskDelay(pdMS_TO_TICKS(25))) {
    float want = level;
    shown += (want - shown) * (want > shown ? 0.6f : 0.18f);  // quick up, slow down
    float t = millis() / 1000.0f;
    long sum = 0;
    int n = 0;
    for (const Strip &s : STRIPS)
      for (int i = 0; i < s.count; i++, n++) {
        RGB c = lightAt(mode, s.zone, wrap01(0.5f + (i + 0.5f) / s.count), t, shown, locks);
        px[n][0] = gammaByte(c.r); px[n][1] = gammaByte(c.g); px[n][2] = gammaByte(c.b);
        sum += px[n][0] + px[n][1] + px[n][2];
      }
    long ma = sum * 12 / 255, room = LED_MILLIAMPS - LED_TOTAL;  // about 12 mA per colour at full, 1 mA per dark LED
    float k = ma > room ? (float)room / ma : 1;
    for (int i = 0; i < LED_TOTAL; i++) leds.setPixelColor(i, px[i][0] * k, px[i][1] * k, px[i][2] * k);
    leds.show();
    if (mode == THINK) dialling();
  }
}

// ---------- the radio ----------
void onRadio(const esp_now_recv_info_t *, const uint8_t *data, int len) {
  if (!linkValid(data, len)) return;
  Packet p; memcpy(&p, data, sizeof p);
  if (p.kind != FROM_BALL) return;
  ballSeen = millis(); ballMode = (Mode)p.mode; ballBattery = p.battery;
  if (mode == TALK) level = p.level / 255.0f;
}

void send(Packet &p) {
  p.magic = LINK_MAGIC; p.mode = mode; p.battery = 255;
  esp_now_send(EVERYONE, (uint8_t *)&p, sizeof p);
}

void tellMode() { Packet p = {}; p.kind = TO_BALL_MODE; for (int i = 0; i < 3; i++) { send(p); delay(4); } }

// Broadcasts get no receipt, so every part goes out three times; the ball drops the repeats.
void sendAnswer(const String &text) {
  static uint8_t answer = esp_random();
  answer++;
  int n = min((int)text.length(), TextBuilder::MAX_PARTS * LINK_TEXT);
  int parts = (n + LINK_TEXT - 1) / LINK_TEXT;
  for (int round = 0; round < 3; round++)
    for (int i = 0; i < parts; i++) {
      Packet p = {};
      p.kind = TO_BALL_TEXT; p.answer = answer; p.part = i; p.parts = parts;
      p.len = min(LINK_TEXT, n - i * LINK_TEXT);
      memcpy(p.text, text.c_str() + i * LINK_TEXT, p.len);
      send(p);
      delay(8);
    }
}

// ---------- hearing and asking ----------
void wavHeader(uint8_t *h, uint32_t samples) {
  uint32_t data = samples * 2, v;
  memcpy(h, "RIFF", 4); v = 36 + data; memcpy(h + 4, &v, 4);
  memcpy(h + 8, "WAVEfmt ", 8); v = 16; memcpy(h + 16, &v, 4);
  uint16_t pcm = 1, ch = 1, align = 2, bits = 16; uint32_t rate = RATE, bps = RATE * 2;
  memcpy(h + 20, &pcm, 2); memcpy(h + 22, &ch, 2); memcpy(h + 24, &rate, 4);
  memcpy(h + 28, &bps, 4); memcpy(h + 32, &align, 2); memcpy(h + 34, &bits, 2);
  memcpy(h + 36, "data", 4); memcpy(h + 40, &data, 4);
}

// Records while the button is held. Returns the number of samples. The dial ring follows your voice.
size_t record() {
  mic.setPinsPdmRx(PIN_MIC_CLK, PIN_MIC_DAT);
  if (!mic.begin(I2S_MODE_PDM_RX, RATE, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_MONO)) return 0;
  int16_t *s = rec + 22, scratch[256];
  mic.readBytes((char *)scratch, sizeof scratch);  // the mic's first moments are noise
  size_t n = 0, cap = RATE * MAX_SEC;
  while (digitalRead(PIN_BUTTON) == LOW && n < cap) {
    size_t got = mic.readBytes((char *)(s + n), min((size_t)512, cap - n) * 2) / 2;
    float sum = 0;
    for (size_t i = n; i < n + got; i++) {
      s[i] = constrain((int32_t)s[i] * MIC_GAIN, -32768, 32767);
      sum += (float)s[i] * s[i];
    }
    if (got) level = clamp01(sqrtf(sum / got) / 6000);
    n += got;
  }
  mic.end();
  level = 0;
  wavHeader((uint8_t *)rec, n);
  return n;
}

bool ask(size_t samples, String &answer) {
  WiFiClientSecure tls;
  tls.setInsecure();  // skips certificate checks: simpler and never expires; see README.md
  HTTPClient http;
  http.setTimeout(45000);
  http.begin(tls, URL);
  http.addHeader("content-type", "audio/wav");
  http.addHeader("x-snowman-key", SNOWMAN_KEY);
  int code = http.POST((uint8_t *)rec, 44 + samples * 2);
  String body = http.getString();
  http.end();
  Serial.printf("ask -> %d %s\n", code, body.c_str());
  JsonDocument doc;
  if (code != 200 || deserializeJson(doc, body)) return false;
  answer = doc["a"] | "";
  return answer.length() > 0;
}

void go(Mode m) {
  mode = m;
  level = 0;
  if (m != THINK && m != TALK) locks = 0;   // the lit marks stay on while the ball gives its answer
  if (m != THINK) dialGoal = dialPos;       // the dial is quiet while you or the ball are talking
  tellMode();
}

void oops(const char *why) { Serial.println(why); go(OOPS); delay(1800); go(IDLE); }

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  for (int pin : PIN_DIAL) pinMode(pin, OUTPUT);
  leds.begin(); leds.show();
  xTaskCreatePinnedToCore(lightTask, "lights", 4096, nullptr, 1, nullptr, 0);
  xTaskCreatePinnedToCore(dialTask, "dial", 3072, nullptr, 3, nullptr, 1);
  rec = (int16_t *)ps_malloc(44 + RATE * MAX_SEC * 2);
  if (!rec) { Serial.println("No PSRAM: pick the 2MB PSRAM board in Tools > Board"); mode = OOPS; for (;;) delay(1000); }
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // a sleeping radio misses the ball's messages
  wifi.addAP(WIFI_SSID, WIFI_PASS);
  if (strlen(WIFI_SSID2)) wifi.addAP(WIFI_SSID2, WIFI_PASS2);
  esp_now_init();
  esp_now_register_recv_cb(onRadio);
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, EVERYONE, 6);       // channel 0 = whatever channel the Wi-Fi is on; both boards use the same Wi-Fi
  esp_now_add_peer(&peer);
}

void loop() {
  if (wifi.run() != WL_CONNECTED) { mode = BOOT; delay(500); return; }
  if (mode == BOOT) { go(IDLE); Serial.printf("Wi-Fi ok, %s\n", WiFi.localIP().toString().c_str()); }
  if (digitalRead(PIN_BUTTON) != LOW) { delay(10); return; }
  delay(30);
  if (digitalRead(PIN_BUTTON) != LOW) return;  // a bounce, not a press
  if (millis() - ballSeen > 5000) { oops("The ball is not answering: is it switched on, and on the same Wi-Fi?"); return; }

  go(LISTEN);
  size_t n = record();
  if (n < RATE * 3 / 10) { go(IDLE); return; }  // under 0.3 s: a tap, not a question
  go(THINK);
  String a;
  if (!ask(n, a)) { oops("No answer from the server"); return; }
  go(TALK);
  sendAnswer(a);
  // The ball fetches its voice (a second or two), talks, then reports IDLE again.
  uint32_t from = millis();
  while (ballMode != TALK && millis() - from < 12000) delay(20);
  while (ballMode == TALK && millis() - ballSeen < 3000 && millis() - from < 60000) delay(20);
  go(IDLE);
}
