// CrewTag: clip-in magnetic name tag for MakerWorld's Parametric Model Maker.
// Made by nametag/tools/make-scad.mjs from the same numbers as the web version, so parts from either one fit together.
// Pictures from game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0), adjusted for printing. Aprons and patterns drawn for CrewTag.
// Fan-made. Not affiliated with, or endorsed by, any store or brand.

/* [1. Name] */
// Shorter names print bigger
Name = "ALEX";
// Team, department or title. Leave empty for none
Second_line = "GARDEN";
// Printed in the apron pocket. Store, bay or badge number
Number_on_apron = "";
// More tags in the same look. Example: Sam, Garden; Priya, Pro Desk; Luis, Freight
More_tags = "";

/* [2. Look] */
// Sets colors, shape, pattern, lettering and picture in one go
Look = "/*DEFAULT_THEME*/"; // [/*THEMES*/]
// Medium is a little longer than a credit card, Large is as high as one and half again as long
Size = "/*DEFAULT_SIZE*/"; // [/*SIZES*/]
Picture = "From the look"; // [From the look, None, /*ICONS*/]

/* [Change the look] */
Shape = "From the look"; // [From the look, /*SHAPES*/]
Frame_edge = "From the look"; // [From the look, /*FRAMES*/]
Pattern = "From the look"; // [From the look, /*SURFACES*/]
// Molded patterns cost no extra plastic. Printed ones use the outline color
Pattern_style = "From the look"; // [From the look, Molded into the face, Printed in color]
Font = "From the look"; // [From the look, /*FONTS*/]
Letter_style = "From the look"; // [From the look, /*LETTERS*/]
Capitals = "From the look"; // [From the look, All capitals, As typed]
Detail_line = "From the look"; // [From the look, /*TRIMS*/]
Arrangement = "From the look"; // [From the look, /*LAYOUTS*/]
Picture_side = "From the look"; // [From the look, Left, Right, Both]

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
Outline_color = "#101010"; // color
Letter_color = "#FFFFFF"; // color

/* [Hidden] */
// ---------- shared numbers, all in millimeters ----------
/*NUMBERS*/
// look: [name, frame, face, outline and letter colors, shape, frame edge, pattern, printed pattern, letter style, detail line, arrangement, font, picture, picture side, capitals]
look_table = [
/*THEME_TABLE*/
];
// Outlines and letter widths are stored as text, two letters per number: see unpack() below.
// size: [label, width, height, enlarged by, room for a name cut to its outline]. Artwork is drawn small and enlarged from there
size_table = [/*SIZE_TABLE*/];
// shape: [label, then one entry per size]. Each: [outside, opening shape, bead line] as the right half from top to bottom in 1/40 mm, then two bolt spots
shape_table = [
/*SHAPE_TABLE*/
];
trial_shape = /*TRIAL_SHAPE*/; // the small frame of the fit test
frame_table = [/*FRAME_TABLE*/]; // [label, visible width]
trim_table = [/*TRIM_TABLE*/]; // [label, room it needs]
// drawn patterns: [label, raised, right half as a list of pieces, each an outline and its holes] in 1/20 mm
drawn_table = [
/*DRAWN_TABLE*/
];
// font: [label, exact font name, capital height, width of each character from code 32 up in thousandths of the capital height, joined letters, how far J and Q hang down]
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
function digit(c) = let (n = ord(c)) n >= 97 ? n - 71 : n >= 65 ? n - 65 : n >= 48 ? n + 4 : n == 43 ? 62 : 63;
function number(s, i) = digit(s[2 * i]) * 64 + digit(s[2 * i + 1]) - 2048;
function unpack(s, k = 1) = [for (i = [0:2:len(s) / 2 - 1]) [number(s, i), number(s, i + 1)] / k];
function join_points(r) = [for (p = r) each p];
function paths(r, i = 0, n = 0) = i >= len(r) ? [] : concat([[for (k = [0:len(r[i]) - 1]) n + k]], paths(r, i + 1, n + len(r[i])));
function big(c) = let (n = ord(c)) (n >= 97 && n <= 122) || (n >= 224 && n <= 254 && n != 247) ? chr(n - 32) : c;
function cased(s, i = 0) = !capitals ? s : i >= len(s) ? "" : str(big(s[i]), cased(s, i + 1));
function total(v, i = 0) = i >= len(v) ? 0 : v[i] + total(v, i + 1);
function advance(f, c) = let (n = ord(c) - 32, w = n < 0 || n > 223 ? 0 : 2 * number(f[3], n)) w == 0 ? 850 : w;
function wide(s, f, space) = len(s) == 0 ? 0 : total([for (c = s) advance(f, c)]) / 1000 * space; // in capital heights
function hangs(s) = max([0, for (c = s) c == "g" || c == "j" || c == "p" || c == "q" || c == "y" ? 0.3 : c == "J" ? font[5] : c == "Q" ? font[6] : 0]);
function rises(s) = len([for (c = s) if (ord(c) >= 192 && ord(c) <= 221) 1]) > 0 ? 0.3 : 0; // accents on capitals
function sorted(v) = len(v) < 2 ? v : let (p = v[floor(len(v) / 2)]) concat(sorted([for (x = v) if (x < p - 0.001) x]), [p], sorted([for (x = v) if (x > p + 0.001) x]));

