// Node-only integration test of the terrain controller. Map rendering/network require browser testing.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const sites = [
  {id:'cn', name:'沈阳慈恩寺', prov:'liaoning', cat:'temple', lat:41.785838, lng:123.467599},
  {id:'tw', name:'台南开元寺', prov:'taiwan', cat:'temple', lat:23.01187, lng:120.22282},
];
const elements = Object.fromEntries(['map','terrainMap','terrainNote','mode2d','mode3d'].map(id=>[id,{style:{},setAttribute(k,v){this[k]=v;}}]));
let instance, selected;
class TerrainMap {
  constructor(options) { this.options=options; this.center={lng:options.center[0],lat:options.center[1]}; this.zoom=options.zoom; this.events={}; this.source={setData:d=>this.data=d}; instance=this; }
  on(event,layer,fn) { this.events[event]=typeof layer==='function'?layer:fn; }
  getSource() { return this.source; }
  getCanvas() { return {style:{}}; }
  resize() {} remove() {}
  jumpTo(o) { this.center={lng:o.center[0],lat:o.center[1]}; this.zoom=o.zoom; }
  flyTo(o) { this.jumpTo(o); }
  getCenter() { return this.center; } getZoom() { return this.zoom; }
  setZoom(z) { this.zoom=z; }
}
class LatLng { constructor(lat,lng) { this.lat=lat;this.lng=lng; } }
const map={center:new LatLng(41.785838,123.467599),zoom:10,getCenter(){return this.center},getZoom(){return this.zoom},setCenter(c){this.center=c},setZoom(z){this.zoom=z}};
const ctx={console,document:{getElementById:id=>elements[id]},maplibregl:{Map:TerrainMap},TMap:{LatLng},map,viewMode:'2d',regionKey:'liaoning',selectedId:null,visibleSites:()=>sites,updateHeader(){},rebuildMarkers(){ctx.updateTerrainSites()},rebuildLabels(){},onZoomChange(){},selectSite(id){selected=id}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('terrain.js','utf8'),ctx);
ctx.switchMapMode('3d'); instance.events.load();
assert.equal(ctx.viewMode,'3d');
assert.equal(instance.data.features.length,2);
assert.equal(instance.options.style.terrain.source,'elevation');
assert.equal(instance.options.style.sources.elevation.encoding,'terrarium');
const cn=instance.data.features.find(f=>f.properties.id==='cn');
assert(Math.abs(cn.geometry.coordinates[0]-123.461531)<0.00001);
assert(Math.abs(cn.geometry.coordinates[1]-41.783467)<0.00001);
assert.deepEqual(Array.from(instance.data.features.find(f=>f.properties.id==='tw').geometry.coordinates),[120.22282,23.01187]);
instance.events.click({features:[cn]}); assert.equal(selected,'cn');
ctx.selectedId='cn'; ctx.updateTerrainSites(); assert(instance.data.features[0].properties.selected);
ctx.terrainFlyTo(sites[0],13); ctx.switchMapMode('2d');
assert.equal(ctx.viewMode,'2d'); assert(Math.abs(map.center.lng-sites[0].lng)<0.00001); assert.equal(map.zoom,13);
ctx.switchMapMode('3d'); instance.events.error({error:'test fixture'});
assert(elements.terrainNote.textContent.includes('加载失败'));
ctx.switchMapMode('2d'); assert(elements.terrainNote.hidden);
assert(fs.readFileSync('index.html','utf8').includes("document.getElementById(viewMode === '3d' ? 'terrainMap' : 'map')"));
console.log('OK: terrain controller, markers, coordinate conversion, switching and errors (mock map)');
