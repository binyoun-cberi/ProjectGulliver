'use strict';
importScripts('./class-planner-quick-engine.js?v=1');
self.onmessage = event => {
  try { self.postMessage(self.ClassPlannerQuick.solve(event.data)); }
  catch { self.postMessage({status:'error',message:'계산 중 오류가 발생했어요. 입력을 확인하고 다시 시도해 주세요.'}); }
};
