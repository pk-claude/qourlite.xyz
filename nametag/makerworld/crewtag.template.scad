// CrewTag: clip-in magnetic name tag for MakerWorld's Parametric Model Maker.
// Made by nametag/tools/make-scad.mjs from the same numbers as the web version, so parts from either one fit together.

/* [1. Name] */
// Shorter names print bigger
Name = "ALEX";
// Team, department or title. Leave empty for none
Second_line = "GARDEN";
Capital_letters = true;
// Printed in the apron pocket. Store, bay or badge number
Number_on_apron = "";
// More tags in the same look. Example: Sam, Garden; Priya, Pro Desk; Luis, Freight
More_tags = "";

/* [2. Look] */
Theme = "/*DEFAULT_THEME*/"; // [/*THEMES*/]
Shape = "Rounded"; // [Rounded, Pill, Plaque, Ticket, Barrel, Cut to name]
Size = "Standard 76 x 32 mm"; // [Slim 70 x 24 mm, Standard 76 x 32 mm, Large 90 x 40 mm]
Lettering = "From the theme"; // [From the theme, /*FONTS*/]
Picture = "From the theme"; // [From the theme, None, /*ICONS*/]
Picture_side = "Left"; // [Left, Right, Both]
Second_line_style = "Under the name"; // [Under the name, In a banner]
Edge_line = true;

/* [3. Magnets] */
Holds_on_with = "Round magnets"; // [Round magnets, Ready-made magnet bar, Pin or tape]
// Diameter x thickness. Four magnets per tag
Magnet = "10 x 2 mm best pick"; // [/*MAGNETS*/, My own size]
My_magnet_diameter = 10; // [4:0.5:15]
My_magnet_thickness = 2; // [1:0.5:5]

/* [4. Print] */
What_to_print = "Whole tags"; // [Whole tags, Name faces only, Frames and backers only, Fit test]
// Too tight: Loose. Rattles: Snug
Clip_feel = "Normal"; // [Snug, Normal, Loose]
Printer_bed = "256 mm or larger"; // [256 mm or larger, 180 mm A1 mini]

/* [5. My own colors] */
Use_my_colors = false;
Frame_color = "#101010"; // color
Face_color = "#FF6A13"; // color
Letter_color = "#FFFFFF"; // color

/* [Hidden] */
// ---------- shared numbers, all in millimeters ----------
/*NUMBERS*/
// theme: [name, frame, face, letters, font, picture]
theme_table = [
/*THEME_TABLE*/
];
// font: [label, exact font name, capital height, width of each character from code 32 up, in thousandths of the capital height]
font_table = [
/*FONT_TABLE*/
];
small_font = /*SMALL_FONT*/;
number_font = /*NUMBER_FONT*/;
// magnet: [label, diameter, thickness]
magnet_table = [/*MAGNET_TABLE*/];
// picture: [label, width, height, outlines]
picture_table = [
/*PICTURE_TABLE*/
];

