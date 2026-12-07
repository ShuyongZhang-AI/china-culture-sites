// Run with node tests/grotto-data.cjs. No dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const {CATS,SITES} = vm.runInNewContext(html.slice(html.indexOf('const CATS ='),html.indexOf('const SUPPLEMENTAL_WRITINGS ='))+';({CATS,SITES})');
const photos = vm.runInNewContext(html.slice(html.indexOf('const PHOTOS ='),html.indexOf('/* ==PHOTOS-END== */'))+';PHOTOS');
const sites = SITES.filter(s => s.cat === 'grotto');
assert.equal(CATS.grotto.label, '洞窟·摩崖');
assert.equal(CATS.grotto.color, '#bd7725');
assert.equal(new Set(Object.values(CATS).map(c=>c.color)).size,Object.keys(CATS).length);
assert.equal(sites.length, 40);
for (const id of ['gs-yulinku','henan-gongxian-grotto','shanxi-longshan-grotto','shandong-tuoshan-grotto','gs-mogao','sx-yungang','hn-longmen','cq-dazu-baoding','nx-xumi','sc-anyue','yn-shibaoshan','sc-qianfoya','cq-laitan','sc-huangzesi','qh-wencheng','xj-baiyanggou','xj-qigexing','cq-tongnan-dafo','nm-gaxian','jiangsu-qixia-qianfo','zhejiang-feilaifeng','shandong-shentong-qianfo','shandong-taishan-jingshiyu']) {
  assert.equal(SITES.filter(s=>s.id===id).length,1,id);
  assert.equal(SITES.find(s=>s.id===id).cat,'grotto',id);
}
for (const s of sites) {
  assert(s.desc.length && s.hl.length && Number.isFinite(s.lat) && Number.isFinite(s.lng),s.id);
  assert(s.address.includes('近似'),s.id);
  assert(photos[s.id]?.length,s.id);
  for (const p of photos[s.id]) {
    assert(p.src.startsWith('images/') && fs.existsSync(p.src),s.id);
    if (p.src.includes('clipart')) assert(p.cap.includes('非实景') && p.credit.includes('AI生成'),s.id);
    else assert(p.source?.startsWith('https://commons.wikimedia.org/wiki/File:') && p.license?.startsWith('https://creativecommons.org/') && p.credit && p.cap.includes('缩图'),s.id);
  }
}
assert(html.includes("grotto: '洞窟摩崖'"));
assert(html.includes('.tag.grotto'));
assert(fs.readFileSync('terrain.js','utf8').includes("'grotto','#bd7725'"));
for (const id of ['henan-gongxian-grotto','shanxi-longshan-grotto','shandong-tuoshan-grotto','gs-yulinku']) assert(SITES.find(s=>s.id===id).desc.join('').includes('资料：'),id);
const near=(id,lat,lng)=>{let s=SITES.find(s=>s.id===id);assert(Math.abs(s.lat-lat)<0.02 && Math.abs(s.lng-lng)<0.02,id)};
assert(SITES.find(s=>s.id==='sc-qianfoya').name.includes('千佛崖风景区'));
assert.equal(SITES.filter(s=>s.id==='sc-qianfoya').length,1);
assert.equal(SITES.find(s=>s.id==='js-qixiasi').cat,'temple');
assert.equal(SITES.find(s=>s.id==='hangzhou-lingyinsi').cat,'temple');
assert.equal(SITES.find(s=>s.id==='sd-taishan').cat,'culture');
near('cq-laitan',30.17744611,106.49094389); near('xj-baiyanggou',43.01544,92.98166); near('nm-gaxian',50.63088,123.60421); near('sc-huangzesi',32.44111,105.81111);
near('nx-xumi',36.27417,105.98361); near('sx-binxian-dafosi',35.0734611,107.9923111); near('sc-anyue',29.926055,105.62103889); near('yn-shibaoshan',26.360083,99.836417);
console.log(`OK: ${sites.length} grotto/rock-carving sites; unique category, local images, sources and approximate coordinates`);
