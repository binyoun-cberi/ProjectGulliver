/* One site frame for worksheets and classroom tools. */
(() => {
  'use strict';
  // Keep the release number aligned with package.json when publishing a new site release.
  const release = Object.freeze({version:'1.2.0', date:'2026-10-24', changes:['과학 17개 영역에 자료 해석 문항 104개 추가', '관찰 그림·비교표·그래프를 읽는 문제지', '같은 학습 목표의 반복과 정답 노출 개선']});
  const file = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  const sections = [
    ['home', '홈', 'index.html'], ['worksheet', '문제지', '문제지 만들기.html'], ['tools', '교사 도구', 'index.html?view=tools'],
    ['classroom', '우리 반', '우리반.html']
  ];
  const principal = {'index.html':'home', '문제지 만들기.html':'worksheet', '받아쓰기.html':'worksheet', '말하기.html':'worksheet', '우리반.html':'classroom'};
  // Classroom vocabulary: the same fixed SVG artwork in catalog and tool titles.
  const motifs=Object.freeze({
    board:'<rect x="3" y="4" width="26" height="19" rx="2" fill="#c39b70"/><rect x="5.5" y="6.5" width="21" height="14" rx="1" fill="#345d4a"/><path d="M9 10h13M9 13h10M9 16h6" stroke="#f2f3df"/><path d="M4 24h24" stroke="#a27e56"/><path d="M23 20h3" stroke="#fff9ed"/>',
    desk:'<rect x="12" y="3" width="10" height="10" rx="2" fill="#9db6a0"/><path d="M13 13v4M21 13v4" stroke="#657d70"/><rect x="4" y="13" width="24" height="6" rx="1.5" fill="#d9b88d"/><path d="M7 19v9M25 19v9M9 23h14" stroke="#657d70"/><path d="M5 18h22" stroke="#ad895e"/>',
    rooms:'<rect x="2.5" y="5" width="12" height="22" rx="2" fill="#e5eee2" stroke="#70917e"/><rect x="17.5" y="5" width="12" height="22" rx="2" fill="#e5eee2" stroke="#70917e"/><path d="M5 9h7M20 9h7" stroke="#345d4a"/><path d="M5 14h3m2 0h2M5 19h3m2 0h2m8-5h3m2 0h2m-7 5h3m2 0h2" stroke="#b18b62" stroke-width="3"/>',
    shelf:'<rect x="4" y="3" width="24" height="26" rx="2" fill="#c8a57e"/><path d="M6 6h20v9H6zM6 18h20v8H6z" fill="#f5e9d8"/><path d="M9 7v7m4-6v6m5-7v7m5-6v6M9 19v6m5-7v7m5-6v6m4-7v7" stroke="#6f9983" stroke-width="2.8"/><path d="M6 16h20" stroke="#a7835d"/>',
    lectern:'<path d="M7 12h18l3 5H4z" fill="#dfc29c"/><rect x="7" y="17" width="18" height="12" rx="1.5" fill="#c3a17a"/><path d="M11 20h10v6H11z" fill="#e8d2b5"/><path d="M17 12V6l5-3" stroke="#607a6d"/><circle cx="23" cy="3" r="1.7" fill="#607a6d"/>',
    monitor:'<rect x="3" y="4" width="26" height="19" rx="2" fill="#607a6d"/><rect x="5.5" y="6.5" width="21" height="14" rx="1" fill="#dbe9e1"/><rect x="8" y="9" width="7" height="9" rx="1" fill="#9db6a0"/><path d="M18 10h6m-6 4h6m-6 4h4" stroke="#fff"/><path d="M16 23v5M10 28h12" stroke="#607a6d" stroke-width="2.5"/>',
    notebook:'<rect x="7" y="3" width="20" height="26" rx="2" fill="#c5a27c"/><rect x="5" y="3" width="19" height="24" rx="2" fill="#fffdf5" stroke="#b2c3b6"/><path d="M10 5v20" stroke="#d0a298"/><path d="M13 9h8m-8 5h8m-8 5h8" stroke="#87a99b"/><path d="M3 7h5M3 13h5M3 19h5M3 25h5" stroke="#658273"/>',
    clock:'<circle cx="16" cy="16" r="13" fill="#d9b88d"/><circle cx="16" cy="16" r="10.5" fill="#fffdf5"/><path d="M16 7v2m0 14v2M7 16h2m14 0h2M16 11v5l4 3" stroke="#345d4a" stroke-width="1.8"/>',
    notice:'<rect x="4" y="3" width="24" height="26" rx="2" fill="#c4a17a"/><rect x="7" y="6" width="18" height="20" rx="1" fill="#f5eadb"/><rect x="9" y="9" width="6" height="7" rx="1" fill="#a4bda5"/><rect x="17" y="9" width="6" height="12" rx="1" fill="#fffdf5"/><rect x="9" y="18" width="6" height="5" rx="1" fill="#d6b779"/><circle cx="12" cy="9" r="1" fill="#345d4a"/>',
    ballot:'<rect x="6" y="14" width="20" height="14" rx="2" fill="#9db6a0"/><path d="M6 14l3-4h14l3 4" fill="#c8d8cb"/><path d="M11 14h10" stroke="#345d4a"/><path d="M12 3l11 3-3 11-11-3z" fill="#fffdf5" stroke="#b2c3b6"/><path d="M13 8l2 2 4-3" stroke="#345d4a"/>',
    game:'<rect x="4" y="5" width="24" height="22" rx="4" fill="#dce9df" stroke="#729784"/><path d="M10 12v8m-4-4h8" stroke="#345d4a" stroke-width="2.5"/><circle cx="21" cy="13" r="2" fill="#b58b62"/><circle cx="24" cy="18" r="2" fill="#729784"/>',
    cards:'<rect x="4" y="5" width="19" height="23" rx="2" fill="#d7ba96"/><rect x="9" y="3" width="19" height="23" rx="2" fill="#fffdf5" stroke="#9db6a0"/><path d="M13 10h11m-11 5h8m-8 5h10" stroke="#587e6a"/>',
    bus:'<rect x="3" y="7" width="26" height="18" rx="4" fill="#d7b578"/><path d="M6 10h5v7H6zm8 0h5v7h-5zm8 0h4v7h-4z" fill="#dce9e4"/><circle cx="9" cy="25" r="3" fill="#607a6d"/><circle cx="23" cy="25" r="3" fill="#607a6d"/>'
  });
  const motifByFile=Object.freeze({
    'index.html':'board','문제지 만들기.html':'notebook','받아쓰기.html':'notebook','말하기.html':'lectern','우리반.html':'notice',
    '분수 실험실.html':'cards','시간 도구.html':'clock','토너먼트 메이커.html':'game','자리 배정 프로그램.html':'desk','QR코드.html':'monitor','교실용 마피아 게임.html':'game','학급 배정 도우미.html':'notice','잡아라 오늘의 정답.html':'game','끝말잇기 게임.html':'cards','마니또 배정 도우미.html':'cards','이번 수업 알리미.html':'board','우리반 선관위.html':'ballot','칭찬 온도계.html':'notice','학급췍.html':'notice','폭탄돌리기.html':'game','버스 좌석 배치 프로그램.html':'bus','행운의 모둠 메이커.html':'rooms','로또 시뮬레이터.html':'game','범퍼 룰렛.html':'game','핀볼 레이스.html':'game','플래시퀴즈메이커.html':'cards','뚝딱교육.html':'shelf','내 미디어.html':'monitor','뚝딱영상.html':'monitor','반 편성 도우미.html':'rooms'
  });
  function motifFor(href){return motifByFile[String(href||'').split('?')[0].split('#')[0]]||'notebook'}
  function motifSvg(key){return '<svg class="gx-motif" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.4" aria-hidden="true" focusable="false">'+(Object.hasOwn(motifs,key)?motifs[key]:motifs.notebook)+'</svg>'}
  function decorateHeading(){
    if(file==='index.html'||!Object.hasOwn(motifByFile,file)||document.body.matches('.student-view,.presentation,.running'))return;
    const title=[...document.querySelectorAll('h1')].find(h=>!h.closest('.gx-header,#stage,.stage,.student-screen,.game-area,.race-area,.roulette-area,.paper,.slide-surface,#view-flash,#view-quiz,#view-match'));
    if(!title||title.querySelector('.gx-title-motif'))return;
    const mark=element('span','gx-title-motif');mark.setAttribute('aria-hidden','true');mark.innerHTML=motifSvg(motifFor(file));title.prepend(mark);title.classList.add('gx-classroom-title');
  }
  window.ClasheetClassroomDesign=Object.freeze({motifFor,motifSvg});
  let shell, actions;
  function embedded() {
    if (window.parent === window) return false;
    try {
      if (window.parent.location.origin !== location.origin) return false;
      return Boolean(window.parent.GulliverTeacherLive);
    } catch { return false; }
  }
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function releaseBadge() {
    const details=element('details','gx-release'),summary=element('summary','gx-release-label','v'+release.version);
    summary.setAttribute('aria-label','사이트 버전 '+release.version+' · 최근 변경 내용');
    summary.title='현재 화면의 사이트 버전과 최근 변경 내용';
    const panel=element('section','gx-release-panel');panel.setAttribute('aria-label','사이트 버전 정보');
    panel.append(element('strong','','클라시트 v'+release.version));
    const date=element('time','','업데이트 · '+release.date.replaceAll('-','.'));date.dateTime=release.date;panel.append(date);
    const heading=element('p','','최근 변경 내용'),list=element('ul');for(const change of release.changes)list.append(element('li','',change));panel.append(heading,list);details.append(summary,panel);
    details.addEventListener('toggle',()=>{if(details.open)shell?.querySelectorAll('.gx-worksheet-picker[open]').forEach(picker=>{picker.open=false})});
    details.addEventListener('keydown',e=>{if(e.key==='Escape'){details.open=false;summary.focus()}});
    document.addEventListener('click',e=>{if(!details.contains(e.target))details.open=false});
    return details;
  }
  function mount(options = {}) {
    if (!document.body || embedded()) return null;
    if (shell?.isConnected) return {shell, actions};
    document.body.classList.add('gx-app');
    document.body.dataset.gxPage = principal[file] || 'tool';
    // Remove the previous floating frame if an older caller ran first.
    document.querySelectorAll('.gulliver-shell:not(.gx-header)').forEach(node => node.remove());
    shell = element('header', 'gx-header gulliver-shell');
    shell.id = 'gulliverAppHeader';
    const inner = element('div', 'gx-header-inner');
    const brand = element('a', 'gx-brand'); brand.href = 'index.html';
    const logo = element('img'); logo.src = 'clasheet-mark.svg?v=20261023-1'; logo.alt = ''; logo.width = 30; logo.height = 30;
    brand.append(logo, element('span', '', '클라시트'));
    const nav = element('nav', 'gulliver-nav gx-nav'); nav.setAttribute('aria-label', '클라시트 주요 메뉴');
    const selected = file === 'index.html' && new URLSearchParams(location.search).get('view') === 'tools' ? 'tools' : principal[file] || 'tools';
    for (const [key, label, href] of sections) {
      if(key==='worksheet'){
        const picker=element('details','gx-worksheet-picker'),summary=element('summary','','문제지 ▾');summary.setAttribute('aria-label','문제지 과목 선택');
        if(key===selected)summary.setAttribute('aria-current','page');
        const menu=element('div','gx-subject-menu');menu.setAttribute('aria-label','문제지 과목');
        const subjects=[['korean','국어'],['math','수학'],['social','사회'],['science','과학'],['english','영어'],['hanja','한자·사자성어']];
        for(const [value,name] of subjects){const link=element('a','',name);link.href=href+'?subject='+value;link.dataset.worksheetSubject=value;
          link.onclick=e=>{if(file==='문제지 만들기.html'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();picker.open=false;window.dispatchEvent(new CustomEvent('gulliver:worksheet-subject',{detail:{subject:value}}));summary.focus();}};menu.append(link)}
        const dictation=element('a','','국어 받아쓰기');dictation.href='받아쓰기.html?subject=korean';menu.append(dictation);
        const englishDictation=element('a','','영어 받아쓰기');englishDictation.href='받아쓰기.html?subject=english';menu.append(englishDictation);
        const speaking=element('a','','국어 말하기');speaking.href='말하기.html?language=korean';menu.append(speaking);const englishSpeaking=element('a','','영어 스피킹');englishSpeaking.href='말하기.html?language=english';menu.append(englishSpeaking);
        picker.append(summary,menu);nav.append(picker);
        picker.addEventListener('toggle',()=>{if(picker.open)shell?.querySelectorAll('.gx-release[open]').forEach(badge=>{badge.open=false})});
        document.addEventListener('click',e=>{if(!picker.contains(e.target))picker.open=false});
        picker.addEventListener('keydown',e=>{if(e.key==='Escape'){picker.open=false;summary.focus()}});
        continue;
      }
      const a = element('a', '', label); a.href = href;
      if (key === selected) a.setAttribute('aria-current', 'page');
      nav.append(a);
    }
    actions = element('div', 'gx-header-actions');
    inner.append(brand, nav, actions, releaseBadge()); shell.append(inner);
    const skip = element('a', 'gx-skip', '작업 영역으로 건너뛰기'); skip.href = '#gulliverWork'; shell.prepend(skip);
    document.body.prepend(shell);
    const work = document.querySelector('main, .page, .dashboard-container, .app, .workspace');
    if (work) {
      if (!work.id) work.id = 'gulliverWork';
      work.classList.add('gx-work-target');
      if (!work.hasAttribute('tabindex')) work.tabIndex = -1;
      skip.href = '#' + work.id;
      skip.addEventListener('click', () => work.focus({preventScroll: false}));
    }
    return {shell, actions};
  }
  function refine(root = document) {
    if (embedded()) return;
    const scopes = root === document ? [document.body] : [root];
    for (const scope of scopes) {
      if (!scope?.querySelectorAll) continue;
      // Opt in controls without changing game pieces or student displays.
      const exclude = '.gx-header, #stage, .stage, .student-screen, .game-area, .race-area, .roulette-area, #view-flash, #view-quiz, #view-match';
      for (const button of scope.querySelectorAll('button, a.btn, a.button, label.btn, label.upload')) {
        if (button.closest(exclude) || button.matches('.gx-button, #drawerShade, .scrim, .control-btn, .tool-btn, .seat, .desk, .lever, .tab, .palette-tab, .step-button, [data-view], [data-tab], [data-category], [role="tab"]')) continue;
        button.classList.add('gx-button');
        if (button.matches('.danger, .btn-danger, .gt-button--danger') || /^(全部|全体)?(전체 초기화|학급정보 지우기|기록 지우기|테마 삭제|삭제)$/.test(button.textContent.trim())) button.classList.add('gx-danger');
        else if (button.matches('.primary, .btn-primary, .primary-btn, .gt-button--primary, .gt-v61-button--primary, .create, .btn.green') || /확정$/.test(button.textContent.trim())) button.classList.add('gx-primary');
      }
      for (const field of scope.querySelectorAll('input, select, textarea')) {
        if (field.closest(exclude) || field.matches('[type="hidden"], [type="checkbox"], [type="radio"], [type="color"], [type="range"], [type="file"]')) continue;
        field.classList.add('gx-input');
      }
    }
  }
  function init() {
    if (embedded()) { document.body.classList.add('gx-embedded'); return; }
    document.title = document.title.replaceAll('뚝딱교실', '클라시트').replaceAll('매일 수업', '클라시트');
    if (!document.title.includes('클라시트')) document.title += ' · 클라시트';
    const icon = document.querySelector('link[rel="icon"]') || document.createElement('link');
    icon.rel = 'icon'; icon.type = 'image/svg+xml'; icon.href = 'clasheet-mark.svg?v=20261023-1';
    if (!icon.isConnected) document.head.append(icon);
    mount();
    const titleSelectors = {
      home: '.welcome', classroom: 'main>.hero',
      tool: '.topline, .head, .hero, main.app>header, .topbar, .dashboard-container>header, body>div>header'
    };
    const heading = document.querySelector(titleSelectors[document.body.dataset.gxPage]);
    if (heading) {
      heading.classList.add('gx-page-heading');
      const title = heading.querySelector('h1');
      if (title && !title.childElementCount) title.textContent = title.textContent.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, '');
    }
    document.querySelectorAll('.tabs').forEach(tabs => {
      if (!tabs.closest('#stage, .stage, .paper, .slide-surface')) tabs.classList.add('gx-tabs');
    });
    decorateHeading();
    refine();
    // Only newly inserted controls need opt-in; drag/clock style changes never trigger this.
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === 1 && !node.closest('.gx-header')) refine(node.parentElement);
      }
    });
    observer.observe(document.body, {childList: true, subtree: true});
  }
  window.GulliverAppShell = Object.freeze({mount, embedded, refine});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();