// ---------- small helpers ----------
function find(t, k, i = 0) = i >= len(t) ? undef : t[i][0] == k ? t[i] : find(t, k, i + 1);
function sub(s, a, b) = a >= b ? "" : str(s[a], sub(s, a + 1, b));
function trim(s) = len(s) == 0 ? "" : s[0] == " " ? trim(sub(s, 1, len(s))) : s[len(s) - 1] == " " ? trim(sub(s, 0, len(s) - 1)) : s;
function at(s, c, i = 0) = i >= len(s) ? -1 : s[i] == c ? i : at(s, c, i + 1);
function split(s, c) = let (i = at(s, c)) i < 0 ? [trim(s)] : concat([trim(sub(s, 0, i))], split(sub(s, i + 1, len(s)), c));
function big(c) = let (n = ord(c)) (n >= 97 && n <= 122) || (n >= 224 && n <= 254 && n != 247) ? chr(n - 32) : c;
function cased(s, i = 0) = !Capital_letters ? s : i >= len(s) ? "" : str(big(s[i]), cased(s, i + 1));
function total(v, i = 0) = i >= len(v) ? 0 : v[i] + total(v, i + 1);
function advance(f, c) = let (n = ord(c) - 32, w = f[3][n]) w == undef || w == 0 ? 850 : w;
function wide(s, f, space) = len(s) == 0 ? 0 : total([for (c = s) advance(f, c)]) / 1000 * space; // in capital heights
function hangs(s) = len([for (c = s) if (c == "g" || c == "j" || c == "p" || c == "q" || c == "y") 1]) > 0 ? 0.3 : 0;
function rises(s) = len([for (c = s) if (ord(c) >= 192 && ord(c) <= 221) 1]) > 0 ? 0.3 : 0; // accents on capitals
function sorted(v) = len(v) < 2 ? v : let (p = v[floor(len(v) / 2)]) concat(sorted([for (x = v) if (x < p - 0.001) x]), [p], sorted([for (x = v) if (x > p + 0.001) x]));

// ---------- choices ----------
theme = find(theme_table, Theme);
font = find(font_table, Lettering == "From the theme" ? theme[4] : Lettering);
tight = font[0] == "Script" ? 1 : 1.035;
picture_name = Picture == "From the theme" ? theme[5] : Picture;
frame_color = Use_my_colors ? Frame_color : theme[1];
face_color = Use_my_colors ? Face_color : theme[2];
letter_color = Use_my_colors ? Letter_color : theme[3];
fit = Clip_feel == "Snug" ? 0 : Clip_feel == "Loose" ? 2 : 1;
mag = Holds_on_with == "Round magnets";
md = Magnet == "My own size" ? My_magnet_diameter : find(magnet_table, Magnet)[1];
mt = Magnet == "My own size" ? My_magnet_thickness : find(magnet_table, Magnet)[2];
test = What_to_print == "Fit test";
dims = Size[0] == "S" && Size[1] == "l" ? [70, 24, 66, 17] : Size[0] == "L" ? [90, 40, 92, 29] : [76, 32, 76, 22];
W = test ? 44 : dims[0];
H = test ? 20 : dims[1];
cut = Shape == "Cut to name" && !test;
line = Edge_line && !cut && !test;
bed = Printer_bed[0] == "1" ? 164 : 238;
gap = 5;

function person(s) = let (p = split(s, ",")) [p[0], len(p) > 1 ? p[1] : ""];
people = test ? [["FIT", ""]] : concat([[Name, Second_line]], [for (s = split(More_tags, ";")) if (len(s) > 0) person(s)]);

// ---------- layout: the same rules as the web version ----------
apron = picture_name == "Apron" || picture_name == "Plain apron";
pic = picture_name == "None" || test ? undef : find(picture_table, apron && len(Number_on_apron) > 0 ? "Plain apron" : picture_name);
both = Picture_side == "Both";
sides = pic == undef ? 0 : both ? 2 : 1;
inset = rim + (line ? 2.9 : 1.6);

// Is a point inside the frame opening, with a margin?
function inside(x, y, m) = let (a = W / 2, b = H / 2, X = abs(x), Y = abs(y))
  Shape == "Pill" ? (X < a - b ? Y <= b - m : norm([X - a + b, Y]) <= b - m) :
  Shape == "Plaque" ? X <= a - m && Y <= b - m && X + Y <= a + b - H * 0.19 - m * 1.4142 :
  Shape == "Ticket" ? X <= a - m && Y <= b - m && norm([X - a, Y - b]) >= H * 0.17 + m :
  Shape == "Barrel" ? let (rise = H * 0.1, R = (a * a + rise * rise) / (2 * rise)) X <= a - m && Y <= b - R + sqrt(R * R - X * X) - m :
  let (r = min(5, H * 0.18), dx = max(X - a + r, 0), dy = max(Y - b + r, 0)) X <= a - m && Y <= b - m && norm([dx, dy]) <= max(r - m, 0) + (dx * dy == 0 ? 99 : 0);

