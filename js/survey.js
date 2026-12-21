// Survey domain: the form's definitions, reading the export, statistics and the scores.
// Pure: no DOM, no window. Ported unchanged from the single-file dashboard, so every number the
// app shows is the one the original dashboard showed.
// ponytail: VARS[pos|exp|ten].cats are set by setCategories() on every load from the company
// profile or the answers; one mutable definitions object, because every chart reads it.
// ---------- Fixed survey definitions (from the original Google Form) ----------
const CORE=['Pay','Type of work','Culture'];
const EXTRA=['Money','Time','Work','Acknowledgement'];
const CORE_TOTAL=10, EXTRA_TOTAL=12;
const SAT=['Very dissatisfied','Somewhat dissatisfied','Neither satisfied nor dissatisfied','Mostly satisfied','Very satisfied'];
const NA='Not sure / Not applicable';
const SAT_SHORT={'Very dissatisfied':'VD','Somewhat dissatisfied':'SD','Neither satisfied nor dissatisfied':'N','Mostly satisfied':'MS','Very satisfied':'VS',[NA]:'NA'};
// diverging: red (dissatisfied) - grey - blue (satisfied); N/A pale
const SAT_COL={'Very dissatisfied':'#c0392b','Somewhat dissatisfied':'#f19b9b','Neither satisfied nor dissatisfied':'#cfcfcf','Mostly satisfied':'#84b9f3','Very satisfied':'#1b64be',[NA]:'#f1ede4'};
const SAT_INK={'Very dissatisfied':'#fff','Very satisfied':'#fff'};
const MISSING='(no answer)';
const VARS={
  pos:{label:'Position / role level',short:'Position',cats:[],colors:[]},
  exp:{label:'Years of professional experience',short:'Experience',cats:[],colors:[]},
  ten:{label:'Time at the company',short:'Tenure',cats:[],colors:[]},
  cluster:{label:'Preference group (computed)',short:'Pref. group',cats:[],colors:['#257de0','#f47230','#00b894','#6a4ce2','#ec4647']}
};
const PILLAR_COL={'Pay':'#257de0','Type of work':'#f47230','Culture':'#00b894','Money':'#6a4ce2','Time':'#ee7fac','Work':'#008a17','Acknowledgement':'#f2a600'};
const CL_SYMBOLS=['circle','diamond','square','cross','x'];
const WARN_N=3, SMALL_N=5;
const norm=s=>String(s??'').normalize('NFKC').replace(/[‐-―−]/g,'-').replace(/\s+/g,' ').trim().toLowerCase();
const fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'–';
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:NaN;
const sd=a=>{if(a.length<2)return NaN;const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1))};
const median=a=>{if(!a.length)return NaN;const b=[...a].sort((x,y)=>x-y),h=b.length>>1;return b.length%2?b[h]:(b[h-1]+b[h])/2};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// ---------- Column detection (by heading text, robust to small changes) ----------
const COL_RULES=[
  ['exp','Q1 Years of experience',h=>/years of experience/.test(h)],
  ['ten','Q2 Time at company',h=>/how long have you worked/.test(h)],
  ['pos','Q3 Position level',h=>/position level/.test(h)],
  ...CORE.map(p=>['core:'+p,'Q4 tokens – '+p,h=>new RegExp('^(\\d+\\.\\s*)?'+p.toLowerCase()+'\\s*:?$').test(h)]),
  ['c5','Q5 comment',h=>/10 tokens/.test(h)&&/explain/.test(h)],
  ...CORE.map(p=>['csat:'+p,'Q6 satisfaction – '+p,h=>/core aspects/.test(h)&&h.endsWith('['+p.toLowerCase()+']')]),
  ['c7','Q7 comment',h=>/^7\.?\s*explain/.test(h)],
  ...EXTRA.map(p=>['extra:'+p,'Q8 tokens – '+p,h=>new RegExp('^(\\d+\\.\\s*)?'+p.toLowerCase()+'\\s*:?$').test(h)]),
  ['c9','Q9 comment',h=>/12 tokens/.test(h)&&/explain/.test(h)],
  ...EXTRA.map(p=>['esat:'+p,'Q10 satisfaction – '+p,h=>/extra effort/.test(h)&&h.endsWith('['+p.toLowerCase()+']')]),
  ['c11','Q11 comment',h=>/^11\.?\s*explain/.test(h)],
];

