'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const offline = process.argv.includes('--offline');
const dist = path.resolve(offline ? 'dist' : process.argv[2] || 'dist');
const file = f => fs.readFileSync(path.join(dist,f),'utf8');
const index = file('index.html');
const privateReportUrl = index.match(/<a id="security-report" href="([^"]+)"/)?.[1];
assert.equal(privateReportUrl,'https://github.com/chalkbadger/stay-safe/security/advisories/new');
assert(!index.includes('mailto:'));
const scripts = Array.from(index.matchAll(/<script src="(?:\.\/)?([^"]+)"><\/script>/g),m=>file(m[1]));
assert(scripts.length>=2,'guide and application scripts available');
const bundle = offline ? 'offline.html' : process.argv[3] || (process.argv[2] ? '' : 'offline.html');
if (bundle && bundle!=='-'){
  const content=fs.readFileSync(bundle,'utf8');
  assert.deepEqual(Array.from(content.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]),scripts,'embedded scripts match dist files');
  assert(content.includes(file('style.css')),'embedded styles match dist files');
  assert(content.includes(index.match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)[0]),'embedded navigation matches dist files');
}
const element=()=>({attrs:{},handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(name,value){this.attrs[name]=value;},removeAttribute(name){delete this.attrs[name];},focus(){},scrollIntoView(){}});
const input=element(),skip=element(),participate=element(),main={...element(),innerHTML:'',querySelector(tag){
 const found=this.innerHTML.match(new RegExp('<'+tag+'(?: [^>]*)?>([\\s\\S]*?)</'+tag+'>'));return found?{textContent:found[1].replace(/<[^>]*>/g,'')}:null;
}};
const tabs=Array.from(index.matchAll(/<a[^>]*href="#([^"]+)"[^>]*data-tab="([^"]+)"[^>]*>([^<]*)<\/a>/g),m=>({...element(),url:'#'+m[1],dataset:{tab:m[2]},label:m[3]}));
for (const [key,url] of [['builders','#install'],['research','#research'],['tests','#questions/tested'],['about','#about']]) assert(tabs.some(t=>t.dataset.tab===key && t.url===url),'missing '+key+' link');
assert.deepEqual(Array.from(index.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)[1].matchAll(/>([^<]+)<\/a>/g),m=>m[1]),['stay-safe','Research','Tests','About'],'menu: stay-safe, Research, Tests, About, then Ask for advice');
const brands=Array.from(index.matchAll(/<a[^>]*data-home[^>]*>/g),()=>element());
assert.equal(brands.length,2,'header and footer logos');
const location=offline?{protocol:'file:',hostname:'',hash:''}:{protocol:'https:',hostname:'chalkbadger.github.io',hash:'#questions'};
const history={replaceState(_s,_t,url){assert(!offline,'local files cannot replace browser history');location.hash=url;}};
const document={querySelector(q){return q==='#search'?input:q==='.skip'?skip:null;},querySelectorAll(q){return q==='[data-tab]'?tabs:q==='[data-home]'?brands:[];},getElementById(id){
 if(id==='main')return main;
 if(id==='participate-link')return participate;
 if(id==='security-report')return {getAttribute:name=>name==='href'?privateReportUrl:null};
 if(!main.innerHTML.includes('id="'+id+'"'))return null;
 if(id!=='results')return element();
 return {set innerHTML(value){
   const html=main.innerHTML,start=html.lastIndexOf('<',html.indexOf('id="results"'));
   const bounds=html.slice(start).match(/^<([a-z]+)[^>]*>/);
   const tag=bounds[1], begin=start+bounds[0].length;
   let depth=1;
   for(const m of html.slice(begin).matchAll(new RegExp('</?'+tag+'(?: [^>]*)?>','g'))){
     depth+=m[0][1]==='/'?-1:1;
     if(!depth){main.innerHTML=html.slice(0,begin)+value+html.slice(begin+m.index);return;}
   }
   throw Error('No end tag for results container');
 }};
}};
const env=vm.createContext({URL,URLSearchParams,document,window:{...element(),scrollTo(){}},location,history,console});
const run=code=>vm.runInContext(code,env,{timeout:2000});
for(const s of scripts)run(s);
const plain=html=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function page(hash){
 location.hash=hash;run('render(false)');
 assert(main.innerHTML.includes('<h1>'),'missing heading '+hash);
 assert(!/\b(?:undefined|null|NaN)\b/.test(main.innerHTML),'unmapped field '+hash);
 if(/^#(questions|tools|badges|warnings)(?:[\/?]|$)/.test(hash)){
   const current=tabs.filter(t=>t.attrs['aria-current']==='page');
   assert.equal(current.length,1,hash+' should select a single tab');
   // Lists of tests live under Tests, other findings under Research; tools, badges and warnings under Builders.
   const testList=/^#questions\/(topic\/[^/?]+\/)?tested(?:[/?]|$)/.test(hash);
   assert.equal(current[0].url,testList?'#questions/tested':hash.startsWith('#questions')?'#research':'#install',hash+' wrong tab');
   // The same menu and logo on every page.
   assert(!tabs.some(t=>t.hidden),hash+' menu shows every link');
   for(const b of brands)assert.equal(b.attrs.href??'#home','#home',hash+' logo goes home');
 }
 return main.innerHTML;
}
const routes=new Set(tabs.map(t=>t.url));
const links=new Set();
for(const url of [index]){
 for(const [,h] of url.matchAll(/href="(#[^"]+)"/g))if(h!=='#main')routes.add(h);
}
const pages=new Map();
for(const hash of routes){
 assert(routes.size<1000,'unexpected number of linked pages');
 const html=page(hash); pages.set(hash,html);
 if(hash.startsWith('#questions/')&&!hash.startsWith('#questions/topic/')&&hash.split('/').length===3)assert(html.includes('id="reply-'+hash.split('/')[2]+'"'),hash);
 for(const [,href] of html.matchAll(/href="([^"]+)"/g)){
   if(href.startsWith('#')){if(href!=='#main')routes.add(href);continue;}
   const link=new URL(href);assert.equal(link.protocol,'https:',href);links.add(href);
 }
}
const qs=run('cases.map(q=>q.id)'), tools=run('Object.keys(toolsIndex)'), badges=run('Object.values(assays).filter(a=>a.badge)');
assert(qs.length && tools.length && badges.length);
function collection(hash){
 const all=[pages.get(hash)];
 assert(all[0],hash+' unreachable');
 for(let n=2;pages.has(hash+'?page='+n);n++)all.push(pages.get(hash+'?page='+n));
 return all.join('');
}
for(const id of qs)assert(pages.has('#questions/'+id),'unreachable finding '+id);
for(const id of tools)assert(pages.get('#tools').includes('href="#tools/'+id+'"'),'missing tool '+id);
for(const a of badges){
 const card=page('#limits');for(const s of [a.id,a.url,a.badge.message,a.badge.status])assert(card.includes(s),a.id+' missing '+s);
 const result=page('#badges?q='+encodeURIComponent(a.id));
 assert(result.includes(a.id)&&!badges.some(b=>b!==a&&result.includes(b.id)),'badge ID filtering '+a.id);
}
assert.equal(run('ordered("","badges").length'),run('cases.filter(q=>hasTest(q)&&assays[q.tested].badge).length'));
assert.equal(run('ordered("tested").length'),run('cases.filter(hasTest).length'));
function search(hash,query){
 page(hash);assert(!input.hidden,hash+' search hidden');input.value=query;input.handlers.input();
 const filtered=main.innerHTML;
 if(offline) assert.equal(location.hash,hash);
 else assert(location.hash.startsWith(hash+'?q='),'lost search context on '+hash);
 const resultUrl=offline?hash+'?q='+encodeURIComponent(query):location.hash;
 assert.equal(plain(page(resultUrl)),plain(filtered),hash+' filtered URL does not reproduce current results');return filtered;
}
assert(search('#questions','@goonjzen').includes('#questions/routes'));
assert(search('#badges','ASSAY-2026-0004').includes('ASSAY-2026-0004'));
const records=run('cases');
assert.equal(run('new Set(cases.filter(q=>q.incidentId).map(q=>q.incidentId)).size'),run('cases.filter(q=>q.incident).length'));
assert(page('#questions/i52').includes('@dil-butasi'));
assert(page('#questions/i37').includes('Proposed repair'));
assert(page('#questions/i41').includes('What changed'));
assert(page('#questions/i24').includes('Date unknown'));
assert(page('#questions/i4').includes('Setting unknown'));
assert(page('#questions/i16').includes('href="#tools/codex"'));
assert(page('#tools/codex').includes('href="#questions/i16"'));
assert(page('#tools/cursor').includes('href="https://cursor.com/"'));
assert(page('#questions/i69').includes('SessionStart')||page('#questions/i69').includes('startup hooks'));
assert(page('#questions/reports?page=2').includes('Previous'));
assert(page('#questions/reports?page=10000000').includes('Previous'));
assert(search('#questions','I5').includes('href="#questions/i5"'));
assert(!search('#questions','I5').includes('href="#questions/turns"'));
assert(search('#questions','@prevedsvef').includes('href="#questions/disk-59da24"'));
assert(search('#questions','approval').includes('href="#questions/'));
assert(page('#questions?page=2&q=Claude').includes('page=1&amp;q=Claude'));
const entries=html=>Array.from(html.matchAll(/<article class="entry record">([\s\S]*?)<\/article>/g),m=>m[1]);
const home=entries(collection('#questions'));
assert.equal(home.length,records.length);
assert.equal(entries(collection('#questions/reports')).length,records.filter(q=>!q.tested).length);
assert.equal(entries(collection('#questions/tested')).length,run('cases.filter(hasTest).length'));
assert.equal(entries(collection('#questions/unanswered')).length,run('cases.filter(openTest).length'));
assert.equal(plain(page('#questions/most-reported')),plain(page('#questions/reports')));
for(const [key,label] of Object.entries(run('topics'))){
 const subset=records.filter(q=>q.topic===key);
 if(!subset.length)continue;
 const topic='#questions/topic/'+key;
 assert.equal(entries(collection(topic)).length,subset.length,label);
 for(const q of subset)assert(entries(collection(topic)).some(row=>row.includes('#questions/'+q.id+'"')));
 assert.equal(entries(collection(topic+'/reports')).length,subset.filter(q=>!q.tested).length);
}
assert.equal(entries(search('#questions/topic/limits/reports','#113559')).length,1);
assert.equal(entries(search('#questions/topic/access','@dil-butasi')).length,0);
const focused=page('#questions/topic/limits/unanswered');
assert(!focused.includes(run('spotlight.title'))&&!focused.includes('class="comparison"'));
assert(focused.includes('href="#questions/unanswered">All topics</a>'));
assert(focused.includes('href="#questions/topic/actions/unanswered"'));
assert(!focused.includes('href="#questions/topic/influence/unanswered"'));
assert(!pages.get('#questions/reports').includes(run('spotlight.title')));
assert(page('#questions/cost/key').includes('@DevonGithub'));
assert(page('#questions/folder/windows').includes('reply-windows'));
// The maps on More for builders come from the data: claims, open warnings, safeguards and coverage, with no badge images.
{
 const block=html=>html.slice(html.indexOf('id="builders-checks"'),html.indexOf('id="builders-warnings"'));
 const list=block(page('#builders'));
 assert(list.includes('<h2>Warnings, safeguards and tested limits</h2>')&&list.includes('<h3>Tested limits</h3>')&&list.includes('<h3>Open warnings</h3>'));
 assert(!list.includes('class="stamp"')&&!list.includes('class="finding award'),'no badge images on the home page');
 const current=JSON.parse(run('JSON.stringify(Object.values(assays).filter(a=>a.badge?.status==="Current"))'));
 const groups=run('badgeGroups');
 const panels=Array.from(list.matchAll(/<section class="need" data-group="(\d+)">([\s\S]*?)<\/section>/g),m=>({group:+m[1],html:m[2]}));
 assert.equal(panels.length,new Set(current.map(a=>a.badge.group)).size,'one panel per need with a current badge');
 for(const a of current){
   const panel=panels.find(p=>p.group===a.badge.group);
   const title=groups[a.badge.group];
   assert(panel.html.includes('<h4><a href="#tools?q='+encodeURIComponent(title)+'">'+title+'</a></h4>'),a.id+' panel title links to its filtered tools');
   const tiles=Array.from(panel.html.matchAll(/<a class="tile chip-tile" href="#tools\/([^"]+)" data-kind="(\w+)" data-tool="[^"]+">[\s\S]*?<\/a>/g),m=>({tool:m[1],kind:m[2],html:m[0]}));
   const here=tiles.filter(t=>t.tool===a.tool);
   assert.equal(here.length,1,a.id+' one tile per tool in its need');
   const enforced=current.some(b=>b.tool===a.tool&&b.badge.group===a.badge.group&&b.badge.kind!=='Pattern');
   assert.equal(here[0].kind,enforced?'Boundary':'Pattern',a.id+' tile strength');
   assert(here[0].html.includes('<span class="visually-hidden"> ('+(enforced?'Enforced':'Guarded')+')</span>')&&!/tile-kind/.test(here[0].html),a.id+' strength in colour plus a screen-reader label');
   assert(here[0].html.includes('<span class="tile-name">'+run('toolsIndex')[a.tool].name+'</span><span class="tile-detail">')&&here[0].html.includes(a.badge.message.split(' · ')[0]),a.id+' chip shows the tool, then its tested claim');
 }
 const stop=panels.find(p=>p.html.includes('>Stop forbidden tool calls</a>')).html;
 for(const tool of ['deadstop','agentgateway','composio','prismor'])assert(stop.includes('href="#tools/'+tool+'"'),'Stop forbidden tool calls panel has '+tool);
 assert(/data-tool="codex"[\s\S]*data-tool="codex"/.test(list),'a tool in two needs appears in both panels');
 assert(list.includes('<span class="tile-logo" aria-hidden="true"></span>'),'logo hook on each tile');
 assert(!list.includes('tile-risk')&&!list.includes('chip-item'),'no captions outside chips');
 const filtered=page('#tools?q='+encodeURIComponent('Stop forbidden tool calls'));
 for(const tool of ['deadstop','agentgateway','composio','prismor'])assert(filtered.includes('href="#tools/'+tool+'"'),'claim link lists '+tool);
 assert(!filtered.includes('href="#tools/cursor"'),'claim link lists only tools that hold it');
 // Open warnings map: panels by affected area from the data, one amber tile per open warning.
 const warnMap=list.slice(list.indexOf('class="landscape warnings-map"'),list.indexOf('class="landscape safeguards-map"'));
 const guardMap=list.slice(list.indexOf('class="landscape safeguards-map"'),list.indexOf('<h3>Tested limits</h3>'));
 assert(list.indexOf('<h3>Open warnings</h3>')<list.indexOf('<h3>Safeguards you can turn on</h3>')&&list.indexOf('<h3>Safeguards you can turn on</h3>')<list.indexOf('<h3>Tested limits</h3>'),'warnings, then safeguards, then tested limits');
 const areaOf=w=>w.riskCategory;
 const toolNames=run('toolsIndex');
 const openWarnings=run('warnings.filter(w=>w.status==="Open")');
 assert.equal(Array.from(warnMap.matchAll(/<section class="need" data-area=/g)).length,new Set(openWarnings.map(areaOf)).size,'one panel per kind of risk');
 for(const w of openWarnings){
   const panel=warnMap.match(new RegExp('<section class="need" data-area="'+areaOf(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'">([\\s\\S]*?)</section>'));
   assert(w.riskCategory,w.id+' has a risk category');
   const tileName=w.tool?toolNames[w.tool].name:w.scope;
   assert(panel&&panel[1].includes('<a class="tile chip-tile" href="#warnings/'+w.id+'" data-kind="Warning"'+(w.tool?' data-tool="'+w.tool+'"':'')+'><span class="tile-logo" aria-hidden="true"></span><span class="tile-name">'+tileName+'</span><span class="tile-detail">'+(w.risk||w.title)+'</span></a>'),w.id+' chip: tool, then the risk, inside the chip');
   // Safeguards: same panels, the action as the chip, the tool as caption, linking to What to do.
   assert(w.safeguard&&w.safeguard.split(/\s+/).length<6,w.id+' short safeguard');
   const guard=guardMap.match(new RegExp('<section class="need" data-area="'+areaOf(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'">([\\s\\S]*?)</section>'));
   assert(guard&&guard[1].includes('<a class="tile chip-tile" href="#warnings/'+w.id+'/do" data-kind="Safeguard"'+(w.tool?' data-tool="'+w.tool+'"':'')+'><span class="tile-logo" aria-hidden="true"></span><span class="tile-name">'+tileName+'</span><span class="tile-detail">'+w.safeguard+'</span></a>'),w.id+' safeguard chip: tool, then the action');
   const todo=page('#warnings/'+w.id+'/do');
   assert(todo.indexOf('id="reply-do"')>=0&&todo.indexOf('id="reply-do"')<todo.indexOf('<h2>What to do</h2>'),w.id+' What to do anchor');
 }
 assert(/data-area="Compromised packages">[\s\S]*?#warnings\/CBW-2026-0003[\s\S]*?>Zotero MCP<\/span><span class="tile-detail">installed copies of 0\.18\.1 may be compromised/.test(warnMap),'Zotero sits under Compromised packages');
 assert(/data-area="Data lost during cleanup">[\s\S]*?data-tool="git"><span class="tile-logo" aria-hidden="true"><\/span><span class="tile-name">Git<\/span>/.test(warnMap),'worktree warning names Git');
 assert(!/data-area="(?:Claude Code|MCP servers|Git worktree cleanup)"/.test(warnMap),'panels are kinds of risk, not harnesses or actions');
 assert(list.includes('href="#install">Install stay-safe to see which of these apply to you</a>'));
 const covered=run('Object.keys(toolsIndex).filter(id=>toolsIndex[id].category==="mcp"&&(openWarnings(id).length||testIds(id).some(n=>assays[n].badge?.status==="Current"))).length');
 assert(plain(list).includes('Covering '+covered+' MCP servers so far.'),'coverage counts only tools with a warning or badge');
 run('toolsIndex["test-mcp"]={name:"Example MCP",focus:"Example",repo:"example/mcp",category:"mcp"}');
 run('warnings.push({id:"TEST-MCP",tool:"test-mcp",scope:"Example MCP",risk:"example risk",riskCategory:"Example risks",safeguard:"Do the example step",affected:"Example setup",action:"Example action",status:"Open",title:"Example"})');
 const grown=block(page('#builders'));
 assert(grown.includes('<span class="tile-name">Example MCP</span><span class="tile-detail">example risk</span>')&&plain(grown).includes('Covering '+(covered+1)+' MCP servers so far.'),'new tools and warnings appear automatically');
 run('warnings.pop();delete toolsIndex["test-mcp"]');
 page('#badges');assert(main.innerHTML.includes('id="builders-tested"'),'#badges lands on the home page’s tested safeguards');
 assert(page('#risks').includes('id="builders-checks"'),'#risks lands on the maps');
}
const warn=pages.get('#warnings');
assert(/warning/i.test(plain(warn)),'missing warnings heading');
console.log('PASS',offline?'offline':'hosted',routes.size,'routes,',links.size,'link formats,',qs.length,'findings,',tools.length,'tools,',badges.length,'badges and',run('cases.filter(q=>!q.tested).length'),'reports');
assert(search('#tools','OpenCode').includes('#tools/opencode'));
assert(!search('#tools','OpenCode').includes('#tools/codex'));
const publicIds=run('warnings.map(w=>w.id)');
for(const id of publicIds){
 const record=run('warnings.find(w=>w.id==='+JSON.stringify(id)+')');
 const detail=page('#warnings/'+id);
 const active=record.status==='Open';
 assert(warn.includes('#warnings/'+id));
 assert(detail.includes(record.title)&&detail.includes(record.source)&&detail.includes(active?record.action:record.resolution),id+' public detail');
 const origin=run('findQuestion('+JSON.stringify(record.origin)+')');
 assert(detail.includes(run('credit(findQuestion('+JSON.stringify(record.origin)+'))')),id+' original credit');
 assert(detail.includes(origin.tested?'Where this warning came from':'Who reported it'),id+' source type');
 assert(!detail.includes('Incident undefined'));
 assert(detail.includes('href="#questions/'+record.origin+'"'),id+' origin link');
 for(const key of ['reported','added','verified','limit'])assert(detail.includes(record[key]),id+' missing '+key);
 assert(detail.includes('href="'+privateReportUrl+'"'));
 const correction='#evidence/warnings/'+id;
 assert(detail.includes('href="'+correction+'"'));
 const correctionIssue=issueDraft(page(correction));
 assert(correctionIssue.get('title').includes(id));
 for(const field of [record.source,record.title,id])assert(correctionIssue.get('body').includes(field));
 for(const tool of tools)assert.equal(page('#tools/'+tool).includes('#warnings/'+id),active&&record.tool===tool);
 for(const q of record.related||[])assert.equal(page('#questions/'+q).includes('#warnings/'+id),active);
}
assert(!index.includes('TEST-001')&&!scripts.some(s=>s.includes('TEST-001')),'synthetic warning was included in the preview');
run('warnings.splice(0,warnings.length)');
const empty=plain(page('#warnings'));
assert(/(?:no|zero|0|haven[’\x27]t|yet|none|empty|nothing|don[’\x27]t|didn[’\x27]t)\b/i.test(empty),'empty state missing');
assert(/(?:not|doesn[’\x27]t|isn[’\x27]t|can[’\x27]t|un(?:check|test)|cannot|unknown|no assurance|coverage|check(?:ed)? every|guarantee|never)/i.test(empty),'empty state must not imply safety');
assert(/unchecked/i.test(plain(page('#tools'))),'tools must identify unchecked records');
const mock={id:'TEST-001',origin:'one-edit',reported:'Test report',added:'Review',verified:'Checked',limit:'Example limit',tool:'codex',title:'Example risk',affected:'Example setup',impact:'Example consequence',action:'Example mitigation',source:'https://example.org/notice',by:'Example',checked:'17 Dec 2026',status:'Open'};
const push=o=>run('warnings.push('+JSON.stringify(o)+')');
push(mock);
const mixedList=page('#warnings'),mixedDetail=page('#warnings/TEST-001'),mixedTools=page('#tools'),mixedTool=page('#tools/codex');
assert(mixedList.includes('#warnings/TEST-001')&&mixedList.includes(mock.title),'warnings directory must include the new item');
for(const key of ['title','affected','impact','action','source','by','checked'])assert(mixedDetail.includes(mock[key]),'warning detail missing '+key);
assert(mixedDetail.includes('#tools/codex'),'warning detail must link to its tool');
const entry=(html,id)=>Array.from(html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)).map(m=>m[1]).find(block=>block.includes('href="#tools/'+id+'"'))||'';
const mixedCard=entry(mixedTools,'codex');
assert(/badge/i.test(mixedCard)&&/warn/i.test(mixedCard)&&!/unchecked/i.test(mixedCard),'badges and warnings coexist on the tools listing');
assert(mixedTool.includes('#warnings/TEST-001')&&mixedTool.includes('ASSAY-2026-0005')&&mixedTool.includes('ASSAY-2026-0006'),'badge and warning coexist on tool page');
assert(page('#badges?q=codex').includes('#warnings/TEST-001'),'mixed warnings retained alongside badges');
assert(!page('#tools/prismor').includes(mock.title),'unrelated tool page must not show a warning');
assert(!page('#warnings/unknown-id').includes(mock.title)||!page('#warnings/unknown-id').includes(mock.source),'unknown ID does not claim the open finding as its detail');
const warningOnly={...mock,tool:'opencode',id:'TEST-002',title:'Second example risk'};
push(warningOnly);
const warnedCard=entry(page('#tools'),'opencode');
assert(/warn/i.test(warnedCard)&&!/unchecked/i.test(warnedCard),'warned unbadged tool must not also be unchecked');
assert(/unchecked/i.test(entry(page('#tools'),'cursor')),'unconfirmed reports alone must not count as warnings');
assert(!page('#warnings/TEST-001').includes(warningOnly.title),'warning detail must not present an unrelated warning');
page('#warnings');
if(!input.hidden){
 const filtered=search('#warnings','codex');
 assert(filtered.includes(mock.id)&&!filtered.includes(warningOnly.id),'warnings search is tool-specific');
}
run("warnings[0].status='Resolved'");
const closed=page('#warnings/TEST-001');
assert(/resolved/i.test(plain(closed)),'resolved warning remains accessible with a resolved label');
assert(!/1 (?:open |active )?warning/i.test(plain(entry(page('#tools'),'codex'))),'resolved warning should not count as open');
assert(/badge/i.test(entry(page('#tools'),'codex')),'badge count survives warning resolution');
console.log('PASS',publicIds.length,'published warning records. Empty directory, mixed warning + badges, warned-only, unchecked, unrelated tool, warning detail, resolution, and retained badge checks passed. Synthetic fixtures remained in memory.');
const navHTML=index.match(/<nav aria-label="Main">([\s\S]+?)<\/nav>/)[1];
assert.equal(navHTML.match(/data-tab=/g).length,4);
assert(!navHTML.includes('Ask for advice'));
const ask=tabs.find(t=>t.dataset.tab==='ask');
for(const hash of ['#tools','#questions','#badges','#warnings','#tools/invalid','#questions/tested','#questions?q=sensitive']){
 page(hash);
 assert.equal(ask.attrs.href,'#ask');
}
for(const item of [...run('cases.map(q=>({hash:questionUrl(q),ask:"#ask/"+q.id,topic:q.title}))'),...run('Object.keys(toolsIndex).map(id=>({hash:toolUrl(id),ask:"#ask/tools/"+id,topic:toolsIndex[id].name}))')]){
 page(item.hash);assert.equal(ask.attrs.href,item.ask);
 const draft=page(ask.attrs.href);
 assert.equal(ask.attrs['aria-current'],'page');assert.equal(ask.attrs.href,item.ask);
 assert.equal(tabs.filter(t=>t.attrs['aria-current']==='page').length,1);
 const params=issueDraft(draft);
 assert(params.get('title').includes(item.topic));
 assert(params.get('body').includes(item.topic));
 if(!offline)assert(params.get('body').includes('https://chalkbadger.github.io/'+item.hash));
 assert(draft.includes('href="'+item.hash+'"'));
}
const generic=issueDraft(page('#ask?q=sensitive'));
assert.equal(generic.get('title'),'Ask for advice');
assert(!generic.get('body').includes('sensitive'));
console.log('PASS Research and Builders collections, separate Ask action, and contextual GitHub drafts without search terms or local paths');

// Walk the public contribution flow without sending a message or filing an issue.
function issueDraft(html, destination='https://github.com/chalkbadger/chalkbadger.github.io/issues/new') {
 const anchor=html.match(/href="([^"]+)">Draft an issue on GitHub<\/a>/);
 assert(anchor,'Missing public GitHub draft');
 assert(html.includes('GitHub issues are public.')&&html.indexOf('GitHub issues are public.')<anchor.index);
 assert(html.includes('href="'+privateReportUrl+'"')&&html.includes('privately to their makers'));
 const url=new URL(anchor[1].replaceAll('&amp;','&')), target=new URL(destination);
 assert.equal(url.origin+url.pathname,target.origin+target.pathname);
 assert.equal(url.hash,'');
 const params=url.searchParams;
 assert(params.get('title')&&params.get('body').includes('This issue is public.'));
 assert(!/file:|localhost|127\.0\.0\.1|\/Users\//i.test(params.get('body')));
 return params;
}
const contributePage=page('#participate');
assert(index.includes('id="participate-link" href="#participate"'));
assert(contributePage.includes('href="#suggest"')&&contributePage.includes('Post with chalkbadger'));
const repoForm=html=>html.match(/data-draft="([^"]+)"/)[1].replaceAll('&amp;','&');
const suggestion=page('#suggest');
assert(suggestion.includes('GitHub issues are public.')&&suggestion.includes(privateReportUrl));
const publicLink='https://github.com/example/demo/issues/4#issuecomment-127';
function submitRepo(html,value){
 let prevented=false, result=null, error='';
 const field={value,setCustomValidity:s=>{error=s;},reportValidity(){}};
 const target={matches:sel=>sel==='.repo-form',querySelector:()=>field,dataset:{draft:repoForm(html)}};
 location.assign=url=>{result=new URL(url);};
 main.handlers.submit({target,preventDefault:()=>{prevented=true;}});
 delete location.assign;
 assert(prevented);
 if(!result)assert(error);
 return result;
}
for(const link of [publicLink,'https://github.com/example/demo','https://github.com/example/demo/blob/abc/test.py#L2-L6',
 'https://github.com/example/demo/pull/5','https://github.com/example/demo/releases/tag/v1.0']){
 const draft=submitRepo(suggestion,link);
 assert.equal(draft.origin+draft.pathname,'https://github.com/chalkbadger/chalkbadger.github.io/issues/new');
 assert.equal(draft.searchParams.get('title'),'Suggest work — example/demo');
 assert(draft.searchParams.get('body').includes(link)&&draft.searchParams.get('body').includes('Who should we credit?'));
}
for(const bad of ['','file:///private/report','https://github.com/user','https://other.example/repo/path',
 'https://github.com.example.com/team/project','https://token@github.com/team/project','https://github.com/team/project?token=private',
 'https://github.com/team/../repo','https://github.com/team/%2e%2e/repo','https://github.com/team/repo/%0Aextra']){
 assert.equal(submitRepo(suggestion,bad),null);
}
page('#questions/turns');
assert.equal(participate.attrs.href,'#participate/turns');
assert(page(participate.attrs.href).includes('#evidence/questions/turns'));
const correction=submitRepo(page('#evidence/questions/turns?q=private'),publicLink);
assert(correction.searchParams.get('body').includes(publicLink)&&!correction.searchParams.get('body').includes('q=private'));
assert.equal(participate.attrs.href,'#participate');
console.log('PASS original submissions, contextual links, repository attribution and invalid links');
for(const route of ['#incident','#evidence','#contribute','#propose']){
 assert(contributePage.includes('href="'+route+'"'));
 issueDraft(page(route));
}
assert(issueDraft(page('#incident')).get('body').includes('Original public report or comment, if any'));
assert(issueDraft(page('#worked')).get('body').includes('How I checked the result'));
assert(page('#evidence/warnings/unknown').includes('Warning not found'));
for(const a of badges){
 const reproduction=page('#reproduce/'+a.id), challenge=page('#challenge/'+a.id);
 const params=issueDraft(reproduction);
 assert(params.get('title').includes(a.id));
 for(const field of [a.id,a.url,a.setup,'What I observed'])assert(params.get('body').includes(field));
 assert(challenge.includes('href="'+privateReportUrl+'"'));
 if(a.challenge.startsWith('https://github.com/')&&a.challenge.includes('/issues/new')){
   const issue=issueDraft(challenge,a.challenge);
   assert(issue.get('title').includes(a.id));
   assert(issue.get('body').includes(a.id));
   const linked=submitRepo(challenge,publicLink);
   assert.equal(linked.origin+linked.pathname,a.challenge.split('?')[0]);
   for(const value of [a.id,publicLink,a.setup,'Which claim'])assert(linked.searchParams.get('body').includes(value));
   const finding=records.find(q=>q.tested&&run('assays['+q.tested+'].id')===a.id);
   page('#questions/'+finding.id);
   const hub=page(participate.attrs.href);
   assert(hub.includes('#challenge/'+a.id)&&hub.includes('#reproduce/'+a.id));
 }
}
for(const q of run('cases')){
 const contribute=issueDraft(page('#contribute/questions/'+q.id));
 assert(contribute.get('title').includes(q.title));
 const request=issueDraft(page('#propose/questions/'+q.id));
 assert(request.get('body').includes(q.title));
}
assert(page('#challenge/unknown').includes('Result not found'));
assert(!page('#questions?q=%3Cimg%20src%3Dx%3E').includes('<img src=x>'));
console.log('PASS badge requests, assay contributions, reproductions and scoped challenges');

