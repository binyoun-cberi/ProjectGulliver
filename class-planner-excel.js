/* XLSX stays in this browser; the same validation serves file upload and paste. */
const ROSTER_EXCEL_HEADERS=['기존 학년','기존 반','기존 번호','이름','성별','학습지표','유의 사항','전학 시기'];
let pendingRosterExcel=null;
function rosterExcelWorkbook(students,grade){
 const book=XLSX.utils.book_new();
 const rows=students.length?students.map(st=>[Number(st.oldGrade)||Number(grade),Number(String(st.oldClass).replace(/반$/,''))||1,Number(st.number)||1,st.name,st.gender,st.level??'',st.traits.join('; '),st.traits.includes('전학 예정')?(st.transferTiming==='before'?'편성 전':'편성 후'):'']):Array.from({length:30},(_,i)=>[Number(grade)||5,1,i+1,'','','','','']);
 const sheet=XLSX.utils.aoa_to_sheet([ROSTER_EXCEL_HEADERS,...rows]);
 sheet['!cols']=[{wch:12},{wch:12},{wch:12},{wch:18},{wch:10},{wch:14},{wch:45},{wch:16}];
 sheet['!autofilter']={ref:'A1:H'+(rows.length+1)};
 XLSX.utils.book_append_sheet(book,sheet,'명단');
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
  ['명단 입력 안내'],['명단 시트의 제목 행을 유지하고 학생 한 명당 한 행을 입력하세요.'],
  ['기존 학년·반은 1~12, 번호는 1~1000, 성별은 남/여, 학습지표는 0 이상의 숫자입니다.'],
  ['유의 사항은 학교에서 쓰는 이름 그대로 입력하고, 여러 항목은 쉼표 또는 세미콜론으로 구분하세요.'],
  ['전학 예정인 학생은 유의 사항에 전학 예정을, 전학 시기에 편성 전 또는 편성 후를 입력하세요.'],
  ['이름이 빈 행은 업로드에서 제외합니다. 학생 행은 1000명까지 추가할 수 있습니다.'],
  ['등록한 학생이 있으면 현재 명단을 담아 내려받습니다. 업로드는 명단을 교체하며 적용 전에 확인할 수 있습니다.']
 ]),'입력안내');
 book.Sheets['입력안내']['!cols']=[{wch:110}];
 return book;
}
function rosterExcelIdentity(st){return [st.oldGrade,st.oldClass,st.number].join(':')}
/* Recognize the common horizontal layout: grade above, adjacent class/name-score
   columns, and a shared number column immediately before the first class. */