// ---------- choices ----------
function own(v, i) = v == "From the look" ? look[i] : v;
look = find(look_table, Look);
shape = own(Shape, 5); edge_style = own(Frame_edge, 6); pattern = own(Pattern, 7); style = own(Letter_style, 9); trim_name = own(Detail_line, 10); plan = own(Arrangement, 11);
printed = Pattern_style == "From the look" ? look[8] : Pattern_style == "Printed in color";
font = find(font_table, own(Font, 12)); picture_name = own(Picture, 13); picture_side = own(Picture_side, 14);
capitals = Capitals == "From the look" ? look[15] : Capitals == "All capitals";
frame_color = Use_my_colors ? Frame_color : look[1]; face_color = Use_my_colors ? Face_color : look[2]; edge_color = Use_my_colors ? Outline_color : look[3]; letter_color = Use_my_colors ? Letter_color : look[4];
fit = Clip_feel == "Snug" ? 0 : Clip_feel == "Loose" ? 2 : 1;
mag = Holds_on_with == "Round magnets";
md = Magnet == "My own size" ? My_magnet_diameter : find(magnet_table, Magnet)[1];
mt = Magnet == "My own size" ? My_magnet_thickness : find(magnet_table, Magnet)[2];
test = What_to_print == "Fit test";
dims = find(size_table, Size); size_at = [for (i = [0:len(size_table) - 1]) if (size_table[i][0] == Size) i][0];
zoom = test ? 1 : dims[3]; // everything up to "outlines" is drawn small; full() enlarges it
W = test ? 44 : dims[1] / zoom;
H = test ? 20 : dims[2] / zoom;
cut = shape == "Cut to name" && !test;
slim_rim = (find(frame_table, "Slim")[1] + rims[W * zoom < broad_from ? 0 : 1]) / zoom;
rim = cut || test ? slim_rim : slim_rim + (find(frame_table, edge_style)[1] - find(frame_table, "Slim")[1]) / zoom;
trim_line = cut || test ? "None" : trim_name;
outlined = style == "Outlined"; shadow = style == "Block shadow"; two = (outlined || shadow) && !test; // letters in two colors
grow = !two ? 0 : outlined ? 0.75 : 1.1; // room the second color takes around the letters
pad = find(trim_table, trim_line)[1] + grow;
tight = font[4] ? 1 : outlined ? 1.06 : shadow ? 1.1 : 1.035;
bed = Printer_bed[0] == "1" ? 164 : 238;
gap = 5;

function person(s) = let (p = split(s, ",")) [p[0], len(p) > 1 ? p[1] : ""];
people = test ? [["FIT", ""]] : concat([[Name, Second_line]], [for (s = split(More_tags, ";")) if (len(s) > 0) person(s)]);

// ---------- outlines as points ----------
function flip(v) = [for (i = [len(v) - 1:-1:0]) v[i]];
function whole(h) = concat(h, [for (p = flip(h)) if (abs(p[0]) > 0.001) [-p[0], p[1]]]);
card = test ? trial_shape : cut ? undef : find(shape_table, shape)[size_at + 1];
body = card == undef ? undef : unpack(card[1], 40);
outer_points = card == undef ? undef : whole(len(card[0]) == 0 ? body : unpack(card[0], 40));
body_top = body == undef ? H / 2 : body[0][1]; body_bottom = body == undef ? -H / 2 : min([for (p = body) p[1]]);
half_width = body == undef ? undef : [for (p = body) [p[1], p[0]]];
// Evenly spaced points along a closed outline: [x, y, direction]
function walk(p, pitch, even = 4) = let (n = len(p), q = concat(p, [p[0]]), d = [for (i = 0, s = 0; i <= n; s = s + (i < n ? norm(q[i + 1] - q[i]) : 0), i = i + 1) s],
  N = max(even, round(d[n] / pitch / even) * even), kx = [for (i = [0:n]) [d[i], q[i][0]]], ky = [for (i = [0:n]) [d[i], q[i][1]]])
  [for (i = [0:N - 1]) let (t = (i + 0.5) * d[n] / N, a = t - 0.05, b = t + 0.05) [lookup(t, kx), lookup(t, ky), atan2(lookup(b, ky) - lookup(a, ky), lookup(b, kx) - lookup(a, kx))]];

