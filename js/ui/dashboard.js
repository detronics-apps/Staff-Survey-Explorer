// The dashboard: every chart, table and finding, ported from the single-file dashboard.
// Markup strings are built by the original renderers and turned into elements by the
// whitelist builder in ../markup.js (see SECURITY.md) - never assigned as innerHTML.
import { CORE, EXTRA, CORE_TOTAL, EXTRA_TOTAL, SAT, NA, SAT_SHORT, SAT_COL, SAT_INK, MISSING, VARS, PILLAR_COL, CL_SYMBOLS, WARN_N, SMALL_N, norm, fmt, mean, sd, median, mulberry32, COL_RULES, matchCat, parseTok, parseSat, posRank, timeRank, orderLabels, setCategories, careerSplit, buildData, ranks, pearson, spearman, spearmanTest, normP, propP, meanP, roundMetrics, KNOW_W, KNOW_BANDS, knowledge, satScore, RISK, riskOf, riskReason, SAT_BANDS, bandOf, WATCH_MAX, FEW_OPIN, TIERS, keepTier, ratioTxt, binom, signP, wilson, isSat, isDis, pct, fmtP, PILLARS, pillarStats, kwH, kwPerm, kwFor, lostStats, longestServing } from '../survey.js';
import { parseMarkup } from '../markup.js';
import { toNodes } from './markup-dom.js';
import { SAMPLE_NAME, SAMPLE_ORDER } from '../sample.js';
import { compileThemes, DEFAULT_THEMES } from '../themes.js';

// The company profile (set by main.js): its own level and band order, and its comment themes.
let profile={order:{},themes:null};
const orderFor=r=>r&&r.name===SAMPLE_NAME?SAMPLE_ORDER:profile.order;

/* global Plotly, XLSX */
// security-reviewed: el.markup = '...' builds elements through the tag/attribute whitelist; data is still escaped with esc().
Object.defineProperty(HTMLElement.prototype, 'markup', { configurable: true, set(v) { this.replaceChildren(...toNodes(parseMarkup(String(v)))); } });


// ---------- Helpers ----------
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function nBadge(n){return n<WARN_N?` <span class="bad">n=${n} · too few</span>`:n<SMALL_N?` <span class="warn">n=${n} · very small</span>`:` <span class="muted">n=${n}</span>`}
const nTxt=n=>n<WARN_N?`n=${n} ⚠ too few`:n<SMALL_N?`n=${n} ⚠ small`:`n=${n}`;
const PCFG={displaylogo:false,responsive:true,modeBarButtonsToRemove:['lasso2d','select2d']};
const FONT={family:'system-ui,-apple-system,Segoe UI,sans-serif',size:12,color:'#191919'};

// ---------- State ----------
const state={data:null,rounds:[],cur:null,roundMsg:'',colorVar:'exp',hidden:{pos:new Set(),exp:new Set(),ten:new Set(),cluster:new Set()},
  trendVar:'ten',lostVar:'ten',ghost:true,prioCentre:true,sepCore:true,sepExtra:true,centCore:false,centExtra:false,peopleCore:true,peopleExtra:true,prefCore:false,prefExtra:false,ackSize:false,clSpace:'core',clK:3,
  selected:null,sort:{col:'id',dir:1},themes:new Set(),cmtQ:'all',cmtSearch:'',handle:null,timer:null,fileName:''};


// ---------- Groups, colours, filters ----------
function valOf(r,v){return v==='cluster'?r.cluster:r.bg[v]}
function catsOf(v){
  if(v==='cluster') return VARS.cluster.cats;
  const base=[...VARS[v].cats];
  const extra=[...new Set(state.data.resp.map(r=>r.bg[v]).filter(c=>!base.includes(c)&&c!==MISSING))].sort();
  const out=base.concat(extra);
  if(state.data.resp.some(r=>r.bg[v]===MISSING))out.push(MISSING);
  return out;
}
function colorOf(v,c){
  const V=VARS[v],i=V.cats.indexOf(c);
  if(i>=0) return V.colors[i%V.colors.length];
  return c===MISSING||c==='(not grouped)'||c===UNG?'#a8a8a8':['#6a4ce2','#ee7fac','#008a17'][catsOf(v).indexOf(c)%3];
}
function symbolOf(r){if(state.colorVar!=='cluster')return'circle';const i=VARS.cluster.cats.indexOf(r.cluster);return i>=0?CL_SYMBOLS[i%5]:'circle'}
const isActive=r=>Object.keys(state.hidden).every(v=>!state.hidden[v].has(valOf(r,v)));
const activeResp=()=>state.data.resp.filter(isActive);
function groupsOf(list,v){const cats=catsOf(v);return cats.map(c=>({cat:c,color:colorOf(v,c),items:list.filter(r=>valOf(r,v)===c)}))}

// ---------- Distances & clustering ----------
const vecOf=(r,space)=>space==='core'?CORE.map(p=>r.core[p]):space==='extra'?EXTRA.map(p=>r.extra[p]):[...CORE.map(p=>r.core[p]),...EXTRA.map(p=>r.extra[p])];
const okFor=(r,space)=>space==='core'?r.coreValid:space==='extra'?r.extraValid:r.coreValid&&r.extraValid;
const dist=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0));
function distMatrix(list,space){const V=list.map(r=>vecOf(r,space));return V.map(a=>V.map(b=>dist(a,b)))}
function avgLinkage(D,k){
  let cl=D.map((_,i)=>[i]);
  const d=(a,b)=>{let s=0;for(const i of a)for(const j of b)s+=D[i][j];return s/(a.length*b.length)};
  while(cl.length>Math.max(1,k)){
    let bi=0,bj=1,bv=Infinity;
    for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++){const v=d(cl[i],cl[j]);if(v<bv-1e-12){bv=v;bi=i;bj=j}}
    cl[bi]=cl[bi].concat(cl[bj]);cl.splice(bj,1);
  }
  return cl.sort((a,b)=>b.length-a.length||Math.min(...a)-Math.min(...b));
}
const UNG='Unusual split (not grouped)',isGrp=c=>c!=='(not grouped)'&&c!==UNG;
function computeClusters(){
  const all=state.data.resp, space=state.clSpace;
  const list=all.filter(r=>okFor(r,space));
  all.forEach(r=>r.cluster='(not grouped)');
  const k=Math.min(state.clK,list.length);
  // a group needs at least WARN_N people: keep splitting until there are k such groups, so one or two
  // unusual answers cannot use up a group; people left in smaller clusters are marked as an unusual split
  let groups=[];
  if(list.length){const D=distMatrix(list,space);
    for(let kk=k;kk<=list.length;kk++){const big=avgLinkage(D,kk).filter(g=>g.length>=WARN_N);
      if(big.length>groups.length)groups=big;
      if(big.length>=k)break}}
  groups=groups.slice(0,k);
  list.forEach(r=>r.cluster=UNG);
  VARS.cluster.cats=groups.map((_,i)=>'Group '+'ABCDE'[i]);
  groups.forEach((g,i)=>g.forEach(j=>list[j].cluster='Group '+'ABCDE'[i]));
  if(list.some(r=>r.cluster===UNG))VARS.cluster.cats.push(UNG);
  if(all.some(r=>r.cluster==='(not grouped)'))VARS.cluster.cats.push('(not grouped)');
  // drop hidden entries that no longer exist
  for(const c of [...state.hidden.cluster]) if(!VARS.cluster.cats.includes(c)) state.hidden.cluster.delete(c);
  return {list,groups};
}

// census: when most staff answered, results describe the company itself; p only says how many people a pattern rests on
const census=()=>{const hc=+(document.getElementById('headcount')?.value)||0;return !!(state.data&&hc&&state.data.resp.length/hc>=0.8)};
const CH=()=>census()?{yes:'clear pattern',no:'rests on a few people'}:{yes:'beyond chance',no:'within chance'};
const chanceTxt=t=>!Number.isFinite(t.p)?'':t.p<0.05?CH().yes:CH().no;
const chanceTag=t=>!Number.isFinite(t.p)?'<span class="muted">–</span>':t.p<0.05?`<span class="tag clear">${CH().yes}</span>`:`<span class="tag nodata">${CH().no}</span>`;
function permTest(list,v,space,N=5000){
  const lab=list.map(r=>valOf(r,v));
  const D=distMatrix(list,space);
  const within=L=>{let s=0,c=0;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)if(L[i]===L[j]){s+=D[i][j];c++}return c?s/c:NaN};
  let all=0,ca=0;for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){all+=D[i][j];ca++}
  const obs=within(lab); if(!Number.isFinite(obs)) return null;
  const rnd=mulberry32(12345),L=[...lab];let le=0;
  for(let t=0;t<N;t++){for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]]}if(within(L)<=obs+1e-12)le++}
  return {obs,overall:all/ca,p:(le+1)/(N+1),groups:new Set(lab).size,n:list.length};
}

// ---------- Loading ----------
async function loadFile(file){
  try{
    const buf=await file.arrayBuffer();
    loadArrayBuffer(buf,file.name,file.lastModified);
  }catch(e){showError(e)}
}
async function loadFiles(files){
  const got=[];
  for(const f of files){try{const r=loadArrayBuffer(await f.arrayBuffer(),f.name,f.lastModified,false);if(r)got.push(r)}catch(e){showError(e)}}
  if(got.length)selectRound(got.reduce((a,r)=>r.date>a.date?r:a));
}
// ---------- Survey rounds ----------
const isoDay=d=>d.toISOString().slice(0,10);
function mondayOf(d){const x=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));x.setUTCDate(x.getUTCDate()-((x.getUTCDay()+6)%7));return isoDay(x)}
function isoWeek(s){const d=new Date(s+'T00:00:00Z'),t=new Date(d);t.setUTCDate(d.getUTCDate()+3-((d.getUTCDay()+6)%7));const y=new Date(Date.UTC(t.getUTCFullYear(),0,4));return 1+Math.round(((t-y)/864e5-3+((y.getUTCDay()+6)%7))/7)}
const fmtDay=s=>new Date(s+'T00:00:00Z').toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const roundLab=r=>`Week of ${fmtDay(r.date)}`;
// earliest response date (Monday of that week); the timestamp is never shown per person
function roundDateFromRows(rows){
  const i=(rows[0]||[]).findIndex(x=>/time\s*stamp/i.test(String(x??'')));if(i<0)return null;
  let min=null;
  for(const r of rows.slice(1)){const v=r?.[i];let d=null;
    if(typeof v==='number')d=new Date(Math.round((v-25569)*864e5));
    else if(v instanceof Date)d=v;
    else if(v){const t=Date.parse(v);if(!isNaN(t))d=new Date(t)}
    if(d&&!isNaN(d)&&(!min||d<min))min=d}
  return min?mondayOf(min):null;
}
const savedDate=n=>{try{return localStorage.getItem('surveyRoundWeek:'+n)}catch(e){return null}};
const saveDate=(n,d)=>{try{localStorage.setItem('surveyRoundWeek:'+n,d)}catch(e){}};
const sortedRounds=()=>[...state.rounds].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
function loadArrayBuffer(buf,name,lastModified,select=true){
  try{
    if(typeof XLSX==='undefined'||typeof Plotly==='undefined') throw new Error('The chart or spreadsheet library did not load. Reload the page.');
    if(name!==SAMPLE_NAME)state.rounds=state.rounds.filter(x=>x.name!==SAMPLE_NAME); // real data replaces the made-up rounds
    const wb=XLSX.read(buf,{type:'array'});
    const sn=wb.SheetNames.find(n=>/response/i.test(n))||wb.SheetNames[0];
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:null,raw:true,blankrows:false});
    const data=buildData(rows,name===SAMPLE_NAME?SAMPLE_ORDER:profile.order);
    if(!data.resp.length) throw new Error('No response rows found in sheet “'+sn+'”.');
    const auto=roundDateFromRows(rows);
    // same file name, or a newer export of the same round (same first-response week): replace instead of adding
    let r=state.rounds.find(x=>x.name===name)||(auto&&state.rounds.find(x=>x.autoDate===auto));
    if(r&&r.name!==name)state.roundMsg=`${name} has responses from the same week as ${r.name}, so it replaced that round as a newer export. If it is really a new round, change its week below.`;
    if(!r){r={autoDate:auto};state.rounds.push(r);r.date=savedDate(name)||auto||isoDay(new Date(lastModified||Date.now()))}
    Object.assign(r,{name,rows,resp:data.resp,sheet:sn,lastModified});
    if(select)selectRound(r);else renderRounds();
    document.dispatchEvent(new Event('survey:loaded'));
    return r;
  }catch(e){showError(e)}
}
function selectRound(r){
  state.cur=r;state.data=buildData(r.rows,orderFor(r));state.fileName=r.name;state.sheet=r.sheet;state.loadedAt=new Date();state.lastModified=r.lastModified;
  if(state.selected){state.selected=null;closeDrawer()}
  $('empty').classList.add('hidden');$('main').classList.remove('hidden');$('nav').classList.remove('hidden');$('secIndex').classList.remove('hidden');
  renderAll();
}
function removeRound(r){
  state.rounds=state.rounds.filter(x=>x!==r);
  if(state.cur!==r){renderRounds();renderStatus();return}
  const R=sortedRounds();
  if(R.length)selectRound(R[R.length-1]);
  else{state.cur=null;state.data=null;$('empty').classList.remove('hidden');$('main').classList.add('hidden');$('nav').classList.add('hidden');$('secIndex').classList.add('hidden');$('status').textContent='No file loaded.'}
}
function renderRounds(){
  const R=sortedRounds();
  $('roundsTable').markup=`<table><tr><th>Round</th><th>Week the survey went out</th><th>File</th><th class="num">Responses</th><th></th><th></th></tr>`+
    R.map((r,i)=>`<tr${r===state.cur?' style="background:#eef4fc"':''}><td><b>${i+1}</b></td><td><input type="date" data-i="${state.rounds.indexOf(r)}" value="${r.date}"> <span class="muted">week ${isoWeek(r.date)}</span></td>
      <td>${esc(r.name)}</td><td class="num">${r.resp.length}</td>
      <td>${r===state.cur?'<b>shown in K–D</b>':`<button data-show="${state.rounds.indexOf(r)}">Show</button>`}</td>
      <td><button data-rm="${state.rounds.indexOf(r)}" title="Take this round off the page (the file itself is not touched)">Remove</button></td></tr>`).join('')+'</table>';
  $('roundsTable').querySelectorAll('input[type=date]').forEach(el=>el.onchange=()=>{if(!el.value)return;const r=state.rounds[+el.dataset.i];r.date=el.value;saveDate(r.name,r.date);renderRounds();renderStatus()});
  $('roundsTable').querySelectorAll('[data-show]').forEach(el=>el.onclick=()=>selectRound(state.rounds[+el.dataset.show]));
  $('roundsTable').querySelectorAll('[data-rm]').forEach(el=>el.onclick=()=>removeRound(state.rounds[+el.dataset.rm]));
  $('roundMsg').textContent=state.roundMsg||'';
  renderTrend();
  document.dispatchEvent(new Event('survey:rounds'));
}
const careerLab=()=>{const c=VARS.exp.cats,k=careerSplit();return c.length<2?'experience':`up to ${c[k-1]} vs ${c[k]} and more`};
function renderTrend(){
  const R=sortedRounds(),many=R.length>=2;
  $('trendNone').classList.toggle('hidden',many);$('trendWrap').classList.toggle('hidden',!many);
  if(!many)return;
  const M=R.map(r=>roundMetrics(r.resp)),L=M[M.length-1],P=M[M.length-2];
  const f1=x=>Number.isFinite(x)?x.toFixed(1):'–',pp=x=>Number.isFinite(x)?(x>0?'+':'')+Math.round(x*100)+' pts':'–';
  // [label, value text, number, better when up?, p-value of latest vs previous or null, delta text]
  const rows=[
    ['Responses',m=>m.n,null,null,(a,b)=>`${a.n-b.n>0?'+':''}${a.n-b.n}`],
    ['Satisfied per dissatisfied answer',m=>m.neg?(m.pos/m.neg).toFixed(1)+' : 1':'–',m=>m.neg?m.pos/m.neg:NaN,true,null],
    ['Answers satisfied',m=>pct(m.pos/m.nAns),m=>m.pos/m.nAns,true,null],
    ['Answers dissatisfied',m=>pct(m.neg/m.nAns),m=>m.neg/m.nAns,false,null],
    ['Pillars: strength · mixed · problem',m=>[0,1,2].map(i=>m.st.filter(x=>x.tier===i).length).join(' · '),m=>m.st.filter(x=>x.tier===0).length-m.st.filter(x=>x.tier===2).length,true,null],
    ['Happy overall (score 36+)',m=>`${pct(m.happy/m.n)} <span class="muted">(${m.happy} of ${m.n})</span>`,m=>m.happy/m.n,true,(a,b)=>propP(a.happy,a.n,b.happy,b.n)],
    ['Secure on core aspects',m=>`${pct(m.sec/m.n)} <span class="muted">(${m.sec} of ${m.n})</span>`,m=>m.sec/m.n,true,(a,b)=>propP(a.sec,a.n,b.sec,b.n)],
    ['Flagged High or Elevated risk',m=>`${pct(m.flag/m.n)} <span class="muted">(${m.flag} of ${m.n})</span>`,m=>m.flag/m.n,false,(a,b)=>propP(a.flag,a.n,b.flag,b.n)],
    [`Pay dissatisfied: earlier vs later career (${careerLab()})`,m=>`${pct(m.payGap.y)} vs ${pct(m.payGap.o)}`,m=>m.payGap.o-m.payGap.y,false,null],
    [`Money reward dissatisfied: earlier vs later career`,m=>`${pct(m.monGap.y)} vs ${pct(m.monGap.o)}`,m=>m.monGap.o-m.monGap.y,false,null],
    ['Average weighted satisfaction (30 = neutral)',m=>f1(mean(m.sc)),m=>mean(m.sc),true,(a,b)=>meanP(a.sc,b.sc)]];
  $('healthTable').markup=`<table><tr><th>Measure</th>${R.map((r,i)=>`<th class="num">Round ${i+1}<br><span class="muted" style="font-weight:400">${roundLab(r)}</span></th>`).join('')}<th>Change since previous round</th></tr>`+
    rows.map(([lab,val,num,up,pf])=>{
      let ch='';
      if(lab==='Responses')ch=`<span class="muted">${pf(L,P)}</span>`;
      else{const d=num(L)-num(P);
        if(Number.isFinite(d)){const good=Math.abs(d)<1e-9?null:(d>0)===up,col=good===null?'#666':good?'#0b5d1e':'#a12a2a',arrow=Math.abs(d)<1e-9?'→':d>0?'▲':'▼';
          const txt=lab.startsWith('Pillars')?`${d>0?'+':''}${d} (strengths minus problems)`:lab.startsWith('Satisfied per')||lab.startsWith('Average')?(d>0?'+':'')+d.toFixed(1):lab.startsWith('Net')?(d>0?'+':'')+Math.round(d*100):lab.includes(' vs 5+')?`gap ${pp(d)}`:pp(d);
          const p=pf?pf(L,P):NaN;
          ch=`<b style="color:${col}">${arrow} ${txt}</b>`+(Number.isFinite(p)?` ${p<0.05?`<span class="tag clear">${census()?'clear change':'likely real'}</span>`:`<span class="tag nodata">${census()?'rests on a few people':'could be chance'}</span>`}`:'')}}
      return `<tr><td>${lab}</td>${M.map(m=>`<td class="num">${val(m)}</td>`).join('')}<td>${ch}</td></tr>`}).join('')+'</table>'+
    (Math.min(L.n,P.n)<20?`<p class="warn" style="display:inline-block">Fewer than 20 responses in one of the last two rounds: only large changes can be told apart from chance.</p>`:'');
  // T2 pillars
  const X=R.map(r=>r.date);
  Plotly.react($('trendPillars'),PILLARS.map((s,j)=>{const S=M.map(m=>m.st[j]);return{type:'scatter',mode:'lines+markers',name:`${s.p} (${s.q==='core'?'Core':'Extra'})`,x:X,
      y:S.map(x=>x.op?x.sat/x.op*100:null),line:{color:PILLAR_COL[s.p],width:2.5,dash:s.q==='core'?'solid':'dash'},
      marker:{size:10,color:S.map(x=>x.op<FEW_OPIN?'#fff':PILLAR_COL[s.p]),line:{color:PILLAR_COL[s.p],width:2}},
      customdata:S.map((x,i)=>[x.sat,x.dis,x.nAns-x.op,x.tier>=0?TIERS[x.tier].k:'no data',roundLab(R[i])]),
      hovertemplate:`<b>${s.p}</b> · %{customdata[4]}<br>%{customdata[3]}: %{customdata[0]} satisfied : %{customdata[1]} dissatisfied (%{customdata[2]} neutral)<br>%{y:.0f}% of opinions satisfied<extra></extra>`}}),
    {font:FONT,margin:{l:60,r:20,t:20,b:50},xaxis:{type:'date',tickvals:X,ticktext:R.map((r,i)=>`Round ${i+1}<br>${fmtDay(r.date)}`),gridcolor:'#eee'},
     yaxis:{title:{text:'% of opinions satisfied'},range:[0,102],gridcolor:'#eee'},legend:{orientation:'h',y:-0.18},
     shapes:[[0,200/3,'rgba(192,57,43,0.06)'],[200/3,80,'rgba(242,166,0,0.07)'],[80,102,'rgba(0,138,23,0.06)']].map(([y0,y1,c])=>({type:'rect',xref:'paper',x0:0,x1:1,y0,y1,fillcolor:c,line:{width:0},layer:'below'})),
     annotations:[[90,'Strength (4 : 1 or better)','#0b5d1e'],[73,'Mixed','#7a5200'],[8,'Problem (under 2 : 1)','#a12a2a']].map(([y,t,c])=>({xref:'paper',x:0.005,xanchor:'left',y,text:t,showarrow:false,font:{size:11,color:c}}))},PCFG);
  // T3 groups
  const v=state.colorVar==='cluster'?'exp':state.colorVar;
  const seen=[...new Set(R.flatMap(r=>r.resp.map(x=>x.bg[v])))].filter(c=>c!==MISSING);
  const cats=[...VARS[v].cats.filter(c=>seen.includes(c)),...seen.filter(c=>!VARS[v].cats.includes(c))];
  const gStat=(r,c)=>{const sc=r.resp.filter(x=>c===null||x.bg[v]===c).map(satScore).filter(Boolean).map(x=>x.v);return{m:mean(sc),n:sc.length}};
  const gTr=(c,name,line)=>{const G=R.map(r=>gStat(r,c));return{type:'scatter',mode:'lines+markers',name,x:X,y:G.map(g=>g.n?g.m:null),line,
    marker:{size:10,color:G.map(g=>c!==null&&g.n<SMALL_N?'#fff':line.color),line:{color:line.color,width:2}},customdata:G.map((g,i)=>[g.n,roundLab(R[i]),c!==null&&g.n<SMALL_N?' ⚠ small group':'']),
    hovertemplate:`<b>${esc(name)}</b> · %{customdata[1]}<br>Average score %{y:.1f} (n=%{customdata[0]}%{customdata[2]})<extra></extra>`}};
  Plotly.react($('trendGroups'),[...cats.map(c=>gTr(c,c,{color:colorOf(v,c),width:2.5})),gTr(null,'Everyone',{color:'#191919',width:3,dash:'dash'})],
    {font:FONT,margin:{l:60,r:20,t:20,b:50},xaxis:{type:'date',tickvals:X,ticktext:R.map((r,i)=>`Round ${i+1}<br>${fmtDay(r.date)}`),gridcolor:'#eee'},
     yaxis:{title:{text:`average weighted satisfaction · by ${VARS[v].short.toLowerCase()}`},range:[10,50],gridcolor:'#eee'},legend:{orientation:'h',y:-0.18},
     shapes:[{type:'line',xref:'paper',x0:0,x1:1,y0:30,y1:30,line:{dash:'dot',color:'#888',width:1}},{type:'line',xref:'paper',x0:0,x1:1,y0:36,y1:36,line:{dash:'dot',color:'#0b5d1e',width:1}}],
     annotations:[{xref:'paper',x:1,xanchor:'right',y:30,yanchor:'top',text:'neutral (30)',showarrow:false,font:{size:10,color:'#666'}},{xref:'paper',x:1,xanchor:'right',y:36,yanchor:'bottom',text:'happy (36+)',showarrow:false,font:{size:10,color:'#0b5d1e'}}]},PCFG);
  // T4 values
  Plotly.react($('trendValue'),PILLARS.map((s,j)=>({type:'scatter',mode:'lines+markers',name:`${s.p} (${s.q==='core'?'Core':'Extra'})`,x:X,y:M.map(m=>m.st[j].mean/s.total*100),
      line:{color:PILLAR_COL[s.p],width:2.5,dash:s.q==='core'?'solid':'dash'},marker:{size:9},customdata:M.map((m,i)=>[m.st[j].mean,s.total,roundLab(R[i])]),
      hovertemplate:`<b>${s.p}</b> · %{customdata[2]}<br>%{customdata[0]:.1f} of %{customdata[1]} tokens on average (%{y:.0f}%)<extra></extra>`})),
    {font:FONT,margin:{l:60,r:20,t:20,b:50},xaxis:{type:'date',tickvals:X,ticktext:R.map((r,i)=>`Round ${i+1}<br>${fmtDay(r.date)}`),gridcolor:'#eee'},
     yaxis:{title:{text:'average share of tokens (%)'},rangemode:'tozero',gridcolor:'#eee'},legend:{orientation:'h',y:-0.18}},PCFG);
}
function showError(e){console.error(e);$('status').markup='<span class="bad">Could not read file: '+esc(e.message)+'</span>'}