function horizontalRosterMatrix(matrix){
 const clean=v=>String(v??'').trim();
 for(let h=0;h<Math.min(10,matrix.length);h++){
  const row=matrix[h],cols=[];
  for(let i=1;i<row.length;i++){
   const m=clean(row[i]).match(/^([1-9]|1[0-2])\s*반$/);
   if(m)cols.push({i,n:Number(m[1])});
  }
  for(let start=0;start<cols.length;start++){
   const block=[cols[start]];
   for(let j=start+1;j<cols.length;j++){const last=block[block.length-1];if(cols[j].i!==last.i+2||cols[j].n!==last.n+1)break;block.push(cols[j])}
   if(block.length<2||block[0].n!==1)continue;
   const grade=matrix.slice(0,h).flat().map(clean).find(v=>/^([1-9]|1[0-2])\s*학년$/.test(v));
   if(!grade)continue;
   const numCol=block[0].i-1,out=[],notes=[],warnings=[];
   const seen=new Set();let invalid=0;
   for(let y=h+1;y<matrix.length;y++){
    const line=matrix[y],num=clean(line[numCol]);if(!/^[1-9]\d{0,2}$/.test(num))continue;
    for(const b of block){
     const name=clean(line[b.i]),raw=clean(line[b.i+1]);if(!name)continue;
     const key=b.n+':'+num;if(seen.has(key))return {errors:['가로형 명단에 기존 반·번호가 중복되어 있습니다.']};seen.add(key);
     let score='',tags='',timing='';
     if(raw!==''&&/^\d+(?:\.\d+)?$/.test(raw)&&Number(raw)<=10)score=Number(raw);
     else if(/^(?:전학|전학 예정)$/.test(raw)){tags='전학 예정';timing='편성 전'}
     else if(raw!==''){notes.push({room:b.n,num,raw});if(raw.split(/[,;，]/).map(clean).includes('특수'))tags='특수';invalid++}
     out.push([grade.replace(/\s*학년$/,''),b.n,num,name,'',score,tags,timing]);
    }
   }
   if(!out.length)continue;
   if(out.length>1000)return {errors:['학생은 1000명까지 입력해 주세요.']};
   const edge=block[block.length-1].i+2;
   const pairHeader=matrix.findIndex((line,y)=>y>h&&line.slice(edge).some(v=>clean(v)==='분리조치'));
   const groupHeader=matrix.findIndex((line,y)=>y>h&&line.slice(edge).some(v=>clean(v)==='피해의식')&&line.slice(edge).some(v=>clean(v)==='수다쟁이'));
   const pairs=[],groups=[];
   if(pairHeader>=0){
    const col=matrix[pairHeader].findIndex((v,i)=>i>=edge&&clean(v)==='분리조치');
    for(let y=pairHeader+1;y<matrix.length;y++){
     const raw=clean(matrix[y][col]);if(!raw||raw.includes('그룹')||!raw.includes(','))break;
     const names=raw.split(',').map(clean).filter(Boolean);if(names.length===2)pairs.push(names);else warnings.push('확인할 분리 관계: '+raw);
    }
   }
   if(groupHeader>=0){
    const labels={'피해의식':'정서 지원 그룹','수다쟁이':'수업 참여 지원 그룹','괴롭힘 피해':'또래관계 보호 그룹','괴롭힘피해':'또래관계 보호 그룹'};
    for(let i=edge;i<matrix[groupHeader].length;i++){
     const label=clean(matrix[groupHeader][i]);if(!Object.hasOwn(labels,label))continue;
     const names=[];for(let y=groupHeader+1;y<matrix.length;y++){const raw=clean(matrix[y][i]);if(raw)names.push(raw)}
     if(names.length)groups.push({name:labels[label],names});
    }
   }
   return {errors:[],rows:out,notes,pairs,groups,warnings,invalid,grade:grade.replace(/\s*학년$/,'')};
  }
 }
 return null;
}
function rosterExcelImportPlan(book,students,traits,grade,idFactory){
 const sheet=book.Sheets['명단']||book.Sheets[book.SheetNames[0]];
 if(!sheet||!sheet['!ref'])return {errors:['명단 시트가 비어 있습니다.']};
 const range=XLSX.utils.decode_range(sheet['!fullref']||sheet['!ref']);
 if(range.e.r>1000||range.e.c>50)return {errors:['학생은 1000명, 열은 51개 이내로 입력해 주세요.']};
 const matrix=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false,blankrows:false});
 const header=matrix[0]||[],keys=header.map(bulkHeaderColumn),nameCol=keys.indexOf(3);
 if(nameCol<0||![0,1,2].every(key=>keys.includes(key))){
  const horizontal=horizontalRosterMatrix(matrix);
  if(!horizontal)return {errors:['기존 학년·반·번호·이름 제목 또는 학년과 가로형 반 제목이 있는 명단을 업로드해 주세요.']};
  if(horizontal.errors.length)return horizontal;
  const converted=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(converted,XLSX.utils.aoa_to_sheet([ROSTER_EXCEL_HEADERS,...horizontal.rows]),'명단');
  // Only preserve old per-student metadata when the name AND source identity match.
  const incoming=new Map(horizontal.rows.map(row=>[row[0]+':'+row[1]+'반:'+row[2],row[3]]));
  const compatible=students.filter(st=>incoming.get(rosterExcelIdentity(st))===st.name);
  const plan=rosterExcelImportPlan(converted,compatible,traits,horizontal.grade,idFactory);
  if(plan.errors.length)return plan;
  plan.horizontal=true;plan.removed=students.length-compatible.filter(st=>plan.students.some(s=>s.id===st.id)).length;
  const oldById=new Map(compatible.map(st=>[st.id,st]));
  for(const st of plan.students){const old=oldById.get(st.id);if(old){st.gender=old.gender;st.traits=[...new Set([...(old.traits||[]),...st.traits])];if(!st.transferTiming&&old.traits?.includes('전학 예정'))st.transferTiming=old.transferTiming||'after';}}
  for(const note of horizontal.notes){const st=plan.students.find(s=>s.oldClass===note.room+'반'&&s.number===note.num);if(st)st.note=[st.note,'원본 점수 칸: '+note.raw].filter(Boolean).join('\n').slice(0,1000)}
  const names=new Map();
  for(const st of plan.students){const list=names.get(st.name)||[];list.push(st.id);names.set(st.name,list)}
  const unresolved=[...horizontal.warnings];
  const resolve=name=>{const list=names.get(name)||[];if(list.length===1)return list[0];unresolved.push(name+' (동명이인 또는 미확인)');return null};
  plan.importedPairs=horizontal.pairs.map(([a,b])=>({a:resolve(a),b:resolve(b)})).filter(p=>p.a&&p.b&&p.a!==p.b);
  plan.importedGroups=horizontal.groups.map(g=>({id:idFactory(),name:g.name,mode:'spread',members:[...new Set(g.names.map(resolve).filter(Boolean))]})).filter(g=>g.members.length);
  plan.warnings=unresolved;plan.noteCount=horizontal.invalid;
  plan.transferCount=plan.students.filter(s=>s.transferTiming==='before').length;
  return plan;
 }
 const rows=matrix.slice(1).filter(row=>String(row[nameCol]||'').trim());
 if(!rows.length)return {errors:['이름을 입력한 학생이 없습니다.']};
 if(rows.some(row=>[0,1,2].some(key=>!String(row[keys.indexOf(key)]??'').trim())))return {errors:['이름이 있는 행의 기존 학년·반·번호를 모두 입력해 주세요.']};
 const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const text=[header,...rows].map(row=>row.map(quote).join('\t')).join('\n');
 const source=rows.map(()=>newRosterStudent([],grade,idFactory())),ids=source.map(st=>st.id);
 const result=rosterExcelChanges(text,'oldGrade',ids,source);
 if(result.errors.length)return result;
 const existing=new Map(),ambiguous=new Set();
 for(const st of students){const key=rosterExcelIdentity(st);if(existing.has(key))ambiguous.add(key);existing.set(key,st)}
 const seen=new Set(),next=[];
 for(const change of result.changes){
  const st=change.next,key=rosterExcelIdentity(st);
  if(seen.has(key))return {errors:['기존 학년·반·번호가 중복된 학생이 있습니다: '+key]};
  seen.add(key);
  if(ambiguous.has(key))return {errors:['현재 명단에 기존 학년·반·번호가 중복되어 있습니다. 먼저 수정해 주세요: '+key]};
  const old=existing.get(key);
  next.push(old?{...old,...Object.fromEntries(Object.keys(change.present).map(k=>[k,st[k]]))}:st);
 }
 const newTraits=[...new Set(next.flatMap(st=>st.traits))].filter(tag=>!traits.includes(tag));
 if(traits.length+newTraits.length>64)return {errors:['유의 사항은 최대 64개까지 추가할 수 있습니다.']};
 const retained=new Set(next.map(st=>st.id));
 return {errors:[],students:next,newTraits,removed:students.filter(st=>!retained.has(st.id)).length};
}
function installRosterExcel(){
 $('downloadRosterTemplate').addEventListener('click',()=>{try{XLSX.writeFile(rosterExcelWorkbook(state.students,state.sourceGrade),'클라시트_반편성_명단.xlsx',{bookType:'xlsx',compression:true})}catch{toast('엑셀 양식을 만들지 못했습니다. 다시 시도해 주세요.')}});
 $('uploadRosterExcel').addEventListener('click',()=>$('rosterExcelFile').click());
 $('rosterExcelFile').addEventListener('change',async e=>{
  const file=e.target.files?.[0];e.target.value='';pendingRosterExcel=null;if(!file)return;
  if(!/\.xlsx$/i.test(file.name)||file.size>5*1024*1024){toast('5MB 이하의 .xlsx 파일을 선택해 주세요.');return}
  try{
   const book=XLSX.read(await file.arrayBuffer(),{type:'array',sheetRows:1002,cellFormula:false,cellHTML:false,cellStyles:false});
   const plan=rosterExcelImportPlan(book,state.students,state.traits,state.sourceGrade,makeId);
   if(plan.errors.length){toast(plan.errors.slice(0,3).join(' / '));return}
   pendingRosterExcel={book,signature:JSON.stringify(state.students)};
   $('rosterExcelPreview').textContent=plan.students.length+'명 적용 · 기존 명단에서 제외 '+plan.removed+'명 · 새 유의 사항 '+plan.newTraits.length+'개'+(plan.newTraits.length?' ('+plan.newTraits.join(', ')+')':'')+(plan.horizontal?' · 가로형 명단: 기존 점수 열을 지원 참고 점수로 사용 · 전학 표시 '+plan.transferCount+'명은 편성 전 제외로 표시 · 숫자가 아닌 점수 '+plan.noteCount+'건은 메모로 보존 · 인식한 분리 '+plan.importedPairs.length+'쌍 / 분산 그룹 '+plan.importedGroups.length+'개. 새 반 수는 현재 설정을 유지합니다. 원본의 나머지 규칙과 전학 시기는 직접 확인하세요.'+(plan.warnings.length?' 확인 필요: '+plan.warnings.join(', '):''):'');
   $('rosterExcelDialog').showModal();
  }catch{toast('엑셀 파일을 읽지 못했습니다. 양식의 명단 시트와 파일 형식을 확인해 주세요.')}
 });
 $('cancelRosterExcel').addEventListener('click',()=>$('rosterExcelDialog').close());
 $('rosterExcelDialog').addEventListener('close',()=>{pendingRosterExcel=null});
 $('applyRosterExcel').addEventListener('click',()=>{
  if(!pendingRosterExcel)return;
  if(pendingRosterExcel.signature!==JSON.stringify(state.students)){toast('명단이 변경되었습니다. 엑셀을 다시 업로드해 주세요.');$('rosterExcelDialog').close();return}
  const plan=rosterExcelImportPlan(pendingRosterExcel.book,state.students,state.traits,state.sourceGrade,makeId);
  if(plan.errors.length){toast(plan.errors[0]);return}
  rosterSaveUndo();state.students=plan.students;state.traits.push(...plan.newTraits);
  const ids=new Set(state.students.map(st=>st.id));
  state.pairs=state.pairs.filter(p=>ids.has(p.a)&&ids.has(p.b));
  state.baskets.forEach(b=>b.members=b.members.filter(id=>ids.has(id)));
  state.twinGroups=normalizeTwinGroups(state.twinGroups,ids);
  if(plan.horizontal){state.stressBalance=normalizeStressBalance({...state.stressBalance,enabled:true});state.pairs=uniquePairs([...state.pairs,...plan.importedPairs]);for(const group of plan.importedGroups){if(state.baskets.length>=40){toast('바구니 40개 제한으로 일부 그룹은 직접 확인해 주세요.');break}if(!state.baskets.some(b=>b.name===group.name&&b.members.length===group.members.length&&b.members.every(id=>group.members.includes(id))))state.baskets.push(group)}}
  searchQuery='';$('searchStudent').value='';rosterSelection=null;rosterExtraCells.clear();
  syncSourceFromRoster();invalidate();changeState();$('rosterExcelDialog').close();toast(plan.students.length+'명과 유의 사항을 적용했습니다.');
 });
}
