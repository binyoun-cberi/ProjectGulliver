'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const XLSX=require('../class-planner-xlsx.min.js');
const makeBook=require('../class-planner-quick-xlsx.js');
const {sourceDistribution}=require('../class-planner-quick-engine.js');
function roundTrip(names,assign,k,source){
  const bytes=Buffer.from(XLSX.write(makeBook(XLSX,names,assign,k,source),{type:'buffer',bookType:'xlsx',compression:true}));
  assert.equal(bytes.subarray(0,2).toString(),'PK');
  return XLSX.read(bytes,{type:'buffer'});
}
const rows=(book,sheet)=>XLSX.utils.sheet_to_json(book.Sheets[sheet],{header:1});
test('실제 XLSX에 선택한 배정만 반별로 담고 동명이인은 순번으로 구분한다',()=>{
  const names=['한빛','=1+1','한빛','012'];
  const book=roundTrip(names,[1,0,0,1],2,null);
  assert.deepEqual(book.SheetNames,['반별 명단']);
  assert.deepEqual(rows(book,'반별 명단'),[
    ['배정 반','이름','입력 명단 순번'],['1반','=1+1',2],['1반','한빛',3],['2반','한빛',1],['2반','012',4]
  ]);
  assert.equal(book.Sheets['반별 명단'].B2.t,'s');
  assert.equal(book.Sheets['반별 명단'].B2.f,undefined);
  assert.equal(book.Sheets['반별 명단'].B5.t,'s');
});
test('기존 반은 이름과 연결하지 않고 미입력 학생까지 집계해 별도 시트에 넣는다',()=>{
  const students=[{name:'가',sourceClass:'기존 가',score:10},{name:'나',score:8},{name:'다',sourceClass:'기존 가'},{name:'라',sourceClass:'기존 나'}];
  const assign=[0,0,1,1];
  const book=roundTrip(students.map(s=>s.name),assign,2,sourceDistribution(students,assign,2));
  assert.deepEqual(rows(book,'기존 반별 배정 인원'),[
    ['기존 반 / 새 반','1반','2반','합계'],['기존 가',1,1,2],['기존 나',0,1,1],
    ['기존 반 미입력',1,0,1],['합계',2,2,4]
  ]);
  const content=JSON.stringify(book.Sheets);
  assert.doesNotMatch(content,/지원 부담|분리 바구니|필수 분리|메모/);
});
