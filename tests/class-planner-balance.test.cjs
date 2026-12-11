'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','반 편성 도우미.html'),'utf8');
const script=fs.readFileSync(path.join(__dirname,'..','class-planner-excel.js'),'utf8');
const scoreSource=html.slice(html.indexOf('function parseStudyScore'),html.indexOf('function normalize(raw)'));
const engine=html.split('/* ENGINE_START')[1].split('/* ENGINE_END')[0];
const api=new Function(scoreSource+'\n'+engine.slice(engine.indexOf('*/')+2)+'\nreturn {generateCandidates,stressRoomStats,extraBalanceLoss,validateAssignment};')();
const parse=new Function(script+'\nreturn horizontalRosterMatrix;')();
test('가로형 명단, 0점·전학·문자 메모 및 관계 열 인식',()=>{
 const p=parse([['','','5학년'],['','','1반','','2반','','3반'],['',1,'학생가',0,'학생나',10,'학생다','전학','분리조치'],['',2,'학생라',9,'학생마','특수,도우미','학생바',5,'학생가, 학생나'],['','','','','','','','','피해의식','','수다쟁이','','괴롭힘피해'],['','','','','','','','','학생가','','학생나','','학생다']]);
 assert.equal(p.rows.length,6);assert.equal(p.rows[0][5],0);
 assert.equal(p.rows[2][7],'편성 전');
 assert.equal(p.rows[4][5],'');assert.equal(p.rows[4][6],'특수');assert.equal(p.notes.length,1);
 assert.equal(p.groups.length,3);assert.deepEqual(p.pairs,[['학생가','학생나']]);
});
test('가상 102명, 점수 구간 및 겹치는 그룹 분산과 필수 분리',()=>{
 const students=Array.from({length:102},(_,i)=>({id:'s'+i,name:'가상'+i,level:i<17?9+i%2:i<43?0:i===101?null:1+i%8,oldClass:1+i%5+'반',gender:'',fixed:0,traits:[]}));
 const balanceGroups=[{members:students.slice(0,15).map(s=>s.id)},{members:students.slice(10,26).map(s=>s.id)}];
 let seed=1234;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const pairs=[{a:'s0',b:'s1'},{a:'s2',b:'s3'}],opts={stressBalance:{enabled:true},balanceGroups};
 const result=api.generateCandidates(students,pairs,5,[],random,{},[],opts);
 assert.equal(result.error,undefined);assert.ok(result.candidates.length>=2);
 for(const c of result.candidates){
  const rooms=api.stressRoomStats(students,c.assign,5,opts.stressBalance);
  const gap=key=>Math.max(...rooms.map(r=>r[key]))-Math.min(...rooms.map(r=>r[key]));
  assert.equal(api.validateAssignment(students,pairs,c.assign).length,0);
  assert.equal(rooms.reduce((a,b)=>a+b.total,0),102);
  assert.equal(rooms.reduce((a,b)=>a+b.missing,0),1);
  assert.equal(rooms.reduce((a,b)=>a+b.zero,0),26);
  assert.ok(gap('total')<=1);assert.ok(gap('high')<=1);assert.ok(gap('zero')<=1);assert.ok(gap('sum')<=3);
  for(const g of balanceGroups){const counts=Array.from({length:5},(_,i)=>g.members.filter(id=>c.assign[id]===i+1).length);assert.ok(Math.max(...counts)-Math.min(...counts)<=1)}
 }
});
test('기존 학습지표 설정에서는 추가 지원 점수 점수화 비활성',()=>{
 assert.equal(api.extraBalanceLoss([{id:'a',level:100}],{a:1},2,{}),0);
 const stats=api.stressRoomStats([{id:'a',level:0},{id:'b',level:null}],{a:1,b:2},2,{});
 assert.equal(stats[0].zero,1);assert.equal(stats[1].missing,1);
});

test('지원 점수·그룹 분산 모드에서는 성비 개선 후에도 정원 차이를 1명 이내로 유지',()=>{
 const profiles=[[5,5,4,4,4],[5,5,5,2,2],[2,3,2,5,5]];
 const roster=(n,fn)=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'가상'+i,oldGrade:'5',oldClass:1+i%5+'반',gender:i%3===0?'남':i%3===1?'여':'',level:fn(i),traits:i%13===0?['지원']:[],fixed:0}));
 const group=(a,b)=>({members:Array.from({length:b-a},(_,i)=>'s'+(a+i))});
 for(const [n,k] of [[102,5],[360,12]]){
  const students=roster(n,i=>n===102?(i<17?9+i%2:i<43?0:i===101?null:1+i%8):i%11);
  const pairs=n===102?[1,2,3].map(i=>({a:'s0',b:'s'+i})):[];
  for(const p of (n===102?profiles:[profiles[0]])){
   let seed=1234;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
   const opts={stressBalance:{enabled:true,sum:p[0],high:p[1],zero:p[2]},oldClass:p[3],basket:p[4],balanceGroups:n===102?[group(0,15),group(10,26),group(22,32)]:[group(0,80),group(50,130)]};
   const out=api.generateCandidates(students,pairs,k,['지원'],random,{},[],opts);
   assert.ok(out.candidates?.length,out.error);
   for(const c of out.candidates){
    assert.equal(Object.keys(c.assign).length,n);
    assert.equal(api.validateAssignment(students,pairs,c.assign,{}).length,0);
    const rooms=api.stressRoomStats(students,c.assign,k,opts.stressBalance);
    assert.ok(rooms.every(r=>r.total>=Math.floor(n/k)&&r.total<=Math.ceil(n/k)));
   }
  }
 }
});
