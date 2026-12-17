import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{
let next,now
window.requestAnimationFrame=cb=>{next=cb;return 1}
window.advance=n=>{now??=performance.now();while(n>0){const ticks=Math.min(10,n);now+=ticks*1000/120;next(now);n-=ticks}}
})
await p.goto('http://127.0.0.1:5173')
const run=n=>p.evaluate(n=>window.advance(n),n)
const press=async(k,n=1)=>{await p.keyboard.press(k);await run(n)}
const walk=async(k,n)=>{await p.keyboard.down(k);await run(n);await p.keyboard.up(k)}
const click=async()=>{await p.locator('#play').click({force:true});await p.waitForFunction(()=>!!document.pointerLockElement,null,{polling:50});await run(2)}
const punch=async()=>{await p.mouse.down();await p.mouse.up();await run(80)}
const read=()=>p.locator('body').innerText()
await run(1);await click()
await press('3',40);await walk('w',140);await punch();assert.match(await read(),/Locked/)
await press('Escape');await p.locator('#ko').click({force:true});await click()
for(let i=0;i<3;i++)await press('r')
await walk('d',196);await walk('w',340);await press('1',41);await walk('w',126)
for(const key of ['2','3']){await press(key);assert.match(await read(),/더 넓은/)}
await walk('w',226);await press('2',43);await press('e');assert.match(await read(),/0\/2/)
await walk('a',196);await walk('w',70);await press('3',41)
await p.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:1309})))
await punch();assert.match(await read(),/1\/2/);await punch();await walk('w',326)
assert.match(await read(),/탈출 성공/);console.log(await read())
await click();assert.match(await read(),/정비구/);assert.deepEqual(errors,[])
}finally{await b.close()}
