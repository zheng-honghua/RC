import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,startGame,orderBot,observe,tick} from './game.mjs';
import {overlaps} from './navigation.mjs';

function setup(side='red'){
  const g=createGame();
  startGame(g);
  for(let i=0;i<150;i++)tick(g,.05);
  for(const t of g.towers){
    t.layers=['box','box','cap'].map(kind=>({kind,owner:side==='red'?'blue':'red'}));
  }
  const b=g.teams[side].br;
  const send=id=>orderBot(g,side,'br','flip:'+id);
  function finish(){
    while(b.queue.length&&g.phase==='running'){
      tick(g,.05);
      assert(!overlaps(g.teams.red.br.pos,g.teams.blue.br.pos));
    }
    assert.equal(g.phase,'running');
  }
  return {g,b,send,finish};
}

for(const side of ['red','blue'])test(side+' BR 可连续翻转全部公共塔',()=>{
  const {g,send,finish}=setup(side);
  const ids=g.towers.filter(t=>!t.private).map(t=>t.id);
  for(const id of ids)send(id);
  assert.deepEqual(observe(g,side,'br').flips,ids);
  assert.throws(()=>send(ids[0]),/队列/);
  assert.throws(()=>send('r1'));
  finish();
  for(const t of g.towers)assert.equal(t.layers[2].owner===side,!t.private);
});
test('单次翻顶后原地接令，无冷却或折返',()=>{
  const {g,b,send,finish}=setup();
  send('b3');finish();
  assert.deepEqual(b.pos,[62,66]);
  const start=g.elapsed;
  send('b4');finish();
  assert.deepEqual(b.pos,[62,44]);
  assert(g.elapsed-start<4);
});
test('排队目标失效时跳过，重试清空队列',()=>{
  const {g,send,finish}=setup();
  send('b3');send('b4');send('north');
  g.towers.find(t=>t.id==='b4').layers[2].owner='red';
  finish();
  assert(g.events.some(e=>e.text.includes('跳过 b4')));
  assert.equal(g.towers.find(t=>t.id==='north').layers[2].owner,'red');
  send('r3');send('south');
  orderBot(g,'red','br','retry');
  assert.deepEqual(observe(g,'red','br').flips,[]);
});
