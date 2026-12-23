// The radio link between the stand and the ball (ESP-NOW, board to board, no router involved in the messages).
// This file is identical in firmware/stand and firmware/ball. Change both.
#pragma once
#include <stdint.h>
#include <string.h>

enum Mode : uint8_t { BOOT, IDLE, LISTEN, THINK, TALK, OOPS };

const uint32_t LINK_MAGIC = 0x4C4C4142;  // "BALL": anything else on the air is ignored
const int LINK_TEXT = 200;               // characters per packet; one ESP-NOW packet carries at most 250 bytes

enum PacketKind : uint8_t { TO_BALL_MODE = 1, TO_BALL_TEXT = 2, FROM_BALL = 3 };

struct __attribute__((packed)) Packet {
  uint32_t magic;
  uint8_t kind;     // PacketKind
  uint8_t mode;     // Mode of the sender
  uint8_t answer;   // number of the answer this text belongs to, so repeats are recognised
  uint8_t part;     // 0, 1, 2 ...
  uint8_t parts;    // how many parts the answer has
  uint8_t level;    // loudness right now, 0..255
  uint8_t battery;  // percent, 255 = not known
  uint8_t len;      // characters used in text
  char text[LINK_TEXT];
};

inline bool linkValid(const uint8_t *data, int len) {
  if (len != (int)sizeof(Packet)) return false;
  Packet p; memcpy(&p, data, sizeof p);
  return p.magic == LINK_MAGIC && p.len <= LINK_TEXT && (p.kind != TO_BALL_TEXT || (p.parts > 0 && p.part < p.parts));
}

// Puts an answer back together from its parts, in any order, repeats allowed.
struct TextBuilder {
  static const int MAX_PARTS = 4;
  char text[MAX_PARTS * LINK_TEXT + 1];
  uint8_t len[MAX_PARTS];
  uint8_t have = 0;   // one bit per part
  int answer = -1;    // answer being collected
  int done = -1;      // last answer that was completed
  // Returns true once, when the last missing part arrives.
  bool add(const Packet &p) {
    if (p.parts > MAX_PARTS || p.answer == done) return false;
    if (p.answer != answer) { answer = p.answer; have = 0; }
    memcpy(text + p.part * LINK_TEXT, p.text, p.len);
    len[p.part] = p.len;
    have |= 1 << p.part;
    if (have != (1 << p.parts) - 1) return false;
    int end = (p.parts - 1) * LINK_TEXT + len[p.parts - 1];
    text[end] = 0;
    done = answer;
    return true;
  }
};