// A name with spaces may use one line or two. Each choice: [lines, width, height, accent height], in capital heights
function choices(n) = let (w = split(n, " "))
  concat([[[n], wide(n, font, tight), 1 + rises(n) + hangs(n), rises(n)]], len(w) < 2 ? [] : let (
    two = [for (i = [1:len(w) - 1]) let (l = [join(w, 0, i), join(w, i, len(w))]) [l, max(wide(l[0], font, tight), wide(l[1], font, tight)), 2.32 + rises(l[0]) + hangs(l[1]), rises(l[0])]],
    least = min([for (t = two) t[1]])) [[for (t = two) if (t[1] == least) t][0]]);
function join(w, a, b) = a >= b ? "" : a == b - 1 ? w[a] : str(w[a], " ", join(w, a + 1, b));

// Result: [icon w, icon h, icon gap, name scale, name w, name h, team scale, team h, line gap, block w, block h, total w, choice]
function arrange(k, share, c, team, banner) = let (
  two = len(team) > 0 && !banner,
  mw = cut ? dims[2] : W - 2 * inset, mh = cut ? dims[3] : H - 2 * rim - (banner ? inset - rim + (H - 2 * rim) * 0.31 + 1.4 : 2 * (inset - rim)),
  w = mw * k, h = mh * k, tw1 = wide(team, small_font, 1.13),
  iw = sides ? min(w * share, min(h, 26) * pic[1] / pic[2]) : 0, ih = sides ? iw * pic[2] / pic[1] : 0, ig = sides ? max(2, w * 0.035) : 0,
  room = w - sides * (iw + ig), small = two ? max(h * 0.2, 2.9) : 0,
  nh = min(two ? min(h * (len(c[0]) == 2 ? 0.7 : 0.62), h - small - 1.6) : h * (sides ? 0.86 : 0.8), room / max(c[1], 0.5) * c[2]),
  ns = nh / c[2], ts = two ? min(small, max(ns * 0.52, 3.2), room / tw1) : 0, lg = two ? min(h * 0.15, max(1.6, ns * 0.32)) : 0,
  bw = max(c[1] * ns, two ? tw1 * ts : 0), bh = nh + (two ? lg + ts : 0))
  [iw, ih, ig, ns, c[1] * ns, nh, ts, ts, lg, bw, bh, bw + sides * (iw + ig), c];
function good(a, two) = !sides || a[1] <= max(a[10] * (both ? 1.02 : 1.12), two ? 0 : min(a[10] * 1.7, H - 2 * inset));
function pick(k, c, team, banner, share) = let (a = arrange(k, share, c, team, banner)) !sides || share < 0.13 || good(a, len(team) > 0 && !banner) || (apron && len(Number_on_apron) > 0 && a[1] < 13.6) ? a : pick(k, c, team, banner, share - 0.01);
function best(k, name, team, banner) = let (o = [for (c = choices(name)) pick(k, c, team, banner, both ? 0.24 : 0.32)]) len(o) > 1 && o[1][3] > o[0][3] * 1.05 ? o[1] : o[0];
function middle(banner) = banner ? ((H - 2 * rim) * 0.31 + 1.4 - inset + rim) / 2 : 0;
function icon_x(a) = a[11] / 2 - a[0] / 2;
function text_x(a) = !sides || both ? 0 : (Picture_side == "Right" ? -1 : 1) * (a[0] + a[2]) / 2;
function fits(a, y) = let (x = text_x(a), nw = a[4] / 2, t = y + a[10] / 2, ix = icon_x(a) + a[0] / 2, n2 = a[9] / 2)
  inside(abs(x) + nw, t, inset) && inside(abs(x) + nw, t - a[5], inset) && inside(abs(x) + n2 * (a[7] > 0 ? 1 : 0), y - a[10] / 2, inset) && (!sides || (inside(ix * 0.96, y + a[1] * 0.42, inset) && inside(ix * 0.96, y - a[1] * 0.42, inset)));
