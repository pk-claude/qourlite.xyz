// Checks the parts of the robot that need no hardware: the light patterns and the radio link.
// Run on any computer with a C++ compiler:  g++ -std=c++17 -o /tmp/t test.cpp && /tmp/t
#include <initializer_list>
#include <stdio.h>
#include <stdlib.h>
#include "../stand/lights.h"

#define CHECK(x) do { if (!(x)) { printf("FAILED line %d: %s\n", __LINE__, #x); exit(1); } } while (0)

static Packet part(int answer, int i, int n, const char *s, int len) {
  Packet p = {}; p.magic = LINK_MAGIC; p.kind = TO_BALL_TEXT; p.answer = answer; p.part = i; p.parts = n; p.len = len;
  memcpy(p.text, s, len); return p;
}

int main() {
  // Lights: every colour stays inside 0..1, and what the voice does on the left it does on the right.
  const Mode modes[] = {BOOT, IDLE, LISTEN, THINK, TALK, OOPS};
  const Zone zones[] = {COLLAR, SLITS, NECK, BASE};
  for (Mode m : modes) for (Zone z : zones) for (int i = 0; i < 48; i++) for (int k = 0; k < 400; k++) {
    RGB c = lightAt(m, z, (i + 0.5f) / 48, k * 0.05f, (k % 11) / 10.0f, k % 10);
    CHECK(c.r >= 0 && c.r <= 1 && c.g >= 0 && c.g <= 1 && c.b >= 0 && c.b <= 1);
  }
  for (Mode m : {LISTEN, TALK}) for (int i = 0; i < 24; i++) {
    RGB a = lightAt(m, BASE, (i + 0.5f) / 48, 1.3f, 0.6f, 0), b = lightAt(m, BASE, 1 - (i + 0.5f) / 48, 1.3f, 0.6f, 0);
    CHECK(fabsf(a.g - b.g) < 1e-4f);
  }
  CHECK(lightAt(LISTEN, COLLAR, 0.5f, 0, 1, 0).g > lightAt(LISTEN, COLLAR, 0.5f, 0, 0, 0).g);  // louder reaches the back
  int lit = 0;
  for (int i = 0; i < 9; i++) {
    bool on = lightAt(THINK, COLLAR, (i + 0.5f) / 9, 0, 0, 5).r == ORANGE.r;
    CHECK(on == (abs(i - 4) <= 2));  // five marks: the back one and two on each side
    lit += on;
  }
  CHECK(lit == 5);

  // Radio: a two-part answer survives loss, repeats and the wrong order, and is delivered once.
  char s[301]; for (int i = 0; i < 300; i++) s[i] = 'a' + i % 26; s[300] = 0;
  Packet p0 = part(7, 0, 2, s, 200), p1 = part(7, 1, 2, s + 200, 100);
  TextBuilder box;
  CHECK(!box.add(p1)); CHECK(!box.add(p1)); CHECK(box.add(p0)); CHECK(!strcmp(box.text, s));
  CHECK(!box.add(p0)); CHECK(!box.add(p1));
  Packet q = part(8, 0, 1, "hi", 2); CHECK(box.add(q)); CHECK(!strcmp(box.text, "hi"));
  CHECK(sizeof(Packet) <= 250);
  CHECK(linkValid((uint8_t *)&p0, sizeof p0)); CHECK(!linkValid((uint8_t *)&p0, sizeof p0 - 1));
  Packet bad = p0; bad.magic = 1; CHECK(!linkValid((uint8_t *)&bad, sizeof bad));
  bad = p0; bad.part = 2; CHECK(!linkValid((uint8_t *)&bad, sizeof bad));
  bad = p0; bad.len = 201; CHECK(!linkValid((uint8_t *)&bad, sizeof bad));
  puts("lights and radio link: all checks passed");
}
