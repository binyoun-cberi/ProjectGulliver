'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const engine = window.ClassPlannerQuick;
  const store = 'classplanner-quick-v1-local';
  const oldStore = 'classplanner-v1-local';
  const read = key => {try {return JSON.parse(localStorage.getItem(key))} catch {return null}};
  const blank = () => ({students:[],groups:[],k:3,imported:false,advancedOnly:false});
  const cached = read(store);
  let state = cached && Array.isArray(cached.students) && Array.isArray(cached.groups) ? {...blank(),...cached} : blank();
  let plans = [], picked = 0, worker, runId = 0, picking, selected = new Set(), dragging;
  const labels = {must:'꼭 다른 반',priority:'다른 반 우선',prefer:'가능하면 다른 반'};
  const explanations = {must:'이 학생들은 같은 반에 배정하지 않아요.',priority:'가능하면 다른 반에 두되, 다음 단계보다 먼저 고려해요.',prefer:'다른 조건을 맞춘 뒤에 고려해요.'};
  const node = (tag,text,props) => {
    const e = document.createElement(tag);
    if(text != null)e.textContent = text;
    if(props)Object.assign(e,props);
    return e;
  };
  const btn = (text,action) => {const b=node('button',text,{type:'button'});b.onclick=action;return b};
  const status = (message, kind='') => {const e=$('status');e.textContent=message;e.dataset.kind=kind};
  const id = () => window.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now();
  const validName = s => s.name.trim();
  let names = new Map(), showSourceInputs = false;
  function indexNames(){
    names=new Map();
    state.students.forEach((s,i)=>{
      const name=validName(s);
      if(!names.has(name))names.set(name,[]);
      names.get(name).push({id:s.id,source:s.source,i});
    });
  }
  function nameOf(s) {
    const name=validName(s);
    if(!name)return '(이름 미입력)';
    const matches=names.get(name);
    if(!matches||matches.length===1)return name;
    const self=matches.find(x=>x.id===s.id);
    const hint=s.source&&matches.filter(x=>x.source===s.source).length===1?s.source:'명단 '+(self.i+1)+'번';
    return name+' ('+hint+')';
  }
  const norm = x => x.trim().toLowerCase();
  function save(){
    try {localStorage.setItem(store,JSON.stringify(state));return true}
    catch {status('이 브라우저에 저장하지 못했어요. 현재 탭에서는 작업을 계속할 수 있어요.','warning');return false}
  }
  function dirty(){
    ++runId;
    worker?.terminate();
    worker=null;
    $('generate').disabled=false;
    if(plans.length)status('입력 내용이 바뀌었어요. 다시 편성해 주세요.');
    else status('');
    plans=[];
    $('results').hidden=true;
    save();
  }
  function counts(){
    $('roster-count').textContent=state.students.filter(s=>validName(s)).length+'명';
    $('basket-count').textContent=state.groups.length+'개';
  }
  function roster() {
    const query=norm($('roster-filter').value);
    $('roster').classList.toggle('has-source-input',showSourceInputs);
    $('toggle-source').setAttribute('aria-expanded',String(showSourceInputs));
    const rows=state.students.filter(s=>!query||norm(nameOf(s)).includes(query)).map((s)=>{
      const row=node('div',null,{className:'student-row'});row.dataset.student=s.id;
      const handle=node('span','⠿',{className:'handle',draggable:true,title:'끌어서 배정 조건에 추가'});
      handle.setAttribute('aria-hidden','true');
      handle.ondragstart=e=>{
        if(!validName(s)){e.preventDefault();return}
        dragging=s.id;e.dataTransfer.setData('text/plain',s.id);e.dataTransfer.effectAllowed='copy';
      };
      handle.ondragend=()=>{dragging=null;document.querySelectorAll('[data-over]').forEach(x=>delete x.dataset.over)};
      const name=node('input',null,{value:s.name,maxLength:80,placeholder:'학생 이름',autocomplete:'off'});
      name.setAttribute('aria-label','학생 이름');
      name.oninput=()=>{s.name=name.value;indexNames();counts();dirty()};
      name.onchange=()=>{basketList();source?.setAttribute('aria-label',nameOf(s)+' 기존 반');score.setAttribute('aria-label',nameOf(s)+' 지원 점수');remove.setAttribute('aria-label',nameOf(s)+' 삭제')};
      name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addStudent()}};
      const score=node('input',null,{type:'number',min:'0',max:'10',step:'1',inputMode:'numeric',value:s.score});
      score.setAttribute('aria-label',nameOf(s)+' 지원 점수');
      score.oninput=()=>{
        s.score=score.validity.badInput?'-':score.value;
        score.setAttribute('aria-invalid',String(engine.parseScore(s.score)===null));
        dirty();
      };
      score.setAttribute('aria-invalid',String(engine.parseScore(s.score)===null));
      score.onblur=()=>{
        if(s.score===''){score.value='0';s.score=0;save()}
      };
      const remove=btn('×',()=>{
        if(state.groups.some(g=>g.members.includes(s.id))&&!confirm(nameOf(s)+'을(를) 명단과 배정 조건에서 뺄까요?'))return;
        state.students=state.students.filter(st=>st.id!==s.id);
        for(const g of state.groups)g.members=g.members.filter(x=>x!==s.id);
        dirty();render();$('add-student').focus();
      });
      remove.className='remove';remove.setAttribute('aria-label',nameOf(s)+' 삭제');
      const source=showSourceInputs?node('input',null,{
        value:engine.sourceClassOf(s),maxLength:30,placeholder:'기존 반',autocomplete:'off',className:'source-input'
      }):null;
      if(source){
        source.setAttribute('aria-label',nameOf(s)+' 기존 반');
        source.oninput=()=>{s.sourceClass=engine.normalizeSourceClass(source.value);dirty()};
        source.onblur=()=>{source.value=engine.sourceClassOf(s)};
      }
      row.append(handle,name,score,...(source?[source]:[]),remove);return row;
    });
    $('roster').replaceChildren(...(rows.length?rows:[node('p',query?'검색 결과가 없어요.':'학생을 추가하거나 이름을 한꺼번에 붙여넣으세요.',{className:'empty'})]));
  }
  function addStudent(){
    if(state.students.length>=engine.maxStudents){status('한 번에 최대 1,000명까지 편성할 수 있어요.','warning');return}
    const existing=state.students.find(s=>!validName(s));
    if(!existing){state.students.push({id:id(),name:'',score:0});dirty()}
    $('roster-filter').value='';indexNames();roster();counts();
    const target=existing?.id||state.students.at(-1).id;
    [...$('roster').children].find(r=>r.dataset.student===target)?.querySelector('input')?.focus();
  }
  function basketList(){
    const byId=new Map(state.students.map(s=>[s.id,s]));
    const items=state.groups.map((g,i)=>{
      const article=node('article',null,{className:'basket'});article.dataset.basket=g.id;
      const line=node('div',null,{className:'basket-line'});
      const name=node('input',null,{value:g.name,maxLength:50,placeholder:'조건 '+(i+1)});
      name.setAttribute('aria-label',(i+1)+'번 조건 이름');
      name.oninput=()=>{g.name=name.value;dirty()};
      const level=node('select');level.setAttribute('aria-label',(i+1)+'번 조건 우선순위');
      Object.entries(labels).forEach(([key,label])=>level.add(new Option(label,key)));
      level.value=g.level;
      level.onchange=()=>{g.level=level.value;dirty();basketList();[...$('baskets').children][i]?.querySelector('select')?.focus()};
      const remove=btn('×',()=>{
        if(g.members.length&&!confirm('이 조건만 지울까요? 학생 명단과 다른 조건은 그대로예요.'))return;
        state.groups=state.groups.filter(x=>x!==g);dirty();render();$('add-basket').focus();
      });
      remove.className='remove';remove.setAttribute('aria-label',(i+1)+'번 조건 삭제');
      line.append(name,level,remove);
      const actions=node('div',null,{className:'basket-tools'});
      const members=g.members.filter(x=>byId.has(x)&&validName(byId.get(x)));
      actions.append(node('p',members.length+'명 · '+explanations[g.level]),btn('학생 선택',()=>openPicker(g,i)));
      const list=node('ul',null,{className:'members'});
      members.forEach(x=>{
        const s=byId.get(x), li=node('li',nameOf(s));
        const b=btn('×',()=>{g.members=g.members.filter(y=>x!==y);dirty();basketList();[...$('baskets').children][i]?.querySelector('.basket-tools button')?.focus()});
        b.setAttribute('aria-label',nameOf(s)+' 이 조건에서 빼기');li.append(b);list.append(li);
      });
      article.append(line,actions,list);
      if(members.length>Number(state.k))article.append(node('p',
        g.level==='must'?'학생 수가 반 수보다 많아 모두 다른 반에 배정할 수 없어요.':
        '학생 수가 반 수보다 많아 일부는 같은 반이 돼요. 누가 같은 반인지 결과에서 확인할 수 있어요.',{className:'basket-warn'}));
      article.ondragover=e=>{if(!dragging)return;e.preventDefault();e.dataTransfer.dropEffect='copy';article.dataset.over='1'};
      article.ondragleave=e=>{if(!article.contains(e.relatedTarget))delete article.dataset.over};
      article.ondrop=e=>{
        delete article.dataset.over;
        if(!dragging||!byId.has(dragging))return;
        e.preventDefault();
        if(!g.members.includes(dragging)){g.members.push(dragging);dirty();basketList()}
        dragging=null;
      };
      return article;
    });
    $('baskets').replaceChildren(...(items.length?items:[node('p','다른 반에 배정할 학생이 없다면 추가하지 않아도 돼요.',{className:'empty'})]));
    counts();
  }
  function pickerList(){
    const query=norm($('picker-filter').value);
    const matches=state.students.filter(s=>validName(s)&&norm(nameOf(s)).includes(query));
    const fragment=document.createDocumentFragment();
    for(const s of matches){
      const label=node('label'), input=node('input',null,{type:'checkbox',checked:selected.has(s.id)});
      input.onchange=()=>{if(input.checked)selected.add(s.id);else selected.delete(s.id)};
      label.append(input,document.createTextNode(nameOf(s)));fragment.append(label);
    }
    $('picker-list').replaceChildren(matches.length?fragment:node('p','선택할 학생이 없어요.',{className:'empty'}));
  }
  function openPicker(g,i){
    picking=g;selected=new Set(g.members);$('picker-title').textContent=(g.name.trim()||'조건 '+(i+1))+' · 학생 선택';
    $('picker-filter').value='';pickerList();$('student-picker').showModal();$('picker-filter').focus();
  }
  function render(){
    indexNames();counts();roster();basketList();
    $('class-count').value=state.k;
    $('carry-over').hidden=state.students.length>0||!prepareOld();
    $('legacy-note').hidden=!state.imported;
    $('legacy-note').textContent='성적은 가져오지 않았어요. 도움이 필요한 정도는 새로 입력해 주세요.'+
      (state.advancedOnly?' 기존 반 고정·같은 반 지정·유의사항별 상한은 상세 모드에만 남아 있어요. 이 조건을 유지해야 한다면 상세 모드를 사용하세요.':'');
  }
  function prepareOld(){return engine.prepareLegacy(read(oldStore))}
  function addBasket(){
    const group={id:id(),name:'',level:'must',members:[]};
    state.groups.push(group);dirty();basketList();
    $('baskets').lastElementChild.querySelector('input').focus();
  }
  function showSourceDistribution(data){
    const wrap=$('source-distribution');
    wrap.hidden=!data;
    if(!data){$('source-table').replaceChildren();return}
    $('source-summary').textContent='기존 반에서 각 새 반으로 몇 명씩 배정됐는지 보여줘요. 기존 반이 입력된 학생: '+data.known+'/'+(data.known+data.unknown)+'명.';
    const table=$('source-table');
    const head=table.createTHead(), tr=node('tr');
    const addHeading=(row,value,scope)=>{
      const th=node('th',value,{scope});row.append(th);return th;
    };
    head.replaceChildren(tr);
    addHeading(tr,'기존 반 / 새 반','col');
    data.totals.forEach((_,i)=>addHeading(tr,(i+1)+'반','col'));
    addHeading(tr,'합계','col');
    Array.from(table.tBodies).forEach(body=>body.remove());
    table.tFoot?.remove();
    const body=table.createTBody();
    function addRow(parent,label,cells,total){
      const row=parent.insertRow();addHeading(row,label,'row');
      for(const count of cells){
        const cell=row.insertCell();cell.textContent=count;
        if(count===0)cell.className='source-zero';
      }
      const last=row.insertCell();last.textContent=total;
    }
    for(const item of data.rows)addRow(body,item.label,item.cells,item.total);
    if(data.unknown)addRow(body,'기존 반 미입력',data.missing,data.unknown);
    addRow(table.createTFoot(),'합계',data.totals,data.known+data.unknown);
    const viewport=$('source-table-wrap');
    viewport.scrollLeft=0;
  }
  function showResults(students){
    const p=plans[picked], namesForResult=students.map(s=>nameOf(s));
    $('plans').replaceChildren(...plans.map((plan,i)=>{
      const b=btn((i+1)+'안 · '+plan.title,()=>{picked=i;showResults(students);$('plans').children[i].focus()});
      b.setAttribute('aria-pressed',String(i===picked));
      const d=Math.max(...plan.totals)-Math.min(...plan.totals);
      b.append(node('small','반별 지원 점수 차이 '+d+'점 · 다른 반 요청 중 같은 반 '+(plan.conflicts[0]+plan.conflicts[1])+'쌍',{className:'result-review-metric'}));
      return b;
    }));
    const source=engine.sourceDistribution(students,p.assign,p.totals.length);
    showSourceDistribution(source);
    const filename='반편성_'+(picked+1)+'안.xlsx';
    $('download-xlsx').onclick=()=>{
      try {
        const book=window.ClassPlannerQuickXlsx(window.XLSX,students.map(validName),p.assign,p.totals.length,source);
        window.XLSX.writeFile(book,filename,{bookType:'xlsx',compression:true});
        status(filename+' 다운로드를 시작했어요.');
      } catch {
        status('엑셀 파일을 만들지 못했어요. 다시 시도하거나 명단 복사를 사용해 주세요.','warning');
      }
    };
    const conflict=$('conflicts');
    if(p.violations.length){
      const details=node('details',null,{className:'conflict-list'});
      details.append(node('summary','다른 반 요청 중 같은 반이 된 학생 '+(p.conflicts[0]+p.conflicts[1])+'쌍 (중복 제외)'));
      const list=node('ul');
      for(const g of p.violations){
        const checked=g.rooms.map(({room,members})=>(room+1)+'반 '+members.map(i=>namesForResult[i]).join('·')).join(' / ');
        list.append(node('li',g.name+' ['+labels[g.level]+'] '+g.overlaps+'쌍'+
          (g.minimum?' (반 수가 적어 최소 '+g.minimum+'쌍은 같은 반)':'')+' · '+checked));
      }
      details.append(list);conflict.replaceChildren(details);
    }else conflict.replaceChildren();
    const groups=p.totals.map(()=>[]);
    p.assign.forEach((c,i)=>groups[c].push(i));
    $('rooms').replaceChildren(...groups.map((members,c)=>{
      const card=node('article',null,{className:'room'});
      const list=node('ol');
      for(const i of members)list.append(node('li',namesForResult[i]));
      card.append(node('h3',(c+1)+'반 · '+members.length+'명'),node('p','지원 점수 합계 '+p.totals[c]+'점 · 8~10점 '+p.highCounts[c]+'명',{className:'result-review-metric'}),list);
      return card;
    }));
    $('copy-result').onclick=async()=>{
      const excelSafe=s=>/^\s*[=+\-@]/.test(s)?"'"+s:s;
      const rows=groups.flatMap((members,c)=>members.map(i=>[(c+1)+'반',excelSafe(validName(students[i]).replace(/[\t\r\n]+/g,' '))].join('\t')));
      const text='배정 반\t이름\n'+rows.join('\n');
      try{await navigator.clipboard.writeText(text);status('이름과 배정 반만 복사했어요.')}
      catch{status('클립보드에 접근할 수 없어요. 화면의 반별 명단을 선택해 복사해 주세요.','warning')}
    };
  }
  function generate(){
    const k=Number($('class-count').value), students=state.students.filter(s=>validName(s)).map(s=>({...s}));
    const problem=students.find(s=>engine.parseScore(s.score)===null);
    if(problem){status(nameOf(problem)+'의 지원 점수는 0~10 사이의 정수로 입력해 주세요.','warning');return}
    if(!Number.isInteger(k)||k<2||k>12||students.length<k){status('반 수는 2~12개이고, 학생 수를 넘을 수 없어요.','warning');return}
    if(state.imported&&state.advancedOnly&&!confirm('빠른 편성은 상세 모드의 반 고정·같은 반 지정·유의 사항 상한을 적용하지 않아요. 이 조건 없이 편성할까요?'))return;
    const studentIds=new Set(students.map(s=>s.id));
    if(state.groups.some(g=>g.members.some(x=>!studentIds.has(x)))){
      status('배정 조건에 이름이 비어 있는 학생이 있어요. 이름을 다시 입력하거나 그 학생을 조건에서 빼 주세요.','warning');return;
    }
    const args={students,groups:state.groups.map(g=>({...g,members:[...g.members]})),k,seed:Date.now()};
    const thisRun=++runId;
    $('generate').disabled=true;$('results').hidden=true;plans=[];
    status('가능한 편성안을 비교하는 중이에요…');
    const finish = result =>{
      if(thisRun!==runId)return;
      worker?.terminate();worker=null;$('generate').disabled=false;
      if(result.status!=='ok'){status(result.message,'warning');return}
      plans=result.plans;picked=0;$('result-review').open=false;showResults(students);$('results').hidden=false;
      status('서로 다른 편성안 '+plans.length+'개를 찾았어요.');
      $('result-heading').focus();
    };
    const fallback=()=>setTimeout(()=>{if(thisRun!==runId)return;try{finish(engine.solve(args))}catch{finish({status:'error',message:'계산 중 오류가 발생했어요. 입력을 확인하고 다시 시도해 주세요.'})}},0);
    if(!window.Worker||location.protocol==='file:'){fallback();return}
    try{
      worker=new Worker('./class-planner-quick-worker.js?v=2');
      worker.onmessage=e=>finish(e.data);
      worker.onerror=()=>{if(thisRun!==runId)return;worker?.terminate();worker=null;fallback()};
      worker.postMessage(args);
    }catch {fallback()}
  }
  $('add-student').onclick=addStudent;
  $('add-basket').onclick=addBasket;
  $('roster-filter').oninput=roster;
  $('toggle-source').onclick=()=>{showSourceInputs=!showSourceInputs;roster()};
  $('paste-add').onclick=()=>{
    const {people,errors}=engine.parseRoster($('paste-roster').value);
    if(errors.length){status(errors.join(', ')+'번째 줄을 확인해 주세요. 이름, 0~10점, 기존 반(선택) 순서로 넣어 주세요.','warning');return}
    if(!people.length){status('붙여넣을 이름을 입력해 주세요.','warning');return}
    if(people.length+state.students.length>engine.maxStudents){status('한 번에 최대 1,000명까지 편성할 수 있어요.','warning');return}
    state.students.push(...people.map(p=>({...p,id:id()})));
    $('paste-roster').value='';$('paste-details').open=false;$('roster-filter').value='';dirty();render();status(people.length+'명을 추가했어요.');
  };
  $('picker-filter').oninput=pickerList;
  $('close-picker').onclick=()=>$('student-picker').close();
  $('apply-picker').onclick=()=>{
    if(!picking)return;
    const index=state.groups.indexOf(picking);
    picking.members=[...selected];$('student-picker').close();picking=null;dirty();basketList();
    [...$('baskets').children][index]?.querySelector('.basket-tools button')?.focus();
  };
  $('class-count').oninput=()=>{state.k=$('class-count').value;dirty();basketList()};
  $('generate').onclick=generate;
  $('import-legacy').onclick=()=>{
    const old=prepareOld();
    if(!old||state.students.length)return;
    if(state.groups.length&&!confirm('빠른 편성에서 만든 조건을 기존 배정 조건으로 바꿀까요?'))return;
    state={...old,imported:true};dirty();render();status('기존 명단과 배정 조건을 가져왔어요. 상세 모드 원본은 그대로예요.');
  };
  $('demo').onclick=()=>{
    if((state.students.length||state.groups.length)&&!confirm('현재 명단과 배정 조건을 예시로 바꿀까요?'))return;
    const students=['가온','나래','다온','라온','마루','보람','새봄','아라','여울','이든','초롱','하람'].map((name,i)=>({id:id(),name,score:[10,9,8,7,6,5,5,4,3,2,1,0][i],sourceClass:i<11?(i%3+1)+'반':''}));
    const basket=(name,level,indices)=>({id:id(),name,level,members:indices.map(i=>students[i].id)});
    state={...blank(),students,groups:[basket('서로 꼭 다른 반','must',[0,1,2]),basket('여러 학생을 다른 반에 배정','priority',[0,2,3,4,5,6,7]),basket('가능하면 다른 반','prefer',[0,8,9])]};
    $('roster-filter').value='';dirty();render();status('예시 명단 12명을 불러왔어요. 편성하기를 눌러 보세요.');
  };
  $('clear-data').onclick=()=>{
    if(!confirm('이 브라우저의 빠른 편성 명단과 배정 조건를 지울까요? 상세 모드의 자료는 유지돼요.'))return;
    state=blank();dirty();try{localStorage.removeItem(store)}catch{}
    $('roster-filter').value='';$('paste-roster').value='';render();status('빠른 편성 자료를 지웠어요.');
  };
  render();
})();
