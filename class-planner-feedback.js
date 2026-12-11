function allocationOptions(){return {...state.allocationWeights,traitGenderBalance:state.traitGenderBalance||[],stressBalance:state.stressBalance,balanceGroups:(state.baskets||[]).filter(b=>b.mode==='spread')}}
/* Teacher preferences and deterministic source-class colors. */
const SOURCE_ROOM_COLORS=['#dcecf8','#f7dfcb','#e3e5fa','#d8eee2','#f7dfe9','#f2eccb','#e3def2','#d4eeee','#f2dfd3','#e7edce','#e2e8ee','#f2dfef'];
function sourceRoomColor(student){
 const match=String(student?.oldClass||'').match(/\d+/);if(!match)return '#e8ecef';
 return SOURCE_ROOM_COLORS[(Number(match[0])-1+SOURCE_ROOM_COLORS.length)%SOURCE_ROOM_COLORS.length];
}
function sourceRoomLabel(student){return (student.oldGrade?student.oldGrade+'학년 ':'')+(student.oldClass||'반 미입력')}
function renderFeedbackSettings(){
 const definitions=[['oldClass','기존 같은 반 분리','기존 반 학생들을 새 반에 고르게 분산'],['basket','분리바구니 중요도','바구니 안의 학생을 다른 반으로 배정'],['learning','학습지표 중요도','반별 학습지표 균형'],['gender','반 안의 남녀 차이 중요도','각 반의 여학생 수 − 남학생 수 차이를 고르게']];
 for(const id of ['allocationWeightsSetup','allocationWeightsSettings']){
  const host=$(id);if(!host)continue;
  if(!host.firstElementChild)host.innerHTML=definitions.map(([key,label,hint])=>'<label class="allocation-weight"><span><strong>'+label+'</strong><output data-weight-output="'+key+'">1배</output></span><input type="range" min="0" max="5" step="1" value="1" data-allocation-weight="'+key+'" aria-label="'+label+'"><small>'+hint+'</small></label>').join('')+'<button type="button" class="btn small" data-reset-weights>기본 중요도로</button>';
 }
 renderStressBalanceSettings();
 const weights=normalizeAllocationWeights(state.allocationWeights);
 document.querySelectorAll('[data-allocation-weight]').forEach(input=>{input.value=String(weights[input.dataset.allocationWeight])});
 document.querySelectorAll('[data-weight-output]').forEach(output=>{const n=weights[output.dataset.weightOutput];output.textContent=n?n+'배':'사용 안 함'});
}
function renderSourceColorLegend(){
 $('showSourceColors').checked=state.showSourceColors!==false;
 const host=$('sourceColorLegend'),candidate=state.candidates[state.activeCandidate];
 host.hidden=!candidate||state.showSourceColors===false;
 if(host.hidden){host.innerHTML='';return}
 const originals=new Map();for(const student of state.students)if(candidate.assign[student.id])originals.set(sourceRoomLabel(student),student);
 host.innerHTML='<span>기존 반</span>'+[...originals].sort(([a],[b])=>a.localeCompare(b,'ko',{numeric:true})).map(([label,student])=>'<span class="source-room-key" style="--source-color:'+sourceRoomColor(student)+'"><i aria-hidden="true"></i>'+escapeHtml(label)+'</span>').join('');
}
function installFeedbackSettings(){
 installStressBalanceSettings();
 document.addEventListener('input',e=>{const key=e.target.dataset.allocationWeight;if(!key)return;const n=Number(e.target.value);e.target.closest('.allocation-weight').querySelector('output').textContent=n?n+'배':'사용 안 함'});
 document.addEventListener('change',e=>{const key=e.target.dataset.allocationWeight;if(!key)return;state.allocationWeights=normalizeAllocationWeights({...state.allocationWeights,[key]:Number(e.target.value)});invalidate();saveState();render();toast('중요도를 저장했습니다. 자동 편성에 적용됩니다.')});
 document.addEventListener('click',e=>{if(!e.target.closest('[data-reset-weights]'))return;state.allocationWeights=normalizeAllocationWeights();invalidate();saveState();render()});
 $('showSourceColors').addEventListener('change',e=>{state.showSourceColors=e.target.checked;saveState();renderResults()});
}