// ---------- Rendering ----------
function renderAll(){
  if(!state.data)return;
  queueMicrotask(()=>document.dispatchEvent(new Event('survey:render')));
  computeClusters();
  renderStatus();renderRounds();renderChips();renderRisk();renderKeep();renderLost();renderLongest();renderFindings();renderBackground();
  renderCore();renderExtra();renderCompare();renderSatisfaction();
  renderClusters();renderCorr();renderTable();renderComments();renderDQ();
  if(state.selected)openDrawer(state.selected,true);
}
function renderStatus(){
  const R=state.data.resp,a=activeResp();
  const t=state.loadedAt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  $('status').markup=`${state.cur&&state.rounds.length>1?`<b>Showing round ${sortedRounds().indexOf(state.cur)+1} of ${state.rounds.length}</b> (${roundLab(state.cur)}) · `:''}<b>${esc(state.fileName)}</b> · ${R.length} responses · valid Core: ${R.filter(r=>r.coreValid).length} · valid Extra Effort: ${R.filter(r=>r.extraValid).length} · <b>${a.length} in current filter</b> · loaded ${t}${state.handle?' · <span title="re-checked every 5 s">watching for updates</span>':''}`;
}
function renderChips(){
  const v=state.colorVar,R=state.data.resp;
  $('chips').markup=catsOf(v).map(c=>{const n=R.filter(r=>valOf(r,v)===c).length;
    return `<span class="chip${state.hidden[v].has(c)?' off':''}" data-cat="${esc(c)}" title="Click to switch this group off/on"><span class="sw" style="background:${colorOf(v,c)}"></span>${esc(c)} <small>${n}</small></span>`}).join('');
  $('chips').querySelectorAll('.chip').forEach(el=>el.onclick=()=>{const c=el.dataset.cat,h=state.hidden[v];h.has(c)?h.delete(c):h.add(c);renderAll()});
  const others=Object.keys(state.hidden).filter(k=>k!==v&&state.hidden[k].size).map(k=>`${VARS[k].short}: ${[...state.hidden[k]].join(', ')} hidden`);
  $('otherFilters').textContent=others.length?'Also filtered → '+others.join(' · '):'';
}

function renderBackground(){
  const R=state.data.resp;
  $('bgBars').markup='';
  for(const v of ['pos','exp','ten']){
    const d=document.createElement('div');d.className='plot';d.style.height='230px';$('bgBars').appendChild(d);
    const cats=catsOf(v);const n=cats.map(c=>R.filter(r=>r.bg[v]===c).length);
    Plotly.react(d,[{type:'bar',orientation:'h',y:cats,x:n,marker:{color:cats.map(c=>colorOf(v,c))},text:n.map(String),textposition:'outside',cliponaxis:false,
      hovertemplate:'%{y}: %{x} respondent(s)<extra></extra>'}],
      {title:{text:VARS[v].label,font:{size:13}},font:FONT,margin:{l:200,r:30,t:36,b:30},yaxis:{autorange:'reversed'},xaxis:{dtick:1,rangemode:'tozero',gridcolor:'#e7e7e7'},bargap:.35},PCFG);
  }
  const pairs=[['pos','exp'],['pos','ten'],['exp','ten']];
  $('bgCross').markup=pairs.map(([a,b])=>{
    const ca=catsOf(a),cb=catsOf(b);const max=Math.max(1,...ca.flatMap(x=>cb.map(y=>R.filter(r=>r.bg[a]===x&&r.bg[b]===y).length)));
    return `<div class="tablewrap" style="max-height:none"><table class="xt"><tr><th>${VARS[a].short} ↓ / ${VARS[b].short} →</th>${cb.map(y=>`<th style="font-weight:500">${esc(y)}</th>`).join('')}</tr>`+
      ca.map(x=>`<tr><th style="font-weight:500"><span class="dot" style="background:${colorOf(a,x)}"></span>${esc(x)}</th>${cb.map(y=>{const n=R.filter(r=>r.bg[a]===x&&r.bg[b]===y).length;return `<td style="background:rgba(37,125,224,${n?0.12+0.6*n/max:0})">${n||''}</td>`}).join('')}</tr>`).join('')+'</table></div>';
  }).join('');
}

// Display offsets for identical coordinates (values themselves are never changed)
function offsets(list,keyFn,on){
  const seen={},out={};
  const dirs=[[0,0,0],[1,-.5,-.5],[-.5,1,-.5],[-.5,-.5,1],[-1,.5,.5],[.5,-1,.5],[.5,.5,-1]];
  for(const r of list){const k=keyFn(r);const i=seen[k]=(seen[k]??-1)+1;
    const d=dirs[i%dirs.length],s=on?0.22*(1+Math.floor(i/dirs.length)):0;out[r.id]=d.map(x=>x*s)}
  return out;
}
function knowCell(r){const k=knowledge(r),b=KNOW_BANDS.find(x=>x[1]===k.band);
  return b?`<span class="sat" style="background:${b[2]};color:${b[3]};padding:1px 8px" title="Estimate from experience, tenure and position">${b[1]}</span>`:'<span class="muted" title="a background answer is missing or unrecognised">unknown</span>'}
function scoreCell(r){const s=satScore(r);if(!s)return'<span class="muted" title="no usable answers">–</span>';
  const c=s.v<30?['#fde8e8','#a12a2a']:s.v<40?['#fff4dc','#7a5200']:['#e3f4e6','#0b5d1e'];
  return `<span class="sat" style="background:${c[0]};color:${c[1]};font-weight:700;padding:1px 8px" title="${CORE.map(p=>`${p}: ${r.core[p]} tokens × ${SAT.indexOf(r.csat[p])+1||'n/a'}`).join('\n')}">${Math.round(s.v)}${s.partial?'*':''}</span>`}
function bgTip(r){const v=state.colorVar;return (v!=='cluster'?`${VARS[v].short}: ${esc(r.bg[v])}<br>`:'')+`Knowledge at stake: ${knowledge(r).band}<br>`}
function satLine(obj,list){return list.map(p=>`${p}: ${obj[p]??'(no answer)'}`).join('<br>')}
function tipCore(r){return `<b>${r.id}</b><br>`+bgTip(r)+
  `<b>Tokens</b> Pay ${r.core.Pay} · Type of work ${r.core['Type of work']} · Culture ${r.core.Culture}<br><i>Satisfaction now</i><br>${satLine(r.csat,CORE)}`+
  (state.colorVar==='cluster'?`<br>Preference group: ${r.cluster}`:'')}
function tipExtra(r){return `<b>${r.id}</b><br>`+bgTip(r)+
  `<b>Tokens</b> Money ${r.extra.Money} · Time ${r.extra.Time} · Work ${r.extra.Work} · <b>Acknowledgement ${r.extra.Acknowledgement}</b><br><i>Satisfaction with current rewards</i><br>${satLine(r.esat,EXTRA)}`+
  (state.colorVar==='cluster'?`<br>Preference group: ${r.cluster}`:'')}

// Means to overlay: colour-group means (◆) and preference-group means (★). coordFn gives a person's plotted coordinates (no display offset).
function meanSets(kind,items,coordFn){
  const isCore=kind==='core',out=[];
  if(isCore?state.centCore:state.centExtra)for(const g of groupsOf(items,state.colorVar)){if(!g.items.length)continue;
    out.push({label:g.cat,n:g.items.length,color:g.color,sym:'diamond',kind:'colour',m:coordFn(g.items)})}
  if(isCore?state.prefCore:state.prefExtra)for(const c of VARS.cluster.cats.filter(isGrp)){const L=items.filter(r=>r.cluster===c);if(!L.length)continue;
    out.push({label:c,n:L.length,color:colorOf('cluster',c),sym:'star',kind:'pref',m:coordFn(L)})}
  return out;
}
const meanTip=(x,dims,unit)=>`<b>${x.kind==='pref'?'Preference group':'Mean of'} ${esc(x.label)}</b> (${nTxt(x.n)})<br>${dims.map((d,i)=>d+' '+fmt(x.m[i])+unit).join(' · ')}<br>Averages hide spread: turn on the people to check.<extra></extra>`;
function scatter3d(div,kind){
  const isCore=kind==='core',dims=isCore?CORE:['Money','Time','Work'],tot=isCore?CORE_TOTAL:EXTRA_TOTAL;
  const valid=state.data.resp.filter(r=>isCore?r.coreValid:r.extraValid);
  const vals=r=>dims.map(p=>isCore?r.core[p]:r.extra[p]);
  const off=offsets(valid,r=>vals(r).join(','),isCore?state.sepCore:state.sepExtra);
  const xyz=r=>{const v=vals(r),o=off[r.id];return v.map((x,i)=>x+o[i])};
  const size=r=>!isCore&&state.ackSize?7+r.extra.Acknowledgement*2.4:10;
  const v=state.colorVar,traces=[];
  traces.push({type:'mesh3d',x:[tot,0,0],y:[0,tot,0],z:[0,0,tot],i:[0],j:[1],k:[2],color:'#257de0',opacity:.07,hoverinfo:'skip',showlegend:false,name:'plane'});
  const inactive=valid.filter(r=>!isActive(r));
  const showP=isCore?state.peopleCore:state.peopleExtra;
  if(showP&&state.ghost&&inactive.length){const P=inactive.map(xyz);
    traces.push({type:'scatter3d',mode:'markers',name:'switched off',x:P.map(p=>p[0]),y:P.map(p=>p[1]),z:P.map(p=>p[2]),
      marker:{size:inactive.map(size),color:'#bdbdbd',opacity:.25},text:inactive.map(isCore?tipCore:tipExtra),customdata:inactive.map(r=>r.id),hovertemplate:'%{text}<extra>switched off</extra>'})}
  for(const g of groupsOf(valid.filter(isActive),v)){ if(!g.items.length||!showP)continue;
    const P=g.items.map(xyz);
    traces.push({type:'scatter3d',mode:'markers',name:`${g.cat} (${nTxt(g.items.length)})`,x:P.map(p=>p[0]),y:P.map(p=>p[1]),z:P.map(p=>p[2]),
      marker:{size:g.items.map(size),color:g.color,symbol:g.items.map(symbolOf),line:{color:'#ffffff',width:1},opacity:.95},
      text:g.items.map(isCore?tipCore:tipExtra),customdata:g.items.map(r=>r.id),hovertemplate:'%{text}<extra></extra>'});
  }
  for(const x of meanSets(kind,valid.filter(isActive),L=>dims.map((_,i)=>mean(L.map(r=>vals(r)[i]))))){
    traces.push({type:'scatter3d',mode:'markers+text',name:`${x.sym==='star'?'★':'◆'} ${x.label} (${nTxt(x.n)})`,showlegend:!showP||x.kind==='pref',x:[x.m[0]],y:[x.m[1]],z:[x.m[2]],
      text:[x.kind==='pref'||!showP?x.label:''],textposition:x.kind==='pref'?'top center':'bottom center',textfont:{size:12,color:'#191919'},
      marker:{size:x.kind==='pref'?11:9,symbol:'diamond',color:x.color,line:{color:'#191919',width:x.kind==='pref'?3:2}},hovertemplate:meanTip(x,dims,'')})}
  const sel=valid.find(r=>r.id===state.selected);
  if(sel&&showP){const p=xyz(sel);traces.push({type:'scatter3d',mode:'markers',showlegend:false,x:[p[0]],y:[p[1]],z:[p[2]],
    marker:{size:size(sel)+7,color:'rgba(0,0,0,0)',line:{color:'#191919',width:3}},hoverinfo:'skip'})}
  const ax=t=>({title:{text:t},range:[0,tot],dtick:isCore?1:2,backgroundcolor:'#fbfbfb',gridcolor:'#e2e2e2',zerolinecolor:'#c2c2c2'});
  Plotly.react(div,traces,{font:FONT,margin:{l:0,r:0,t:10,b:0},uirevision:kind,
    scene:{xaxis:ax(dims[0]+' tokens'),yaxis:ax(dims[1]+' tokens'),zaxis:ax(dims[2]+' tokens'),aspectmode:'cube',camera:{eye:{x:1.25,y:1.25,z:0.9}}},
    legend:{title:{text:VARS[v].short},x:0,y:1,bgcolor:'rgba(255,255,255,.85)'}},PCFG);
  bindClick(div);
  return valid;
}
function bindClick(div){if(div._clickBound)return;div._clickBound=true;div.on('plotly_click',e=>{const id=e.points&&e.points[0]&&e.points[0].customdata;if(typeof id==='string'&&/^P\d+$/.test(id))openDrawer(id)})}

function renderCore(){
  const valid=scatter3d($('core3d'),'core');
  renderTern($('coreTern'),'core');
  $('coreCount').markup=`${valid.length} respondents with a valid Core Aspects split; ${valid.filter(isActive).length} in the current filter.`;
}
function renderExtra(){
  const valid=scatter3d($('extra3d'),'extra');
  renderTern($('extraTern'),'extra');
  $('extraCount').markup=`${valid.length} respondents with a valid Extra Effort split; ${valid.filter(isActive).length} in the current filter.`;
}