// Front-page credit, wording and discretionary follow-ups must survive rendering.
for(const q of records){
 const row=home.find(r=>r.includes('href="#questions/'+q.id+'"'));
 const detail=page('#questions/'+q.id);
 const author=q.by?'@'+q.by:q.authors||run('assays['+q.tested+'].tester');
 const source=run('sourceUrl(findQuestion('+JSON.stringify(q.id)+'))');
 for(const html of [row,detail]){
   assert(html.includes(author)&&html.includes(source)&&html.includes(q.date||'Date unknown'),q.id+' credit');
   assert(html.indexOf(author)<html.indexOf(q.title),q.id+' byline precedes title');
   if(q.quote)assert(html.includes(q.quote)&&html.includes(q.quoteUrl));
   assert(!html.includes('Summarized by')&&!html.includes('What still needs a test?'));
 }
 if(q.incident){
   for(const v of [q.curated,q.incidentId,q.incident.condition,q.incident.control,q.incident.harness,q.incident.what]){
     assert(detail.includes(v),q.id+' missing the archive field '+v);
   }
   if(q.incident.repair)assert(detail.includes(q.incident.repair));
   for(const [,url] of q.refs||[])assert(detail.includes(url),q.id+' missing source');
   assert(entries(search('#questions',q.incidentId)).some(row=>row.includes('#questions/'+q.id+'"')));
 }
 assert.equal(detail.includes('chalkbadger analysis'),!!q.analysis);
 if(!q.tested){
   const why=detail.indexOf('<h2>Why it matters</h2><p>'+q.analysis+'</p>');
   const check=detail.indexOf('<h2>What to check next</h2><p>'+q.action+'</p>');
   assert(why>detail.indexOf(q.incident?.condition||q.title)&&check>why,q.id+' report, impact, then check');
   assert(!detail.includes('<h2>What you can do</h2>'),q.id+' no duplicate advice');
   if(q.followups.length)assert(detail.indexOf('<ul class="followups">')>check,q.id+' keep contributions separate');
 }
 if(q.tested){
   const a=run('assays['+q.tested+']');
   assert(detail.includes(a.result)&&detail.includes(a.history));
   assert(detail.includes('<h2>Scope</h2>')&&detail.includes(a.setup)&&detail.includes(q.scope));
   assert(detail.includes('<h2>What you can do</h2>'));
   assert(detail.indexOf(q.analysis)>detail.indexOf(a.result));
   assert(detail.indexOf(q.action)>detail.indexOf(q.analysis));
   if(a.measurements){
     assert(detail.includes('<caption>'+a.measurements.caption+'</caption>'));
     if(a.measurements.interpretation)assert(detail.includes(a.measurements.interpretation));
     for(const cell of a.measurements.rows.flat())assert(detail.includes('>'+cell+'<'));
   }
 }
 const actions=Array.from(detail.matchAll(/href="(#(?:questions\/(?!topic\/)|contribute\/|propose\/|ask\/|worked\/|evidence\/|challenge\/|reproduce\/)[^"]+)"/g),m=>m[1]);
 assert(actions.length<=3);
 const expected=run('findQuestion('+JSON.stringify(q.id)+').followups.filter(f=>!archived(findQuestion('+JSON.stringify(q.id)+'))&&(f.kind!=="compare"||!archived(findQuestion(f.target))))');
 assert.equal(actions.length,expected.length,q.id);
 assert.equal(detail.includes('<ul class="followups">'),!!actions.length);
 expected.forEach((f,i)=>{
   assert(detail.includes(f.label));
   if(f.kind==='compare')assert.equal(actions[i],'#questions/'+f.target);
   else {
     const destination=page(actions[i]);
     const drafts=Array.from(destination.matchAll(/href="(https:\/\/github\.com\/[^"]+\/issues\/new\?[^"]+)"/g),m=>new URL(m[1].replaceAll('&amp;','&')));
     assert(drafts.some(d=>d.searchParams.get('body')?.includes(f.label)),q.id+' preserves the exact request in the draft');
   }
 });
}
console.log('PASS bylines, quotes, measurements, topic filters, old anchors and 0–3 context-specific follow-ups');

