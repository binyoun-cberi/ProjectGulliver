/* Export only approved display fields; workbook construction never sees internal notes. */
(function(root,factory){
  const make = factory();
  if(typeof module==='object' && module.exports)module.exports=make;
  else root.ClassPlannerQuickXlsx=make;
})(globalThis,()=> {
  'use strict';
  return function makeWorkbook(xlsx, names, assign, k, source){
    const rooms=Array.from({length:k},()=>[]);
    assign.forEach((room,i)=>rooms[room].push([String(names[i]).trim(),i+1]));
    const roomRows=rooms.flatMap((members,i)=>members.map(([name,index])=>[(i+1)+'반',name,index]));
    const book=xlsx.utils.book_new();
    // Pass string values, not cell objects, so leading '=' and similar characters stay literal.
    const roster=xlsx.utils.aoa_to_sheet([['배정 반','이름','입력 명단 순번'],...roomRows]);
    roster['!cols']=[{wch:12},{wch:24},{wch:18}];
    roster['!autofilter']={ref:'A1:C'+(roomRows.length+1)};
    xlsx.utils.book_append_sheet(book,roster,'반별 명단');
    if(source){
      const header=['기존 반 / 새 반',...rooms.map((_,i)=>(i+1)+'반'),'합계'];
      const rows=source.rows.map(row=>[String(row.label),...row.cells,row.total]);
      if(source.unknown)rows.push(['기존 반 미입력',...source.missing,source.unknown]);
      const summary=xlsx.utils.aoa_to_sheet([header,...rows,['합계',...source.totals,roomRows.length]]);
      summary['!cols']=[{wch:24},...rooms.map(()=>({wch:10})),{wch:12}];
      xlsx.utils.book_append_sheet(book,summary,'기존 반별 배정 인원');
    }
    return book;
  };
});
