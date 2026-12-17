import * as T from 'three'
import {Game,dt,clamp} from './game.ts'
import {scene,renderer,cam,renderWorld,box,steel,orange} from './world.ts'
const $=(id:string)=>document.getElementById(id)!
const canvas=renderer.domElement,menu=document.querySelector('main')!
let g=new Game(),mode='title',ko=localStorage.lang==='ko',sound=localStorage.audio!=='off',shake=localStorage.shake!=='off'
const strings:Record<string,string[]>={
play:['Play','시작'],pause:['PAUSED','일시정지'],resume:['Resume','계속하기'],win:['EXTRACTED','탈출 성공'],again:['Retry','다시 하기'],
space:['Move to a wider area','더 넓은 곳으로 이동하세요'],near:['Move closer to the terminal','단말기에 접근하세요'],human:['Switch to HUMAN • 2','2번으로 HUMAN 전환'],open:['Shield disabled','방어막 해제'],locked:['Locked • Enter the MICRO vent','잠금 유지 · MICRO 정비구로 진입하세요'],titan:['Switch to TITAN • 3','3번으로 TITAN 전환'],crack:['Armor cracked • One more hit','장갑 균열 · 한 번 더 타격하세요'],
vent:['Enter the vent as MICRO • 1','1번 MICRO로 정비구 침투'],terminal:['Disable shield • HUMAN + E','HUMAN으로 단말기 작동 · E'],gate:['Break Gate 07 • TITAN + LMB','TITAN으로 07번 문 파괴 · 좌클릭'],exit:['Return to the exit pad','탈출 패드로 귀환'],
keys:['WASD  Move    ·    Mouse  Look    ·    Space  Jump    ·    E  Use    ·    LMB  Punch    ·    Esc  Pause    ·    R  Reset','WASD 이동  ·  마우스 시점  ·  Space 점프  ·  E 작동  ·  좌클릭 주먹  ·  Esc 일시정지  ·  R 초기화'],
use:['E   Disable shield','E   방어막 해제'],audio:['Sound','소리'],shake:['Shake','흔들림'],changes:['Size changes','변신 횟수'],time:['Time','소요 시간'],error:['Click again to capture mouse','다시 클릭해 마우스를 잠그세요']}
const t=(k:string)=>strings[k]?.[+ko]??k
let audio:AudioContext|undefined,master:GainNode,hum:GainNode
function init(){
 if(!audio){audio=new AudioContext();master=audio.createGain();master.connect(audio.destination)
 hum=audio.createGain();hum.gain.value=0;hum.connect(master);const o=audio.createOscillator();o.type='triangle';o.frequency.value=59;o.connect(hum);o.start()}
 master.gain.value=+sound;void audio.resume()
}
const playing=new Set<OscillatorNode>()
function tone(freq:number,duration=.26,vol=.16,type:OscillatorType='sine'){
 if(!audio||!sound)return
 const a=audio,o=a.createOscillator(),gain=a.createGain(),now=a.currentTime
 o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*.43,now+duration);gain.gain.setValueAtTime(vol,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration)
 playing.add(o);o.onended=()=>playing.delete(o);o.connect(gain);gain.connect(master);o.start();o.stop(now+duration)
}
const parts=Array.from({length:54},(_,i)=>({m:box(scene,i<12?steel:0xe1ba90,0,0,0,1,1,1),v:new T.Vector3(),life:0}))
function fx(e:string){
 if(e==='break'||e==='step'){
 tone(e==='step'?82:98,.65,.55,'triangle')
 parts.forEach(({m,v},i)=>{
 if(e==='step'&&i<42)return
 const panel=i<12
 m.position.set(e==='step'?g.x:panel?(i%4-1.5)*3:Math.random()*12-6,e==='step'?.1:panel?Math.floor(i/4)*4.6+2.3:1,e==='step'?g.z:0)
 m.scale.setScalar(.1+Math.random()*.55);if(panel)m.scale.set(2.97,4.55,.52)
 v.set((Math.random()-.5)*10,Math.random()*6,(Math.random()-.5)*14);parts[i].life=panel?1.4:.55;m.rotation.set(0,0,0)
 })
 }
 if(['block','metal','break'].includes(e)){tone(324,.61,.24,'triangle');tone(805,.45,.13)}
 if(e==='shift')tone(540,.36)
 if(e==='open'||e==='win'){tone(1320,.65);tone(990,.72)}
 if(e==='swing')tone(155,.18)
}
const keys=new Set<string>()
function clear(){keys.clear()}
function show(){
 const end=mode==='win',title=mode==='title'
 menu.hidden=mode==='run';$('hud').hidden=!menu.hidden
 menu.classList.toggle('short',!title)
 document.documentElement.lang=ko?'ko':'en'
 if(!title)document.querySelector('h1')!.textContent=t(mode)
 $('play').textContent=t(title?'play':end?'again':'resume')
 $('result').innerHTML=end?t('time')+' '+g.time.toFixed(2)+' s<br>'+t('changes')+' '+g.changes:''
 for(const [id,on] of [['audio',sound],['shake',shake]] as const)$(id).textContent=t(id)+' '+(ko?(on?'켜짐':'꺼짐'):(on?'ON':'OFF'))
 $('ko').className=ko?'active':'';$('en').className=!ko?'active':''
 $('keys').textContent=t('keys')
}
for(const id of ['ko','en','audio','shake'])$(id).onclick=()=>{
 if(id==='audio'){sound=!sound;localStorage.audio=sound?'on':'off';if(audio)master.gain.value=+sound}
 else if(id==='shake'){shake=!shake;localStorage.shake=shake?'on':'off'}
 else{localStorage.lang=id;ko=id==='ko'}
 show()
}
function reset(){clear();g=new Game();for(const p of parts)p.life=0;bank=0;for(const o of playing)o.stop();playing.clear();if(audio)hum.gain.value=0}
$('play').onclick=()=>{init();canvas.requestPointerLock()?.catch(()=>{$('result').textContent=t('error')})}
function pause(){
 if(mode!=='run')return
 mode='pause';clear();show();document.exitPointerLock();void audio?.suspend()
}
document.onpointerlockchange=()=>{
 if(document.pointerLockElement===canvas){if(mode==='win')reset();clear();mode='run';show()}
 else pause()
}
window.onblur=pause
window.onkeydown=e=>{
 if(e.repeat)return
 if(mode!=='run'){if(e.code==='KeyR'&&mode!=='title'){reset();mode='pause';show();void audio?.suspend()}return}
 if(e.code==='Escape')return pause()
 if(e.code==='KeyR')return reset()
 keys.add(e.code);g.action(e.code)
}
window.onkeyup=e=>keys.delete(e.code)
document.onmousemove=e=>{if(mode==='run'){g.yaw-=e.movementX*.0024;g.pitch=clamp(g.pitch+e.movementY*.0024,-1.2,1.21)}}
canvas.onmousedown=e=>{if(mode==='run'&&!e.button)g.action('hit')}
let prev=performance.now(),bank=0
function frame(now:number){
 const delta=Math.min(.1,(now-prev)/1000);prev=now
 if(mode==='run'){
 bank+=delta
 const held=(k:string)=>+keys.has('Key'+k)
 while(bank>=dt){
 g.tick(held('D')-held('A'),held('W')-held('S'));bank-=dt
 g.events.splice(0).forEach(fx)
 for(const p of parts)if(p.life>0){p.life-=dt;p.v.y-=18*dt;p.m.position.addScaledVector(p.v,dt);p.m.rotation.x+=dt*3;p.m.rotation.z+=dt}
 }
 if(hum)hum.gain.value=g.form===0?.045:0
 if(g.stage===3){mode='win';show();document.exitPointerLock();clear()}
 }
 for(const p of parts)p.m.visible=p.life>0
 renderWorld(g,mode==='title')
 if(mode==='run'){
 if(shake&&g.freeze)cam.position.y+=Math.sin(now)*g.freeze*1.5
 const goal=g.stage===2?'exit':g.stage===1?'gate':g.passed?'terminal':'vent'
 $('objective').textContent=t(goal)+(g.stage===1?'   '+g.hits+'/2':'')
 $('clock').textContent='GATE 07   /   '+g.time.toFixed(1)+' s'
 $('toast').textContent=g.ttl>0?t(g.msg):!g.stage&&g.near?t(g.form===1?'use':'human'):''
 const p=new T.Vector3(...({vent:[9,.15,g.z>1.2?1.1:-1.3],terminal:[9,1.65,-4],gate:[0,7,-1],exit:[0,.4,21]}[goal]))
 const distance=p.distanceTo(new T.Vector3(g.x,g.y,g.z))
 const pin=$('pin');p.project(cam)
 pin.textContent=(p.z>1?(p.x>0?'◀ ':'▶ '):'◆ ')+distance.toFixed(1)+' m'
 pin.style.left=clamp(p.z>1?(p.x>0?5:95):50+p.x*50,5,95)+'%'
 pin.style.top=clamp(p.z>1?47:45-p.y*50,19,70)+'%'
 pin.hidden=distance<1.8
 const sizes=['MICRO','HUMAN','TITAN'].map((k,i)=>'<span class="'+(g.target===i?'active':'')+'">'+(i+1)+'　'+k+'</span>').join('')
 if($('sizes').innerHTML!==sizes)$('sizes').innerHTML=sizes
 }
 renderer.render(scene,cam);requestAnimationFrame(frame)
}
show();requestAnimationFrame(frame)
