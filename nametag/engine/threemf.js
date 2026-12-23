// Writes a Bambu Studio project: plates laid out, colors assigned, settings filled in. Also plain STL.
import { zip } from './zip.js';
import { purge } from './catalog.js';
import { TOWER } from './plan.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const APP = 'BambuStudio-02.09.02.60';
const uuid = (a, b) => `${a.toString(16).padStart(8, '0')}-${b.toString(16).padStart(4, '0')}-4e54-8a47-6e616d657461`;
const num = v => String(+v.toFixed(4));

function meshXml(id, p, u) {
  const v = [], t = [];
  for (let i = 0; i < p.pos.length; i += 3) v.push(`     <vertex x="${num(p.pos[i])}" y="${num(p.pos[i + 1])}" z="${num(p.pos[i + 2])}"/>`);
  for (let i = 0; i < p.tri.length; i += 3) t.push(`     <triangle v1="${p.tri[i]}" v2="${p.tri[i + 1]}" v3="${p.tri[i + 2]}"/>`);
  return `  <object id="${id}" p:UUID="${u}" type="model">\n   <mesh>\n    <vertices>\n${v.join('\n')}\n    </vertices>\n    <triangles>\n${t.join('\n')}\n    </triangles>\n   </mesh>\n  </object>\n`;
}

// Settings we change on top of Bambu's own "0.20mm Standard".
function tune(plan) {
  return { wall_generator: 'arachne', brim_type: 'no_brim', enable_prime_tower: plan.tower ? '1' : '0', print_sequence: plan.oneByOne ? 'by object' : 'by layer' };
}

function projectSettings(tpl, printer, plan) {
  const s = JSON.parse(JSON.stringify(tpl)), n = plan.slots.length, per = printer.per;
  for (const k of printer.fk) { const one = s[k]; if (Array.isArray(one)) s[k] = Array.from({ length: n }, () => one).flat(); }
  const map = plan.map;
  s.filament_colour = plan.slots.map(f => f.hex + 'FF'); s.default_filament_colour = plan.slots.map(() => '');
  s.filament_settings_id = plan.slots.map(() => tpl.filament_settings_id[0]); s.filament_ids = plan.slots.map(() => tpl.filament_ids[0]);
  s.filament_self_index = Array.from({ length: n * per }, (_, i) => String(Math.floor(i / per) + 1));
  s.filament_map = map.map(String); s.filament_map_mode = plan.dual ? 'Manual' : 'Auto For Flush';
  s.filament_nozzle_map = map.map(m => String(m - 1)); s.filament_volume_map = plan.slots.map(() => '0'); s.filament_map_2 = map.map(m => String(printer.std[m - 1]));
  // Purge volumes. Bambu Studio can recalculate these with one click ("Flushing volumes").
  const m = []; for (let e = 0; e < printer.ne; e++) for (const a of plan.slots) for (const b of plan.slots) m.push(a === b ? '0' : String(purge(a.hex, b.hex)));
  s.flush_volumes_matrix = m; s.flush_volumes_vector = plan.slots.flatMap(() => ['140', '140']);
  const t = tune(plan); Object.assign(s, t);
  s.different_settings_to_system = [Object.keys(t).filter(k => tpl[k] !== t[k]).sort().join(';'), ...plan.slots.map(() => ''), ''];
  s.inherits_group = ['', ...plan.slots.map(() => ''), ''];
  s.curr_bed_type = 'Textured PEI Plate'; s.wipe_tower_x = plan.plates.map(() => String(printer.bed[0] / 2 - 18)); s.wipe_tower_y = plan.plates.map(() => String(printer.bed[1] - 6 - TOWER));
  if (printer.dual) s.extruder_nozzle_stats = ['Standard#1', 'Standard#1']; // left empty, Bambu Studio refuses to slice
  s.filament_mixed_components = plan.slots.map(() => '');
  return s;
}

