const fs=require('fs');
module.exports=async({tv,cx,adv,shot,watch,D})=>{const V=(p)=>tv.evaluate(p);
 await adv(1.5);await shot('1lobby');fs.writeFileSync(D+'1raw.jpg',Buffer.from((await V(()=>{__g.stage.render();return document.getElementById('c').toDataURL('image/jpeg')})).split(',')[1],'base64'));
 // 진짜 폰 3대: 1팀에 몰아넣어 세 역할을 모두 본다
 const room=await V('__g.G.room'),ph=[];for(let i=0;i<3;i++){const p=await cx.newPage();watch(p,'폰'+i);await p.setViewportSize(i==1?{width:360,height:640}:{width:390,height:844});await p.goto('http://localhost:8201/game/phone.html');if(i==0){await p.click('#in button');console.log('빈 입력 안내:',await p.textContent('#er'));await p.screenshot({path:D+'p_in.jpg',type:'jpeg'})}await p.fill('#rm',room);await p.fill('#nk',(i+7)+'번');await p.click('#in button');ph.push(p)}
 await tv.waitForTimeout(500);console.log('입장',await V(()=>Object.values(__g.G.people).map(p=>p.nick+':'+p.team)),await tv.textContent('#cnt'));
 // 셋 다 1팀으로, 자리 0·1·2
 await V(()=>{const G=__g.G,P=Object.keys(G.people);P.forEach(p=>G.people[p].team=0);G.rosters=[[...P,'b0','b1','b2','b3'],...[1,2,3].map(t=>Array.from({length:7},(_,i)=>'b'+(t*7+i)))]});
 await V(()=>{const G=__g.G;document.getElementById('start').onclick;__g.G.phase='x';});await V(()=>{const o=__g.G;o.raceNo=0;__g.beginRace()});
 await V(()=>{let l=performance.now();window.__iv=setInterval(()=>{const n=performance.now();__g.frame(Math.min(.1,(n-l)/1000));l=n},16)});
 // 폰 안에서 사람처럼 누르는 로봇
 for(const p of ph)await p.evaluate(()=>{const PD=(e)=>e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1})),PU=(e)=>e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));window.L={v:0,b:0,h:0,j:0};let lb=-1,held=null;setInterval(()=>{const s=window.__p.s,T=s.T;if(!T)return;const J=document.getElementById('jump');if(!J.hidden&&T.jump&&!L['j'+T.jump.id]&&s.t>=T.jump.at){L['j'+T.jump.id]=1;L.j++;PD(J);setTimeout(()=>PU(J),60)}
  const B=document.getElementById('pad').children;if(s.scr==='guide'&&T.fork&&!T.fork.closed&&s.me.clues.length&&L.row!==T.fork.row){L.row=T.fork.row;L.v++;const bad=s.me.clues.map(c=>c.lane),k=[0,1,2].find(x=>!bad.includes(x));PD(B[k]);setTimeout(()=>PU(B[k]),60)}
  if(s.scr==='spring'){const n=Math.round(s.t/1.2);if(n!==lb&&s.t-n*1.2>=-.02&&s.t-n*1.2<.12){lb=n;L.b++;PD(B[0]);setTimeout(()=>PU(B[0]),50)}}
  if(s.scr==='cargo'){const X=s.me.inTilt&&T.tilt;if(X&&!held){held=B[X.dir>0?0:1];L.h++;PD(held)}if(!X&&held){PU(held);held=null}}},8)});
 const seen={};const T0=Date.now();while(Date.now()-T0<62000){for(let i=0;i<3;i++){const p=ph[i],s=await p.evaluate(()=>{const s=window.__p.s;return{r:s.scr,f:!!(s.T?.fork&&!s.T.fork.closed),t:!!(s.me?.inTilt&&s.T?.tilt),j:!document.getElementById('jump').hidden}}).catch(()=>({}));const k=s.j?'jump':s.r+(s.r==='guide'&&s.f?'1':s.r==='cargo'&&s.t?'1':'');if(['guide1','cargo1','spring','jump'].includes(k)&&(seen[k]||0)<(k==='spring'?2:1)&&(k!=='jump'||i!==1)){seen[k]=(seen[k]||0)+1;await p.screenshot({path:D+'p_'+k+(i==1?'_s':'')+'.jpg',type:'jpeg'})}}
  if(!seen.off&&Date.now()-T0>40000){seen.off=1;const u=ph[2].url();await ph[2].reload();await ph[2].fill('#rm',room);await ph[2].click('#in button');await tv.waitForTimeout(600);console.log('새로고침한 폰',await ph[2].evaluate(()=>window.__p.s.me),'학생 수',await V(()=>Object.keys(__g.G.people).length))}}
 console.log('누른 횟수',await Promise.all(ph.map(p=>p.evaluate(()=>window.L||0))));console.log('1팀 성공/시도',await V(()=>JSON.stringify(__g.G.race.teams[0].stat)),'짐',await V(()=>__g.G.race.teams.map(t=>t.box)));
 // 한 명 끊김
 await ph[1].close();await tv.waitForTimeout(6000);console.log('끊긴 학생',await V(()=>__g.G.race.offline),'경기 시각',await V(()=>__g.G.race.t|0));
 // TV 새로고침
 await V(()=>clearInterval(__iv));await adv(5.2);const a=await V(()=>[__g.G.race.t,__g.G.race.teams[0].pos,__g.G.room]);await tv.goto('http://localhost:8201/game/index.html?manual&q=0');await tv.waitForFunction('window.__g',{timeout:90000});console.log('새로고침 전',a,'뒤',await V(()=>[__g.G.race.t,__g.G.race.teams[0].pos,__g.G.room,__g.G.paused]));await shot('7pause');
 await tv.click('#resume');await V(()=>__g.stage.setQuality(2));
 const race=async()=>{for(let i=0;i<200;i++){const s=await adv(1);if(s[0]!=='race'&&s[0]!=='count')break}};await race();await tv.click('#mix');await tv.click('#next');await adv(40);await shot('8rain');for(let i=0;i<400;i++){await adv(.1);if(await V('__g.stage.trucks.some(t=>t.jumpK&&t.air>.8)'))break}await adv(.25);await shot('9splash');await race();await tv.click('#next');await adv(30);await shot('10sunset');await race();await adv(2);await tv.waitForTimeout(2500);await adv(1.2);await shot('11final');console.log('최종',await V(()=>[__g.G.phase,__g.G.tot,__g.G.done]));await tv.click('#next');await adv(1);console.log('다시',await V(()=>[__g.G.phase,__g.G.raceNo,__g.G.tot,__g.G.done]));
}
