/* Reusable room geometry. Students and seat restrictions are never part of a template. */
(function(root){
  'use strict';
  const limit=12;
  const catalog=[
    {id:'individual',name:'개별 줄 배치',description:'칠판을 보는 기본 줄'},
    {id:'pair',name:'짝꿍 배치',description:'두 자리씩 나란히'},
    {id:'group4',name:'4인 모둠',description:'2 × 2 모둠과 통로'},
    {id:'group6',name:'6인 모둠',description:'3 × 2 모둠과 통로'},
    {id:'islands',name:'섬모둠',description:'모둠 사이에 넓은 통로'},
    {id:'centerAisle',name:'가운데 통로',description:'양쪽으로 나뉜 두 구역'},
    {id:'uShape',name:'ㄷ자 토론',description:'칠판 쪽을 열어 둔 배치'},
    {id:'ring',name:'원형 모임',description:'가운데를 둥글게 비우기'},
    {id:'staggered',name:'지그재그',description:'한 칸씩 어긋난 줄'},
    {id:'frontOpen',name:'앞쪽 활동 공간',description:'칠판 앞 가운데 비우기'},
    {id:'blank',name:'빈 교실',description:'원하는 곳에 책상부터 놓기'}
  ];
  const layouts=['individual','pair','group4','group6'];
  const dimension=n=>Number.isInteger(n)&&n>0&&n<=limit;
  const origin=n=>Number.isInteger(n)?Math.max(-limit,Math.min(limit,n)):0;
  function geometry(raw){
    if(!raw||!dimension(raw.cols)||!dimension(raw.rows))return null;
    const total=raw.cols*raw.rows;
    if(!Array.isArray(raw.activeSeats)||raw.activeSeats.length!==total)return null;
    const clusters=raw.clusterSlots;
    return {
      cols:raw.cols,rows:raw.rows,activeSeats:raw.activeSeats.map(Boolean),
      layout:layouts.includes(raw.layout)?raw.layout:'individual',
      originCol:origin(raw.originCol),originRow:origin(raw.originRow),
      clusterSlots:clusters&&typeof clusters==='object'?Object.fromEntries(
        Object.entries(clusters).filter(([index,group])=>/^\d+$/.test(index)&&Number(index)<total&&
          typeof group==='string'&&/^g-\d{1,3}(?:-\d{1,3})?$/.test(group))
      ):null
    };
  }
  function build(id,count){
    if(!catalog.some(item=>item.id===id))return null;
    const target=Number(count);
    if(id!=='blank'&&(!Number.isInteger(target)||target<1||target>limit*limit))return null;
    if(id==='blank')return geometry({cols:5,rows:3,activeSeats:Array(15).fill(false)});
    const unit=id==='group6'?3:['pair','group4','islands'].includes(id)?2:0;
    const depth=unit&&id!=='pair'?2:1;
    const gap=id==='islands'?2:1;
    if(unit){
      const totalGroups=Math.ceil(target/(unit*depth));
      const rowGap=depth>1?gap:0;
      let selected=null;
      for(let across=1;across*unit+(across-1)*gap<=limit;across++){
        const down=Math.ceil(totalGroups/across);
        const cols=across*unit+(across-1)*gap,rows=down*depth+(down-1)*rowGap;
        if(rows>limit)continue;
        const score=cols*rows+Math.abs(cols/rows-1.65)*3+(across===1&&totalGroups>1?10:0);
        if(!selected||score<selected.score)selected={across,cols,rows,score};
      }
      if(!selected)return null;
      const {across,cols,rows}=selected;
      const activeSeats=Array(cols*rows).fill(false),clusterSlots={};
      let n=0;
      for(let g=0;g<totalGroups;g++){
        const y=Math.floor(g/across)*(depth+rowGap),x=g%across*(unit+gap);
        for(let r=0;r<depth;r++)for(let c=0;c<unit&&n<target;c++,n++){
          const i=(y+r)*cols+x+c;activeSeats[i]=true;clusterSlots[i]='g-'+g;
        }
      }
      return geometry({cols,rows,activeSeats,clusterSlots,layout:id==='islands'?'group4':id});
    }
    let selected=null;
    for(let rows=3;rows<=limit;rows++)for(let cols=5;cols<=limit;cols++){
      if(id==='ring'&&(cols<5||rows<5))continue;
      const candidates=[];
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const x=(2*col-cols+1)/(cols-1),y=(2*row-rows+1)/(rows-1);
        const radius=x*x+y*y;
        const use=id==='centerAisle'?col!==Math.floor(cols/2):
          id==='uShape'?col===0||col===cols-1||row===rows-1:
          id==='ring'?radius>=.62&&radius<=1.35:
          id==='staggered'?(row+col)%2===0:
          id==='frontOpen'?row>=2||col<2||col>=cols-2:true;
        if(use)candidates.push({index:row*cols+col,angle:Math.atan2(y,x)});
      }
      if(candidates.length<target)continue;
      const ratio=id==='ring'?1.15:id==='uShape'?1.35:1.5;
      const score=cols*rows+2.1*Math.abs(cols-rows*ratio)+(id==='centerAisle'&&cols%2===0?7:0);
      if(!selected||score<selected.score)selected={cols,rows,candidates,score};
    }
    if(!selected)return null;
    const {cols,rows,candidates}=selected,activeSeats=Array(cols*rows).fill(false);
    if(id==='ring')candidates.sort((a,b)=>a.angle-b.angle);
    const distributed=['ring','uShape','centerAisle'].includes(id);
    for(let n=0;n<target;n++){
      const offset=distributed?Math.floor((n+.5)*candidates.length/target):n;
      activeSeats[candidates[offset].index]=true;
    }
    return geometry({cols,rows,activeSeats,clusterSlots:{}});
  }
  const api=Object.freeze({catalog:Object.freeze(catalog),geometry,build});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ClassroomSeatingTemplates=api;
})(typeof window==='object'?window:globalThis);
