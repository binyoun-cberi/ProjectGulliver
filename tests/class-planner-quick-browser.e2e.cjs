'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs/promises');
const {createServer} = require('node:http');
const path = require('node:path');
const {chromium,devices} = require('playwright-core');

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

test('빠른 편성: 실제 진입, 7인 바구니, 키보드/터치 편집, 결과와 기존 보기', {timeout:45000}, async()=>{
  const {server,home}=await start();
  let browser;
  try{
    browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CLASHEET_CHROME_CHANNEL?{channel:process.env.CLASHEET_CHROME_CHANNEL}:{})});
    const context=await browser.newContext({...devices['iPhone 13'],permissions:['clipboard-read','clipboard-write']});
    const page=await context.newPage();
    const canonical=home+'/'+encodeURIComponent('반 편성 도우미.html');
    await page.goto(canonical);
    await page.waitForURL('**/class-planner-quick.html');
    await page.locator('.gt-shell').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.getByRole('button',{name:'가상 예시'}).tap();
    await page.getByRole('button',{name:'편성하기',exact:true}).tap();
    await page.getByRole('heading',{name:'편성안 비교'}).waitFor();
    assert.equal(await page.locator('.rooms li').count(),12);
    assert.ok(await page.locator('#plans button').count()>=3);
    await page.locator("#conflicts summary").tap();
    assert.match(await page.locator('#conflicts').innerText(),/최소 5쌍/);
    await page.locator('#plans button').nth(1).tap();
    assert.equal(await page.locator('#plans button').nth(1).getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:'선택한 안 복사'}).tap();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('복사했어요'));
    const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
    assert.match(clipboard,/배정 반\t이름/);
    assert.doesNotMatch(clipboard,/지원|점수|바구니/);
    await page.getByRole('button',{name:'+ 바구니',exact:true}).tap();
    const basket=page.locator('.basket').last();
    assert.equal(await basket.locator('select').inputValue(),'must');
    await basket.getByRole('button',{name:'학생 담기'}).tap();
    const picker=page.getByRole('dialog');
    for(const name of ['가온','나래','다온','라온','마루','보람','새봄'])await picker.getByRole('checkbox',{name,exact:true}).check();
    await picker.getByRole('button',{name:'선택 적용'}).tap();
    assert.equal(await basket.locator('.members li').count(),7);
    await page.getByRole('button',{name:'편성하기',exact:true}).tap();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('모두 나눌 수 없어요'));
    assert.equal(await page.locator('#results').isVisible(),false);
    await basket.locator('select').selectOption('prefer');
    await page.getByRole('button',{name:'편성하기',exact:true}).tap();
    await page.getByRole('heading',{name:'편성안 비교'}).waitFor();
    await page.reload();
    assert.equal(await page.locator('.basket').last().locator('.members li').count(),7);
    await page.getByRole('link',{name:'기존 상세 모드'}).tap();
    await page.waitForURL('**/*?mode=advanced');
    await page.locator('#view-roster').waitFor();

    const desktop=await browser.newPage({viewport:{width:1280,height:900}});
    await desktop.goto(canonical);
    await desktop.waitForURL('**/class-planner-quick.html');
    await desktop.evaluate(()=>localStorage.setItem('classplanner-v1-local',JSON.stringify({
      classCount:2,students:[{id:'x',name:'동명',oldClass:'1반',number:'3',level:42},{id:'y',name:'동명',oldClass:'2반',number:'5'},{id:'z',name:'솔빛'},{id:'w',name:'늘봄'}],
      pairs:[{a:'x',b:'y'}],baskets:[{name:'기존 바구니',members:['x','y','z']}]
    })));
    await desktop.reload();
    await desktop.getByRole('button',{name:'기존 명단·분리 가져오기'}).click();
    assert.equal(await desktop.getByLabel('동명 (1반 3번) 지원 부담 점수').inputValue(),'0');
    await desktop.getByLabel('동명 (1반 3번) 지원 부담 점수').fill('10');
    await desktop.getByRole('button',{name:'+ 바구니',exact:true}).click();
    await desktop.locator('.student-row').first().locator('.handle').dragTo(desktop.locator('.basket').last());
    assert.equal(await desktop.locator('.basket').last().locator('.members li').count(),1);
    await desktop.getByRole('button',{name:'편성하기',exact:true}).click();
    await desktop.getByRole('heading',{name:'편성안 비교'}).waitFor();
    const rooms=await desktop.locator('.room').allTextContents();
    assert.ok(rooms.every(text=>!(text.includes('1반 3번')&&text.includes('2반 5번'))));
    const original=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('classplanner-v1-local')));
    assert.equal(original.students[0].level,42);
  }finally{await browser?.close();server.close()}
});
