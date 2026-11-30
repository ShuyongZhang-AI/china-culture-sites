// Dependency-free structural regression test for the single-file map.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const data = vm.runInNewContext(html.slice(html.indexOf('const CATS ='), html.indexOf('const SUPPLEMENTAL_WRITINGS =')) + ';({ CATS, SITES, PROV_ORDER, REGIONS })');
assert.equal(data.CATS.temple.label, '寺庙·道观');
assert.equal(new Set(Object.values(data.CATS).map(c => c.color)).size, Object.keys(data.CATS).length);
assert.equal(new Set(data.SITES.map(s => s.id)).size, data.SITES.length);
assert.equal(data.PROV_ORDER.length, 34);
for (const p of data.PROV_ORDER) assert.deepEqual(Array.from(data.REGIONS[p].provs), [p]);
for (const s of data.SITES) { assert(data.CATS[s.cat], s.id); assert(data.REGIONS[s.prov], s.id); }
for (const id of ['fengguosi-yixian','damingsi','gs-kumarajiva','jl-banruosi','ah-huachengsi','hn-lushansi','gz-hongfusi','nx-gaomiao','gd-nanhuasi','fj-yongquan','sx-daxingshan','js-qixiasi','hk-polin','sh-longhua']) {
  const site = data.SITES.find(s => s.id === id);
  assert(site && site.cat === 'temple', id);
  assert(site.desc.length && site.lat && site.lng, id);
}
const added = ['gx-guiping-longhua','gx-guiping-xishian','gx-guigang-nanshansi','hainan-sanya-nanshansi','hainan-haikou-tianhou'];
const photos = vm.runInNewContext(html.slice(html.indexOf('const PHOTOS ='), html.indexOf('/* ==PHOTOS-END== */')) + ';PHOTOS');
for (const id of added) {
  const site = data.SITES.find(s => s.id === id);
  assert(site && site.cat === 'temple' && site.address.includes('近似'), id);
  assert(site.desc.join('').includes('资料：'), id);
  assert(photos[id]?.length, id);
  for (const photo of photos[id]) {
    assert(photo.credit && photo.source?.startsWith('https://commons.wikimedia.org/wiki/File:') && photo.license?.startsWith('https://creativecommons.org/licenses/'), id);
    assert(photo.src.startsWith('https://upload.wikimedia.org/'), id);
  }
}
assert.equal(data.SITES.find(s => s.id === 'hainan-nanshan').cat, 'culture');
assert.notEqual(data.SITES.find(s => s.id === 'hainan-nanshan').lat, data.SITES.find(s => s.id === 'hainan-sanya-nanshansi').lat);
for (const id of ['xj-aitigaer','qh-dongguan','yn-cizhong','gs-mogao']) assert.notEqual(data.SITES.find(s=>s.id===id).cat, 'temple', id);
assert(html.includes("temple: '寺观'"));
assert(html.includes('.tag.temple'));
console.log(`OK: ${data.SITES.length} sites, ${data.SITES.filter(s=>s.cat==='temple').length} temples, 34 individual regions`);
