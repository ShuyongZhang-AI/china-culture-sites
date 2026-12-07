/* 3D terrain is deliberately separate from Tencent's flat/3D-building view.
 * MapLibre uses WGS84; project site coordinates are predominantly GCJ-02.
 * Existing coordinates have mixed provenance, so conversion is approximate. */
let terrainMap = null;
let terrainReady = false;
let terrainError = false;

function gcjOffset(lat, lng) {
  if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return [0, 0];
  const x = lng - 105, y = lat - 35, pi = Math.PI;
  let a = -100 + 2*x + 3*y + .2*y*y + .1*x*y + .2*Math.sqrt(Math.abs(x));
  a += (20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3 + (20*Math.sin(y*pi)+40*Math.sin(y*pi/3))*2/3 + (160*Math.sin(y*pi/12)+320*Math.sin(y*pi/30))*2/3;
  let b = 300 + x + 2*y + .1*x*x + .1*x*y + .1*Math.sqrt(Math.abs(x));
  b += (20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3 + (20*Math.sin(x*pi)+40*Math.sin(x*pi/3))*2/3 + (150*Math.sin(x*pi/12)+300*Math.sin(x*pi/30))*2/3;
  const rad = lat*pi/180, ee = .00669342162296594323, axis = 6378245;
  const magic = 1-ee*Math.sin(rad)**2, root = Math.sqrt(magic);
  return [a*180/((axis*(1-ee))/(magic*root)*pi), b*180/(axis/root*Math.cos(rad)*pi)];
}
function gcjToWgs(lat, lng) {
  let a = lat, b = lng;
  for (let i = 0; i < 5; i++) {
    const d = gcjOffset(a, b); a = lat-d[0]; b = lng-d[1];
  }
  return [b, a];
}
function wgsToGcj(lat, lng) {
  const d = gcjOffset(lat, lng); return [lat+d[0], lng+d[1]];
}
function noOffsetProvince(prov) { return ['taiwan','hongkong','macau'].includes(prov); }
function siteWgs(s) { return noOffsetProvince(s.prov) ? [s.lng, s.lat] : gcjToWgs(s.lat, s.lng); }
function centerWgs(lat, lng) { return noOffsetProvince(regionKey) ? [lng, lat] : gcjToWgs(lat, lng); }
function centerGcj(lat, lng) { return noOffsetProvince(regionKey) ? [lat, lng] : wgsToGcj(lat, lng); }
function coordinate(point, key) {
  const getter = key === 'lat' ? 'getLat' : 'getLng';
  return typeof point[getter] === 'function' ? point[getter]() : point[key];
}
function terrainMessage(error) {
  const el = document.getElementById('terrainNote');
  if (viewMode !== '3d') { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = error
    ? '3D地图数据加载失败或不完整，请检查网络；可切回二维地图。'
    : '3D地形使用在线底图与高程数据。标点为近似位置，不用于导航。';
}
function updateTerrainSites() {
  if (!terrainMap || !terrainReady) return;
  const source = terrainMap.getSource('cultural-sites');
  if (!source) return;
  source.setData({type:'FeatureCollection',features:visibleSites().map(function(s) {
    return {type:'Feature',geometry:{type:'Point',coordinates:siteWgs(s)},
      properties:{id:s.id,name:s.name,category:s.cat,selected:s.id === selectedId}};
  })});
}
function createTerrainMap(center, zoom) {
  terrainReady = false;
  terrainError = false;
  const instance = new maplibregl.Map({
    container:'terrainMap', center:center, zoom:zoom, pitch:55, maxPitch:75,
    maxZoom:19, renderWorldCopies:false,
    style:{version:8,
      sources:{
        osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,maxzoom:19,
          attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>'},
        elevation:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          tileSize:256,maxzoom:15,encoding:'terrarium',
          attribution:'<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">地形：Mapzen / Tilezen、NASA SRTM、USGS、NOAA 等</a>'},
        'cultural-sites':{type:'geojson',data:{type:'FeatureCollection',features:[]}}
      },
      layers:[
        {id:'basemap',type:'raster',source:'osm'},
        {id:'shading',type:'hillshade',source:'elevation',paint:{'hillshade-shadow-color':'#596253'}},
        {id:'sites',type:'circle',source:'cultural-sites',paint:{
          'circle-color':['match',['get','category'],'memorial','#a93526','tomb','#3f5d4e','culture','#2f6d8c','temple','#8854a3','grotto','#bd7725','#555555'],
          'circle-radius':['case',['get','selected'],10,7],
          'circle-stroke-color':'#ffffff','circle-stroke-width':2,'circle-opacity':0.95
        }}
      ],terrain:{source:'elevation',exaggeration:1},sky:{}
    }
  });
  instance.on('load', function() {
    if (terrainMap !== instance) return;
    terrainReady = true;
    updateTerrainSites();
  });
  instance.on('error', function(e) {
    if (terrainMap !== instance) return;
    console.warn('3D map resource error', e.error || e);
    terrainError = true; terrainMessage(true);
  });
  instance.on('zoomend', function(){ if (viewMode === '3d') onZoomChange(); });
  instance.on('click','sites',function(e) {
    const feature = e.features && e.features[0];
    if (feature && feature.properties && feature.properties.id) selectSite(feature.properties.id, false);
  });
  instance.on('mouseenter','sites',function(){ instance.getCanvas().style.cursor='pointer'; });
  instance.on('mouseleave','sites',function(){ instance.getCanvas().style.cursor=''; });
  return instance;
}
function switchMapMode(mode) {
  if (mode === viewMode || (mode !== '2d' && mode !== '3d')) return;
  const two = document.getElementById('map'), three = document.getElementById('terrainMap');
  if (mode === '3d') {
    try {
      if (typeof maplibregl === 'undefined') throw new Error('MapLibre unavailable');
      const c = map.getCenter();
      const center = centerWgs(coordinate(c,'lat'),coordinate(c,'lng'));
      const zoom = map.getZoom();
      three.style.display='block'; two.style.display='none';
      if (!terrainMap) terrainMap = createTerrainMap(center, zoom);
      else { terrainMap.resize(); terrainMap.jumpTo({center:center,zoom:zoom,pitch:55}); }
      viewMode='3d'; terrainMap.resize(); updateTerrainSites();
    } catch (err) {
      console.error('3D terrain initialization failed',err);
      if (terrainMap) { terrainMap.remove(); terrainMap=null; terrainReady=false; }
      three.style.display='none'; two.style.display='block';
      const note=document.getElementById('terrainNote'); note.hidden=false;
      note.textContent='无法启动3D地形（需支持 WebGL 的浏览器），已保留二维地图。';
      return;
    }
  } else {
    const c=terrainMap.getCenter(), gcj=centerGcj(c.lat,c.lng), zoom=terrainMap.getZoom();
    two.style.display='block'; three.style.display='none'; viewMode='2d';
    map.setCenter(new TMap.LatLng(gcj[0],gcj[1])); map.setZoom(zoom);
  }
  document.getElementById('mode2d').setAttribute('aria-pressed',String(viewMode==='2d'));
  document.getElementById('mode3d').setAttribute('aria-pressed',String(viewMode==='3d'));
  terrainMessage(terrainError); updateHeader(); rebuildMarkers(); rebuildLabels();
}
function terrainZoom() { return terrainMap ? terrainMap.getZoom() : 4.5; }
function terrainChangeZoom(delta) { if (terrainMap) terrainMap.setZoom(terrainMap.getZoom()+delta); }
function terrainFit(lat,lng,zoom) { if (terrainMap) terrainMap.jumpTo({center:centerWgs(lat,lng),zoom:zoom,pitch:55}); }
function terrainFlyTo(site,zoom) { if (terrainMap) terrainMap.flyTo({center:siteWgs(site),zoom:zoom,pitch:55}); }