function matchCat(v,key){
  const raw=String(v??'').trim(); if(!raw) return MISSING;
  const n=norm(raw); const hit=VARS[key].cats.find(c=>norm(c)===n);
  return hit||raw; // unknown labels kept exactly as written, flagged in Data quality
}
function parseTok(v){
  if(v===null||v===undefined||String(v).trim()==='') return {v:null,err:'blank'};
  const n=typeof v==='number'?v:Number(String(v).trim().replace(',','.'));
  if(!Number.isFinite(n)) return {v:null,err:`not a number (“${v}”)`};
  if(n<0) return {v:null,err:`negative (${n})`};
  return {v:n,err:null};
}
function parseSat(v){
  const raw=String(v??'').trim(); if(!raw) return {v:null,err:null};
  const hit=[...SAT,NA].find(s=>norm(s)===norm(raw));
  return hit?{v:hit,err:null}:{v:null,err:`unrecognised answer “${raw}”`};
}

// Background categories are the company's own: its role levels, and the experience and tenure
// options on its form. They come from the company profile (an ordered list per variable) or,
// where the profile has none, from the answers in the export, put in order by the numbers or
// seniority words in each label. Nothing about any one company is written here.
const POS_WORDS=[[/\b(intern|trainee|apprentice|student)/,0],[/\b(graduate|junior|entry|associate)/,1],[/\b(mid|intermediate|medior)/,2],
  [/\bsenior\b/,3],[/\b(lead|principal|staff|specialist|expert)/,4],[/\b(manager|head|supervisor)/,5],[/\b(director|partner|owner|executive|chief|ceo|cto|founder|vp)/,6]];
function posRank(l){const n=norm(l);let best=null;
  for(const [re,k] of POS_WORDS)if(re.test(n))best=best===null?k:/above|beyond|over/.test(n)?Math.max(best,k)+0.5:(best+k)/2;
  if(best!==null&&/above|beyond/.test(n)&&!/(lead|principal|manager|director)/.test(n))best+=0.5;
  return best}
/** Sort key for a time band: the first number in the label in years ("under"/"less than" just below, "more than"/"+" just above). */
function timeRank(l){const n=norm(l),m=n.match(/(\d+(?:[.,]\d+)?)\s*(months?|mo\b)?/);if(!m)return null;
  let v=parseFloat(m[1].replace(',','.'));if(m[2])v/=12;
  if(/^(less than|under|fewer than|up to|below|<)/.test(n))v-=0.001;else if(/(more than|over|or more|\+|and more|above|plus)/.test(n))v+=0.001;
  return v}
const RANK={pos:posRank,exp:timeRank,ten:timeRank};
/** The answers' own labels, in a sensible order: by rank, unranked last, alphabetically. */
function orderLabels(v,labels){const k=l=>RANK[v](l);
  return [...labels].sort((a,b)=>{const x=k(a),y=k(b);return x===null&&y===null?a.localeCompare(b):x===null?1:y===null?-1:x-y})}
const PALETTE={pos:['#257de0','#f47230','#00b894','#6a4ce2','#ec4647','#f2a600','#008a17','#ee7fac'],exp:['#c6dffa','#0e2f63'],ten:['#fde0c8','#6a2a05']};
function mix(a,b,t){const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const A=p(a),B=p(b);return '#'+A.map((x,i)=>Math.round(x+(B[i]-x)*t).toString(16).padStart(2,'0')).join('')}
function coloursFor(v,n){return v==='pos'?Array.from({length:n},(_,i)=>PALETTE.pos[i%PALETTE.pos.length]):Array.from({length:n},(_,i)=>mix(PALETTE[v][0],PALETTE[v][1],n<2?1:i/(n-1)))}
/**
 * Set the categories for one export. `order` is the profile: {pos,exp,ten} ordered label lists
 * (empty = take them from the answers). Returns which variables came from the profile.
 */
