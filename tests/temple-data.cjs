// Dependency-free structural regression test for the single-file map.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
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
    assert(photo.src.startsWith('images/') && fs.existsSync(photo.src), id);
    assert(photo.credit, id);
    if (photo.src.includes('clipart')) assert(photo.cap.includes('示意') && photo.cap.includes('非实景'), id);
    else assert(photo.source?.startsWith('https://commons.wikimedia.org/wiki/File:') && photo.license, id);
  }
}
for (const id of ['gx-nanning-guanyin', 'hainan-dingan-yuchan', 'hainan-wanning-chaoyin']) {
  const site = data.SITES.find(s => s.id === id);
  assert(site && site.cat === 'temple' && site.desc.join('').includes('资料：'), id);
}
for (const id of ['hainan-dingan-yuchan', 'hainan-wanning-chaoyin']) {
  const site = data.SITES.find(s => s.id === id);
  assert(site.address.includes('景区范围参考点') && site.desc.join('').includes('非'), id);
}
assert.deepEqual([data.SITES.find(s=>s.id==='sh-longhua').lat, data.SITES.find(s=>s.id==='sh-longhua').lng], [31.174222, 121.451971]);
for (const [id, hash] of [['hainan-haikou-tianhou','7f516028e88ca98de6e8ae5405425e3d28612030'], ['hk-polin','27005bd5370d763ee3045fb8ea51dffb9a5a2deb']]) {
  const photo = photos[id][0];
  assert(photo.credit && photo.source && photo.license);
  assert.equal(crypto.createHash('sha1').update(fs.readFileSync(photo.src)).digest('hex'), hash, id);
}
assert(photos['gx-nanning-guanyin'][0].cap.includes('非实景'));
assert.equal(data.SITES.find(s => s.id === 'hainan-nanshan').cat, 'culture');
assert.notEqual(data.SITES.find(s => s.id === 'hainan-nanshan').lat, data.SITES.find(s => s.id === 'hainan-sanya-nanshansi').lat);
for (const id of ['xj-aitigaer','qh-dongguan','yn-cizhong','gs-mogao']) assert.notEqual(data.SITES.find(s=>s.id===id).cat, 'temple', id);
assert(html.includes("temple: '寺观'"));
assert(html.includes('.tag.temple'));

for (const [id, prov, lat, lng] of [
  ['ln-shenyang-cien','liaoning',41.785838,123.467599],
  ['nx-yinchuan-haibao','ningxia',38.491448,106.281611],
  ['hun-nanyue-zhusheng','hunan',27.242764,112.737556],
  ['tw-tainan-kaiyuan','taiwan',23.01187,120.22282],
]) {
  const site = data.SITES.find(s => s.id === id);
  assert(site && site.prov === prov && site.cat === 'temple' && site.address.includes('近似'), id);
  assert.deepEqual([site.lat, site.lng], [lat, lng], id);
  assert(site.desc.join('').includes('资料：'), id);
  const photo = photos[id][0];
  assert(photo.src.startsWith('images/photos/') && photo.source.includes('commons.wikimedia.org/wiki/File:') && photo.credit && photo.license, id);
  assert.equal(fs.readFileSync(photo.src).subarray(0,3).toString('hex'), 'ffd8ff', id);
}
for (const [id, hash] of [
  ['nx-yinchuan-haibao','b4cd97d83008a7089b898758c05159bdf42395ae'],
  ['hun-nanyue-zhusheng','12156601a641df90be6cc50f688f2be17fde53bd'],
  ['tw-tainan-kaiyuan','7500e17586f35582a3b0ca758103562f36d50aae'],
]) assert.equal(crypto.createHash('sha1').update(fs.readFileSync(photos[id][0].src)).digest('hex'), hash, id);
assert(photos['ln-shenyang-cien'][0].cap.includes('缩图'));
assert(photos['sh-longhua'][0].src.startsWith('images/photos/') && photos['sh-longhua'][0].cap.includes('缩图'));
assert(photos['ah-huachengsi'][0].cap.includes('非实景'));
// All site photos, artwork and custom illustrations must be local and exist.
function localImage(id, src) {
  if (!src) return;
  assert(!/^(?:https?:)?\/\//i.test(src), `${id}: external image ${src}`);
  if (!src.startsWith('data:')) assert(fs.existsSync(src), `${id}: missing ${src}`);
}
for (const site of data.SITES) {
  localImage(site.id, site.img);
  for (const work of site.works || []) localImage(site.id, work.src);
}
for (const [id, list] of Object.entries(photos)) for (const photo of list) localImage(id, photo.src);
console.log(`OK: ${data.SITES.length} sites, ${data.SITES.filter(s=>s.cat==='temple').length} temples, 34 individual regions`);
