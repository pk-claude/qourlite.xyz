# The Talking Ball: board setup

Two small computers. The **stand** (`stand/stand.ino`) listens, asks the server, turns the glyph dial and runs the
lights. The **ball** (`ball/ball.ino`) gets the answer by radio, fetches the voice and speaks it. Driving is separate:
the CyberBrick board in the ball and its remote do that, and they need no code.

    you -> stand (mic) -> qourlite.xyz/api/snowman?do=ask&bot=ball -> stand -> radio -> ball
                                                    ball -> ?do=say&bot=ball -> speaker

**Status: the code compiles for both boards and the logic is tested on a computer (see the end). It has not run on the real boards yet.**

## Stand wiring (Adafruit ESP32-S3 Feather, 5477)
| From | To |
|---|---|
| Button, one leg | D5 |
| Button, other leg | GND |
| Mic 3V, GND, SEL | 3V, GND, GND |
| Mic CLK, DAT | D9, D10 |
| Level shifter 74AHCT125, input 1A | D6 |
| Level shifter, output 1Y | LED strip DIN |
| Level shifter VCC, and pins GND + 1OE | 5 V, GND |
| Dial driver ULN2003 IN1, IN2, IN3, IN4 | D11, D12, D13, A3 |
| LED strip 5V and GND, ULN2003 5V and GND | 5 V and GND of the USB-C breakout, not the Feather |
| Feather USB and GND | the same 5 V and GND |

All grounds must meet. The strip is one chain: dial ring, front slits, neck, then under the hull (about 1.4 m in all).
Start each ring at the back and run it clockwise, seen from above, with the arrows on the strip pointing the same way.
Count the LEDs you fitted and put the numbers in `STRIPS` and `LED_TOTAL`. Recommended: a 330 to 470 ohm resistor in the
data wire, close to the strip, and a 1000 uF capacitor across the strip's 5V and GND.

The code dims the strip so that it stays under about 0.9 A; use a 5 V supply of 2 A or more.
**Never plug in the Feather's own USB socket and the stand's USB-C inlet at the same time**: flash the board first, or
unplug the inlet.

## Ball wiring (Adafruit ESP32-S3 TFT Feather 5483, or 5477: same pins)
| From | To |
|---|---|
| Ring DIN, GND | D6, GND |
| Ring 5V, amp Vin | BAT |
| Amp GND | GND |
| Amp BCLK, LRC, DIN | A0, A1, A2 |
| Speaker + and - | Amp + and - |
| Battery | JST socket. **Check red is on + first**: not every maker wires the plug the same way |

Put ring LED 0 at the bottom.

## Flashing
1. Arduino IDE, Boards Manager: "esp32 by Espressif", version 4.x (the automatic check uses 4.0.0).
2. Library Manager: "Adafruit NeoPixel", "ArduinoJson", and for the ball "Adafruit MAX1704X".
3. In both folders copy `secrets.example.h` to `secrets.h` and fill it in. Both boards need the **same Wi-Fi**: the
   radio link uses the channel of the network they are on. Never commit `secrets.h`. This repo is public.
4. Open `ball/ball.ino`, pick the board you soldered, Upload. Then `stand/stand.ino` with "Adafruit Feather ESP32-S3
   2MB PSRAM".

## What you should see
| Stand lights | Meaning | Ball |
|---|---|---|
| A blue comet going round | joining the Wi-Fi | one chirp when it wakes, two when it is online |
| Slow cyan breathing | ready | mouth breathes |
| Light spreads from the front as you speak | listening (button held) | mouth wide awake |
| Dial turns, orange marks light one by one | thinking | two lights circle |
| Waves run down the neck | the ball is talking | mouth opens with the voice |
| Orange pulse | something failed: the reason is on the USB serial monitor | falling chirp if its voice did not arrive |

An orange mouth on the ball means the battery is under 15%.

## Try the logic without hardware
`g++ -std=c++17 -o /tmp/t test/test.cpp && /tmp/t` checks the light patterns and the radio link on any computer.
`stand/lights.h` holds every light pattern as one small function, so it is the easiest place to start changing things.
