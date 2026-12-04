'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{spawn}=require('node:child_process');
let chromium;try{({chromium}=require('playwright-core'))}catch{}
const chrome=Boolean(chromium&&[process.env.CHROME_BIN,chromium.executablePath(),'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].some(x=>x&&fs.existsSync(x)));
const targets=['문제지 만들기.html','자리 배정 프로그램.html','플래시퀴즈메이커.html','이번 수업 알리미.html'];
test('home links point to current tools without restoring the retired canvas source',()=>{
 const home=fs.readFileSync('workspace-home.js','utf8'),html=fs.readFileSync('index.html','utf8'),catalog=fs.readFileSync('tools-catalog.js','utf8');
 for(const target of targets)assert.ok(fs.existsSync(target),target);
 assert.ok(home.includes('href="'+targets[0]+'"'));
 for(const target of targets.slice(1))assert.ok(catalog.includes(target),target);
 assert.ok(!fs.existsSync('lesson-app.js')&&!fs.existsSync('work-surface.js'));
 assert.match(html,/workspace-home.js/);
});
test('Chrome home: featured seating link and full tool navigation on 390px screen',{timeout:100000,skip:!chrome&&'system Chrome unavailable'},async()=>{
 const server=spawn('python3',['-m','http.server','8997','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:8997/index.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'}),headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto('http://127.0.0.1:8997/index.html');
  const worksheet=page.locator('.home-panel-link').filter({hasText:'문제지 만들기'});
  await worksheet.waitFor({state:'visible'});
  assert.equal(await worksheet.getAttribute('href'),targets[0]);
  const seating=page.locator('.tool-row-link').filter({hasText:'교실 자리 배정'});
  await seating.waitFor({state:'visible'});
  assert.equal(await seating.getAttribute('href'),targets[1]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await seating.click();
  await page.locator('#seatGrid .seat.active').first().waitFor({state:'visible'});
  assert.equal(await page.locator('[data-seating-step], .seating-steps, #loadClassroomBtn, #deskMoveBtn').count(),0);
  assert.equal(await page.locator('#templateGalleryBtn').isVisible(),true);
  await page.goBack();
  await page.locator('#menuButton').click();
  await page.locator('.sidebar button[data-view="tools"]').click();
  const alert=page.locator('.tool-row-link').filter({hasText:'이번 수업 알리미'});
  await alert.waitFor({state:'visible'});
  assert.equal(await alert.getAttribute('href'),targets[3]);
  assert.ok(await page.locator('.tool-row-link').count()>10);
 }finally{await browser?.close();server.kill('SIGTERM')}
});