function setCategories(rawByVar,order={}){
  const from={};
  for(const v of ['pos','exp','ten']){
    const seen=[...new Map(rawByVar[v].map(x=>String(x??'').trim()).filter(Boolean).map(l=>[norm(l),l])).values()];
    const prof=(order[v]||[]).map(String).filter(Boolean);
    VARS[v].cats=prof.length?prof:orderLabels(v,seen);
    VARS[v].colors=coloursFor(v,VARS[v].cats.length);
    from[v]=prof.length?'profile':'answers';
  }
  return from;
}
/** Experience bands split into an earlier and a later half of careers (lower half = earlier). */
const careerSplit=()=>Math.floor(VARS.exp.cats.length/2);
function buildData(rows,order={}){
  if(!rows.length) throw new Error('The sheet is empty.');
  const headers=rows[0].map(h=>String(h??''));
  const nh=headers.map(norm);
  const col={}, mapRows=[];
  for(const [key,label,test] of COL_RULES){
    const i=nh.findIndex(test); col[key]=i>=0?i:null;
    mapRows.push({key,label,idx:i,header:i>=0?headers[i]:null});
  }
  const used=new Set(Object.values(col).filter(i=>i!==null));
  const unused=headers.map((h,i)=>({h,i})).filter(o=>!used.has(o.i)&&o.h.trim());
  const get=(r,k)=>col[k]===null?null:r[col[k]];
  const from=setCategories(Object.fromEntries(['pos','exp','ten'].map(v=>[v,rows.slice(1).map(r=>r?get(r,v):null)])),order);
  const resp=[], issues=[];
  let rn=0;
  rows.slice(1).forEach((r,ri)=>{
    // skip completely blank rows (ignore the timestamp column when deciding)
    if(!r || !r.some((v,i)=>used.has(i)&&v!==null&&String(v).trim()!=='')) return;
    rn++;
    const id='P'+rn, o={id,sheetRow:ri+2,bg:{},core:{},extra:{},csat:{},esat:{},cm:{},issues:[]};
    for(const k of ['pos','exp','ten']){o.bg[k]=matchCat(get(r,k),k);
      if(o.bg[k]===MISSING)o.issues.push(`${VARS[k].short}: no answer`);
      else if(!VARS[k].cats.includes(o.bg[k]))o.issues.push(`${VARS[k].short}: label “${o.bg[k]}” is not in the company profile (kept as its own group, last in order)`);}
    const tok=(list,pref,total,name)=>{
      const errs=[];let sum=0;
      for(const p of list){const t=parseTok(get(r,pref+':'+p));o[pref][p]=t.v;if(t.err)errs.push(`${p} ${t.err}`);else sum+=t.v;}
      let valid=!errs.length;
      if(valid&&Math.abs(sum-total)>1e-9){valid=false;errs.push(`tokens add up to ${sum}, expected ${total}`)}
      if(!valid)o.issues.push(`${name}: ${errs.join('; ')}. Left out of ${name} token charts.`);
      return valid;
    };
    o.coreValid=tok(CORE,'core',CORE_TOTAL,'Core Aspects');
    o.extraValid=tok(EXTRA,'extra',EXTRA_TOTAL,'Extra Effort');
    for(const p of CORE){const s=parseSat(get(r,'csat:'+p));o.csat[p]=s.v;if(s.err)o.issues.push(`Q6 ${p}: ${s.err}`)}
    for(const p of EXTRA){const s=parseSat(get(r,'esat:'+p));o.esat[p]=s.v;if(s.err)o.issues.push(`Q10 ${p}: ${s.err}`)}
    for(const k of ['c5','c7','c9','c11']){const v=get(r,k);o.cm[k]=v===null||String(v).trim()===''?null:String(v)}
    resp.push(o);
  });
  return {resp,mapRows,unused,headers,from};
}
// ---------- Stats ----------
function ranks(a){const idx=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=[];for(let i=0;i<idx.length;){let j=i;while(j+1<idx.length&&idx[j+1][0]===idx[i][0])j++;const avg=(i+j)/2+1;for(let k=i;k<=j;k++)r[idx[k][1]]=avg;i=j+1}return r}
function pearson(x,y){const n=x.length;if(n<3)return NaN;const mx=mean(x),my=mean(y);let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){sxy+=(x[i]-mx)*(y[i]-my);sxx+=(x[i]-mx)**2;syy+=(y[i]-my)**2}return sxx&&syy?sxy/Math.sqrt(sxx*syy):NaN}
const spearman=(x,y)=>pearson(ranks(x),ranks(y));
// permutation test for Spearman's rho: share of random pairings with |rho| at least as large
function spearmanTest(x,y,N=2000){
  const rx=ranks(x),ry=ranks(y),rho=pearson(rx,ry);
  if(!Number.isFinite(rho))return{rho,p:NaN};
  const rnd=mulberry32(4242),Y=[...ry];let ge=0;
  for(let t=0;t<N;t++){for(let i=Y.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[Y[i],Y[j]]=[Y[j],Y[i]]}if(Math.abs(pearson(rx,Y))>=Math.abs(rho)-1e-12)ge++}
  return{rho,p:(ge+1)/(N+1)};
}
// standard normal two-sided p-value
function normP(z){const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2);const q=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return 2*q}
function propP(k1,n1,k2,n2){if(!n1||!n2)return NaN;const p=(k1+k2)/(n1+n2),se=Math.sqrt(p*(1-p)*(1/n1+1/n2));return se?normP((k1/n1-k2/n2)/se):1}
function meanP(a,b){if(a.length<2||b.length<2)return NaN;const se=Math.sqrt(sd(a)**2/a.length+sd(b)**2/b.length);return se?normP((mean(a)-mean(b))/se):1}
function roundMetrics(resp){
  const st=pillarStats(resp);st.forEach(x=>{x.tier=keepTier(x.sat,x.dis,x.nAns);x.op=x.sat+x.dis});
  const ans=resp.flatMap(r=>[...CORE.map(p=>r.csat[p]),...EXTRA.map(p=>r.esat[p])]).filter(x=>SAT.includes(x));
  const sc=resp.map(satScore).filter(Boolean).map(s=>s.v),risk=resp.map(riskOf);
  const EXc=VARS.exp.cats,ix=r=>EXc.indexOf(r.bg.exp),disSh=(L,f)=>{const a=L.map(f).filter(x=>SAT.includes(x));return a.length?a.filter(isDis).length/a.length:NaN};
  const k=careerSplit(),yng=resp.filter(r=>ix(r)>=0&&ix(r)<k),old=resp.filter(r=>ix(r)>=k);
  const gap=f=>({y:disSh(yng,f),o:disSh(old,f)});
  return {payGap:gap(r=>r.csat.Pay),monGap:gap(r=>r.esat.Money),n:resp.length,st,pos:ans.filter(isSat).length,neg:ans.filter(isDis).length,nAns:ans.length,sc,
    happy:resp.filter(r=>(satScore(r)?.v??0)>=36).length,
    flag:risk.filter(x=>x.tier<=1).length,sec:resp.filter((r,i)=>{const x=risk[i];return !x.dis.length&&x.top1.length&&x.top1.every(p=>isSat(r.csat[p]))}).length};
}
// Knowledge at stake: an estimate combining experience (40%), tenure (35%) and position (25%).
// Shown only as a band, so the three background answers are never displayed next to an ID.
const KNOW_W={exp:40,ten:40,pos:40}; // max points per category; total 0-120
const KNOW_BANDS=[[96,'Very high','#0e2f63','#fff'],[66,'High','#1757ac','#fff'],[36,'Medium','#84b9f3','#191919'],[0,'Low','#dbe9fb','#191919']];
function knowledge(r){
  let sc=0;for(const v in KNOW_W){const c=VARS[v].cats,i=c.indexOf(r.bg[v]);if(i<0)return{score:null,band:'Unknown'};sc+=c.length>1?KNOW_W[v]*i/(c.length-1):0}
  sc=Math.round(sc);return{score:sc,band:KNOW_BANDS.find(b=>sc>=b[0])[1]};
}
// Weighted satisfaction: tokens (weight) x satisfaction (Very dissatisfied 1 ... Very satisfied 5), summed over the 3 core pillars.
// Range 10-50, 30 = neutral. Pillars answered "Not sure" or blank are left out and the rest rescaled to 10 tokens (marked *).
function satScore(r){
  if(!r.coreValid)return null;let num=0,w=0;
  for(const p of CORE){const i=SAT.indexOf(r.csat[p]);if(i>=0){num+=r.core[p]*(i+1);w+=r.core[p]}}
  return w?{v:num/w*CORE_TOTAL,partial:w<CORE_TOTAL}:null;
}
// ---------- Retention risk ----------
const RISK=[
  {k:'High',col:'#c0392b',ink:'#fff',def:'Dissatisfied with both of their two most valued core pillars, or with all three.'},
  {k:'Elevated',col:'#f47230',ink:'#fff',def:'Dissatisfied with their most valued core pillar, or with two core pillars.'},
  {k:'Watch',col:'#f2a600',ink:'#191919',def:'Not High or Elevated, but lukewarm overall: a weighted satisfaction score of 35 or lower (30 = neutral).'},
  {k:'No flag',col:'#cfcfcf',ink:'#191919',def:'Not dissatisfied with their most valued pillar, and a weighted satisfaction score above 35.'}];
