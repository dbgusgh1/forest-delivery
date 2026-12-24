import {CONFIG as C,newRace,step,scores,makeBot,botStep,rng} from '../rules.js';
const N=+process.argv[2]||1000,R=rng(5),g=(m)=>Math.min(1,Math.max(0,m+.2*Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.283*R())));
function match(defs){let tot=[0,0,0,0],help=[0,0,0,0],two,fins=[],un=0,box=0;
 const bots=defs.map((d,t)=>Array.from({length:d.n},(_,i)=>makeBot(t+'_'+i,g(d.k),R()*1e9,d.mode)));
 for(let r=0;r<C.races;r++){if(r==2)two=tot.slice();const race=newRace(C,bots.map((b,i)=>({members:b.map(x=>x.pid),help:help[i]})),R()*1e9|0);
  while(!race.done){bots.forEach((b,t)=>b.forEach(x=>botStep(C,race,t,x)));step(C,race,.1)}
  const s=scores(C,race,r==2?C.lastRaceMul:1);s.forEach((x,i)=>tot[i]+=x.total);race.teams.forEach(T=>{T.fin?fins.push(T.fin):un++;box+=T.box});
  const o=[0,1,2,3].sort((a,b)=>tot[b]-tot[a]||R()-.5);o.forEach((t,q)=>help[t]=q)}
 return{tot,two,fins,un,box}}
function run(name,defs){const w=[0,0,0,0];let flip=0,last=0,un=0,box=0,f=[];for(let i=0;i<N;i++){const m=match(defs),M=Math.max(...m.tot),W=[0,1,2,3].filter(i=>m.tot[i]===M);W.forEach(i=>w[i]+=1/W.length);
 flip+=!W.includes(m.two.indexOf(Math.max(...m.two)));last+=W.includes(m.two.indexOf(Math.min(...m.two)));un+=m.un;box+=m.box;f.push(...m.fins)}f.sort((a,b)=>a-b);
 console.log(name.padEnd(12),'우승%',w.map(x=>Math.round(100*x/N)).join(' '),'| 선두 뒤집힘',Math.round(100*flip/N)+'% | 꼴찌 우승',Math.round(100*last/N)+'% | 완주',f[f.length*.05|0].toFixed(0)+'~'+f[f.length*.95|0].toFixed(0)+'초 | 미완주',Math.round(100*un/N/12)+'% | 짐',(box/N/12).toFixed(1))}
const t=(n,k,mode)=>({n,k,mode}),E=t(7,.5);
run('비슷한 4팀',[E,E,E,E]);run('1팀 가만히',[t(7,.5,'idle'),E,E,E]);run('1팀 연타만',[t(7,.5,'mash'),E,E,E]);
run('7·7·8·8명',[t(7,.5),t(7,.5),t(8,.5),t(8,.5)]);run('실력차 보통',[t(7,.42),t(7,.48),t(7,.52),t(7,.58)]);run('실력차 큼',[t(7,.3),t(7,.45),t(7,.55),t(7,.7)]);