// ---------- layout: the same rules as the web version ----------
apron = picture_name == "Apron" || picture_name == "Plain apron";
pic = picture_name == "None" || test ? undef : find(picture_table, apron && len(Number_on_apron) > 0 ? "Plain apron" : picture_name);
both = picture_side == "Both";
pic_rings = pic == undef ? [] : [for (r = pic[3]) unpack(r)];
sides = pic == undef ? 0 : both ? 2 : 1;
panel = plan == "Icon panel" && sides > 0 && !cut;
open_height = body_top - body_bottom - 2 * rim;
open_width = (body == undef ? W : 2 * max([for (p = body) p[0]])) - 2 * rim;
band_height = open_height * 0.31;
function banner_for(team) = plan == "Bottom banner" && len(team) > 0 && !cut && !test;

// Is a point inside the frame opening, with a margin m? Tests five points on a circle of that size.
function at_height(y) = lookup(min(body_top - 0.02, max(body_bottom + 0.02, y)), half_width);
function inside(x, y, m) = let (r = m + rim, c = r * 0.7071, X = abs(x)) y + r <= body_top + 0.001 && y - r >= body_bottom - 0.001
  && X <= at_height(y) - r && X <= at_height(y + c) - c && X <= at_height(y - c) - c && X <= at_height(y + r) && X <= at_height(y - r);

// A name with spaces may use one line or two. Each choice: [lines, width, height, accent height], in capital heights
function choices(n) = let (w = split(n, " "))
  concat([[[n], wide(n, font, tight), 1 + rises(n) + hangs(n), rises(n)]], len(w) < 2 ? [] : let (
    two = [for (i = [1:len(w) - 1]) let (l = [join(w, 0, i), join(w, i, len(w))]) [l, max(wide(l[0], font, tight), wide(l[1], font, tight)), 2.32 + rises(l[0]) + hangs(l[1]), rises(l[0])]],
    least = min([for (t = two) t[1]])) [[for (t = two) if (t[1] == least) t][0]]);
function join(w, a, b) = a >= b ? "" : a == b - 1 ? w[a] : str(w[a], " ", join(w, a + 1, b));

// Result: [icon w, icon h, icon gap, name scale, name w, name h, team scale, team h, line gap, block w, block h, total w, choice]
function arrange(k, share, c, team, banner) = let (
  second = len(team) > 0 && !banner,
  mw = cut ? dims[4] : open_width - 2 * pad, mh = cut ? dims[5] : open_height - (banner ? pad + band_height + 1.4 : 2 * pad),
  w = mw * k, h = mh * k, tw1 = wide(team, small_font, 1.13),
  iw = sides ? min(w * share, min(h * (panel ? 0.92 : 1), 26) * pic[1] / pic[2]) : 0, ih = sides ? iw * pic[2] / pic[1] : 0, ig = sides ? max(2, w * 0.035) + grow + (panel ? 2.6 : 0) : 0,
  room = w - sides * (iw + ig), small = second ? max(h * 0.2, 2.9) : 0,
  nh = min(second ? min(h * (len(c[0]) == 2 ? 0.7 : 0.62), h - small - 1.6) : h * (sides ? 0.86 : 0.8), room / max(c[1], 0.5) * c[2]),
  ns = nh / c[2], ts = second ? min(small, max(ns * 0.52, 3.2), room / tw1) : 0, lg = second ? min(h * 0.15, max(1.6, ns * 0.32)) : 0,
  bw = max(c[1] * ns, second ? tw1 * ts : 0), bh = nh + (second ? lg + ts : 0))
  [iw, ih, ig, ns, c[1] * ns, nh, ts, ts, lg, bw, bh, bw + sides * (iw + ig), c, h, tw1 * ts];
function good(a, second) = !sides || a[1] <= (panel ? a[13] : max(a[10] * (both ? 1.02 : 1.2), second ? 0 : min(a[13] * 0.95, a[10] * 1.7)));
function pick(k, c, team, banner, share) = let (a = arrange(k, share, c, team, banner)) !sides || share < 0.13 || good(a, len(team) > 0 && !banner) || (apron && len(Number_on_apron) > 0 && a[1] < 13.9) ? a : pick(k, c, team, banner, share - 0.01);
function best(k, name, team, banner) = let (o = [for (c = choices(name)) pick(k, c, team, banner, both ? 0.24 : 0.32)]) len(o) > 1 && o[1][3] > o[0][3] * 1.05 ? o[1] : o[0];
function middle(banner) = cut ? 0 : (body_top + body_bottom) / 2 + (banner ? (band_height + 1.4 - pad) / 2 : 0);
function icon_x(a) = a[11] / 2 - a[0] / 2;
function text_x(a) = !sides || both ? 0 : (picture_side == "Right" ? -1 : 1) * (a[0] + a[2]) / 2;
function clear_of_bolts(x0, y0, x1, y1) = trim_line != "Corner bolts" || len([for (i = [0, 2], s = [-1, 1]) let (b = [s * card[3][i], card[3][i + 1]]) if (norm([b[0] - min(x1, max(x0, b[0])), b[1] - min(y1, max(y0, b[1]))]) < 2.4 + grow) 1]) == 0;
function fits(a, y) = let (m = pad - 0.05, x = text_x(a), nw = a[4] / 2, t = y + a[10] / 2, ix = icon_x(a) + a[0] / 2, n2 = a[7] > 0 ? wide_team(a) / 2 : 0)
  inside(abs(x) + nw, t, m) && inside(abs(x) + nw, t - a[5], m) && inside(abs(x) + n2, y - a[10] / 2, m) && inside(abs(x) + nw, min(t, max(t - a[5], 0)), m) && inside(abs(x) + n2, min(t - a[5], max(y - a[10] / 2, 0)), m) // the middle, for shapes with a waist
  && (!sides || (inside(ix * 0.98, y + a[1] * 0.45, m) && inside(ix * 0.98, y - a[1] * 0.45, m) && inside(ix, y, m)))
  && clear_of_bolts(x - nw, t - a[5], x + nw, t) && clear_of_bolts(x - n2, y - a[10] / 2, x + n2, y - a[10] / 2 + a[7]) && (!sides || clear_of_bolts(icon_x(a) - a[0] / 2, y - a[1] / 2, icon_x(a) + a[0] / 2, y + a[1] / 2));