function riskOf(r){
  const tok=p=>r.coreValid?r.core[p]:1; // invalid tokens: priorities unknown, pillars treated as equal
  const s=CORE.map(tok).sort((a,b)=>b-a);
  const top1=CORE.filter(p=>tok(p)===s[0]&&tok(p)>0), top2=CORE.filter(p=>tok(p)>=s[1]&&tok(p)>0);
  const dis=CORE.filter(p=>isDis(r.csat[p]));
  let tier=3;
  if(dis.filter(p=>top2.includes(p)).length>=2||dis.length===CORE.length)tier=0;
  else if(dis.some(p=>top1.includes(p))||dis.length>=2)tier=1;
  else if((satScore(r)?.v??99)<=WATCH_MAX)tier=2;
  const unmet=r.coreValid?dis.reduce((a,p)=>a+r.core[p],0):NaN;
  const eDis=r.extraValid?EXTRA.filter(p=>isDis(r.esat[p])&&r.extra[p]>=EXTRA_TOTAL/EXTRA.length):[];
  return {tier,dis,top1,unmet,eDis};
}
function riskReason(r,x){
  const j=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const neu=CORE.filter(p=>r.csat[p]==='Neither satisfied nor dissatisfied'),topNeu=x.top1.filter(p=>neu.includes(p));
  if(x.tier===0)return `Dissatisfied with ${j(x.dis)}, which covers their top two pillars.`;
  if(x.tier===1)return x.dis.some(p=>x.top1.includes(p))?`Dissatisfied with ${j(x.dis)}, including their most valued pillar (${j(x.dis.filter(p=>x.top1.includes(p)))}).`:`Dissatisfied with two pillars: ${j(x.dis)}.`;
  const sc=satScore(r),sct=sc?`score ${Math.round(sc.v)}`:'no score';
  if(x.tier===2)return `Lukewarm overall (${sct}, 35 or lower)`+(x.dis.length?`; dissatisfied with ${j(x.dis)}, a pillar they value less.`:topNeu.length?`; undecided (“Neither”) about ${j(topNeu)}, their most valued pillar.`:neu.length?`; neutral about ${j(neu)}.`:'.');
  if(sc&&(x.dis.length||topNeu.length))return `Happy enough overall (${sct}, above 35)`+(x.dis.length?`, though dissatisfied with ${j(x.dis)}, a pillar they value less.`:`, though undecided (“Neither”) about ${j(topNeu)}, their most valued pillar.`);
  return neu.length?`Not dissatisfied with anything and satisfied with their most valued pillar; neutral about ${j(neu)}.`:'Not dissatisfied with anything.';
}
const SAT_BANDS=[
  {k:'Very satisfied',lo:42,hi:51,range:'42–50',fill:'rgba(0,138,23,0.13)',ink:'#0b5d1e',mean:'On balance more than mostly satisfied with what matters to them.'},
  {k:'Satisfied',lo:36,hi:42,range:'36–41',fill:'rgba(0,138,23,0.05)',ink:'#2e7d32',mean:'On balance satisfied with what matters to them.'},
  {k:'Passive',lo:30,hi:36,range:'30–35',fill:'rgba(242,166,0,0.10)',ink:'#7a5200',mean:'Close to neutral: neither clearly satisfied nor dissatisfied.'},
  {k:'Dissatisfied',lo:20,hi:30,range:'20–29',fill:'rgba(244,114,48,0.12)',ink:'#a9480f',mean:'On balance dissatisfied with what matters to them.'},
  {k:'Very dissatisfied',lo:9,hi:20,range:'10–19',fill:'rgba(192,57,43,0.16)',ink:'#a12a2a',mean:'On balance worse than somewhat dissatisfied with what matters to them.'}];
