module.exports=async({tv,adv,shot})=>{await adv(1.5);await shot('1lobby');await tv.click('#start');await adv(3.7);console.log(await adv(9));
 let k=0;const until=async(js,max=40)=>{for(let i=0;i<max*10;i++){await adv(.1);if(await tv.evaluate(js))return}};
 await until('__g.G.race.teams.filter(t=>t.fork&&!t.fork.closed&&t.fork.eta<2.5).length>=2');await shot('2vote');
 await until('__g.stage.trucks.filter(t=>t.fc>1.2&&t.forkS&&t.forkS-t.pos<4).length>=2');await shot('3obst');
 await until('__g.stage.trucks.some(t=>t.air>.35&&t.air<.6)',60);await shot('4jump');
 await adv(8);await shot('5mid');await until('__g.G.phase!="race"',120);await adv(3);await tv.waitForTimeout(2200);await adv(1);await shot('6result');console.log(await tv.evaluate(()=>[__g.G.tot,__g.G.done]));
}