// Flat (ternary) view. Core: the three token values themselves (they always add up to 10).
// Extra Effort: Money, Time and Work as a share of the tokens NOT given to Acknowledgement
// (the submitted values are not changed; the tooltip shows them). Labels sit on the edge that carries each scale.
function renderTern(div,kind){
  const isCore=kind==='core',names=isCore?CORE:['Money','Time','Work'];
  const all=state.data.resp.filter(r=>isCore?r.coreValid:r.extraValid);
  const raw=r=>names.map(n=>(isCore?r.core:r.extra)[n]);
  const valid=isCore?all:all.filter(r=>raw(r).reduce((a,b)=>a+b,0)>0);
  const dropped=all.length-valid.length;
  const sum=r=>raw(r).reduce((a,b)=>a+b,0);
  const shareKey=r=>isCore?raw(r).join(','):raw(r).map(x=>(x/sum(r)).toFixed(4)).join(',');
  const off=offsets(valid,shareKey,isCore?state.sepCore:state.sepExtra);
  const tot=isCore?CORE_TOTAL:100;
  // coordinates: core = tokens; extra = % share of (Money+Time+Work), plus the same small display offset
  const abc=r=>{const v=raw(r),S=sum(r);return v.map((x,i)=>(isCore?x:100*x/S)+off[r.id][i]*(isCore?1:100/S))};
  const tip=isCore?tipCore:(r=>tipExtra(r)+`<br><i>Flat view: Money ${pct(r.extra.Money/sum(r))}, Time ${pct(r.extra.Time/sum(r))}, Work ${pct(r.extra.Work/sum(r))} of the ${sum(r)} non-Acknowledgement tokens</i>`);
  const size=r=>!isCore&&state.ackSize?8+r.extra.Acknowledgement*2.4:11;
  const v=state.colorVar,traces=[],inactive=valid.filter(r=>!isActive(r));
  const O=[2,0,1]; // ternary a (top), b (left), c (right) = 3D z (height), x, y: same layout as the 3D view's flat face
  const tr=(L,extra)=>({type:'scatterternary',mode:'markers',a:L.map(r=>abc(r)[O[0]]),b:L.map(r=>abc(r)[O[1]]),c:L.map(r=>abc(r)[O[2]]),text:L.map(tip),customdata:L.map(r=>r.id),hovertemplate:'%{text}<extra></extra>',showlegend:false,...extra});
  const showP=isCore?state.peopleCore:state.peopleExtra;
  if(showP&&state.ghost&&inactive.length)traces.push(tr(inactive,{marker:{size:inactive.map(size),color:'#cfcfcf'}}));
  for(const g of groupsOf(valid.filter(isActive),v)){if(!g.items.length||!showP)continue;
    traces.push(tr(g.items,{name:g.cat,marker:{size:g.items.map(size),color:g.color,symbol:g.items.map(symbolOf),line:{color:'#fff',width:1.5}}}))}
  const coord=r=>{const v=raw(r),S=sum(r);return v.map(x=>isCore?x:100*x/S)};
  const MS=meanSets(kind,valid.filter(isActive),L=>[0,1,2].map(i=>mean(L.map(r=>coord(r)[i]))));
  // spread labels so close stars do not overprint: leftmost label goes left, rightmost right, the rest above/below
  const lx=x=>x.m[O[2]]-x.m[O[1]],ord=MS.slice().sort((p,q)=>lx(p)-lx(q)),posOf=new Map();
  ord.forEach((x,i)=>posOf.set(x,ord.length<2?'top center':i===0?'middle left':i===ord.length-1?'middle right':i%2?'top center':'bottom center'));
  for(const x of MS){
    traces.push({type:'scatterternary',mode:'markers+text',a:[x.m[O[0]]],b:[x.m[O[1]]],c:[x.m[O[2]]],showlegend:false,text:[x.kind==='pref'||!showP?'\u2002'+x.label+'\u2002':''],textposition:posOf.get(x),cliponaxis:false,textfont:{size:13,color:'#191919',weight:600,shadow:'0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff'},
      marker:{size:x.kind==='pref'?20:15,symbol:x.sym,color:x.color,line:{color:'#191919',width:2}},hovertemplate:meanTip(x,names,isCore?'':'%')})}
  const sel=valid.find(r=>r.id===state.selected);
  if(sel&&showP){const q=abc(sel);traces.push({type:'scatterternary',mode:'markers',a:[q[O[0]]],b:[q[O[1]]],c:[q[O[2]]],marker:{size:size(sel)+9,color:'rgba(0,0,0,0)',line:{color:'#191919',width:2.5}},hoverinfo:'skip',showlegend:false})}
  const ax={title:{text:''},min:0,dtick:isCore?2:20,ticksuffix:isCore?'':'%',gridcolor:'#e7e7e7',linecolor:'#c2c2c2',tickfont:{size:11}};
  const M={l:70,r:70,t:30,b:60};
  Plotly.react(div,traces,{font:FONT,margin:M,ternary:{sum:tot,aaxis:ax,baxis:ax,caxis:ax,bgcolor:'#fbfbfb'},annotations:[]},PCFG);
  // edge labels: compute where Plotly drew the triangle (equilateral, centred in the plot area)
  const sz=div._fullLayout._size,W=sz.w,H=sz.h,R3=Math.sqrt(3);
  let tw=W,th=W*R3/2;if(th>H){th=H;tw=H*2/R3}
  const x0=(W-tw)/2,y0=(H-th)/2,T=[x0+tw/2,y0],BL=[x0,y0+th],BR=[x0+tw,y0+th];
  const P=(pt,nx,ny,d)=>({x:(pt[0]+nx*d)/W,y:1-(pt[1]+ny*d)/H});
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const unit=isCore?'tokens':'% share';
  const lab=(i)=>`<b>${names[i]}</b> ${unit}`;
  const max=isCore?CORE_TOTAL:'100%';
  const ann=(pt,ang,text,nx,ny)=>({...P(pt,nx,ny,46),xref:'paper',yref:'paper',text,textangle:ang,showarrow:false,font:{size:12,color:'#191919'},xanchor:'center',yanchor:'middle'});
  Plotly.relayout(div,{annotations:[
    ann(mid(BL,T),-60,`${lab(O[0])}:  0 → ${max} (top corner)`,-R3/2,-0.5),
    ann(mid(BL,BR),0,`${lab(O[1])}:  ${max} (left corner) ← 0`,0,0.9),
    ann(mid(BR,T),60,`${lab(O[2])}:  0 → ${max} (right corner)`,R3/2,-0.5),
  ]});
  bindClick(div);
  if(!isCore)$('extraTernNote').markup=dropped?`${dropped} respondent(s) gave all 12 tokens to Acknowledgement and cannot be placed on this triangle.`:'';
}
window.addEventListener('resize',()=>{clearTimeout(window._rt);window._rt=setTimeout(resizePlots,250)});

// strip / box plot per group for one numeric value
function stripPlot(div,list,fn,ytitle,max,title){
  const v=state.colorVar,traces=[];
  for(const g of groupsOf(list,v)){if(!g.items.length)continue;
    const big=g.items.length>=SMALL_N, lab=`${g.cat}<br>(${nTxt(g.items.length)})`;
    traces.push({type:'box',name:lab,x:g.items.map(()=>lab),y:g.items.map(fn),boxpoints:'all',jitter:.45,pointpos:0,
      marker:{color:g.color,size:9,line:{color:'#fff',width:1}},line:{color:big?'#777':'rgba(0,0,0,0)',width:1},fillcolor:big?'rgba(0,0,0,0.03)':'rgba(0,0,0,0)',
      hoveron:'points',text:g.items.map(r=>`${r.id} · ${esc(valOf(r,v))}: ${fn(r)}`),customdata:g.items.map(r=>r.id),hovertemplate:'%{text}<extra></extra>',showlegend:false});
    const m=mean(g.items.map(fn));
    traces.push({type:'scatter',mode:'markers',x:[lab],y:[m],marker:{symbol:'line-ew',size:28,line:{color:'#191919',width:2}},showlegend:false,
      hovertemplate:`Mean ${fmt(m)} (${nTxt(g.items.length)})<extra></extra>`});
  }
  // trend: join group averages in the categories' natural order (not for computed preference groups)
  let sub='',shapes=[];
  if(v!=='cluster'){
    const G=groupsOf(list,v).filter(g=>g.items.length&&VARS[v].cats.includes(g.cat));
    if(G.length>=2){
      traces.push({type:'scatter',mode:'lines+markers',x:G.map(g=>`${g.cat}<br>(${nTxt(g.items.length)})`),y:G.map(g=>mean(g.items.map(fn))),
        line:{color:'#191919',width:2,dash:'dash'},marker:{size:9,color:G.map(g=>g.items.length<WARN_N?'#fff':'#191919'),line:{color:'#191919',width:2}},showlegend:false,
        customdata:G.map(g=>g.items.length),hovertemplate:'Trend: group average %{y:.1f} (n=%{customdata})<br>Hollow point = fewer than 3 people<extra></extra>'});
      const L=list.filter(r=>VARS[v].cats.includes(valOf(r,v)));
      const t=L.length>=4?spearmanTest(L.map(r=>VARS[v].cats.indexOf(valOf(r,v))),L.map(fn)):{rho:NaN,p:NaN};
      if(Number.isFinite(t.rho))sub=`<br><span style="font-size:11px;color:#666">steady rise/fall across ${VARS[v].short.toLowerCase()} order: ρ=${t.rho.toFixed(2)}, ${chanceTxt(t)} (p=${t.p.toFixed(2)})</span>`;
      const om=mean(list.map(fn));
      shapes=[{type:'line',xref:'paper',x0:0,x1:1,y0:om,y1:om,line:{color:'#9c9c9c',width:1,dash:'dot'}}];
    }
  }
  Plotly.react(div,traces,{font:FONT,title:{text:title+sub,font:{size:13}},margin:{l:50,r:10,t:sub?52:36,b:70},shapes,
    yaxis:{title:{text:ytitle},range:[-0.5,max+0.5],dtick:max>10?2:1,gridcolor:'#eee',zeroline:false},xaxis:{tickfont:{size:11}}},PCFG);
  bindClick(div);
}

function renderCompare(){
  const a=activeResp();
  $('cmpPlots').markup='';
  const specs=[...CORE.map(p=>({p,kind:'core',max:CORE_TOTAL})),...EXTRA.map(p=>({p,kind:'extra',max:EXTRA_TOTAL}))];
  for(const s of specs){const d=document.createElement('div');d.className='plot';d.style.height='330px';$('cmpPlots').appendChild(d);
    const list=a.filter(r=>s.kind==='core'?r.coreValid:r.extraValid);
    stripPlot(d,list,r=>r[s.kind][s.p],'tokens',s.max,`${s.kind==='core'?'Core':'Extra Effort'}: ${s.p} (tokens out of ${s.max}; n=${list.length} people)`)}
  // group table
  const v=state.colorVar;
  let h=`<table><tr><th>${VARS[v].short} group</th><th class="num">n (Core / Extra)</th>${CORE.map(p=>`<th class="num">${p}</th>`).join('')}${EXTRA.map(p=>`<th class="num">${p}</th>`).join('')}</tr>`;
  for(const g of groupsOf(a,v)){if(!g.items.length)continue;
    const c=g.items.filter(r=>r.coreValid),e=g.items.filter(r=>r.extraValid);
    const cell=(L,k,p)=>{const x=L.map(r=>r[k][p]);return x.length?`<td class="num">${fmt(mean(x))}<br><span class="muted">${Math.min(...x)}–${Math.max(...x)}</span></td>`:'<td class="num">–</td>'};
    h+=`<tr><td><span class="dot" style="background:${g.color}"></span>${esc(g.cat)}${nBadge(Math.min(c.length,e.length))}</td><td class="num">${c.length} / ${e.length}</td>${CORE.map(p=>cell(c,'core',p)).join('')}${EXTRA.map(p=>cell(e,'extra',p)).join('')}</tr>`}
  const ac=a.filter(r=>r.coreValid),ae=a.filter(r=>r.extraValid);
  h+=`<tr><td><b>Everyone in filter</b></td><td class="num">${ac.length} / ${ae.length}</td>${CORE.map(p=>{const x=ac.map(r=>r.core[p]);return `<td class="num"><b>${fmt(mean(x))}</b><br><span class="muted">${x.length?Math.min(...x)+'–'+Math.max(...x):''}</span></td>`}).join('')}${EXTRA.map(p=>{const x=ae.map(r=>r.extra[p]);return `<td class="num"><b>${fmt(mean(x))}</b><br><span class="muted">${x.length?Math.min(...x)+'–'+Math.max(...x):''}</span></td>`}).join('')}</tr></table>`;
  $('grpTable').markup=h+'<p class="muted" style="margin:6px 8px">Mean tokens, with the lowest–highest value underneath. A difference in means of about 1 token, inside overlapping ranges, is not a finding on its own. Check the dot charts above.</p>';
  // permutation
  let p=`<table><tr><th>Grouping</th><th>Token question</th><th class="num">People</th><th class="num">Groups</th><th class="num">Avg difference, same group</th><th class="num">Avg difference, any pair</th><th class="num">Shuffles as alike</th><th>Reading</th></tr>`;
  for(const v2 of ['pos','exp','ten'])for(const sp of ['core','extra']){
    const list=a.filter(r=>okFor(r,sp)&&r.bg[v2]!==MISSING);
    const res=list.length>=4?permTest(list,v2,sp):null;
    if(!res){p+=`<tr><td>${VARS[v2].short}</td><td>${sp==='core'?'Core Aspects':'Extra Effort'}</td><td class="num">${list.length}</td><td colspan="5" class="muted">Not enough people sharing a group to test.</td></tr>`;continue}
    const rel=(res.obs/res.overall-1)*100;
    const reading=res.groups<2?'only one group in filter':res.p<0.05?`same-group pairs ${Math.abs(rel).toFixed(0)}% ${rel<0?'more alike':'less alike'}. Possible pattern, check charts`:`no clearer than chance (${rel<0?Math.abs(rel).toFixed(0)+'% more alike':Math.abs(rel).toFixed(0)+'% less alike'})`;
    p+=`<tr><td>${VARS[v2].short}</td><td>${sp==='core'?'Core Aspects':'Extra Effort'}</td><td class="num">${res.n}</td><td class="num">${res.groups}</td><td class="num">${fmt(res.obs,2)}</td><td class="num">${fmt(res.overall,2)}</td><td class="num">${(res.p*100).toFixed(1)}%</td><td>${reading}</td></tr>`}
  $('permTable').markup=p+'</table>';
}

// ---------- Satisfaction ----------
const SAT_ALL=[...SAT,NA];
function satStack(div,rowsSpec,title,height,asPct){
  // rowsSpec: [{label, answers:[{id,v}]}]; asPct: bars as % of each row's answers (counts stay in the labels)
  const tot=r=>r.answers.length||1;
  const traces=SAT_ALL.map(s=>({type:'bar',orientation:'h',name:s,y:rowsSpec.map(r=>r.label),
    x:rowsSpec.map(r=>{const n=r.answers.filter(a=>a.v===s).length;return asPct?n/tot(r)*100:n}),
    marker:{color:SAT_COL[s],line:{color:'#fff',width:2}},
    text:rowsSpec.map(r=>{const n=r.answers.filter(a=>a.v===s).length;return n?String(n):''}),textposition:'inside',insidetextanchor:'middle',
    textfont:{color:SAT_INK[s]||'#191919'},
    customdata:rowsSpec.map(r=>asPct?`${r.answers.filter(a=>a.v===s).length} answers`:r.answers.filter(a=>a.v===s).map(a=>a.id).join(', ')),
    hovertemplate:asPct?`%{y}<br>${s}: %{customdata} (%{x:.0f}%)<extra></extra>`:`%{y}<br>${s}: %{x}<br>%{customdata}<extra></extra>`}));
  const blank=rowsSpec.map(r=>{const n=r.answers.filter(a=>!a.v).length;return asPct?n/tot(r)*100:n});
  if(blank.some(Boolean))traces.push({type:'bar',orientation:'h',name:'(no answer)',y:rowsSpec.map(r=>r.label),x:blank,marker:{color:'#fff',line:{color:'#c2c2c2',width:1}},hovertemplate:'%{y}<br>no answer: %{x}<extra></extra>'});
  Plotly.react(div,traces,{barmode:'stack',font:FONT,title:title?{text:title,font:{size:13}}:undefined,showlegend:false,
    margin:{l:title?175:230,r:10,t:title?34:10,b:30},yaxis:{autorange:'reversed',tickfont:{size:11}},xaxis:asPct?{title:{text:'% of answers'},range:[0,100],dtick:10,gridcolor:'#eee'}:{title:{text:'respondents'},dtick:1,gridcolor:'#eee'},bargap:.3},PCFG);
}
function renderSatisfaction(){
  $('satLegend').markup=SAT_ALL.map(s=>`<span><span class="sw" style="background:${SAT_COL[s]}"></span>${s}</span>`).join('');
  const a=activeResp();
  const pillars=[...CORE.map(p=>({p,k:'csat',lab:`Core · ${p}`})),...EXTRA.map(p=>({p,k:'esat',lab:`Extra effort reward · ${p}`}))];
  const v=state.colorVar;
  $('satByGroup').markup='';
  for(const s of pillars){const d=document.createElement('div');d.className='plot';$('satByGroup').appendChild(d);
    const gs=groupsOf(a,v).filter(g=>g.items.length);
    d.style.height=(70+gs.length*42)+'px';
    satStack(d,gs.map(g=>({label:`${g.cat} (${nTxt(g.items.length)})`,answers:g.items.map(r=>({id:r.id,v:r[s.k][s.p]}))})),s.lab)}
  // priority vs satisfaction
  prioCombined($('prioCombCore'),a,'core');prioCombined($('prioCombExtra'),a,'extra');
  $('prioSat').markup='';
  for(const s of pillars){const d=document.createElement('div');d.className='plot';d.style.height='300px';$('prioSat').appendChild(d);
    const tk=s.k==='csat'?'core':'extra',tot=s.k==='csat'?CORE_TOTAL:EXTRA_TOTAL;
    const base=a.filter(r=>s.k==='csat'?r.coreValid:r.extraValid),list=base.filter(r=>SAT.includes(r[s.k][s.p])),naN=base.filter(r=>r[s.k][s.p]===NA).length;
    const seen={},traces=[];
    const pos=r=>{const key=r[tk][s.p]+'|'+r[s.k][s.p];const i=seen[key]=(seen[key]??-1)+1;const dx=[0,.18,-.18,.36,-.36,.54,-.54][i%7];const dy=[0,.13,-.13,.26,-.26,0,0][i%7];return[r[tk][s.p]+dx,SAT.indexOf(r[s.k][s.p])+dy]};
    for(const g of groupsOf(list,v)){if(!g.items.length)continue;const P=g.items.map(pos);
      traces.push({type:'scatter',mode:'markers',name:g.cat,x:P.map(q=>q[0]),y:P.map(q=>q[1]),marker:{size:10,color:g.color,symbol:g.items.map(symbolOf),line:{color:'#fff',width:1}},
        text:g.items.map(r=>`${r.id} · ${esc(valOf(r,v))}<br>${s.p} tokens: ${r[tk][s.p]}<br>Satisfaction: ${r[s.k][s.p]}`),customdata:g.items.map(r=>r.id),hovertemplate:'%{text}<extra></extra>',showlegend:false})}
    const rt=(()=>{const L=list.filter(r=>SAT.includes(r[s.k][s.p]));return L.length>=4?spearmanTest(L.map(r=>r[tk][s.p]),L.map(r=>SAT.indexOf(r[s.k][s.p]))):{rho:NaN,p:NaN}})(),rho=rt.rho;
    Plotly.react(d,traces,{font:FONT,title:{text:`${s.lab}<br><span style="font-size:11px;color:#666">n=${list.length}${naN?` (${naN} not sure / N/A left out)`:''}${Number.isFinite(rho)?` · rank correlation ρ=${rho.toFixed(2)} (${chanceTxt(rt)}, p=${rt.p.toFixed(2)})`:''}</span>`,font:{size:13}},
      margin:{l:150,r:10,t:50,b:40},xaxis:{title:{text:`${s.p} tokens (out of ${tot})`},range:[-0.7,tot+0.7],dtick:tot>10?2:1,gridcolor:'#eee',zeroline:false},
      yaxis:{tickvals:SAT.map((_,i)=>i),ticktext:SAT.map(x=>x==='Neither satisfied nor dissatisfied'?'Neither':x),range:[-0.6,4.6],gridcolor:'#eee',zeroline:false}},PCFG);
    bindClick(d)}
}

function prioCombined(div,a,q){
  const names=q==='core'?CORE:EXTRA,sk=q==='core'?'csat':'esat',tot=q==='core'?CORE_TOTAL:EXTRA_TOTAL;
  const L=a.filter(r=>q==='core'?r.coreValid:r.extraValid),k=names.length,traces=[];
  names.forEach((p,pi)=>{
    const pts=L.filter(r=>SAT.includes(r[sk][p])),naN=L.filter(r=>r[sk][p]===NA).length,seen={};
    const rowOff=(pi-(k-1)/2)*(0.62/k);           // each pillar gets its own thin row in the band
    const P=pts.map(r=>{const key=r[q][p]+'|'+r[sk][p];const i=seen[key]=(seen[key]??-1)+1;
      return [r[q][p]+[0,.14,-.14,.28,-.28,.42,-.42][i%7],SAT.indexOf(r[sk][p])+rowOff]});
    const R=pts.filter(r=>SAT.includes(r[sk][p])),rt=R.length>=4?spearmanTest(R.map(r=>r[q][p]),R.map(r=>SAT.indexOf(r[sk][p]))):{rho:NaN,p:NaN},rho=rt.rho;
    traces.push({type:'scatter',mode:'markers',name:`${p} (n=${pts.length}${naN?`, ${naN} N/A left out`:''}${Number.isFinite(rho)?`, ρ=${rho.toFixed(2)} ${chanceTxt(rt)}`:''})`,x:P.map(v=>v[0]),y:P.map(v=>v[1]),
      marker:{size:10,color:PILLAR_COL[p],line:{color:'#fff',width:1}},
      text:pts.map(r=>`<b>${p}</b> · ${r.id} (knowledge: ${knowledge(r).band})<br>${p} tokens: ${r[q][p]} of ${tot}<br>Satisfaction with ${p}: ${r[sk][p]}`),
      customdata:pts.map(r=>r.id),hovertemplate:'%{text}<extra></extra>',legendgroup:p});
    const S=pts.filter(r=>SAT.includes(r[sk][p]));
    if(state.prioCentre&&S.length>=2){
      const t=S.map(r=>r[q][p]).sort((x,y)=>x-y),o=S.map(r=>SAT.indexOf(r[sk][p])).sort((x,y)=>x-y),n=S.length;
      const qt=(a,f)=>{const pos=(a.length-1)*f,lo=Math.floor(pos);return a[lo]+(a[Math.min(lo+1,a.length-1)]-a[lo])*(pos-lo)};
      const mx=mean(t),t1=qt(t,.25),t3=qt(t,.75);
      const med=o[Math.floor((n-1)/2)],s1=o[Math.floor((n-1)*.25)],s3=o[Math.ceil((n-1)*.75)];
      traces.push({type:'scatter',mode:'markers',legendgroup:p,showlegend:false,x:[mx],y:[med+rowOff],
        marker:{size:16,symbol:'diamond',color:PILLAR_COL[p],line:{color:'#191919',width:2}},
        error_x:{type:'data',symmetric:false,array:[t3-mx],arrayminus:[mx-t1],color:PILLAR_COL[p],thickness:2.5,width:6},
        error_y:{type:'data',symmetric:false,array:[s3-med],arrayminus:[med-s1],color:PILLAR_COL[p],thickness:2.5,width:6},
        hovertemplate:`<b>${p}: centre of ${n} people</b><br>Average tokens ${fmt(mx)} (middle half: ${fmt(t1)}–${fmt(t3)})<br>Middle satisfaction answer: ${SAT[med]}<br>Middle half: ${SAT[s1]} to ${SAT[s3]}<extra></extra>`});
    }
  });
  Plotly.react(div,traces,{font:FONT,title:{text:q==='core'?'Core Aspects: priority vs satisfaction':'Rewards for extra effort: priority vs satisfaction',font:{size:13}},
    margin:{l:150,r:10,t:40,b:90},legend:{orientation:'h',y:-0.2,x:0},
    xaxis:{title:{text:`tokens given to the pillar (out of ${tot})`},range:[-0.7,tot+0.7],dtick:tot>10?2:1,gridcolor:'#eee',zeroline:false},
    yaxis:{tickvals:SAT.map((_,i)=>i),ticktext:SAT.map(x=>x==='Neither satisfied nor dissatisfied'?'Neither':x),range:[-0.6,4.6],gridcolor:'#eee',zeroline:false},
    shapes:SAT.map((_,i)=>({type:'rect',xref:'paper',x0:0,x1:1,y0:i-0.45,y1:i+0.45,fillcolor:i%2?'rgba(0,0,0,0.025)':'rgba(0,0,0,0)',line:{width:0},layer:'below'}))},PCFG);
  bindClick(div);
}

