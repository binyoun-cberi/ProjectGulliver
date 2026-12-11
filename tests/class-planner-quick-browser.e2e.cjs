'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs/promises');
const {createServer} = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright-core');

const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const root = path.resolve(__dirname,'..');
const start = async () => {
  const server = createServer(async (req,res)=>{
    try {
      const file = path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if (!file.startsWith(root+path.sep)) throw Error('unavailable');
      const data=await fs.readFile(file);
      res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'}).end(data);
    }catch{res.writeHead(404).end()}
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return {server,home:'http://127.0.0.1:'+server.address().port};
};

test('통합 반편성: 기본 진입과 이전 주소, 저장 자료 보존', {timeout:45000}, async()=>{
  const {server,home}=await start();
  let browser;
  try {
    browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CLASHEET_CHROME_CHANNEL?{channel:process.env.CLASHEET_CHROME_CHANNEL}:{})});
    const context=await browser.newContext();
    const page=await context.newPage();
    const canonical=home+'/'+encodeURIComponent('반 편성 도우미.html');
    const quick={students:[{id:'test-1',name:'테스트 학생',score:0}],groups:[],k:3};
    await context.addInitScript(value=>{
      if (!localStorage.getItem('classplanner-quick-v1-local')) localStorage.setItem('classplanner-quick-v1-local',JSON.stringify(value));
    },quick);
    await page.goto(canonical);
    await page.locator('h1').waitFor();
    assert.equal(decodeURIComponent(new URL(page.url()).pathname),'/반 편성 도우미.html');
    await page.locator('#retiredQuickBackup').waitFor({state:'visible'});
    const downloading=page.waitForEvent('download');
    await page.locator('#retiredQuickBackup').click();
    const backup=await downloading;
    assert.equal(backup.suggestedFilename(),'이전_간편편성_자료_백업.json');
    assert.deepEqual(JSON.parse(await fs.readFile(await backup.path(),'utf8')),quick);
    await page.goto(home+'/class-planner-quick.html');
    await page.waitForURL(canonical);
    assert.equal(await page.locator('a[href="./class-planner-quick.html"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('classplanner-quick-v1-local'))),quick);
    await page.goto(canonical+'?mode=advanced');
    assert.equal(decodeURIComponent(new URL(page.url()).pathname),'/반 편성 도우미.html');
    await page.locator('h1').waitFor();
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

test('통합 작업 공간: 프리셋·큰 바구니·결과 요약을 데스크톱과 모바일에서 검토', {timeout:45000}, async()=>{
 const {server,home}=await start();let browser;
 try{
  browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CLASHEET_CHROME_CHANNEL?{channel:process.env.CLASHEET_CHROME_CHANNEL}:{})});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(home+'/'+encodeURIComponent('반 편성 도우미.html'));
  await page.locator('#openRosterCriteria').waitFor();
  await page.evaluate(()=>{
   state=defaultState();state.classCount=3;state.students=Array.from({length:12},(_,i)=>({id:'design'+i,name:'가상학생'+i,oldGrade:'5',oldClass:(i%3+1)+'반',number:String(i+1),gender:'',level:i===0?null:i%11,traits:[],fixed:0,note:''}));
   state.stressBalance=normalizeStressBalance({enabled:true});
   state.baskets=[{id:'large-group',name:'가상 그룹',mode:'spread',members:state.students.slice(0,9).map(s=>s.id)}];showTab('roster');
  });
  await page.locator('#openRosterCriteria').click();
  assert.equal(await page.locator('#rosterAdvanced').evaluate(el=>el.open),true);
  await page.locator('[data-balance-profile="score"]').click();
  assert.equal(await page.locator('[data-balance-profile="score"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#plannerScoreWeights').evaluate(el=>el.open),false);
  await page.locator('#plannerScoreWeights summary').click();
  assert.equal(await page.locator('#plannerScoreWeights [data-stress-key="sum"]').isVisible(),true);
  await page.locator('[data-tab="rules"]').click();
  const basket=page.locator('[data-basket-drop="large-group"]');
  assert.equal(await basket.locator('.basket-chip:visible').count(),6);
  await basket.locator('[data-basket-toggle]').click();
  assert.equal(await basket.locator('.basket-chip:visible').count(),9);
  await basket.locator('[data-basket-toggle]').click();
  assert.equal(await basket.locator('.basket-chip:visible').count(),6);
  await page.evaluate(()=>{
   state.candidates=[{assign:Object.fromEntries(state.students.map((s,i)=>[s.id,i%3+1])),target:[4,4,4],score:0}];
   state.activeCandidate=0;showTab('results');
  });
  await page.locator('#plannerResultSummary').waitFor({state:'visible'});
  assert.equal(await page.locator('#plannerResultSummary .planner-kpi').count(),6);
  assert.equal(await page.locator('#plannerResultSummary .planner-room').count(),3);
  assert.match(await page.locator('#plannerResultSummary').textContent(),/12명/);
  assert.match(await page.locator('#plannerResultSummary').textContent(),/미입력 1명/);
  assert.equal(await page.locator('#plannerAnalysisPanel').evaluate(el=>el.open),false);
  await page.locator('#plannerAnalysisPanel summary').click();
  assert.equal(await page.locator('#exportBalanceWorkbook').isVisible(),true);
  await page.setViewportSize({width:390,height:844});
  await page.locator('#resultCompare').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
  assert.equal(await page.locator('#resultGrid .assigned').count(),12);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