function layout(name, team, banner, k = 1) = let (a = best(k, name, team, banner)) cut || k < 0.4 || fits(a, middle(banner)) ? a : layout(name, team, banner, k * 0.97);

$fn = cut ? 24 : 48;
step = cut ? 0.2 : 0.1; // slope slices: outlines cut to a name have far more points, so they use whole layers

// ---------- 2D artwork ----------
module words(s, f, cap, space, h = "center") text(s, size = cap / (1.38889 * f[2]), font = f[1], halign = h, spacing = space);
module drawing(p, h) scale(h / p[2] / 1000) for (o = p[3]) polygon(points = o[0], paths = o[1]);
module picture(h) difference() {
  drawing(pic, h);
  if (apron && len(Number_on_apron) > 0) { nw = wide(Number_on_apron, number_font, 1.1); u = h / pic[2]; s = u * min(0.235, 0.6 / nw); translate([0, -0.235 * u - s / 2]) words(Number_on_apron, number_font, s, 1.1); }
}
module artwork(name, team) {
  if (test) translate([0, -2.5]) words(Clip_feel == "Normal" ? "NORMAL" : Clip_feel == "Snug" ? "SNUG" : "LOOSE", small_font, 5, 1.08);
  else {
    banner = Second_line_style == "In a banner" && len(team) > 0 && !cut; a = layout(name, team, banner); y = middle(banner); x = text_x(a); top = y + a[10] / 2; l = a[12][0];
    for (i = [0:len(l) - 1]) translate([x, top - a[3] * (1 + a[12][3] + i * 1.32)]) words(l[i], font, a[3], tight);
    if (a[7] > 0) translate([x, top - a[10]]) words(team, small_font, a[6], 1.13);
    if (sides) for (s = both ? [-1, 1] : Picture_side == "Right" ? [1] : [-1]) translate([s * icon_x(a), y]) picture(a[1]);
    if (line) difference() { offset(r = -1.1) opening(name, team); offset(r = -1.9) opening(name, team); }
    if (banner) { bh = (H - 2 * rim) * 0.31; b = line ? 1.1 : 0.9; y0 = -H / 2 + rim + b; h = bh - 0.6 - b; tw = wide(team, small_font, 1.13); c = min(h * 0.52, (W - 2 * rim - 2 * b - (Shape == "Pill" ? H * 0.75 : Shape == "Ticket" || Shape == "Plaque" ? H * 0.5 : 8)) / tw);
      difference() { intersection() { offset(r = -b) opening(name, team); translate([-W, y0 - 5]) square([2 * W, h + 5]); } translate([0, y0 + h / 2 - c / 2]) words(team, small_font, c, 1.13); } }
  }
}

