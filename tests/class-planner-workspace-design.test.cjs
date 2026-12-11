'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','class-planner-workspace-design.js'),'utf8');
const composition=new Function(source+'\nreturn plannerRoomComposition;')();
test('visual score composition separates zero, positive, high and missing counts',()=>{
 const actual=composition([{total:21,sum:85,high:3,zero:6,missing:1},{total:20,sum:84,high:4,zero:5,missing:0}]);
 assert.equal(actual.total,41);assert.equal(actual.countGap,1);assert.equal(actual.sumGap,1);
 assert.equal(actual.highGap,1);assert.equal(actual.zeroGap,1);assert.equal(actual.missing,1);
 assert.equal(actual.rooms[0].mid,11);assert.equal(actual.rooms[1].mid,11);
 for(const r of actual.rooms)assert.equal(r.high+r.mid+r.zero+r.missing,r.total);
});
test('workspace keeps empty state safe and calculates without mutating input',()=>{
 assert.deepEqual(composition([]),{total:0,countGap:0,sumGap:0,highGap:0,zeroGap:0,missing:0,rooms:[]});
 const rows=Object.freeze([Object.freeze({total:2,sum:0,high:0,zero:1,missing:1})]);
 assert.equal(composition(rows).rooms[0].mid,0);
 assert.equal(rows[0].mid,undefined);
});
