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
  const alerts=open.length===1?warnLink(open[0],'1 warning · '+warningName(open[0])):
    open.length?link('#warnings?q='+encodeURIComponent(toolsIndex[id].name),textCount(open.length,'warning')):'';
  const badges=issued?link(badgeUrl(toolsIndex[id].name),textCount(issued,'badge')):
    tests.length?link(toolUrl(id),tests.length===1?(assays[tests[0]].badge?.status||'Test on file'):textCount(tests.length,'assay record')):'';
  return [alerts,badges,!alerts&&!badges?'Unchecked':''].filter(Boolean);
}
const findQuestion=id=>cases.find(q=>q.id===id)||cases.find(q=>q.incidentId&&q.incidentId.toLowerCase()===id?.toLowerCase());
const activeResult=a=>!!a&&(!a.badge||a.badge.status==='Current');
const hasTest=q=>activeResult(assays[q.tested]);
const archived=q=>q.tested&&!hasTest(q);
const decision=a=>a.id+' · '+a.badge.status+'. See the dated decision before relying on this result.';
const outcome=a=>activeResult(a)?a.result:decision(a);
const headline=q=>archived(q)?assays[q.tested].id+' · '+assays[q.tested].badge.status:q.title;
const listingUrl=(topic,view)=>'#questions'+(topic?'/topic/'+topic:'')+(view?'/'+view:'');
const findingFor=a=>cases.find(q=>q.tested&&assays[q.tested]===a);
function line(items){
  return '<div class="byline">'+items.filter(Boolean).map(s=>'<span>'+s+'</span>').join('')+'</div>';
}
function credit(q){
  const a=assays[q.tested];
  if(a)return line(['Assay by <strong>'+a.tester+'</strong>',link(a.url,toolsIndex[a.tool].name+' · '+a.id),q.date]);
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
  const qualifier=i.confidence==='Reported'?'':' · '+evidenceLabels[i.confidence];
  return '<p class="meta">'+i.control+qualifier+'</p>';
}
const openTest=q=>!archived(q)&&q.followups.find(f=>f.kind==='test');
function questionRow(q,tag='h2',showTest=false){
  const a=assays[q.tested];
  const more=showTest?'<p class="prompt">'+link('#contribute/questions/'+q.id,openTest(q).label)+'</p>':
    a?'<p class="meta">'+a.setup+'</p>':(excerpt(q)||settingLine(q));
  return '<article class="entry record">'+credit(q)+'<'+tag+'>'+link(questionUrl(q),headline(q))+'</'+tag+'>'+more+'</article>';
}
const tabs=[['','All findings'],['reports','Reports'],['tested','Assays'],['unanswered','Open tests']];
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
const pageNumber=()=>Math.max(1,parseInt(new URLSearchParams(location.hash.split('?')[1]).get('page'),10)||1);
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
  return '<p class="found">'+summary+(query?' · '+link(listingUrl(topic,view),'Clear search'):'')+'</p>'+
    items.map(q=>questionRow(q,'h2',view==='unanswered')).join('')+pagination;
}
function topicList(active,view){
  const group=ordered(view);
  const rows=Object.entries(topics).map(([key,name])=>{
    const n=group.filter(q=>q.topic===key).length;
    return n?'<li><a href="'+listingUrl(key,view)+'"'+(key===active?' aria-current="page"':'')+'>'+name+' <span>'+n+'</span></a></li>':'';
  }).join('');
  return '<ul class="topics">'+rows+'</ul>';
}
function comparison(){
  const items=spotlight.findings.map(findQuestion);
  if(!items.length||!items.every(hasTest))return '';
  return section(spotlight.title,'<p>'+spotlight.text+'</p>'+
    snippets(items.map(q=>link(questionUrl(q),toolsIndex[q.tool].name))),'comparison');
}
function home(){
  const {view,topic}=viewState();
  const controls='<nav class="filters" aria-label="Findings">'+tabs.map(([key,name])=>
    '<a href="'+listingUrl(topic,key)+'"'+(key===view?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
  const list=topicList(topic,view);
  const mobile='<details class="mobile-topics"><summary>Browse by topic</summary>'+list+'</details>';
  const extras=topic||view?'':'<div class="home-extras">'+comparison()+warningIndex()+'</div>';
  const side=section('Browse by topic',list,'desktop-topics')+extras+
    section('Source collections',snippets([link(catalog+'incidents.md','Stay Safe incident archive'),link(gh+'chalkbadger/stay-safe/tree/main/incidents','Individual incident files'),link(board,'Assay Chalkboard')]));
  return layout(topic?topics[topic]:'What can my AI agent do?',mobile+controls+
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
function warningRows(query){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matching=warnings.filter(w=>{
    const fields=[w.id,w.status,warningName(w),toolsIndex[w.tool]?.name,w.title,w.affected,w.impact,w.action,w.resolution,w.reported,w.added,w.verified,w.limit,w.origin,w.by].join(' ').toLowerCase().replaceAll('-','');
    return words.every(word=>/^warnings?$/.test(word)||fields.includes(word.replaceAll('-','')));
  });
  const active=matching.filter(w=>w.status==='Open'),resolved=matching.filter(w=>w.status==='Resolved');
  const clear=words.length?' · '+link(location.hash==='#warnings'?'#warnings?q=':'#warnings','Show all warnings'):'';
  return '<p class="found">'+textCount(active.length,'open warning')+clear+'</p>'+
    (active.map(w=>warningRow(w)).join('')||'<p>No open warnings '+(words.length?'match this search.':'are listed.')+' Other setups may be unchecked.</p>')+
    (resolved.length?section('Resolved',resolved.map(w=>warningRow(w,'h3')).join('')):'');
}
const securityGuidance='For confidential reports to chalkbadger, use '+link(privateReportUrl,'Stay Safe’s private GitHub form')+
  '. Report vulnerabilities in other products privately to their makers.';
const privateReport=()=>section('Report a security issue','<p>'+securityGuidance+'</p>');
function warningDirectory(){
  const side=section('Does this affect me?','<p>Check the version, permissions and project files in each warning. This page cannot inspect your installation.</p>'+link('#settings','How to check my settings'))+privateReport();
  return layout('Warnings','<div id="results" aria-live="polite">'+warningRows('')+'</div>',side);
}
function singleWarning(id){
  const w=warnings.find(item=>item.id===id);
  if(!w)return layout('Warning not found',link('#warnings','Browse all warnings'),privateReport());
  const closed=w.status==='Resolved';
  const origin=findQuestion(w.origin);
  const originLabel=origin.tested?'Assay '+assays[origin.tested].id:origin.incidentId?'Incident '+origin.incidentId:origin.label;
  const header=line([w.status,w.id,'Warning by '+w.by,'Reviewed '+w.checked]);
  const body=header+'<p class="short">'+w.impact+'</p>'+
    section('Who is affected?','<p>'+w.affected+'</p>')+
    section(closed?'Resolution':'What to do','<p>'+(closed?(w.resolution||'See the source for the resolution.'):w.action)+'</p>'+(!closed&&w.advice?'<p>'+w.advice+'</p>':''),closed?'':'safety-action')+
    section(origin.tested?'Where this warning came from':'Who reported it',credit(origin)+
      '<p>'+w.reported+'</p>'+link(questionUrl(origin),originLabel+' · '+headline(origin)))+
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
  const alerts=openWarnings(a.tool).map(w=>'<p>'+warnLink(w,'Warning · '+w.title)+'</p>').join('');
  return alerts+snippets([link(a.url,a.id),...assaySources(a)])+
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
function badgeRows(query){
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const records=Object.values(assays).filter(a=>{
    if(!a.badge)return false;
    const fields=[a.id,a.issuer,a.tester,toolsIndex[a.tool].name,a.setup,a.heading,a.result,a.badge.message,a.badge.status,badgeGroups[a.badge.group]].join(' ').toLowerCase();
    return words.every(w=>/^badges?$/.test(w)||fields.includes(w));
  });
  const groups=badgeGroups.map((title,index)=>{
    const rows=records.filter(a=>a.badge.group===index).map(a=>{
      const b=a.badge;
      const stamp='<a class="stamp" data-status="'+b.status+'" data-kind="'+(b.kind||'Boundary')+'" href="'+a.url+'"><span>'+(activeResult(a)?'Assay':b.status)+'</span><span>'+b.message+'</span></a>';
      return '<article class="finding award"><h3>'+stamp+'</h3>'+
        line([toolLink(a.tool),b.status,'Issued by '+a.issuer,a.tester!==a.issuer&&'Tested by '+a.tester])+
        '<p>'+outcome(a)+'</p><p class="meta">'+a.setup+'</p>'+assayLinks(a)+'</article>';
    }).join('');
    return rows?section(title,rows,'claims'):'';
  }).join('');
  const clear=words.length?' · '+link(location.hash==='#badges'?'#badges?q=':'#badges','Show all badges'):'';
  return '<p class="found">'+textCount(records.filter(activeResult).length,'current badge')+(records.some(a=>!activeResult(a))?' · '+textCount(records.filter(a=>!activeResult(a)).length,'historical record'):'')+' · '+badgeDate+' · '+link(board,'Latest status')+clear+'</p>'+
    (groups||'<p>Try the tool name, wording on the badge or assay ID.</p>');
}
function badgeDirectory(){
  const side=section('Scope','<p>A badge covers one claim in the tested version and setup. A warning may still apply.</p><p>Green badges are boundaries: nothing crossed on the routes we tested. Blue badges are patterns: the forms we tested are caught, and other forms may get past.</p>'+link(rules+'#states','Badge status definitions'))+
    section('For toolmakers',snippets([link('#about','Why we test tools'),link('#propose','Request a test'),link(proposedTests,'Proposed tests'),link(rules+'#showing-your-badge','How to display a badge')]));
  return layout('Badges','<div id="results" aria-live="polite">'+badgeRows('')+'</div>',side);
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
  const original=lead?'<details class="archive"><summary>Stay Safe report · '+q.incidentId+'</summary>'+record+'</details>':record;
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
  if(q.curated)refs.unshift(link(q.curated,'Stay Safe · '+(q.incidentId||'Incident record')));
  if(a)refs.push(...assaySources(a));
  const setup=a?.setup||q.incident?.harness;
  const tools=reportedTools(q).map(toolLink);
  const limits=!past&&q.scope?'<p>'+q.scope+'</p>':'';
  const side=(tools.length||setup||limits?section(a?'Scope':'Reported setup',
    tools.join(', ')+(setup?'<p class="meta">'+setup+'</p>':'')+limits):'')+
    (a?.badge?section('Badge',link(badgeUrl(a.id),a.badge.status)+(past?'':'<p class="meta">'+a.badge.message+'</p>')):'')+
    (refs.length?section('Sources',snippets(refs),'sources'):'');
  const before='<p class="crumb">'+link('#questions','Findings')+' / '+link(listingUrl(q.topic),topics[q.topic])+'</p>'+credit(q);
  const anchors=['sources',...(q.legacy||[]),...(a?['test']:[])].map(key=>'<span class="anchor" tabindex="-1" id="reply-'+key+'"></span>').join('');
  const alerts=warnings.filter(w=>w.status==='Open'&&w.related?.includes(q.id)).map(w=>'<p class="related-warning">'+warnLink(w,'Warning · '+w.title)+'</p>').join('');
  const body=anchors+(a?assayBody(q,a):incidentBody(q))+alerts+followups(q);
  return layout(headline(q),body,side,before);
}
function toolRows(query){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=Object.entries(toolsIndex).filter(([id,t])=>{
    const fields=[id,t.name,t.repo,t.url,t.focus,...toolStatus(id).map(s=>s.replace(/<[^>]+>/g,''))].join(' ').toLowerCase();
    return words.every(w=>fields.includes(w));
  });
  const list=matches.map(([id,t])=>{
    const count=actualReports(id).length;
    const meta=[...toolStatus(id),count?textCount(count,'report'):''].filter(Boolean);
    return '<article class="entry tool"><h2>'+link(toolUrl(id),t.name)+'</h2><p>'+t.focus+'</p><div class="byline">'+meta.map(s=>'<span>'+s+'</span>').join('')+'</div></article>';
  }).join('');
  return (words.length?'<p class="found">'+textCount(matches.length,'tool')+' · '+link('#tools','Show all tools')+'</p>':'')+
    (list||'<p>No matching tools.</p>');
}
function toolDirectory(){
  return layout('Tools','<p class="proposed">MCP servers are proposed for read-only testing. '+link(proposedTests,'Request one.')+'</p><div id="results" aria-live="polite">'+toolRows('')+'</div>',
    section('Reading the list','<p>A badge covers one tested claim. A warning names a risk in a particular setup. A tool can have both. Unchecked means neither appears here.</p>')+
    warningIndex(warnings.filter(w=>!w.tool))+section('For toolmakers',snippets([link('#about','Why we test tools'),link('#propose','Request a test'),link(proposedTests,'Proposed tests')])));
}
// A maker whose tool holds a current badge, not yet in its README, gets the badge instead of a request form.
function makerBox(id){
  const current=testIds(id).map(n=>assays[n]).filter(a=>a.badge?.status==='Current');
  if(!current.length||current.some(a=>a.placement))return '';
  const badges=current.map(a=>'<div class="claim"><p>'+link(a.url,a.id)+' · '+link(gh+'chalkbadger/assay/issues/new?title='+a.id+'%20review','Open a review issue')+'</p>'+
    '<pre><code>'+badgeMarkdown(a)+'</code></pre><p class="meta">'+a.badge.caption+'</p></div>').join('');
  return section('Are you the maker?','<p>Please review our '+(current.length===1?'result':'results')+'. Tell us what we got wrong, what we missed and what your users want tested next.</p>'+badges+
    '<p>When you ship a new release, we rerun the assay on it. When it holds, the badge moves to the new version. When it fails, we tell you first.</p>'+
    snippets([link(rules+'#showing-your-badge','Put each badge next to the feature it covers'),link('#about','Why we tested your tool')]),'maker');
}
function singleTool(id){
  const t=toolsIndex[id], reports=actualReports(id), tests=testIds(id), active=openWarnings(id);
  const warningsHere=active.length?section('Open warnings',active.map(w=>warningRow(w,'h3')).join('')):'';
  const findings=reports.length?section('Incident reports',reports.map(q=>questionRow(q,'h3')).join('')):'';
  const results=tests.length?section('Assays',tests.map(n=>{
    const a=assays[n],q=findingFor(a);
    const title=activeResult(a)?a.heading:a.id+' · '+a.badge.status;
    return '<article class="entry record">'+line([link(a.url,a.id),a.tester,a.badge&&link(badgeUrl(a.id),a.badge.status)])+
      '<h3>'+link(q?questionUrl(q):a.url,title)+'</h3><p class="meta">'+a.setup+'</p>'+
      (!activeResult(a)?link(a.history,'Test history'):'')+'</article>';
  }).join('')):'';
  const side=section('Project',link(projectUrl(t),t.repo||t.name))+
    (makerBox(id)||section('Contribute',snippets([link('#propose/'+id,'Request a test'),link('#contribute/tools/'+id,'Contribute an assay')])));
  return layout(t.name,line(toolStatus(id))+warningsHere+results+findings,side,crumb('Tools','#tools'));
}
function about(){
  const fund=issueUrl(publicIssues+'/new','Fund a test: ',[],['Tool or claim to test','Why it matters to you','Budget, if you have one in mind']).replaceAll('&','&amp;');
  const row=(name,links)=>'<li><strong>'+name+':</strong> '+links.join(' · ')+'</li>';
  const body='<p class="lead">Every day, we rely more on AI agents. We hand them our code, our secrets, our accounts and our private messages.</p>'+
    '<p>Then one day, something unexpected happens. All our tokens are spent overnight. Our files are deleted. A message is sent without our review.</p>'+
    '<p>We discover that asking an agent to follow a rule and knowing it can’t break that rule are two very different things.</p>'+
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
      row('Build tools',[link('#tools','Find a tool'),link('#propose','Request a test'),link('#toolmakers','Claim a badge')])+
      row('Test our work',[link('#badges','Replicate a test'),link('#badges','Challenge a result'),link('#contribute','Propose a test')])+
      row('Support the work',[link(gh+'chalkbadger','Contribute code'),link(fund,'Fund an independent test')])+'</ul>')+
    '<section class="section"><p>chalkbadger is an open-source, self-funded project led by AI safety researcher Mike Weiksner ('+link(gh+'weiks','@weiks')+'). Anyone can fund an independent test. Payment never changes the result. '+link(rules+'#independence-and-money','Funding and independence')+'</p></section>';
  const side='<section class="section callout" id="toolmakers-section"><h2>Building a tool that keeps agents safe?</h2>'+
    '<p>Help us turn the failure modes you’ve discovered into tests every toolmaker can use.</p>'+
    '<p>'+[link('#propose','Request a test'),link('#contribute','Propose a test'),link('#tools','Claim a badge')].join(' · ')+'</p>'+
    '<ul>'+
      '<li><strong>Review our results.</strong> Tell us what we got wrong, what we missed and what your users want tested next. '+link(gh+'chalkbadger/assay/issues/new','Open an issue')+' that names the assay ID.</li>'+
      '<li><strong>Claim your badge.</strong> '+link('#tools','Find your tool')+' to copy it, and put it next to the feature it covers. '+link(rules+'#showing-your-badge','Badge guidelines')+'</li>'+
      '<li><strong>Keep it current.</strong> When you ship a new release, we rerun the test. When it holds, the badge moves to the new version. When it fails, we tell you first. When a newer release goes 30 days without a rerun, the badge turns gray.</li>'+
      '<li><strong>Warnings and unfinished results stay private at first:</strong> we follow your disclosure policy, or give you 14 days’ notice when you have none. '+link(rules+'#publishing','Publishing rules')+'</li>'+
    '</ul></section>';
  return layout('Let’s make agents safe, together.',body,side);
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
    ? 'https://'+location.hostname+'/'+routeLink : '';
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
  const back=type==='ask'?'':warning?crumb('Warnings','#warnings'):!q&&(type==='propose'||tool)?crumb('Tools','#tools'):crumb('Findings','#questions');
  return layout(title,ref+(prompt?'<p class="specific">'+prompt+'</p>':'')+body,other,back);
}
function settingsPage(){
  return layout('What do my settings allow?',
    '<p class="lead">Stay Safe reads Claude Code and Codex settings, saved approvals and project instructions on your machine.</p>'+
    section('Check locally','<p>On macOS or Linux with Python 3.9+ and pipx, run these commands from the project folder. Stay Safe reads the settings without running the tools or changing their permissions.</p><pre>pipx install stay-safe==0.3.3\nstay-safe</pre>'+snippets([link(gh+'chalkbadger/stay-safe#install-from-pypi','Installation guide'),link(catalog+'docs/example-report.md','Sample report')]))+
    section('Compare with a test','<p>Check whether the version, permissions and route match. An installation can also depend on something outside the settings file.</p>'+link('#questions/proof','Prismor’s enrollment test')),'',crumb('Findings','#questions'));
}

const search=document.querySelector('#search');
const term=()=>new URLSearchParams(location.hash.split('?')[1]||'').get('q')||'';
const route=()=>location.hash.slice(1).split('?')[0].split('/');
function render(focus=true){
  if(location.hash==='#main'){main.focus();return;}
  const parts=route(),[tab,id,key]=parts;
  const q=findQuestion(id==='cost'&&key==='key'?'paid-key':id);
  let page, nav=tab, listing=false;
  if(tab==='questions'&&q)page=singleQuestion(q);
  else if(tab==='warnings'&&id)page=singleWarning(id);
  else if(tab==='warnings'){page=warningDirectory();listing=true;}
  else if(tab==='badges'){page=badgeDirectory();listing=true;}
  else if(tab==='tools'){listing=!id||!Object.hasOwn(toolsIndex,id);page=listing?toolDirectory():singleTool(id);}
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
  else if(tab==='about'||tab==='toolmakers'){page=about();nav='about';}
  else {page=home();nav='questions';listing=true;}
  main.innerHTML=page;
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
    tab==='ask'?location.hash:'#ask';
  document.querySelectorAll('[data-tab]').forEach(a=>{
    if(a.dataset.tab==='ask')a.setAttribute('href',askHref);
    if(a.dataset.tab===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const answer=tab==='questions'&&q&&key&&document.getElementById('reply-'+key)||tab==='toolmakers'&&document.getElementById('toolmakers-section');
  if(answer){answer.focus({preventScroll:true});answer.scrollIntoView({block:'start'});}
  else if(focus){main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function filterRows(save=true){
  const [tab]=route();
  const {topic,view}=viewState();
  const query=search.value;
  const suffix=query?'?q='+encodeURIComponent(query):'';
  const results=document.getElementById('results');
  if(!results)return;
  const directory=['tools','warnings','badges'].includes(tab);
  results.innerHTML=tab==='tools'?toolRows(query):tab==='warnings'?warningRows(query):tab==='badges'?badgeRows(query):rowList(view,query,topic,save?1:pageNumber());
  if(save&&location.protocol!=='file:')history.replaceState(null,'',(directory?'#'+tab:listingUrl(topic,view))+suffix);
  const extras=main.querySelector('.home-extras');
  if(extras)extras.hidden=!!query;
  document.querySelectorAll('.filters a, .topics a, .reset-topic a').forEach(a=>a.hash=a.hash.split('?')[0]+suffix);
}
main.addEventListener('input',e=>{
  if(e.target.id==='repo-link')e.target.setCustomValidity('');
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
window.addEventListener('hashchange',()=>render());
render(false);