// ---------- outlines ----------
module soft(r) offset(r = -r) offset(r = 2 * r) offset(r = -r) children();
module outline() {
  a = W / 2; b = H / 2;
  if (test) offset(r = min(5, H * 0.18)) square([W - 2 * min(5, H * 0.18), H - 2 * min(5, H * 0.18)], center = true);
  else if (Shape == "Pill") hull() for (s = [-1, 1]) translate([s * (a - b), 0]) circle(b, $fn = 96);
  else if (Shape == "Plaque") { c = H * 0.19; soft(0.8) polygon([[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]]); }
  else if (Shape == "Ticket") soft(0.7) difference() { square([W, H], center = true); for (x = [-a, a], y = [-b, b]) translate([x, y]) circle(H * 0.17); }
  else if (Shape == "Barrel") { rise = H * 0.1; R = (a * a + rise * rise) / (2 * rise); soft(3) intersection() { square([W, H], center = true); translate([0, b - R]) circle(R, $fn = 360); translate([0, R - b]) circle(R, $fn = 360); } }
  else { r = min(5, H * 0.18); offset(r = r) square([W - 2 * r, H - 2 * r], center = true); }
}
// The opening in the frame. "Cut to name" hugs blocks around the words and the picture.
module opening(name, team) {
  if (!cut) offset(r = -rim) outline();
  else { a = layout(name, team, false); x = text_x(a); top = a[10] / 2; m = min(a[11] / 2 - 4, 26);
    offset(r = -3) offset(r = 3) soft(2.4) union() {
      offset(r = -6.5) offset(r = 8.3) {
        translate([x - a[4] / 2, top - a[5]]) square([a[4], a[5]]);
        if (a[7] > 0) translate([x - wide(team, small_font, 1.13) * a[6] / 2, -a[10] / 2]) square([wide(team, small_font, 1.13) * a[6], a[7] + 0.5]);
        if (sides) for (s = both ? [-1, 1] : Picture_side == "Right" ? [1] : [-1]) translate([s * icon_x(a), 0]) hull() picture(a[1]);
        square([a[11] * 0.5, 4], center = true);
      }
      offset(r = 2.5) square([2 * m, 6.8], center = true); // room for the magnets
    }
  }
}
module frame_outline(name, team) { if (cut) offset(r = rim) opening(name, team); else outline(); }
// Stretch sideways only: the shape of the tuck-under lips.
module stretch(dx) for (s = [-1, -0.5, 0, 0.5, 1]) translate([s * dx, 0]) children();

function open_w(name, team) = test ? 44 - 2 * rim : cut ? layout(name, team, false)[11] + 3.6 : W - 2 * rim;
function spots(name, team) = open_w(name, team) < spacing + md + 6 ? spacing_small : spacing;
function up(v) = ceil(v / layer - 0.0001) * layer;
recess = up(mt + magnet_depth);
floor_z = mag && !test ? skin + recess : flat_floor;
plate_top = floor_z + plate;
rim_top = plate_top + rim_above;

// ---------- parts ----------
// Each part is a stack of flat slices, never coarser than the printed layers.
module stack(levels) { z = sorted(levels); for ($i = [0:len(z) - 2]) translate([0, 0, z[$i]]) linear_extrude(z[$i + 1] - z[$i]) { $z = (z[$i] + z[$i + 1]) / 2; children(); } }
function ramp(a, b) = concat([for (i = [0:floor((b - a) / step + 0.01)]) a + i * step], [b]);

module pocket() difference() { circle(d = md + magnet_gap, $fn = 64); ri = (md + magnet_rib[fit]) / 2; for (i = [0:3]) rotate(45 + 90 * i) translate([ri + 0.55, 0]) circle(0.55, $fn = 24); }

module frame(name, team) {
  f = floor_z; pads = 5;
  stack(concat(ramp(0, 0.4), [0.2, skin, f, f + pad], ramp(f + lip_start, f + lip_start + lip_over), ramp(rim_top - 0.6, rim_top))) {
    difference() {
      offset(r = $z < 0.4 ? $z - 0.4 : $z > rim_top - 0.6 ? rim_top - 0.6 - $z : 0) frame_outline(name, team);
      if ($z > f) difference() {
        if ($z < f + lip_start + lip_over) stretch(lip_over - max(0, $z - f - lip_start)) opening(name, team);
        else offset(r = max(0, $z - rim_top + 0.4)) opening(name, team);
        if ($z < f + pad) for (x = [-5.5, 5.5]) translate([x, 0]) square([1.2, 10], center = true); // pads that stop rattles
      }
      else {
        circle(hole / 2 + ($z < 0.2 ? 0.2 : 0), $fn = 32);
        if (mag && !test && $z > skin) for (s = [-1, 1]) translate([s * spots(name, team) / 2, 0]) pocket();
        if ($z < 0.4) mirror([1, 0]) if (mag && !test) translate([0, -hole / 2 - 4.8]) words("PUSH", small_font, 2.9, 1.18);
          else if (!test) difference() { offset(r = 2) square([41.6, 9.6], center = true); offset(r = 1.5) square([41.6, 9.6], center = true); circle(hole / 2 + 1.2); }
      }
    }
  }
}