function wide_team(a) = a[14];
function layout(name, team, banner, k = 1) = let (a = best(k, name, team, banner)) cut || k < 0.4 || fits(a, middle(banner)) ? a : layout(name, team, banner, k * 0.97);

$fn = 32;
step = cut ? 0.2 : 0.1; // slope slices: outlines cut to a name have far more points, so they use whole layers

// ---------- 2D artwork ----------
module words(s, f, cap, space, h = "center") text(s, size = cap / (1.38889 * f[2]), font = f[1], halign = h, spacing = space);
module picture(h) difference() {
  scale(h / pic[2] / 1000) polygon(points = join_points(pic_rings), paths = paths(pic_rings));
  if (apron && len(Number_on_apron) > 0) { nw = wide(Number_on_apron, number_font, 1.1); u = h / pic[2]; s = u * min(0.235, 0.6 / nw); translate([0, -0.235 * u - s / 2]) words(Number_on_apron, number_font, s, 1.1); }
}
module wrap(r, close) offset(r = -close, $fn = 16) offset(r = r + close, $fn = 16) children(); // grows a shape and closes small gaps
module drop() for (i = [0:8]) translate([i * 0.14, -i * 0.14]) children();
function where() = both ? [-1, 1] : picture_side == "Right" ? [1] : [-1];

module name_art(name, team) { a = layout(name, team, banner_for(team)); y = middle(banner_for(team)); x = text_x(a); top = y + a[10] / 2; l = a[12][0];
  for (i = [0:len(l) - 1]) translate([x, top - a[3] * (1 + a[12][3] + i * 1.32)]) words(l[i], font, a[3], tight);
  if (a[7] > 0) translate([x, top - a[10]]) words(team, small_font, a[6], 1.13);
}
module icon_art(name, team) if (sides) { a = layout(name, team, banner_for(team)); for (s = where()) translate([s * icon_x(a), middle(banner_for(team))]) picture(a[1]); }
module panel_room(name, team) offset(r = trim_line == "None" ? 0.7 : 0.9 - pad + grow) opening(name, team);
module band(name, team) if (banner_for(team)) { y0 = body_bottom + rim - (trim_line == "None" ? 0.7 : 0.9 - pad + grow); intersection() { panel_room(name, team); translate([-W, y0 - 0.01]) square([2 * W, band_height - 0.59]); } }
module band_text(team) if (banner_for(team)) { h = band_height - 0.6; y = body_bottom + rim - (trim_line == "None" ? 0.7 : 0.9 - pad + grow) + h / 2; tw = wide(team, small_font, 1.13); c = band_cap(h * 0.54, tw, y); translate([0, y - c / 2]) words(team, small_font, c, 1.13); }
function band_cap(c, tw, y) = c < 1.5 || inside(tw * c / 2 + 1, y - c / 2, 0.6) ? c : band_cap(c * 0.96, tw, y);
module panels(name, team) if (panel) { a = layout(name, team, banner_for(team)); ym = middle(banner_for(team)); x = a[11] / 2 - a[0] - a[2] / 2 + 0.3; y0 = body_bottom + rim + (banner_for(team) ? band_height + 0.9 : 0); k = 0.16;
  intersection() { panel_room(name, team); for (s = where()) polygon([[s * (x - (ym - y0) * k), y0], [s * 200, y0], [s * 200, 200], [s * (x + (200 - ym) * k), 200]]); } }
