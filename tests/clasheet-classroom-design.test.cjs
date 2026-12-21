'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createServer}=require('node:http');
const source=fs.readFileSync('gulliver-app-shell.js','utf8'),scope={window:{},location:{pathname:'/index.html'},document:{readyState:'loading',addEventListener(){}}};
vm.runInNewContext(source,scope);
const design=scope.window.ClasheetClassroomDesign;
const catalog={window:{}};vm.runInNewContext(fs.readFileSync('tools-catalog.js','utf8'),catalog);
test('all 25 catalog tools map to shared safe classroom SVG motifs',()=>{
 const tools=catalog.window.ClassroomTools;
 assert.equal(tools.length,25);
 for(const tool of tools){const key=design.motifFor(tool.href);assert.ok(source.includes("'"+tool.href+"':'"+key+"'"),tool.href);const svg=design.motifSvg(key);assert.match(svg,/viewBox="0 0 32 32"/);assert.match(svg,/aria-hidden="true"/);assert.doesNotMatch(svg,/<script|onload=|https?:\/\//)}
 for(const [href,key] of [['자리 배정 프로그램.html','desk'],['반 편성 도우미.html','rooms'],['내 미디어.html','monitor'],['뚝딱교육.html','shelf'],['문제지 만들기.html?subject=math','notebook'],['말하기.html','lectern'],['index.html','board']])assert.equal(design.motifFor(href),key);
 assert.equal(design.motifSvg('<script>'),design.motifSvg('notebook'));
});
test('student displays and printing exclude decorative title motifs; home uses same artwork',()=>{
 const css=fs.readFileSync('gulliver-design.css','utf8'),home=fs.readFileSync('workspace-home.js','utf8');
 assert.match(css,/\.gx-app:is\(\.student-view,\.presentation,\.running\) \.gx-title-motif/);
 assert.match(css,/@media print\{\.gx-title-motif\{display:none!important\}\}/);
 assert.match(home,/design\.motifSvg\(design\.motifFor\(t.href\)\)/);
 assert.match(source,/principal\[file\] \|\| 'tools'/);
});
let chromium;try{({chromium}=require('playwright-core'))}catch{}
const root=process.cwd();
test('desktop/mobile classroom home and representative tool headers, no student/print motif',{timeout:120000,skip:!chromium},async()=>{
 const server=createServer((req,res)=>{try{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))throw Error();const ext=path.extname(file);const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}[ext]||'application/octet-stream';res.writeHead(200,{'content-type':mime});res.end(fs.readFileSync(file))}catch{res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+'/';let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  fs.mkdirSync('test-artifacts',{recursive:true});
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:900});
   await page.goto(base+'index.html');await page.locator('.gx-header').waitFor();
   await page.locator('.classroom-note-grid .gx-motif').first().waitFor();
   assert.equal(await page.locator('.classroom-note-grid .gx-motif').count(),3);
   assert.equal(await page.locator('.classroom-chalk-art').isVisible(),width>800);
   await page.screenshot({path:'test-artifacts/classroom-home-'+width+'.png',fullPage:true});
   await page.goto(base+'index.html?view=tools');await page.locator('.tool-row .gx-motif').first().waitFor();
   assert.equal(await page.locator('.tool-row .gx-motif').count(),25);
   for(const [i,file] of ['문제지 만들기.html','자리 배정 프로그램.html','반 편성 도우미.html','시간 도구.html','우리반.html'].entries()){
    await page.goto(base+encodeURIComponent(file));await page.locator('.gx-header').waitFor();
    const motif=page.locator('h1 .gx-title-motif');await motif.waitFor({state:'attached'});
    assert.equal(await motif.count(),1,file);
    assert.equal(await page.locator('.gx-header-inner').evaluate(el=>el.scrollWidth<=innerWidth+2),true,file);
    await page.screenshot({path:'test-artifacts/classroom-tool-'+i+'-'+width+'.png'});
    await page.emulateMedia({media:'print'});assert.equal(await motif.isVisible(),false,file);await page.emulateMedia({media:'screen'});
    await page.evaluate(()=>document.body.classList.add('student-view'));assert.equal(await motif.isVisible(),false,file);
   }
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
});