// ---------- Clusters, correlations ----------
function renderClusters(){
  const a=activeResp(),space=state.clSpace,cats=VARS.cluster.cats.filter(isGrp);
  const dims=space==='core'?CORE.map(p=>['core',p]):space==='extra'?EXTRA.map(p=>['extra',p]):[...CORE.map(p=>['core',p]),...EXTRA.map(p=>['extra',p])];
  let h=`<table><tr><th>Preference group</th><th class="num">n</th>${dims.map(([k,p])=>`<th class="num">${k==='core'?'':'E: '}${p}</th>`).join('')}<th>Members</th></tr>`;
  for(const c of cats){const L=state.data.resp.filter(r=>r.cluster===c);
    h+=`<tr><td><span class="dot" style="background:${colorOf('cluster',c)}"></span>${c}${nBadge(L.length)}</td><td class="num">${L.length}</td>${dims.map(([k,p])=>{const x=L.map(r=>r[k][p]);return `<td class="num">${fmt(mean(x))}<br><span class="muted">${Math.min(...x)}–${Math.max(...x)}</span></td>`}).join('')}<td>${L.map(r=>r.id).join(', ')}</td></tr>`}
  // plain-language summary per group
  const MEAN={Pay:'salary is their main reason to stay, so pay reviews and salary bands matter most to them',
    'Type of work':'they stay for interesting, challenging work, so which projects and clients they get matters most',
    Culture:'they stay for the people and the atmosphere, so team, social life and how people are treated matter most',
    Money:'they want extra effort paid: overtime pay or bonuses',Time:'they want extra effort given back as time: time off in lieu or flexibility',
    Work:'they want extra effort rewarded with better or more interesting work',Acknowledgement:'they want extra effort to be noticed and recognised'};
  const word=d=>d>=1.5?'much more than':d>=0.5?'more than':d<=-1.5?'much less than':d<=-0.5?'less than':'about';
  $('clSummary').markup=cats.map(c=>{const L=state.data.resp.filter(r=>r.cluster===c);if(!L.length)return'';
    const D=dims.map(([k,p])=>{const tot=k==='core'?CORE_TOTAL:EXTRA_TOTAL,eq=tot/(k==='core'?CORE:EXTRA).length,m=mean(L.map(r=>r[k][p]));return{k,p,m,eq,tot,d:m-eq}});
    const hi=D.filter(x=>x.d>=0.5).sort((a,b)=>b.d-a.d),lo=D.filter(x=>x.d<=-0.5).sort((a,b)=>a.d-b.d);
    const jn=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
    const name=hi.length?hi.map(x=>x.p).join(' & ')+' first'+(lo.length?', low on '+jn(lo.map(x=>x.p)):''):'Balanced';
    const sc=L.map(satScore).filter(Boolean).map(x=>x.v),fl=L.filter(r=>riskOf(r).tier<=1).length;
    const plain=hi.length?`In plain terms: ${hi.map(x=>MEAN[x.p]).join('; and ')}.`+(lo.length?` ${jn(lo.map(x=>x.p))} ${lo.length>1?'carry':'carries'} little weight for them, so `+(space==='extra'||lo.every(x=>x.k==='extra')?`rewarding extra effort that way will mean little to them.`:`improving ${lo.length>1?'those':'it'} alone is unlikely to keep them.`):'')
      :'In plain terms: no single pillar dominates. They want a fair mix, so a clear weak spot in any one area is likely to be noticed.';
    return `<div class="card"><h4 style="cursor:default;color:${colorOf('cluster',c)}">${c} · ${name}${nBadge(L.length)}</h4>
      <div class="ctx">${D.map(x=>`<b style="color:${PILLAR_COL[x.p]}">${x.p}</b> ${fmt(x.m)} of ${x.tot} (${word(x.d)} an equal share)`).join(' · ')}</div>
      <div>${plain}</div>
      <div class="ctx" style="margin-top:6px">Weighted satisfaction with core aspects: average ${sc.length?fmt(mean(sc),0):'–'} (30 = neutral) · ${fl} of ${L.length} flagged High or Elevated in R.</div></div>`}).join('')
    +`<p class="muted" style="grid-column:1/-1;margin:0">Names are generated from the averages: a pillar counts as “first” when the group gives it at least half a token more than an equal share, and “low” when at least half a token less (${fmt(CORE_TOTAL/3)} of 10 for core, 3 of 12 for extra effort). Members are listed in the table below. Small groups describe only a few people.</p>`;
  const ng=state.data.resp.filter(r=>r.cluster==='(not grouped)'),un=state.data.resp.filter(r=>r.cluster===UNG);
  $('clProfile').markup=h+'</table>'+(un.length?`<p class="muted" style="margin:6px 8px"><b>Unusual split (not grouped):</b> ${un.length} ${un.length===1?'person gave a token split':'people gave token splits'} unlike any group of ${WARN_N} or more, so ${un.length===1?'they are':'they are'} not forced into one (${un.map(r=>r.id).join(', ')}). A group of one or two is not a preference group.</p>`:'')+(ng.length?`<p class="muted" style="margin:6px 8px">Not grouped (invalid or missing tokens for this comparison): ${ng.map(r=>r.id).join(', ')}</p>`:'')+'<p class="muted" style="margin:6px 8px">Mean tokens (range below) for the whole sample, ignoring filters. “E:” = Extra Effort tokens.</p>';
  $('clCross').markup=['pos','exp','ten'].map(v=>{const cb=catsOf(v);
    return `<div class="tablewrap" style="max-height:none"><table class="xt"><tr><th>Group ↓ / ${VARS[v].short} →</th>${cb.map(y=>`<th style="font-weight:500">${esc(y)}</th>`).join('')}</tr>`+
    cats.map(c=>`<tr><th style="font-weight:500"><span class="dot" style="background:${colorOf('cluster',c)}"></span>${c}</th>${cb.map(y=>{const n=state.data.resp.filter(r=>r.cluster===c&&r.bg[v]===y).length;return `<td style="background:rgba(37,125,224,${n?.12+.12*n:0})">${n||''}</td>`}).join('')}</tr>`).join('')+'</table></div>'}).join('');
  // distance heatmap ordered by cluster
  const L=state.data.resp.filter(r=>okFor(r,space)).sort((x,y)=>VARS.cluster.cats.indexOf(x.cluster)-VARS.cluster.cats.indexOf(y.cluster)||x.sheetRow-y.sheetRow);
  const D=distMatrix(L,space),lab=L.map(r=>`${r.id} ${r.cluster} · ${knowledge(r).band}`);
  Plotly.react($('distHeat'),[{type:'heatmap',z:D,x:lab,y:lab,colorscale:[[0,'#0f4a96'],[0.35,'#84b9f3'],[1,'#ffffff']],
    colorbar:{title:{text:'difference',side:'right'},thickness:12},customdata:L.map(r=>L.map(s=>`${r.id} (${knowledge(r).band}) vs ${s.id} (${knowledge(s).band})`)),
    hovertemplate:'%{customdata}<br>token difference: %{z:.2f}<extra></extra>'}],
    {font:FONT,title:{text:'A2 · How similar each pair of people is (darker = more similar token split)',font:{size:13}},margin:{l:20,r:10,t:40,b:20},
     xaxis:{showticklabels:false},yaxis:{autorange:'reversed',showticklabels:false}},PCFG);
}
function renderCorr(){
  const a=activeResp().filter(r=>r.coreValid&&r.extraValid);
  const lab=[...CORE,...EXTRA.map(p=>'E: '+p)],get=[...CORE.map(p=>r=>r.core[p]),...EXTRA.map(p=>r=>r.extra[p])];
  const T=get.map((f,i)=>get.map((g,j)=>i===j?{rho:1,p:NaN}:spearmanTest(a.map(f),a.map(g)))),M=T.map(r=>r.map(t=>t.rho));
  Plotly.react($('corrHeat'),[{type:'heatmap',z:M,x:lab,y:lab,zmin:-1,zmax:1,colorscale:[[0,'#c0392b'],[0.5,'#f2f2f2'],[1,'#1b64be']],
    text:T.map(r=>r.map(t=>Number.isFinite(t.rho)?t.rho.toFixed(2)+(t.p<0.05?'*':''):'–')),customdata:T.map(r=>r.map(t=>Number.isFinite(t.p)?`p=${t.p.toFixed(3)} · ${chanceTxt(t)}`:'')),texttemplate:'%{text}',hovertemplate:'%{y} vs %{x}<br>ρ = %{text}<br>%{customdata}<extra></extra>',colorbar:{thickness:12}}],
    {font:FONT,title:{text:`A3 · Token vs token rank correlation (n=${a.length}) · * = ${CH().yes} (p<0.05)`,font:{size:13}},margin:{l:130,r:10,t:40,b:110},yaxis:{autorange:'reversed'}},PCFG);
  const rows=[...CORE.map(p=>['core','csat',p,'Core']),...EXTRA.map(p=>['extra','esat',p,'Extra effort'])].map(([tk,sk,p,lbl])=>{
    const L=activeResp().filter(r=>(tk==='core'?r.coreValid:r.extraValid)&&SAT.includes(r[sk][p]));
    const rt=L.length>=4?spearmanTest(L.map(r=>r[tk][p]),L.map(r=>SAT.indexOf(r[sk][p]))):{rho:NaN,p:NaN},rho=rt.rho;
    return `<tr><td>${lbl}: ${p}</td><td class="num">${L.length}${L.length<SMALL_N?' <span class="warn">small</span>':''}</td><td class="num">${fmt(rho,2)}</td><td class="num">${fmtP(rt.p)}</td><td>${chanceTag(rt)}</td><td>${!Number.isFinite(rho)?'not computable (too few answers or no variation)':Math.abs(rho)<0.3?'little or no visible relationship':(Math.abs(rho)<0.6?'weak tendency (could easily be chance): ':'clearer tendency: ')+(rho>0?'higher priority goes with higher satisfaction':'higher priority goes with lower satisfaction')}</td></tr>`});
  $('corrSat').markup=`<table><tr><th>Tokens for pillar vs satisfaction with the same pillar</th><th class="num">n</th><th class="num">ρ</th><th class="num">p</th><th>Chance?</th><th>Plain reading (exploratory)</th></tr>${rows.join('')}</table><p class="muted" style="margin:6px 8px">ρ runs from −1 to +1. <b>Beyond chance</b> means that, when the answers were randomly re-paired 2,000 times, fewer than 5% of the re-pairings gave a ρ this strong (p&lt;0.05). The labels update with every upload: as more people answer, weaker correlations can pass the test. With many correlations checked at once, about 1 in 20 can pass by luck alone.</p>`;
}

// ---------- Respondent table ----------
const satCell=v=>v?`<span class="sat" style="background:${SAT_COL[v]};color:${SAT_INK[v]||'#191919'}" title="${esc(v)}">${SAT_SHORT[v]}</span>`:'<span class="muted">–</span>';
function renderTable(){
  const cols=[['id','ID'],['know','Knowledge at stake'],['score','Weighted satisfaction (10–50)'],
    ...CORE.map(p=>['core:'+p,p]),...CORE.map(p=>['csat:'+p,'Sat. '+p]),
    ...EXTRA.map(p=>['extra:'+p,'E: '+p]),...EXTRA.map(p=>['esat:'+p,'Sat. '+p]),['cluster','Pref. group'],['flags','Data notes']];
  const val=(r,c)=>{if(c==='id')return r.sheetRow;if(c==='know')return knowledge(r).score??-1;if(c==='score')return satScore(r)?.v??-1;if(['pos','exp','ten'].includes(c)){const k=catsOf(c).indexOf(r.bg[c]);return k}
    if(c==='cluster')return r.cluster;if(c==='flags')return r.issues.length;const [k,p]=c.split(':');
    if(k==='csat'||k==='esat'){const i=SAT_ALL.indexOf(r[k][p]);return i<0?-1:i}return r[k][p]??-1};
  const L=[...state.data.resp].sort((x,y)=>{const a=val(x,state.sort.col),b=val(y,state.sort.col);return (a>b?1:a<b?-1:x.sheetRow-y.sheetRow)*state.sort.dir});
  let h='<table id="respTable"><thead><tr>'+cols.map(([c,l])=>`<th data-col="${c}" class="${/core:|extra:/.test(c)?'num':''}">${esc(l)}${state.sort.col===c?(state.sort.dir>0?' ▲':' ▼'):''}</th>`).join('')+'</tr></thead><tbody>';
  for(const r of L){h+=`<tr data-id="${r.id}" class="${isActive(r)?'':'inactive'}">`+cols.map(([c])=>{
    if(c==='id')return `<td><b>${r.id}</b></td>`;
    if(c==='know')return `<td>${knowCell(r)}</td>`;
    if(c==='score')return `<td>${scoreCell(r)}</td>`;
    if(c==='cluster')return `<td><span class="dot" style="background:${colorOf('cluster',r.cluster)}"></span>${r.cluster}</td>`;
    if(c==='flags')return `<td>${r.issues.length?`<span class="bad" title="${esc(r.issues.join('\n'))}">${r.issues.length} issue(s)</span>`:''}</td>`;
    const [k,p]=c.split(':');if(k==='csat'||k==='esat')return `<td>${satCell(r[k][p])}</td>`;
    const ok=k==='core'?r.coreValid:r.extraValid;return `<td class="num"${ok?'':' style="color:#a12a2a"'}>${r[k][p]??'–'}</td>`}).join('')+'</tr>'}
  $('respTableWrap').markup=h+'</tbody></table>';
  $('respTableWrap').querySelectorAll('th').forEach(th=>th.onclick=()=>{const c=th.dataset.col;state.sort=state.sort.col===c?{col:c,dir:-state.sort.dir}:{col:c,dir:1};renderTable()});
  $('respTableWrap').querySelectorAll('tbody tr').forEach(tr=>tr.onclick=()=>openDrawer(tr.dataset.id));
}

// ---------- Comments ----------
const CMT={c5:{q:'Q5 – Why did you distribute your 10 tokens in that ratio?',ctx:r=>r.coreValid?`Core tokens: Pay ${r.core.Pay} · Type of work ${r.core['Type of work']} · Culture ${r.core.Culture}`:'Core tokens invalid'},
  c7:{q:'Q7 – Current experience of core aspects: explain',ctx:r=>'Satisfaction: '+CORE.map(p=>`${p} ${satCell(r.csat[p])}`).join(' ')},
  c9:{q:'Q9 – Why did you distribute your 12 tokens in that ratio?',ctx:r=>r.extraValid?`Extra Effort tokens: Money ${r.extra.Money} · Time ${r.extra.Time} · Work ${r.extra.Work} · Acknowledgement ${r.extra.Acknowledgement}`:'Extra Effort tokens invalid'},
  c11:{q:'Q11 – Current rewards for extra effort: explain',ctx:r=>'Satisfaction: '+EXTRA.map(p=>`${p} ${satCell(r.esat[p])}`).join(' ')}};
let THEMES=compileThemes(DEFAULT_THEMES);
function themeHits(t){return THEMES.filter(([,re])=>{re.lastIndex=0;return re.test(t)}).map(([n])=>n)}
function highlight(t,names){let h=esc(t);for(const [n,re] of THEMES)if(names.includes(n)){re.lastIndex=0;h=h.replace(re,m=>`<mark>${m}</mark>`)}return h}
function renderComments(){
  const keys=state.cmtQ==='all'?Object.keys(CMT):[state.cmtQ],q=norm(state.cmtSearch);
  const items=[];
  const sel=[...state.themes];
  // theme counts over the current filter + question choice (ignores the search box)
  const pool=[];for(const r of activeResp())for(const k of keys){const t=r.cm[k];if(t)pool.push({r,k,t,th:themeHits(t)})}
  $('themeChips').markup=THEMES.map(([n])=>{const c=pool.filter(x=>x.th.includes(n)),pp=new Set(c.map(x=>x.r.id)).size;
    return `<span class="chip${state.themes.has(n)?'':' off'}" style="text-decoration:none" data-th="${esc(n)}">${esc(n)} <small>${c.length} / ${pp}</small></span>`}).join('');
  $('themeChips').querySelectorAll('.chip').forEach(el=>el.onclick=()=>{const n=el.dataset.th;state.themes.has(n)?state.themes.delete(n):state.themes.add(n);renderComments()});
  for(const x of pool)if((!q||norm(x.t).includes(q))&&(!sel.length||sel.some(n=>x.th.includes(n))))items.push(x);
  $('cmtCount').textContent=`${items.length} comment(s) from ${new Set(items.map(x=>x.r.id)).size} people`;
  $('cmtCards').markup=items.map(({r,k,t,th})=>`<div class="card"><h4 data-id="${r.id}">${r.id} · knowledge at stake: ${knowledge(r).band}</h4>
    <div class="ctx"><b>${CMT[k].q}</b><br>${CMT[k].ctx(r)}</div><div class="quote">${sel.length?highlight(t,sel):esc(t)}</div>${th.length?`<div class="ctx" style="margin-top:6px">Themes: ${th.map(esc).join(' · ')}</div>`:''}</div>`).join('')||'<p class="muted">No comments match.</p>';
  $('cmtCards').querySelectorAll('h4').forEach(h=>h.onclick=()=>openDrawer(h.dataset.id));
}

