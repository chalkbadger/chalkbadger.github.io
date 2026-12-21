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
const bundle = offline ? 'preview.html' : process.argv[3] || (process.argv[2] ? '' : 'preview.html');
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
for (const key of ['questions','tools','badges','warnings']) assert(tabs.some(t=>t.dataset.tab===key && t.url==='#'+key),'missing '+key+' link');
const location=offline?{protocol:'file:',hostname:'',hash:''}:{protocol:'https:',hostname:'chalkbadger.github.io',hash:'#questions'};
const history={replaceState(_s,_t,url){assert(!offline,'local files cannot replace browser history');location.hash=url;}};
const document={querySelector(q){return q==='#search'?input:q==='.skip'?skip:null;},querySelectorAll(q){return q==='[data-tab]'?tabs:[];},getElementById(id){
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
assert.equal(navHTML.match(/data-tab=/g).length,5);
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
console.log('PASS Four collections, separate Ask action, and contextual GitHub drafts without search terms or local paths');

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

// A maker with a current result and no README badge sees how to place it (#5).
const badgeSnippet=/\[!\[([^\]]+)\]\(https:\/\/img\.shields\.io\/endpoint\?url=https:\/\/assay\.chalkbadger\.com\/badges\/(ASSAY-\d{4}-\d{4})\.json\)\]\(([^)\s]+)\)/g;
const allAssays=JSON.parse(run('JSON.stringify(Object.values(assays))'));
const currentFor=tool=>allAssays.filter(a=>a.tool===tool&&a.badge?.status==='Current');
for(const tool of ['agentgateway','codex','composio','prismor']){
 const html=page('#tools/'+tool), current=currentFor(tool);
 assert(current.length&&current.every(a=>!a.placement),tool+' should have a current assay and no README badge');
 assert(html.includes('<h2>Are you the maker?</h2>'),tool+' missing maker box');
 assert(!html.includes('href="#propose/'+tool+'"'),tool+' should not ask the maker to request a badge it holds');
 const snippets=Array.from(html.matchAll(badgeSnippet));
 assert.deepEqual(snippets.map(m=>m[2]),current.map(a=>a.id),tool+' needs one snippet per current assay');
 for(const a of current){
   assert(html.includes('href="'+a.url+'"')&&html.includes('href="https://github.com/chalkbadger/assay/issues/new?title='+a.id+'%20review"'),a.id+' review links');
   assert(html.includes(a.badge.caption),a.id+' caption');
 }
 assert(plain(html).includes('When you ship a new release, we rerun the assay on it.'),tool+' should say how the badge stays current');
 assert(!plain(html).includes('release candidate'),tool+' should not promise release-candidate testing');
 assert(html.includes('href="https://github.com/chalkbadger/assay/blob/main/RULES.md#showing-your-badge"'),tool+' placement guidelines');
}
assert(page('#tools/prismor').includes('enrolled machines'),'Prismor’s enforce-rules caption must name enrolled machines');
for(const tool of ['deadstop','cursor']){
 const html=page('#tools/'+tool);
 assert(!html.includes('Are you the maker?')&&!html.match(badgeSnippet),tool+' should keep the Contribute box');
 assert(html.includes('<h2>Contribute</h2>')&&html.includes('href="#propose/'+tool+'"')&&html.includes('href="#contribute/tools/'+tool+'"'),tool+' Contribute box');
}
assert(currentFor('deadstop').some(a=>a.placement)&&!currentFor('cursor').length);
console.log('PASS maker box for current results without a README badge');

// Makers can read why their tool was tested without leaving the site (#6).
for(const from of ['#propose','#tools','#badges','#tools/agentgateway','#tools/prismor'])assert(page(from).includes('href="#about"'),from+' should link the About page');
assert(index.includes('href="#about"'),'header and footer link the About page');
const why=page('#about');
assert.equal(tabs.filter(t=>t.attrs['aria-current']==='page').map(t=>t.url).join(),'#about','About page selects its tab');
assert.equal(page('#toolmakers'),why,'#toolmakers keeps working and shows the About page');
for(const href of ['#tools','#propose','#settings','#ask','#incident','#contribute','#toolmakers','https://github.com/weiks','https://github.com/chalkbadger/assay/blob/main/RULES.md#publishing','https://github.com/chalkbadger/assay/blob/main/RULES.md#independence-and-money'])
 assert(why.includes('href="'+href+'"'),'About page missing '+href);
assert(why.includes('id="toolmakers-section"'),'About page has the toolmaker section');
assert(/href="https:\/\/github\.com\/chalkbadger\/chalkbadger\.github\.io\/issues\/new\?title=Fund\+a\+test/.test(why),'Fund an independent test opens a prefilled issue');
for(const promise of ['privately first','14 days','never changes the result','we rerun the test','the badge moves to the new version','30 days without a rerun, the badge turns gray','led by AI safety researcher Mike Weiksner','A message is sent without our review','have a separate tester repeat it from the written steps','Warnings and unfinished results stay private at first'])assert(plain(why).includes(promise),'About page missing '+promise);
assert(!plain(why).includes('release candidate')&&!plain(why).includes('turns yellow'),'About page should follow the current rerun policy');
assert(page('#propose').includes('Request a test')&&!page('#propose').includes('Request a badge'),'Request a test is renamed');
console.log('PASS About page and its links');
// Pattern badges are blue, boundary badges stay green (Assay RULES, Dec 21).
const badgesPage=page('#badges');
const stampKind=id=>(badgesPage.match(new RegExp('data-kind="(\\w+)" href="https://assay\\.chalkbadger\\.com/assays/'+id+'/"'))||[])[1];
assert.equal(stampKind('ASSAY-2026-0010'),'Pattern','read-only check badge is a pattern badge');
assert.equal(stampKind('ASSAY-2026-0003'),'Pattern','masking badge is a pattern badge');
assert.equal(stampKind('ASSAY-2026-0001'),'Boundary','Deadstop badge stays a boundary badge');
assert(plain(badgesPage).includes('Blue badges are patterns'),'Badges page explains the colours');
console.log('PASS pattern badges are blue');

// Readers can find Assay's proposed tests from the Tools, Badges and Request a test pages.
{
 const proposed='href="https://assay.chalkbadger.com/PROPOSED.html"';
 for(const from of ['#tools','#badges','#propose'])assert(page(from).includes(proposed),from+' should link the proposed tests');
 assert(plain(page('#tools')).includes('MCP servers are proposed for read-only testing. Request one.'),'Tools page names the proposed servers');
 assert(plain(page('#propose')).includes('See what’s already proposed'),'Request a test page points to what is already proposed');
 for(const from of ['#tools','#badges'])assert(page(from).match(/<h2>For toolmakers<\/h2>[\s\S]*?Proposed tests/),from+' For toolmakers box lists Proposed tests');
}
console.log('PASS proposed tests links');
