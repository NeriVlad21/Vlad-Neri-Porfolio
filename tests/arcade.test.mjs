import test from 'node:test';
import assert from 'node:assert/strict';
import {paths} from '../public/assets/merge-deck.js';
import {moveBoardMatrix} from '../public/assets/portfolio-logic.js';
import {interpret} from '../public/assets/crew.js';

test('Animation destinations match Classic 2048 in all directions without double merges',()=>{
  const board=[[2,2,2,2],[0,4,4,8],[2,2,4,0],[0,0,4,8]];
  const before=board.flat();
  for(const dir of ['left','right','up','down']){
    const tracks=paths(before,dir);
    const expected=moveBoardMatrix(board,dir).board.flat();
    const seen=new Set();
    const result=Array(16).fill(0);
    for(const [to,from] of tracks){
      assert.ok(from.length<=2);
      for(const k of from){
        assert.ok(!seen.has(k));
        seen.add(k);
        assert.equal(before[k],before[from[0]]);
        result[to]+=before[k];
      }
    }
    assert.deepEqual(result,expected);
  }
});

test('Asking a robot to play Asteroid Run does not start a flight',()=>{
  const opts={key:'pixel',apps:[],projects:[],stations:{},routes:[],scene:{},travel:()=>assert.fail('unexpected travel')};
  assert.equal(interpret('play asteroid run',{},opts),undefined);
  assert.equal(interpret('launch the asteroid belt game',{},opts),undefined);
  assert.equal(interpret('which game is right for me?',{},opts),undefined);
  assert.match(interpret('play rock paper scissors',{},opts),/First to three/);
});
