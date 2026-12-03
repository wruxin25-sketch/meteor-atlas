const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const d3 = require('../vendor/d3.min.js');
const input = process.argv[2];
if (!input) throw new Error('Usage: node tools/prepare-data.cjs <NASA CSV> [Natural Earth land GeoJSON]');
const raw = fs.readFileSync(input);
const rows = d3.csvParse(raw.toString('utf8'));
const audit = {sourceRows:rows.length, invalidCoordinates:0, zeroCoordinates:0, invalidYear:0, invalidNameType:0, invalidStatus:0, duplicateIds:0, missingMass:0};
const records=[], rejected=[], ids=new Set();
for (const r of rows) {
  const lat=r.reclat.trim()===''?NaN:Number(r.reclat), lon=r.reclong.trim()===''?NaN:Number(r.reclong), year=Number(r.year);
  let reason='';
  if(r.nametype!=='Valid') reason='invalidNameType';
  else if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)reason='invalidCoordinates';
  else if(lat===0&&lon===0)reason='zeroCoordinates';
  else if(!Number.isInteger(year)||year<1||year>2026)reason='invalidYear';
  else if(!['Fell','Found'].includes(r.fall))reason='invalidStatus';
  else if(ids.has(r.id))reason='duplicateIds';
  if(reason){audit[reason]++;rejected.push({id:r.id,name:r.name,reason,year:r.year,lat:r.reclat,lon:r.reclong});continue;}
  ids.add(r.id);
  const mass=r['mass (g)'].trim()!==''&&Number.isFinite(Number(r['mass (g)']))&&Number(r['mass (g)'])>0?Number(r['mass (g)']):null;
  if(mass===null)audit.missingMass++;
  const c=r.recclass, group=/^(Pallasite|Mesosiderite)/i.test(c)?'stony-iron':/^Iron/i.test(c)?'iron':/^(Stone|[HLECRSOBK][A-Za-z0-9-]*|Acapulcoite|Angrite|Aubrite|Brachinite|Diogenite|Eucrite|Howardite|Lodranite|Lunar|Martian|Ureilite|Winonaite)/i.test(c)?'stone':'other';
  records.push([r.id,r.name,c,mass,r.fall==='Fell'?1:0,year,lat,lon,group]);
}
records.sort((a,b)=>a[5]-b[5]||Number(a[0])-Number(b[0]));
const meta={title:'NASA Meteorite Landings / Meteoritical Society',source:'https://data.nasa.gov/dataset/meteorite-landings-api',download:'https://data.nasa.gov/docs/legacy/meteorite_landings/Meteorite_Landings.csv',accessed:'2026-12-03',sha256:crypto.createHash('sha256').update(raw).digest('hex'),fields:['id','name','class','mass_g','observed_fall','year','latitude','longitude','group'],count:records.length,minYear:Math.min(...records.map(r=>r[5])),maxYear:Math.max(...records.map(r=>r[5])),fell:records.filter(r=>r[4]).length,audit};
const out=path.resolve(__dirname,'../data');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'meteorites.js'),'window.METEORITES='+JSON.stringify({meta,records})+';');
fs.writeFileSync(path.join(out,'metadata.json'),JSON.stringify(meta,null,2));
fs.writeFileSync(path.join(out,'excluded-records.csv'),d3.csvFormat(rejected));
if(process.argv[3]){
 const land=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
 // D3's spherical polygon convention expects clockwise exterior rings.
 for(const feature of land.features){const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;for(const polygon of polygons){if(d3.geoArea({type:'Polygon',coordinates:[polygon[0]]})>2*Math.PI)polygon.forEach(ring=>ring.reverse());}}
 fs.writeFileSync(path.join(out,'land.js'),'window.LAND='+JSON.stringify(land)+';');
}
console.log(JSON.stringify(meta,null,2));