const bandOf=v=>SAT_BANDS.find(b=>v>=b.lo)||SAT_BANDS[SAT_BANDS.length-1];
const WATCH_MAX=35; // Watch: weighted satisfaction at or below this (and not High/Elevated)
const FEW_OPIN=15;
const TIERS=[{k:'Strength',tag:'clear',col:'#008a17'},{k:'Mixed',tag:'possible',col:'#d99a00'},{k:'Problem',tag:'problem',col:'#c0392b'}];
// tier from satisfied vs dissatisfied, neutral left out; dissatisfied weigh more (4:1 for a strength)
function keepTier(sat,dis,nAns){const o=sat+dis;if(!o)return -1;const r=dis?sat/dis:Infinity;
  return r<2||(nAns&&dis/nAns>=0.25)?2:r>=4?0:1}
const ratioTxt=(sat,dis)=>dis?`${(sat/dis).toFixed(1)} : 1`:'no one dissatisfied';
// ---------- Findings & statistics ----------
function binom(n,k){let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r}
function signP(k,n){if(!n)return NaN;let s=0;for(let i=0;i<=Math.min(k,n-k);i++)s+=binom(n,i);return Math.min(1,2*s/2**n)}
function wilson(k,n,z=1.96){if(!n)return[NaN,NaN];const p=k/n,d=1+z*z/n,c=p+z*z/(2*n),m=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));return[Math.max(0,(c-m)/d),Math.min(1,(c+m)/d)]}
const isSat=v=>v==='Mostly satisfied'||v==='Very satisfied', isDis=v=>v==='Somewhat dissatisfied'||v==='Very dissatisfied';
const pct=x=>Number.isFinite(x)?Math.round(x*100)+'%':'–';
const fmtP=p=>!Number.isFinite(p)?'–':p<0.001?'<0.001':p.toFixed(3);
const PILLARS=[...CORE.map(p=>({q:'core',tk:'core',sk:'csat',p,total:CORE_TOTAL,k:CORE.length,lab:p,qlab:'Core Aspects'})),
  ...EXTRA.map(p=>({q:'extra',tk:'extra',sk:'esat',p,total:EXTRA_TOTAL,k:EXTRA.length,lab:p,qlab:'Extra Effort reward'}))];
