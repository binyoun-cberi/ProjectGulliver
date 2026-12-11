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
