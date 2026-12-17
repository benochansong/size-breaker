import {Vector3 as V,Box3,Ray} from 'three'
import {dt,Game,clamp} from './game.ts'
export const config={min:9,max:22,charge:.85,gravity:18,radius:.1,returnDelay:5}
export const targets=[new V(-10,1.55,12.42),new V(-5,1.55,7.46),new V(-8,1.55,3)]
const posts=targets.map(p=>[p.x,0,p.z,.12,.92,.12])
const obstacles=(g:Game)=>[...g.blocks,...posts]
const box=new Box3(),ray=new Ray(),point=new V()
type Contact={p:V,n:V,id:number}
export function sweep(a:V,b:V,r:number,blocks:number[][]):Contact|null{
 const dir=ray.direction.subVectors(b,a)
 let best=dir.length()+1e-8,id=-1
 if(best<=1e-8)return null
 dir.normalize();ray.origin.copy(a)
 const n=new V()
 if(b.y<=r&&dir.y<0){best=Math.max(0,(r-a.y)/dir.y);n.y=1}
 for(const [x,y,z,w,h,d] of blocks){
 box.min.set(x-w/2-r,y-r,z-d/2-r);box.max.set(x+w/2+r,y+h+r,z+d/2+r)
 if(!ray.intersectBox(box,point))continue
 const t=a.distanceTo(point)
 if(t>=best)continue
 best=t
 n.set(0,0,0)
 for(const axis of ['x','y','z'] as const){
 if(Math.abs(point[axis]-box.min[axis])<1e-6){n[axis]=-1;break}
 if(Math.abs(point[axis]-box.max[axis])<1e-6){n[axis]=1;break}
 }
 }
 // Intersect a thin circular plate, including its rim.
 for(let i=0;i<targets.length;i++){
 const c=targets[i],x=a.x-c.x,y=a.y-c.y,z=a.z-c.z
 const A=dir.x**2+dir.y**2,B=x*dir.x+y*dir.y,C=x*x+y*y-(.7+r)**2
 const disc=B*B-A*C
 if(disc<0||(!A&&C>0))continue
 const near=A?(-B-Math.sqrt(disc))/A:-Infinity,far=A?(-B+Math.sqrt(disc))/A:Infinity
 if(!dir.z&&Math.abs(z)>.045+r)continue
 const low=dir.z?(-z-Math.sign(dir.z)*(.045+r))/dir.z:-Infinity
 const high=dir.z?(-z+Math.sign(dir.z)*(.045+r))/dir.z:Infinity
 const t=Math.max(near,low,0)
 if(t>Math.min(high,far)||t>=best)continue
 best=t;id=i
 if(near>low)n.set(x+t*dir.x,y+t*dir.y,0).normalize()
 else n.set(0,0,-Math.sign(dir.z))
 }
 return n.lengthSq()?{p:ray.at(best,new V()),n,id}:null
}
const next=new V()
export function step(p:V,v:V,r:number,blocks:number[][]){
 next.copy(p).addScaledVector(v,dt);next.y-=config.gravity*dt*dt/2
 v.y-=config.gravity*dt
 const hit=sweep(p,next,r,blocks);p.copy(hit?hit.p:next);return hit
}
type State='ready'|'held'|'flight'|'rest'
class Stone{
 id:number;home:V;p:V;v=new V();r=config.radius;state:State='ready';age=0;thrown:number|null=null
 constructor(i:number){this.id=i;this.home=new V(-7.2+i*.6,.83,15.7);this.p=this.home.clone()}
}
export const forward=(g:Game)=>new V(-Math.sin(g.yaw),0,-Math.cos(g.yaw))
const body=(g:Game)=>new V(g.x,g.y+1.34,g.z)
export function hand(g:Game,angle:number){
 return new V(.382,-.88*Math.cos(angle),-.88*Math.sin(angle)).applyAxisAngle(new V(0,1,0),g.yaw).add(body(g))
}
export class Range{
 stones=[0,1,2].map(i=>new Stone(i));scored=new Set<number>()
 aiming=false;zoom=0;charge:number|null=null;release=0
 first:Contact|null=null
 get held(){return this.stones.find(s=>s.state==='held')}
 get power(){return (this.charge??0)/config.charge}
 get airborne(){return this.stones.filter(s=>s.thrown!==null).map(s=>({id:s.id,time:s.thrown,radius:s.r}))}
 cancel(){this.charge=null;this.aiming=false;this.zoom=0}
 candidate(g:Game,origin:V,look:V){
 if(g.form!==1||this.held||g.shift||g.attack)return
 let best:Stone|undefined,score=-1,dist=Infinity
 const blocks=obstacles(g)
 for(const s of this.stones){
 if(s.state!=='ready'&&s.state!=='rest')continue
 const d=s.p.distanceTo(new V(g.x,g.y+.86,g.z))
 const dot=s.p.clone().sub(origin).normalize().dot(look)
 if(d>2||dot<.5||dot<score-1e-7||Math.abs(dot-score)<1e-7&&d>=dist)continue
 if(sweep(origin,s.p,0,blocks)||sweep(body(g),s.p,0,blocks))continue
 best=s;score=dot;dist=d
 }
 return best
 }
 use(g:Game,candidate?:Stone){
 if(g.shift||g.attack)return
 if(!g.stage&&g.near){g.action('KeyE');return}
 if(this.held){this.drop(g);return}
 if(candidate){candidate.state='held';candidate.age=0;g.events.push('pick');g.face=g.yaw}
 }
 free(p:V,s:Stone,g:Game,avoid=true){
 return (!avoid||Math.hypot(p.x-g.x,p.z-g.z)>g.body.r+s.r)&&
 !this.stones.some(o=>o!==s&&o.p.distanceTo(p)<s.r+o.r)&&
 !obstacles(g).some(([x,y,z,w,h,d])=>Math.abs(x-p.x)<w/2+s.r&&Math.abs(z-p.z)<d/2+s.r&&p.y>y-s.r&&p.y<y+h+s.r)
 }
 home(s:Stone,g:Game){
 s.thrown=null;s.age=0;s.v.setScalar(0)
 for(let i=0;i<32;i++){
 const p=i?s.home.clone().add(new V((i%5-2)*.32,-.73,.56+Math.floor(i/5)*.4)):s.home.clone()
 if(this.free(p,s,g)){s.p.copy(p);s.state='ready';return}
 }
 s.state='rest'
 }
 drop(g:Game){
 const s=this.held;if(!s)return
 this.cancel()
 const p=new V(g.x,s.r,g.z).addScaledVector(forward(g),.68)
 if(g.y>.02||!this.free(p,s,g)||sweep(body(g),p.clone().setY(.11),s.r,obstacles(g)))this.home(s,g)
 else{s.p.copy(p);s.state='rest';s.age=0;s.v.setScalar(0)}
 }
 down(g:Game){
 if(g.shift||g.stage===3)return
 if(!this.held)g.action('hit')
 else this.charge??=0
 }
 shot(g:Game,origin:V,look:V){
 const blocks=obstacles(g),p=hand(g,1.73)
 const far=origin.clone().addScaledVector(look,75)
 const aim=sweep(origin,far,0,blocks)?.p??far
 const v=aim.sub(p).normalize().multiplyScalar(config.min+(config.max-config.min)*this.power)
 return {p,v,blocks}
 }
 up(g:Game,origin:V,look:V){
 const s=this.held
 if(!s||this.charge===null)return
 const {p,v,blocks}=this.shot(g,origin,look)
 this.charge=null
 if(sweep(body(g),p,s.r,blocks)){g.note('blocked');return}
 s.p.copy(p);s.v.copy(v);s.state='flight';s.thrown=g.time;s.age=0;this.first=null
 this.release=.26;this.aiming=false;g.events.push('swing')
 }
 tick(g:Game){
 this.zoom+=((this.aiming?1:0)-this.zoom)*.14
 this.release=Math.max(0,this.release-dt)
 if(this.charge!==null)this.charge=Math.min(config.charge,this.charge+dt)
 for(const s of this.stones){
 if(s.state==='ready')continue
 s.age+=dt
 if(s.state==='held'){g.face=g.yaw;continue}
 if(s.state==='rest'){if(s.age>=config.returnDelay)this.home(s,g);continue}
 const hit=step(s.p,s.v,s.r,obstacles(g))
 if(hit){
 if(s.thrown!==null){
 this.first=hit;s.thrown=null
 if(hit.id>=0){
 g.events.push('ping')
 if(!this.scored.has(hit.id)){
 this.scored.add(hit.id)
 if(this.scored.size===3)g.events.push('complete')
 }
 }
 }
 s.p.addScaledVector(hit.n,.0001)
 s.v.reflect(hit.n).multiplyScalar(.32)
 if(hit.n.y>.9&&s.v.y<.65){s.state='rest';s.age=0;s.v.setScalar(0)}
 }
 if(Math.abs(s.p.x)>22||Math.abs(s.p.z)>28||s.p.y<0||s.age>9)this.home(s,g)
 }
 }
}
