const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--mute-audio']});
 const out=path.resolve(__dirname,'../test-results');fs.mkdirSync(out,{recursive:true});const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],passed=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.ATLAS_URL||'file:///'+path.resolve(__dirname,'../index.html').replaceAll('\\','/'));
 await page.waitForFunction(()=>window.meteorAtlas?.effects);
 async function test(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
 const snapshot=()=>page.evaluate(()=>meteorAtlas.effects.snapshot());
 async function selectYear(year){await page.locator('#year').fill(String(year));}
 await test('试看选择真实目击档案且不改写年份筛选',async()=>{
  const before=await page.evaluate(()=>({year:meteorAtlas.state.year,count:meteorAtlas.state.visible.length}));await page.click('#preview-fall');await page.waitForTimeout(360);
  const s=await snapshot();assert.equal(s.active.length,1);assert.equal(s.active[0].kind,'fall');assert.equal(s.active[0].preview,true);assert.ok(s.rendered.fall>0);
  assert.deepEqual(await page.evaluate(()=>({year:meteorAtlas.state.year,count:meteorAtlas.state.visible.length})),before);
  assert.equal(await page.evaluate(()=>meteorAtlas.state.selected.fell),true);assert.match(await page.locator('#effects-note').textContent(),/1947.*艺术化示意/);
  await page.screenshot({path:path.join(out,'meteor-flight.png')});
 });
 await test('落点阶段产生光圈粒子并自然结束',async()=>{
  await page.waitForFunction(()=>meteorAtlas.effects.snapshot().rendered.impact>0);await page.waitForTimeout(130);await page.screenshot({path:path.join(out,'meteor-impact.png')});
  const pixels=await page.locator('#effects').evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i]>0)n++;return n;});assert.ok(pixels>30);
  await page.waitForFunction(()=>!meteorAtlas.effects.snapshot().running);assert.equal((await snapshot()).active.length,0);assert.match(await page.locator('#effects-note').textContent(),/非真实入射轨迹/);
 });
 await test('飞行过程中切换平铺仍保留同一事件',async()=>{
  await page.click('#preview-fall');const first=(await snapshot()).active[0].id;await page.click('#flat');await page.waitForTimeout(250);const s=await snapshot();assert.equal(s.active[0].id,first);assert.ok(s.rendered.fall>0);await page.screenshot({path:path.join(out,'meteor-flight-flat.png')});
 });
 await test('特效开关立即取消并清空画布',async()=>{
  await page.click('#effects-toggle');assert.equal((await snapshot()).active.length,0);assert.equal((await snapshot()).running,false);assert.equal(await page.getAttribute('#effects-toggle','aria-pressed'),'false');
  assert.equal(await page.locator('#effects').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)),false);
 });
 await test('事后发现不会被播放为流星',async()=>{
  await page.click('[data-status=found]');await page.click('#preview-fall');assert.equal((await snapshot()).active.length,0);
  await page.click('#effects-toggle');await selectYear(1920);await page.click('#play');await page.waitForTimeout(50);const s=await snapshot();assert.ok(s.active.length>0);assert.ok(s.active.every(e=>e.kind==='found'));assert.equal(s.rendered.fall,0);assert.equal(s.rendered.impact,0);await page.click('#play');
 });
 await test('时间轴进入目击年份触发降落',async()=>{
  await page.click('#reset');await page.click('#globe');await page.click('[data-status=fell]');await selectYear(1947);await page.locator('#search').fill('Sikhote-Alin');await page.waitForTimeout(250);await page.locator('#locate').click();await page.click('#play');await page.waitForTimeout(60);assert.ok((await snapshot()).active.some(e=>e.kind==='fall'&&!e.preview));await page.click('#play');assert.equal((await snapshot()).active.length,0);
 });
 await test('球体背面的特效不能穿透显示',async()=>{
  await page.click('#preview-fall');await page.waitForTimeout(60);await page.evaluate(()=>{const r=meteorAtlas.state.selected;meteorAtlas.state.center=[r.lon+180,-r.lat];meteorAtlas.setView('flat');meteorAtlas.setView('globe');});await page.waitForTimeout(100);const s=await snapshot();assert.equal(s.rendered.fall,0);assert.equal(s.rendered.impact,0);
 });
 await test('切换筛选、时间拖动和关闭窗口清理旧特效',async()=>{
  await page.click('#preview-fall');await page.locator('#year').fill('1946');assert.equal((await snapshot()).active.length,0);
  await page.click('#reset');await page.click('#preview-fall');await page.click('[data-status=found]');assert.equal((await snapshot()).active.length,0);
  await page.click('#reset');await page.click('#preview-fall');await page.click('#about');assert.equal((await snapshot()).active.length,0);await page.keyboard.press('Escape');
 });
 await test('暂停时试听仍能在落点播放可关闭音效',async()=>{
  await page.click('#sound');await page.click('#preview-fall');await page.waitForFunction(()=>meteorAtlas.effects.snapshot().rendered.impact>0&&meteorAtlas.audio().voices>0);assert.equal(await page.evaluate(()=>meteorAtlas.state.playing),false);await page.click('#sound');assert.equal(await page.evaluate(()=>meteorAtlas.audio().voices),0);
 });
 await test('手机控件可见且没有互相遮挡',async()=>{
  await page.setViewportSize({width:360,height:844});await page.waitForTimeout(150);await page.locator('#preview-fall').scrollIntoViewIfNeeded();await page.click('#preview-fall');await page.waitForTimeout(450);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const a=await page.locator('.effect-options').boundingBox(),b=await page.locator('.projection-toggle').boundingBox();assert.ok(a.x+a.width<=b.x+1);
  await page.screenshot({path:path.join(out,'meteor-flight-mobile.png')});
 });
 await test('减少动态效果默认关闭并简化试听',async()=>{
  const small=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await small.goto(process.env.ATLAS_URL||'file:///'+path.resolve(__dirname,'../index.html').replaceAll('\\','/'));await small.waitForFunction(()=>window.meteorAtlas?.effects);assert.equal(await small.getAttribute('#effects-toggle','aria-pressed'),'false');await small.click('#preview-fall');await small.waitForTimeout(100);const s=await small.evaluate(()=>meteorAtlas.effects.snapshot());assert.equal(s.rendered.fall,0);assert.equal(s.rendered.impact,0);assert.ok(s.rendered.found>0);await small.close();
 });
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'meteor-effects-results.json'),JSON.stringify({passed,errors},null,2));console.log(JSON.stringify({passed:passed.length,errors}));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