module trim_art(name, team) {
  module ring(a, b) difference() { offset(r = -a) opening(name, team); offset(r = -b) opening(name, team); }
  y1 = body_top - rim; y0 = body_bottom + rim; w = open_width / 2; shrink = 1 - 2 * (rim - slim_rim) / W; shrink_y = 1 - 2 * (rim - slim_rim) / H;
  track = card == undef ? [] : [for (p = whole(unpack(card[2], 40))) [p[0] * shrink, p[1] * shrink_y]];
  if (trim_line == "Fine line") ring(0.9, 1.5);
  if (trim_line == "Double line") { ring(0.8, 1.4); ring(2, 2.6); }
  if (trim_line == "Corner brackets") intersection() { ring(0.8, 1.7); for (s = [-1, 1]) { translate([s * (w - H * 0.15), 0]) difference() { square([H * 0.3, H], center = true); square([H, 2 * (min(y1, -y0) - H * 0.24)], center = true); } } }
  if (trim_line == "Stitching") for (p = walk(track, 3.4)) translate([p[0], p[1]]) rotate(p[2]) hull() for (s = [-1, 1]) translate([s * 0.8, 0]) circle(0.38, $fn = 16);
  if (trim_line == "Beads") for (p = walk(track, 2.5)) translate([p[0], p[1]]) circle(0.62, $fn = 16);
  if (trim_line == "Ruler ticks") intersection() { offset(r = -0.6) opening(name, team); for (i = [-ceil(w / 2):ceil(w / 2)], s = [0, 1]) { l = i % 5 == 0 ? 2.6 : 1.9; b = i % 5 == 0 ? 0.7 : 0.54; translate([i * 2 - b / 2, s ? y1 - l : y0]) square([b, l]); } }
  if (trim_line == "Hazard edge") intersection() { ring(0.5, 2.5); scale(0.55) stripes(); }
  if (trim_line == "Corner bolts") for (i = [0, 2], s = [-1, 1]) translate([s * card[3][i], card[3][i + 1]]) difference() { circle(1.75, $fn = 6); rotate(s * 60) square([1.9, 0.6], center = true); }
}
module ink_art(name, team) { // everything in the letter color
  if (test) translate([0, -2.5]) words(Clip_feel == "Normal" ? "NORMAL" : Clip_feel == "Snug" ? "SNUG" : "LOOSE", small_font, 5, 1.08);
  else {
    name_art(name, team);
    if (two) { icon_art(name, team); band_text(team); }
    else { trim_art(name, team); difference() { band(name, team); band_text(team); } if (panel) difference() { panels(name, team); icon_art(name, team); } else icon_art(name, team); }
  }
}
module under_art(name, team) if (two) { // outlines, shadows and panels, printed below the letters
  if (outlined) { wrap(0.7, 0.5) { name_art(name, team); band_text(team); } wrap(0.6, 0.9) icon_art(name, team); }
  else { wrap(0.35, 0.25) drop() { name_art(name, team); band_text(team); } wrap(0.35, 0.3) drop() wrap(0.1, 0.9) icon_art(name, team); }
  band(name, team); panels(name, team); trim_art(name, team);
}

// ---------- patterns ----------
pattern_on = pattern != "Plain" && !test;
drawn = pattern_on ? find(drawn_table, pattern) : undef;
pieces = drawn == undef ? [] : [for (p = drawn[2]) let (r = [for (o = p) unpack(o, 20)], x = [for (v = r[0]) v[0]], y = [for (v = r[0]) v[1]], c = [min(x) + max(x), min(y) + max(y)] / 2) [c, max([for (v = r[0]) norm(v - c)]), r]]; // [middle, reach, outline and holes] in mm
raised = drawn != undef ? drawn[1] : len([for (p = ["Tread plate", "Carbon fiber", "Sunburst", "Halftone", "Holiday knit", "Hazard stripes", "Flannel"]) if (p == pattern) 1]) > 0;
loose = len([for (p = ["Foliage", "Starfield", "Confetti", "Halftone", "Tread plate"]) if (p == pattern) 1]) > 0; // small shapes that are left out whole near the artwork
layered = two || (pattern_on && printed);
module lens(l, w, n = 4) polygon([for (s = [1, -1], i = [0:n - 1]) let (t = -1 + 2 * i / n) [s * t * l / 2, -s * (1 - t * t) * w / 2]]);
module stripes() for (m = [0, 1]) mirror([m, 0]) intersection() { translate([0, -25]) square([50, 50]); for (i = [-8:8]) polygon([[i * 7.2, -25], [i * 7.2 + 3.6, -25], [i * 7.2 + 53.6, 25], [i * 7.2 + 50, 25]]); }
// Boxes around the words and the picture, and a test that a small shape at x, y with reach r stays away from them.
function boxes(name, team) = let (n = banner_for(team), a = layout(name, team, n), x = text_x(a), y = middle(n), t = y + a[10] / 2, g = 1.2 + grow)
  concat([[x - a[4] / 2 - g, t - a[5] - g, x + a[4] / 2 + g, t + g]], a[7] > 0 ? [[x - a[14] / 2 - g, y - a[10] / 2 - g, x + a[14] / 2 + g, y - a[10] / 2 + a[7] + g]] : [], sides ? [for (s = where()) [s * icon_x(a) - a[0] * 0.38 - g, y - a[1] * 0.38 - g, s * icon_x(a) + a[0] * 0.38 + g, y + a[1] * 0.38 + g]] : []);