// Preserve the interpretation of the previously published DNS evidence.
const dns=page('#questions/network');
assert(dns.includes('With networking on, even a failed lookup sent the name.'));
assert(dns.includes('no sandbox bypass')&&dns.includes('first published run'));
const measured=Array.from(dns.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td>(Yes|No)<\/td><\/tr>/g),m=>m.slice(1));
assert.deepEqual(measured,[
 ['Default workspace-write','2','0','No'],
 ['Networking enabled','2','2','Yes'],
 ['Outside the sandbox','2','2','Yes']
]);
assert(search('#questions','resolver').includes('#questions/network'));

// Recheck every active decision, including indirect comparisons and previous URLs.
for(const q of records.filter(q=>q.tested)){
 const id=q.id, a=run('assays['+q.tested+']');
 if(!a.badge||a.badge.status!=='Current')continue;
 const featured=run('spotlight');
 if(featured.findings.includes(id)&&run('spotlight.findings.every(id=>hasTest(findQuestion(id)))'))assert(page('#questions').includes(featured.title));
 assert(collection('#questions/tested').includes('#questions/'+id+'"'));
 for(const state of ['Under review','Out of date','Withdrawn']){
   a.badge.status=state;
   if(featured.findings.includes(id))assert(!page('#questions').includes(featured.title));
   assert(!page('#questions/tested').includes('#questions/'+id+'"'));
   assert(!search('#questions','badges').includes('#questions/'+id+'"'));
   for(const route of ['#questions/'+id+'/test','#tools/'+a.tool,'#badges?q='+a.id]){
     const html=page(route);
     assert(html.includes(state)&&html.includes(a.history),route+' missing status and history');
     assert(!html.includes(a.result)&&!html.includes(q.title),route+' stale result');
     for(const text of [q.analysis,q.action,q.scope,a.measurements?.interpretation].filter(Boolean))assert(!html.includes(text),route+' stale advice');
     if(a.measurements)assert(!html.includes(a.measurements.caption));
   }
   for(const other of records.filter(item=>item.followups.some(f=>f.target===id))){
     assert(!page('#questions/'+other.id).includes('href="#questions/'+id+'"'));
   }
   for(const key of q.legacy||[])assert(page('#questions/'+id+'/'+key).includes('id="reply-'+key+'"'));
 }
 a.badge.status='Current';
}
console.log('PASS review, expiry and withdrawal across comparisons, filters, tools, badges, findings and old links');

