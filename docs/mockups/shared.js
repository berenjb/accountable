// Sample data and behavior shared by the three mockups, so they all show the same figures.
// "Now" is fixed so the screenshots can be repeated.
const AC = (() => {
  const NOW = new Date(2026, 11, 24, 9, 40), TODAY = '2026-12-24';
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const STAGES = {
    New:{color:'#FFC145',tint:'#FFF4DE',on:'#073B4C',prob:10},
    Qualified:{color:'#118AB2',tint:'#D4EAF1',on:'#fff',prob:25},
    Proposal:{color:'#F78C6B',tint:'#FEEAE4',on:'#073B4C',prob:50},
    Negotiation:{color:'#C63B5C',tint:'#FCDEE5',on:'#fff',prob:75},
    Won:{color:'#06D6A0',tint:'#D2F8EE',on:'#073B4C',prob:100},
    Lost:{color:'#7F979F',tint:'#E1E8EA',on:'#073B4C',prob:0},
  };
  const OPEN = ['New','Qualified','Proposal','Negotiation'];
  let deals = [
    ['New','Harrowgate annual plan','Harrowgate Foods','Priya Nair',42000,'2027-02-12'],
    ['New','Osterly fleet rollout','Osterly Freight','Tom Achterberg',68000,'2027-02-26'],
    ['New','Dunmere annual plan','Dunmere Dairy','Hanna Voss',31000,'2026-12-18'],
    ['New','Ardent Row portfolio plan','Ardent Row Properties','Nadia Rahman',54000,'2027-03-05'],
    ['New','Wexcombe onboarding','Wexcombe Schools Trust','Grace Oduya',18500,'2027-01-29'],
    ['New','Quillfeather subscription','Quillfeather Books','Ben Sorrell',12400,'2027-02-05'],
    ['New','Fenwick starter plan','Fenwick Tile Works','Luis Ferrante',9600,'2027-01-22'],
    ['Qualified','Stonebeck annual plan','Stonebeck Engineering','Ingrid Solheim',83000,'2027-02-10'],
    ['Qualified','Larkspur renewal','Larkspur Credit Union','Elena Petrova',38000,'2026-12-21'],
    ['Qualified','Verrin three-site plan','Verrin Packaging','Yusuf Demir',61000,'2027-02-19',35],
    ['Qualified','Juniper Lane expansion','Juniper Lane Clinics','Marcus Bell',47500,'2027-01-28'],
    ['Qualified','Marlowe Hart onboarding','Marlowe Hart Legal','Callum Reyes',22000,'2027-01-15'],
    ['Qualified','Calder Vale upgrade','Calder Vale Printing','Owen Pryce',14800,'2027-01-20'],
    ['Proposal','Brackenfield group plan','Brackenfield Hotels','Sofia Lindqvist',96000,'2027-01-22'],
    ['Proposal','Northwind route planning','Northwind Logistics','Dana Reyes',74000,'2027-01-30'],
    ['Proposal','Pellworth onboarding','Pellworth Dental Group','Amara Cole',26500,'2026-12-15'],
    ['Proposal','Halloway annual plan','Halloway Instruments','Daniel Okafor',52000,'2027-01-12'],
    ['Proposal','Tamsin & Reed subscription','Tamsin & Reed Architects','Jonah Reed',19800,'2027-01-08'],
    ['Negotiation','Northwind renewal','Northwind Logistics','Dana Reyes',118000,'2026-12-30'],
    ['Negotiation','Harrowgate second site','Harrowgate Foods','Priya Nair',57500,'2027-01-14',80],
    ['Negotiation','Osterly dispatch module','Osterly Freight','Tom Achterberg',45000,'2027-01-06'],
    ['Negotiation','Stonebeck onboarding','Stonebeck Engineering','Ingrid Solheim',28000,'2026-12-31'],
    ['Won','Brackenfield pilot','Brackenfield Hotels','Sofia Lindqvist',72000,'2026-12-22'],
    ['Won','Juniper Lane annual plan','Juniper Lane Clinics','Marcus Bell',48000,'2026-12-17'],
    ['Won','Halloway onboarding','Halloway Instruments','Daniel Okafor',36500,'2026-12-10'],
    ['Won','Larkspur training','Larkspur Credit Union','Elena Petrova',27500,'2026-12-03'],
    ['Won','Verrin annual plan','Verrin Packaging','Yusuf Demir',64000,'2026-11-26'],
    ['Lost','Quillfeather archive','Quillfeather Books','Ben Sorrell',33000,'2026-12-16'],
    ['Lost','Fenwick multi-site plan','Fenwick Tile Works','Luis Ferrante',21000,'2026-12-04'],
    ['Lost','Ardent Row renewal','Ardent Row Properties','Nadia Rahman',58000,'2026-11-30'],
  ].map(([stage,name,org,contact,value,close,prob],id)=>({id,stage,name,org,contact,value,close,prob:prob??STAGES[stage].prob}));
  const customers = new Set(['Sofia Lindqvist','Marcus Bell','Daniel Okafor','Elena Petrova','Yusuf Demir','Dana Reyes']);
  // Won deals too old for the board, as [value, count] for each month of 2026
  const OLDER = [[86,3],[124,3],[142,4],[98,3],[176,5],[158,4],[121,3],[149,4],[205,5],[187,5],[168,5],[0,0]];
  const followups = [
    ['2026-12-18','Chase the signed order form','Pellworth onboarding'],
    ['2026-12-21','Ask about the new renewal date','Larkspur renewal'],
    ['2026-12-23','Send the security questionnaire','Halloway annual plan'],
    ['2026-12-24','Call back about the contract terms','Northwind renewal'],
    ['2026-12-24','Send possible onboarding dates','Grace Oduya'],
    ['2026-12-28','Walk through the proposal','Brackenfield group plan'],
    ['2026-12-29','Confirm the number of seats','Osterly dispatch module'],
    ['2026-12-30','Check that legal has signed','Stonebeck onboarding'],
    ['2026-12-30','Share two customer references','Ingrid Solheim'],
    ['2026-12-31','Book a demo for January','Nadia Rahman'],
  ].map(([due,text,on],id)=>({id,due,text,on,done:false}));
  const activity = [
    ['call','2026-12-24T09:12','Call with','Dana Reyes','Happy with the renewal price. Legal is reading the terms.'],
    ['email','2026-12-24T08:47','Email on','Osterly dispatch module','Sent the new quote with the volume discount.'],
    ['stage','2026-12-23T16:30','','Northwind renewal','Moved from Proposal to Negotiation'],
    ['note','2026-12-23T14:05','Note on','Stonebeck annual plan','Budget is approved for the first quarter.'],
    ['call','2026-12-23T11:20','Call with','Marcus Bell','Wants to add two more clinics in the spring.'],
    ['stage','2026-12-23T09:55','','Halloway annual plan','Moved from Qualified to Proposal'],
    ['customer','2026-12-22T15:40','','Sofia Lindqvist','Became a customer when Brackenfield pilot was won'],
    ['stage','2026-12-22T15:40','','Brackenfield pilot','Moved from Negotiation to Won'],
    ['email','2026-12-22T10:15','Email to','Elena Petrova','Asked who signs off the renewal this year.'],
    ['note','2026-12-21T16:50','Note on','Verrin three-site plan','All three sites want to start on the same day.'],
  ].map(([kind,at,lead,on,text])=>({kind,at:new Date(at),lead,on,text}));

  const sum = (a,f)=>a.reduce((t,x)=>t+f(x),0);
  const usd = n=>'$'+Math.round(n).toLocaleString('en-US');
  const short = n=>n>=1e6?'$'+(n/1e6).toFixed(1)+'M':n>=1e3?'$'+Math.round(n/1e3)+'K':'$'+Math.round(n);
  const date = s=>{const [y,m,d]=s.split('-');return `${MONTHS[m-1]} ${+d}, ${y}`};
  const esc = s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const plural = (n,w)=>`${n} ${w}${n===1?'':'s'}`;
  const ago = t=>{const m=Math.max(0,Math.round((NOW-t)/6e4)),h=Math.floor(m/60),d=Math.floor(h/24);
    return m<1?'Just now':m<60?plural(m,'minute')+' ago':h<24?plural(h,'hour')+' ago':plural(d,'day')+' ago'};
  const isLate = d=>OPEN.includes(d.stage)&&d.close<TODAY;

  function totals(list){return{count:list.length,value:sum(list,d=>d.value),expected:sum(list,d=>d.value*d.prob/100)}}
  function calc(){
    const months = OLDER.map(([v,c],i)=>{
      const won = deals.filter(d=>d.stage==='Won'&&+d.close.slice(5,7)===i+1&&d.close.startsWith('2026'));
      return {name:MONTHS[i],value:v*1000+sum(won,d=>d.value),count:c+won.length};
    });
    const wonAll = {value:sum(months,m=>m.value),count:sum(months,m=>m.count)};
    const funnel = [...OPEN,'Won'].map((stage,i)=>{
      const t = totals(deals.filter(d=>OPEN.indexOf(d.stage)>=i));
      return {stage,value:t.value+wonAll.value,count:t.count+wonAll.count};
    });
    const live = followups.filter(f=>!f.done);
    return {months,funnel,open:totals(deals.filter(d=>OPEN.includes(d.stage))),
      stages:Object.keys(STAGES).map(name=>{const cards=deals.filter(d=>d.stage===name);return{name,...STAGES[name],cards,...totals(cards)}}),
      now:months[11],diff:months[11].value-months[10].value,
      due:{overdue:live.filter(f=>f.due<TODAY),today:live.filter(f=>f.due===TODAY),next:live.filter(f=>f.due>TODAY)}};
  }

  const P = {
    dash:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    org:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/>',
    people:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M18 15a7 7 0 0 1 4 6"/>',
    deal:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    board:'<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="11" rx="1"/><rect x="17" y="3" width="4" height="15" rx="1"/>',
    alert:'<circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 16.5h.01"/>',clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    note:'<path d="M5 3h14a1 1 0 0 1 1 1v11l-6 6H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 21v-6h6M8 8h8M8 12h5"/>',
    call:'<path d="M21 16.5v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.500 5.200 2 2 0 0 1 4.500 3h3a1 1 0 0 1 1 .8l.8 3.400a1 1 0 0 1-.3 1L7.500 9.700a14 14 0 0 0 6.800 6.800l1.500-1.500a1 1 0 0 1 1-.3l3.400.8a1 1 0 0 1 .8 1z"/>',
    email:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 7L22 7"/>',
    stage:'<path d="M4 12h15M13 6l6 6-6 6"/>',customer:'<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 11-5.700M15 19l2 2 4-4"/>',
  };
  const icon = n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const nav = view=>[['Dashboard','dash','#dashboard'],['Organizations','org'],['Contacts','people'],['Deals','deal'],['Pipeline','board','#pipeline']]
    .map(([t,i,h])=>`<a ${h?`href="${h}"`:'href="#" data-inert title="Not part of this mockup"'} ${t.toLowerCase()===view?'aria-current="page"':''}>${icon(i)}<span>${t}</span></a>`).join('');
  const late = d=>isLate(d)?`<span class="mark late">${icon('alert')}Late</span>`:'';
  const link = t=>`<a href="#" data-inert>${esc(t)}</a>`;
  const task = (f,g)=>`<li class="task"><input type="checkbox" data-done="${f.id}" aria-label="Mark done: ${esc(f.text)}"><span class="what">${esc(f.text)}</span><span class="on">${link(f.on)}</span><span class="when num small muted">${date(f.due)}</span></li>`;
  const groupHead = {overdue:n=>`<span class="mark overdue">${icon('alert')}Overdue</span> <span class="num small muted">${n}</span>`,
    today:n=>`<span class="mark today">${icon('clock')}Today</span> <span class="num small muted">${n}</span>`,
    next:n=>`<span class="mark">Next 7 days</span> <span class="num small muted">${n}</span>`};
  const groups = c=>['overdue','today','next'].map(g=>`<section class="group"><h3>${groupHead[g](c.due[g].length)}</h3><ul>${c.due[g].map(f=>task(f,g)).join('')||'<li class="muted">Nothing here.</li>'}</ul></section>`).join('');
  const feed = ()=>activity.slice(0,10).map(a=>`<li class="act"><span class="ico ${a.kind}">${icon(a.kind)}</span><div><p>${a.lead?a.lead+' ':''}${link(a.on)}</p><p class="muted">${esc(a.text)}</p></div><time class="small muted" title="${date(a.at.toLocaleDateString('en-CA'))}, ${a.at.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}">${ago(a.at)}</time></li>`).join('');
  const cardAttrs = d=>`class="card" data-card="${d.id}" draggable="true" tabindex="0" aria-label="${esc(d.name)}, ${d.stage}, ${usd(d.value)}. Use the arrow keys to move."`;

  // Charts. Both use the same month bands, so they line up when stacked.
  const L = 46, band = w=>(w-L)/12;
  // Narrow charts label every other month, ending on the current one
  const monthLabel = (m,i,w,h)=>band(w)<28&&i%2===0?'':`<text x="${L+band(w)*(i+.5)}" y="${h-4}" text-anchor="middle"${i===11?' class="k"':''}>${m.name}</text>`;
  const hit = (m,i,w,h,main,inner)=>`<g class="hit" data-tip="${esc(main)}" data-sub="${m.name} 2026${i===11?' so far':''}"><rect x="${L+band(w)*i}" y="0" width="${band(w)}" height="${h}" fill="transparent"/>${inner}</g>`;
  const charts = {
    line(el,c){
      const w=el.clientWidth,h=+el.dataset.h,ax=el.dataset.noaxis!==undefined,b=h-(ax?6:24),top=26,max=Math.max(...c.months.map(m=>m.value))*1.05;
      const x=i=>L+band(w)*(i+.5),y=v=>b-(v/max)*(b-top),pt=c.months.map((m,i)=>`${x(i)},${y(m.value)}`);
      let grid='';for(let v=0;v<=max;v+=1e5)grid+=`<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="#E4EBED"/><text class="n" x="${L-8}" y="${y(v)+4}" text-anchor="end">${v?short(v):'$0'}</text>`;
      return `<svg width="${w}" height="${h}" role="img" aria-label="Revenue won each month: ${c.months.map(m=>m.name+' '+usd(m.value)).join(', ')} so far">${grid}
        <polygon points="${x(0)},${b} ${pt.join(' ')} ${x(11)},${b}" fill="#06D6A0" opacity=".1"/>
        <polyline points="${pt.slice(0,11).join(' ')}" fill="none" stroke="#047E5E" stroke-width="2" stroke-linejoin="round"/>
        <polyline points="${pt.slice(10).join(' ')}" fill="none" stroke="#047E5E" stroke-width="2" stroke-dasharray="4 4"/>
        <circle cx="${x(11)}" cy="${y(c.now.value)}" r="5" fill="#fff" stroke="#047E5E" stroke-width="2"/>
        <text class="k" x="${w}" y="${y(c.now.value)-(c.diff<0?-24:12)}" text-anchor="end"><tspan style="font-family:var(--mono)">${short(c.now.value)}</tspan> so far</text>
        ${c.months.map((m,i)=>(ax?'':monthLabel(m,i,w,h))+hit(m,i,w,h,usd(m.value)+' won',`<g class="on"><line x1="${x(i)}" x2="${x(i)}" y1="${top}" y2="${b}" stroke="#7F979F"/><circle cx="${x(i)}" cy="${y(m.value)}" r="5" fill="#047E5E" stroke="#fff" stroke-width="2"/></g>`)).join('')}</svg>`;
    },
    bar(el,c){
      const w=el.clientWidth,h=+el.dataset.h,b=h-24,top=10,max=Math.max(...c.months.map(m=>m.count)),bw=band(w)-2,y=v=>b-(v/max)*(b-top);
      let grid='';for(let v=0;v<=max;v+=2)grid+=`<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="#E4EBED"/><text class="n" x="${L-8}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
      return `<svg width="${w}" height="${h}" role="img" aria-label="Deals won each month: ${c.months.map(m=>m.name+' '+m.count).join(', ')} so far">${grid}
        ${c.months.map((m,i)=>{const x=L+band(w)*i+1,t=y(m.count);return monthLabel(m,i,w,h)+hit(m,i,w,h,plural(m.count,'deal')+' won',m.count?`<path d="M${x},${b}V${t+4}q0,-4 4,-4H${x+bw-4}q4,0 4,4V${b}z" fill="#06D6A0"/>`:'')}).join('')}</svg>`;
    },
    // Centered funnel, reading down
    funnel(el,c){
      const w=el.clientWidth,h=+el.dataset.h,gap=14,rh=(h-gap*4)/5,l=88,r=78,mid=l+(w-l-r)/2,sw=v=>(w-l-r)*v/c.funnel[0].value;
      return `<svg width="${w}" height="${h}" role="img" aria-label="${c.funnel.map(f=>`${f.stage} ${short(f.value)}`).join(', ')}">${c.funnel.map((f,i)=>{
        const y=i*(rh+gap),a=sw(f.value),n=c.funnel[i+1],z=n&&sw(n.value);
        return `${n?`<polygon points="${mid-a/2+3},${y+rh} ${mid+a/2-3},${y+rh} ${mid+z/2-3},${y+rh+gap} ${mid-z/2+3},${y+rh+gap}" fill="${STAGES[f.stage].tint}"/>`:''}
        <g data-tip="${usd(f.value)}" data-sub="${f.stage}: ${plural(f.count,'deal')}"><rect x="0" y="${y}" width="${w}" height="${rh}" fill="transparent"/><rect x="${mid-a/2}" y="${y}" width="${a}" height="${rh}" rx="6" fill="${STAGES[f.stage].color}"/>
        <text class="k" x="0" y="${y+rh/2+4}">${f.stage}</text><text class="n k" x="${w}" y="${y+rh/2-2}" text-anchor="end" style="font-size:14px">${short(f.value)}</text><text x="${w}" y="${y+rh/2+14}" text-anchor="end">${plural(f.count,'deal')}</text></g>`}).join('')}</svg>`;
    },
    // Wide funnel, reading left to right
    flow(el,c){
      const w=el.clientWidth,h=+el.dataset.h,top=76,gap=56,bw=(w-gap*4)/5,H=h-top,mid=top+H/2,sh=v=>H*v/c.funnel[0].value;
      return `<svg width="${w}" height="${h}" role="img" aria-label="${c.funnel.map(f=>`${f.stage} ${short(f.value)}`).join(', ')}">${c.funnel.map((f,i)=>{
        const x=i*(bw+gap),a=sh(f.value),n=c.funnel[i+1],z=n&&sh(n.value);
        return `${n?`<polygon points="${x+bw-8},${mid-a/2} ${x+bw+gap+8},${mid-z/2} ${x+bw+gap+8},${mid+z/2} ${x+bw-8},${mid+a/2}" fill="${STAGES[f.stage].tint}"/>`:''}
        <g data-tip="${usd(f.value)}" data-sub="${f.stage}: ${plural(f.count,'deal')}"><text class="k" x="${x}" y="14" style="font-size:14px">${f.stage}</text><text class="n k" x="${x}" y="46" style="font-size:28px;font-weight:500">${short(f.value)}</text><text x="${x+bw}" y="46" text-anchor="end">${plural(f.count,'deal')}</text>
        <rect x="${x}" y="${mid-a/2}" width="${bw}" height="${a}" rx="10" fill="${STAGES[f.stage].color}"/></g>`}).join('')}</svg>`;
    },
  };
  function draw(){const c=calc();document.querySelectorAll('[data-chart]').forEach(el=>{el.innerHTML='';el.innerHTML=charts[el.dataset.chart](el,c)})}

  function move(id,stage,beforeId){
    const d=deals.find(x=>x.id===id),from=d.stage;
    if(id===beforeId)return;
    deals=deals.filter(x=>x!==d);
    const at=beforeId==null?-1:deals.findIndex(x=>x.id===beforeId);
    at<0?deals.push(d):deals.splice(at,0,d);
    if(from===stage)return;
    d.stage=stage;d.prob=STAGES[stage].prob;
    if(!OPEN.includes(stage))d.close=TODAY;
    activity.unshift({kind:'stage',at:NOW,lead:'',on:d.name,text:`Moved from ${from} to ${stage}`});
    if(stage==='Won'&&!customers.has(d.contact)){customers.add(d.contact);activity.unshift({kind:'customer',at:NOW,lead:'',on:d.contact,text:`Became a customer when ${d.name} was won`})}
  }

  function start(templates){
    const app=document.getElementById('app'),tip=Object.assign(document.createElement('div'),{id:'tip'}),live=Object.assign(document.createElement('div'),{className:'sr'});
    live.setAttribute('aria-live','polite');document.body.append(tip,live);
    const view=()=>location.hash==='#pipeline'?'pipeline':'dashboard';
    function render(){
      const v=view(),pos={};app.querySelectorAll('[data-list]').forEach(l=>pos[l.dataset.list]=l.scrollTop);
      document.body.dataset.view=v;document.title=(v==='pipeline'?'Pipeline':'Dashboard')+' - Accountable';
      app.innerHTML=templates.shell(v,templates[v](calc()));draw();
      app.querySelectorAll('[data-list]').forEach(l=>l.scrollTop=pos[l.dataset.list]||0);tip.style.display='none';
    }
    addEventListener('hashchange',()=>{render();scrollTo(0,0)});addEventListener('resize',draw);
    app.addEventListener('click',e=>{if(e.target.closest('[data-inert]'))e.preventDefault()});
    app.addEventListener('change',e=>{const id=e.target.dataset.done;if(id!==undefined){followups[id].done=true;live.textContent='Marked done';render()}});
    app.addEventListener('mousemove',e=>{const t=e.target.closest('[data-tip]');if(!t){tip.style.display='none';return}
      tip.innerHTML=`<b></b><span></span>`;tip.firstChild.textContent=t.dataset.tip;tip.lastChild.textContent=t.dataset.sub;
      tip.style.display='block';tip.style.left=Math.min(e.clientX+14,innerWidth-tip.offsetWidth-8)+'px';tip.style.top=Math.max(8,e.clientY-tip.offsetHeight-12)+'px'});
    let held=null,list=null,before=null;const slot=Object.assign(document.createElement('div'),{className:'drop'});
    app.addEventListener('dragstart',e=>{const c=e.target.closest('[data-card]');if(!c)return;held=+c.dataset.card;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',held);setTimeout(()=>c.classList.add('dragging'))});
    app.addEventListener('dragover',e=>{const col=e.target.closest('[data-col]');if(held===null||!col)return;e.preventDefault();
      list=col.querySelector('[data-list]');const next=[...list.querySelectorAll('[data-card]')].filter(c=>+c.dataset.card!==held).find(c=>{const r=c.getBoundingClientRect();return e.clientY<r.top+r.height/2});
      before=next?+next.dataset.card:null;if(slot.parentNode!==list||slot.nextSibling!==(next||null))list.insertBefore(slot,next||null)});
    app.addEventListener('drop',e=>{if(held===null||!list)return;e.preventDefault();move(held,list.dataset.list,before);held=null;list=null;slot.remove();render()});
    app.addEventListener('dragend',()=>{held=null;list=null;slot.remove();app.querySelectorAll('.dragging').forEach(c=>c.classList.remove('dragging'))});
    app.addEventListener('keydown',e=>{
      const c=e.target.closest('[data-card]');if(!c||!e.key.startsWith('Arrow'))return;e.preventDefault();
      const id=+c.dataset.card,d=deals.find(x=>x.id===id),names=Object.keys(STAGES),col=deals.filter(x=>x.stage===d.stage),i=col.indexOf(d);
      if(e.key==='ArrowUp'){if(!i)return;move(id,d.stage,col[i-1].id)}
      else if(e.key==='ArrowDown'){if(i===col.length-1)return;move(id,d.stage,col[i+2]?.id)}
      else{const s=names[names.indexOf(d.stage)+(e.key==='ArrowRight'?1:-1)];if(!s)return;move(id,s,deals.find(x=>x.stage===s)?.id)}
      render();live.textContent=`${d.name} is now in ${d.stage}`;app.querySelector(`[data-card="${id}"]`).focus();
    });
    (document.fonts?.ready||Promise.resolve()).then(draw);render();
  }
  const change = c=>`${short(Math.abs(c.diff))} ${c.diff<0?'less':'more'} than November`;
  return {start,usd,short,date,esc,plural,icon,nav,late,groups,feed,cardAttrs,change};
})();