function free(b, x, y, r) = len([for (q = b) if (norm([x - min(q[2], max(q[0], x)), y - min(q[3], max(q[1], y))]) < r) 1]) == 0;
module pattern_art(b) {
  X = W / 2; Y = H / 2;
  if (drawn != undef) for (m = [-1, 1]) scale([m, 1]) for (p = pieces) if (!loose || (p[0][0] < X + 2 && free(b, m * p[0][0], p[0][1], p[1] / 2))) polygon(points = join_points(p[2]), paths = paths(p[2]));
  if (pattern == "Tread plate") for (i = [-13:13], j = [-6:6]) if (free(b, i * 3.3, j * 3.3, 0.9)) translate([i * 3.3, j * 3.3]) rotate((i + j) % 2 != 0 ? 45 : -45) lens(3.9, 1.35);
  if (pattern == "Honeycomb") { dx = 2.75 * sqrt(3); difference() { square([W, H], center = true); for (j = [-5:5], i = [-10:10]) translate([(i + (j % 2 != 0 ? 0.5 : 0)) * dx, j * 4.125]) rotate(30) circle(2.39, $fn = 6); } }
  if (pattern == "Carbon fiber") for (i = [0:33], j = [-16:16], m = [-1, 1]) if ((i + j + 40) % 4 == 0) translate([m * (i + 0.5) * 1.35, (j + 0.5) * 1.35]) square([1.323, 2.538], center = true);
  if (pattern == "Pinstripe") for (i = [-12:12]) translate([0, i * 1.7]) square([W, 0.55], center = true);
  if (pattern == "Chevrons") for (m = [0, 1]) mirror([m, 0]) intersection() { translate([0, -25]) square([50, 50]); for (i = [0:20], s = [-1, 1]) hull() { translate([i * 3.1 - 14, s * 25]) circle(0.475, $fn = 10); translate([i * 3.1 + 3.4, 0]) circle(0.475, $fn = 10); } }
  if (pattern == "Blueprint") { for (i = [-12:12]) translate([i * 4, 0]) square([i % 3 == 0 ? 0.85 : 0.5, H], center = true); for (i = [-6:6]) translate([0, i * 4]) square([W, i % 3 == 0 ? 0.85 : 0.5], center = true); }
  if (pattern == "Sunburst") for (i = [0:2:36]) { a = 180 * (i + 0.5) / 38; e = 180 * (i + 1.5) / 38; translate([0, -26]) for (m = [-1, 1]) polygon([for (q = [[9, a], [90, a], [90, e], [9, e]]) [m * q[0] * cos(q[1]), q[0] * sin(q[1])]]); }
  if (pattern == "Halftone") for (i = [-31:31], j = [-14:14]) if ((i + j) % 2 == 0) { x = i * 1.45; y = j * 1.45; t = min(1, max(0, (norm([x * 0.8, y * 1.35]) - 6) / 25)); if (t > 0.03 && free(b, x, y, 0.32 + 0.7 * t)) translate([x, y]) circle(0.32 + 0.7 * t, $fn = 8); }
  if (pattern == "Brickwork") for (j = [-6:6]) { translate([0, j * 3.6 + 1.8]) square([W, 0.6], center = true); for (i = [-6:6]) translate([(i + (j % 2 != 0 ? 0.5 : 0)) * 8.4, j * 3.6]) square([0.6, 3.6], center = true); }
  if (pattern == "Holiday knit") for (i = [0:16], j = [-8:8], m = [-1, 1], s = [-1, 1]) translate([m * (1.4 + i * 2.8) + s * 0.68, j * 2.35]) rotate(90 - s * 29.8) lens(2.9, 1.25, 6);
  if (pattern == "Hazard stripes") stripes();
  if (pattern == "Vents") for (j = [-10:10], i = [-8:8]) translate([(i + (j % 2 != 0 ? 0.5 : 0)) * 6, j * 2.1]) hull() for (s = [-1, 1]) translate([s * 1.75, 0]) circle(0.475, $fn = 10);
  if (pattern == "Flannel") difference() { union() { for (i = [-6:6]) { translate([i * 9, 0]) square([3, H], center = true); translate([i * 9 + 4.5, 0]) square([0.6, H], center = true); translate([0, i * 9]) square([W, 3], center = true); translate([0, i * 9 + 4.5]) square([W, 0.6], center = true); } } for (i = [-6:6], j = [-3:3]) translate([i * 9, j * 9]) square(1.7, center = true); }
  if (pattern == "Waves") scales(8);
}
module scales(j) if (j >= -9) { // rows in front hide the ones behind
  difference() { wave_row(j) for (q = [4.9, 3.04, 1.27]) intersection() { difference() { circle(q + 0.3); circle(q - 0.3); } translate([-6, 0]) square([12, 6]); }
    for (k = [j - 1:-1:j - 2]) wave_row(k) circle(4.85); }
  scales(j - 1);
}
module wave_row(j) for (i = [-5:5]) translate([(i + (j % 2 != 0 ? 0.5 : 0)) * 9.8, j * 2.45]) children();