// ---------- Drawer ----------
function openDrawer(id,silent){
  const r=state.data.resp.find(x=>x.id===id);if(!r){closeDrawer();return}
  const changed=state.selected!==id;state.selected=id;
  const space=state.clSpace,others=state.data.resp.filter(o=>o!==r&&okFor(o,space)&&okFor(r,space))
    .map(o=>({o,d:dist(vecOf(r,space),vecOf(o,space))})).sort((a,b)=>a.d-b.d).slice(0,3);
  $('drawer').markup=`<button class="close" type="button">Close ✕</button><h2 style="margin:0">${r.id}</h2>
  <p class="muted" style="margin:2px 0 0">Row ${r.sheetRow} of the uploaded sheet</p>
  <table class="kv" style="margin-top:8px"><tr><td>Knowledge at stake <span class="muted">(estimate)</span></td><td>${knowCell(r)}</td></tr><tr><td>Weighted satisfaction <span class="muted">(10–50, 30 = neutral)</span></td><td>${scoreCell(r)}</td></tr>
  <tr><td>Preference group</td><td>${r.cluster}</td></tr></table>
  <h3>Core Aspects – tokens (of 10) and satisfaction</h3><table class="kv">${CORE.map(p=>`<tr><td>${p}</td><td><b>${r.core[p]??'–'}</b> &nbsp; ${r.csat[p]?satCell(r.csat[p])+' '+esc(r.csat[p]):'<span class="muted">no answer</span>'}</td></tr>`).join('')}</table>
  <h3>Extra Effort – tokens (of 12) and satisfaction with current reward</h3><table class="kv">${EXTRA.map(p=>`<tr><td>${p}</td><td><b>${r.extra[p]??'–'}</b> &nbsp; ${r.esat[p]?satCell(r.esat[p])+' '+esc(r.esat[p]):'<span class="muted">no answer</span>'}</td></tr>`).join('')}</table>
  ${others.length?`<h3>Most similar token splits (${space==='core'?'Core':space==='extra'?'Extra Effort':'both'})</h3><p>${others.map(x=>`<a href="#" data-id="${x.o.id}">${x.o.id}</a> (knowledge: ${knowledge(x.o).band}, difference ${x.d.toFixed(2)})`).join('<br>')}</p>`:''}
  ${r.issues.length?`<h3>Data notes</h3><ul>${r.issues.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`:''}
  <h3>Written explanations</h3>${Object.keys(CMT).map(k=>`<p style="margin:8px 0 2px"><b>${CMT[k].q}</b></p>${r.cm[k]?`<div class="quote">${esc(r.cm[k])}</div>`:'<div class="muted">No comment given.</div>'}`).join('')}`;
  $('drawer').querySelector('button.close').onclick=closeDrawer;
  $('drawer').querySelectorAll('a[data-id]').forEach(a=>a.onclick=e=>{e.preventDefault();openDrawer(a.dataset.id)});
  $('drawer').classList.add('open');
  if(changed&&!silent){renderCore();renderExtra()}
}
function closeDrawer(){$('drawer').classList.remove('open');if(state.selected){state.selected=null;if(state.data){renderCore();renderExtra()}}}


const riskBadge=t=>`<span class="sat" style="background:${RISK[t].col};color:${RISK[t].ink};padding:1px 8px">${RISK[t].k}</span>`;
function renderRisk(){
  const list=activeResp(),n=list.length,hc=+$('headcount').value||0,all=state.data.resp.length;
  const L=list.map(r=>({r,...riskOf(r)}));
  const cnt=RISK.map((_,t)=>L.filter(x=>x.tier===t).length);
  const scale=hc&&all<hc&&n===all?hc/all:0; // rough company estimate only when no filter is applied
  $('riskTiles').markup=RISK.map((R,t)=>`<div class="tile" style="border-left-color:${R.col}"><div class="muted" style="font-weight:600">${R.k}</div>
    <div class="big">${cnt[t]} <span style="font-size:15px;font-weight:500" class="muted">of ${n} (${pct(n?cnt[t]/n:NaN)})</span></div>
    ${hc?`<div class="def">${pct(cnt[t]/hc)} of the ~${hc} staff${scale?`; ≈${Math.round(cnt[t]*scale)} if those who haven’t answered are similar (unknown)`:''}</div>`:''}
    <div class="def">${R.def}</div></div>`).join('');
  // R1 findings
  const out=[],add=(tag,html)=>out.push(`<li><span class="tag ${tag}">${{bad:'Act on',possible:'Take into account',info:'Context',nodata:'Not enough data yet'}[tag]}</span><div>${html}</div></li>`);
  const atRisk=L.filter(x=>x.tier<=1);
  if(n<WARN_N){add('nodata','Too few people in the current filter.');$('riskFindings').markup=out.join('');}
  else{
    add(atRisk.length?'bad':'info',`<b>${atRisk.length} of ${n}</b> respondents (${pct(atRisk.length/n)}) are <b>High</b> or <b>Elevated</b>: dissatisfied with what they value most. ${cnt[0]?`<b>${cnt[0]}</b> of them ${cnt[0]===1?'is':'are'} High: unhappy with both of their top two pillars, the profile most likely to be looking elsewhere.`:'Nobody is High (unhappy with both of their top two pillars).'}${hc?` That is ${pct(atRisk.length/hc)} of the ~${hc} staff, counting only those who answered.`:''}`);
    if(atRisk.length){
      const kb=KNOW_BANDS.map(b=>[b[1],atRisk.filter(x=>knowledge(x.r).band===b[1]).length,list.filter(r=>knowledge(r).band===b[1]).length]).filter(a=>a[1]);
      const senior=atRisk.filter(x=>['Very high','High'].includes(knowledge(x.r).band)).length;
      add(senior?'bad':'possible',`<b>Knowledge at stake (High + Elevated):</b> ${kb.map(([c,k,t])=>`${c}: ${k} of ${t}`).join(' · ')}. `+
        (senior?`<b>${senior} of the ${atRisk.length} ${senior===1?'is':'are'} in the High or Very high knowledge band</b>; losing them would cost the most experience, company knowledge and client relationships.`:'None of them is in the High or Very high knowledge band.'));
      const pos=catsOf('pos').map(c=>[c,atRisk.filter(x=>x.r.bg.pos===c).length,list.filter(r=>r.bg.pos===c).length]).filter(a=>a[1]);
      const ten=catsOf('ten').map(c=>[c,atRisk.filter(x=>x.r.bg.ten===c).length,list.filter(r=>r.bg.ten===c).length]).filter(a=>a[1]);
      add('possible',`<b>Where they sit:</b> position ${pos.map(([c,k,t])=>`${esc(c)} ${k} of ${t}`).join(' · ')}; tenure ${ten.map(([c,k,t])=>`${esc(c)} ${k} of ${t}`).join(' · ')}.`);
      const drv=CORE.map(p=>[p,atRisk.filter(x=>x.dis.includes(p)&&x.top1.includes(p)).length,atRisk.filter(x=>x.dis.includes(p)).length]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
      add('possible',`<b>What drives the flags:</b> ${drv.map(([p,k,d])=>`<span style="color:${PILLAR_COL[p]};font-weight:600">${p}</span> is the most valued and unmet pillar for ${k}, and unmet for ${d} of the ${atRisk.length}`).join('; ')}.`);
      const e=atRisk.filter(x=>x.eDis.length);
      if(e.length)add('possible',`<b>Extra effort adds to it:</b> ${e.length} of the ${atRisk.length} are also dissatisfied with an extra-effort reward they value (${EXTRA.map(p=>[p,e.filter(x=>x.eDis.includes(p)).length]).filter(a=>a[1]).map(([p,k])=>`${p} ${k}`).join(', ')}).`);
    }
    const sc=L.map(x=>({x,s:satScore(x.r)})).filter(o=>o.s);
    const low=sc.filter(o=>o.s.v<30).sort((a,b)=>a.s.v-b.s.v);
    if(sc.length)add(low.length?'possible':'info',`<b>Weighted satisfaction</b> (tokens × satisfaction, 10–50, 30 = neutral): average ${fmt(mean(sc.map(o=>o.s.v)),0)} across ${sc.length} people. `+
      (low.length?`<b>${low.length}</b> ${low.length===1?'scores':'score'} below neutral on what matters to them: ${low.map(o=>`${o.x.r.id} (${Math.round(o.s.v)}, ${RISK[o.x.tier].k})`).join(', ')}.`:'Nobody scores below neutral.'));
    const w=L.filter(x=>x.tier===2).length;
    if(w)add('info',`<b>${w}</b> more ${w===1?'person is':'people are'} on Watch: not unhappy with their main pillar, but lukewarm overall (weighted satisfaction 35 or lower). These are the cheapest to keep.`);
    add('info',`A flag is based on one survey answer at one moment. It does not mean someone is leaving, and an unflagged person may still leave for reasons the survey does not ask about. ${n<SMALL_N*2?'With this few responses, one person changes the percentages a lot.':''}`);
    $('riskFindings').markup=out.join('');
  }
  // R3 stacked bars
  for(const [v,div] of [['know','riskKnow'],['exp','riskExp'],['ten','riskTen']]){
    const gv=v==='know'?r=>knowledge(r).band:r=>r.bg[v];
    const cats=(v==='know'?[...KNOW_BANDS].reverse().map(b=>b[1]).concat('Unknown'):catsOf(v)).filter(c=>list.some(r=>gv(r)===c));
    Plotly.react($(div),RISK.map((R,t)=>({type:'bar',name:R.k,x:cats,y:cats.map(c=>L.filter(x=>x.tier===t&&gv(x.r)===c).length),marker:{color:R.col},
      customdata:cats.map(c=>list.filter(r=>gv(r)===c).length),hovertemplate:`%{x}<br>${R.k}: %{y} of %{customdata}<extra></extra>`})),
      {barmode:'stack',font:FONT,title:{text:v==='know'?'Risk flags by knowledge at stake (estimate)':`Risk flags by ${VARS[v].short.toLowerCase()}`,font:{size:13}},margin:{l:45,r:10,t:40,b:v==='know'?40:110},xaxis:{automargin:true},
       yaxis:{title:{text:'people'},dtick:1,gridcolor:'#eee'},legend:{orientation:'h',y:1.12,x:1,xanchor:'right'},bargap:.35},PCFG);
  }
  // R4 pillar table
  const rows=PILLARS.map(s=>{
    const V=list.filter(r=>s.q==='core'?r.coreValid:r.extraValid);
    const names=s.q==='core'?CORE:EXTRA;
    const anyD=list.filter(r=>isDis(r[s.sk][s.p])).length,val=V.filter(r=>r[s.tk][s.p]>=s.total/s.k),vd=val.filter(r=>isDis(r[s.sk][s.p]));
    const top=V.filter(r=>r[s.tk][s.p]>0&&r[s.tk][s.p]===Math.max(...names.map(m=>r[s.tk][m]))),td=top.filter(r=>isDis(r[s.sk][s.p]));
    return `<tr><td>${s.qlab}</td><td><span class="dot" style="background:${PILLAR_COL[s.p]}"></span><b>${s.p}</b></td><td class="num">${val.length}</td>
      <td class="num">${vd.length?`<b style="color:#a12a2a">${vd.length}</b>`:0} <span class="muted">(${pct(val.length?vd.length/val.length:NaN)})</span></td>
      <td class="num">${top.length}</td><td class="num">${td.length?`<b style="color:#a12a2a">${td.length}</b>`:0}</td>
      <td class="num">${anyD}</td><td class="num">${pct(n?vd.length/n:NaN)}</td>${hc?`<td class="num">${pct(vd.length/hc)}</td>`:''}</tr>`});
  $('riskPillars').markup=`<table><tr><th>Question</th><th>Pillar</th><th class="num">Value it (≥ equal share)</th><th class="num">…and dissatisfied</th><th class="num">Most valued</th><th class="num">…and dissatisfied</th><th class="num">Dissatisfied, anyone</th><th class="num">Valued &amp; dissatisfied, % of respondents (n=${n})</th>${hc?`<th class="num">% of ~${hc} staff</th>`:''}</tr>${rows.join('')}</table>`;
  // R5 flagged people
  const ks=r=>knowledge(r).score??-1;
  const sv=r=>satScore(r)?.v??99;
  const F=L.filter(x=>x.tier<3).sort((a,b)=>a.tier-b.tier||sv(a.r)-sv(b.r)||ks(b.r)-ks(a.r));
  $('riskTable').markup=F.length?`<table><tr><th>ID</th><th>Flag</th><th>Weighted satisfaction<br><small class="muted">10–50, 30 = neutral</small></th><th>Knowledge at stake</th>${CORE.map(p=>`<th>${p}<br><small class="muted">tokens · satisfaction</small></th>`).join('')}<th class="num">Unmet priority<br><small class="muted">tokens of 10 on unmet pillars</small></th><th>Also unhappy with extra-effort reward</th><th>Why this flag</th></tr>`+
    F.map(x=>{const r=x.r;return `<tr data-id="${r.id}"><td><b>${r.id}</b></td><td>${riskBadge(x.tier)}</td><td>${scoreCell(r)}</td>
      <td>${knowCell(r)}</td>
      ${CORE.map(p=>`<td${x.top1.includes(p)?' title="most valued"':''}>${r.coreValid?r.core[p]:'–'}${x.top1.includes(p)?' ★':''} ${satCell(r.csat[p])}</td>`).join('')}
      <td class="num">${Number.isFinite(x.unmet)?x.unmet:'<span class="muted" title="token answers invalid">?</span>'}</td><td>${x.eDis.join(', ')||'<span class="muted">–</span>'}</td><td style="max-width:320px">${riskReason(r,x)}</td></tr>`}).join('')+'</table>'
    +'<p class="muted" style="margin:6px 8px">Sorted by flag, then lowest weighted satisfaction first. * = a pillar was answered “Not sure” or left blank, so it is left out and the others rescaled. ★ = their most valued pillar. Satisfaction: VD very dissatisfied · SD somewhat dissatisfied · N neither · MS mostly · VS very satisfied.</p>'
    :'<p class="muted" style="margin:8px">Nobody in the current filter is flagged.</p>';
  // knowledge calculation table (follows the position levels in the file)
  {const cols=['exp','ten','pos'].map(v=>{const c=VARS[v].cats;return c.map((x,i)=>[x,c.length>1?KNOW_W[v]*i/(c.length-1):0])}),rows=Math.max(...cols.map(c=>c.length));
   const f=x=>Number.isInteger(x)?x:x.toFixed(1);
   $('knowTable').markup=`<table style="margin-top:6px;font-size:12px"><tr><th>Experience (max 40)</th><th class="num">pts</th><th>Time at company (max 40)</th><th class="num">pts</th><th>Position (max 40)</th><th class="num">pts</th></tr>`+
     Array.from({length:rows},(_,i)=>'<tr>'+cols.map(c=>c[i]?`<td>${esc(c[i][0])}</td><td class="num">${f(c[i][1])}</td>`:'<td></td><td></td>').join('')+'</tr>').join('')+'</table>';}
  // R6 score plot
  const SC=L.map(x=>({x,s:satScore(x.r)})).filter(o=>o.s);
  if(SC.length){
    const vals=SC.map(o=>o.s.v).sort((a,b)=>a-b),q=f=>{const i=(vals.length-1)*f,lo=Math.floor(i);return vals[lo]+(vals[Math.ceil(i)]-vals[lo])*(i-lo)};
    const q1=q(.25),q3=q(.75),iqr=q3-q1,lo=q1-1.5*iqr,hi=q3+1.5*iqr,avg=mean(vals);
    const isOut=v=>v<lo-1e-9||v>hi+1e-9;
    const rnd=mulberry32(99),jit=SC.map(()=>rnd()*0.8-0.4);
    const below=SC.filter(o=>o.s.v<30).length,neutral=SC.filter(o=>o.s.v===30).length,above=SC.filter(o=>o.s.v>30).length,outs=SC.filter(o=>isOut(o.s.v));
    Plotly.react($('scorePlot'),RISK.map((R,t)=>{const P=SC.map((o,i)=>({...o,j:jit[i]})).filter(o=>o.x.tier===t);return{type:'scatter',mode:'markers+text',name:R.k,
      x:P.map(o=>o.s.v),y:P.map(o=>o.j),
      marker:{size:12,color:R.col,line:{color:P.map(o=>isOut(o.s.v)?'#191919':'#fff'),width:P.map(o=>isOut(o.s.v)?2:1)}},
      customdata:P.map(o=>[o.x.r.id,knowledge(o.x.r).band,o.s.partial?' (rescaled, a pillar unanswered)':'',riskReason(o.x.r,o.x)]),
      hovertemplate:`<b>%{customdata[0]}</b> · ${R.k}<br>Weighted satisfaction %{x:.0f}%{customdata[2]}<br>Knowledge at stake: %{customdata[1]}<br><i>%{customdata[3]}</i><extra></extra>`}}),
      {font:FONT,margin:{l:20,r:20,t:30,b:45},xaxis:{title:{text:'weighted satisfaction (10 = very dissatisfied with everything · 50 = very satisfied)'},range:[9,51],dtick:5,gridcolor:'#eee',zeroline:false},
       yaxis:{visible:false,range:[-1,1.1]},legend:{orientation:'h',y:1.12,x:1,xanchor:'right'},
       shapes:[...SAT_BANDS.map(b=>({type:'rect',x0:Math.max(b.lo,9),x1:Math.min(b.hi,51),yref:'paper',y0:0,y1:1,fillcolor:b.fill,line:{width:0},layer:'below'})),
         {type:'line',x0:30,x1:30,yref:'paper',y0:0,y1:1,line:{dash:'dot',color:'#666',width:1.5}},
         {type:'line',x0:avg,x1:avg,yref:'paper',y0:0,y1:1,line:{color:'#191919',width:2}}],
       annotations:[{x:avg,y:0.75,xanchor:'left',text:` average ${avg.toFixed(1)}`,showarrow:false,font:{size:11}},
         ...SAT_BANDS.map(b=>({x:(Math.max(b.lo,9)+Math.min(b.hi,51))/2,y:-0.97,text:`<b>${b.k}</b>: ${SC.filter(o=>bandOf(o.s.v)===b).length}`,showarrow:false,font:{size:11,color:b.ink}}))]},PCFG);
    const bc=SAT_BANDS.map(b=>SC.filter(o=>bandOf(o.s.v)===b).length),N=SC.length;
    $('bandTable').markup=`<table style="width:100%"><tr><th>Band</th><th>Score</th><th>What the score says</th><th class="num">People</th><th class="num">%</th></tr>`+
      SAT_BANDS.map((b,i)=>`<tr><td><span class="sat" style="background:${b.fill.replace(/[\d.]+\)$/,'0.35)')};color:${b.ink};font-weight:700;padding:1px 8px">${b.k}</span></td><td>${b.range}</td><td>${b.mean}</td><td class="num"><b>${bc[i]}</b></td><td class="num">${pct(bc[i]/N)}</td></tr>`).join('')+
      `</table>`;
    $('scoreSummary').markup=`<b>${above}</b> of ${SC.length} people (${pct(above/SC.length)}) are in the positive half, <b>${below}</b> (${pct(below/SC.length)}) in the negative half${neutral?` and ${neutral} exactly neutral`:''}. Average ${avg.toFixed(1)}, median ${fmt(median(vals),1)}, middle half of people between ${fmt(q1,1)} and ${fmt(q3,1)}. `+
      (()=>{const hiW=SC.filter(o=>o.x.tier<3&&o.s.v>=avg),loN=SC.filter(o=>o.x.tier===3&&o.s.v<avg);
        return (hiW.length?`<br><b>Flagged but above average:</b> ${hiW.map(o=>`${o.x.r.id} (${Math.round(o.s.v)}, ${RISK[o.x.tier].k}): ${riskReason(o.x.r,o.x)}`).join(' ')} `:'')+
          (loN.length?`<br><b>No flag but below average:</b> ${loN.map(o=>`${o.x.r.id} (${Math.round(o.s.v)}): ${riskReason(o.x.r,o.x)}`).join(' ')} Below average is not the same as unhappy: ${loN.every(o=>o.s.v>=30)?'all of them are still above neutral (30)':'check anyone under 30'}.`:'')+'<br>';})()+
      (outs.length?`<b>Outliers:</b> ${outs.map(o=>`${o.x.r.id} (${Math.round(o.s.v)}, ${RISK[o.x.tier].k}, knowledge ${knowledge(o.x.r).band})`).join(', ')}: far ${outs.every(o=>o.s.v<avg)?'below':'from'} everyone else, worth a conversation first.`:'<b>No outliers:</b> nobody sits far outside the rest of the group.');
  }else{Plotly.purge($('scorePlot'));$('scoreSummary').textContent='No usable scores in the current filter.'}
  // R2 trend
  {
    const v=state.trendVar,gv=v==='know'?r=>knowledge(r).band:r=>r.bg[v];
    const order=v==='know'?[...KNOW_BANDS].reverse().map(b=>b[1]):VARS[v].cats;
    const G=order.map((c,i)=>{const M=L.filter(x=>gv(x.r)===c),S=M.map(x=>satScore(x.r)).filter(Boolean).map(o=>o.v);
      return{c,i,n:M.length,cnt:RISK.map((_,t)=>M.filter(x=>x.tier===t).length),flag:M.filter(x=>x.tier<3).length,hi:M.filter(x=>x.tier<=1).length,avg:S.length?mean(S):null}}).filter(g=>g.n);
    const xl=G.map(g=>`${g.c}<br>n=${g.n}${g.n<WARN_N?' ⚠':''}`);
    const tr=RISK.map((R,t)=>({type:'bar',name:R.k,x:xl,y:G.map(g=>g.cnt[t]/g.n*100),text:G.map(g=>g.cnt[t]||''),textposition:'inside',insidetextanchor:'end',
      marker:{color:R.col,opacity:.8},textfont:{color:R.ink,size:9},customdata:G.map(g=>[g.cnt[t],g.n]),hovertemplate:`%{x}<br>${R.k}: %{customdata[0]} of %{customdata[1]} (%{y:.0f}%)<extra></extra>`}));
    tr.push({type:'scatter',mode:'lines+markers+text',name:'Avg. weighted satisfaction',x:xl,y:G.map(g=>g.avg),yaxis:'y2',
      line:{color:'#191919',width:4},marker:{size:12,color:'#191919',line:{color:'#fff',width:2}},hovertemplate:'%{x}<br>Average weighted satisfaction %{y:.1f}<extra></extra>'});
    const label=v==='know'?'knowledge at stake':VARS[v].short.toLowerCase();
    Plotly.react($('trendPlot'),tr,{barmode:'stack',font:FONT,margin:{l:55,r:60,t:75,b:90},bargap:.3,
      title:{text:`Risk flags and satisfaction by ${label}`,font:{size:13},x:0.01,xanchor:'left',y:0.98},legend:{orientation:'h',y:1.13,x:1,xanchor:'right'},
      yaxis:{title:{text:'% of the group'},range:[0,100],gridcolor:'#eee'},
      yaxis2:{title:{text:'avg. weighted satisfaction'},overlaying:'y',side:'right',range:[10,50],showgrid:false,zeroline:false},
      shapes:[{type:'line',xref:'paper',x0:0,x1:1,yref:'y2',y0:30,y1:30,line:{dash:'dot',color:'#666',width:1}}],
      annotations:G.filter(g=>g.avg!=null).map(g=>({x:xl[G.indexOf(g)],y:g.avg,yref:'y2',text:`<b>${Math.round(g.avg)}</b>`,showarrow:false,yshift:22,font:{size:17,color:'#191919'},bgcolor:'rgba(255,255,255,0.92)',bordercolor:'#191919',borderwidth:1.5,borderpad:3}))},PCFG);
    const P=L.map(x=>({i:order.indexOf(gv(x.r)),s:satScore(x.r)})).filter(o=>o.i>=0&&o.s);
    const t=P.length>=6?spearmanTest(P.map(o=>o.i),P.map(o=>o.s.v)):{rho:NaN,p:NaN};
    const steps=G.map(g=>`<b>${esc(g.c)}</b>: ${g.flag} of ${g.n} flagged${g.hi?` (${g.hi} High/Elevated)`:''}`).join(' → ');
    const first=G[0],last=G[G.length-1];
    const rising=G.length>1&&G.every((g,k)=>!k||g.flag/g.n>=G[k-1].flag/G[k-1].n-1e-9);
    $('trendHead').markup=G.length<2?'Not enough groups to show a trend.':
      `${steps}. `+(rising&&last.flag/last.n>first.flag/first.n?`<b>The share of people flagged rises at every step</b>, from ${pct(first.flag/first.n)} to ${pct(last.flag/last.n)}. `:'')+
      (Number.isFinite(t.rho)?`Satisfaction ${t.rho<0?'falls':'rises'} as ${label} goes up (ρ=${t.rho.toFixed(2)}, p=${fmtP(t.p)}) ${chanceTag(t)}`:'');
  }
  // R7 impact vs weighted satisfaction, R8 the flag mix inside each quadrant
  {
    const P=quadPeople(L);
    $('quadMix').markup=quadMix(P);
    for(let b=0;b<4;b++){const B=P.filter(o=>o.b===b).sort((a,c)=>a.s.v-c.s.v);B.forEach((o,k)=>o.y=b+0.12+0.76*(B.length>1?(k%2?k/(B.length-1)*0.5+0.5:k/(B.length-1)*0.5):0.5))}
    const Q=QUADS;
    Plotly.react($('quadRisk'),RISK.map((R,t)=>{const D=P.filter(o=>o.x.tier===t);return{type:'scatter',mode:'markers',name:R.k,x:D.map(o=>o.s.v),y:D.map(o=>o.y),
      marker:{size:12,color:R.col,line:{color:'#fff',width:1}},customdata:D.map(o=>[o.x.r.id,bandsUp[o.b],riskReason(o.x.r,o.x)]),
      hovertemplate:`<b>%{customdata[0]}</b> · ${R.k}<br>Weighted satisfaction %{x:.0f}<br>Knowledge at stake: %{customdata[1]}<br><i>%{customdata[2]}</i><extra></extra>`}}),
      {font:FONT,margin:{l:90,r:20,t:40,b:55},legend:{orientation:'h',y:1.1,x:1,xanchor:'right'},
       xaxis:{title:{text:'← likely to leave · weighted satisfaction · satisfied →'},range:[9,51],dtick:5,gridcolor:'#eee',zeroline:false},
       yaxis:{title:{text:'impact: knowledge at stake'},range:[0,4],tickvals:[.5,1.5,2.5,3.5],ticktext:bandsUp,gridcolor:'rgba(0,0,0,0)',zeroline:false},
       shapes:[{type:'rect',x0:30,x1:9,y0:2,y1:4,fillcolor:'rgba(192,57,43,0.09)',line:{width:0},layer:'below'},
         {type:'rect',x0:51,x1:30,y0:2,y1:4,fillcolor:'rgba(23,87,172,0.06)',line:{width:0},layer:'below'},
         {type:'rect',x0:30,x1:9,y0:0,y1:2,fillcolor:'rgba(244,114,48,0.06)',line:{width:0},layer:'below'},
         {type:'line',x0:30,x1:30,y0:0,y1:4,line:{dash:'dot',color:'#666',width:1.5}},{type:'line',x0:9,x1:51,y0:2,y1:2,line:{dash:'dot',color:'#666',width:1.5}}],
       annotations:Q.map((q,i)=>({x:i%2?50:10,xanchor:i%2?'right':'left',y:i<2?3.95:1.95,yanchor:'top',showarrow:false,
         text:`<b>${q[1].split(':')[0]}: ${P.filter(q[2]).length}</b>`,font:{size:12,color:q[3]}}))},PCFG);
    const n2=P.length;
    $('quadCounts').markup=`<table style="width:100%"><tr><th>Quadrant</th><th class="num">People</th><th class="num">%</th></tr>`+Q.map(q=>{const k=P.filter(q[2]);
      return `<tr><td><b style="color:${q[3]}">${q[0]}</b><br><span class="muted">${q[1]}</span>${k.length&&q[3]==='#c0392b'?`<br>${k.map(o=>o.x.r.id).join(', ')}`:''}</td><td class="num"><b>${k.length}</b></td><td class="num">${pct(n2?k.length/n2:NaN)}</td></tr>`}).join('')+
      `</table><p class="muted" style="font-size:12px">${n2} people with both a usable score and a known knowledge band${n2<n?` (${n-n2} left out)`:''}. ${hc?`Of the ~${hc} staff, ${P.filter(Q[0][2]).length} ${P.filter(Q[0][2]).length===1?'is':'are'} in the act-first corner, counting only those who answered.`:''}</p>`;
  }
  $('riskTable').querySelectorAll('tr[data-id]').forEach(tr=>tr.onclick=()=>openDrawer(tr.dataset.id));
}

// ---------- Strengths to keep ----------
function renderKeep(){
  const list=activeResp(),n=list.length,st=pillarStats(list);
  const sec=list.filter(r=>{const x=riskOf(r);return !x.dis.length&&x.top1.length&&x.top1.every(p=>isSat(r.csat[p]))});
  const bands=KNOW_BANDS.map(b=>[b[1],sec.filter(r=>knowledge(r).band===b[1]).length,list.filter(r=>knowledge(r).band===b[1]).length]).filter(a=>a[2]);
  const happy=list.filter(r=>(satScore(r)?.v??0)>=36).length;
  const allAns=list.flatMap(r=>[...CORE.map(p=>r.csat[p]),...EXTRA.map(p=>r.esat[p])]).filter(x=>SAT.includes(x));
  const posA=allAns.filter(isSat).length,negA=allAns.filter(isDis).length;
  const valued=s=>{const V=list.filter(r=>(s.q==='core'?r.coreValid:r.extraValid)&&r[s.tk][s.p]>=s.total/s.k),a=V.map(r=>r[s.sk][s.p]);return{sat:a.filter(isSat).length,dis:a.filter(isDis).length}};
  st.forEach(x=>{x.tier=keepTier(x.sat,x.dis,x.nAns);x.op=x.sat+x.dis;x.ratio=x.dis?x.sat/x.dis:Infinity});
  const byTier=t=>st.filter(x=>x.tier===t).sort((a,b)=>b.ratio-a.ratio);
  const [str,mix,prob]=[0,1,2].map(byTier);
  const nm=L=>L.map(x=>`<span style="color:${PILLAR_COL[x.p]};font-weight:600">${x.p}</span>`).join(', ');
  const oR=negA?posA/negA:Infinity,oT=keepTier(posA,negA,allAns.length);
  $('keepTiles').markup=[
    ['Secure on core aspects',sec.length,`of ${n} (${pct(n?sec.length/n:NaN)})`,'Satisfied with the pillar they value most and not dissatisfied with any core pillar.','#008a17'],
    ['Happy overall',happy,`of ${n} (${pct(n?happy/n:NaN)})`,'Weighted satisfaction of 36 or more: the Satisfied and Very satisfied bands in R6.','#008a17'],
    ['Clear strengths',str.length,`of ${st.length} · ${mix.length} mixed · ${prob.length} problem`,`At least 4 satisfied for every dissatisfied person (neutral left out): ${str.map(x=>x.p).join(', ')||'none yet'}.`,'#008a17'],
    ['Satisfied per dissatisfied',negA?oR.toFixed(1)+' : 1':'–',`${posA} vs ${negA} answers`,`Of all ${allAns.length} satisfaction answers (every person, every pillar): ${pct(allAns.length?posA/allAns.length:NaN)} satisfied, ${pct(allAns.length?negA/allAns.length:NaN)} dissatisfied, the rest neutral.`,TIERS[Math.max(oT,0)].col]
  ].map(([t,v,sub,def,c])=>`<div class="tile" style="border-left-color:${c}"><div class="muted" style="font-weight:600">${t}</div><div class="big">${v} <span style="font-size:15px;font-weight:500" class="muted">${sub}</span></div><div class="def">${def}</div></div>`).join('');
  const out=[],add=(tag,html)=>out.push(`<li><span class="tag ${tag}">${{clear:'Strength',possible:'Mixed',problem:'Problem',info:'Context',nodata:'Not enough data yet'}[tag]}</span><div>${html}</div></li>`);
  if(n<WARN_N)add('nodata','Too few people in the current filter.');
  else{
    add('info',`<b>${str.length} of ${st.length} pillars are clear strengths</b>${str.length?` (${nm(str)})`:''}. `+
      (mix.length?`${mix.length} ${mix.length===1?'is':'are'} mixed (${nm(mix)}): more people are happy than not, but enough are dissatisfied to matter. `:'')+
      (prob.length?`<b>${prob.length===1?'1 is a problem':prob.length+' are problems'}</b> (${nm(prob)}): almost as many, or more, dissatisfied as satisfied. `:'')+
      `Overall, ${posA} satisfied answers against ${negA} dissatisfied, about ${negA?oR.toFixed(1):'∞'} to 1: `+
      (oT===0?'a clearly positive picture.':oT===1?'it leans positive, but is not yet a strength.':'satisfaction and dissatisfaction are close to even.'));
    for(const x of [...str,...mix,...prob]){const v=valued(x),eq=x.mean>=x.total/x.k;
      const few=x.op<FEW_OPIN?` <span class="muted">(few opinions: only ${x.op} of ${x.nAns} are not neutral)</span>`:'';
      const why=x.tier===0?(eq?'<b>People value this highly and are happy with it: protect it first.</b>':'Keep it working.'):
        x.tier===1?`${pct(x.dis/x.op)} of the people with an opinion are dissatisfied: worth improving, without changing what already works for the rest.`+(eq?' People value this highly, so it matters.':''):
        `${pct(x.dis/x.op)} of the people with an opinion are dissatisfied (${pct(x.dis/x.nAns)} of everyone who answered). Unhappy people here may leave or hold back effort, so this needs attention.`;
      add(TIERS[x.tier].tag,`<span style="color:${PILLAR_COL[x.p]};font-weight:700">${x.p}</span> <span class="muted">(${x.qlab})</span>: ${x.sat} satisfied, ${x.dis} dissatisfied, ${x.nAns-x.op} neutral, so <b>${ratioTxt(x.sat,x.dis)}</b>.${few} `+
        (v.sat+v.dis?`Among those who value it: ${v.sat} satisfied, ${v.dis} dissatisfied. `:'')+why);}
    add('info',`<b>${sec.length} of ${n}</b> people (${pct(n?sec.length/n:NaN)}) are secure on core aspects: satisfied with what they value most and unhappy with nothing. By knowledge at stake: ${bands.map(([b,k,t])=>`${b} ${k} of ${t}`).join(' · ')}.`);
    const hi=[];
    for(const v of ['pos','exp','ten']){
      const g=catsOf(v).map(c=>{const L=list.filter(r=>r.bg[v]===c),a=L.flatMap(r=>CORE.map(p=>r.csat[p])).filter(x=>SAT.includes(x));return{c,n:L.length,share:a.length?a.filter(isSat).length/a.length:NaN}}).filter(g=>g.n>=WARN_N&&Number.isFinite(g.share));
      if(g.length>1){const b=g.reduce((a,x)=>x.share>a.share?x:a);hi.push(`${VARS[v].short}: <b>${esc(b.c)}</b> (${pct(b.share)} of their core answers satisfied, n=${b.n})`)}}
    if(hi.length)add('info',`Most satisfied groups with core aspects (groups of at least ${WARN_N}): ${hi.join(' · ')}. Ask these groups what keeps them happy; the answer is often what to keep doing.`);
  }
  $('keepFindings').markup=out.join('');
  // K3
  {const pillars=[...CORE.map(p=>({p,k:'csat',lab:`Core · ${p}`})),...EXTRA.map(p=>({p,k:'esat',lab:`Extra effort reward · ${p}`}))];
   const all=pillars.flatMap(s=>list.map(r=>({id:r.id,v:r[s.k][s.p]})));
   $('keepSatLegend').markup=SAT_ALL.map(x=>`<span><span class="sw" style="background:${SAT_COL[x]}"></span>${x}</span>`).join('');
   satStack($('keepSat'),[{label:`<b>All answers, all pillars</b> (n=${all.length})`,answers:all},
     ...pillars.map(s=>({label:`${s.lab} (n=${list.length})`,answers:list.map(r=>({id:r.id,v:r[s.k][s.p]}))}))],'',420,true);
   $('keepSatHead').markup=allAns.length?`<b>${posA} satisfied answers against ${negA} dissatisfied</b>: about ${negA?oR.toFixed(1):'∞'} satisfied for every dissatisfied answer (${pct(posA/allAns.length)} vs ${pct(negA/allAns.length)}).`+
     (prob.length?` The exception is ${prob.map(x=>`<b>${x.p}</b> (${x.sat} satisfied vs ${x.dis} dissatisfied)`).join(', ')}, where opinion is close to evenly split or worse.`:''):'';}
  // K2
  const S=st.filter(x=>x.op).sort((a,b)=>a.sat/a.op-b.sat/b.op),V=S.map(valued);
  const lab=S.map(x=>`${x.p} <span style="color:#888">(${x.q==='core'?'Core':'Extra'})</span>${x.op<FEW_OPIN?' ⚠':''}`);
  const ci=S.map(x=>wilson(x.sat,x.op));
  Plotly.react($('keepChart'),[
    {type:'bar',orientation:'h',y:lab,x:S.map(x=>x.sat/x.op*100),marker:{color:S.map(x=>TIERS[x.tier].col)},name:'All with an opinion',
     text:S.map(x=>`${x.sat} : ${x.dis}`),textposition:'inside',insidetextanchor:'start',textfont:{color:'#fff'},
     error_x:{type:'data',symmetric:false,array:S.map((x,i)=>(ci[i][1]-x.sat/x.op)*100),arrayminus:S.map((x,i)=>(x.sat/x.op-ci[i][0])*100),color:'#9c9c9c',thickness:1.2,width:4},
     customdata:S.map(x=>[x.sat,x.dis,x.nAns-x.op,ratioTxt(x.sat,x.dis),TIERS[x.tier].k]),
     hovertemplate:'%{y}<br><b>%{customdata[4]}</b> · %{customdata[3]}<br>Satisfied %{customdata[0]} · dissatisfied %{customdata[1]} · neutral %{customdata[2]} (left out)<br>%{x:.0f}% of opinions satisfied<extra></extra>'},
    {type:'scatter',mode:'markers',y:lab,x:V.map(v=>v.sat+v.dis?v.sat/(v.sat+v.dis)*100:null),marker:{symbol:'diamond',size:12,color:'#191919',line:{color:'#fff',width:1}},name:'Those who value it',
     customdata:V.map(v=>[v.sat,v.dis]),hovertemplate:'%{y}<br>Among those who value it: %{customdata[0]} satisfied, %{customdata[1]} dissatisfied<extra></extra>'}],
    {font:FONT,margin:{l:190,r:20,t:30,b:45},xaxis:{title:{text:'% of opinions that are satisfied (neutral left out)'},range:[0,105],gridcolor:'#eee'},legend:{orientation:'h',y:1.08,x:1,xanchor:'right'},
     shapes:[200/3,80].map(x0=>({type:'line',x0,x1:x0,yref:'paper',y0:0,y1:1,line:{dash:'dot',color:'#666',width:1.2}})),
     annotations:[[200/3,'2 : 1'],[80,'4 : 1']].map(([x,t])=>({x,y:1,yref:'paper',yanchor:'bottom',text:t,showarrow:false,font:{size:11,color:'#555'}})),bargap:.35},PCFG);
}

// ---------- R7/R8 quadrants: impact (knowledge at stake) against weighted satisfaction ----------
const bandsUp=[...KNOW_BANDS].reverse().map(b=>b[1]); // Low, Medium, High, Very high
/** Everyone with a usable score and a known knowledge band, as {x:{r,tier,...}, s, b}. */
const quadPeople=L=>L.map(x=>x.r?x:{r:x,...riskOf(x)}).map(x=>({x,s:satScore(x.r),b:bandsUp.indexOf(knowledge(x.r).band)})).filter(o=>o.s&&o.b>=0);
const hiI=o=>o.b>=2,hiR=o=>o.s.v<30;
const QUADS=[['High impact · more likely to leave','Act first: the losses that would hurt most.',o=>hiI(o)&&hiR(o),'#c0392b'],
  ['High impact · less likely to leave','Protect: keep doing what works for them.',o=>hiI(o)&&!hiR(o),'#1757ac'],
  ['Lower impact · more likely to leave','Fix the cause: cheaper to lose, but a warning sign for the people behind them.',o=>!hiI(o)&&hiR(o),'#f47230'],
  ['Lower impact · less likely to leave','Stable: keep an eye on them as they gain experience.',o=>!hiI(o)&&!hiR(o),'#8a8a8a']];
/** R8: the four quadrants laid out as in R7, each with its share of everyone and a ring of the flags inside it. */
function quadMix(P){
  const n=P.length,card=q=>{const k=P.filter(q[2]),c=RISK.map((R,t)=>k.filter(o=>o.x.tier===t).length);let a=0;
    const ring=k.length?RISK.map((R,t)=>{const f=a;a+=c[t]/k.length*100;return `${R.col} ${f.toFixed(2)}% ${a.toFixed(2)}%`}).join(','):'#e4e4e4 0 100%';
    return `<div class="qmix__card"><div class="qmix__ring" style="background:conic-gradient(${ring})"><span>${pct(n?k.length/n:NaN)}</span></div><div>`+
      `<div class="qmix__name" style="color:${q[3]}">${q[1].split(':')[0]}</div><div class="muted">${k.length} of ${n} people${k.length&&k.length<WARN_N?' · very small':''}</div>`+
      RISK.map((R,t)=>c[t]?`<div class="qmix__row"><span class="sw" style="background:${R.col}"></span>${R.k} ${pct(c[t]/k.length)} (${c[t]})</div>`:'').join('')+`</div></div>`};
  return `<div class="qmix"><div class="qmix__ax qmix__ax--v">higher impact</div>${card(QUADS[0])}${card(QUADS[1])}<div class="qmix__ax qmix__ax--v">lower impact</div>${card(QUADS[2])}${card(QUADS[3])}`+
    `<div></div><div class="qmix__ax">score below 30 · more likely to leave</div><div class="qmix__ax">score 30 or more · less likely to leave</div></div>`;
}

// ---------- P · Points lost, and L · the longest-serving group ----------
const f2=x=>Number.isFinite(x)?x.toFixed(2):'–';
const lostLab=x=>`${x.p} <span style="color:#888">(${x.q==='core'?'Core':'Extra'})</span>`;
function lostBars(div,sets,title){ // sets: [{name,color,st}] - one bar per set and pillar, most lost at the top (first set's order)
  const order=[...sets[0].st].filter(x=>x.n).sort((a,b)=>a.lostPer-b.lostPer),labs=order.map(lostLab),pick=(st,x)=>st.find(y=>y.p===x.p);
  Plotly.react(div,sets.map(S=>({type:'bar',orientation:'h',name:S.name,y:labs,x:order.map(x=>pick(S.st,x).lostPer),marker:{color:S.color},
    text:order.map(x=>f2(pick(S.st,x).lostPer)),textposition:'outside',cliponaxis:false,
    customdata:order.map(x=>{const y=pick(S.st,x);return[y.n,f2(y.keptPer),y.lost?f2(y.ratio)+' : 1':'nothing lost']}),
    hovertemplate:`${S.name}<br>%{y}<br><b>%{x:.2f}</b> points lost per person (n=%{customdata[0]})<br>%{customdata[1]} kept · kept : lost %{customdata[2]}<extra></extra>`})),
    {font:FONT,title:{text:title,font:{size:13}},barmode:'group',margin:{l:190,r:50,t:40,b:45},xaxis:{title:{text:'points lost per person (10-token scale)'},gridcolor:'#eee',rangemode:'tozero'},
     legend:{orientation:'h',y:-0.15},showlegend:sets.length>1,bargap:.3},PCFG);
}
function renderLost(){
  const list=activeResp(),st=lostStats(list),S=st.filter(x=>x.n).sort((a,b)=>b.lostPer-a.lostPer);
  const sc=list.map(satScore).filter(Boolean).map(s=>s.v);
  const tile=(t,v,sub,def,c)=>`<div class="tile" style="border-left-color:${c}"><div class="muted" style="font-weight:600">${t}</div><div class="big">${v} <span style="font-size:15px;font-weight:500" class="muted">${sub}</span></div><div class="def">${def}</div></div>`;
  $('lostTiles').markup=list.length<WARN_N?'<p class="muted">Too few people in the current filter.</p>':[
    tile('Core points lost per person',f2(sc.length?50-mean(sc):NaN),'of 50',`50 minus the average weighted satisfaction score (${f2(mean(sc))}, n=${sc.length}).`,'#c0392b'),
    tile('Most room to improve',S[0]?esc(S[0].p):'–',S[0]?`${f2(S[0].lostPer)} per person`:'',S[1]?`Then ${esc(S[1].p)} (${f2(S[1].lostPer)}). Where effort pays off most.`:'','#c0392b'),
    tile('Best delivered',S.length?esc([...S].sort((a,b)=>b.ratio-a.ratio)[0].p):'–',S.length?(x=>x.lost?`${f2(x.ratio)} kept : 1 lost`:'nothing lost')([...S].sort((a,b)=>b.ratio-a.ratio)[0]):'','Most points kept for every point lost: protect what makes this work.','#008a17')].join('');
  Plotly.react($('lostChart'),[
    {type:'bar',orientation:'h',name:'Points lost',y:S.map(lostLab),x:S.map(x=>x.lostPer),marker:{color:'#c0392b'},text:S.map(x=>f2(x.lostPer)),textposition:'inside',textfont:{color:'#fff'},
     customdata:S.map(x=>[x.n,x.lost?f2(x.ratio)+' : 1':'nothing lost']),hovertemplate:'%{y}<br><b>%{x:.2f}</b> points lost per person (n=%{customdata[0]})<br>kept : lost %{customdata[1]}<extra></extra>'},
    {type:'bar',orientation:'h',name:'Points kept',y:S.map(lostLab),x:S.map(x=>x.keptPer),marker:{color:'#84b9f3'},text:S.map(x=>`${f2(x.keptPer)} (${x.lost?f2(x.ratio)+' : 1':'all kept'})`),textposition:'inside',
     hovertemplate:'%{y}<br>%{x:.2f} points kept per person<extra></extra>'}].map(t=>({...t,y:[...t.y].reverse(),x:[...t.x].reverse(),text:[...t.text].reverse(),customdata:t.customdata&&[...t.customdata].reverse()})),
    {font:FONT,barmode:'stack',margin:{l:190,r:20,t:30,b:45},xaxis:{title:{text:'points per person (10-token scale)'},gridcolor:'#eee'},legend:{orientation:'h',y:1.08,x:1,xanchor:'right'},bargap:.3},PCFG);
  const v=state.lostVar,groups=catsOf(v).map(c=>({c,L:list.filter(r=>r.bg[v]===c)})).filter(g=>g.L.length);
  const G=groups.map(g=>({...g,st:g.L.length>=WARN_N?lostStats(g.L):null})),max=Math.max(1,...G.flatMap(g=>g.st?g.st.map(x=>x.n?x.lostPer:0):[]));
  const cell=x=>!x.n?'<td class="muted">–</td>':`<td style="background:rgba(192,57,43,${(0.08+0.55*x.lostPer/max).toFixed(2)})">${f2(x.lostPer)} <small class="muted">n=${x.n}</small></td>`;
  $('lostGroups').markup=`<table><thead><tr><th>${esc(VARS[v].short)}</th><th>People</th>${PILLARS.map(s=>`<th>${esc(s.p)}</th>`).join('')}<th>Core total</th></tr></thead><tbody>${G.map(g=>`<tr><td>${esc(g.c)}</td><td>${g.L.length}</td>`+
    (g.st?g.st.map(cell).join('')+`<td><b>${f2(g.st.filter(x=>x.q==='core').reduce((t,x)=>t+(x.n?x.lostPer:0),0))}</b></td>`:`<td colspan="${PILLARS.length+1}" class="muted">fewer than ${WARN_N} people, not shown</td>`)+'</tr>').join('')}</tbody></table>`;
}
function renderLongest(){
  const all=activeResp(),g=longestServing(all),n=g.list.length;
  const tile=(t,v,sub,def,c)=>`<div class="tile" style="border-left-color:${c}"><div class="muted" style="font-weight:600">${t}</div><div class="big">${v} <span style="font-size:15px;font-weight:500" class="muted">${sub}</span></div><div class="def">${def}</div></div>`;
  $('longMix').markup=n<WARN_N?'':quadMix(quadPeople(g.list));
  if(n<WARN_N||!g.rest.length){$('longTiles').markup=`<p class="muted">${n<WARN_N?'Too few people in the current filter.':'Everyone in the current filter is in the longest-serving band, so there is no one to compare with.'}</p>`;Plotly.purge($('longChart'));$('longTable').markup='';return}
  const sc=L=>L.map(satScore).filter(Boolean).map(s=>s.v),a=sc(g.list),b=sc(g.rest);
  const flag=L=>L.filter(r=>riskOf(r).tier<=1).length;
  $('longTiles').markup=[
    tile('The group',n,`of ${all.length}`,`Time at the company: ${g.cats.map(esc).join(' or ')}${g.cats.length>1?' (the top band alone had fewer than 3 people)':''}.`,'#1757ac'),
    tile('Core points lost per person',f2(50-mean(a)),`everyone else ${f2(50-mean(b))}`,`50 minus the average weighted satisfaction score (n=${a.length} and ${b.length}).`,(50-mean(a))>(50-mean(b))?'#c0392b':'#008a17'),
    tile('High or Elevated flags',flag(g.list),`of ${n} (${pct(flag(g.list)/n)})`,`Everyone else: ${flag(g.rest)} of ${g.rest.length} (${pct(flag(g.rest)/g.rest.length)}). Signals at one moment, not predictions.`,'#f47230')].join('');
  const A=lostStats(g.list),B=lostStats(g.rest);
  lostBars($('longChart'),[{name:`Longest-serving (n=${n})`,color:'#1757ac',st:A},{name:`Everyone else (n=${g.rest.length})`,color:'#b8c4d0',st:B}],'');
  const T=pillarStats(g.list),U=pillarStats(g.rest);
  $('longTable').markup=`<table><thead><tr><th>Pillar</th><th>Average tokens: this group</th><th>Everyone else</th><th>Points lost per person: this group</th><th>Everyone else</th><th>Kept : lost, this group</th></tr></thead><tbody>${PILLARS.map((s,i)=>
    `<tr><td>${esc(s.p)} <span class="muted">(${s.q==='core'?'Core':'Extra'})</span></td><td>${f2(T[i].mean)} of ${s.total}</td><td>${f2(U[i].mean)}</td><td><b>${f2(A[i].lostPer)}</b> <small class="muted">n=${A[i].n}</small></td><td>${f2(B[i].lostPer)}</td><td>${A[i].n?A[i].lost?f2(A[i].ratio)+' : 1':'nothing lost':'–'}</td></tr>`).join('')}</tbody></table>`;
}

function quadPlot(div,stats,title,total,k){
  const eq=total/k;
  const tr={type:'scatter',mode:'markers+text',x:stats.map(s=>s.mean),y:stats.map(s=>s.satShare*100),text:stats.map(s=>s.lab),textposition:'top center',
    marker:{size:13,color:stats.map(s=>PILLAR_COL[s.p]),line:{color:'#fff',width:1.5}},
    error_y:{type:'data',symmetric:false,array:stats.map(s=>(s.ci[1]-s.satShare)*100),arrayminus:stats.map(s=>(s.satShare-s.ci[0])*100),color:'#9c9c9c',thickness:1.2,width:4},
    customdata:stats.map(s=>[s.n,s.sat,s.nAns,s.dis,Math.round(s.ci[0]*100),Math.round(s.ci[1]*100)]),
    hovertemplate:'<b>%{text}</b><br>Average tokens %{x:.1f} (n=%{customdata[0]})<br>Satisfied: %{customdata[1]} of %{customdata[2]} (%{y:.0f}%), plausible range %{customdata[4]}–%{customdata[5]}%<br>Dissatisfied: %{customdata[3]}<extra></extra>'};
  Plotly.react(div,[tr],{font:FONT,title:{text:title,font:{size:13}},margin:{l:60,r:20,t:40,b:50},showlegend:false,
    xaxis:{title:{text:`average tokens (out of ${total})`},range:[0,Math.max(total/2+0.5,...stats.map(s=>s.mean+1))],gridcolor:'#eee',zeroline:false},
    yaxis:{title:{text:'% satisfied (Mostly or Very)'},range:[-5,105],gridcolor:'#eee',zeroline:false},
    shapes:[{type:'rect',xref:'x',yref:'y',x0:eq,x1:99,y0:-5,y1:50,fillcolor:'rgba(236,70,71,0.07)',line:{width:0},layer:'below'},
      {type:'line',x0:eq,x1:eq,y0:-5,y1:105,line:{dash:'dash',color:'#9c9c9c',width:1}},{type:'line',x0:0,x1:99,y0:50,y1:50,line:{dash:'dot',color:'#c2c2c2',width:1}}],
    annotations:[{x:1,xref:'paper',y:2,yref:'y',xanchor:'right',yanchor:'bottom',text:'valued but under-delivered',showarrow:false,font:{size:11,color:'#a12a2a'}},
      {x:0.01,xref:'paper',y:100,yref:'y',xanchor:'left',text:'valued less, delivered well',showarrow:false,font:{size:11,color:'#666'}}]},PCFG);
}
function renderFindings(){
  const list=activeResp(),all=state.data.resp,st=pillarStats(list),out=[];
  const cen=census();
  const add=(tag,html)=>out.push(`<li><span class="tag ${tag}">${{clear:cen?'Clear':'Clear in this sample',possible:cen?'Pattern to discuss':'Possible pattern',nodata:'Not enough data yet',info:'Context'}[tag]}</span><div>${html}</div></li>`);
  const hc=+$('headcount').value||0;
  $('coverage').textContent=hc?`${all.length} of ${hc} staff responded (${pct(all.length/hc)}). ${list.length} in the current filter.`:'';
  // 1. coverage & representation
  const posC=catsOf('pos').map(c=>[c,list.filter(r=>r.bg.pos===c).length]);
  add('info',`Based on <b>${list.length}</b> respondent(s) in the current filter${hc?`, out of about ${hc} staff`:''}. By position: ${posC.map(([c,n])=>`${esc(c)} ${n}`).join(' · ')}. `+
    (hc&&all.length/hc<0.5?'Fewer than half of staff have answered so far, so the people who replied may not represent everyone. ':'')+
    (cen?`<b>${all.length} of ${hc} staff answered (${pct(all.length/hc)})</b>, so these findings describe the company as it is today, not a sample. Small groups still mean a pattern can rest on one or two people. `:'')+
    (posC.some(([c,n])=>n<WARN_N&&VARS.pos.cats.includes(c))?`<b>Junior vs senior comparisons are not possible yet:</b> ${posC.filter(([c,n])=>n<WARN_N&&VARS.pos.cats.includes(c)).map(([c,n])=>`${esc(c)} has ${n}`).join(', ')} (at least ${WARN_N} per group needed, ideally 5+).`:''));
  if(list.length<4){add('nodata','Too few respondents in the current filter for any statistics.');$('conclusions').markup=out.join('');return}
  // 2. top priority per question
  for(const q of ['core','extra']){
    const S=st.filter(s=>s.q===q),top=[...S].sort((a,b)=>b.mean-a.mean)[0],others=S.filter(s=>s!==top);
    const L=list.filter(r=>q==='core'?r.coreValid:r.extraValid);
    const tests=others.map(o=>{const gt=L.filter(r=>r[q][top.p]>r[q][o.p]).length,lt=L.filter(r=>r[q][top.p]<r[q][o.p]).length;return{o,gt,lt,p:signP(gt,gt+lt)}});
    const allSig=tests.every(t=>t.p<0.05),qname=q==='core'?'Core Aspects (what matters most in a job)':'rewards for extra effort';
    add(allSig?'clear':'possible',`<b>${top.p}</b> is the top priority for ${qname}: average ${fmt(top.mean)} of ${top.total} tokens. ${top.top} of ${top.n} people gave it the most tokens (including ties). `+
      `Person by person, people gave ${top.p} more than ${tests.map(t=>`${t.o.p} (${t.gt} more, ${t.lt} less; p=${fmtP(t.p)})`).join(', ')}.`+
      (allSig?'':' Not every comparison is consistent yet.'));
  }
  // 3. satisfaction lowest / highest per question
  for(const q of ['core','extra']){
    const S=st.filter(s=>s.q===q&&s.nAns>0);if(S.length<2)continue;
    const lo=[...S].sort((a,b)=>a.satShare-b.satShare||b.dis-a.dis)[0],hi=[...S].sort((a,b)=>b.satShare-a.satShare)[0];
    const sep=lo.ci[1]<hi.ci[0];
    add(sep?'clear':'possible',`Satisfaction with ${q==='core'?'core aspects':'current extra-effort rewards'}: lowest for <b>${lo.p}</b> (${lo.sat} of ${lo.nAns} satisfied, ${lo.dis} dissatisfied; plausible range ${pct(lo.ci[0])}–${pct(lo.ci[1])} satisfied), highest for <b>${hi.p}</b> (${hi.sat} of ${hi.nAns} satisfied; ${pct(hi.ci[0])}–${pct(hi.ci[1])}).`+
      (sep?' The two plausible ranges do not overlap.':' The plausible ranges still overlap, so the order could change with more responses.'));
  }
  // 4. gaps: valued but under-delivered
  const gaps=st.filter(s=>s.mean>s.total/s.k&&s.satShare<0.5),strong=gaps.filter(s=>s.ci[1]<0.5);
  if(gaps.length)add(strong.length?'clear':'possible',`<b>Valued but under-delivered:</b> ${gaps.map(s=>`${s.qlab} – <b>${s.p}</b> (avg ${fmt(s.mean)} tokens, more than an equal share; only ${s.sat} of ${s.nAns} satisfied)`).join('; ')}. These are the strongest candidates for action.`);
  else add('info','No pillar is both above an equal share of tokens and below 50% satisfied.');
  const over=st.filter(s=>s.mean<s.total/s.k&&s.satShare>=0.7);
  if(over.length)add('info',`<b>Delivered well but valued less:</b> ${over.map(s=>`${s.qlab} – ${s.p} (avg ${fmt(s.mean)} tokens, ${s.sat} of ${s.nAns} satisfied)`).join('; ')}. Worth protecting, but extra spending here is unlikely to be what people value most.`);
  // 5. top-priority mismatch per person
  for(const q of ['core','extra']){
    const names=q==='core'?CORE:EXTRA,sk=q==='core'?'csat':'esat';
    const L=list.filter(r=>q==='core'?r.coreValid:r.extraValid);
    const mm=L.filter(r=>{const m=Math.max(...names.map(n=>r[q][n]));return names.some(n=>r[q][n]===m&&r[sk][n]&&!isSat(r[sk][n]))});
    if(L.length)add(mm.length/L.length>=0.5?'possible':'info',`${mm.length} of ${L.length} people are <b>not satisfied</b> (neutral or dissatisfied) with the ${q==='core'?'core aspect':'reward'} they gave the most tokens to${mm.length?`: ${mm.map(r=>r.id).join(', ')}`:''}.`);
  }
  // 6. core vs extra satisfaction (paired by person)
  const share=(r,sk,names)=>{const a=names.map(n=>r[sk][n]).filter(x=>SAT.includes(x));return a.length?a.filter(isSat).length/a.length:null};
  const P=list.map(r=>[share(r,'csat',CORE),share(r,'esat',EXTRA)]).filter(x=>x[0]!==null&&x[1]!==null);
  if(P.length>=4){const hiC=P.filter(x=>x[0]>x[1]).length,hiE=P.filter(x=>x[1]>x[0]).length,p=signP(hiC,hiC+hiE);
    const cAll=list.flatMap(r=>CORE.map(n=>r.csat[n])).filter(x=>SAT.includes(x)),eAll=list.flatMap(r=>EXTRA.map(n=>r.esat[n])).filter(x=>SAT.includes(x));
    add(p<0.05?'clear':'possible',`Overall, ${pct(cAll.filter(isSat).length/cAll.length)} of core-aspect satisfaction answers are positive, against ${pct(eAll.filter(isSat).length/eAll.length)} for extra-effort rewards. Person by person, ${hiC} were more satisfied with core aspects than with extra-effort rewards, ${hiE} the other way round and ${P.length-hiC-hiE} equal (sign test p=${fmtP(p)}).`)}
  // 7. background
  const perms=[];for(const v of ['pos','exp','ten'])for(const sp of ['core','extra']){const L=list.filter(r=>okFor(r,sp)&&r.bg[v]!==MISSING);const res=L.length>=4?permTest(L,v,sp,2000):null;if(res&&res.groups>1)perms.push({v,sp,res})}
  const kw=[];for(const v of ['pos','exp','ten'])for(const s of PILLARS){kw.push({v,s,type:'tok',...kwFor(list,v,r=>(s.q==='core'?r.coreValid:r.extraValid)?r[s.tk][s.p]:null)});kw.push({v,s,type:'sat',...kwFor(list,v,r=>SAT.includes(r[s.sk][s.p])?SAT.indexOf(r[s.sk][s.p]):null)})}
  state.kw=kw;
  const sigP=perms.filter(x=>x.res.p<0.05&&x.res.obs<x.res.overall),sigK=kw.filter(x=>x.p<0.05),testable=kw.filter(x=>Number.isFinite(x.p));
  const untestable=['pos','exp','ten'].filter(v=>!kw.some(x=>x.v===v&&Number.isFinite(x.p)));
  if(!testable.length&&!perms.length)add('nodata','Background (position, experience, tenure) cannot be tested yet: no variable has two groups of 3 or more people.');
  else{
    if(sigP.length||sigK.length){
      const DIRW={pos:'the more senior the position',exp:'the more years of experience',ten:'the longer people have been at the company'};
      const nm=x=>x.s.q==='extra'?`${x.s.p} (as a reward)`:x.s.p;
      const jn=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
      for(const v of ['ten','pos']){
        const items=sigK.filter(x=>x.v===v),sim=sigP.filter(x=>x.v===v);
        if(!items.length&&!sim.length)continue;
        const order=catsOf(v);
        for(const x of items){
          const val=r=>x.type==='tok'?((x.s.q==='core'?r.coreValid:r.extraValid)?r[x.s.tk][x.s.p]:null):(SAT.includes(r[x.s.sk][x.s.p])?SAT.indexOf(r[x.s.sk][x.s.p]):null);
          const L=list.filter(r=>x.keep.includes(r.bg[v])&&val(r)!==null);
          const rho=spearman(L.map(r=>order.indexOf(r.bg[v])),L.map(val));
          const g=x.keep.map(c=>({c,m:mean(L.filter(r=>r.bg[v]===c).map(val)),n:L.filter(r=>r.bg[v]===c).length})).sort((a,b)=>a.m-b.m);
          Object.assign(x,{rho,lo:g[0],hi:g[g.length-1],dir:rho<=-0.2?-1:rho>=0.2?1:0});
        }
        const pick=(t,d)=>items.filter(x=>x.type===t&&x.dir===d).map(nm);
        const parts=[];
        if(pick('sat',-1).length)parts.push(`the <b>less satisfied</b> they are with ${jn(pick('sat',-1))}`);
        if(pick('sat',1).length)parts.push(`the <b>more satisfied</b> they are with ${jn(pick('sat',1))}`);
        if(pick('tok',1).length)parts.push(`the <b>more</b> they value ${jn(pick('tok',1))}`);
        if(pick('tok',-1).length)parts.push(`the <b>less</b> they value ${jn(pick('tok',-1))}`);
        const mixed=items.filter(x=>x.dir===0).map(x=>`${x.type==='sat'?'Satisfaction with':'Value given to'} ${nm(x)} differs without a steady direction (lowest: ${esc(x.lo.c)})`);
        const head=parts.length?`${DIRW[v][0].toUpperCase()+DIRW[v].slice(1)}, ${jn(parts)}.`:'';
        const lows=items.filter(x=>x.type==='sat'&&x.dir!==0).map(x=>`${nm(x)}: ${esc(x.lo.c)} (n=${x.lo.n})`);
        add('possible',`<b>${VARS[v].short}.</b> ${head} `+
          (mixed.length?mixed.join('. ')+'. ':'')+
          (sim.length?`People with similar ${VARS[v].short.toLowerCase()} also split their tokens in similar ways. `:'')+
          (lows.length?`<br><span class="muted">Least satisfied group: ${lows.join(' · ')}.</span>`:''));
      }
      add('info',`${testable.length+perms.length} background checks were run. `+(cen?`With most staff answering, the patterns above describe the company today, but each rests on small groups: talk to the people involved before acting on one alone.`:`About ${Math.max(1,Math.round((testable.length+perms.length)*0.05))} of them would pass by chance alone, so treat a single result as a lead, not a conclusion.`));
    }
    else add('clear',`<b>No sign so far that background predicts answers.</b> None of the ${testable.length+perms.length} background checks found the groups differing more than chance would produce. With small groups these checks can only detect large differences, so this means “no large difference”, not “no difference”.`);
    if(untestable.length)add('nodata',`Group-by-group difference tests (Kruskal–Wallis table below) are not possible yet for ${untestable.map(v=>VARS[v].short.toLowerCase()).join(' and ')}: fewer than two groups have 3 or more people. The “more alike than random pairs” check can still run, but it rests on very few pairs.`);
  }
  // 7b. trends with experience (order of experience bands only; never treated as numbers of years)
  const EX=VARS.exp.cats,LE=list.filter(r=>EX.includes(r.bg.exp));
  if(LE.length>=6){
    const res=[];
    for(const s of PILLARS){
      const Lt=LE.filter(r=>s.q==='core'?r.coreValid:r.extraValid);
      res.push({s,type:'tokens for',t:spearmanTest(Lt.map(r=>EX.indexOf(r.bg.exp)),Lt.map(r=>r[s.tk][s.p]))});
      const Ls=LE.filter(r=>SAT.includes(r[s.sk][s.p]));
      if(Ls.length>=6)res.push({s,type:'satisfaction with',t:spearmanTest(Ls.map(r=>EX.indexOf(r.bg.exp)),Ls.map(r=>SAT.indexOf(r[s.sk][s.p])))});
    }
    const ok=res.filter(x=>Number.isFinite(x.t.rho)),sig=ok.filter(x=>x.t.p<0.05),top=[...ok].sort((a,b)=>Math.abs(b.t.rho)-Math.abs(a.t.rho)).slice(0,3);
    const nby=EX.map(c=>`${c}: ${LE.filter(r=>r.bg.exp===c).length}`).join(' · ');
    const desc=x=>`${x.type} ${x.s.q==='core'?'':'extra-effort '}${x.s.p} ${x.t.rho>0?'rises':'falls'} with experience (ρ=${x.t.rho.toFixed(2)}, p=${fmtP(x.t.p)})`;
    const nmE=x=>x.s.q==='extra'?`${x.s.p} (as a reward)`:x.s.p,jnE=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
    const grpE=(ty,d)=>sig.filter(x=>x.type===ty&&Math.sign(x.t.rho)===d).map(nmE);
    const partsE=[grpE('satisfaction with',-1).length?`the <b>less satisfied</b> people are with ${jnE(grpE('satisfaction with',-1))}`:'',grpE('satisfaction with',1).length?`the <b>more satisfied</b> with ${jnE(grpE('satisfaction with',1))}`:'',
      grpE('tokens for',1).length?`the <b>more</b> they value ${jnE(grpE('tokens for',1))}`:'',grpE('tokens for',-1).length?`the <b>less</b> they value ${jnE(grpE('tokens for',-1))}`:''].filter(Boolean);
    add(sig.length?'possible':'nodata',(sig.length?`<b>Experience.</b> The more years of experience, ${jnE(partsE)}.<br><span class="muted">${sig.map(desc).join('; ')}.</span>`
      :`<b>No steady rise or fall with experience yet.</b> Strongest so far: ${top.map(desc).join('; ')}, all ${census()?'resting on a few people':'within chance'}.`)+
      ` People per experience band: ${nby}. Peaks and dips in G1 (with “Colour &amp; group by” set to experience) come from bands with only a few people.`);
    const top2=EX.length-2,sen=LE.filter(r=>EX.indexOf(r.bg.exp)>=top2),rest=LE.filter(r=>EX.indexOf(r.bg.exp)<top2);
    if(EX.length>=3&&sen.length&&rest.length){
      const d=PILLARS.map(s=>{const A=sen.filter(r=>s.q==='core'?r.coreValid:r.extraValid).map(r=>r[s.tk][s.p]),B=rest.filter(r=>s.q==='core'?r.coreValid:r.extraValid).map(r=>r[s.tk][s.p]);return{s,a:mean(A),b:mean(B)}}).filter(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)).sort((x,y)=>Math.abs(y.a-y.b)-Math.abs(x.a-x.b)).slice(0,3);
      add(sen.length<WARN_N?'nodata':'possible',`<b>Most experienced (${esc(EX[top2])} and more, n=${sen.length}) vs everyone else (n=${rest.length}), biggest differences in average tokens:</b> ${d.map(x=>`${x.s.q==='core'?'':'extra-effort '}${x.s.p} ${fmt(x.a)} vs ${fmt(x.b)}`).join('; ')}.`+
        (sen.length<WARN_N?' With fewer than 3 experienced people this is a hint about individuals, not a trend to plan on.':' Check G1 to see whether everyone in the group answers this way.'));
    }
  }
  // 7c. pay and money rewards by career stage (the two most experienced bands merged: both are usually small)
  {const EX=VARS.exp.cats,top=Math.max(0,EX.length-2),k=careerSplit(),b4=r=>{const i=EX.indexOf(r.bg.exp);return i<0?-1:Math.min(i,top)};
   const LB=list.filter(r=>b4(r)>=0);
   if(EX.length>=3&&LB.length>=8){
     const cnt=(L,f)=>{const a=L.map(f).filter(x=>SAT.includes(x));return{d:a.filter(isDis).length,s:a.filter(isSat).length,n:a.length}};
     const pay=r=>r.csat.Pay,mon=r=>r.esat.Money,sh=x=>x.n?x.d/x.n:NaN;
     const yng=LB.filter(r=>b4(r)<k),old=LB.filter(r=>b4(r)>=k);
     const pY=cnt(yng,pay),pO=cnt(old,pay),mY=cnt(yng,mon),mO=cnt(old,mon);
     const tr=f=>{const L=LB.filter(r=>SAT.includes(f(r)));return L.length>=6?spearmanTest(L.map(b4),L.map(r=>SAT.indexOf(f(r)))):{rho:NaN,p:NaN}};
     const tP=tr(pay),tM=tr(mon);
     const grows=sh(pO)-sh(pY)>=0.1||sh(mO)-sh(mY)>=0.1;
     const BN=[...EX.slice(0,top),`${EX[top]} and more`];
     const bands=BN.map((c,i)=>{const L=LB.filter(r=>b4(r)===i),p=cnt(L,pay),m=cnt(L,mon);return `${esc(c)} (n=${L.length}): pay ${p.s} : ${p.d}, money ${m.s} : ${m.d}`}).join(' · ');
     const tt=(t,w)=>Number.isFinite(t.rho)?`${w} ${t.p<0.05?'a steady trend':census()?'a slight trend, carried by a few people':'within chance'} (ρ=${t.rho.toFixed(2)}, p=${fmtP(t.p)})`:'';
     add(tP.p<0.05||tM.p<0.05?'clear':'possible',
       (grows?`<b>Pay and money rewards: dissatisfaction grows with career stage.</b> `:`<b>Pay and money rewards by career stage:</b> no large difference between career stages yet. `)+
       `Up to ${esc(EX[k-1])} of experience, ${pY.d} of ${pY.n} ${pY.d===1?'is':'are'} dissatisfied with base pay (${pct(sh(pY))}) and ${mY.d} of ${mY.n} with money as a reward (${pct(sh(mY))}). `+
       `From ${esc(EX[k])} on: ${pO.d} of ${pO.n} (${pct(sh(pO))}) and ${mO.d} of ${mO.n} (${pct(sh(mO))}). `+
       `Across the experience bands: ${[tt(tP,'base pay shows'),tt(tM,'money as a reward shows')].filter(Boolean).join('; ')}. `+
       (grows?`If this holds, the ${yng.length} people earlier in their careers may become less satisfied as they move up, unless pay and money rewards grow with them. `:'')+
       `The survey does not ask why: a new life stage (family, cost of living), knowing market rates, or pay not keeping pace with time here would all look the same in these answers, so ask.`+
       `<br><span class="muted">Satisfied : dissatisfied by experience: ${bands}. The two most experienced bands are combined because each is small.</span>`);
   }}
  // 8. spread
  const wide=[...st].sort((a,b)=>b.sd/b.total-a.sd/a.total)[0];
  add('info',`Opinions vary most on <b>${wide.qlab} – ${wide.p}</b> (tokens from ${wide.min} to ${wide.max}, standard deviation ${fmt(wide.sd)}). A single company-wide policy for this pillar would suit some people much better than others.`);
  $('conclusions').markup=out.join('');

  // charts & tables
  quadPlot($('quadCore'),st.filter(s=>s.q==='core'),'Core Aspects',CORE_TOTAL,CORE.length);
  quadPlot($('quadExtra'),st.filter(s=>s.q==='extra'),'Rewards for extra effort',EXTRA_TOTAL,EXTRA.length);
  $('statTable').markup=`<table><tr><th>Question</th><th>Pillar</th><th class="num">n</th><th class="num">Mean</th><th class="num">Median</th><th class="num">SD</th><th class="num">Range</th><th class="num">Most tokens (incl. ties)</th><th class="num">Satisfied</th><th class="num">95% plausible range</th><th class="num">Dissatisfied</th><th class="num">Neither</th><th class="num">Not sure / N/A</th></tr>`+
    st.map(s=>`<tr><td>${s.qlab}</td><td><b>${s.p}</b></td><td class="num">${s.n}</td><td class="num">${fmt(s.mean)}</td><td class="num">${fmt(s.med)}</td><td class="num">${fmt(s.sd,2)}</td><td class="num">${s.n?s.min+'–'+s.max:'–'}</td><td class="num">${s.top} of ${s.n}</td>
      <td class="num">${s.sat} of ${s.nAns} (${pct(s.satShare)})</td><td class="num">${pct(s.ci[0])}–${pct(s.ci[1])}</td><td class="num">${s.dis}</td><td class="num">${s.nAns-s.sat-s.dis}</td><td class="num">${s.na}</td></tr>`).join('')+
    `</table><p class="muted" style="margin:6px 8px">Token columns use people with a valid split. Satisfaction shares use people who chose a point on the satisfied–dissatisfied scale. The 95% plausible range is a Wilson interval: with few respondents it is wide, which is why most differences are still marked “possible”.</p>`;
  let sg='<table><tr><th>Question</th><th>Pillar A</th><th>Pillar B</th><th class="num">More to A</th><th class="num">More to B</th><th class="num">Equal</th><th class="num">p (sign test)</th><th>Reading</th></tr>';
  for(const q of ['core','extra']){const names=q==='core'?CORE:EXTRA,L=list.filter(r=>q==='core'?r.coreValid:r.extraValid);
    for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const a=names[i],b=names[j],gt=L.filter(r=>r[q][a]>r[q][b]).length,lt=L.filter(r=>r[q][a]<r[q][b]).length,p=signP(gt,gt+lt);
      sg+=`<tr><td>${q==='core'?'Core':'Extra Effort'}</td><td>${a}</td><td>${b}</td><td class="num">${gt}</td><td class="num">${lt}</td><td class="num">${L.length-gt-lt}</td><td class="num">${fmtP(p)}</td><td>${!Number.isFinite(p)?'no differences':p<0.05?`consistent preference for <b>${gt>lt?a:b}</b>`:'no consistent preference'}</td></tr>`}}
  $('signTable').markup=sg+'</table>';
  let kt='<table><tr><th>Answer</th>'+['pos','exp','ten'].map(v=>`<th>${VARS[v].short}</th>`).join('')+'</tr>';
  for(const type of ['tok','sat'])for(const s of PILLARS){
    kt+=`<tr><td>${type==='tok'?'Tokens':'Satisfaction'} – ${s.q==='core'?'Core':'Extra'}: ${s.p}</td>`+['pos','exp','ten'].map(v=>{const x=kw.find(k=>k.v===v&&k.s===s&&k.type===type);
      return Number.isFinite(x.p)?`<td title="Groups compared: ${esc(x.keep.join(', '))}">p=${fmtP(x.p)}${x.p<0.05?' <span class="warn">look closer</span>':''}<br><span class="muted">${x.keep.length} groups, n=${x.n}</span></td>`:'<td class="muted">not testable yet</td>'}).join('')+'</tr>'}
  $('kwTable').markup=kt+'</table>';
}

