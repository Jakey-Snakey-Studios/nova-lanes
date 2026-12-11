// Story pace: walks the chapters with the rank each one needs and shows where story pay and story kills fall short.
// Usage: node tools/story_sim.js .
const fs=require('fs'),path=require('path');const root=path.resolve(process.argv[2]);
const k=fs.readFileSync(root+'/src/k_story.js','utf8'),a=k.indexOf('const STORY = ['),b=k.indexOf('const actOf');
const {STORY}=new Function('CR',k.slice(a,b)+'; return {STORY};')(10);
const xpFor=r=>r<=1?0:Math.round(500*Math.pow(r-1,1.85));
// rough in-mission combat XP (kills only what the mission itself puts in front of you)
const kills=m=>m.kind==='patrol'?m.n*25:m.kind==='bounty'?m.n*(m.fac==='dom'?40:25):m.kind==='ace'?450+50:m.kind==='defend'?(m.waves||3)*4*30:m.kind==='escort'?5*25:m.kind==='assault'?600:m.kind==='raid'?900:0;
let xp=0,tot=0,cash=0;
STORY.forEach((c,i)=>{const need=xpFor(c.rank),side=Math.max(0,need-xp);tot+=side;xp=Math.max(xp,need);
 console.log(String(i).padStart(2),c.t.padEnd(20),'kind',c.m.kind.padEnd(8),'rank',String(c.rank).padStart(2),'need',String(need).padStart(6),'have',String(Math.round(xp-side)).padStart(6),'short',String(Math.round(side)).padStart(5),'= about',(side/800).toFixed(1),'side jobs','| pay',String(c.m.reward/10).padStart(6),'cr');
 xp+=c.m.reward/5/10+kills(c.m);cash+=c.m.reward/10});
console.log('side XP needed in all',Math.round(tot),'about',(tot/800).toFixed(0),'ordinary contracts; story pay in all',cash,'cr; end xp',Math.round(xp),'rank',(()=>{let r=1;while(xpFor(r+1)<=xp)r++;return r})());