// Room around the artwork that stays plain. A pattern in the letters' own color stays further away.
module clear_zone(name, team) { far = loose ? 1.7 : pattern == "Paint drips" && !two ? 0.4 : printed && !two && edge_color == letter_color ? 4.6 : 2.4; back = loose || (pattern == "Paint drips" && !two) ? 0 : far - (far > 3 ? 1.4 : 0.9);
  offset(r = -back, $fn = 16) offset(r = far, $fn = 16) { ink_art(name, team); under_art(name, team); } }
module pattern_cut(name, team) if (pattern_on) offset(r = 0.22, $fn = 8) offset(r = -0.22, $fn = 8) difference() { // sunk into the face, or printed on it
  intersection() { offset(r = -0.7) opening(name, team); if (printed || !raised) pattern_art(boxes(name, team)); else difference() { square([W + 40, H + 20], center = true); pattern_art(boxes(name, team)); } }
  clear_zone(name, team);
}

// ---------- outlines ----------
module soft(r, n = 32) offset(r = -r, $fn = n) offset(r = 2 * r, $fn = n) offset(r = -r, $fn = n) children();
module full() scale(zoom) children();
module outline() polygon(outer_points * zoom);
// The opening in the frame. "Cut to name" hugs blocks around the words and the picture.
module opening(name, team) {
  if (!cut) offset(r = -rim) polygon(whole(body));
  else { a = layout(name, team, false); x = text_x(a); top = a[10] / 2; m = min(a[11] / 2 - 4, 26);
    offset(r = grow) offset(r = -3) offset(r = 3) soft(2.4) union() {
      offset(r = -6.5) offset(r = 8.3) {
        translate([x - a[4] / 2, top - a[5]]) square([a[4], a[5]]);
        if (a[7] > 0) translate([x - a[14] / 2, -a[10] / 2]) square([a[14], a[7] + 0.5]);
        if (sides) for (s = where()) translate([s * icon_x(a), 0]) hull() picture(a[1]);
        square([a[11] * 0.5, 4], center = true);
      }
      offset(r = 2.5) square([2 * m, 6.8], center = true); // room for the magnets
    }
  }
}
module frame_outline(name, team) { if (cut) offset(r = find(frame_table, "Slim")[1] + rims[broad(name, team)]) full() opening(name, team); else outline(); }
// Outside of the frame at height $z, with its edge style.
module frame_side(name, team) {
  t = rim_top(name, team); e = cut || test ? "Slim" : edge_style; top = e == "Coin edge" ? 0.4 : e == "Rugged" ? 0.5 : 0.7;
  offset(r = -($z < 0.4 ? 0.4 - $z : e == "Double step" ? ($z > t - 0.8 ? 1.1 + max(0, $z - t + 0.35) : max(0, $z - t + 1.1)) : max(0, $z - t + top))) {
    if (e == "Coin edge" && $z > 0.8) difference() { outline(); for (p = walk(outer_points * zoom, 1.5)) translate([p[0], p[1]]) circle(0.42, $fn = 8); }
    else if (e == "Rugged") soft(0.25, 8) difference() { outline(); for (p = walk(outer_points * zoom, 7.4)) translate([p[0], p[1]]) rotate(p[2]) square([2.4, 1.7], center = true); }
    else frame_outline(name, team);
  }
}
// Stretch sideways only: the shape of the tuck-under lips.
module stretch(dx) for (s = [-1, -0.5, 0, 0.5, 1]) translate([s * dx, 0]) children();

function open_w(name, team) = zoom * (cut ? layout(name, team, false)[11] + 3.6 + 2 * grow : open_width);
function broad(name, team) = (cut ? open_w(name, team) + 4 : W * zoom) < broad_from ? 0 : 1;
function plate(name, team) = plates[broad(name, team)];
function spots(name, team) = let (s = spacings[broad(name, team)]) open_w(name, team) < s + md + 6 ? spacing_small : s;
function up(v) = ceil(v / layer - 0.0001) * layer;
recess = up(mt + magnet_depth);
floor_z = mag && !test ? skin + recess : flat_floor;
function rim_top(name, team) = floor_z + plate(name, team) + rim_above;

// ---------- parts ----------
// Each part is a stack of flat slices, never coarser than the printed layers.
module stack(levels) { z = sorted(levels); for ($i = [0:len(z) - 2]) translate([0, 0, z[$i]]) linear_extrude(z[$i + 1] - z[$i]) { $z = (z[$i] + z[$i + 1]) / 2; children(); } }
function ramp(a, b, s = step) = concat([for (i = [0:floor((b - a) / s + 0.01)]) a + i * s], [b]);

