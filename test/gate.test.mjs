import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../game.ts'
const go=(g,n=64,x=0,z=0)=>{for(let i=0;i<n;i++)g.tick(x,z)}
test('human blocked, micro crosses, both larger forms blocked inside',()=>{
const g=new Game();g.x=9;g.z=2;go(g,60,0,1);assert.ok(g.z>1)
g.action('Digit1');go(g);go(g,125,0,1);assert.ok(Math.abs(g.z)<.1)
for(const k of ['Digit2','Digit3']){const z=g.z;g.action(k);go(g);assert.equal(g.z,z);assert.equal(g.form,0);assert.equal(g.msg,'space')}
go(g,220,0,1);g.action('Digit2');go(g);g.action('KeyE');assert.equal(g.stage,1)
})
test('locked gate, early exit, two timed hits, reset',()=>{
let g=new Game();g.z=21;go(g);assert.equal(g.stage,0);g.z=5;g.action('Digit3');go(g);g.action('hit');go(g);assert.equal(g.hits,0)
g=new Game();g.x=9;g.z=-3;g.action('KeyE');g.x=4;g.z=-6;g.action('Digit3');go(g);g.action('hit');go(g);assert.equal(g.hits,0)
g.yaw=Math.PI;g.action('hit');g.action('hit');go(g,80);assert.equal(g.hits,1);g.action('KeyE');g.action('hit');go(g,90);assert.equal(g.stage,2)
g.x=0;go(g,350,0,1);assert.equal(g.stage,3);const time=g.time;go(g);assert.equal(g.time,time)
g=new Game();assert.equal(g.hits+g.stage+g.time+g.changes,0);assert.equal(g.form,1)
})