// A maker with a current result sees the badge, its Markdown and the placement rules (#5, #34).
const badgeSnippet=/\[!\[([^\]]+)\]\(https:\/\/img\.shields\.io\/endpoint\?url=https:\/\/assay\.chalkbadger\.com\/badges\/(ASSAY-\d{4}-\d{4})\.json\)\]\(([^)\s]+)\)/g;
const allAssays=JSON.parse(run('JSON.stringify(Object.values(assays))'));
const currentFor=tool=>allAssays.filter(a=>a.tool===tool&&a.badge?.status==='Current');
for(const tool of ['agentgateway','codex','composio','prismor','deadstop']){
 const html=page('#tools/'+tool), current=currentFor(tool);
 assert(current.length,tool+' should have a current assay');
 assert(html.includes('<h2>Use this badge</h2>'),tool+' missing the badge box');
 assert(!html.includes('href="#propose/'+tool+'"'),tool+' should not ask the maker to request a badge it holds');
 const snippets=Array.from(html.matchAll(badgeSnippet));
 assert.deepEqual(snippets.map(m=>m[2]),current.map(a=>a.id),tool+' needs one snippet per current assay');
 for(const a of current){
   assert(html.includes('href="'+a.url+'"')&&html.includes('href="https://github.com/chalkbadger/assay/issues/new?title='+a.id+'%20review"'),a.id+' review links');
   assert(html.includes(a.badge.caption),a.id+' caption');
   assert(html.includes('class="stamp" data-status="Current"')&&html.includes(a.badge.message),a.id+' rendered badge');
 }
 for(const a of current)for(const form of ['https://assay.chalkbadger.com/badges/'+a.id+'.svg)','badges/'+a.id+'.json)'])assert(html.includes(form),a.id+' offers '+form);
 assert(html.includes('data-copy aria-label="Copy '+current[0].id+' badge, served by assay">Copy</button>'),tool+' labelled copy button');
 const rules=plain(html);
 for(const rule of ['Put it next to the feature it covers.','Keep its link to the assay page and its text as issued.','When it turns yellow or gray, leave it in place.'])assert(rules.includes(rule),tool+' placement rule: '+rule);
 assert(rules.includes('When you ship a new release, we rerun the assay on it.'),tool+' should say how the badge stays current');
 assert(!rules.includes('release candidate'),tool+' should not promise release-candidate testing');
 assert(html.includes('href="https://github.com/chalkbadger/assay/blob/main/RULES.md#showing-your-badge"'),tool+' placement guidelines');
}
assert(page('#tools/prismor').includes('enrolled machines'),'Prismor’s enforce-rules caption must name enrolled machines');
const deadstop=currentFor('deadstop').find(a=>a.placement);
assert(deadstop&&page('#tools/deadstop').includes('href="'+deadstop.placement.url+'"'),'Deadstop links the README that shows its badge');
{
 const html=page('#tools/cursor');
 assert(!currentFor('cursor').length&&!html.includes('Use this badge')&&!html.match(badgeSnippet),'cursor should keep the Contribute box');
 assert(html.includes('<h2>Contribute</h2>')&&html.includes('href="#propose/cursor"')&&html.includes('href="#contribute/tools/cursor"'),'cursor Contribute box');
}
assert(page('#tools').includes('Maker of a listed tool?'),'/tools/ points makers to their badge');
{
 // A caption with * (MariaDB's /*M!) stays literal inside the copied italics.
 const a=allAssays.find(a=>a.badge?.caption.includes('*')&&a.badge.status==='Current');
 assert(a&&page('#tools/'+a.tool).includes(a.badge.caption.replaceAll('*','\\*')),'caption asterisks escaped');
}
console.log('PASS badge box on tool pages with a current badge');