/* Optional support-score balance: the existing score column is deliberately reused only after opt-in. */
function renderStressBalanceSettings(){
 const host=$('stressBalanceSettings');if(!host)return;
 const w=normalizeStressBalance(state.stressBalance),oldWeights=normalizeAllocationWeights(state.allocationWeights);
 const detailOpen=host.querySelector('#plannerScoreWeights')?.open??false;
 const groupsOpen=host.querySelector('#plannerSourceGroups')?.open??false;
 const previousThreshold=host.querySelector('#sourceScoreThreshold')?.value??'9';
 const previousMode=host.querySelector('#sourceScoreGroupMode')?.value??'spread';
 const profiles=[['balanced','종합 균형','점수와 기존 관계를 함께 고려',5,5,4,4,4],['score','점수 균형 우선','총점과 점수 구간 분산 중심',5,5,5,2,2],['relations','관계 분산 우선','기존 반과 바구니 분산 중심',2,3,2,5,5]];
 const active=profiles.find(p=>w.sum===p[3]&&w.high===p[4]&&w.zero===p[5]&&oldWeights.oldClass===p[6]&&oldWeights.basket===p[7]&&w.custom===0);
 const base=$('plannerBaseWeights');
 if(base&&base.dataset.scoreMode!==String(w.enabled)){base.open=!w.enabled;base.dataset.scoreMode=String(w.enabled)}
 const cards=profiles.map(([key,label,hint])=>'<button type="button" class="planner-profile" data-balance-profile="'+key+'" aria-pressed="'+(active?.[0]===key)+'"><strong>'+label+'</strong><small>'+hint+'</small></button>').join('');
 const sliders=[['sum','점수 합계 균형'],['high','9~10점 학생 분산'],['zero','0점 학생 분산'],['custom','사용자 지정 구간 분산']].map(([key,label])=>'<label class="allocation-weight"><span><strong>'+label+'</strong><output>'+(w[key]?w[key]+'배':'사용 안 함')+'</output></span><input type="range" min="0" max="5" step="1" data-stress-key="'+key+'" value="'+w[key]+'" aria-label="'+label+' 중요도"></label>').join('');
 host.innerHTML='<section class="planner-score-settings"><div class="planner-score-heading"><h3>지원 참고 점수 분산</h3><label class="planner-score-switch"><input type="checkbox" data-stress-key="enabled" '+(w.enabled?'checked':'')+'> 0~10점 사용</label></div>'+
 '<p class="planner-score-note">기존 학습지표 열을 지원 참고 점수로 사용하는 설정입니다. 미입력은 0점과 구분되며 점수를 자동 변환하지 않습니다.</p>'+
 (w.enabled?'<div class="planner-summary-heading"><strong>편성 우선순위</strong><small>현재: '+(active?active[1]:'직접 설정')+'</small></div><div class="planner-profile-grid">'+cards+'</div>'+
 '<p class="planner-score-note">필수 분리는 어떤 우선순위에서도 유지됩니다. 편성안을 보관한 뒤 다른 우선순위로 다시 편성할 수 있어요.</p>'+
 '<details id="plannerScoreWeights" class="planner-subdetails" '+(detailOpen?'open':'')+'><summary>세부 중요도 · 점수 구간 직접 설정</summary><div class="planner-subdetails-body"><div class="allocation-weight-grid">'+sliders+'</div><div class="planner-inline-fields"><label>구간 시작<input type="number" min="0" max="10" step="1" data-stress-key="min" value="'+w.min+'"></label><label>구간 끝<input type="number" min="0" max="10" step="1" data-stress-key="max" value="'+w.max+'"></label></div></div></details>'+
 '<details id="plannerSourceGroups" class="planner-subdetails" '+(groupsOpen?'open':'')+'><summary>기존 반별 바구니 자동 생성</summary><div class="planner-subdetails-body"><p class="planner-score-note">교사가 정한 점수 이상의 학생을 기존 반별로 묶습니다. 생성 전 그룹 수와 인원을 확인합니다.</p><div class="planner-inline-fields"><label>기준 점수<input id="sourceScoreThreshold" type="number" min="0" max="10" value="'+escapeHtml(previousThreshold)+'"></label><label>배정 방식<select id="sourceScoreGroupMode"><option value="spread" '+(previousMode==='spread'?'selected':'')+'>균등 분산</option><option value="hard" '+(previousMode==='hard'?'selected':'')+'>필수 분리</option></select></label><button type="button" id="createSourceScoreGroups" class="btn soft">바구니 만들기</button></div></div></details>':'')+'</section>';
}
function installStressBalanceSettings(){
 document.addEventListener('click',e=>{
  if(!e.target.closest('#createSourceScoreGroups'))return;
  const raw=$('sourceScoreThreshold').value,threshold=Number(raw),mode=$('sourceScoreGroupMode').value;
  if(!raw.trim()||!Number.isFinite(threshold)||threshold<0||threshold>10){toast('기준 점수는 0~10으로 입력해 주세요.');return}
  const groups=new Map();
  for(const st of activeStudents()){if(!st.oldClass||!Number.isFinite(st.level)||st.level<threshold||st.level>10)continue;const key=(st.oldGrade?st.oldGrade+'학년 ':'')+st.oldClass;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(st.id)}
  const entries=[...groups].filter(([,members])=>members.length>=2);
  if(!entries.length){toast('기준에 맞는 기존 반별 학생 묶음이 없습니다.');return}
  if(mode==='hard'&&entries.some(([,members])=>members.length>state.classCount)){toast('새 반 수보다 학생이 많은 그룹이 있습니다. 기준을 조정하거나 균등 분산으로 설정하세요.');return}
  if(entries.some(([,members])=>members.length>100)){toast('한 그룹의 최대 인원은 100명입니다. 기준을 조정하세요.');return}
  const fresh=entries.map(([key,members])=>({id:makeId(),name:key+' · '+threshold+'점 이상',mode,members})).filter(g=>!state.baskets.some(b=>b.mode===g.mode&&b.name===g.name&&b.members.length===g.members.length&&b.members.every(id=>g.members.includes(id))));
  if(!fresh.length){toast('동일한 바구니가 이미 있습니다.');return}
  if(state.baskets.length+fresh.length>40){toast('바구니 최대 40개를 넘습니다.');return}
  if(!confirm(fresh.length+'개 기존 반별 바구니를 '+(mode==='hard'?'필수 분리':'균등 분산')+'로 만들까요? '+fresh.map(g=>g.name+' '+g.members.length+'명').join(' / ')))return;
  state.baskets.push(...fresh);invalidate();saveState();showTab('rules');toast('기존 반별 바구니를 만들었습니다. 학생과 배정 조건을 확인해 주세요.');
 });
 document.addEventListener('click',e=>{const profile=e.target.closest('[data-balance-profile]')?.dataset.balanceProfile;if(!profile)return;const options={balanced:{sum:5,high:5,zero:4,oldClass:4,basket:4},score:{sum:5,high:5,zero:5,oldClass:2,basket:2},relations:{sum:2,high:3,zero:2,oldClass:5,basket:5}}[profile];if(!options)return;state.stressBalance=normalizeStressBalance({...state.stressBalance,sum:options.sum,high:options.high,zero:options.zero});state.allocationWeights=normalizeAllocationWeights({...state.allocationWeights,oldClass:options.oldClass,basket:options.basket});invalidate();changeState();toast('우선순위를 적용했습니다. 다시 자동 편성해 주세요.')});
 document.addEventListener('input',e=>{if(e.target.matches('input[type="range"][data-stress-key]'))e.target.closest('label').querySelector('output').textContent=Number(e.target.value)?e.target.value+'배':'사용 안 함'});
document.addEventListener('change',e=>{
 const key=e.target.dataset.stressKey;if(!key)return;
 const previous=normalizeStressBalance(state.stressBalance);
 if(key==='enabled'&&e.target.checked&&state.students.some(s=>Number.isFinite(s.level))&&!confirm('현재 학습지표 열을 지원 참고 점수(0~10)로 해석할까요? 기존 숫자는 변경하지 않습니다.')){renderStressBalanceSettings();return}
 const value=key==='enabled'?e.target.checked:Number(e.target.value);
 if(key!=='enabled'&&(!Number.isFinite(value)||e.target.value==='')){renderStressBalanceSettings();return}
 state.stressBalance=normalizeStressBalance({...previous,[key]:value});
 invalidate();changeState();
});
}
function renderBalanceReport(){
 const host=$('balanceReport');if(!host)return;
 const w=normalizeStressBalance(state.stressBalance),groups=state.baskets.filter(b=>b.mode==='spread'),candidate=state.candidates[state.activeCandidate];
 host.innerHTML='';if(!candidate||(!w.enabled&&!groups.length))return;
 const students=activeStudents(),k=state.classCount;
 const gap=values=>Math.max(...values)-Math.min(...values);
 const rowsFor=c=>stressRoomStats(students,c.assign,k,w);
 const groupCounts=(g,c)=>Array.from({length:k},(_,i)=>g.members.filter(id=>c.assign[id]===i+1).length);
 const sheetRows=c=>{
  const rows=rowsFor(c);
  return [['반','인원',...(w.enabled?['점수 합계','9~10점','0점','미입력',...(w.custom?['지정 구간 '+w.min+'~'+w.max+'점']:[])]:[]),...groups.map(g=>g.name)],
  ...rows.map((row,i)=>[i+1+'반',row.total,...(w.enabled?[Number(row.sum.toFixed(2)),row.high,row.zero,row.missing,...(w.custom?[row.custom]:[])]:[]),...groups.map(g=>groupCounts(g,c)[i])])];
 };
 const summaryRows=[['편성안',...(w.enabled?['총점 차','9~10점 인원 차','0점 인원 차','미입력 인원 차',...(w.custom?['지정 구간 인원 차']:[])]:[]),...groups.map(g=>g.name+' 인원 차')],
 ...state.candidates.map((c,i)=>{const rows=rowsFor(c);return ['편성안 '+String.fromCharCode(65+i),...(w.enabled?['sum','high','zero','missing',...(w.custom?['custom']:[])].map(key=>Number(gap(rows.map(r=>r[key])).toFixed(2))):[]),...groups.map(g=>gap(groupCounts(g,c)))]})];
 const origins=[...new Set(students.map(s=>s.oldClass||'미입력'))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
 const originRows=c=>[['기존 반',...Array.from({length:k},(_,i)=>i+1+'반'),'합계'],...origins.map(origin=>{const counts=Array.from({length:k},(_,i)=>students.filter(s=>(s.oldClass||'미입력')===origin&&c.assign[s.id]===i+1).length);return [origin,...counts,counts.reduce((a,b)=>a+b,0)]})];
 const checkRows=[['편성안','필수 분리·고정 위반','최대한 분리 및 선호 상한 위반'],...state.candidates.map((c,i)=>['편성안 '+String.fromCharCode(65+i),validateAssignment(students,allocationPairs(state.students,hardSeparationPairs()),c.assign,{}).length,validateAssignment(students,allocationSoftPairs(state.students,buildBasketPairs([],state.baskets)),c.assign,state.capRules).length])];
 const table=rows=>'<div class="report"><table><thead><tr>'+rows[0].map(x=>'<th>'+escapeHtml(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(x=>'<td>'+escapeHtml(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 host.innerHTML='<details open class="merged-details"><summary>지원 점수 · 그룹별 분산 현황 (교사용)</summary><div class="merged-details-body"><p class="helper">총점과 인원 차이가 작을수록 고른 편성의 참고 지표입니다. 미입력은 점수 합계에서 제외됩니다. 각 그룹은 필수 분리와 별개의 균등 분산 목표입니다.</p>'+table(sheetRows(candidate))+'<h3>편성안별 차이</h3>'+table(summaryRows)+'<h3>기존 반별 분산</h3>'+table(originRows(candidate))+'<h3>조건 검증</h3>'+table(checkRows)+'<button type="button" id="exportBalanceWorkbook" class="btn soft">교사용 분석 엑셀 저장</button></div></details>';
 $('exportBalanceWorkbook').onclick=()=>{try{
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(summaryRows),'편성안 비교');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(checkRows),'조건 검증');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(originRows(candidate)),'기존반 분산');
  state.candidates.forEach((c,i)=>XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(sheetRows(c)),'편성안 '+String.fromCharCode(65+i)));
  XLSX.writeFile(book,'반편성_교사용_분산분석.xlsx',{bookType:'xlsx',compression:true});
 }catch{toast('분석 엑셀을 만들지 못했습니다.')}};
}
