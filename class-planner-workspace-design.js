/* Read-only visual summaries and local presentation state. No allocation or storage changes. */
const plannerExpandedBaskets=new Set();
function plannerRoomComposition(rows){
 const gap=key=>rows.length?Math.max(...rows.map(r=>r[key]))-Math.min(...rows.map(r=>r[key])):0;
 return {total:rows.reduce((n,r)=>n+r.total,0),countGap:gap('total'),sumGap:gap('sum'),highGap:gap('high'),zeroGap:gap('zero'),missing:rows.reduce((n,r)=>n+r.missing,0),
  rooms:rows.map(r=>({...r,mid:Math.max(0,r.total-r.high-r.zero-r.missing)}))};
}
function renderPlannerResultSummary(){
 const host=$('plannerResultSummary');if(!host)return;
 const candidate=state.candidates[state.activeCandidate];host.hidden=!candidate;
 if(!candidate){host.innerHTML='';return}
 const students=activeStudents(),k=state.classCount,w=normalizeStressBalance(state.stressBalance);
 const composition=plannerRoomComposition(stressRoomStats(students,candidate.assign,k,w));
 const hard=validateAssignment(students,allocationPairs(state.students,hardSeparationPairs()),candidate.assign,{}).length+twinAssignmentProblems(state.twinGroups,candidate.assign).filter(s=>s.includes('같은 반')).length;
 const missingAssignment=students.length-composition.total;
 const soft=validateAssignment(students.map(s=>s.fixed?{...s,fixed:0}:s),allocationSoftPairs(state.students,buildBasketPairs([],state.baskets)),candidate.assign,state.capRules).length;
 const fmt=n=>String(Number(n.toFixed(2)));
 const cards=[['편성 인원',composition.total+'명',k+'개 반 · 전체 '+students.length+'명',missingAssignment?'warning':''],['반별 인원 차',composition.countGap+'명','가장 많은 반 − 적은 반',composition.countGap>1?'warning':''],['필수 조건 위반',hard+'건',missingAssignment?'미배정 '+missingAssignment+'명 · 확인 필요':hard?'분리·고정 관계 확인':'분리·고정·동반 조건 확인',hard||missingAssignment?'warning':'good'],['권장 조건 위반',soft+'건','최대한 분리·선호 상한',soft?'warning':'']];
 if(w.enabled)cards.push(['지원 점수 총합 차',fmt(composition.sumGap)+'점','미입력 '+composition.missing+'명 제외',''],['9~10점 / 0점 인원 차',composition.highGap+' / '+composition.zeroGap+'명','각 구간의 최대 − 최소','']);
 const legend=[['high','9~10점'],['mid','0 초과~9점 미만'],['zero','0점'],['missing','미입력·범위 외']];
 const roomMarkup=w.enabled?'<div class="planner-room-overview">'+composition.rooms.map((row,i)=>{
  const values=[row.high,row.mid,row.zero,row.missing];
  return '<article class="planner-room"><div class="planner-room-head"><strong>'+escapeHtml(displayClass(i+1))+' · '+row.total+'명</strong><b>'+(row.total===row.missing?'—':fmt(row.sum)+'점')+'</b></div>'+
  '<div class="planner-room-bar" role="img" aria-label="'+escapeHtml(legend.map((l,j)=>l[1]+' '+values[j]+'명').join(', '))+'">'+legend.map((l,j)=>values[j]?'<span class="planner-score-'+l[0]+'" style="flex:'+values[j]+'"></span>':'').join('')+'</div>'+
  '<div class="planner-room-meta">9~10점 '+row.high+' · 0점 '+row.zero+(row.missing?' · 미입력 '+row.missing:'')+'</div></article>';
 }).join('')+'</div><div class="planner-score-legend">'+legend.map(l=>'<span><i class="planner-score-'+l[0]+'" aria-hidden="true"></i>'+l[1]+'</span>').join('')+'</div>':'';
 host.innerHTML='<div class="planner-summary-heading"><h3>편성 균형 한눈에</h3><small>편성안 '+String.fromCharCode(65+state.activeCandidate)+' · 현재 배정 기준</small></div>'+
 '<div class="planner-kpis">'+cards.map(([label,value,desc,status])=>'<article class="planner-kpi" data-state="'+status+'"><span>'+escapeHtml(label)+'</span><strong>'+escapeHtml(value)+'</strong><small>'+escapeHtml(desc)+'</small></article>').join('')+'</div>'+roomMarkup;
}
function plannerCandidateMiniLabel(candidate){
 const students=activeStudents(),k=state.classCount;
 const hard=validateAssignment(students,allocationPairs(state.students,hardSeparationPairs()),candidate.assign,{}).length+twinAssignmentProblems(state.twinGroups,candidate.assign).filter(s=>s.includes('같은 반')).length;
 const soft=validateAssignment(students.map(s=>s.fixed?{...s,fixed:0}:s),allocationSoftPairs(state.students,buildBasketPairs([],state.baskets)),candidate.assign,state.capRules).length;
 const stats=plannerRoomComposition(stressRoomStats(students,candidate.assign,k,state.stressBalance));
 return '필수 '+hard+'건 · 권장 '+soft+'건'+(state.stressBalance.enabled?' · 총점 차 '+Number(stats.sumGap.toFixed(2))+'점':' · 인원 차 '+stats.countGap+'명');
}
function installPlannerWorkspaceDesign(){
 const notice=$('basketNotice');
 if(notice)notice.insertAdjacentHTML('afterend','<div class="planner-basket-guide" aria-label="바구니 유형"><span><i aria-hidden="true"></i>필수 분리</span><span><i aria-hidden="true"></i>최대한 분리</span><span><i aria-hidden="true"></i>균등 분산</span></div>');
 const criteria=$('openRosterCriteria');
 if(criteria)criteria.addEventListener('click',()=>{
  const details=$('rosterAdvanced');details.open=true;details.querySelector('summary')?.focus({preventScroll:true});details.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 });
 $('basketGrid').addEventListener('click',e=>{
  const button=e.target.closest('[data-basket-toggle]');if(!button)return;
  const card=button.closest('.basket-card'),id=button.dataset.basketToggle;
  const expanded=!plannerExpandedBaskets.has(id);
  if(expanded)plannerExpandedBaskets.add(id);else plannerExpandedBaskets.delete(id);
  card.classList.toggle('is-expanded',expanded);button.setAttribute('aria-expanded',String(expanded));button.textContent=expanded?'학생 목록 접기':'나머지 '+button.dataset.extra+'명 펼치기';
 });
}