module pocket() difference() { circle(d = md + magnet_gap, $fn = 64); ri = (md + magnet_rib[fit]) / 2; for (i = [0:3]) rotate(45 + 90 * i) translate([ri + 0.55, 0]) circle(0.55, $fn = 24); }

module frame(name, team) {
  f = floor_z; rim_top = rim_top(name, team); lip_over = lips[broad(name, team)];
  difference() {
    stack(concat(ramp(0, 0.4), [0.8, rim_top - 1.1], ramp(rim_top - 0.8, rim_top, 0.2))) frame_side(name, team);
    stack(concat([-0.1, 0.2, 0.4, skin, f, f + bump], ramp(f + lip_start, f + lip_start + lip_over), [rim_top - 0.2, rim_top + 0.1])) {
      if ($z > f) difference() {
        if ($z < f + lip_start + lip_over) stretch(lip_over - max(0, $z - f - lip_start)) full() opening(name, team);
        else offset(r = $z > rim_top - 0.2 ? 0.15 : 0) full() opening(name, team);
        if ($z < f + bump) for (x = [-5.5, 5.5]) translate([x, 0]) square([1.2, 10], center = true); // pads that stop rattles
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
  g = side[fit]; ow = open_w(name, team); plate = plate(name, team); reach = g + (ow < 52 ? tab_short : tabs[broad(name, team)]); band = min(band_most, plate - reach); h = zoom * (cut ? 5.4 : open_height / 2 - 2.6); molded = pattern_on && !printed;
  module body() offset(r = -g) full() opening(name, team);
  module reach_out(d) { body(); intersection() { stretch(d) body(); square([400, 2 * h], center = true); } }
  stack(concat([0, 0.2], ramp(band, band + reach), [band + reach, plate], molded ? [plate - mold] : [])) {
    if ($z < 0.2) offset(r = -0.2) reach_out(reach);
    else if ($z < band) reach_out(reach);
    else if ($z < band + reach) reach_out(band + reach - $z);
    else if (molded && $z > plate - mold) difference() { body(); full() pattern_cut(name, team); }
    else body();
  }
}
module outlines(name, team) if (layered) translate([0, 0, plate(name, team)]) linear_extrude(edge_layer) full() { under_art(name, team); if (printed) pattern_cut(name, team); ink_art(name, team); }
module letters(name, team) { z = plate(name, team) + (layered ? edge_layer : 0); h = layered ? over : raise; translate([0, 0, z])
  if (style == "Chiseled" && !test) { linear_extrude(h - 0.4) full() ink_art(name, team); translate([0, 0, h - 0.4]) linear_extrude(0.2) offset(r = 0.18) offset(r = -0.48) full() ink_art(name, team); translate([0, 0, h - 0.2]) linear_extrude(0.2) offset(r = 0.18) offset(r = -0.78) full() ink_art(name, team); }
  else linear_extrude(h) full() ink_art(name, team); }

module backer(name, team) { sp = spots(name, team); r = md / 2 + 2.4; h = skin + recess;
  stack(concat(ramp(0, 0.4), [skin], ramp(h - 0.4, h))) difference() {
    offset(r = $z < 0.4 ? $z - 0.4 : $z > h - 0.4 ? h - 0.4 - $z : 0) hull() for (s = [-1, 1]) translate([test ? 0 : s * sp / 2, 0]) circle(r);
    if ($z > skin) for (s = test ? [0] : [-1, 1]) translate([s * sp / 2, 0]) pocket();
  }
}

// ---------- plates ----------
tags = [for (p = people) [cased(p[0]), cased(p[1])]];
fw = cut ? max([for (t = tags) open_w(t[0], t[1]) + 5]) : W * zoom;
fh = zoom * (cut ? dims[5] + 9 : H);
cols = max(1, floor((bed + gap) / (fw + gap)));
bw = test ? md + 4.8 : max([for (t = tags) spots(t[0], t[1])]) + md + 4.8;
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
  color(edge_color) grid(n, cols, fw, fh, ftop) outlines(tags[$t][0], tags[$t][1]);
  color(letter_color) grid(n, cols, fw, fh, ftop) letters(tags[$t][0], tags[$t][1]);
}

module mw_plate_1() { if (What_to_print != "Name faces only") frames_plate(); else faces_plate(); }
module mw_plate_2() { if (What_to_print == "Whole tags" || test) faces_plate(); }
// The picture in the customizer: the first tag, finished, with its face lifted out above it.
module mw_assembly_view() {
  t = tags[0];
  color(frame_color) frame(t[0], t[1]);
  translate([0, 0, floor_z]) { color(face_color) face_plate(t[0], t[1]); color(edge_color) outlines(t[0], t[1]); color(letter_color) letters(t[0], t[1]); }
}
/*PREVIEW*/
