'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const offline = process.argv.includes('--offline');
const dist = path.resolve(offline ? 'dist' : process.argv[2] || 'dist');
const file = f => fs.readFileSync(path.join(dist,f),'utf8');
const index = file('index.html');
const scripts = Array.from(index.matchAll(/<script src="(?:\.\/)?([^"]+)"><\/script>/g),m=>file(m[1]));
assert(scripts.length>=2,'guide and application scripts available');
const bundle = offline ? 'preview.html' : process.argv[3] || (process.argv[2] ? '' : 'preview.html');
if (bundle && bundle!=='-'){
  const content=fs.readFileSync(bundle,'utf8');
  assert.deepEqual(Array.from(content.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]),scripts,'embedded scripts match dist files');
  assert(content.includes(file('style.css')),'embedded styles match dist files');
  assert(content.includes(index.match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)[0]),'embedded navigation matches dist files');
}
const element=()=>({attrs:{},handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(name,value){this.attrs[name]=value;},removeAttribute(name){delete this.attrs[name];},focus(){},scrollIntoView(){}});
const input=element(),skip=element(),main={...element(),innerHTML:'',querySelector(tag){
 const found=this.innerHTML.match(new RegExp('<'+tag+'(?: [^>]*)?>([\\s\\S]*?)</'+tag+'>'));return found?{textContent:found[1].replace(/<[^>]*>/g,'')}:null;
}};
const tabs=Array.from(index.matchAll(/<a[^>]*href="#([^"]+)"[^>]*data-tab="([^"]+)"[^>]*>([^<]*)<\/a>/g),m=>({...element(),url:'#'+m[1],dataset:{tab:m[2]},label:m[3]}));
for (const key of ['questions','tools','badges','warnings']) assert(tabs.some(t=>t.dataset.tab===key && t.url==='#'+key),'missing '+key+' link');
const location=offline?{protocol:'file:',hostname:'',hash:''}:{protocol:'https:',hostname:'chalkbadger.github.io',hash:'#questions'};
const history={replaceState(_s,_t,url){assert(!offline,'local files cannot replace browser history');location.hash=url;}};
const document={querySelector(q){return q==='#search'?input:q==='.skip'?skip:null;},querySelectorAll(q){return q==='[data-tab]'?tabs:[];},getElementById(id){
 if(id==='main')return main;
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
   assert.equal(current[0].url,hash.split(/[\/?]/)[0],hash+' wrong tab');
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
 if(hash.startsWith('#questions/')&&hash.split('/').length===3)assert(html.includes('id="reply-'+hash.split('/')[2]+'"'),hash);
 for(const [,href] of html.matchAll(/href="([^"]+)"/g)){
   if(href.startsWith('#')){if(href!=='#main')routes.add(href);continue;}
   const link=new URL(href);assert(['mailto:','https:'].includes(link.protocol),href);links.add(href);
 }
}
const qs=run('cases.map(q=>q.id)'), tools=run('Object.keys(toolsIndex)'), badges=run('Object.values(assays).filter(a=>a.badge)');
assert(qs.length && tools.length && badges.length);
for(const id of qs)assert(pages.get('#questions').includes('href="#questions/'+id+'"'),'missing question '+id);
for(const id of tools)assert(pages.get('#tools').includes('href="#tools/'+id+'"'),'missing tool '+id);
for(const a of badges){
 const card=pages.get('#badges');for(const s of [a.id,a.url,a.badge.message,a.badge.status])assert(card.includes(s),a.id+' missing '+s);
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
const warn=pages.get('#warnings');
assert(/warning/i.test(plain(warn)),'missing warnings heading');
console.log('PASS',offline?'offline':'hosted',routes.size,'routes,',links.size,'link formats,',qs.length,'questions,',tools.length,'tools,',badges.length,'badges and',run('cases.flatMap(incidents).length'),'reports');
assert(search('#tools','OpenCode').includes('#tools/opencode'));
assert(!search('#tools','OpenCode').includes('#tools/codex'));
const publicIds=run('warnings.map(w=>w.id)');
for(const id of publicIds){
 const record=run('warnings.find(w=>w.id==='+JSON.stringify(id)+')');
 const detail=page('#warnings/'+id);
 const active=record.status==='Open';
 assert(warn.includes('#warnings/'+id));
 assert(detail.includes(record.title)&&detail.includes(record.source)&&detail.includes(active?record.action:record.resolution),id+' public detail');
 for(const tool of tools)assert.equal(page('#tools/'+tool).includes('#warnings/'+id),active&&record.tool===tool);
 for(const q of record.related||[])assert.equal(page('#questions/'+q).includes('#warnings/'+id),active);
}
assert(!index.includes('TEST-001')&&!scripts.some(s=>s.includes('TEST-001')),'synthetic warning was included in the preview');
run('warnings.splice(0,warnings.length)');
const empty=plain(page('#warnings'));
assert(/(?:no|zero|0|haven[’\x27]t|yet|none|empty|nothing|don[’\x27]t|didn[’\x27]t)\b/i.test(empty),'empty state missing');
assert(/(?:not|doesn[’\x27]t|isn[’\x27]t|can[’\x27]t|un(?:check|test)|cannot|unknown|no assurance|coverage|check(?:ed)? every|guarantee|never)/i.test(empty),'empty state must not imply safety');
assert(/unchecked/i.test(plain(page('#tools'))),'tools must identify unchecked records');
const mock={id:'TEST-001',tool:'codex',title:'Example risk',affected:'Example setup',impact:'Example consequence',action:'Example mitigation',source:'https://example.org/notice',by:'Example',checked:'17 Dec 2026',status:'Open'};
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
assert(/unchecked/i.test(entry(page('#tools'),'claude')),'unconfirmed reports alone must not count as warnings');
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
 const url=new URL(draft.match(/href="(mailto:[^"]+)">Draft my email/)[1]);
 assert(url.searchParams.get('subject').includes(item.topic));
 assert(url.searchParams.get('body').includes(item.topic));
 if(offline)assert(!/file:|localhost|127\.0\.0\.1|\/Users\//i.test(url.searchParams.get('body')));
 else assert(url.searchParams.get('body').includes('https://chalkbadger.github.io/'+item.hash));
 assert(draft.includes('href="'+item.hash+'"'));
}
const generic=page('#ask');
assert(generic.includes('Ask by email')&&generic.includes('Draft my email')&&generic.includes('Nothing is sent'));
console.log('PASS Four collections, separate Ask action, all contextual requests return to their source and include it in the email draft, plus generic Ask and no search-term carryover');

// Walk the public contribution flow without sending a message or filing an issue.
function draft(html, label) {
 const anchor = Array.from(html.matchAll(/href="([^"]+)"[^>]*>([^<]+)<\/a>/g)).find(m=>m[2]===label);
 assert(anchor, 'No draft for '+label);
 return new URL(anchor[1]);
}
for(const a of badges){
 const reproduction=page('#reproduce/'+a.id), challenge=page('#challenge/'+a.id);
 const email=draft(reproduction,'Draft my reproduction');
 assert.equal(email.protocol,'mailto:');
 assert(email.searchParams.get('subject').includes(a.id));
 for(const field of [a.id,a.url,a.setup,'What I observed']) assert(email.searchParams.get('body').includes(field));
 assert(challenge.includes('security findings privately'));
 if(a.challenge.startsWith('https://github.com/')&&a.challenge.includes('/issues/new')){
   const issue=draft(challenge,'Draft a public GitHub issue');
   assert(issue.searchParams.get('title').includes(a.id));
   assert(issue.searchParams.get('body').includes(a.id));
   assert.equal(issue.pathname,new URL(a.challenge).pathname);
 }
}
for(const q of run('cases')){
 const contribute=draft(page('#contribute/questions/'+q.id),'Draft my contribution');
 assert(contribute.searchParams.get('subject').includes(q.title));
 const request=draft(page('#propose/questions/'+q.id),'Draft a badge request');
 assert(request.searchParams.get('body').includes(q.next));
}
assert(page('#challenge/unknown').includes('Result not found'));
assert(!page('#questions?q=%3Cimg%20src%3Dx%3E').includes('<img src=x>'));
console.log('PASS badge requests, assay contributions, reproductions and scoped challenges');

// Snapshot a current decision, then change one field and inspect every derived view.
const example=run('featured[0]');
if(example){
 const [id,headline]=example;
 const q=run('findQuestion('+JSON.stringify(id)+')');
 const a=run('assays['+q.tested+']');
 const status=a.badge.status;
 a.badge.status='Current';
 assert(page('#questions').includes(headline));
 assert(page('#questions/tested').includes('#questions/'+id+'"'));
 for(const state of ['Under review','Out of date','Withdrawn']){
   a.badge.status=state;
   assert(!page('#questions').includes(headline));
   assert(!page('#questions/tested').includes('#questions/'+id+'"'));
   assert(!search('#questions','badges').includes('#questions/'+id+'"'));
   for(const route of ['#questions/'+id+'/test','#tools/'+a.tool,'#badges?q='+a.id]){
     const html=page(route);
     assert(html.includes(state)&&html.includes(a.history),route+' missing status and history');
     assert(!html.includes(a.result),route+' stale result');
     for(const advice of q.answers)assert(!html.includes(advice.title),route+' stale advice');
   }
   for(const advice of q.answers)assert(page('#questions/'+id+'/'+advice.key).includes('id="reply-'+advice.key+'"'));
 }
 a.badge.status=status;
 console.log('PASS review, expiry and withdrawal across featured content, filters, tool, badge, question and old answer links');
}
