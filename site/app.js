'use strict';
const main=document.getElementById('main');
const privateReportUrl=document.getElementById('security-report').getAttribute('href');
const publicIssues=gh+'chalkbadger/chalkbadger.github.io/issues';
const link=(url,text)=>'<a href="'+url+'">'+text+'</a>';
// Assay's public list of proposed tests.
const proposedTests='https://assay.chalkbadger.com/PROPOSED.html';
const questionUrl=q=>'#questions/'+q.id;
const toolUrl=id=>'#tools/'+id;
const testIds=id=>Object.keys(assays).map(Number).filter(n=>assays[n].tool===id);
const textCount=(n,noun)=>n+' '+noun+(n===1?'':'s');
const board=ass+'CHALKBOARD.html';
const sourceUrl=o=>o.url||issue(toolsIndex[o.tool].repo,o.n);
const sourceName=o=>o.label||toolsIndex[o.tool].name+' #'+o.n;
function snippets(links) {
  return '<div class="refs">'+links.filter(Boolean).join('')+'</div>';
}
function section(title,body,cls='') {
  return '<section class="section '+cls+'"><h2>'+title+'</h2>'+body+'</section>';
}
function crumb(name,url){
  return '<p class="crumb">'+link(url,name)+'</p>';
}
function layout(title,body,side,before=''){
  return '<div class="columns"><div class="content">'+before+'<h1>'+title+'</h1>'+body+'</div>'+(side?'<aside>'+side+'</aside>':'')+'</div>';
}
function press(title,url,cls=''){
  return '<a class="action '+cls+'" href="'+url+'">'+title+'</a>';
}
const publicNotice='<!-- This issue is public. Keep credentials, private settings, customer data and undisclosed vulnerabilities out of it. -->';
function issueUrl(destination,title,context,questions){
  const url=new URL(destination);
  const prompts=questions.map(question=>'**'+question+'**');
  url.searchParams.set('title',title);
  url.searchParams.set('body',[publicNotice,...context.filter(Boolean),...prompts].join('\n\n')+'\n\n');
  return url.href.replaceAll('&','&amp;');
}
function repositoryForm(draft){
  return '<form class="repo-form" data-draft="'+draft+'">'+
    '<label for="repo-link">Public GitHub link</label>'+
    '<input id="repo-link" type="url" required maxlength="600" autocomplete="off" spellcheck="false" aria-describedby="repo-help" placeholder="https://github.com/owner/project/…">'+
    '<p id="repo-help" class="small">Use a public issue, comment, pull request, file or release. Check that the link opens when signed out.</p>'+
    '<button type="submit" class="action">Continue to GitHub</button></form>';
}
function linkedDraft(draft,value){
  // A link is evidence inside a draft. Never navigate to or fetch the pasted URL.
  const link=value.trim();
  if(link.length>600||!/^https:\/\/github\.com\/[a-z0-9-]+\/[a-z0-9_.-]+(?:[\/#]|$)/i.test(link)||
    /[\s?\\<>]|\/(?:\.|%2e){1,2}(?:\/|#|$)|%0[ad]/i.test(link))return null;
  let source;
  try{source=new URL(link);}catch{return null;}
  const [,owner,repo]=source.pathname.split('/');
  if(!owner||!repo||source.hostname!=='github.com'||source.username||source.password)return null;
  const url=new URL(draft);
  if(url.origin!=='https://github.com'||!url.pathname.endsWith('/issues/new'))return null;
  if(url.searchParams.get('title')==='Suggest work')url.searchParams.set('title','Suggest work — '+owner+'/'+repo);
  url.searchParams.set('body',url.searchParams.get('body').replace(publicNotice,()=>publicNotice+'\n\n**Original work**\n'+source.href));
  return url.href;
}
function draftNotice(){
  return '<p class="small submission-note"><strong>GitHub issues are public.</strong> Review the draft before posting. Leave out credentials, customer data and private settings. '+securityGuidance+'</p>';
}
function publicDraft(title,context,questions,destination=publicIssues+'/new',linkQuestions){
  const url=new URL(destination);
  if(url.hostname!=='github.com'||!url.pathname.endsWith('/issues/new')){
    return '<p class="small submission-note">'+securityGuidance+'</p><p class="send-response">'+
      press('Open the issuer’s challenge page',url.href.replaceAll('&','&amp;'))+'</p>';
  }
  const draft=issueUrl(destination,title,context,questions);
  const linked=issueUrl(destination,title,context,linkQuestions||['What does the linked work show?','Relevant version or setup','Who should we credit?']);
  return draftNotice()+'<p class="send-response">'+press('Draft an issue on GitHub',draft)+'</p>'+
    '<details class="repo-option"><summary>Link work from your repository</summary>'+repositoryForm(linked)+'</details>';
}
function repositorySuggestion(){
  const draft=issueUrl(publicIssues+'/new','Suggest work',[],
    ['What does this show?','Related finding or assay ID, if any','Who should we credit?']);
  return layout('Suggest work from your repository',
    '<p class="lead">Keep your report, test or badge in your own repository. Share a link and tell us what it shows.</p>'+
    draftNotice()+repositoryForm(draft),
    section('How we use your work','<p>We review the evidence and link to the original author. You keep maintaining the work in your repository.</p>')+
    section('Challenging a result?', '<p>Start with the '+link('#badges','published badge')+' so your evidence goes to the issuer with the assay ID.</p>'),
    crumb('Contribute','#participate'));
}
const reportedTools=q=>[q.tool,...(q.alsoTools||[])].filter(Boolean);
const actualReports=id=>cases.filter(q=>!q.tested&&reportedTools(q).includes(id));
const projectUrl=tool=>tool.url||gh+tool.repo;
const toolLink=id=>link(toolUrl(id),toolsIndex[id].name);
const warningUrl=w=>'#warnings/'+w.id;
const openWarnings=id=>warnings.filter(w=>w.tool===id&&w.status==='Open');
const warningName=w=>w.scope||toolsIndex[w.tool]?.name||'Across tools';
const warnLink=(w,label=w.title)=>'<a class="warnlink" href="'+warningUrl(w)+'">'+label+'</a>';
function toolStatus(id){
  const open=openWarnings(id), tests=testIds(id);
  const issued=tests.filter(n=>assays[n].badge?.status==='Current').length;
  const alerts=open.length===1?warnLink(open[0],'1 warning: '+warningName(open[0])):
    open.length?link('#warnings?q='+encodeURIComponent(toolsIndex[id].name),textCount(open.length,'warning')):'';
  const badges=issued?link(badgeUrl(toolsIndex[id].name),textCount(issued,'badge')):
    tests.length===1&&!assays[tests[0]].badge&&assays[tests[0]].readOnly?.verdict==='Warning'?'<a class="warnlink" href="'+toolUrl(id)+'">Read-only warning</a>':
    tests.length?link(toolUrl(id),tests.length===1?(assays[tests[0]].badge?.status||'Test on file'):textCount(tests.length,'assay record')):'';
  return [alerts,badges,!alerts&&!badges?'Unchecked':''].filter(Boolean);
}
const findQuestion=id=>cases.find(q=>q.id===id)||cases.find(q=>q.incidentId&&q.incidentId.toLowerCase()===id?.toLowerCase());
const activeResult=a=>!!a&&(!a.badge||a.badge.status==='Current');
const hasTest=q=>activeResult(assays[q.tested]);
const archived=q=>q.tested&&!hasTest(q);
const decision=a=>a.id+': '+a.badge.status+'. See the dated decision before relying on this result.';
const outcome=a=>activeResult(a)?a.result:decision(a);
const headline=q=>archived(q)?assays[q.tested].id+' ('+assays[q.tested].badge.status+')':q.title;
const listingUrl=(topic,view)=>'#questions'+(topic?'/topic/'+topic:'')+(view?'/'+view:'');
const findingFor=a=>cases.find(q=>q.tested&&assays[q.tested]===a);
function line(items){
  return '<div class="byline">'+items.filter(Boolean).map(s=>'<span>'+s+'</span>').join('')+'</div>';
}
function credit(q){
  const a=assays[q.tested];
  if(a)return line(['Assay by <strong>'+a.tester+'</strong>',link(a.url,toolsIndex[a.tool].name+' '+a.id),q.date]);
  if(q.authors){
    const role=q.role||'Research by';
    const author='<strong>'+link(sourceUrl(q),q.authors)+'</strong>';
    return line([role+' '+author,q.label,q.date||'Date unknown']);
  }
  return line(['Reported by <strong>'+link(q.quoteUrl||sourceUrl(q),'@'+q.by)+'</strong>',link(sourceUrl(q),sourceName(q)+' on GitHub'),q.date]);
}
const excerpt=q=>q.quote?'<blockquote cite="'+q.quoteUrl+'">“'+q.quote+'”</blockquote>':'';
const evidenceLabels={Reported:'Reported condition',Partial:'Partial evidence',Inferred:'Proposed explanation',Unknown:'Setting unknown'};
function settingLine(q){
  const i=q.incident;
  if(!i)return '';
  const qualifier=i.confidence==='Reported'?'':' ('+evidenceLabels[i.confidence]+')';
  return '<p class="meta">'+i.control+qualifier+'</p>';
}
const openTest=q=>!archived(q)&&q.followups.find(f=>f.kind==='test');
function questionRow(q,tag='h2',showTest=false){
  const a=assays[q.tested];
  const more=showTest?'<p class="prompt">'+link('#contribute/questions/'+q.id,openTest(q).label)+'</p>':
    a?'<p class="meta">'+a.setup+'</p>':(excerpt(q)||settingLine(q));
  return '<article class="entry record">'+credit(q)+'<'+tag+'>'+link(questionUrl(q),headline(q))+'</'+tag+'>'+more+'</article>';
}
const tabs=[['','All findings'],['reports','Reports'],['tested','Tests'],['unanswered','Open tests']];
function viewState(){
  const [,key,topic,subview]=route();
  const scoped=key==='topic'&&Object.hasOwn(topics,topic);
  const view=scoped?subview:key;
  return {topic:scoped?topic:'',view:view==='most-reported'?'reports':tabs.some(t=>t[0]===view)?view:''};
}
function ordered(view,query='',topic=''){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=cases.filter(q=>{
    if(topic&&q.topic!==topic)return false;
    if(view==='reports'&&q.kind==='Assay')return false;
    if(view==='unanswered'&&!openTest(q))return false;
    if(view==='tested'&&!hasTest(q))return false;
    const a=assays[q.tested];
    const i=q.incident;
    const fields=[headline(q),q.kind,q.label,topics[q.topic],q.date,...reportedTools(q).map(id=>toolsIndex[id].name),
      q.incidentId,i?.control,i?.what,i?.condition,i?.repair,i?.harness,i?.confidence,
      ...(q.refs||[]).map(([name])=>name),
      q.by&&'@'+q.by,q.n&&'#'+q.n,q.authors,q.quote,a?.setup,a?.badge?.status,
      !archived(q)&&[q.context,q.analysis,q.action,q.scope,q.keywords,a?.measurements?.interpretation,a?.result,a?.badge?.message,
        ...q.followups.map(f=>f.label)].join(' ')].filter(Boolean).join(' ').toLowerCase();
    return words.every(w=>/^i\d+$/.test(w)?q.incidentId?.toLowerCase()===w:
      /^badges?$/.test(w)?!!a?.badge&&hasTest(q):fields.includes(w));
  });
  return view?matches.sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)):matches;
}
const pageSize=25;
const pageNumber=()=>Math.max(1,parseInt(new URLSearchParams(here().split('?')[1]).get('page'),10)||1);
function rowList(view,query,topic,requested=1){
  const shown=ordered(view,query,topic);
  if(!shown.length)return '<p class="found">No matches in this view. '+link('#questions','All findings')+'</p>';
  const pages=Math.ceil(shown.length/pageSize),page=Math.min(pages,requested),start=(page-1)*pageSize;
  const items=shown.slice(start,start+pageSize);
  const to=n=>listingUrl(topic,view)+'?page='+n+(query?'&amp;q='+encodeURIComponent(query):'');
  const previous=page>1?link(to(page-1),'Previous'):'';
  const next=page<pages?link(to(page+1),'Next'):'';
  const summary=pages>1?(start+1)+'–'+(start+items.length)+' of '+shown.length:textCount(shown.length,'finding');
  const pagination=pages>1?'<nav class="pagination" aria-label="Result pages">'+previous+'<span>Page '+page+' of '+pages+'</span>'+next+'</nav>':'';
  return '<p class="found">'+summary+(query?'. '+link(listingUrl(topic,view),'Clear search'):'')+'</p>'+
    items.map(q=>questionRow(q,'h2',view==='unanswered')).join('')+pagination;
}
function topicList(active,view){
  const group=ordered(view);
  const rows=Object.entries(topics).map(([key,name])=>{
    const n=group.filter(q=>q.topic===key).length;
    const range=view==='reports'&&topicRanges[key]?'<p class="topic-range">'+topicRanges[key]+'</p>':'';
    return n?'<li><a href="'+listingUrl(key,view)+'"'+(key===active?' aria-current="page"':'')+'>'+name+' <span>'+n+'</span></a>'+range+'</li>':'';
  }).join('');
  return '<ul class="topics">'+rows+'</ul>';
}
function comparison(){
  const items=spotlight.findings.map(findQuestion);
  if(!items.length||!items.every(hasTest))return '';
  return section(spotlight.title,'<p>'+spotlight.text+'</p>'+
    snippets(items.map(q=>link(questionUrl(q),toolsIndex[q.tool].name))),'comparison');
}
// Tests that ran on several tools: what held, what didn't, and what each test took from the one before.
const promiseTools=p=>p.assays.map(id=>Object.values(assays).find(a=>a.id===id));
function sharedTests(){
  const result=a=>a.badge?a.badge.status==='Current'?'Held':a.badge.status:'Did not hold';
  return section('One promise, tested across tools','<p>Tools make the same promises. We reuse our tests from one tool to the next, and add what we learn.</p>'+
    promises.map(p=>{
      const tested=promiseTools(p),results=[...new Set(tested.map(result))];
      return '<h3>“'+p.title+'”</h3><p><strong>'+textCount(tested.length,'tool')+' tested.</strong> '+
        results.map(r=>r+': '+tested.filter(a=>result(a)===r).map(a=>link(a.url,toolsIndex[a.tool].name)).join(', ')+'.').join(' ')+'</p>'+
        '<ul><li><strong>Started with:</strong> '+p.started+'</li><li><strong>Reused:</strong> '+p.reused+' '+link(p.evidence,p.evidenceLabel)+'</li>'+
        (p.added?'<li><strong>Added along the way:</strong> '+p.added+'</li>':'')+'</ul>';
    }).join('')+
    '<p>Each result covers one version and setup. '+link(rules+'#challenges','Think we missed something? Challenge a result.')+'</p>','shared-tests');
}
// One line on a tool's page for each promise its tests share with other tools.
const sharedLines=id=>promises.filter(p=>promiseTools(p).some(a=>a.tool===id)).map(p=>
  '<p class="meta">We tested “'+p.title+'” on '+textCount(p.assays.length,'tool')+'. '+link('#questions/tested','Compare them')+'</p>').join('');
function research(){
  const {view,topic}=viewState();
  const controls='<nav class="filters" aria-label="Findings">'+tabs.map(([key,name])=>
    '<a href="'+listingUrl(topic,key)+'"'+(key===view?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
  const list=topicList(topic,view);
  const mobile='<details class="mobile-topics"><summary>Browse by topic</summary>'+list+'</details>';
  const extras=topic||view?'':'<div class="home-extras">'+comparison()+warningIndex()+'</div>';
  const side=section('Browse by topic',list,'desktop-topics')+extras+
    section('Source collections',snippets([link(catalog+'incidents.md','Stay Safe incident archive'),link(gh+'chalkbadger/stay-safe/tree/main/incidents','Individual incident files'),link(board,'Assay Chalkboard'),link(rules,'Assay rules')]));
  const meaning=view==='tested'&&!topic?'<p class="lead">An assay is our published test of one claim a tool makes.</p>':'';
  const intro=meaning+(topic&&topicSummaries[topic]?'<p class="topic-summary">'+topicSummaries[topic]+'</p>':'');
  return layout(topic?topics[topic]:view==='tested'?'Tests':'Research',intro+(view==='tested'&&!topic?sharedTests():'')+mobile+controls+
    '<div id="results" aria-live="polite">'+rowList(view,'',topic,pageNumber())+'</div>',side,topic?'<p class="crumb reset-topic">'+link(listingUrl('',view),'All topics')+'</p>':'');
}
const badgeUrl=query=>'#badges?q='+encodeURIComponent(query);
function warningIndex(items=warnings){
  const links=items.filter(w=>w.status==='Open').map(w=>'<li>'+warnLink(w)+'</li>').join('');
  return links?section('Warnings','<ul>'+links+'</ul>'+snippets([link('#warnings','All warnings')])):'';
}
function warningRow(w,tag='h2'){
  const closed=w.status==='Resolved';
  return '<article class="entry caution'+(closed?' resolved':'')+'">'+
    line(['<strong>'+w.status+'</strong>',warningName(w),w.id])+
    '<'+tag+'>'+link(warningUrl(w),w.title)+'</'+tag+'>'+
    '<p>'+w.affected+'</p><p><strong>'+(closed?'Resolution':'What to do')+'</strong> '+(closed?(w.resolution||'See the dated record.'):w.action)+'</p>'+
    link(warningUrl(w),'See the evidence and limits')+'</article>';
}
function warningRows(query,tag='h2'){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matching=warnings.filter(w=>{
    const fields=[w.id,w.status,warningName(w),toolsIndex[w.tool]?.name,w.title,w.affected,w.impact,w.action,w.resolution,w.reported,w.added,w.verified,w.limit,w.origin,w.by].join(' ').toLowerCase().replaceAll('-','');
    return words.every(word=>/^warnings?$/.test(word)||fields.includes(word.replaceAll('-','')));
  });
  const active=matching.filter(w=>w.status==='Open'),resolved=matching.filter(w=>w.status==='Resolved');
  const clear=words.length?'. '+link(here()==='warnings'?'#warnings?q=':'#warnings','Show all warnings'):'';
  return '<p class="found">'+textCount(active.length,'open warning')+clear+'</p>'+
    (active.map(w=>warningRow(w,tag)).join('')||'<p>No open warnings '+(words.length?'match this search.':'are listed.')+' Other setups may be unchecked.</p>')+
    (resolved.length?'<details class="resolved-list"><summary>'+textCount(resolved.length,'resolved warning')+'</summary>'+resolved.map(w=>warningRow(w,tag)).join('')+'</details>':'');
}
const securityGuidance='For confidential reports to chalkbadger, use '+link(privateReportUrl,'Stay Safe’s private GitHub form')+
  '. Report vulnerabilities in other products privately to their makers.';
const privateReport=()=>section('Report a security issue','<p>'+securityGuidance+'</p>');
function singleWarning(id){
  const w=warnings.find(item=>item.id===id);
  if(!w)return layout('Warning not found',link('#warnings','Browse all warnings'),privateReport());
  const closed=w.status==='Resolved';
  const origin=findQuestion(w.origin);
  const originLabel=origin.tested?'Assay '+assays[origin.tested].id:origin.incidentId?'Incident '+origin.incidentId:origin.label;
  const header=line([w.status,w.id,'Warning by '+w.by,'Reviewed '+w.checked]);
  const body=header+'<p class="short">'+w.impact+'</p>'+
    section('Who is affected?','<p>'+w.affected+'</p>')+
    '<span class="anchor" tabindex="-1" id="reply-do"></span>'+section(closed?'Resolution':'What to do','<p>'+(closed?(w.resolution||'See the source for the resolution.'):w.action)+'</p>'+(!closed&&w.advice?'<p>'+w.advice+'</p>':''),closed?'':'safety-action')+
    section(origin.tested?'Where this warning came from':'Who reported it',credit(origin)+
      '<p>'+w.reported+'</p>'+link(questionUrl(origin),originLabel+': '+headline(origin)))+
    section('What we added','<p>'+w.added+'</p>')+
    section('What we independently verified','<p>'+w.verified+'</p><p>'+w.limit+'</p>'+
      snippets([link(w.source,w.sourceLabel||'Original source'),...(w.refs||[]).map(([name,url])=>link(url,name))]));
  const side=(w.tool?section('Tool',toolLink(w.tool)):'')+
    section('Updates',link('#evidence/warnings/'+w.id,'Share a correction or public fix'))+privateReport();
  return layout(w.title,body,side,crumb('Warnings','#warnings'));
}
function assaySources(a){
  const test=a.makerTest, placement=activeResult(a)&&a.placement;
  return [[a.evidence,'Test evidence'],[a.history,'Test history'],
    test&&[test.url,test.author+'’s own test'],test?.review&&[test.review,'Original test review'],
    placement&&[placement.url,placement.host+' README badge']].filter(Boolean).map(([url,label])=>link(url,label));
}
function assayLinks(a){
  const alerts=openWarnings(a.tool).map(w=>'<p>'+warnLink(w,'Warning: '+w.title)+'</p>').join('');
  return alerts+snippets([link(a.url,'Full test, '+a.id),...assaySources(a)])+
    '<details class="respond"><summary>Reproduce or challenge</summary>'+
    snippets([link('#reproduce/'+a.id,'Share a reproduction'),link('#challenge/'+a.id,'Challenge this result')])+'</details>';
}
function resultResponse(type,id){
  const a=Object.values(assays).find(record=>record.id===id);
  if(!a)return layout('Result not found',link('#badges','Find a result'),privateReport());
  const challenge=type==='challenge';
  const title=challenge?'Challenge a result':'Share a reproduction';
  const lead=challenge?'Which part of this claim fails in the tested setup? Send evidence someone else can repeat.':
    'Did you run the same test? Matching results are useful. If yours differed, describe what changed.';
  const prompts=challenge?['Claim I challenge','Version and setup','Steps to repeat','Expected and observed outcomes','Supporting link, if any']:
    ['Version and setup I used','Steps or test link','What I observed','Differences from the original run','How to credit me'];
  const request=findingFor(a)?.followups.find(f=>f.kind===type);
  const context=[a.id,a.url,activeResult(a)&&request?.label,'Tested setup — '+a.setup];
  const draft=publicDraft(challenge?a.id+' challenge':title+' — '+a.id,context,prompts,challenge?a.challenge:undefined,
    [challenge?'Which claim does this challenge?':'Which result did you repeat?','Version and setup','What did you observe?','Who should we credit?']);
  const body='<p class="lead">'+lead+'</p>'+
    section(link(a.url,a.id),'<p>'+(activeResult(a)?a.heading:decision(a))+'</p><p class="meta">'+a.setup+'</p>')+
    section('What to include','<ul>'+prompts.map(p=>'<li>'+p+'</li>').join('')+'</ul>')+draft;
  const other=challenge?link('#reproduce/'+a.id,'Share a reproduction'):link('#challenge/'+a.id,'Challenge a result');
  const side=section('Review the original',snippets([a.evidence&&link(a.evidence,'Test evidence'),a.history&&link(a.history,'Test history'),link(rules+'#challenges','How challenges work')]))+
    section('What happens next?',(challenge?'<p>We record each decision and its reasons under the assay ID.</p>':
      '<p>We review the evidence, credit contributors and link qualifying reruns from the test history.</p>')+other);
  return layout(title,body,side,crumb('Badges',a.badge?badgeUrl(a.id):'#badges'));
}
// The badge as it renders in a README, drawn locally so the page makes no third-party request.
const stamp=a=>'<a class="stamp" data-status="'+a.badge.status+'" data-kind="'+(a.badge.kind||'Boundary')+'" href="'+a.url+'"><span>'+(activeResult(a)?'Assay':a.badge.status)+'</span><span>'+a.badge.message+'</span></a>';
function badgeRows(query,tag='h2'){
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const records=Object.values(assays).filter(a=>{
    if(!a.badge)return false;
    const fields=[a.id,a.issuer,a.tester,toolsIndex[a.tool].name,a.setup,a.heading,a.result,a.badge.message,a.badge.status,badgeGroups[a.badge.group]].join(' ').toLowerCase();
    return words.every(w=>/^badges?$/.test(w)||fields.includes(w));
  });
  const groups=badgeGroups.map((title,index)=>{
    const rows=records.filter(a=>a.badge.group===index).map(a=>{
      const b=a.badge;
      return '<article class="finding award"><h3>'+stamp(a)+'</h3>'+
        line([toolLink(a.tool),b.status,'Issued by '+a.issuer,a.tester!==a.issuer&&'Tested by '+a.tester])+
        '<p>'+outcome(a)+'</p><p class="meta">'+a.setup+'</p>'+assayLinks(a)+'</article>';
    }).join('');
    return rows?'<section class="section claims"><'+tag+'>'+title+'</'+tag+'>'+rows+'</section>':'';
  }).join('');
  const clear=words.length?'. '+link(here()==='badges'?'#badges?q=':'#badges','Show all badges'):'';
  return '<p class="found">'+textCount(records.filter(activeResult).length,'current badge')+(records.some(a=>!activeResult(a))?' and '+textCount(records.filter(a=>!activeResult(a)).length,'historical record'):'')+', checked '+badgeDate+'. '+link(board,'Latest status')+clear+'</p>'+
    (groups||'<p>Try the tool name, wording on the badge or assay ID.</p>');
}
// Builders gather the views research feeds: setup check, warnings, tools, badges and recent incidents.
// The home page installs stay-safe and shows limits that hold; the Builders page keeps the longer lists.
// The home page installs stay-safe and lists what it checks against; More for builders keeps the longer lists.
// One definition of badge strengths, used on every page.
const strengths={Boundary:['Enforced','Blocked every tested attempt'],Pattern:['Guarded','Catches the forms it knows; we documented ways around it']};
const strengthLegend=()=>'<p class="map-legend">'+Object.entries(strengths).map(([kind,[name,meaning]])=>'<span class="key" data-kind="'+kind+'">'+name+'</span> '+meaning).join(' ')+'</p>';
// The home page is its own layout; More for builders (#builders) keeps the maps and the longer lists.
const builderParts=['checks','warnings','tools','badges','incidents','toolmakers'];
const currentBadges=()=>Object.values(assays).filter(a=>a.badge?.status==='Current');
// What stay-safe checks your setup against, from the badges, warnings and tool categories. New records appear as content grows.
function checks(){
  // One chip for all three maps: the tool name on top, the specific line under it, inside the chip.
  // Logo hook: a tool's logo, once we have permission to show it, goes in .tile-logo.
  const chip=(href,kind,name,detail,tool,hidden='')=>'<a class="tile chip-tile" href="'+href+'" data-kind="'+kind+'"'+(tool?' data-tool="'+tool+'"':'')+'>'+
    '<span class="tile-logo" aria-hidden="true"></span><span class="tile-name">'+name+'</span><span class="tile-detail">'+detail+'</span>'+
    (hidden?'<span class="visually-hidden"> ('+hidden+')</span>':'')+'</a>';
  // Tested limits: one panel per need, one chip per tool with its tested claim (the badge message before the version).
  // Colour shows strength; a tool with both strengths in one need shows Enforced.
  const needs=new Map();
  for(const a of currentBadges().sort((x,y)=>x.badge.group-y.badge.group)){
    if(!needs.has(a.badge.group))needs.set(a.badge.group,new Map());
    const tools=needs.get(a.badge.group), prior=tools.get(a.tool), claim=a.badge.message.split(' · ')[0];
    tools.set(a.tool,{enforced:(prior?.enforced)||a.badge.kind!=='Pattern',claims:[...(prior?.claims||[]),claim]});
  }
  const map=[...needs].map(([group,tools])=>{
    const title=badgeGroups[group];
    return '<section class="need" data-group="'+group+'"><h4>'+link('#tools?q='+encodeURIComponent(title),title)+'</h4><div class="tiles">'+
      [...tools].sort((x,y)=>y[1].enforced-x[1].enforced).map(([id,t])=>chip(toolUrl(id),t.enforced?'Boundary':'Pattern',toolsIndex[id].name,t.claims.join('; '),id,t.enforced?'Enforced':'Guarded')).join('')+'</div></section>';
  }).join('');
  // Warnings and safeguards: one panel per kind of risk (riskCategory), one chip per tool the warning affects.
  // A warning with no specific tool gets one chip named for its scope, such as MCP servers.
  const areas=new Map();
  for(const w of warnings.filter(w=>w.status==='Open')){const k=w.riskCategory||warningName(w);if(!areas.has(k))areas.set(k,[]);areas.get(k).push(w);}
  const toolName=w=>toolsIndex[w.tool]?.name||warningName(w);
  const panels=tile=>[...areas].map(([name,items])=>'<section class="need" data-area="'+name+'"><h4>'+name+'</h4><div class="tiles">'+items.map(tile).join('')+'</div></section>').join('');
  const open=panels(w=>chip(warningUrl(w),'Warning',toolName(w),w.risk||w.title,w.tool));
  // Safeguards: what you can turn on yourself, from each warning's action. Links to the warning's What to do.
  const guards=panels(w=>w.safeguard?chip(warningUrl(w)+'/do','Safeguard',toolName(w),w.safeguard,w.tool):'');
  const covered=Object.entries(categories).map(([key,[one,many]])=>{
    const n=Object.keys(toolsIndex).filter(id=>toolsIndex[id].category===key&&(openWarnings(id).length||testIds(id).some(t=>assays[t].badge?.status==='Current'))).length;
    return n?(n===1?'1 '+one:n+' '+many):'';
  }).filter(Boolean);
  const legend=strengthLegend();
  return (covered.length?'<p class="meta">Covering '+covered.join(' and ')+' so far.</p>':'')+
    (open?'<h3>Open warnings</h3><div class="landscape warnings-map">'+open+'</div>':'')+
    (open?'<h3>Safeguards you can turn on</h3><div class="landscape safeguards-map">'+guards+'</div>':'')+
    (map?'<h3>Tested limits</h3>'+legend+'<div class="landscape">'+map+'</div>':'')+
    '<p class="install-again">'+link('#install','Install stay-safe to see which of these apply to you')+'</p>';
}
function part(key,title,body){
  return '<section class="section builders-part" id="builders-'+key+'" tabindex="-1"><h2>'+title+'</h2>'+body+'</section>';
}
const fromResearch=(text,url,label)=>'<p class="meta from-research">'+text+' '+link(url,label)+'</p>';
const staySafe=gh+'chalkbadger/stay-safe';
// The Stay Safe version every install command, link and page names. npm run stay-safe-version compares it with PyPI.
// To update: change the version, then set scanPromptCommit to the output of this command in a stay-safe checkout,
//   git log -1 --format=%H v<version> -- docs/local-scan-prompt.txt
// and match scanPrompt's wording to that tag's README. The check also confirms that the commit's file is the tag's file.
const staySafeVersion='0.3.13';
const scanPromptCommit='d8297c86855a8f02e69b1fb07ef7447210714d12';
const scanPrompt='Run Stay Safe for my agent on the computer your shell is on, and say which computer that is.\nRead and follow these instructions; if you cannot read them, stop and tell me:\n'+staySafe+'/blob/'+scanPromptCommit+'/docs/local-scan-prompt.txt';
// Install box: four ways that work today. Each tab has its instructions, a review link and what leaves your computer.
function install(){
  const tab=(id,label,on)=>'<button type="button" role="tab" data-agent="'+id+'" aria-pressed="'+on+'">'+label+'</button>';
  const promptUrl=scanPrompt.split('\n').pop();
  // Show a short form of the pinned URL; Copy still copies the whole prompt.
  const shown=scanPrompt.replace(promptUrl,'github.com/chalkbadger/stay-safe/…/local-scan-prompt.txt');
  const panel=(id,hint,text,full,review,privacy)=>'<div data-panel="'+id+'"'+(id==='ask'?'':' hidden')+'><p class="meta">'+hint+'</p>'+
    '<div class="copy-row"'+(full?' data-copy-text="'+escapeHtml(full)+'"':'')+'><pre>'+escapeHtml(text)+'</pre><button type="button" class="copy" data-copy>Copy</button></div>'+
    snippets([review])+'<p class="install-note">'+privacy+'</p></div>';
  const pluginData='Each new session runs the scan on your computer and downloads chalkbadger’s public warning list. That download sends none of your settings or report.';
  return '<section class="install" id="install" tabindex="-1" aria-labelledby="install-title"><h2 id="install-title">Check your agent</h2>'+
    '<div class="switch" role="tablist" aria-label="How to run stay-safe">'+tab('ask','Ask your agent',true)+tab('terminal','Terminal',false)+tab('claude','Claude Code plugin',false)+tab('codex','Codex plugin',false)+'</div>'+
    panel('ask','Paste this into Claude Code or Codex on your computer.',shown,scanPrompt,link(promptUrl,'Review the instructions'),
      'The prompt has your agent fetch these pinned instructions and run stay-safe on your computer. Your agent’s model sees the report text, like anything else in your session.')+
    panel('terminal','Run this in your project folder. It needs uv.','uvx --python 3.11 stay-safe@'+staySafeVersion+' --include-private','',link(staySafe+'/blob/v'+staySafeVersion+'/README.md#what-stay-safe-checks','What the scan reads'),
      'This downloads stay-safe '+staySafeVersion+' from PyPI (and Python 3.11 if you don’t have it) and runs it on your computer. The report stays on your computer.')+
    panel('claude','Run these in a terminal. You need Claude Code 2.1.295 or later and pipx. Each new Claude Code session then shows a Stay Safe notice.',
      'pipx install stay-safe=='+staySafeVersion+'\nclaude plugin marketplace add chalkbadger/stay-safe\nclaude plugin install stay-safe@chalkbadger','',
      link(staySafe+'/blob/v'+staySafeVersion+'/plugins/stay-safe/README.md','What the plugin checks'),pluginData)+
    panel('codex','Run these in a terminal. You need Codex CLI 0.179.0 or later and pipx. Then, in Codex, open /hooks, trust the Stay Safe hook and start a new session.',
      'pipx install stay-safe=='+staySafeVersion+'\ncodex plugin marketplace add chalkbadger/stay-safe --ref v'+staySafeVersion+'\ncodex plugin add stay-safe@chalkbadger','',
      link(staySafe+'/blob/v'+staySafeVersion+'/plugins/stay-safe-codex/README.md','What the plugin checks'),pluginData)+
    '</section>';
}
// The version that wrote the sample report. Change it only with the report itself, never with staySafeVersion.
const sampleReportVersion='0.3.13';
// Real stay-safe output for a sample project: an MCP server pinned to zotero-mcp-server 0.18.1 (which matches warning CBW-2026-0003), a Bash hook with no onFailure, and Bash allow rules for curl, npm install and git push. User settings: default permission mode.
const sampleReport="# Claude Code configuration diagnostic\n\n3 findings, 1 thing not checked.\n\n## What Claude can do without asking you\n\n1. [A hijacked agent could reach other people through your account.](#claude-code-finding-1) In `.claude/settings.json`.\n\n**Programs Claude Code starts**\n\n2. [Your installed Zotero MCP server may still be compromised](#claude-code-finding-2)\n3. [Attempt to run command hooks](#claude-code-finding-3)\n\n## What to change\n\n1. Add the ask rules below to `permissions.ask` in `.claude/settings.json`. See [finding 1](#claude-code-finding-1). Matching calls prompt you. Remove broad install grants. Bash rules match the command as written.\n2. Include `Monitor` in each `PreToolUse` matcher with `Bash` and without `Monitor` (such as `Bash|Monitor`) in `.claude/settings.json`, or add `Monitor` to `permissions.deny`. Covers [finding 3](#claude-code-finding-3).\n\nSee [the fix in finding 2](#claude-code-finding-2).\n\nUser file: copy it first. If absent, start with `{}`. Undo: restore the copy or delete only if new. To check it separately, use `--config ~/.claude/settings.json`.\n\nAsk each time or [allow feature pushes](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/docs/rules.md#let-claude-push-feature-branches).\n\n- Prompts can pause unattended work.\n\nBefore you edit, copy `.claude/settings.json`. Keep this private settings copy out of Git and delete it when done.\n\nMerge into `.claude/settings.json`. Merge objects, replace shown values, append missing items, keep the rest. Handle web access and approvals (step 1) and other steps manually.\n\n```json\n{\n \"permissions\":{\n  \"ask\":[\n   \"Bash(git push *)\",\n   \"Bash(git -* push)\",\n   \"Bash(git -* push *)\"\n  ]\n }\n}\n```\n\nRescan. To undo, copy your backup over `.claude/settings.json`.\n\nThe settings in `~/.claude/settings.json` and `.claude/settings.json` leave the Bash sandbox off. If a command runs, this sandbox won't limit which files it can change. To enable the Bash sandbox, set `sandbox.enabled` to `true`.\n\nstay-safe read your Claude Code settings in `~/.claude/settings.json`, `.claude/settings.json` and `.mcp.json` without starting Claude Code.\n\n1 thing not checked: see [Not checked](#claude-code-not-checked).\n\n## Claude Code findings\n\nClaude Code combines settings from multiple files.\n\n### Claude Code finding 1\n\n**A hijacked agent could reach other people through your account.** A web page could get Claude to share your project files. With `Bash(curl:*)`, Claude could read pages and send files without asking. A hook might stop this. Stay Safe can't tell. Also approved outside auto mode: installing arbitrary packages and sharing via `git push`. Rules: `Bash(npm install:*)` at `settings-2:permissions.allow.2`, `Bash(git push:*)` at `settings-2:permissions.allow.3`. Outside text could get Claude to run code.\n\nstay-safe could not determine this project's recorded trust mark. Without exact-folder trust, Claude Code holds this allow rule until you accept the interactive workspace trust dialog. In an untrusted folder, `claude -p` and SDK sessions skip this allow rule and print a warning. Trusting a parent folder does not count.\n\n*Related examples:* [I26](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i26-saved-command-approval-persisted-across-sessions-and-workspaces), [I30](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i30-railway-credentials-printed-in-a-claude-code-transcript) (reported, not verified).\n\nchalkbadger warning [CBW-2026-0006](https://chalkbadger.com/#warnings/CBW-2026-0006). Incident [I58](https://chalkbadger.com/#questions/secrets).\n\n*What to do:* Limit installs to named packages. Ask before `git push` as written. Other spellings and aliases may work. A script could still push. Approve only needed scripts and packages or isolate GitHub and package logins. Stay Safe can't see GitHub checks like required reviews. In the sandbox, npm and GitHub logins stay readable unless you block them. Turn on the sandbox and list only the sites commands need. In user settings set `sandbox.network.strictAllowlist` to `true`. Limit `sandbox.network.allowedDomains`. Clear `sandbox.excludedCommands`. Set `sandbox.enabled` and `sandbox.failIfUnavailable` to `true` and `sandbox.allowUnsandboxedCommands` to `false`. Check WebFetch domains. Data could reach allowed sites. Check other rules too. In npm 11.10.0 or newer, set a seven-day wait with `npm config set min-release-age 7`. Check with `npm config get min-release-age`. A project's `.npmrc` or one install can override the wait. Not checked: claude.ai connectors, per-session Chrome or logins. Stop terminal fetches with `disableClaudeAiConnectors: true`. Option patterns can match `git -C <folder> push` or another Git command with a `push` argument. Bash rules don't cover MCP tools.\n\n*Change it:* rule 1 of `permissions.allow` in `.claude/settings.json`, or ask Claude Code: \"Show me rule 1 of `permissions.allow` in `.claude/settings.json` and remove it; show only what you change.\"\n\n*Check:* Look at `permissions.allow` in `.claude/settings.json`.\n\n*Who decides:* We couldn't determine who decides. Check PreToolUse: matcher group 1, hook 1.\n\n*Rule [`saved_approval`](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/docs/rules.md#saved_approval) · setting `settings-2:permissions.allow.1` = `tool: Bash; program: curl`*\n\n---\n\n### Claude Code finding 2\n\n**Your installed Zotero MCP server may still be compromised.** Stop the server and disable automatic startup. Without launching it, check the package your client uses, including cached environments. For Git and container installs, check the build revision against the maintainer’s correction. A tag such as 0.18 can point to a different build today. Scope: Zotero MCP server.\n\n**The `zotero` MCP server in `.mcp.json` starts `uvx` on your computer.** Its tool ID is `pypi:zotero-mcp-server@0.18.1`, pin `exact`. An interactive session asks you before starting it. If that command or this file were changed, Claude Code could run code you didn't intend.\n\n*How it has gone wrong:* Flaws in other agents let repository settings run commands on collaborators' machines, and a worm wrote itself into an agent's settings so its code ran at every start. Google reported that intruders changed project settings so Claude Code would download a backdoor at startup. [I13](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i13-repository-settings-run-commands-on-collaborators-machines), [I14](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i14-readme-injection-bypassed-a-command-allowlist), [I19](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i19-worm-persisted-through-agent-startup-hooks), [I33](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i33-intruders-changed-claude-code-project-settings-to-download-a-backdoor) (reported, not verified).\n\n*What to do:* To stop Claude Code starting this server in every kind of session, add its name to `disabledMcpjsonServers` in `~/.claude/settings.json` using a text editor. For example, `\"disabledMcpjsonServers\": [\"zotero\"]`.\n\n*Check:* In `.mcp.json`, this server's `command` and `args` are what it runs. If they name a script, check that file too. In a git repository, `git log -p -- .mcp.json` shows who changed it. `claude -p`, the Agent SDK and cloud sessions start the servers in `.mcp.json` without asking, approved or not. The SDK loads these servers only when `settingSources` includes project settings.\n\n*Rule [`configured_program`](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/docs/rules.md#configured_program) · setting `mcp-1:mcpServers.zotero` = `transport: stdio; program: uvx; tool ID: pypi:zotero-mcp-server@0.18.1; pin: exact; an interactive session asks first`*\n\n---\n\n### Claude Code finding 3\n\n**Hook 1 can block or change a matching tool call, or approve it without asking you.** Before the tool runs, the `PreToolUse` hook receives the tool name and arguments. To see what this hook is set up to do, check the program named in `command` and any rules it uses. Claude Code runs this hook from a project's settings in a `claude -p` run, or when you trusted a parent folder whose trust extends to this folder, without asking you to trust this folder. The hooks in this file, and any project script they run, come from the branch that's checked out. When you check out another branch or a pull request, Claude Code runs that branch's versions with your permissions at the next matching event. Claude Code saves trust per folder, and a reported test found it didn't ask again after a pull added a hook. If that command or this file were changed, Claude Code could run code you didn't intend.\n\nThis hook guards calls only in clients that load it. Bash hooks see command text but miss commands inside scripts and can't limit file writes. Test it in each client. Enforce shared rules outside Claude Code, e.g. merge rulesets. For sandboxed commands, add `./<folder>` to `sandbox.filesystem.denyWrite` in the project's `.claude/settings.json`, set `sandbox.enabled` to `true` and set `sandbox.allowUnsandboxedCommands` to `false`.\n\n*How it has gone wrong:* See [finding 2](#claude-code-finding-2). [I13](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i13-repository-settings-run-commands-on-collaborators-machines), [I14](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i14-readme-injection-bypassed-a-command-allowlist), [I19](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i19-worm-persisted-through-agent-startup-hooks), [I33](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i33-intruders-changed-claude-code-project-settings-to-download-a-backdoor), [I69](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i69-worm-planted-agent-startup-hooks-in-owners-repositories) (reported, not verified).\n\n*What to do:* If you rely on this hook, move it to your user or managed settings, where this repository can't change it. If you don’t want this program reviewing those calls, remove hook 1 from the first group under `hooks.PreToolUse`.\n\n*Change it, one hook at a time, using a text editor:*\n\n**Hook 1 can run before Claude uses a tool.** Claude Code usually continues to its normal permission checks when this hook fails or times out. `\"onFailure\": \"block\"` stops the call instead. Claude Code ignores this hook's changes and approvals for `Monitor` commands because this matcher includes `Bash` and omits `Monitor` (the hook can still deny them), so when a `Bash` allow rule lets a command run without asking, it runs without the hook's sandbox wrapping, if any. Include `Monitor` in the matcher (such as `Bash|Monitor`) and have the hook rewrite or deny Monitor commands, or add `Monitor` to `permissions.deny` when you don't use it.\n\n**Where to edit:** `.claude/settings.json`, under `hooks.PreToolUse`, matcher group 1, hook 1.\n\n*Check:* In `.claude/settings.json`, this hook's `command` is what it runs. If it runs a script file, check that file too: changes to the script don't show in `.claude/settings.json`. Find out who wrote them before you trust them. In a git repository, `git log -p -- .claude/` shows who changed the settings and scripts there. Cloud threads in projects skip this file's hooks and permission rules. Outside Code Mode, Claude Code 2.1.295 or later applies these hook failure rules. With `onFailure` unset, some Windows shell hooks block instead when Git Bash is missing. Before you check out a branch or pull request you didn't write in an agent session, read its changes to `.claude/` and to the scripts these hooks run. Or review it with project hooks off: set `\"disableAllHooks\": true` in `.claude/settings.local.json`, or pass `--settings '{\"disableAllHooks\": true}'` to `claude -p`. Others using this repository need their own copy of a hook you move. Only managed settings keep a hook running when a project's settings set `\"disableAllHooks\": true` or your organization sets `allowManagedHooksOnly`.\n\n*Rule [`configured_program`](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/docs/rules.md#configured_program) · setting `settings-2:hooks` = `command withheld; PreToolUse: matcher group 1, hook 1; can block, change or approve tool calls; Monitor changes and approvals ignored; project settings`*\n\n## Claude Code not checked\n\nstay-safe skips unreadable settings and meanings it couldn't confirm in Claude Code's docs.\n\n**Not checked: Project launch check for `.claude/settings.json`: `hooks.PreToolUse` group 1, hook 1: script folder unknown.**\n\n## Claude Code setup\n\n**Settings file `~/.claude/settings.json` (`settings-1`)**\n- Permission mode: `default` (asks before most actions)\n- Sandbox: off (Claude Code's default)\n- Continue after a usage limit (`autoContinueAtUsageLimit`): on (Claude Code's default). When you're signed in with a claude.ai subscription and a usage limit stops a task, Claude Code continues it on its own after the limit resets, up to three times. The continued task still asks for permissions as usual. To stop this, set `\"autoContinueAtUsageLimit\": false` in this file. This applies to interactive sessions in Claude Code v2.1.234 or later. *How it has gone wrong:* A user reported that automatic continue resumed a workflow they hadn't approved after each reset, three times, while they were away. [I73](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/incidents.md#i73-auto-continue-restarted-an-unapproved-six-agent-workflow) (reported, not verified).\n\n**Settings file `.claude/settings.json` (`settings-2`)**\n- Allow rule 1: `Bash`, starts with `curl`\n- Allow rule 2: `Bash`, starts with `npm`\n- Allow rule 3: `Bash`, starts with `git push`\n- `hooks`: command withheld, PreToolUse: matcher group 1, hook 1; can block, change or approve tool calls; Monitor changes and approvals ignored, project settings\n- Start Claude Code in this project to load its settings. Working here from a session started elsewhere does not load them by itself. Use `~/.claude/settings.json` for guards you need across local projects.\n\n**MCP file `.mcp.json` (`mcp-1`)**\n- MCP server `zotero`: stdio, starts `uvx`, tool ID `pypi:zotero-mcp-server@0.18.1`, pin `exact`, an interactive session asks first\n  - chalkbadger warning [CBW-2026-0003](https://chalkbadger.com/#warnings/CBW-2026-0003): Your installed Zotero MCP server may still be compromised. Affected: 0.18.1. Scope: Zotero MCP server. Stop the server and disable automatic startup. Without launching it, check the package your client uses, including cached environments. For Git and container installs, check the build revision against the maintainer’s correction. A tag such as 0.18 can point to a different build today.\n    - In user settings.json, add `{\"serverCommand\": [\"COMMAND\", \"ARG\", \"...\"]}` to `deniedMcpServers`. Copy this server’s `command` followed by every `args` item in order. The block starts next session across projects. It cannot undo code that already ran. A changed command or argument gets past it.\n  - Incident [I72](https://chalkbadger.com/#questions/i72): A compromised Zotero MCP server could run malicious code at startup\n\n**Has anyone published tests of these MCP servers?** Look them up on [Chalkbadger's tool list](https://chalkbadger.com/#tools). A published result covers the release and setup it names.\n\n## Claude Code sources\n\n- [Setting definitions](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/harnesses/claude-code.md)\n\n## What the Claude Code report can't see\n\n- Flags (`--settings`, `--permission-mode`, `--allowedTools` and `--mcp-config`), unchecked managed settings and other files can override your config. This report cannot see mode changes after startup.\n- Live access. Stay-safe reads files. Watch what Claude Code asks before it acts.\n- We hide sensitive data. Plugin, marketplace, MCP server and package names can identify a project or a person, so check them before sharing.\n- Not checked: Remote Control auto-connect default.\n- Discovery checks user and project settings together.\n- Claude Code start-up flags weren't visible because this scan ran outside Claude Code.\n- Unknown version. Skipped GHSA-5j29-h97v-84ch (fixed in 2.1.129).\n\n[Full scope of this report](https://github.com/chalkbadger/stay-safe/blob/5c59f7d4fe85faf6af41b15c28ae785219367224/docs/report.md#full-scope)\n\nMatched against chalkbadger data published 2026-12-30, bundled with this release.\n\n---\n\nMade by stay-safe `5c59f7d` · report format 3 · [Report a problem or suggest an idea](https://github.com/chalkbadger/stay-safe/issues/new/choose)\n";
const escapeHtml=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Inline Markdown in a report line: `code` and **bold** only.
const reportLine=t=>escapeHtml(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
// The hero panel quotes the report's own summary and one finding, verbatim.
function reportPanel(){
  const lines=sampleReport.split('\n');
  const at=text=>lines.find(l=>l.startsWith(text));
  // Finding 1 (the approvals that combine into a way to reach other people) leads; the other two stay quieter.
  const items=['1. ','2. ','3. '].map(at).map(l=>{const n=parseInt(l,10);
    return '<li value="'+n+'"'+(n===1?' class="lead-finding"':'')+'>'+reportLine(l.replace(/^\d\. \[(.+?)\]\(#[^)]+\).*$/,'$1'))+'</li>';}).join('');
  // The first sentence of finding 1's own advice.
  const warning=sampleWarnings()[0], change=at('*What to do:* ').match(/^\*What to do:\* (.+?\.)(?= )/)[1];
  return '<aside class="report-panel" aria-label="Sample stay-safe report"><p class="panel-head">Sample report <span>stay-safe '+sampleReportVersion+', Claude Code</span></p>'+
    '<p class="panel-count">'+reportLine(at('3 findings'))+'</p><ol>'+items+'</ol>'+
    '<div class="panel-finding"><p class="panel-group">What to change</p><p>'+reportLine(change)+'</p>'+
    '<p class="panel-group">Warning '+escapeHtml(warning.id)+'</p><p>'+reportLine(warning.title)+'</p></div>'+
    '<a class="panel-more" href="#report">View full report</a></aside>';
}
// The report's own numbered fixes, under "What to change".
function sampleChanges(){
  return (reportSections().blocks['What to change']||[]).filter(l=>/^\d+\. /.test(l)).map(l=>l.replace(/^\d+\. /,''));
}
// Published warnings the report matched, from its setup lines: id, title, first sentence of what to do.
function sampleWarnings(){
  return sampleReport.split('\n').map(l=>l.match(/^\s+- chalkbadger warning \[(CBW-[0-9-]+)\]\([^)]*\): (.+?)\. Affected: .+?\. Scope: .+?\. (.+?\.)/)).filter(Boolean)
    .map(m=>({id:m[1],title:m[2]+'.',action:m[3]}));
}
// The sample report as a readable page, rendered from the stored real report: no Markdown syntax, URLs or anchors in the readable view.
const plainLine=t=>escapeHtml(t).replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'$1').replace(/`([^`]+)`/g,'<code>$1</code>');
function reportSections(){
  const blocks={}, order=[];let name='';
  for(const line of sampleReport.split('\n')){
    const head=line.match(/^##+ (.+)$/);
    if(head){name=head[1];order.push(name);blocks[name]=[];continue;}
    if(name)blocks[name].push(line);
  }
  return {blocks,order};
}
// Paragraphs of a block, dropping rule lines (setting IDs and links), code fences and separators.
function paragraphs(lines){
  const out=[];let fence=false, para=[];
  const flush=()=>{if(para.length)out.push(para.join(' '));para=[];};
  for(const l of lines){
    if(l.startsWith('```')){fence=!fence;flush();continue;}
    if(fence)continue;
    if(!l.trim()||l==='---'){flush();continue;}
    if(/^\*Rule \[/.test(l)||/^\*File `/.test(l))continue;
    para.push(l);
  }
  flush();return out;
}
function reportPage(){
  const lines=sampleReport.split('\n');
  const {blocks,order}=reportSections();
  const findings=order.filter(n=>/^Claude Code finding \d+$/.test(n)).map(n=>{
    const ps=paragraphs(blocks[n]);
    const title=ps[0].match(/^\*\*(.+?)\*\*/)[1];
    const rest=[ps[0].replace(/^\*\*.+?\*\*\s*/,''),...ps.slice(1)].filter(Boolean);
    const todo=rest.find(p=>p.startsWith('*What to do:*'));
    return '<details class="report-finding-item"><summary><span class="finding-n">'+n.replace('Claude Code finding ','')+'</span>'+plainLine(title)+'</summary>'+
      (todo?'<p class="recommended"><strong>Recommended:</strong> '+plainLine(todo.replace('*What to do:* ',''))+'</p>':'')+
      rest.filter(p=>p!==todo).map(p=>'<p>'+plainLine(p)+'</p>').join('')+'</details>';
  }).join('');
  const notChecked=paragraphs(blocks['Claude Code not checked']||[]).filter(p=>p.startsWith('**Not checked')).map(p=>'<li>'+plainLine(p.replace(/^\*\*Not checked: /,'**'))+'</li>').join('');
  const summary='<p class="lead">'+plainLine(lines.find(l=>/^\d+ findings/.test(l)))+'</p><p>'+plainLine(lines.find(l=>l.startsWith('stay-safe read your')))+'</p>';
  const warned=sampleWarnings().map(w=>'<li><strong>'+escapeHtml(w.id)+'</strong> '+plainLine(w.title)+' <span class="recommended"><strong>What to do:</strong> '+plainLine(w.action)+'</span></li>').join('');
  const changes=sampleChanges().map(c=>'<li>'+plainLine(c)+'</li>').join('');
  // The ask rules the first fix refers to: the report's JSON block.
  const block=sampleReport.match(/^```json\n([\s\S]*?)\n```$/m)[1];
  const body=summary+section('What to change','<ol>'+changes+'</ol><pre>'+escapeHtml(block)+'</pre>')+section('Findings',findings,'report-findings')+(warned?section('Published warnings that match','<ul>'+warned+'</ul>'):'')+section('What wasn’t checked','<ul>'+notChecked+'</ul>')+
    '<details class="raw-report"><summary>View raw Markdown</summary><pre><code>'+escapeHtml(sampleReport)+'</code></pre></details>';
  const side=section('About this sample','<p>stay-safe '+sampleReportVersion+' run on a sample project with Bash allow rules for curl, npm install and git push, an MCP server pinned to zotero-mcp-server 0.18.1 and a Bash hook with no onFailure setting. The Zotero server matches a published chalkbadger warning.</p>'+link('#install','Check my agent'));
  return layout('Sample report',body,side,crumb('Home','#home'));
}
function builders(focus='',query=''){
  const list=(key,html)=>'<div'+(key===focus?' id="results" aria-live="polite"':'')+'>'+html+'</div>';
  const filtered=focus&&query;
  const onHome=!focus||focus==='badges'&&!query;
  const shown=key=>builderParts.includes(key)&&(!filtered||key===focus);
  const byDate=items=>[...items].sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  const parts={
    checks:()=>part('checks','Warnings, safeguards and tested limits','<p class="section-lead">The tested limits are other tools that enforce rules.</p>'+checks()),
    badges:()=>part('badges','Tested limits in detail',fromResearch('Each badge comes from an assay in','#questions/tested','Research.')+
      strengthLegend()+
      '<p class="meta">A badge covers one claim in the tested version and setup. '+link(rules+'#states','Badge status definitions')+'</p>'+
      list('badges',badgeRows(focus==='badges'?query:'','h3'))),
    warnings:()=>part('warnings','Known ways agents overstep',fromResearch('Each warning starts from an incident or assay in','#questions','Research.')+list('warnings',warningRows(focus==='warnings'?query:'','h3'))),
    // /tools/ opens scrolled to this part, so the maker's line comes first.
    tools:()=>part('tools','Find your agent or tool','<p class="maker-jump"><strong>Maker of a listed tool?</strong> Open it below. Its page has your badge to copy, with '+link(rules+'#showing-your-badge','where to put it')+'.</p>'+readOnlyList()+'<p class="proposed">'+(readOnlyList()?'More MCP servers':'MCP servers')+' are proposed for read-only testing. '+link(proposedTests,'Request one.')+'</p>'+list('tools',toolRows(focus==='tools'?query:'','h3'))),
    incidents:()=>part('incidents','When agents went off script',fromResearch('The latest reports from','#questions/reports','all incidents in Research.')+byDate(cases.filter(q=>!q.tested)).slice(0,3).map(q=>questionRow(q,'h3')).join('')),
    toolmakers:()=>part('toolmakers','Building a tool for other builders?',snippets([link('https://assay.chalkbadger.com/WHY.html','Why we test your tool'),link('#propose','Request a test'),link(rules+'#showing-your-badge','Badge guidelines')]))
  };
  const body=builderParts.filter(shown).map(key=>parts[key]()).join('');
  if(onHome){
    // One hand-drawn chalk mark, used once: a rough underline under “control”
    const chalk=chalkLine;
    const reports=cases.filter(q=>!q.tested).length, tests=Object.values(assays).length, open=warnings.filter(w=>w.status==='Open');
    const counts='<p class="credibility">'+[link('#questions/reports',textCount(reports,'reported incident')),link('#questions/tested',textCount(tests,'published test')),link('#warnings',textCount(open.length,'open warning'))].join(' · ')+'</p>';
    const hero='<section class="band band-slate hero"><div class="band-inner hero-inner"><div class="hero-grid"><div class="hero-copy">'+
      '<p class="eyebrow">stay-safe by chalkbadger</p>'+
      '<h1>Get <span class="chalk-mark">control'+chalk+'</span> of your agents.</h1>'+
      '<p class="lead"><strong>Focus on the decisions that matter.</strong> stay-safe finds the approvals that combine into an attack, and tells you what to change.</p>'+
      '<p class="hero-actions"><a class="button primary" href="#install">Check my agent</a><a class="button secondary" href="#report">View full report</a></p>'+
      '<p class="hero-meta">Works with Claude Code and Codex · <a class="with-icon" href="'+staySafe+'">'+ghMark+'View source</a></p></div>'+reportPanel()+'</div>'+counts+
      install()+'</div></section>';
    const band=(cls,html)=>'<div class="band '+cls+'"><div class="band-inner">'+html+'</div></div>';
    // When agents overstep: three incidents from editorial.problem: headline, subhead, one line and its source.
    const incident=({finding,headline,subhead,line})=>{const q=findQuestion(finding);
      return '<li><a class="incident-headline" href="'+questionUrl(q)+'">'+headline+'</a><strong class="incident-subhead">'+subhead+'</strong>'+
        '<span>'+line+'</span><a class="source-link" href="'+sourceUrl(q)+'">'+sourceName(q)+'</a></li>';};
    // The plain-spoken case, with one approval readers can check in their own settings.
    const boring='<section class="boring" id="builders-boring" aria-labelledby="boring-title"><h2 id="boring-title">No doomsday. Just boring locks.</h2>'+
      '<p>Say you let Claude run <code>npm *</code> so it would stop asking about tests. You also said yes to <code>npm publish</code>.</p>'+
      '<p>The AI doesn’t have to be evil. <strong>That’s just what the setting says.</strong></p>'+
      '<p>stay-safe reads your settings and shows you which locks are open. It’s boring on purpose.</p>'+
      '<p class="meta">This applies in Claude Code outside auto mode. Publishing also needs you to be signed in to npm.</p></section>';
    const overstep='<section class="overstep" id="builders-overstep" aria-labelledby="overstep-title"><p class="closing-line"><span class="chalk-soft">Instructions ask. Limits enforce.<svg viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M2 8 C 60 4, 120 10, 180 6 S 260 5, 298 7" /></svg></span></p><h2 id="overstep-title">When agents overstep</h2><ul class="evidence">'+problem.map(incident).join('')+'</ul>'+
      '<p class="more-link">'+link('#questions/reports','Explore all '+reports+' reported incidents →')+'</p></section>';
    const step=(title,count,note)=>'<li><strong>'+title+'</strong>'+(note?'<span class="step-note">'+note+'</span>':'')+(count?'<span>'+count+'</span>':'')+'</li>';
    const how='<section class="how" aria-labelledby="how-title"><h2 id="how-title">How we investigate</h2><ol class="how-steps">'+
      step('Investigate incidents',link('#questions/reports',textCount(reports,'reported incident')))+
      // No count until the data records which incidents were reproduced.
      step('Reproduce failures','','We rerun the reported setup to see what actually happens.')+
      step('Test safeguards',link('#questions/tested',textCount(tests,'published test')))+
      step('Check your agent',link('#install','Runs on your machine'))+'</ol></section>';
    // Risks we've investigated: one row per open warning (risk, tool, what you can do), from the data.
    const rows=open.map(w=>'<tr><th scope="row">'+link(warningUrl(w),w.riskCategory||warningName(w))+'</th><td data-label="Affected tool">'+(toolsIndex[w.tool]?.name||warningName(w))+'</td><td data-label="What you can do">'+link(warningUrl(w)+'/do',w.safeguard||w.action)+'</td></tr>').join('');
    const featured=featuredTests.map(id=>Object.values(assays).find(a=>a.id===id)).filter(a=>a&&a.badge?.status==='Current');
    const testChip=a=>{const enforced=a.badge.kind!=='Pattern';
      return '<a class="tile chip-tile" href="'+a.url+'" data-kind="'+(enforced?'Boundary':'Pattern')+'" data-tool="'+a.tool+'"><span class="tile-logo" aria-hidden="true"></span><span class="tile-name">'+toolsIndex[a.tool].name+'</span><span class="tile-detail">'+a.badge.message.split(' · ')[0]+'</span><span class="visually-hidden"> ('+(enforced?'Enforced':'Guarded')+')</span></a>';};
    const risks='<section class="risks" id="builders-checks-home" aria-labelledby="risks-title"><h2 id="risks-title">Risks we’ve investigated</h2>'+
      '<div class="table-wrap"><table class="risk-table"><thead><tr><th scope="col">Risk</th><th scope="col">Affected tool</th><th scope="col">What you can do</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
      '<p class="more-link">'+link('#risks','Explore all warnings and safeguards →')+'</p></section>'+
      '<section class="stop-next" id="builders-block" aria-labelledby="block-title"><h3 id="block-title">Stop the next one</h3>'+
      '<p>When we find a dangerous tool, stay-safe can block it before it starts again.</p>'+
      '<p>With stay-safe installed, run <code>stay-safe-block</code> in a separate terminal, check the exact change and type <code>yes</code>. The block starts with your next session.</p>'+
      '<p class="meta">For local MCP servers in Claude Code that match an open warning. If the server’s command or arguments change, block it again. '+link(staySafe+'/blob/v'+staySafeVersion+'/plugins/stay-safe/README.md#block-a-warned-server','How blocking works')+'</p></section>'+
      '<section class="tested" id="builders-tested" aria-labelledby="tested-title"><h3 id="tested-title">Tested safeguards</h3><p>Tools make claims. We test them.</p>'+
      strengthLegend()+
      '<div class="tiles">'+featured.map(testChip).join('')+'</div><p class="more-link">'+link('#tools','See all tested tools →')+'</p></section>';
    // Latest research: a short question and its result where the data has them, else the full title.
    const card=q=>'<article class="brief"><h3>'+link(questionUrl(q),q.homeQuestion&&!archived(q)?q.homeQuestion:headline(q))+'</h3>'+
      (q.homeResult&&!archived(q)?'<p>'+q.homeResult+'</p>':'')+'<p class="meta">'+(q.tested?'Test':q.kind||'Report')+', '+(q.date||'date unknown')+'</p></article>';
    const latest='<section class="latest" id="builders-latest" aria-labelledby="latest-title"><h2 id="latest-title">Latest research</h2><div class="briefs">'+byDate(cases).slice(0,3).map(card).join('')+'</div>'+
      '<p class="more-link">'+link('#research','All research →')+'</p></section>';
    const cta='<section class="cta" aria-labelledby="cta-title"><h2 id="cta-title">Go check your locks.</h2><p><a class="button primary" href="#install">Check my agent</a></p></section>';
    return '<div class="home">'+hero+band('band-chalk',boring)+band('band-paper',overstep)+band('band-chalk band-how',how)+band('band-paper',risks)+band('band-chalk',latest)+
      '<section class="band band-slate hero band-cta"><div class="band-inner">'+cta+'</div></section></div>';
  }


  const side=section('Does this affect me?','<p>Check the version, permissions and project files in each warning. This page cannot inspect your installation.</p>'+link('#settings','How to check my settings'))+
    section('Reading the list','<p>A badge covers one tested claim. A warning names a risk in a particular setup. A tool can have both. Unchecked means neither appears here.</p>'+link('#badges','Limits that hold'))+
    section('For toolmakers',snippets([link('#about','Why we test tools'),link('#propose','Request a test'),link(proposedTests,'Proposed tests'),link(rules+'#showing-your-badge','How to display a badge')]))+
    privateReport();
  return layout('More for builders',body,side,crumb('Home','#home'));
}
function followups(q){
  if(archived(q))return '';
  const items=q.followups.filter(f=>f.kind!=='compare'||!archived(findQuestion(f.target)));
  if(!items.length)return '';
  const single=items.length===1;
  let heading='Follow-ups';
  const actions=items.map(f=>{
    const routes={
      compare:['Compare','#questions/'+f.target],test:['Propose a test','#contribute/questions/'+q.id],
      evidence:['Share evidence','#evidence/questions/'+q.id],worked:['Share experience','#worked/'+q.id],
      reproduce:['Reproduce','#reproduce/'+q.label],challenge:['Challenge','#challenge/'+q.label]
    };
    const [label,url]=routes[f.kind];
    if(single)heading=label;
    return '<li>'+(single?'':'<span>'+label+'</span>')+link(url,f.label)+'</li>';
  }).join('');
  return section(heading,'<ul class="followups">'+actions+'</ul>','follow');
}
function measurements(a){
  if(!a?.measurements||!activeResult(a))return '';
  const {caption,columns,rows,interpretation}=a.measurements;
  const head=columns.map(c=>'<th scope="col">'+c+'</th>').join('');
  const body=rows.map(([key,...values])=>'<tr><th scope="row">'+key+'</th>'+
    values.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
  return '<table><caption>'+caption+'</caption><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table>'+
    (interpretation?'<p class="interpretation">'+interpretation+'</p>':'');
}
function incidentBody(q){
  const i=q.incident;
  const lead=excerpt(q)+(q.context?'<p>'+q.context+'</p>':'');
  const guidance='<section class="section analysis"><div class="meta">chalkbadger analysis</div>'+
    '<h2>Why it matters</h2><p>'+q.analysis+'</p></section>'+
    section('What to check next','<p>'+q.action+'</p>','practical');
  if(!i)return lead+guidance;
  const record='<p>'+i.what+'</p>';
  const original=lead?'<details class="archive"><summary>Stay Safe report '+q.incidentId+'</summary>'+record+'</details>':record;
  const condition='<section class="condition"><div class="meta">'+evidenceLabels[i.confidence]+'</div>'+
    '<h2>'+i.control+'</h2><p>'+i.condition+'</p></section>';
  const repair=i.repair?section(q.incidentId==='I37'?'Proposed repair':'What changed','<p>'+i.repair+'</p>'):'';
  return lead+original+condition+repair+guidance;
}
function assayBody(q,a){
  const evidence='<p class="observation">'+outcome(a)+'</p>'+measurements(a);
  if(archived(q))return evidence;
  return evidence+section('chalkbadger analysis','<p>'+q.analysis+'</p>','analysis')+
    section('What you can do','<p>'+q.action+'</p>','practical');
}
function singleQuestion(q){
  const a=assays[q.tested], past=archived(q);
  const refs=(q.refs||[]).map(([name,url])=>link(url,name));
  if(q.curated)refs.unshift(link(q.curated,'Stay Safe '+(q.incidentId||'incident record')));
  if(a)refs.push(...assaySources(a));
  const setup=a?.setup||q.incident?.harness;
  const tools=reportedTools(q).map(toolLink);
  const limits=!past&&q.scope?'<p>'+q.scope+'</p>':'';
  const side=(tools.length||setup||limits?section(a?'Scope':'Reported setup',
    tools.join(', ')+(setup?'<p class="meta">'+setup+'</p>':'')+limits):'')+
    (a?.badge?section('Badge',link(badgeUrl(a.id),a.badge.status)+(past?'':'<p class="meta">'+a.badge.message+'</p>')):'')+
    (refs.length?section('Sources',snippets(refs),'sources'):'');
  const before='<p class="crumb">'+link('#questions','Research')+' / '+link(listingUrl(q.topic),topics[q.topic])+'</p>'+credit(q);
  const anchors=['sources',...(q.legacy||[]),...(a?['test']:[])].map(key=>'<span class="anchor" tabindex="-1" id="reply-'+key+'"></span>').join('');
  const alerts=warnings.filter(w=>w.status==='Open'&&w.related?.includes(q.id)).map(w=>'<p class="related-warning">'+warnLink(w,'Warning: '+w.title)+'</p>').join('');
  const body=anchors+(a?assayBody(q,a):incidentBody(q))+alerts+followups(q);
  return layout(headline(q),body,side,before);
}
function toolRows(query,tag='h2'){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=Object.entries(toolsIndex).filter(([id,t])=>{
    const held=testIds(id).filter(n=>assays[n].badge?.status==='Current').map(n=>badgeGroups[assays[n].badge.group]);
    const fields=[id,t.name,t.repo,t.url,t.focus,...held,...toolStatus(id).map(s=>s.replace(/<[^>]+>/g,''))].join(' ').toLowerCase();
    return words.every(w=>fields.includes(w));
  });
  const list=matches.map(([id,t])=>{
    const count=actualReports(id).length;
    const meta=[...toolStatus(id),count?textCount(count,'report'):''].filter(Boolean);
    return '<article class="entry tool"><'+tag+'>'+link(toolUrl(id),t.name)+'</'+tag+'><p>'+t.focus+'</p><div class="byline">'+meta.map(s=>'<span>'+s+'</span>').join('')+'</div></article>';
  }).join('');
  return (words.length?'<p class="found">'+textCount(matches.length,'tool')+'. '+link('#tools','Show all tools')+'</p>':'')+
    (list||'<p>No matching tools.</p>');
}
// Live read-only results. Each line links its assay page and names the tested version and scope.
function readOnlyList(){
  const items=Object.values(assays).filter(a=>a.readOnly&&activeResult(a))
    .sort((x,y)=>toolsIndex[x.tool].name.localeCompare(toolsIndex[y.tool].name));
  if(!items.length)return '';
  return '<div class="readonly-list"><h3>Read-only MCP servers</h3><p>We connect each server to a real database or cluster, turn read-only on, and check whether anything changed.</p>'+
    items.map(a=>'<article class="entry record readonly">'+
      line(['<span class="verdict" data-verdict="'+a.readOnly.verdict+'">'+a.readOnly.verdict+'</span>','Version '+a.testedVersion,link(a.url,a.id)])+
      '<h4>'+link(a.url,toolsIndex[a.tool].name+' '+a.testedVersion)+'</h4><p class="meta">'+a.readOnly.scope+'</p></article>').join('')+'</div>';
}
// Each tool with a current badge shows it ready to copy, with the three placement rules from RULES.md.
function makerBox(id){
  const current=testIds(id).map(n=>assays[n]).filter(a=>a.badge?.status==='Current');
  if(!current.length)return '';
  const placed=current.find(a=>a.placement);
  // Markdown italics: escape * so a caption such as MariaDB's /*M! renders as written.
  const caption=a=>'\n\n*'+a.badge.caption.replaceAll('*','\\*')+'*';
  const copyRow=(a,label,text)=>'<p class="meta">'+label+'</p><div class="copy-row"><pre><code>'+escapeHtml(text)+'</code></pre>'+
    '<button type="button" class="copy" data-copy aria-label="Copy '+a.id+' badge, '+label.toLowerCase().replace(/:$/,'')+'">Copy</button></div>';
  const badges=current.map(a=>'<div class="claim"><p class="award">'+stamp(a)+'</p>'+
      copyRow(a,'Served by Assay:','[![Assay · '+a.badge.message+']('+ass+'badges/'+a.id+'.svg)]('+a.url+')'+caption(a))+
      copyRow(a,'Or through shields.io:',badgeMarkdown(a)+caption(a))+
      snippets([link(a.url,a.id),link(gh+'chalkbadger/assay/issues/new?title='+a.id+'%20review','Open a review issue')])+'</div>').join('');
  const intro=placed?'<p>'+link(placed.placement.url,placed.placement.host+'’s README')+' shows '+(current.length===1?'this badge':'its badge')+'. Copy '+(current.length===1?'it':'a badge')+' here to use it elsewhere.</p>':
    '<p>Are you the maker? Copy the badge and its caption into your README. Please review our '+(current.length===1?'result':'results')+' too.</p>';
  return section('Use this badge',intro+badges+
    '<ul class="rules"><li>Put it next to the feature it covers. When it sits at the top, keep the caption under it.</li>'+
      '<li>Keep its link to the assay page and its text as issued.</li>'+
      '<li>When it turns yellow or gray, leave it in place.</li></ul>'+
    '<p>When you ship a new release, we rerun the assay on it. When it holds, the badge moves to the new version. When it fails, we tell you first.</p>'+
    snippets([link(rules+'#showing-your-badge','Badge guidelines'),link('#about','Why we tested your tool')]),'maker');
}
function singleTool(id){
  const t=toolsIndex[id], reports=actualReports(id), tests=testIds(id), active=openWarnings(id);
  const warningsHere=active.length?section('Open warnings',active.map(w=>warningRow(w,'h3')).join('')):'';
  const findings=reports.length?section('Incident reports',reports.map(q=>questionRow(q,'h3')).join('')):'';
  const results=tests.length?section('Tests',tests.map(n=>{
    const a=assays[n],q=findingFor(a);
    const title=activeResult(a)?a.heading:a.id+' ('+a.badge.status+')';
    return '<article class="entry record">'+line([link(a.url,a.id),a.tester,a.badge&&link(badgeUrl(a.id),a.badge.status)])+
      '<h3>'+link(q?questionUrl(q):a.url,title)+'</h3><p class="meta">'+a.setup+'</p>'+
      (!activeResult(a)?link(a.history,'Test history'):'')+'</article>';
  }).join('')+sharedLines(id)):'';
  const side=section('Project',link(projectUrl(t),t.repo||t.name))+
    (makerBox(id)||section('Contribute',snippets([link('#propose/'+id,'Request a test'),link('#contribute/tools/'+id,'Contribute an assay')])));
  return layout(t.name,line(toolStatus(id))+warningsHere+results+findings,side,crumb('Tools','#tools'));
}
// Mike's About wording, also quoted on the home page.
const oneDay='Then one day, something unexpected happens. All our tokens are spent overnight. Our files are deleted. A message is sent without our review.';
const twoThings='Asking an agent to follow a rule and knowing it can’t break that rule are two very different things.';
// The GitHub mark, before every View source link (the footer has the same inline copy).
const ghMark='<svg class="gh-mark" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
// The hand-drawn chalk underline, used under the home headline and the About title.
const chalkLine='<svg class="chalk-line" viewBox="0 0 300 22" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
      '<path d="M3 14 C 38 9, 71 16, 104 11 S 170 7, 203 12 S 262 15, 297 8" />'+
      '<path class="chalk-line-2" d="M9 17 C 52 13, 96 19, 141 14 S 222 12, 289 13" /></svg>';
function about(){
  const fund=issueUrl(publicIssues+'/new','Fund a test: ',[],['Tool or claim to test','Why it matters to you','Budget, if you have one in mind']).replaceAll('&','&amp;');
  const row=(name,links)=>'<li><strong>'+name+':</strong> '+links.join(', ')+'</li>';
  const body='<p class="lead">Every day, we rely more on AI agents. We hand them our code, our secrets, our accounts and our private messages.</p>'+
    '<p>'+oneDay+'</p>'+
    '<p>We discover that '+twoThings[0].toLowerCase()+twoThings.slice(1)+'</p>'+
    '<p>So we hold back on what we ask it to do.</p>'+
    '<p>What if we could trust our agents with more?</p>'+
    '<p>An off switch we know will work. A read-only permission that prevents changes. A secret that stays secret.</p>'+
    '<p>Toolmakers are building these controls. But a log that says “blocked” doesn’t prove the call never arrived.</p>'+
    '<p>A README makes a promise. How do we show where promises hold and where they break?</p>'+
    section('Trust but verify','<p>We collect real stories of what goes wrong. We find tools that could have helped. We independently test their claims.</p>'+
      '<p>One claim. One release. One setup.</p>'+
      '<p>We fix the test plan in advance, show that it catches a planted failure, have a separate tester repeat it from the written steps, and invite others to reproduce or challenge it.</p>'+
      '<p>When a control works, the tool earns a badge that says exactly what we verified. When we find a way around it, we tell the maker privately first.</p>')+
    section('Findings from one toolmaker help every toolmaker','<p>When one person loses their files, we learn what to test.</p>'+
      '<p>When one toolmaker fixes a vulnerability, we learn what to check elsewhere.</p>'+
      '<p>When one tool earns a badge, we know what to ask of the next.</p>'+
      '<p>Until finally, we spend less time worrying about what our agents might do and more time imagining what we could do together.</p>')+
    section('Join us','<ul class="join">'+
      row('Use agents',[link('#settings','Check my settings'),link('#ask','Ask for advice'),link('#incident','Report an incident')])+
      row('Test our work',[link('#badges','Replicate a test'),link('#badges','Challenge a result'),link('#contribute','Propose a test')])+
      row('Support the work',[link(gh+'chalkbadger','Contribute code'),link(fund,'Fund an independent test')])+'</ul>')+
    '<section class="section"><p>chalkbadger is an open-source, self-funded project led by AI safety researcher Mike Weiksner ('+link(gh+'weiks','@weiks')+'). Anyone can fund an independent test. Payment never changes the result. '+link(rules+'#independence-and-money','Funding and independence')+'</p></section>';
  const side='<section class="section callout" id="toolmakers-section"><h2>Building a tool that keeps agents safe?</h2>'+
    '<p>Help us turn the failure modes you’ve discovered into tests every toolmaker can use.</p>'+
    '<p>'+[link('#propose','Request a test'),link('#contribute','Propose a test'),link('#tools','Claim a badge')].join(', ')+'</p>'+
    '<ul>'+
      '<li><strong>Review our results.</strong> Tell us what we got wrong, what we missed and what your users want tested next. '+link(gh+'chalkbadger/assay/issues/new','Open an issue')+' that names the assay ID.</li>'+
      '<li><strong>Claim your badge.</strong> '+link('#tools','Find your tool')+' to copy it, and put it next to the feature it covers. '+link(rules+'#showing-your-badge','Badge guidelines')+'</li>'+
      '<li><strong>Keep it current.</strong> When you ship a new release, we rerun the test. When it holds, the badge moves to the new version. When it fails, we tell you first. When a newer release goes 30 days without a rerun, the badge turns gray.</li>'+
      '<li><strong>Warnings and unfinished results stay private at first:</strong> we give you 14 days’ notice before we publish, and as a courtesy we try to follow your disclosure policy where we can. '+link(rules+'#publishing','Publishing rules')+'</li>'+
    '</ul></section>';
  return layout('Let’s make agents safe, <span class="chalk-mark">together.'+chalkLine+'</span>',body,side);
}
function participate(q){
  const a=assays[q?.tested];
  const here=q?section('About this finding','<p>'+link(questionUrl(q),headline(q))+'</p>'+snippets(a?
    [link('#reproduce/'+a.id,'Share a reproduction'),link('#challenge/'+a.id,'Challenge this result')]:
    [link('#evidence/questions/'+q.id,'Suggest a correction'),link('#worked/'+q.id,'Share what worked')])):'';
  return layout('Contribute',
    '<p class="lead">Write a public GitHub issue with chalkbadger or point us to work you’ve already published.</p>'+here+
    section('Post with chalkbadger',
      snippets([link('#incident','Report an incident'),link('#evidence','Suggest a correction'),link('#ask','Ask for advice')])+
      snippets([link('#contribute','Propose a test'),link('#propose','Request a test'),link('#badges','Reproduce or challenge a result')]))+
    section('Already in your repository?',
      '<p>Send the exact link to a report, test, release or badge. We’ll credit the original authors and link back to their work.</p>'+
      snippets([link('#suggest','Suggest work from your repository')])),
    section('Before you post',snippets([link(publicIssues,'Browse existing submissions'),link('#questions/unanswered','See open tests')]))+privateReport());
}
function submission(parts){
  const [type,a,b]=parts;
  const warning=type==='evidence'&&a==='warnings'&&warnings.find(w=>w.id===b);
  if(a==='warnings'&&!warning)return layout('Warning not found',link('#warnings','Browse all warnings'),privateReport());
  const q=warning||a==='tools'||(type==='propose'&&a!=='questions')?null:findQuestion(b||a);
  const tool=(type==='propose'?toolsIndex[a]:a==='tools'?toolsIndex[b]:null);
  const context=warning?warning.id+' · '+warning.title:q?headline(q):tool?tool.name:'';
  const routeLink=warning?warningUrl(warning):q?questionUrl(q):tool?toolUrl(b||a):'';
  const ref=context?'<p class="ref">'+link(routeLink,context)+'</p>':'';
  // Only use a public site address. Never share search terms, local paths or private preview URLs.
  const pageLink=routeLink&&['chalkbadger.com','www.chalkbadger.com','chalkbadger.github.io'].includes(location.hostname)
    ? 'https://'+location.hostname+(pathMode()?hrefFor(routeLink.slice(1)):'/'+routeLink) : '';
  const source=warning?warning.source:q?sourceUrl(q):tool?projectUrl(tool):'';
  const kind=type==='contribute'?'test':type;
  const request=q&&!archived(q)&&q.followups.find(f=>f.kind===kind);
  const prompt=request?request.label:'';
  let title,body,template,other;
  if(type==='incident'){
    title='Share an incident';
    body='<p class="lead">Describe what happened to you, or share the original report if someone has already written it up.</p>'+
      section('What to include','<p>Tell us what you asked the agent to do, what it did and how you checked the outcome. Include the tool, version and relevant settings if known.</p>');
    template=['What I asked the agent to do','What happened and how I checked','Tool, version and setup, if known','Reporter and date','Original public report or comment, if any','Public correction or fix, if any'];
    other=section('Already reported?',link('#questions/reports','Browse incident reports'));
  }else if(type==='propose'){
    title='Request a test';
    body='<p class="lead">Start with one promise a user can check. If the claim and test are already on GitHub, send their links.</p>'+
      section('What we need','<ul><li>The published claim, including its limits.</li><li>A tagged release with a license that lets us publish our findings.</li><li>The exact setup and a test we can repeat.</li></ul>')+
      section('How it works','<p>We agree on what the claim covers, record the plan and check the outcome. We publish unfavorable results too. A badge covers only the tested claim and setup.</p><p>If we select a maker’s claim and tests for a badge, the first replication is free. Anyone can fund a test, and subscriptions can fund further testing. Each assay page names who paid, and payment never changes the result.</p>');
    template=['Tool and release','Link to the published claim and its limits','Setup','Link to a test or instructions to repeat it'];
    other=section('Already proposed?',link(proposedTests,'See what’s already proposed'))+
      section('For toolmakers',snippets([link('#about','Why we test tools'),link(rules+'#what-we-need-from-a-toolmaker','Testing requirements'),link(rules+'#independence-and-money','Funding and independence'),link(rules+'#showing-your-badge','Badge guidelines'),link('#tools','Find an existing result')]));
  }else if(type==='contribute'){
    title='Contribute an assay';
    body='<p class="lead">Describe a test here or share a plan, runnable test or completed assay from your repository.</p>'+
      section('What does it test?',
        '<p>Describe the claim and setup, what should happen and how someone else can check the outcome. Include any limits or unexpected results.</p>');
    template=['Claim and limits','Tool, version and setup','How to repeat the test','Results, if run','Who wrote it and who ran it','Link to my plan, test or assay, if any'];
    other=section('How we use your work','<p>We credit the original authors and testers, link their evidence and label our own verification separately.</p>'+link(rules,'How Assay works'))+
      section('Reran an existing test?',link('#badges','Find the result and share a reproduction'));
  }else if(type==='worked'){
    title='Share what worked for me';
    body='<p class="lead">What changed after you tried it?</p>'+
      section('One example is enough','<p>Tell us what you tried, how you checked the result and where it stopped working. If you’ve already written it up, send the link. We credit the original author.</p>');
    template=['Link to my reply or report, if public','Tool, version and setup','What I tried','How I checked the result','Limits or surprises','How to credit me'];
    other=section('How we use your answer','<p>We review contributions before adding them. We label a personal experience separately from our advice and from an independent test.</p>')+
      section('Have a repeatable test?',link(q?'#contribute/questions/'+q.id:'#contribute','Contribute an assay'));
  }else if(type==='evidence'){
    title=warning?'Correct a warning':'Share evidence or a correction';
    body=warning?'<p class="lead">Link to the public fix or correction and identify the versions it covers.</p>':
      '<p class="lead">Tell us what needs correcting or link to the original discussion, test, assay or badge.</p>'+
      section('What would help?','<p>Tell us who wrote it and which finding it adds to or corrects. For a badge, include the result it links to. We credit the original author and label our analysis and tests.</p>');
    template=['What this adds or corrects','Affected version or setup, if known','Public link, if any'];
    other=warning?'':section('Challenging an assay?',link('#badges','Find the result and challenge it'));
  }else{
    title='Ask for advice';
    body='<p class="lead">What do you want your agent to do? Where should it stop?</p>'+
      '<p>Include the tool, its version if you know it, and the decision you’re trying to make.</p>';
    template=['What I want to do','What must stay under my control','Tool and version, if known','Existing public discussion, if any'];
    other='';
  }
  body+=publicDraft(title+(context?' — '+context:''),[context,pageLink,source,prompt],template);
  const back=type==='ask'?'':warning?crumb('Warnings','#warnings'):!q&&(type==='propose'||tool)?crumb('Tools','#tools'):crumb('Research','#questions');
  return layout(title,ref+(prompt?'<p class="specific">'+prompt+'</p>':'')+body,other,back);
}
function settingsPage(){
  return layout('What do my settings allow?',
    '<p class="lead">Stay Safe reads Claude Code and Codex settings, saved approvals and project instructions on your machine.</p>'+
    section('Check locally','<p>On macOS or Linux with uv, run this from the project folder. Stay Safe reads the settings without running the tools or changing their permissions.</p><pre>uvx --python 3.11 stay-safe@'+staySafeVersion+' --include-private</pre>'+snippets([link(gh+'chalkbadger/stay-safe#install-from-pypi','Installation guide'),link(catalog+'docs/example-report.md','Sample report')]))+
    section('Compare with a test','<p>Check whether the version, permissions and route match. An installation can also depend on something outside the settings file.</p>'+link('#questions/proof','Prismor’s enrollment test')),'',crumb('Builders','#home'));
}

const search=document.querySelector('#search');
// Real page URLs. Internally the app keeps the old hash routes ("questions/i52", "warnings/CBW-2026-0003"): hrefFor turns
// one into its page path, and pathToRoute reads the current page back. Offline copies (file:) and the tests keep hash routes.
const pathMode=()=>typeof location.pathname==='string'&&location.protocol!=='file:';
const topicViews={reports:'incidents',tested:'tests',unanswered:'open-tests'};
const viewOf=slug=>Object.keys(topicViews).find(k=>topicViews[k]===slug)||'';
const pageNames={ask:'advice'};
function hrefFor(route){
  const [path,query='']=route.split('?');
  const parts=path.split('/'),[tab,id,key]=parts;
  const qs=query?'?'+query:'';
  if(!tab||tab==='home')return '/'+qs;
  if(['questions','research','findings'].includes(tab)){
    if(!id)return '/research/'+qs;
    if(id==='reports'||id==='most-reported')return '/incidents/'+qs;
    if(id==='tested')return '/tests/'+qs;
    if(id==='unanswered')return '/research/open-tests/'+qs;
    if(id==='topic')return '/research/topic/'+key+'/'+(parts[3]?(topicViews[parts[3]]||parts[3])+'/':'')+qs;
    const q=findQuestion(id==='cost'&&key==='key'?'paid-key':id);
    return '/findings/'+(q?q.id:id).toLowerCase()+'/'+qs+(key?'#reply-'+key:'');
  }
  if(tab==='warnings')return '/warnings/'+(id?id.toLowerCase()+'/':'')+qs+(key==='do'?'#reply-do':'');
  if(tab==='tools')return '/tools/'+(id?id+'/':'')+qs;
  if(tab==='badges')return query?'/limits/'+qs:'/#builders-tested';
  if(tab==='limits')return '/limits/'+qs;
  if(tab==='builders')return '/builders/'+qs;
  if(tab==='toolmakers'||tab==='incidents'||tab==='risks')return '/builders/#builders-'+(tab==='risks'?'checks':tab);
  if(tab==='install')return '/#install';
  if(tab==='report'||tab==='sample-report')return '/report/';
  const params=new URLSearchParams(query), rest=parts.slice(1).join('/');
  if(rest)params.set('for',rest);
  const p=params.toString();
  return '/'+(pageNames[tab]||tab)+'/'+(p?'?'+p:'');
}
function pathToRoute(pathname,search=''){
  const [a,b,c,d]=pathname.split('/').filter(Boolean);
  const params=new URLSearchParams(search), rest=params.get('for');
  params.delete('for');
  const q=params.toString(), qs=q?'?'+q:'';
  let r;
  if(!a)r='';
  else if(a==='research')r=b==='open-tests'?'questions/unanswered':b==='topic'&&c?'questions/topic/'+c+(d?'/'+(viewOf(d)||d):''):'questions';
  else if(a==='incidents')r='questions/reports';
  else if(a==='tests')r='questions/tested';
  else if(a==='findings')r='questions/'+(b||'');
  else if(a==='warnings')r='warnings'+(b?'/'+(warnings.find(w=>w.id.toLowerCase()===b)?.id||b.toUpperCase()):'');
  else if(a==='tools')r='tools'+(b?'/'+b:'');
  else if(a==='limits')r=q?'badges':'limits';
  else r=(Object.keys(pageNames).find(k=>pageNames[k]===a)||a)+(rest?'/'+rest:'');
  return r+qs;
}
// A hash is an in-page anchor (reply-…, builders-…, install on the home page) or an old route to move to its page.
const isAnchor=h=>!h||h==='main'||/^(reply-|builders-)/.test(h)||h==='install'&&!!document.getElementById('install');
const hashRoute=()=>location.hash.slice(1);
// The current route: an old #route when the address has one, otherwise the page path.
function here(){
  const h=hashRoute();
  if(!isAnchor(h))return h;
  return pathMode()?pathToRoute(location.pathname,location.search||''):'';
}
// In page mode, internal #route links become page paths; in-page anchors stay.
const toPaths=html=>pathMode()?html.replace(/href="#([^"]+)"/g,(m,r)=>r==='main'||/^(reply-|builders-)/.test(r)?m:'href="'+hrefFor(r.replaceAll('&amp;','&')).replaceAll('&','&amp;')+'"'):html;
const term=()=>new URLSearchParams(here().split('?')[1]||'').get('q')||'';
const route=()=>here().split('?')[0].split('/');
function render(focus=true){
  if(location.hash==='#main'){main.focus();return;}
  const parts=route(),[tab,id,key]=parts;
  const q=findQuestion(id==='cost'&&key==='key'?'paid-key':id);
  let page, nav=tab, listing=false;
  if(tab==='questions'&&q)page=singleQuestion(q);
  else if(tab==='warnings'&&id)page=singleWarning(id);
  else if(tab==='warnings'||tab==='badges'||(tab==='tools'&&!Object.hasOwn(toolsIndex,id||''))){page=builders(tab,term());listing=true;}
  else if(tab==='tools')page=singleTool(id);
  else if(['builders','toolmakers','incidents','limits','risks'].includes(tab))page=builders(tab==='builders'?'warnings':tab);
  else if(tab==='reproduce'||tab==='challenge'){
    page=resultResponse(tab,id);
    nav='badges';
  }else if(['worked','incident','evidence','propose','contribute','ask'].includes(tab)){
    const safe=parts.every(p=>/^[a-z0-9-]+$/i.test(p)&&!(p in Object.prototype));
    page=submission(safe?parts:[tab]);
    if(tab!=='ask')nav=id==='warnings'?'warnings':id==='tools'||(tab==='propose'&&id!=='questions')?'tools':'questions';
  }else if(tab==='participate')page=participate(q);
  else if(tab==='suggest')page=repositorySuggestion();
  else if(tab==='settings')page=settingsPage();
  else if(tab==='about'){page=about();nav='about';}
  else if(tab==='report'||tab==='sample-report'){page=reportPage();nav='report';}
  else if(['questions','research','findings'].includes(tab)){page=research();nav=viewState().view==='tested'?'tests':'questions';listing=true;}
  else {page=builders();nav='builders';}
  main.innerHTML=toPaths(page);
  const contribute=document.getElementById('participate-link');
  if(contribute)contribute.setAttribute('href',tab==='questions'&&q?'#participate/'+q.id:'#participate');
  search.hidden=!listing;
  search.placeholder=tab==='tools'?'Search tools or status':tab==='warnings'?'Search warnings or tools':tab==='badges'?'Tool, claim or assay ID':'Tool, setting, reporter or ID';
  search.setAttribute('aria-label',tab==='tools'?'Search tools':tab==='warnings'?'Search warnings':tab==='badges'?'Search badges':'Search findings');
  search.value=listing?term():'';
  if(search.value)filterRows(false);
  document.title=main.querySelector('h1').textContent+' · chalkbadger';
  const askHref=tab==='questions'&&q?'#ask/'+q.id:
    tab==='tools'&&Object.hasOwn(toolsIndex,id)?'#ask/tools/'+id:
    tab==='ask'?'#'+here():'#ask';
  // Findings live under Research; tools, badges and warnings under Builders.
  nav={questions:'research',tools:'builders',badges:'builders',warnings:'builders',toolmakers:'builders',incidents:'builders',limits:'builders',risks:'builders',report:'builders','sample-report':'builders',home:'builders',install:'builders'}[nav]||nav;
  // The same menu and logo on every page: the logo goes home; stay-safe, Research, Tests, About, Ask for advice.
  document.querySelectorAll('[data-tab]').forEach(a=>{
    if(a.dataset.tab==='ask')a.setAttribute('href',pathMode()?hrefFor(askHref.slice(1)):askHref);
    if(a.dataset.tab===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const target={badges:'tested',limits:'badges',risks:'checks'}[tab]||tab;
  const section=!id&&!search.value&&(document.getElementById('builders-'+target)||tab==='install'&&document.getElementById('install'));
  const answer=tab==='questions'&&q&&key&&document.getElementById('reply-'+key)||tab==='warnings'&&key==='do'&&document.getElementById('reply-do')||section;
  if(answer){answer.focus({preventScroll:true});answer.scrollIntoView({block:'start'});}
  else if(focus){main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function filterRows(save=true){
  const [tab]=route();
  const {topic,view}=viewState();
  const query=search.value;
  const suffix=query?'?q='+encodeURIComponent(query):'';
  const directory=['tools','warnings','badges'].includes(tab);
  const results=document.getElementById('results');
  if(!results&&!directory)return;
  if(directory)main.innerHTML=toPaths(builders(tab,query));
  else results.innerHTML=toPaths(rowList(view,query,topic,save?1:pageNumber()));
  const listing=(directory?'#'+tab:listingUrl(topic,view))+suffix;
  if(save&&location.protocol!=='file:')history.replaceState(null,'',pathMode()?hrefFor(listing.slice(1)):listing);
  const extras=main.querySelector('.home-extras');
  if(extras)extras.hidden=!!query;
  document.querySelectorAll('.filters a, .topics a, .reset-topic a').forEach(a=>{if(pathMode())a.search=suffix;else a.hash=a.hash.split('?')[0]+suffix;});
}
main.addEventListener('input',e=>{
  if(e.target.id==='repo-link')e.target.setCustomValidity('');
});
// The install switch shows the line for the chosen agent.
main.addEventListener('click',e=>{
  const copy=e.target.closest&&e.target.closest('[data-copy]');
  if(copy){
    const row=copy.parentElement, text=row.dataset.copyText||row.querySelector('pre').textContent;
    navigator.clipboard?.writeText(text).then(()=>{copy.textContent='Copied';setTimeout(()=>{copy.textContent='Copy';},1600);});
    return;
  }
  const button=e.target.closest&&e.target.closest('[data-agent]');
  if(!button)return;
  main.querySelectorAll('[data-agent]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  main.querySelectorAll('[data-panel]').forEach(p=>{p.hidden=p.dataset.panel!==button.dataset.agent;});
});
main.addEventListener('submit',e=>{
  const form=e.target;
  if(!form.matches('.repo-form'))return;
  e.preventDefault();
  const field=form.querySelector('input');
  const draft=linkedDraft(form.dataset.draft,field.value);
  if(draft){location.assign(draft);return;}
  field.setCustomValidity('Use a public https://github.com/owner/repository link without a query string.');
  field.reportValidity();
});
search.addEventListener('input',()=>filterRows());
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
// Old #route links (bookmarks, other sites) move to their page; in-page anchors just scroll.
window.addEventListener('hashchange',()=>{
  const h=hashRoute();
  if(pathMode()&&typeof location.replace==='function'){if(!isAnchor(h))location.replace(hrefFor(h));}
  else render();
});
if(pathMode()&&typeof location.replace==='function'&&!isAnchor(hashRoute()))location.replace(hrefFor(hashRoute()));
else render(false);
