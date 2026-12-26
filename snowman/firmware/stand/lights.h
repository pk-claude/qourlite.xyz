// Every light pattern of the stand, as one pure function: give it a place and a time, it returns a colour.
// No hardware in here, so the same maths runs on the stand, in the test and in the showcase app's playground.
#pragma once
#include <math.h>
#include <stdlib.h>
#include "link.h"

enum Zone : uint8_t { COLLAR, SLITS, NECK, BASE };  // dial ring, front slits, neck, under the hull
struct RGB { float r, g, b; };                      // 0..1

const RGB CYAN = {0.06f, 0.78f, 1.0f}, WHITE = {0.75f, 0.95f, 1.0f}, ORANGE = {1.0f, 0.36f, 0.04f};

inline float clamp01(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
inline RGB mix(RGB a, RGB b, float k) { return {a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k}; }
inline RGB dim(RGB a, float k) { return {a.r * k, a.g * k, a.b * k}; }
inline float wrap01(float x) { return x - floorf(x); }

// A bright head with a fading tail that runs round a ring. p and head are places on the ring, 0..1.
inline float comet(float p, float head, float tail) { float d = wrap01(head - p); return d < tail ? 1 - d / tail : 0; }

// mode: what the robot is doing. p: place in the zone, 0..1 (rings start at the front and run clockwise).
// t: seconds. level: loudness 0..1 (your voice in LISTEN, the ball's voice in TALK). locks: orange marks lit so far.
inline RGB lightAt(Mode mode, Zone zone, float p, float t, float level, int locks) {
  float front = 2 * fabsf(wrap01(p + 0.5f) - 0.5f);  // 0 at the front, 1 at the back, same left and right
  if (zone == COLLAR && locks > 0) {                 // nine marks, one under each chevron
    int mark = (int)(p * 9);                         // 4 is at the back, 0 and 8 are at the front
    int order = mark == 4 ? 0 : 2 * abs(mark - 4) - (mark > 4);  // back first, then left and right in turn
    if (fabsf(p * 9 - mark - 0.5f) < 0.16f && order < locks) return ORANGE;
  }
  switch (mode) {
    case BOOT:   return dim(CYAN, 0.05f + 0.7f * comet(p, t * 0.4f, 0.25f));
    case IDLE:   return dim(CYAN, 0.30f + 0.14f * sinf(t * 1.05f) + 0.10f * sinf(6.2832f * (p - t * 0.08f)));
    case LISTEN: return front <= 0.12f + 0.88f * level ? mix(CYAN, WHITE, 0.6f) : dim(CYAN, 0.12f);
    case THINK: {
      float q = zone == BASE ? 1 - p : p;            // the base runs against the dial
      float c = fmaxf(comet(q, t * 0.5f, 0.30f), comet(q, t * 0.5f + 0.5f, 0.30f));
      return dim(mix(CYAN, WHITE, c * 0.5f), 0.10f + 0.90f * c);
    }
    case TALK: {
      float late = zone == NECK ? 0 : zone == BASE ? 0.5f : 0.25f;  // the voice runs down the neck and out to the desk
      float wave = 0.5f + 0.5f * sinf(9.0f * (t - late) - 5.0f * front);
      return dim(mix(CYAN, WHITE, level * 0.5f), 0.16f + 0.84f * level * (0.45f + 0.55f * wave));
    }
    default:     return dim(ORANGE, 0.12f + 0.5f * (0.5f + 0.5f * sinf(t * 5.0f)));  // OOPS
  }
}
