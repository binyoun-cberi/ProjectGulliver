/* Browser-only constrained class placement. Hard separation is never traded for balance. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ClassPlannerQuick = api;
})(globalThis, () => {
  'use strict';
  const levels = ['must', 'priority', 'prefer'];
  const maxStudents = 1000;
  function parseScore(value) {
    const s = String(value ?? '').trim();
    return !s ? 0 : /^(?:[0-9]|10)$/.test(s) ? Number(s) : null;
  }
  function normalizeSourceClass(value) {
    const label = String(value ?? '').trim().replace(/\s+/g, ' ');
    const numbered = /^(\d{1,3})\s*반?$/.exec(label);
    return numbered ? Number(numbered[1]) + '반' : label.slice(0, 30);
  }
  function sourceClassOf(student) {
    // Quick-mode drafts created before this field only stored an imported "class number" label.
    const legacy = String(student.source ?? '').replace(/(?:^|\s+)\d+번\s*$/, '');
    return normalizeSourceClass(student.sourceClass ?? legacy);
  }
  function sourceDistribution(students, assign, k) {
    const groups = new Map(), missing = Array(k).fill(0), totals = Array(k).fill(0);
    let known = 0;
    students.forEach((student,i) => {
      const room = assign[i];
      if (!Number.isInteger(room) || room < 0 || room >= k) return;
      const label = sourceClassOf(student);
      totals[room]++;
      if (!label) {missing[room]++;return}
      if (!groups.has(label)) groups.set(label, Array(k).fill(0));
      groups.get(label)[room]++;
      known++;
    });
    if (!known) return null;
    const sum = cells => cells.reduce((a,b) => a+b,0);
    const rows = [...groups.entries()].sort(([a],[b])=>a.localeCompare(b,'ko',{numeric:true}))
      .map(([label,cells])=>({label,cells,total:sum(cells)}));
    return {rows,known,missing,unknown:sum(missing),totals};
  }
  function parseRoster(text) {
    const people = [], errors = [];
    String(text).split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      const cells = line.split('\t').map(x => x.trim()), [name, raw, source] = cells;
      if (!people.length && name === '이름' && (cells.length === 1 || /점수|부담|스트레스/.test(raw))) return;
      const score = parseScore(raw);
      if (!name || name.length > 80 || cells.length > 3 || (source?.length ?? 0) > 30 || score === null) errors.push(i + 1);
      else people.push({name, score, ...(source ? {sourceClass:normalizeSourceClass(source)} : {})});
    });
    return {people, errors};
  }
  function prepareLegacy(raw) {
    if (!raw || !Array.isArray(raw.students)) return null;
    const seen = new Set();
    const students = raw.students.flatMap(st => {
      if (!st?.name?.trim?.() || !st.id || seen.has(String(st.id)) ||
          (st.transferTiming === 'before' && st.traits?.includes('전학 예정'))) return [];
      seen.add(String(st.id));
      const source = [st.oldClass, st.number ? st.number + '번' : ''].filter(Boolean).join(' ');
      return [{id: String(st.id), name: st.name.trim().slice(0,80), score:0, source, sourceClass:normalizeSourceClass(st.oldClass)}];
    }).slice(0,maxStudents);
    if (!students.length) return null;
    const ids = new Set(students.map(s => s.id));
    const groups = [];
    function add(name, level, members) {
      const valid = [...new Set((Array.isArray(members) ? members : []).map(String))].filter(id => ids.has(id));
      if (valid.length >= 2) groups.push({id:'old-'+groups.length,name,level,members:valid});
    }
    const twinRules = (Array.isArray(raw.twinGroups) ? raw.twinGroups : []).flatMap(g => Array.isArray(g?.rules) ? g.rules.filter(Boolean) : []);
    (Array.isArray(raw.pairs) ? raw.pairs : []).filter(Boolean).forEach((p,i) => add('기존 분리 '+(i+1), 'must', [p.a,p.b]));
    twinRules.filter(r => r.mode === 'apart').forEach((r,i) => add('기존 쌍생아 분리 '+(i+1), 'must', [r.a,r.b]));
    (Array.isArray(raw.baskets) ? raw.baskets : []).filter(Boolean).forEach((b,i) => add(String(b.name || '기존 바구니 '+(i+1)).slice(0,50), 'priority', b.members));
    return {students,groups,k: Math.min(12,Math.max(2,Math.trunc(Number(raw.classCount)||3))),
      advancedOnly: Boolean(twinRules.some(r => r.mode === 'together') || Object.keys(raw.capRules || {}).length ||
        raw.teacherPriorityOn && raw.students.some(s => Number(s?.fixed)>0))};
  }
  const range = n => Array.from({length:n}, (_,i) => i);
  const spread = v => Math.max(...v) - Math.min(...v);
  const order = (a,b) => {for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
  const sq = v => v.reduce((sum,x) => sum+x*x,0);
  function randomSeed(seed) {let n=seed>>>0;return () => ((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
  function lowerBound(n,k) {
    const q=Math.floor(n/k), r=n%k;
    return k*q*(q-1)/2 + r*q;
  }
  function solve({students, groups = [], k, seed = Date.now(), budget = 60000}) {
    const n=students.length;
    if (!Number.isInteger(k) || k<2 || k>12 || n<k || n>maxStudents)
      return {status:'input',message:'반 수는 2~12개, 학생 수는 반 수 이상 1,000명 이하로 입력해 주세요.'};
    const ids=new Map(students.map((s,i)=>[s.id,i]));
    if(ids.size!==n || students.some(s=>parseScore(s.score)===null))
      return {status:'input',message:'학생별 지원 부담은 0~10 사이 정수로 입력해 주세요.'};
    const scores=students.map(s=>parseScore(s.score)), high=scores.map(s=>Number(s>=8));
    const rooms=range(k), base=Math.floor(n/k), targets=rooms.map(c=>base+Number(c<n%k));
    const rules=groups.map((g,i)=>({...g,name:g.name?.trim() || '바구니 '+(i+1),rank:levels.indexOf(g.level),members:[...new Set(g.members)].filter(id=>ids.has(id)).map(id=>ids.get(id))})).filter(g=>g.rank>=0&&g.members.length>=2);
    const oversize=rules.filter(g=>g.rank===0&&g.members.length>k);
    if(oversize.length) return {status:'impossible',message:oversize.map(g=>g.name+' ('+g.members.length+'명)').join(', ')+'의 학생을 '+k+'개 반에 모두 나눌 수 없어요. 반드시 떼어야 할 학생끼리 작은 바구니로 나누거나, 여건상 가능하다면 우선순위 또는 반 수를 바꿔 주세요.'};

    // A pair shared across multiple baskets counts once, at its strongest priority.
    const matrix=new Uint8Array(n*n), ties=new Uint16Array(n); matrix.fill(3);
    for(const g of rules)for(let i=0;i<g.members.length;i++)for(let j=i+1;j<g.members.length;j++){
      const a=g.members[i],b=g.members[j],pos=a*n+b;
      if(g.rank<matrix[pos])matrix[pos]=matrix[b*n+a]=g.rank;
    }
    const hard=Array.from({length:n},()=>[]), soft=Array.from({length:n},()=>[]);
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const rank=matrix[i*n+j];
      if(rank===0){hard[i].push(j);hard[j].push(i)}
      else if(rank<3){soft[i].push([j,rank-1]);soft[j].push([i,rank-1]);ties[i]++;ties[j]++}
    }
    const linked=range(n).filter(i=>hard[i].length);
    const free=range(n).filter(i=>!hard[i].length);
    const signatures=new Set(), pool=[], rng=randomSeed(seed);
    let proven=false, nodes=0;
    const deadline=Date.now()+2500;
    const attempts=n>500?16:n>150?24:48;
    const priorities=(p)=>[p.conflicts[0],p.conflicts[1]];
    const metric=(profile,conflicts,sums,heavy)=>{
      const score=[spread(sums),sq(sums)], hi=[spread(heavy),sq(heavy)];
      if(profile===1)return [...conflicts,...hi,...score];
      if(profile===2)return [conflicts[0],...score,...hi,conflicts[1]];
      return [...conflicts,...score,...hi];
    };
    const canon=(assign)=>{
      const map=new Map();
      return Array.from(assign,c=>{if(!map.has(c))map.set(c,map.size);return map.get(c)}).join(',');
    };
    function makePick(run, profile, retryStrict) {
      const a=new Int16Array(n).fill(-1), size=new Uint16Array(k), total=new Uint16Array(k), heavy=new Uint16Array(k);
      const blocked=new Uint16Array(n*k), penalty=new Int32Array(n*k*2), conflicts=[0,0];
      const noise=range(n).map(()=>rng()), roomNoise=rooms.map(()=>rng()), isEmptySafe=rooms.every(c=>targets[c]===targets[0]);
      function put(i,c,sign){
        if(sign===1){conflicts[0]+=penalty[(i*k+c)*2];conflicts[1]+=penalty[(i*k+c)*2+1]}
        else {conflicts[0]-=penalty[(i*k+c)*2];conflicts[1]-=penalty[(i*k+c)*2+1]}
        size[c]+=sign; total[c]+=sign*scores[i]; heavy[c]+=sign*high[i]; a[i]=sign===1?c:-1;
        for(const j of hard[i]) blocked[j*k+c]+=sign;
        for(const [j,rank] of soft[i])penalty[(j*k+c)*2+rank]+=sign;
      }
      function preference(i,c){
        const p=(i*k+c)*2;
        return [penalty[p],profile===2?0:penalty[p+1],profile===1?heavy[c]:0,
          total[c]+(size[c]+1)/targets[c]+(run?0.3*roomNoise[c]:0),heavy[c],penalty[p+1]];
      }
      function choices(i){
        return rooms.filter(c=>size[c]<targets[c]&&!blocked[i*k+c]).sort((u,v)=>order(preference(i,u),preference(i,v)));
      }
      const localLimit=retryStrict?Math.max(4000,budget):Math.min(1200,budget);
      let localNodes=0, capped=false;
      function placeHard(remaining) {
        if(!remaining)return true;
        if(++localNodes>localLimit||(localNodes%16===0&&Date.now()>deadline)){capped=true;return false}
        let next=-1, options, key;
        for(const i of linked){
          if(a[i]>=0)continue;
          const fit=rooms.reduce((count,c)=>count+Number(size[c]<targets[c]&&!blocked[i*k+c]),0);
          if(!fit)return false;
          const priority=[fit,-hard[i].length,run?-noise[i]:-scores[i],-ties[i]];
          if(next===-1||order(priority,key)<0){next=i;key=priority}
        }
        options=choices(next);
        const triedEmpty=new Set();
        for(const c of options){
          if(!size[c]){
            if((retryStrict||isEmptySafe)&&triedEmpty.has(targets[c]))continue;
            triedEmpty.add(targets[c]);
          }
          put(next,c,1);
          if(placeHard(remaining-1))return true;
          put(next,c,-1);
          if(capped)break;
        }
        return false;
      }
      const feasible=placeHard(linked.length);
      nodes+=localNodes;
      if(!feasible){proven=!capped;return null}
      const initial=run%3===0?0.08:run%3===1?0.9:4;
      const left=[...free].sort((i,j)=>(scores[j]+Math.min(4,ties[j]/5)+noise[j]*initial)-(scores[i]+Math.min(4,ties[i]/5)+noise[i]*initial));
      for(const i of left)put(i,choices(i)[0],1);
      const rounds=Math.min(3800,Math.max(120,n*17));
      let objective=metric(profile,conflicts,total,heavy);
      for(let t=0;t<rounds;t++){
        const i=Math.floor(rng()*n),j=Math.floor(rng()*n), c=a[i], d=a[j];
        if(c===d||blocked[i*k+d]>Number(matrix[i*n+j]===0)||blocked[j*k+c]>Number(matrix[i*n+j]===0))continue;
        put(i,c,-1);put(j,d,-1);put(i,d,1);put(j,c,1);
        const next=metric(profile,conflicts,total,heavy);
        if(order(next,objective)<0)objective=next;
        else{put(i,d,-1);put(j,c,-1);put(i,c,1);put(j,d,1)}
      }
      return snapshot(a,total,heavy,conflicts);
    }
    function snapshot(a,total,heavy,conflicts){
      return {assign:Array.from(a), totals:Array.from(total), highCounts:Array.from(heavy),conflicts:[...conflicts]};
    }
    function remember(p){
      const key=canon(p.assign);
      if(!signatures.has(key)){signatures.add(key);pool.push(p)}
    }
    for(let t=0;t<attempts;t++){
      const p=makePick(t,t%3,t===0);
      if(p)remember(p);
      if(proven || Date.now()>deadline || (!pool.length&&nodes>budget*2))break;
    }
    if(!pool.length)return proven?
      {status:'impossible',message:'반별 인원을 고르게 유지하면서 필수 분리를 모두 지킬 수 없어요. 서로 겹치는 필수 바구니나 반 수를 확인해 주세요.'}:
      {status:'limited',message:'정해진 탐색 범위 안에서 필수 분리를 모두 지키는 안을 찾지 못했어요. 조건이 불가능하다고 확인된 것은 아니에요. 필수 바구니를 점검하거나 다시 시도해 주세요.'};

    const best=profile=>[...pool].sort((a,b)=>order(metric(profile,a.conflicts,a.totals,a.highCounts),metric(profile,b.conflicts,b.totals,b.highCounts)));
    const ranked=best(0), selected=[];
    function add(p,title){if(p&&!selected.some(s=>s===p)) {p.title=title;selected.push(p)}}
    add(ranked[0],'추천 · 분리 우선');
    add(best(1).find(p=>!selected.includes(p)&&order(priorities(p),priorities(ranked[0]))===0),'높은 점수 분산');
    add(best(2).find(p=>!selected.includes(p)&&p.conflicts[0]===ranked[0].conflicts[0]),'지원 합계 균형');
    for(const x of ranked)if(selected.length<5 && x.conflicts[0]===ranked[0].conflicts[0])add(x,'다른 구성');
    return {status:'ok', plans:selected.map(p=>{
      const violations=rules.map(g=>{
        const byRoom=rooms.map(()=>[]);
        for(const i of g.members)byRoom[p.assign[i]].push(i);
        const counts=byRoom.map(x=>x.length), overlaps=counts.reduce((sum,c)=>sum+c*(c-1)/2,0);
        return {id:g.id,name:g.name,level:levels[g.rank],overlaps,minimum:lowerBound(g.members.length,k),
          rooms:byRoom.flatMap((members,c)=>members.length>1?[{room:c,members}]:[])};
      }).filter(g=>g.overlaps);
      return {...p, targets, violations};
    })};
  }
  return {solve,parseScore,parseRoster,prepareLegacy,normalizeSourceClass,sourceClassOf,sourceDistribution,lowerBound,maxStudents};
});
