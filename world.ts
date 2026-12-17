import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {walls,cargo,Game,clamp} from './game.ts'
export const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.01,260)
export const renderer=new T.WebGLRenderer({antialias:true})
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
window.onresize=resize;resize()
const V=T.Vector3
export const cyan=0x42ffec,orange=0xff7329,ink=0x122233,steel=0x425971,white=0xeef5f4
const fixed=new T.Group();scene.add(fixed)
export function group(p:T.Object3D,x=0,y=0,z=0){const a=new T.Group();a.position.set(x,y,z);p.add(a);return a}
const cube=new T.BoxGeometry()
export function mesh(p:T.Object3D,geo:T.BufferGeometry,c:number,x:number,y:number,z:number,lit=false){
 const m=new T.Mesh(geo,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.72}))
 m.position.set(x,y,z);m.castShadow=!lit;m.receiveShadow=!lit;p.add(m);return m
}
export function box(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number,lit=false){
 const m=mesh(p,cube,c,x,y,z,lit);m.scale.set(w,h,d);return m
}
export function label(p:T.Object3D,str:string,x:number,y:number,z:number,w:number,h:number,color='#fff3db'){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=512
 const ctx=cv.getContext('2d')!;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font='1000 400px Arial Black, Arial';ctx.fillText(str,512,272,990)
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.position.set(x,y,z);p.add(m);return m
}
scene.fog=new T.FogExp2(0xffb184,.012)
const sky=new T.Mesh(new T.SphereGeometry(180,40,24),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;void main(){
vec3 n=normalize(v);float d=distance(n,normalize(vec3(-.09,.947,-1.)));
vec3 col=mix(vec3(1.,.36,.115),vec3(.055,.17,.37),smoothstep(.16,.86,n.y));
col+=vec3(1.,.48,.2)*.06/(d+.03)+vec3(1.,.8,.6)*(1.-smoothstep(.052,.055,d));
gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`}))
scene.add(sky,new T.HemisphereLight(0xfff2ed,0x8ca5cd,1.65))
const sun=new T.DirectionalLight(0xffcc96,2.5);sun.position.set(30,39,-22);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,far:110});sun.shadow.normalBias=.018;sun.shadow.bias=-.00025;scene.add(sun)
const cv=document.createElement('canvas');cv.width=cv.height=1024
const ctx=cv.getContext('2d')!
ctx.fillStyle='#536070';ctx.fillRect(0,0,1024,1024)
for(let i=0;i<85000;i++){ctx.fillStyle=Math.random()<.5?'#18273b44':'#f2ede22c';ctx.fillRect(Math.random()*1024,Math.random()*1024,2,2)}
ctx.strokeStyle='#233440';ctx.lineWidth=4;ctx.strokeRect(0,0,1024,1024)
const ground=new T.CanvasTexture(cv);ground.colorSpace=T.SRGBColorSpace;ground.wrapS=ground.wrapT=T.RepeatWrapping;ground.repeat.set(11,14);ground.anisotropy=8
const floor=mesh(scene,new T.PlaneGeometry(44,56),white,0,0,0);floor.rotation.x=-Math.PI/2
;(floor.material as T.MeshStandardMaterial).map=ground
for(const [i,[x,y,z,w,h,d]] of walls.entries()){
 box(fixed,i>=5?0x36485a:steel,x,y+h/2,z,w,h,d)
}
for(const s of [-1,1]){
 for(let i=-26;i<=26;i+=4){
 box(fixed,ink,21.85*s,8,i,.4,16,.35)
 box(fixed,steel,21.63*s,4,i,.08,7,.27)
 if(Math.abs(i)<22)box(fixed,ink,i,8,27.85*s,.34,16,.4)
 }
 for(let x=-21;x<=21;x+=1.5)if(Math.abs(x)>6){
 box(fixed,0x304157,x,8.5,1.02*s,.075,15,.075)
 for(const y of [3,10,15])box(fixed,ink,x,y,1.04*s,1.5,.13,.1)
 }
 for(const k of [-1,1]){
 box(fixed,ink,k*6.45,8,s*1.1,.89,16,.48)
 box(fixed,orange,k*6.45,8,s*1.36,.32,15.8,.06)
 for(let y=1;y<16;y+=3)box(fixed,0xffd49b,k*6.45,y,s*1.41,.14,1,.05,true)
 box(fixed,0xe9b458,k*5.6,.005,s*13,.11,.009,24)
 for(let z=2;z<26;z+=2)box(fixed,0xfff1ca,k*5.3,.006,s*z,.14,.01,.72)
 }
 const side=group(fixed);side.rotation.y=s===1?0:Math.PI
 label(side,'G A T E',0,14.96,1.35,5,1.4)
 label(side,'SECTOR  07',-14,7,1.13,10,2.8,'#9babb6')
 for(let x=-20;x<=20;x+=4){
 box(fixed,ink,x,16.55,s,.09,1.1,.09)
 box(fixed,ink,x,17.05,s,4,.09,.09)
 if(x%8===0)box(fixed,0xff5222,x,17.2,s,.17,.2,.17,true)
 }
 for(let i=0;i<2;i++){
 const crane=group(fixed,s*(9+i*22),0,-14+i*30)
 const h=31+i*6
 for(const k of [-1,1]){box(crane,ink,k*1,h/2,0,.38,h,.5);box(crane,ink,2,h+k,0,26,.31,.6)}
 for(let j=0;j<13;j++)box(crane,ink,j*2-10,h,0,.17,2.9,.3).rotation.z=j%2?.78:-.78
 box(crane,ink,0,h+2,0,1,6,1);box(crane,orange,-8,h,0,5,2.6,2)
 box(crane,ink,12,h-4,0,.09,8,.09);box(crane,ink,12,h-8,0,.7,.8,.7)
 }
}
for(const [x,,z,w,h] of cargo)for(let y=1.5;y<h;y+=3){
 const c=x>0?0xc65324:0x22616e
 box(fixed,c,x,y,z,w,3,3)
 for(const k of [-1,1]){
 for(let i=-3.8;i<4;i+=.38)box(fixed,c,x+i,y,z+k*1.51,.17,2.85,.11)
 for(const j of [-1,1])box(fixed,ink,x,y+j*1.46,z+k*1.54,8,.1,.1)
 }
}
const truck=group(fixed,15,0,6)
box(truck,orange,0,.72,.3,1.9,.94,2.45)
for(const s of [-1,1]){
 for(const z of [-.5,1.1])mesh(truck,new T.CylinderGeometry(.43,.43,.32,16),ink,.85*s,.43,z).rotation.z=1.57
 box(truck,ink,.72*s,1.35,-1,.16,2.7,.16);box(truck,ink,.72*s,.09,-1.5,.16,.14,1)
 box(truck,ink,.72*s,1.8,1,.1,1.8,.1)
}
box(truck,orange,0,2.7,0,1.8,.17,2.3)
for(let i=0;i<6;i++){
 mesh(fixed,new T.CylinderGeometry(.07,.075,.065,6),steel,9+(i%2?1:-1)*.55,.033,1.17+Math.floor(i/2)*.28)
}
for(let i=0;i<3;i++)mesh(fixed,new T.TubeGeometry(new T.CatmullRomCurve3([new V(11,.05,1),new V(11.5,.05,3+i*.15),new V(14,.05,3+i*.15),new V(21,.05,8)]),30,.056,8,false),ink,0,0,0)
for(const s of [-1,1]){
 box(fixed,cyan,9+s*.41,.09,0,.02,.18,2,true)
 for(let i=-6;i<=30;i++)box(fixed,cyan,9+s*.31,.001,i*.25,.018,.002,.13,true)
 box(fixed,cyan,9+s*.42,1.28,1.13,.18,1.24,.09,true).rotation.z=-s*.78
}
box(fixed,cyan,9,1.96,1.13,.22,2.14,.09,true)
label(fixed,'MICRO',9,3.7,1.2,3.7,1.2,'#55ffed')
box(fixed,ink,9,.75,-4,.84,1.5,.68)
export const screen=box(scene,cyan,9,1.16,-3.64,.7,.48,.07,true)
for(let i=0;i<5;i++)box(fixed,steel,9,.4+i*.09,-3.64,.6,.04,.05)
export const pad=mesh(scene,new T.RingGeometry(2.72,3,64),steel,0,.015,21,true);pad.rotation.x=-Math.PI/2
label(fixed,'EXIT',0,.012,21,4,2,'#f5cc85').rotation.x=-Math.PI/2
export const gate=group(scene),shield=group(gate),cracks=group(gate)
for(const s of [-1,1]){
 const side=group(gate);side.rotation.y=s===1?0:Math.PI
 for(let i=0;i<10;i++){
 box(side,0x273d50,i*1.2-5.4,7,.49,1.17,13.98,1)
 for(const y of [1,3.3,11.5,13.25]){box(side,ink,i*1.2-5.4,y,1.05,1.19,.47,.24);mesh(side,new T.CylinderGeometry(.09,.09,.08,6),steel,i*1.2-5.4,y,1.2).rotation.x=1.57}
 }
 for(let i=-7;i<=7;i++)box(side,orange,i*.74,.47,1.02,.37,.7,.05,true).rotation.z=-.46
 label(side,'07',0,7.8,1.06,12,8.5)
 box(side,0xff7538,0,12.36,1.22,9,.08,.04,true)
 const lock=group(shield,0,3.36,s*1.32)
 box(lock,ink,0,0,0,2,2,.1);box(lock,orange,0,-.18,0,.91,.7,.18,true)
 mesh(lock,new T.TorusGeometry(.31,.099,8,24),orange,0,.23,0,true)
 box(lock,ink,0,-.16,0,.14,.32,.24)
 for(let i=0;i<7;i++){
 const line=group(cracks,0,7,s*1.34);line.rotation.z=i*.9
 for(let j=0;j<6;j++)box(line,0xff9633,j%2*.23,j+.5,0,.098,1.11,.05,true).rotation.z=(j%2?1:-1)*.46
 }
}
// Batch static geometry by material.
const batches=new Map<number,T.BufferGeometry[]>()
fixed.updateMatrixWorld(true)
fixed.traverse(o=>{
 if(!(o instanceof T.Mesh)||o.material.map)return
 const key=o.material.color.getHex()+(o.material.isMeshBasicMaterial?16777216:0)
 if(!batches.has(key))batches.set(key,[])
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
 batches.get(key)!.push(g.index?g.toNonIndexed():g);o.visible=false
})
for(const [key,list] of batches)mesh(scene,mergeGeometries(list),key%16777216,0,0,0,key>=16777216)
export const hero=group(scene)
function suit(p:T.Object3D,c:number,x:number,y:number,z:number,w:number,h:number,d:number,lit=false){
 return mesh(p,new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.25),c,x,y,z,lit)
}
suit(hero,ink,0,.98,0,.46,.61,.35)
suit(hero,white,0,1.23,0,.64,.44,.41)
suit(hero,ink,0,1.24,.23,.44,.48,.21)
suit(hero,steel,0,1.24,.33,.32,.36,.09)
for(let j=0;j<3;j++)suit(hero,cyan,0,1.17+.075*j,.38,.21,.031,.015,true)
suit(hero,white,0,1.6,0,.5,.4,.48)
suit(hero,ink,0,1.61,-.101,.53,.23,.38)
suit(hero,cyan,0,1.62,-.287,.38,.065,.02,true)
suit(hero,orange,0,1.62,.234,.1,.27,.03,true)
export const arms:T.Group[]=[],legs:T.Group[]=[]
for(const s of [-1,1]){
 const a=group(hero,s*.382,1.34,0),l=group(hero,s*.162,.81,0)
 arms.push(a);legs.push(l)
 suit(a,ink,0,-.28,0,.18,.66,.21);suit(a,white,0,-.05,0,.24,.27,.32)
 suit(a,orange,0,-.18,0,.235,.084,.25)
 suit(a,white,0,-.45,0,.22,.28,.26);suit(a,cyan,0,-.58,0,.23,.097,.27,true)
 suit(a,ink,0,-.71,0,.21,.23,.24)
 suit(l,ink,0,-.34,0,.222,.73,.25);suit(l,white,0,-.16,0,.25,.32,.31)
 suit(l,white,0,-.55,0,.24,.3,.29);suit(l,ink,0,-.72,-.04,.27,.18,.42)
}
const shadow=mesh(scene,new T.CircleGeometry(1,32),0x081625,0,.007,0,true);shadow.rotation.x=-Math.PI/2;shadow.material.transparent=true;shadow.material.opacity=.53
export const ray=new T.Ray(),bounds=new T.Box3(),out=new V()
export function camera(g:Game,aim=0){
 const {h,d}=g.body
 const origin=new V(g.x,g.y+h*.77,g.z)
 const forward=new V(-Math.sin(g.yaw)*Math.cos(g.pitch),-Math.sin(g.pitch),-Math.cos(g.yaw)*Math.cos(g.pitch))
 const offset=forward.clone().multiplyScalar(-d*(1-.56*aim)).add(new V(Math.cos(g.yaw)*.59*aim,h*.115,-Math.sin(g.yaw)*.59*aim))
 let dist=offset.length();ray.set(origin,offset.normalize())
 cam.near=Math.min(.07,h*.009)
 const margin=cam.near*2.1
 for(const [x,y,z,w,H,D] of g.blocks){
 bounds.min.set(x-w/2,y,z-D/2);bounds.max.set(x+w/2,y+H,z+D/2);bounds.expandByScalar(margin)
 if(ray.intersectBox(bounds,out))dist=Math.min(dist,out.distanceTo(origin))
 }
 if(offset.y<0)dist=Math.min(dist,(origin.y-margin)/-offset.y)
 cam.position.copy(ray.at(dist,out));cam.lookAt(cam.position.clone().add(forward))
 cam.fov=62-aim*12;cam.updateProjectionMatrix()
 hero.visible=dist>h*.52
}
export function renderWorld(g:Game,menu:boolean,aim=0){
 const h=g.body.h
 hero.position.set(g.x,g.y,g.z);hero.scale.setScalar(h/1.8);hero.rotation.y=g.face
 shadow.position.set(g.x,.002,g.z);shadow.scale.setScalar(h*.28)
 const run=g.moving?Math.sin(g.stride)*.65:0
 for(let i=0;i<2;i++){
 legs[i].rotation.x=g.y?i?.54:-.45:i?run:-run
 arms[i].rotation.x=g.y?-.7:(i?-run:run)+.08+.055*Math.sin(g.time*3)
 }
 if(g.attack)arms[1].rotation.x=1.78*Math.sin(Math.PI*(.5-g.attack)*2)
 gate.visible=g.stage<2;shield.visible=g.stage===0;cracks.visible=g.hits===1
 screen.material.color.setHex(g.stage?orange:cyan);pad.material.color.setHex(g.stage>=2?cyan:steel)
 camera(g,aim)
 if(menu){cam.position.set(-.73,1.5,21.4);cam.lookAt(-8.2,7.75,0);cam.fov=68;cam.updateProjectionMatrix();hero.visible=true}
 cam.updateMatrixWorld();sky.position.copy(cam.position)
}
