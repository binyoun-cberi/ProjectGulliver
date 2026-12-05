const {test}=require('node:test');
const assert=require('node:assert/strict');
const {solve,parseRoster,prepareLegacy,sourceDistribution,lowerBound}=require('../class-planner-quick-engine.js');
const roster=(n,f=i=>i%11)=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'학생 '+i,score:f(i)}));
const basket=(name,level,members)=>({id:name,name,level,members:members.map(i=>'s'+i)});
const classKey=a=>{const m=new Map();return a.map(c=>{if(!m.has(c))m.set(c,m.size);return m.get(c)}).join(',')};
function verify(out,students,groups,k){
  assert.equal(out.status,'ok',out.message);
  assert.ok(out.plans.length>=1&&out.plans.length<=5);
  assert.equal(new Set(out.plans.map(p=>classKey(p.assign))).size,out.plans.length);
  for(const p of out.plans){
    const counts=Array(k).fill(0), sums=Array(k).fill(0), high=Array(k).fill(0);
    p.assign.forEach((c,i)=>{counts[c]++;sums[c]+=students[i].score;high[c]+=Number(students[i].score>=8)});
    assert.equal(p.assign.length,students.length);
    assert.ok(Math.max(...counts)-Math.min(...counts)<=1,counts.join(','));
    assert.deepEqual(sums,p.totals);assert.deepEqual(high,p.highCounts);
    for(const g of groups.filter(x=>x.level==='must'))assert.equal(new Set(g.members.map(s=>p.assign[+s.slice(1)])).size,g.members.length);
  }
}
test('이름만 또는 탭으로 붙여넣은 0과 10을 허용하고 범위·소수·잘못된 행을 거부한다',()=>{
  assert.deepEqual(parseRoster('이름\t지원 부담\n김한빛\t0\n김한빛\t10\n나무\n이름\t11\n라온\t2.5\n\t9'),{
    people:[{name:'김한빛',score:0},{name:'김한빛',score:10},{name:'나무',score:0}],errors:[5,6,7]
  });
});
test('기존 학습 성적과 민감 메모는 복사하지 않고 필수 분리와 바구니는 보존한다',()=>{
  const snapshot=prepareLegacy({classCount:3,teacherPriorityOn:true,capRules:{x:2},
    students:[{id:'a',name:'가',level:99,note:'비공개',fixed:1},{id:'b',name:'나',oldClass:'2반',number:'7'},
      {id:'c',name:'다',transferTiming:'before',traits:['전학 예정']}],
    pairs:[{a:'a',b:'b'},{a:'b',b:'c'}],baskets:[{name:'겹침',members:['a','b','c']}]});
  assert.equal(snapshot.advancedOnly,true);
  assert.deepEqual(snapshot.students,[{id:'a',name:'가',score:0,source:'',sourceClass:''},{id:'b',name:'나',score:0,source:'2반 7번',sourceClass:'2반'}]);
  assert.deepEqual(snapshot.groups.map(x=>[x.level,x.members]),[['must',['a','b']],['priority',['a','b']]]);
});
test('8명이 들어간 바구니를 3개 반에 3·3·2로 나누고 피할 수 없는 7쌍을 표시한다',()=>{
  const students=roster(14), g=basket('8명','priority',[0,1,2,3,4,5,6,7]);
  const out=solve({students,groups:[g],k:3,seed:51});
  verify(out,students,[g],3);
  assert.ok(out.plans.length>=3);
  assert.equal(lowerBound(8,3),7);
  for(const p of out.plans){assert.deepEqual(p.conflicts,[7,0]);assert.equal(p.violations[0].minimum,7)}
});
test('겹치는 바구니의 같은 쌍은 가장 강한 우선순위로 한 번만 집계한다',()=>{
  const students=roster(6), groups=[basket('우선','priority',[0,1,2,3,4,5]),basket('가능','prefer',[0,1,2,3,4,5])];
  const out=solve({students,groups,k:2,seed:176});
  verify(out,students,groups,2);
  for(const p of out.plans){assert.deepEqual(p.conflicts,[6,0]);assert.equal(p.violations.length,2)}
});
test('필수 분리가 인원수 또는 겹치는 바구니 때문에 불가능할 때 편성안을 내보내지 않는다',()=>{
  const students=roster(8);
  const large=solve({students,k:2,groups:[basket('6명','must',[0,1,2,3,4,5])]});
  assert.equal(large.status,'impossible');assert.match(large.message,/6명/);
  const cycle=[basket('A','must',[0,1]),basket('B','must',[1,2]),basket('C','must',[0,2])];
  const out=solve({students,k:2,groups:cycle,seed:44});
  assert.equal(out.status,'impossible');assert.equal(out.plans,undefined);
});
test('필수 분리를 지키며 높은 점수와 총 부담을 나누고 동명이인도 따로 배정한다',()=>{
  const students=roster(20,i=>i<4?10:0);
  students[0].name=students[1].name='같은 이름';
  const groups=[basket('A','must',[0,1,2,3])];
  const out=solve({students,groups,k:4,seed:200});
  verify(out,students,groups,4);
  assert.equal(out.plans.length,5);
  assert.deepEqual(out.plans[0].totals,[10,10,10,10]);
  assert.deepEqual(out.plans[0].highCounts,[1,1,1,1]);
});
test('1,000명·12반·30개 바구니에서 누락 없이 복수 편성안을 찾는다',()=>{
  const students=roster(1000),groups=Array.from({length:30},(_,i)=>basket('그룹 '+i,i<10?'must':'priority',Array.from({length:i<10?8:28},(_,j)=>(i*31+j*9)%1000)));
  const out=solve({students,groups,k:12,seed:412});
  verify(out,students,groups,12);
  assert.ok(out.plans.length>=2);
});

test('기존 반은 셋째 열에서 선택적으로 받고 누락된 학생을 별도 집계한다',()=>{
  const parsed=parseRoster('이름\t도움이 필요한 정도\t기존 반\n가\t9\t02 반\n나\t\t1반\n다\t6\n라\t4\t2');
  assert.deepEqual(parsed.errors,[]);
  assert.deepEqual(parsed.people.map(s=>s.sourceClass),['2반','1반',undefined,'2반']);
  const priorDraft={name:'마',score:0,source:'1반 7번'};
  const noPriorClass={name:'바',score:0,source:'8번'};
  assert.deepEqual(sourceDistribution([...parsed.people,priorDraft,noPriorClass],[0,0,1,1,1,0],2),{
    rows:[{label:'1반',cells:[1,1],total:2},{label:'2반',cells:[1,1],total:2}],
    known:4,missing:[1,1],unknown:2,totals:[3,3]
  });
  assert.equal(sourceDistribution([{source:'4번'},{sourceClass:'',source:'6반 9번'}],[0,1],2),null);
});
test('선택한 편성안에 따라 분산 집계만 달라지고 입력 정보는 배정 계산에 영향을 주지 않는다',()=>{
  const students=roster(9);
  const tagged=students.map((s,i)=>({...s,sourceClass:(i%3+1)+'반'}));
  const first=solve({students,k:3,seed:183}), second=solve({students:tagged,k:3,seed:183});
  assert.deepEqual(first,second);
  const samples=second.plans.map(p=>sourceDistribution(tagged,p.assign,3));
  assert.ok(new Set(samples.map(r=>JSON.stringify(r.rows))).size>1);
});