function pillarStats(list){
  return PILLARS.map(s=>{
    const L=list.filter(r=>s.q==='core'?r.coreValid:r.extraValid),v=L.map(r=>r[s.tk][s.p]);
    const names=s.q==='core'?CORE:EXTRA;
    const top=L.filter(r=>r[s.tk][s.p]===Math.max(...names.map(n=>r[s.tk][n]))).length;
    const ans=list.map(r=>r[s.sk][s.p]).filter(x=>SAT.includes(x));
    const sat=ans.filter(isSat).length,dis=ans.filter(isDis).length,na=list.filter(r=>r[s.sk][s.p]===NA).length;
    return {...s,n:v.length,mean:mean(v),med:median(v),sd:sd(v),min:Math.min(...v),max:Math.max(...v),top,nAns:ans.length,sat,dis,na,ci:wilson(sat,ans.length),satShare:ans.length?sat/ans.length:NaN};
  });
}
function kwH(vals,labs){
  const R=ranks(vals),N=vals.length,g={};
  labs.forEach((l,i)=>{(g[l]=g[l]||{s:0,n:0}).s+=R[i];g[l].n++});
  return 12/(N*(N+1))*Object.values(g).reduce((a,x)=>a+x.s*x.s/x.n,0)-3*(N+1);
}
function kwPerm(vals,labs,N=2000){
  const obs=kwH(vals,labs),rnd=mulberry32(777),L=[...labs];let ge=0;
  for(let t=0;t<N;t++){for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]]}if(kwH(vals,L)>=obs-1e-12)ge++}
  return (ge+1)/(N+1);
}
function kwFor(list,v,valFn){
  const L=list.filter(r=>valFn(r)!==null&&r.bg[v]!==MISSING);
  const counts={};L.forEach(r=>counts[r.bg[v]]=(counts[r.bg[v]]||0)+1);
  const keep=Object.keys(counts).filter(c=>counts[c]>=WARN_N);
  if(keep.length<2)return{p:NaN,keep,counts};
  const M=L.filter(r=>keep.includes(r.bg[v]));
  return {p:kwPerm(M.map(valFn),M.map(r=>r.bg[v])),keep,counts,n:M.length};
}
// ---------- Points lost: the room to improve ----------
// Per pillar: kept = tokens × level (Very dissatisfied 1 … Very satisfied 5), lost = tokens × (5 − level), so kept + lost =
// tokens × 5. A person's core points lost add up to exactly 50 − their weighted satisfaction score. "Not sure", blank
// answers and invalid token splits give no points. Neutral loses 2 per token: it is room to improve, not a complaint.
function lostOf(r){
  const o={};
  for(const s of PILLARS){const i=SAT.indexOf(r[s.sk][s.p]),ok=s.q==='core'?r.coreValid:r.extraValid;
    o[s.p]=ok&&i>=0?{kept:r[s.tk][s.p]*(i+1),lost:r[s.tk][s.p]*(4-i)}:null}
  return o;
}
/** Per pillar: total kept and lost, and per person on a 10-token scale (reward tokens × 10/12), so pillars compare. */
function lostStats(list){
  const L=list.map(lostOf);
  return PILLARS.map(s=>{const a=L.map(o=>o[s.p]).filter(Boolean),f=CORE_TOTAL/s.total,kept=a.reduce((t,x)=>t+x.kept,0),lost=a.reduce((t,x)=>t+x.lost,0);
    return {...s,n:a.length,kept,lost,keptPer:a.length?kept*f/a.length:NaN,lostPer:a.length?lost*f/a.length:NaN,ratio:lost?kept/lost:Infinity}});
}
/** The people who have been with the company longest: the top time-at-company band anyone answered, widened one band
 *  at a time until it holds at least WARN_N people, so a group is never reported on with fewer than 3. */