module face_plate(name, team) {
  g = side[fit]; ow = open_w(name, team); reach = g + (ow < 52 ? tab_short : tab); h = test ? 5 : cut ? 5.4 : H / 2 - rim - 2.6;
  module body() offset(r = -g) opening(name, team);
  module reach_out(d) { body(); intersection() { stretch(d) body(); square([400, 2 * h], center = true); } }
  stack(concat([0, 0.2], ramp(band, band + reach), [band + reach, plate])) {
    if ($z < 0.2) offset(r = -0.2) reach_out(reach);
    else if ($z < band) reach_out(reach);
    else if ($z < band + reach) reach_out(band + reach - $z);
    else body();
  }
}
module letters(name, team) translate([0, 0, plate]) linear_extrude(raise) artwork(name, team);

module backer(name, team) { sp = spots(name, team); r = md / 2 + 2.4; h = skin + recess;
  stack(concat(ramp(0, 0.4), [skin], ramp(h - 0.4, h))) difference() {
    offset(r = $z < 0.4 ? $z - 0.4 : $z > h - 0.4 ? h - 0.4 - $z : 0) hull() for (s = [-1, 1]) translate([test ? 0 : s * sp / 2, 0]) circle(r);
    if ($z > skin) for (s = test ? [0] : [-1, 1]) translate([s * sp / 2, 0]) pocket();
  }
}

// ---------- plates ----------
tags = [for (p = people) [cased(p[0]), cased(p[1])]];
fw = cut ? max([for (t = tags) open_w(t[0], t[1]) + 2 * rim]) : W;
fh = cut ? dims[3] + 9 : H;
cols = max(1, floor((bed + gap) / (fw + gap)));
bw = test ? md + 4.8 : spacing + md + 4.8;
bh = md + 4.8;
bcols = max(1, floor((bed + gap) / (bw + gap)));
function rows(n, c) = ceil(n / c);
function tall(n) = rows(n, cols) * (fh + gap) + (mag ? rows(n, bcols) * (bh + gap) : 0) - gap;
function most(n) = n <= 1 || tall(n) <= bed - 16 ? n : most(n - 1); // how many tags fit on one plate
n = most(len(tags));
if (n < len(tags)) echo(str("Only the first ", n, " tags fit on one plate."));

module grid(n, c, w, h, y0) for ($t = [0:n - 1]) { r = floor($t / c); in_row = min(c, n - r * c); translate([($t % c - (in_row - 1) / 2) * (w + gap), y0 - r * (h + gap) - h / 2, 0]) children(); }
top = tall(n) / 2;
module frames_plate() color(frame_color) {
  grid(n, cols, fw, fh, top) frame(tags[$t][0], tags[$t][1]);
  if (mag || test) grid(n, bcols, bw, bh, top - rows(n, cols) * (fh + gap)) backer(tags[$t][0], tags[$t][1]);
}
module faces_plate() { ftop = (rows(n, cols) * (fh + gap) - gap) / 2;
  color(face_color) grid(n, cols, fw, fh, ftop) face_plate(tags[$t][0], tags[$t][1]);
  color(letter_color) grid(n, cols, fw, fh, ftop) letters(tags[$t][0], tags[$t][1]);
}

module mw_plate_1() { if (What_to_print != "Name faces only") frames_plate(); else faces_plate(); }
module mw_plate_2() { if (What_to_print == "Whole tags" || test) faces_plate(); }
// The picture in the customizer: the first tag, finished, with its face lifted out above it.
module mw_assembly_view() {
  t = tags[0];
  color(frame_color) frame(t[0], t[1]);
  translate([0, 0, floor_z]) { color(face_color) face_plate(t[0], t[1]); color(letter_color) letters(t[0], t[1]); }
}
/*PREVIEW*/