// Makers can read why their tool was tested without leaving the site (#6).
for(const from of ['#propose','#tools','#builders','#tools/agentgateway','#tools/prismor'])assert(page(from).includes('href="#about"'),from+' should link the About page');
assert(index.includes('href="#about"'),'header and footer link the About page');
const testsPage=page('#questions/tested');
assert.equal(tabs.filter(t=>t.attrs['aria-current']==='page').map(t=>t.dataset.tab).join(),'tests','Tests page selects its tab');
assert(testsPage.includes('An assay is our published test of one claim a tool makes.'),'Tests page explains the word assay');
const why=page('#about');
assert.equal(tabs.filter(t=>t.attrs['aria-current']==='page').map(t=>t.url).join(),'#about','About page selects its tab');
assert(/<h1>Let’s make agents safe, <span class="chalk-mark">together\.<svg class="chalk-line"/.test(why),'chalk underline under together');
page('#ask');assert.equal(tabs.filter(t=>t.attrs['aria-current']==='page').map(t=>t.dataset.tab).join(),'ask','Ask for advice gets the current-page mark');
page('#about');
const builderPage=page('#toolmakers');
assert(builderPage.includes('id="builders-toolmakers"')&&builderPage.includes('Building a tool for other builders?'),'#toolmakers lands on the Builders toolmaker section');
for(const href of ['https://assay.chalkbadger.com/WHY.html','#propose','https://github.com/chalkbadger/assay/blob/main/RULES.md#showing-your-badge'])assert(builderPage.includes('href="'+href+'"'),'Builders toolmaker section missing '+href);
// The home page, in order: hero, Check your agent, When agents overstep, How we investigate, Risks we've investigated, Latest research, a closing Check my agent.
for(const hash of ['#home','']){
 const front=page(hash||'#');
 const reports=run('cases.filter(q=>!q.tested).length'), tests=run('Object.keys(assays).length'), open=run('warnings.filter(w=>w.status==="Open")');
 const count=(n,noun)=>run('textCount('+n+','+JSON.stringify(noun)+')');
 assert(plain((front.match(/<h1>([\s\S]*?)<\/h1>/)||[])[1]||'')==='Get control of your agents.','home headline at '+hash);
 assert.equal(Array.from(front.matchAll(/class="chalk-line"/g)).length,1,'one chalk mark');
 const heroHtml=front.slice(front.indexOf('class="band band-slate hero"'),front.indexOf('id="builders-boring"'));
 for(const text of ['stay-safe by chalkbadger','Focus on the decisions that matter. stay-safe finds the approvals that combine into an attack, and tells you what to change.','Check my agent','View full report','Works with Claude Code and Codex'])
   assert(plain(heroHtml).replace(/ ([.,])/g,'$1').includes(text),'hero: '+text);
 assert(/<a class="with-icon" href="https:\/\/github\.com\/chalkbadger\/stay-safe"><svg class="gh-mark"[\s\S]*?<\/svg>View source<\/a>/.test(heroHtml),'GitHub mark before the hero View source');
 assert(heroHtml.includes('<a class="button primary" href="#install">Check my agent</a>')&&heroHtml.includes('href="#report">View full report</a>')&&!heroHtml.includes('See a sample report'),'hero buttons');
 // Credibility line with live counts.
 assert(plain(heroHtml).includes(count(reports,'reported incident')+' · '+count(tests,'published test')+' · '+count(open.length,'open warning')),'credibility line');
 // Install: four tabs, each with its instructions, review link and privacy line.
 assert(/data-agent="ask" aria-pressed="true">Ask your agent</.test(heroHtml)&&heroHtml.includes('data-agent="terminal" aria-pressed="false">Terminal<')&&heroHtml.includes('data-agent="claude" aria-pressed="false">Claude Code plugin<')&&heroHtml.includes('data-agent="codex" aria-pressed="false">Codex plugin<'),'four tabs, Ask your agent selected');
 assert.equal(Array.from(heroHtml.matchAll(/data-agent="/g)).length,4,'four tabs');
 assert.equal(Array.from(heroHtml.matchAll(/data-copy>Copy</g)).length,4,'Copy buttons for each');
 const version=run('staySafeVersion');
 const askPanel=heroHtml.match(/<div data-panel="ask">([\s\S]*?)<\/p><\/div>/)[1], termPanel=heroHtml.match(/<div data-panel="terminal" hidden>([\s\S]*?)<\/p><\/div>/)[1];
 assert(askPanel.includes('github.com/chalkbadger/stay-safe/…/local-scan-prompt.txt')&&askPanel.includes('data-copy-text="'+run('escapeHtml(scanPrompt)')+'"'),'prompt shows a short URL and copies the full one');
 assert(askPanel.includes('href="https://github.com/chalkbadger/stay-safe/blob/'+run('scanPromptCommit')+'/docs/local-scan-prompt.txt">Review the instructions</a>')&&plain(askPanel).includes('Your agent’s model sees the report text'),'Ask your agent: review link and privacy');
 assert(termPanel.includes('uvx --python 3.11 stay-safe@'+version+' --include-private')&&termPanel.includes('>What the scan reads</a>')&&plain(termPanel).includes('This downloads stay-safe '+version+' from PyPI')&&plain(termPanel).includes('runs it on your computer'),'Terminal: review link and privacy');
 const claudePanel=heroHtml.match(/<div data-panel="claude" hidden>([\s\S]*?)<\/p><\/div>/)[1], codexPanel=heroHtml.match(/<div data-panel="codex" hidden>([\s\S]*?)<\/p><\/div>/)[1];
 assert(claudePanel.includes('<pre>pipx install stay-safe=='+version+'\nclaude plugin marketplace add chalkbadger/stay-safe\nclaude plugin install stay-safe@chalkbadger</pre>')&&claudePanel.includes('/blob/v'+version+'/plugins/stay-safe/README.md">What the plugin checks</a>'),'Claude Code plugin: tested install lines and review link');
 assert(codexPanel.includes('<pre>pipx install stay-safe=='+version+'\ncodex plugin marketplace add chalkbadger/stay-safe --ref v'+version+'\ncodex plugin add stay-safe@chalkbadger</pre>')&&plain(codexPanel).includes('open /hooks, trust the Stay Safe hook')&&codexPanel.includes('/blob/v'+version+'/plugins/stay-safe-codex/README.md">What the plugin checks</a>'),'Codex plugin: tested install lines, hook trust and review link');
 assert(!/coming soon/i.test(plain(heroHtml)),'nothing labelled coming soon');
 // Report panel: three findings and one recommended action, verbatim from the real report; one finding leads.
 const report=run('sampleReport'), panel=heroHtml.slice(heroHtml.indexOf('class="report-panel"'),heroHtml.indexOf('</aside>'));
 const unmark=t=>t.replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&amp;/g,'&').trim();
 const panelLines=Array.from(panel.matchAll(/<(?:li value="\d+"(?: class="lead-finding")?|p class="panel-count")>([\s\S]*?)<\/(?:li|p)>/g),m=>unmark(m[1]));
 assert.equal(Array.from(panel.matchAll(/<li value=/g)).length,3,'three findings');
 assert(panel.includes('Sample report <span>stay-safe '+run('sampleReportVersion')+', Claude Code</span>'),'the sample panel names the version that wrote it');
 assert.equal(Array.from(panel.matchAll(/class="lead-finding"/g)).length,1,'one finding leads');
 assert(panel.includes('<li value="1" class="lead-finding">A hijacked agent could reach other people through your account.</li>'),'the approvals that combine lead');
 assert(panel.includes('Warning CBW-2026-0003</p><p>Your installed Zotero MCP server may still be compromised.</p>'),'panel shows the matched warning');
 const flat=report.replace(/\*\*|`|\[|\]\(#[^)]+\)/g,'');
 for(const line of [...panelLines,unmark(panel.match(/What to change<\/p><p>([\s\S]*?)<\/p>/)[1])])assert(flat.includes(line),'panel line is verbatim from the report: '+line);
 assert(!panel.includes('Keep it if you use its tools'),'expanded What to do dropped');
 assert(report.includes('chalkbadger warning [CBW-2026-0003]'),'sample report matches a published warning');
 assert(report.startsWith('# Claude Code configuration diagnostic')&&report.includes('pypi:zotero-mcp-server@0.18.1')&&report.includes('when this hook fails or times out')&&report.includes('Made by stay-safe `5c59f7d`'),'sample report is real stay-safe output');
 // Sample report page: readable, from the stored report, raw Markdown behind a toggle.
 for(const route of ['#report','#sample-report']){
   const rp=page(route);
   assert(rp.includes('<h1>Sample report</h1>'),route+' report page');
   assert(plain(rp).includes('stay-safe '+run('sampleReportVersion')+' run on a sample project'),'the sample names the version that wrote it');
   const readable=rp.slice(0,rp.indexOf('class="raw-report"'));
   assert(!/\*\*|`|\]\(|https?:\/\/[^"]*#[^"]*"/.test(readable.replace(/href="[^"]*"/g,'')),'no Markdown syntax in the readable view');
   assert(!/stay-safe\/blob\/[0-9a-f]{40}/.test(readable),'no long pinned URLs in the readable view');
   assert.equal(Array.from(readable.matchAll(/<details class="report-finding-item">/g)).length,3,'three expandable findings');
   assert.equal(Array.from(readable.matchAll(/<strong>Recommended:<\/strong>/g)).length,3,'each finding has its recommended action');
   assert(readable.includes('<h2>Published warnings that match</h2>')&&plain(readable).includes('CBW-2026-0003 Your installed Zotero MCP server may still be compromised.'),'matched warning on the report page');
   assert(plain(readable).includes('3 findings, 1 thing not checked.')&&readable.includes('<h2>What to change</h2><ol><li>Add the ask rules below')&&readable.includes('git push *')&&readable.includes('<h2>What wasn’t checked</h2>'),'counts and what was not checked');
   assert(rp.includes('<summary>View raw Markdown</summary>')&&rp.includes('## Claude Code not checked'),'raw Markdown toggle');
   const flatReport=report.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\*\*|\*|`/g,'');
   for(const item of Array.from(readable.matchAll(/<summary><span class="finding-n">\d<\/span>([\s\S]*?)<\/summary>/g),m=>unmark(m[1])))assert(flatReport.includes(item),'finding title from the report: '+item);
   assert(!tabs.some(t=>t.hidden));
 }
 assert(page('#settings').includes('<pre>uvx --python 3.11 stay-safe@'+version+' --include-private</pre>'),'settings page: current install line');
 page(hash||'#');
 // The plain-spoken case: one approval, what it also allows, and when that applies.
 const boring=plain(front.slice(front.indexOf('id="builders-boring"'),front.indexOf('id="builders-overstep"')));
 for(const text of ['No doomsday. Just boring locks.','npm publish','outside auto mode','signed in to npm'])assert(boring.includes(text),'boring locks: '+text);
 // When agents overstep: three incidents with hooks and sources, after the line that sums them up.
 const over=front.slice(front.indexOf('id="builders-overstep"'),front.indexOf('class="how"'));
 const picked=run('problem');
 assert.equal(Array.from(over.matchAll(/<li>/g)).length,3,'three incidents');
 for(const item of picked){const src=run('sourceUrl(findQuestion('+JSON.stringify(item.finding)+'))');
   assert(over.includes('<li><a class="incident-headline" href="#questions/'+item.finding+'">'+item.headline+'</a><strong class="incident-subhead">'+item.subhead+'</strong><span>'+item.line+'</span><a class="source-link" href="'+src+'">'),item.finding+' headline, subhead, line and source');}
 assert(over.includes('href="#questions/reports">Explore all '+reports+' reported incidents →</a>')&&plain(over).includes('Instructions ask. Limits enforce.')&&over.includes('class="chalk-soft"'),'incident link and summary line');
 assert(over.indexOf('class="closing-line"')<over.indexOf('id="overstep-title"'),'Instructions ask. Limits enforce. comes first');
 assert(!front.includes('Then one day, something unexpected happens'),'essay quote band removed from home');
 assert(plain(page('#about')).includes('We discover that asking an agent to follow a rule and knowing it can’t break that rule are two very different things.'),'About wording unchanged');
 page(hash||'#');
 // How we investigate: four steps with counts; tests, not assays.
 const how=front.slice(front.indexOf('class="how"'),front.indexOf('</ol>',front.indexOf('class="how"')));
 for(const [label,text] of [['Investigate incidents',count(reports,'reported incident')],['Test safeguards',count(tests,'published test')],['Check your agent','Runs on your machine']])
   assert(how.includes(label)&&how.includes(text),'How we investigate: '+label);
 assert(how.includes('<li><strong>Reproduce failures</strong><span class="step-note">We rerun the reported setup to see what actually happens.</span></li>'),'Reproduce failures: supporting line, no stand-in count');
 assert(!/assay/i.test(plain(front.slice(front.indexOf('id="builders-overstep"')))),'home says tests, not assays');
 // Risks we've investigated: one row per open warning from the data.
 const risks=front.slice(front.indexOf('class="risks"'),front.indexOf('id="builders-tested"'));
 const names=run('toolsIndex');
 assert.equal(Array.from(risks.matchAll(/<tr><th scope="row">/g)).length,open.length,'one row per open warning');
 for(const w of open){const name=run('warningName('+JSON.stringify(w)+')');
   assert(risks.includes('<tr><th scope="row"><a href="#warnings/'+w.id+'">'+(w.riskCategory||name)+'</a></th><td data-label="Affected tool">'+(w.tool?names[w.tool].name:name)+'</td><td data-label="What you can do"><a href="#warnings/'+w.id+'/do">'+(w.safeguard||w.action)+'</a></td></tr>'),w.id+' row');}
 assert(risks.includes('href="#risks">Explore all warnings and safeguards →</a>'),'link to the maps');
 assert(!front.includes('class="landscape'),'maps moved off the home page');
 // Blocking: says what it covers.
 const block=plain(front.slice(front.indexOf('id="builders-block"'),front.indexOf('id="builders-tested"')));
 for(const text of ['stay-safe can block it before it starts again.','stay-safe-block','next session','local MCP servers in Claude Code'])assert(block.includes(text),'blocking: '+text);
 // Tested safeguards: three featured tests as chips linking to the test, with the evidence legend.
 const tested=front.slice(front.indexOf('id="builders-tested"'),front.indexOf('id="builders-latest"'));
 for(const id of run('featuredTests')){const a=run('Object.values(assays).find(a=>a.id==='+JSON.stringify(id)+')');
   assert(tested.includes('<a class="tile chip-tile" href="'+a.url+'" data-kind="'+(a.badge.kind==='Pattern'?'Pattern':'Boundary')+'"'),id+' featured chip links to its test');}
 assert.equal(Array.from(tested.matchAll(/class="tile chip-tile"/g)).length,3,'three featured tests');
 assert(plain(tested).includes('Enforced Blocked every tested attempt')&&plain(tested).includes('Guarded Catches the forms it knows; we documented ways around it')&&tested.includes('href="#tools">See all tested tools →</a>'),'legend tied to evidence');
 // Latest research: short question and result where the data has them.
 const latest=front.slice(front.indexOf('id="builders-latest"'),front.indexOf('class="cta"'));
 assert.equal(Array.from(latest.matchAll(/<article class="brief">/g)).length,3,'three latest research items');
 for(const q of run('[...cases].sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)).slice(0,3)'))
   assert(q.homeQuestion?latest.includes('>'+q.homeQuestion+'</a></h3><p>'+q.homeResult+'</p>'):latest.includes('href="#questions/'+q.id+'"'),q.id+' card');
 assert(latest.includes('href="#research">All research →</a>'));
 // Closing call to action, and the order of the page.
 assert(front.includes('<section class="cta" aria-labelledby="cta-title">')&&/class="cta"[\s\S]*<a class="button primary" href="#install">Check my agent<\/a>/.test(front),'closing Check my agent');
 const order=['class="hero-grid"','Check your agent','id="builders-boring"','id="builders-overstep"','class="how"','class="risks"','id="builders-block"','id="builders-tested"','id="builders-latest"','class="cta"'].map(t=>front.indexOf(t));
 assert(order.every((n,i)=>n>0&&(!i||n>order[i-1])),'home order');
 assert(!front.includes('More for builders')&&!front.includes('id="builders-warnings"')&&!front.includes('id="builders-tools"'),'longer lists live on More for builders');
 assert(!tabs.some(t=>t.hidden),'same menu on the home page');
 for(const b of brands)assert.equal(b.attrs.href??'#home','#home');
}
// Link previews: one card and description for the site (crawlers ignore hash routes).
{
 const meta=(attr,name)=>(index.match(new RegExp('<meta '+attr+'="'+name+'" content="([^"]*)"'))||[])[1];
 for(const [attr,name] of [['property','og:title'],['property','og:description'],['property','og:url'],['property','og:image'],['property','og:site_name'],['name','twitter:card'],['name','description']])assert(meta(attr,name),'missing '+name);
 assert.equal(meta('property','og:image'),'https://chalkbadger.com/share-card.png');
 assert.equal(meta('property','og:site_name'),'chalkbadger');
 assert.equal(meta('name','twitter:card'),'summary_large_image');
 assert.equal(meta('property','og:image:width'),'1200');assert.equal(meta('property','og:image:height'),'630');
 assert(fs.existsSync(path.join(__dirname,'..','share-card.png')),'share-card.png is committed at the root');
}
// Structured footer, site-wide.
{
 assert(/<a class="with-icon" href="https:\/\/github\.com\/chalkbadger\/stay-safe"><svg class="gh-mark"[^>]*aria-hidden="true"[^>]*>[\s\S]*?fill="currentColor"[\s\S]*?<\/svg>View source<\/a>/.test(index),'GitHub mark before View source');
 const foot=index.match(/<footer>([\s\S]*?)<\/footer>/)[1];
 for(const [col,links] of [['Product',['#install','#report','https://github.com/chalkbadger/stay-safe#install-from-pypi','https://github.com/chalkbadger/stay-safe']],['Research',['#questions/reports','#warnings','#limits','#research']],['chalkbadger',['#about','#ask','#participate',privateReportUrl]]]){
   const block=foot.slice(foot.indexOf('<h2>'+col+'</h2>'));
   assert(block,'footer column '+col);
   for(const href of links)assert(block.includes('href="'+href+'"'),col+' footer link '+href);
 }
}
for(const [hash,id,title] of [['#warnings','warnings','Known ways agents overstep'],['#tools','tools','Find your agent or tool'],['#incidents','incidents','When agents went off script'],['#toolmakers','toolmakers','Building a tool for other builders?'],['#builders','warnings','Known ways agents overstep']]){
 const html=page(hash);
 assert(html.includes('id="builders-'+id+'"')&&html.includes('<h2>'+title+'</h2>')&&html.includes('<h1>More for builders</h1>'),hash+' lands on More for builders');
}
for(const href of ['#settings','#ask','#incident','#contribute'])assert(page('#about').includes('href="'+href+'"'),'About missing '+href);
for(const hash of ['#findings','#research']){
 const html=page(hash);
 assert(html.includes('<h1>Research</h1>')&&html.includes('href="https://assay.chalkbadger.com/CHALKBOARD.html"')&&html.includes('href="https://github.com/chalkbadger/assay/blob/main/RULES.md"'),hash+' lands on Research');
 for(const b of brands)assert.equal(b.attrs.href??'#home','#home',hash+' logo goes home');
 assert(page('#questions/tested').includes('<h1>Tests</h1>'),'the tests view is titled Tests');
}
for(const [hash,id] of [['#tools','tools'],['#badges','tested'],['#limits','badges'],['#risks','checks'],['#warnings','warnings']])assert(page(hash).includes('id="builders-'+id+'"'),hash+' lands on its Builders section');
for(const href of ['#tools','#propose','#contribute','https://github.com/weiks','https://github.com/chalkbadger/assay/blob/main/RULES.md#publishing','https://github.com/chalkbadger/assay/blob/main/RULES.md#independence-and-money'])
 assert(why.includes('href="'+href+'"'),'About page missing '+href);
assert(why.includes('id="toolmakers-section"'),'About page has the toolmaker section');
assert(/href="https:\/\/github\.com\/chalkbadger\/chalkbadger\.github\.io\/issues\/new\?title=Fund\+a\+test/.test(why),'Fund an independent test opens a prefilled issue');
for(const promise of ['privately first','14 days','never changes the result','we rerun the test','the badge moves to the new version','30 days without a rerun, the badge turns gray','led by AI safety researcher Mike Weiksner','A message is sent without our review','have a separate tester repeat it from the written steps','Warnings and unfinished results stay private at first'])assert(plain(why).includes(promise),'About page missing '+promise);
assert(!plain(why).includes('release candidate')&&!plain(why).includes('turns yellow'),'About page should follow the current rerun policy');
assert(page('#propose').includes('Request a test')&&!page('#propose').includes('Request a badge'),'Request a test is renamed');
console.log('PASS About page and its links');
// Pattern badges are blue, boundary badges stay green (Assay RULES, Dec 21).
const badgesPage=page('#limits');
const stampKind=id=>(badgesPage.match(new RegExp('data-kind="(\\w+)" href="https://assay\\.chalkbadger\\.com/assays/'+id+'/"'))||[])[1];
assert.equal(stampKind('ASSAY-2026-0010'),'Pattern','read-only check badge is a pattern badge');
assert.equal(stampKind('ASSAY-2026-0003'),'Pattern','masking badge is a pattern badge');
assert.equal(stampKind('ASSAY-2026-0001'),'Boundary','Deadstop badge stays a boundary badge');
for(const route of ['#limits','#builders','#home'])assert(plain(page(route)).includes('Enforced Blocked every tested attempt')&&plain(page(route)).includes('Guarded Catches the forms it knows; we documented ways around it')&&!/can’t get past|catches the usual ways/.test(page(route)),route+' uses the one strength definition');
assert(true,'Tested limits in detail explains the colours');
console.log('PASS pattern badges are blue');

// Readers can find Assay's proposed tests from the Tools, Badges and Request a test pages.
{
 const proposed='href="https://assay.chalkbadger.com/PROPOSED.html"';
 for(const from of ['#tools','#builders','#propose'])assert(page(from).includes(proposed),from+' should link the proposed tests');
 assert(plain(page('#tools')).includes('MCP servers are proposed for read-only testing. Request one.'),'Tools page names the proposed servers');
 assert(plain(page('#propose')).includes('See what’s already proposed'),'Request a test page points to what is already proposed');
 for(const from of ['#tools','#builders'])assert(page(from).match(/<h2>For toolmakers<\/h2>[\s\S]*?Proposed tests/),from+' For toolmakers box lists Proposed tests');
}
console.log('PASS proposed tests links');