// ---------- Data quality ----------
function renderDQ(){
  const R=state.data.resp,issues=R.filter(r=>r.issues.length);
  const missing=state.data.mapRows.filter(m=>m.idx<0);
  let h=`<p>${R.length} response rows read from sheet “${esc(state.sheet)}”. ${R.filter(r=>r.coreValid).length} have a valid Core Aspects split (total ${CORE_TOTAL}); ${R.filter(r=>r.extraValid).length} have a valid Extra Effort split (total ${EXTRA_TOTAL}). The Timestamp column is only used to suggest the week the round went out (the earliest response). It is never shown per person.</p>`;
  if(missing.length)h+=`<p class="bad">Columns not found in this file: ${missing.map(m=>esc(m.label)).join(', ')}. Those parts of the dashboard will be empty.</p>`;
  h+=issues.length?`<ul>${issues.map(r=>`<li><b>${r.id}</b> (sheet row ${r.sheetRow}): ${r.issues.map(esc).join(' · ')}</li>`).join('')}</ul>`:'<p>No problems found: every background answer matches a form option, every token split adds up correctly, and every satisfaction answer is a form option.</p>';
  h+=`<p>Order used, lowest to highest (${['pos','exp','ten'].map(v=>`${VARS[v].short.toLowerCase()} from the ${state.data.from[v]==='profile'?'company profile':'answers, put in order automatically: check it in Settings'}`).join('; ')}):</p><ul>${['pos','exp','ten'].map(v=>`<li><b>${VARS[v].short}</b>: ${VARS[v].cats.map(esc).join(' → ')}</li>`).join('')}</ul>`;
  if(R.length<20)h+=`<p class="warn" style="display:inline-block">Only ${R.length} responses. Treat every pattern here as a lead to discuss, not a result.</p>`;
  $('dq').markup=h;
  $('colMap').markup='<table><tr><th>Used for</th><th>Column</th><th>Heading in the file</th></tr>'+state.data.mapRows.map(m=>`<tr><td>${esc(m.label)}</td><td>${m.idx>=0?XLSX.utils.encode_col(m.idx):'<span class="bad">not found</span>'}</td><td>${esc(m.header??'')}</td></tr>`).join('')+
    state.data.unused.map(u=>`<tr><td class="muted">not used</td><td>${XLSX.utils.encode_col(u.i)}</td><td class="muted">${esc(u.h)}</td></tr>`).join('')+'</table>';
}