function longestServing(list){
  const cats=[];let g=[];
  for(const c of [...VARS.ten.cats].reverse()){const L=list.filter(r=>r.bg.ten===c);if(!L.length&&!cats.length)continue;cats.unshift(c);g=g.concat(L);if(g.length>=WARN_N)break}
  return {cats,list:g,rest:list.filter(r=>!g.includes(r))};
}

export { CORE, EXTRA, CORE_TOTAL, EXTRA_TOTAL, SAT, NA, SAT_SHORT, SAT_COL, SAT_INK, MISSING, VARS, PILLAR_COL, CL_SYMBOLS, WARN_N, SMALL_N, norm, fmt, mean, sd, median, mulberry32, COL_RULES, matchCat, parseTok, parseSat, posRank, timeRank, orderLabels, setCategories, careerSplit, buildData, ranks, pearson, spearman, spearmanTest, normP, propP, meanP, roundMetrics, KNOW_W, KNOW_BANDS, knowledge, satScore, RISK, riskOf, riskReason, SAT_BANDS, bandOf, WATCH_MAX, FEW_OPIN, TIERS, keepTier, ratioTxt, binom, signP, wilson, isSat, isDis, pct, fmtP, PILLARS, pillarStats, kwH, kwPerm, kwFor, lostOf, lostStats, longestServing };
