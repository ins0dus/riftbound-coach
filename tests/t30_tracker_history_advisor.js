// v0.13: deck tracker + draw odds, match history, deckbuilding advisor (Arena Tutor–style features).
const { JSDOM } = require('jsdom'); const fs=require('fs');
const src=fs.readFileSync(__dirname+'/coach2.built.js','utf8');
const dom=new JSDOM('<!doctype html><body></body>',{runScripts:'outside-only',url:'https://play.riftatlas.com/game'}); const d=dom.window.document; const ls=dom.window.localStorage;
const MAIN={'Charm':3,'Defy':3,'Discipline':3,'Scuttle Crab':3,'Rengar Trophy Hunter':3,'Wuju Apprentice':3,'Graves Blasting Through':3,'Wielder of Water':3,'Stalwart Goatherd':3,'Ruin Runner':3,'Hush':2,'Trinity Force':2,'Guardian Angel':2,'Punch First':2,'Staunch Survivor':2};
ls.setItem('rbcoach:deck:masteryiwujubladesman', JSON.stringify({legend:'Master Yi Wuju Bladesman',champion:'Master Yi Tempered',main:MAIN,side:{},bfs:[],at:'x'}));
const G=(id,res,cards,extra={})=>({id,done:true,result:res,score:res==='W'?'8-4':'3-8',opp:"Kai'Sa, Daughter of the Void",myLegend:'Master Yi, Wuju Bladesman',version:'Master Yi v2',cards,order:'First',conquers:2,holds:1,oppConquers:4,oppHolds:2,lastTurn:12,date:'2026-12-0'+id.slice(-1)+'T10:00',log:['T3 Me: Played Wuju Apprentice from hand to base.','T4 Opp: Conquered Fortified Position and scored 1.'],oppSeen:{'Hextech Ray':2,'Falling Star':1},...extra});
const stuck={drawn:1,played:0}, used={drawn:1,played:1};
ls.setItem('rbcoach:games', JSON.stringify([G('g1','L',{'Ruin Runner':stuck,'Charm':used}),G('g2','L',{'Ruin Runner':stuck,'Charm':used}),G('g3','W',{'Ruin Runner':stuck,'Charm':used,'Wuju Apprentice':used}),G('g4','L',{'Ruin Runner':used,'Charm':used}),G('g5','W',{'Wuju Apprentice':used,'Charm':used})]));
const el=(h)=>{const t=d.createElement('template');t.innerHTML=h.trim();return t.content.firstChild};
const root=el(`<div data-testid="game-state" data-room-mode="multiplayer" data-room-code="R" data-viewer-player-id="me" data-active-player-id="me" data-turn-number="5" data-viewer-score="2" data-opponent-score="3"></div>`); d.body.appendChild(root);
['Fortified Position','Void Gate'].forEach((b,i)=>root.appendChild(el(`<div data-battlefield-marker="battlefield${'AB'[i]}"><img alt="${b}"></div>`)));
let id=0; const put=(n,z,o='self')=>root.appendChild(el(`<div data-board-card-visual data-card-id="c${++id}" data-drop-zone="${z}" data-visual-owner="${o}" data-exhausted="false"><img alt="${n}"></div>`));
for(let i=0;i<5;i++) put('Body Rune','runeArea'); put('Master Yi, Wuju Bladesman','legend'); put("Kai'Sa, Daughter of the Void",'legend','opponent');
const hand=(n)=>root.appendChild(el(`<div data-drop-zone="hand" data-card-id="h${++id}"><img alt="${n}"></div>`));
['Charm','Charm','Rengar, Trophy Hunter','Hush'].forEach(hand); put('Master Yi, Tempered','base'); put('Scuttle Crab','battlefieldA'); put('Hextech Ray','base','opponent');
dom.window.eval(src); const C=dom.window.__rbCoach; const st=C.readState();
let fail=0; const ok=(n,c,x)=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' -> '+String(x).slice(0,300))); if(!c) fail=1;};
// odds math
ok('odds: 3 copies in 40, next draw = 7.5%', Math.abs(C.drawOdds(40,3,1)-0.075)<1e-9, C.drawOdds(40,3,1));
ok('odds: 3 in 40 within 3 draws ≈ 21.5%', Math.abs(C.drawOdds(40,3,3)-(1-(37*36*35)/(40*39*38)))<1e-9, C.drawOdds(40,3,3));
ok('odds: none left = 0', C.drawOdds(30,0,3)===0, ''); ok('odds: all left = 1', C.drawOdds(2,2,1)===1,'');
// tracker
C.deckTrack.update(st); const t=C.deckTrack.left(st);
const total=Object.values(MAIN).reduce((a,b)=>a+b,0);
const row=(n)=>t.rows.find(r=>r.n.startsWith(n));
ok('deck total from lobby list', t.total===total, t.total);
ok('2 Charms seen in hand → 1 left', row('Charm').left===1, JSON.stringify(row('Charm')));
ok('Rengar in hand counted', row('Rengar').left===2, JSON.stringify(row('Rengar')));
ok('Scuttle Crab on board counted', row('Scuttle').left===2, JSON.stringify(row('Scuttle')));
ok('champion (Master Yi, Tempered) not taken from the deck', t.N===total-5, t.N+' vs '+(total-5));
C.deckTrack.update(st); ok('re-reading the same cards does not double count', C.deckTrack.left(st).N===total-5, C.deckTrack.left(st).N);
const dv=C.views.deck(st); ok('Deck tab renders odds + their cards', /cards left/.test(dv) && /Next draw/.test(dv) && /Hextech Ray/.test(dv) && /Copy their list/.test(dv), dv.slice(0,300));
// history
const hv=C.views.history(); ok('History lists games with filters', /Match history — 5 games · 2-3/.test(hv) && /rbhd/.test(hv), hv.slice(0,300));
ls.setItem('rbcoach:histFilter', JSON.stringify({deck:'',result:'W',opp:''})); ok('History filter by result', /Match history — 2 games · 2-0/.test(C.views.history()), C.views.history().slice(0,200));
// advisor
const a=C.deckAdvisor(st); console.log(JSON.stringify({n:a.n,cuts:a.cuts.map(x=>x.n+': '+x.why),keeps:a.keeps.map(x=>x.n),notes:a.notes}));
ok('advisor: Ruin Runner flagged as stuck in hand', a.cuts.some(x=>/Ruin Runner/.test(x.n)), JSON.stringify(a.cuts));
ok('advisor: top-heavy curve warning (14 cards cost 4+)', a.notes.some(n=>/14 cards cost 4 or more/.test(n)), JSON.stringify(a.notes)); ok('advisor: losing the board early is called out', a.notes.some(n=>/conquered more often/.test(n)), '');
ok('Stats tab shows the advisor', /Deck advisor/.test(C.views.stats(st)), '');
process.exit(fail);