// petg = the settings that differ from PLA on this printer, or nothing.
export async function makeProject(plan, pla, { title = 'CrewTag', petg } = {}) {
  const tpl = petg ? { ...pla, ...petg } : pla;
  const printer = plan.printer, [bw, bd] = printer.bed, files = [], map = plan.map.join(' ');
  const n = plan.plates.length, r = Math.sqrt(n), cols = r > Math.round(r) ? Math.round(r) + 1 : Math.round(r);
  const objs = [], items = [], cfg = [], plateXml = [], rels = []; let id = 0, ident = 100;
  plan.plates.forEach((pl, pi) => {
    const ox = (pi % cols) * bw * 1.2, oy = -Math.floor(pi / cols) * bd * 1.2, inst = [];
    pl.items.forEach(o => {
      const k = rels.length + 1, partIds = []; let xml = '';
      o.parts.forEach((p, i) => { id++; partIds.push(id); xml += meshXml(id, p, uuid(id, i)); });
      files.push([`3D/Objects/object_${k}.model`, `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n${xml} </resources>\n <build/>\n</model>\n`]);
      rels.push(` <Relationship Target="/3D/Objects/object_${k}.model" Id="rel-${k}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>`);
      id++; const oid = id, main = o.parts.reduce((a, b) => (b.vol > a.vol ? b : a)).slot, faces = o.parts.reduce((a, p) => a + p.tri.length / 3, 0);
      objs.push(`  <object id="${oid}" p:UUID="${uuid(oid, 1)}" type="model">\n   <components>\n${partIds.map((q, i) => `    <component p:path="/3D/Objects/object_${k}.model" objectid="${q}" p:UUID="${uuid(q, 2 + i)}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`).join('\n')}\n   </components>\n  </object>`);
      items.push(`  <item objectid="${oid}" p:UUID="${uuid(oid, 9)}" transform="1 0 0 0 1 0 0 0 1 ${num(ox + o.x)} ${num(oy + o.y)} 0" printable="1"/>`);
      cfg.push(`  <object id="${oid}">\n    <metadata key="name" value="${esc(o.name)}"/>\n    <metadata key="extruder" value="${main}"/>\n    <metadata face_count="${faces}"/>\n${o.parts.map((p, i) => `    <part id="${partIds[i]}" subtype="normal_part">\n      <metadata key="name" value="${esc(p.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n      <metadata key="extruder" value="${p.slot}"/>\n      <mesh_stat face_count="${p.tri.length / 3}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>`).join('\n')}\n  </object>`);
      inst.push(`    <model_instance>\n      <metadata key="object_id" value="${oid}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${ident++}"/>\n    </model_instance>`);
    });
    const N = pi + 1;
    plateXml.push(`  <plate>\n    <metadata key="plater_id" value="${N}"/>\n    <metadata key="plater_name" value="${esc(pl.name)}"/>\n    <metadata key="locked" value="false"/>\n    <metadata key="filament_map_mode" value="${plan.dual ? 'Manual' : 'Auto For Flush'}"/>\n    <metadata key="filament_maps" value="${map}"/>\n    <metadata key="filament_volume_maps" value="${plan.slots.map(() => 0).join(' ')}"/>\n    <metadata key="gcode_file" value=""/>\n    <metadata key="print_sequence" value="${pl.byObject ? 'by object' : 'by layer'}"/>\n${inst.join('\n')}\n  </plate>`);
  });
  const day = new Date().toISOString().slice(0, 10), meta = (k, v) => ` <metadata name="${k}">${esc(v)}</metadata>\n`;
  const main = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n${meta('Application', APP)}${meta('BambuStudio:3mfVersion', '1')}${meta('CreationDate', day)}${meta('ModificationDate', day)}${meta('Title', title)} <resources>\n${objs.join('\n')}\n </resources>\n <build p:UUID="${uuid(1, 99)}">\n${items.join('\n')}\n </build>\n</model>\n`;
  const pauses = plan.plates.map((p, i) => [i + 1, p.pauses]).filter(p => p[1].length);
  const head = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const list = [
    ['[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>`],
    ['3D/3dmodel.model', main],
    ['3D/_rels/3dmodel.model.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${rels.join('\n')}\n</Relationships>`],
    ...files,
    ['Metadata/model_settings.config', `${head}<config>\n${cfg.join('\n')}\n${plateXml.join('\n')}\n  <assemble>\n  </assemble>\n</config>\n`],
    ['Metadata/project_settings.config', JSON.stringify(projectSettings(tpl, printer, plan), null, 1)],
    ['Metadata/slice_info.config', `${head}<config>\n  <header>\n    <header_item key="X-BBL-Client-Type" value="slicer"/>\n    <header_item key="X-BBL-Client-Version" value="02.09.02.60"/>\n  </header>\n</config>\n`],
  ];
  if (pauses.length) list.push(['Metadata/custom_gcode_per_layer.xml', `${head}<custom_gcodes_per_layer>\n${pauses.map(([i, ps]) => `<plate>\n<plate_info id="${i}"/>\n${ps.map(p => `<layer top_z="${p.z}" type="1" extruder="1" color="" extra="" gcode="M400 U1"/>`).join('\n')}\n<mode value="${plan.slots.length > 1 ? 'MultiAsSingle' : 'SingleExtruder'}"/>\n</plate>`).join('\n')}\n</custom_gcodes_per_layer>\n`]);
  return zip(list);
}

export function stl(parts) {
  const n = parts.reduce((a, p) => a + p.tri.length / 3, 0), b = new ArrayBuffer(84 + n * 50), v = new DataView(b); v.setUint32(80, n, true);
  let o = 84;
  for (const { pos, tri } of parts) for (let i = 0; i < tri.length; i += 3) {
    const q = [0, 1, 2].map(k => [0, 1, 2].map(j => pos[tri[i + k] * 3 + j])), a = q[1].map((x, j) => x - q[0][j]), c = q[2].map((x, j) => x - q[0][j]);
    const m = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], L = Math.hypot(...m) || 1;
    for (const x of [...m.map(x => x / L), ...q[0], ...q[1], ...q[2]]) { v.setFloat32(o, x, true); o += 4; } o += 2;
  }
  return new Uint8Array(b);
}

const safe = s => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'tag';
export async function makeStlZip(plan, readme) {
  const files = [['READ ME.txt', readme]], seen = new Map();
  const uniq = n => { const c = (seen.get(n) || 0) + 1; seen.set(n, c); return c > 1 ? `${n}-${c}` : n; };
  for (const pl of plan.plates) for (const o of pl.items) {
    const base = uniq(safe(o.name));
    if (o.parts.length === 1) files.push([`${safe(pl.name)}/${base}.stl`, stl(o.parts)]);
    else for (const p of o.parts) files.push([`${safe(pl.name)}/${base}/${p.name}-${safe(plan.slots[p.slot - 1].label)}.stl`, stl([p])]);
  }
  return zip(files);
}