// ---------- Wiring ----------
$('fileInput').onchange=e=>{const fs=[...e.target.files];if(fs.length){stopWatch();state.roundMsg='';loadFiles(fs)}e.target.value=''};
$('roundInput').onchange=e=>{const fs=[...e.target.files];if(fs.length){state.roundMsg='';loadFiles(fs)}e.target.value=''};
const dz=$('dropzone');
['dragover','dragenter'].forEach(t=>document.addEventListener(t,e=>{e.preventDefault();dz.classList.add('drag')}));
['dragleave','drop'].forEach(t=>document.addEventListener(t,e=>{e.preventDefault();dz.classList.remove('drag')}));
document.addEventListener('drop',e=>{const fs=[...e.dataTransfer.files];if(fs.length){stopWatch();state.roundMsg='';loadFiles(fs)}});
function stopWatch(){clearInterval(state.timer);state.timer=null;state.handle=null}
$('watchBtn').onclick=async()=>{
  if(!window.showOpenFilePicker){alert('Automatic watching needs Chrome or Edge. In other browsers, load the new export with “Upload” in Analyze and the dashboard rebuilds from it.');return}
  try{
    const [h]=await window.showOpenFilePicker({types:[{description:'Survey export',accept:{'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['.xlsx'],'text/csv':['.csv']}}]});
    stopWatch();state.handle=h;let last=null;
    const tick=async()=>{const f=await h.getFile();if(f.lastModified!==last){last=f.lastModified;await loadFile(f)}};
    await tick();
    state.timer=setInterval(()=>tick().catch(err=>{{const w=document.createElement('span');w.className='warn';w.textContent='watch paused: '+err.message;$('status').append(' ',w)}stopWatch()}),5000);
  }catch(e){if(e.name!=='AbortError')showError(e)}
};
$('colorVar').onchange=e=>{state.colorVar=e.target.value;renderAll()};
$('allBtn').onclick=()=>{state.hidden[state.colorVar].clear();renderAll()};
$('resetBtn').onclick=()=>{Object.values(state.hidden).forEach(s=>s.clear());state.colorVar='exp';$('colorVar').value='exp';
  Object.assign(state,{prioCentre:true,ghost:true,sepCore:true,sepExtra:true,centCore:false,centExtra:false,peopleCore:true,peopleExtra:true,prefCore:false,prefExtra:false,ackSize:false,cmtQ:'all',cmtSearch:''});
  ['ghost','sepCore','sepExtra','prioCentre','peopleCore','peopleExtra'].forEach(k=>$(k).checked=true);['centCore','centExtra','prefCore','prefExtra','ackSize'].forEach(k=>$(k).checked=false);
  $('cmtQ').value='all';$('cmtSearch').value='';state.themes.clear();closeDrawer();renderAll()};
for(const k of ['prioCentre','ghost','sepCore','sepExtra','centCore','centExtra','peopleCore','peopleExtra','prefCore','prefExtra','ackSize'])$(k).onchange=e=>{state[k]=e.target.checked;renderAll()};
$('clSpace').onchange=e=>{state.clSpace=e.target.value;renderAll()};
$('trendVar').onchange=e=>{state.trendVar=e.target.value;renderRisk()};
$('lostVar').onchange=e=>{state.lostVar=e.target.value;renderLost()};
$('clK').onchange=e=>{state.clK=+e.target.value;renderAll()};
$('headcount').oninput=()=>{if(state.data){renderRisk();renderFindings();document.dispatchEvent(new Event('survey:render'))}};
$('cmtQ').onchange=e=>{state.cmtQ=e.target.value;renderComments()};
$('themeClear').onclick=()=>{state.themes.clear();renderComments()};
$('cmtSearch').oninput=e=>{state.cmtSearch=e.target.value;renderComments()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});

// ---------- Hooks for the app shell (js/main.js) ----------
export { loadArrayBuffer, renderAll };
/** What the report export needs: the round on screen, all respondents (filters ignored). */
export function reportInput(){
  if(!state.data)return null;
  return {resp:state.data.resp,headcount:+$('headcount').value||0,round:state.cur?roundLab(state.cur):'',rounds:state.rounds.length};
}
/** True when at least 80% of staff answered: changes then read as 'clear' or 'rests on a few people'. */
export const isCensus=()=>census();
/** Every loaded round as {date, label, m}, oldest first, for the action plan. */
export function roundSeries(){return sortedRounds().map((r,i)=>({date:r.date,label:`Round ${i+1} (${roundLab(r)})`,m:roundMetrics(r.resp)}))}
/** Plotly charts drawn while hidden by the detail level come out the wrong size: redraw at their real width. */
export function resizePlots(){
  const done=[...document.querySelectorAll('.js-plotly-plot')].filter(d=>d.offsetParent).map(d=>Plotly.Plots.resize(d));
  // the triangle's edge titles are placed in pixels for the width at draw time, so redraw them once the
  // (debounced, asynchronous) resize has settled; drawn earlier they land inside the triangle
  Promise.allSettled(done).then(()=>{if(state.data)for(const[id,k]of[['coreTern','core'],['extraTern','extra']])if($(id).offsetParent)renderTern($(id),k)});
}

/** The company profile changed: new order, themes and headcount; redraw the round on screen. */
export function setProfile(p){
  profile={order:p.levels||{},themes:p.themes};
  THEMES=compileThemes(p.themes||DEFAULT_THEMES);
  if(p.headcount)$('headcount').value=p.headcount;
  if(state.cur)selectRound(state.cur);
}
/** The categories found in the round on screen, for the profile editor. */
export function currentCategories(){return state.data?{pos:[...VARS.pos.cats],exp:[...VARS.exp.cats],ten:[...VARS.ten.cats],from:state.data.from}:null}
