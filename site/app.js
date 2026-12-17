'use strict';
const main=document.getElementById('main');
const mail='mike@chalkbadger.com';
const link=(url,text)=>'<a href="'+url+'">'+text+'</a>';
const questionUrl=q=>'#questions/'+q.id;
const toolUrl=id=>'#tools/'+id;
const testIds=id=>Object.keys(assays).map(Number).filter(n=>assays[n].tool===id);
const email=(subject,body)=>'mailto:'+mail+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
const textCount=(n,noun)=>n+' '+noun+(n===1?'':'s');
const board=ass+'CHALKBOARD.html';
const sourceUrl=o=>o.url||issue(toolsIndex[o.tool].repo,o.n);
const sourceName=o=>o.label||toolsIndex[o.tool].name+' #'+o.n;
function sourceHost(o){
  const host=new URL(sourceUrl(o)).hostname;
  return host==='github.com'?'GitHub':host;
}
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
  return '<div class="columns"><div class="content">'+before+'<h1>'+title+'</h1>'+body+'</div><aside>'+side+'</aside></div>';
}
function press(title,url,cls=''){
  return '<a class="action '+cls+'" href="'+url+'">'+title+'</a>';
}
const askPrompt=()=>section('Still deciding?', '<p>Tell us what the agent should do and where it should stop. A link to an existing discussion is welcome.</p>'+link('#ask','Ask for advice'));
const makerPrompt=(id='')=>section('I make a tool',
  '<p>Which promise do you want people to be able to check? Send a link to the claim and a test we can run.</p>'+
  press('Request a badge','#propose'+(id?'/'+id:''))+
  '<p class="small">We publish what we find, including failures. '+link(rules+'#independence-and-money','Who pays for testing?')+'</p>','maker');

const originals=q=>q.kind==='Assay'?[]:[q,...(q.also||[])];
const incidents=q=>originals(q).filter(o=>o.kind!=='Test review');
const names=q=>[...new Set([q.tool,...(q.also||[]).map(o=>o.tool)].filter(Boolean))];
const forTool=id=>cases.filter(q=>names(q).includes(id));
const actualReports=id=>cases.flatMap(incidents).filter(o=>o.tool===id);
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
const findQuestion=id=>cases.find(q=>q.id===id);
const answerLink=(q,key)=>questionUrl(q)+'/'+key;
function sourceCount(q){
  const items=originals(q);
  if(!items.length)return '';
  const host=items.every(o=>sourceHost(o)==='GitHub')?'GitHub ':'';
  if(items.length>1)return link(answerLink(q,'sources'),textCount(items.length,host+'report'));
  const type=q.kind==='Test review'?q.author+' review':q.kind==='Research report'?q.label+' research':'User report';
  return link(sourceUrl(q),type+' on '+sourceHost(q));
}
// Keep the original URLs available after a review, including individual answers.
// A historical assay is evidence of a past decision, never a current recommendation.
const activeResult=a=>!!a&&(!a.badge||a.badge.status==='Current');
const hasTest=q=>activeResult(assays[q.tested]);
const archived=q=>q.tested&&!hasTest(q);
const decision=a=>a.id+' · '+a.badge.status+'. See the dated decision before relying on this result.';
const outcome=a=>activeResult(a)?a.result:decision(a);
const questionSummary=q=>archived(q)?decision(assays[q.tested]):q.summary;
const counts=q=>[
  sourceCount(q),
  q.experience?link(answerLink(q,q.experience.key),'Worked for one user'):'',
  !archived(q)&&q.answers.length?link(answerLink(q,q.answers[0].key),textCount(q.answers.length,'recommendation')):'',
  q.tested?link(answerLink(q,'test'),hasTest(q)?'Tested by '+assays[q.tested].tester:'Test history'):q.answers.length||q.experience?'':'Unanswered'
].filter(Boolean);
function line(items){
  return '<div class="byline">'+items.filter(Boolean).map(s=>'<span>'+s+'</span>').join('')+'</div>';
}
function questionRow(q,tag='h2'){
  const tools=names(q).map(toolLink).join(', ')||q.label;
  return '<article class="entry"><'+tag+'>'+link(questionUrl(q),q.title)+'</'+tag+'><p>'+questionSummary(q)+'</p>'+
    line([tools,...counts(q),q.updated.replace(' '+new Date().getFullYear(),'')])+'</article>';
}
const tabs=[
  ['','Recently updated',''],
  ['most-reported','Most reported','We count the reports linked here. Repeated reports can have different causes.'],
  ['unanswered','Unanswered','These questions still need an answer. Share a test or a link to a useful reply.'],
  ['tested','Independently tested','Each answer names the version and setup we tested. A related incident may have a different cause.']
];
const revisionRank=q=>Object.hasOwn(revisions,q.id)?Object.keys(revisions).indexOf(q.id):Infinity;
function ordered(view,query=''){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const questions=cases.filter(q=>{
    if(view==='unanswered'&&((!archived(q)&&q.answers.length)||hasTest(q)||q.experience))return false;
    if(view==='tested'&&!hasTest(q))return false;
    if(view==='most-reported'&&!incidents(q).length)return false;
    if(!words.length)return true;
    const test=hasTest(q)?assays[q.tested]:null;
    const haystack=[q.title,q.keywords,questionSummary(q),q.detail,q.next,...(archived(q)?[]:[q.cause,...q.answers.map(a=>a.text)]),...names(q).map(id=>toolsIndex[id].name),...originals(q).map(o=>[o.by,o.author,sourceName(o),sourceHost(o),o.summary,o.detail].join(' ')),q.experience?.text,test?.result,test?.id,test?.tester,test?.badge?.message].join(' ').toLowerCase();
    // A search for a badge should not match every mention of Chalkbadger.
    return words.every(w=>/^badges?$/.test(w)?!!test?.badge:haystack.includes(w.replace(/^[@#]/,'')));
  });
  return questions.sort((a,b)=>(view==='most-reported'&&incidents(b).length-incidents(a).length)||
    Date.parse(b.updated)-Date.parse(a.updated)||revisionRank(a)-revisionRank(b));
}
function rowList(view,term){
  const shown=ordered(view,term);
  return (term.trim()?'<p class="found">'+textCount(shown.length,'question')+'</p>':'')+
    shown.map(q=>questionRow(q)).join('')+
    section('Still looking?',link('#ask','Ask for advice')+' or '+link('#evidence','share a discussion from another site')+'.');
}
function home(view){
  const tab=tabs.find(t=>t[0]===view)||tabs[0];
  const controls='<nav class="filters" aria-label="Question views">'+tabs.map(([key,name])=>
    '<a href="#questions'+(key?'/'+key:'')+'"'+(key===tab[0]?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
  const sidebar=section('What we’ve learned',featured.filter(([key])=>hasTest(findQuestion(key)))
    .map(([key,title,summary,tool])=>'<article class="brief"><h3>'+link('#questions/'+key,title)+'</h3><p>'+summary+'</p>'+link(toolUrl(tool.toLowerCase()),tool)+'</article>').join('')+link('#questions/tested','All tested questions'))+
    warningIndex()+
    section('I make a tool','<p>See what people have reported, share a fix or suggest a test.</p>'+link('#tools','Find my tool'))+
    section('Where answers come from','<p>We summarize public reports and link to the originals. We label our advice and tests separately. Projects can keep their assays, tests and badges in their own repositories.</p>'+link('#evidence','Share a source'));
  return layout('What can my AI agent do?',controls+(tab[2]?'<p class="explain">'+tab[2]+'</p>':'')+
    '<div id="results" aria-live="polite">'+rowList(tab[0],'')+'</div>',sidebar);
}
function report(o,brief=false){
  const refs=[o.follow&&link(o.follow[1],o.follow[0]),...(o.extra||[]).map(p=>link(p[1],p[0])),o.curated&&link(o.curated,'Stay Safe record')];
  const credit=o.kind==='Test review'?o.author+' test review':o.by?'Reported by @'+o.by:'Research by '+o.label;
  return '<article class="report">'+line([credit,link(sourceUrl(o),sourceName(o)+' on '+sourceHost(o)),o.date])+
    '<p>'+o.summary+(brief?'':' '+o.detail)+'</p>'+(!brief&&refs.some(Boolean)?snippets(refs):'')+'</article>';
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
    const fields=[w.id,w.status,warningName(w),toolsIndex[w.tool]?.name,w.title,w.affected,w.impact,w.action,w.resolution,w.evidence,w.by].join(' ').toLowerCase().replaceAll('-','');
    return words.every(word=>/^warnings?$/.test(word)||fields.includes(word.replaceAll('-','')));
  });
  const active=matching.filter(w=>w.status==='Open'),resolved=matching.filter(w=>w.status==='Resolved');
  const clear=words.length?' · '+link(location.hash==='#warnings'?'#warnings?q=':'#warnings','Show all warnings'):'';
  return '<p class="found">'+textCount(active.length,'open warning')+clear+'</p>'+
    (active.map(w=>warningRow(w)).join('')||'<p>No open warnings '+(words.length?'match this search.':'are listed.')+' Other setups may be unchecked.</p>')+
    (resolved.length?section('Resolved',resolved.map(w=>warningRow(w,'h3')).join('')):'');
}
const privateReport=()=>section('Report a security issue','<p>Send new findings privately. Leave out credentials, customer data and malware.</p>'+
  link(email('Private security report','Tool and affected version — '),'Contact Chalkbadger'));
function warningDirectory(){
  const intro='<p class="lead">Check whether a known problem affects your setup and what you can do about it.</p>';
  const side=section('Does this affect me?','<p>Match the warning to your version, permissions and project files. This page cannot inspect your installation.</p>'+link('#settings','How to check my settings'))+
    section('What if a tool has a badge?','<p>A badge covers one tested promise. A warning can still apply to the same installation. Some tools remain unchecked.</p>'+link('#tools','Look up a tool'))+privateReport();
  return layout('Warnings',intro+'<div id="results" aria-live="polite">'+warningRows('')+'</div>',side);
}
function singleWarning(id){
  const w=warnings.find(item=>item.id===id);
  if(!w)return layout('Warning not found',link('#warnings','Browse all warnings'),privateReport());
  const closed=w.status==='Resolved';
  const header=line([w.status,w.id,w.by,'Reviewed '+w.checked]);
  const body=header+'<p class="short">'+w.impact+'</p>'+
    section('Who is affected?','<p>'+w.affected+'</p>')+
    section(closed?'Resolution':'What to do','<p>'+(closed?(w.resolution||'See the source for the resolution.'):w.action)+'</p>'+(!closed&&w.advice?'<p>'+w.advice+'</p>':''),closed?'':'safety-action')+
    section('Evidence and limits',(w.evidence?'<p>'+w.evidence+'</p>':'')+(w.limit?'<p>'+w.limit+'</p>':'')+
      snippets([link(w.source,w.sourceLabel||'Original source'),...(w.refs||[]).map(([name,url])=>link(url,name))]));
  const related=(w.related||[]).map(findQuestion).filter(Boolean);
  const side=(w.tool?section('Tool',toolLink(w.tool)):'')+
    (related.length?section('Related questions','<ul>'+related.map(q=>'<li>'+link(questionUrl(q),q.title)+'</li>').join('')+'</ul>'):'')+
    section('Has something changed?','<p>Send a link to a public fix or a correction. Include '+w.id+' so we can update the record.</p>'+link('#evidence','Share evidence'))+privateReport();
  return layout(w.title,body,side,crumb('Warnings','#warnings'));
}
function assayLinks(a,onBadgePage=false){
  const links=[link(a.url,'Read '+a.id),a.badge&&!onBadgePage&&link(badgeUrl(a.id),activeResult(a)?'Check badge':'Badge history'),a.evidence&&link(a.evidence,'Test evidence'),a.history&&link(a.history,'Test history')];
  const responses=snippets([link('#reproduce/'+a.id,'Share a reproduction'),link('#challenge/'+a.id,'Challenge a result')]);
  const test=a.makerTest, badge=activeResult(a)&&a.placement;
  const project=test?'<p class="meta">'+link(test.url,test.author+'’s own test on GitHub')+' '+test.description+'.'+(test.review?' '+link(test.review,'See the original review')+'.':'')+'</p>':'';
  const display=badge?'<p class="meta">'+badge.host+' displays '+link(badge.url,'the badge in its README')+'. '+a.issuer+' issued it for '+badge.scope+'.</p>':'';
  const alerts=openWarnings(a.tool).map(w=>'<p>'+warnLink(w,'Warning · '+w.title)+'</p>').join('');
  return alerts+snippets(links)+responses+project+display;
}
function resultResponse(type,id){
  const a=Object.values(assays).find(record=>record.id===id);
  if(!a)return layout('Result not found',link('#badges','Find a result'),privateReport());
  const challenge=type==='challenge';
  const title=challenge?'Challenge a result':'Share a reproduction';
  const lead=challenge?'Which part of this claim fails in the tested setup? Send evidence someone else can repeat.':
    'Did you run the same test? Matching results are useful. If yours differed, describe what changed.';
  const prompts=challenge?['Claim I challenge','Version and setup','Steps to repeat','Expected and observed outcomes','Evidence link']:
    ['Version and setup I used','Steps or test link','What I observed','Differences from the original run','Evidence link','How to credit me'];
  const draft=[a.id,a.url,'Tested setup — '+a.setup,'',...prompts.map(p=>p+' — ')].join('\n');
  const subject=title+' — '+a.id;
  const emailLink=email(subject,draft);
  const report=email('Private security report — '+a.id,a.id+'\n'+a.url+'\nAffected version — ');
  const safety='<p>Send '+link(report,'security findings privately')+'. Leave out credentials, customer data and private settings.</p>';
  let action=press(challenge?'Draft my challenge':'Draft my reproduction',emailLink);
  if(challenge&&a.challenge){
    const url=new URL(a.challenge);
    const github=url.hostname==='github.com'&&url.pathname.endsWith('/issues/new');
    if(github){
      url.searchParams.set('title',a.id+' challenge');
      url.searchParams.set('body',draft);
    }
    action=press(github?'Draft a public GitHub issue':'Open the issuer’s challenge page',url.href)+' or '+link(emailLink,'draft an email');
  }
  const body='<p class="lead">'+lead+'</p>'+
    section(link(a.url,a.id),'<p>'+a.heading+'</p><p class="meta">'+a.setup+'</p>')+
    section('What to include','<ul>'+prompts.map(p=>'<li>'+p+'</li>').join('')+'</ul>'+safety)+
    '<p class="send-response">'+action+'</p><p class="small">Nothing is sent automatically. You can also write to '+link('mailto:'+mail,mail)+' with '+a.id+'.</p>';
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
      const stamp='<a class="stamp" data-status="'+b.status+'" href="'+a.url+'"><span>'+(activeResult(a)?'Assay':b.status)+'</span><span>'+b.message+'</span></a>';
      return '<article class="finding award"><h3>'+stamp+'</h3>'+
        line([toolLink(a.tool),b.status,'Issued by '+a.issuer,a.tester!==a.issuer&&'Tested by '+a.tester])+
        '<p>'+outcome(a)+'</p><p class="meta">'+a.setup+'</p>'+assayLinks(a,true)+'</article>';
    }).join('');
    return rows?section(title,rows,'claims'):'';
  }).join('');
  const clear=words.length?' · '+link(location.hash==='#badges'?'#badges?q=':'#badges','Show all badges'):'';
  return '<p class="found">'+textCount(records.filter(activeResult).length,'current badge')+(records.some(a=>!activeResult(a))?' · '+textCount(records.filter(a=>!activeResult(a)).length,'historical record'):'')+' · '+badgeDate+' · '+link(board,'Latest status')+clear+'</p>'+
    (groups||'<p>Try the tool name, wording on the badge or assay ID.</p>');
}
function badgeDirectory(){
  const intro='<p class="lead">Each badge covers one claim in a specific setup. Choose a badge to read the test and its limits.</p>';
  const side=section('Checking a badge?','<p>Match the version and settings to yours. A tool can display the same badge in several places. Each copy should lead to the same result.</p>'+link(rules+'#states','What the status means'))+
    section('Also check for warnings','<p>A tested protection can hold while a different risk remains open.</p>'+link('#warnings','Read the warnings'))+
    section('Found a problem?','<p>Use the result’s challenge link for public evidence. Send security concerns privately and include the assay ID.</p>'+link(email('Private security report','Assay ID and affected version — '),'Report privately'))+
    section('I make a tool',snippets([link('#propose','Request a badge'),link(rules+'#showing-your-badge','How to show a badge')]));
  return layout('Badges',intro+'<div id="results" aria-live="polite">'+badgeRows('')+'</div>',side);
}
function assayItem(n,showTool=true){
  const a=assays[n];
  return '<article class="finding">'+line([showTool&&toolLink(a.tool),activeResult(a)?'Tested by '+a.tester:a.badge.status,a.issuer!==a.tester&&'Issued by '+a.issuer])+
    '<h3>'+link(a.url,a.heading)+'</h3><p>'+outcome(a)+'</p><p class="meta">'+a.setup+'</p>'+assayLinks(a)+'</article>';
}
function answer(q,a){
  const worked=a===q.experience;
  return '<article class="answer" id="reply-'+a.key+'" tabindex="-1">'+
    '<div class="label">'+(worked?'Worked for one user · Summarized by Chalkbadger':'Chalkbadger recommends')+'</div><h3>'+a.title+'</h3>'+
    '<p>'+a.text+'</p>'+line([worked&&link(a.source,a.credit),worked&&a.scope,link(answerLink(q,a.key),'Link to this answer')])+'</article>';
}
function answers(q){
  const all=[q.experience,...q.answers].filter(Boolean);
  if(!all.length&&!q.tested)return section('Unanswered','<p>'+q.cause+'</p>'+snippets([link('#worked/'+q.id,'Share what worked for me'),link('#evidence/questions/'+q.id,'Contribute evidence')]),'open');
  const a=assays[q.tested];
  if(archived(q)){
    const oldLinks=q.answers.map(reply=>'<span id="reply-'+reply.key+'" tabindex="-1"></span>').join('');
    const history='<article id="reply-test" class="answer" tabindex="-1">'+oldLinks+
      '<p>'+decision(a)+'</p><p class="meta">'+a.setup+'</p>'+assayLinks(a)+'</article>';
    return section('Test history',history+(q.experience?answer(q,q.experience):''),'answers');
  }
  const tested=a?'<article id="reply-test" class="answer" tabindex="-1"><div class="label">Tested by '+a.tester+(a.issuer!==a.tester?' · Issued by '+a.issuer:'')+'</div>'+
    '<h3>'+a.heading+'</h3><p>'+outcome(a)+'</p><p class="meta">'+a.setup+'</p>'+
    (q.boundary?'<p>'+q.boundary+'</p>':'')+
    assayLinks(a)+'</article>':'';
  return section(textCount(all.length+(q.tested?1:0),'answer'),tested+all.map(a=>answer(q,a)).join('')+
    snippets([link('#worked/'+q.id,'Share what worked for me'),link('#evidence/questions/'+q.id,'Contribute evidence')]),'answers');
}
function singleQuestion(q){
  const primary=names(q);
  const past=archived(q);
  const siblings=pairings[q.id]?.map(findQuestion)||cases.filter(o=>o!==q&&(o.from===q.id||q.from===o.id||o.tests.some(n=>q.tests.includes(n))||names(o).some(t=>primary.includes(t))))
    .sort((a,b)=>Number(q.from===b.id||b.from===q.id)-Number(q.from===a.id||a.from===q.id)).slice(0,3);
  const reported=originals(q);
  const top=line([...primary.map(toolLink),...counts(q)])+(!past&&shortAnswers[q.id]?'<p class="short">'+shortAnswers[q.id]+'</p>':'');
  const reports=reported.length?section(q.kind==='Test review'?'What prompted the test':q.kind==='Research report'?'What researchers found':'What people reported',
    '<div id="reply-sources" tabindex="-1">'+(q.kind==='Test review'?'':'<p class="meta">Summarized by Chalkbadger</p>')+reported.map(o=>report(o)).join('')+'</div>','reports'):'';
  const cause=!past&&q.cause&&q.answers.length?section(q.uncertain?'What we know':'Why it matters','<p>'+q.cause+'</p>'):'';
  const related=q.tests.filter(n=>n!==q.tested);
  const extra=related.length?section('Related tests','<p>'+q.boundary+'</p>'+(q.plan?snippets([link(q.plan[0],q.plan[1])]):'')+related.map(n=>assayItem(n)).join('')):'';
  const next=section('What still needs a test?',(!q.tested&&!related.length?'<p class="meta">'+(q.boundary||'We haven’t independently tested this question.')+'</p>':'')+'<p>'+q.next+'</p>'+snippets([link('#contribute/questions/'+q.id,'Contribute an assay'),link('#ask/'+q.id,'Ask a follow-up')]),'next');
  const relations=siblings.map(o=>'<li>'+link(questionUrl(o),o.title)+'</li>').join('');
  const side=section('On this question','<ul>'+[q.tested&&link(answerLink(q,'test'),past?'Read the test history':'Read the test result'),q.experience&&link(answerLink(q,q.experience.key),'What worked for one user'),...(past?[]:q.answers).map(a=>link(answerLink(q,a.key),a.title)),link('#worked/'+q.id,'Share what worked for me'),link('#evidence/questions/'+q.id,'Contribute evidence')].filter(Boolean).map(x=>'<li>'+x+'</li>').join('')+'</ul>')+
    (revisions[q.id]?section('Updated '+q.updated,'<p>'+revisions[q.id][1]+'</p>'):'')+
    (relations?section('Related questions','<ul>'+relations+'</ul>'):'')+
    section('I make a tool','<p>Have a protection that addresses this question?</p>'+link('#propose/questions/'+q.id,'Request a badge'));
  const alerts=warnings.filter(w=>w.status==='Open'&&w.related?.includes(q.id)).map(w=>'<p class="related-warning">'+warnLink(w,'Warning · '+w.title)+'</p>').join('');
  return layout(q.title,top+alerts+reports+cause+answers(q)+extra+next,side,crumb('Questions','#questions'));
}
function toolRows(query){
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=Object.entries(toolsIndex).filter(([id,t])=>{
    const fields=[id,t.name,t.repo,t.focus,...toolStatus(id).map(s=>s.replace(/<[^>]+>/g,''))].join(' ').toLowerCase();
    return words.every(w=>fields.includes(w));
  });
  const list=matches.map(([id,t])=>{
    const count=actualReports(id).length;
    const meta=[...toolStatus(id),count?textCount(count,'report'):'',textCount(forTool(id).length,'question')].filter(Boolean);
    return '<article class="entry tool"><h2>'+link(toolUrl(id),t.name)+'</h2><p>'+t.focus+'</p><div class="byline">'+meta.map(s=>'<span>'+s+'</span>').join('')+'</div></article>';
  }).join('');
  return (words.length?'<p class="found">'+textCount(matches.length,'tool')+' · '+link('#tools','Show all tools')+'</p>':'')+
    (list||'<p>Try a different name or '+link('#propose','request a badge')+'.</p>');
}
function toolDirectory(){
  return layout('Tools','<div class="toolstart">'+link('#propose','Request a badge')+link('#evidence','Share a GitHub discussion')+'</div><div id="results" aria-live="polite">'+toolRows('')+'</div>',
    section('How to read this list','<p>A badge covers a tested claim. A warning names a risk in a particular setup. A tool can have both. Unchecked means we have neither result here.</p>'+link('#warnings','Check warnings across tools'))+
    warningIndex(warnings.filter(w=>!w.tool))+makerPrompt()+
    section('I use a tool','<p>Check the version and permissions against your setup. Each result names the conditions we tested.</p>'+link('#settings','How to check my settings')));
}

function singleTool(id){
  const t=toolsIndex[id], tests=testIds(id), qs=forTool(id), reports=actualReports(id);
  const intro='<p class="lead">'+t.focus+'</p>'+line(toolStatus(id))+snippets([link(gh+t.repo,t.name+' on GitHub'),link('#evidence/tools/'+id,'Share evidence'),link('#ask/tools/'+id,'Ask about '+t.name)])+
    '<div class="tool-actions">'+link('#propose/'+id,'Request a badge')+'</div>';
  const questions=section('Questions about '+t.name,'<ul class="index">'+qs.map(q=>'<li>'+link(questionUrl(q),q.title)+'</li>').join('')+'</ul>');
  const filed=section('Reported incidents',reports.length?'<p class="meta">Summarized by Chalkbadger</p>'+reports.map(o=>report(o,true)).join(''):'<p>We have no incident reports for this tool in this collection.</p>'+link('#evidence/tools/'+id,'Share an existing report'));
  const advice=qs.filter(q=>!archived(q)).flatMap(q=>q.answers.filter(a=>!a.tools||a.tools.includes(id)).map(a=>[q,a]));
  const related=cases.filter(q=>!names(q).includes(id)&&q.tests.some(n=>assays[n].tool===id));
  const recommendations=section('Chalkbadger recommends',advice.length?'<ul>'+advice.map(([q,a])=>'<li>'+link(answerLink(q,a.key),a.title)+'</li>').join('')+'</ul>':'<p>We haven’t published a recommendation for this tool.</p>');
  const tested=section('Assay results',tests.length?tests.map(n=>assayItem(n,false)).join('')+snippets([tests.some(n=>activeResult(assays[n]))&&link(rules+'#showing-your-badge','How to show the badge'),link(board,'Current status and challenges')]):'<p>We haven’t published an assay for '+t.name+'.</p>');
  const pending=section('Claims awaiting evidence','<p>'+t.next+'</p>'+snippets([link('#propose/'+id,'Request a badge'),link('#contribute/tools/'+id,'Contribute an assay')]),'next');
  const side=makerPrompt(id)+(related.length?section('Related questions','<p>These questions concern a different setup. The tests here help explain what to check.</p><ul>'+related.map(q=>'<li>'+link(questionUrl(q),q.title)+'</li>').join('')+'</ul>'):'')+section('I use '+t.name,link('#ask/tools/'+id,'Ask about '+t.name));
  const active=openWarnings(id);
  const alerts=active.length?section('Open warnings',active.map(w=>warningRow(w,'h3')).join('')):'';
  return layout(t.name,intro+alerts+questions+(tests.length?tested+filed:filed+tested)+recommendations+pending,side,crumb('Tools','#tools'));
}
function correspondence(parts){
  const [type,a,b]=parts;
  const q=a==='tools'||(type==='propose'&&a!=='questions')?null:findQuestion(b||a);
  const tool=(type==='propose'?toolsIndex[a]:a==='tools'?toolsIndex[b]:null);
  const context=q?q.title:tool?tool.name:'';
  const ref=context?'<p class="ref">'+(q?link(questionUrl(q),context):link(toolUrl(b||a),context))+'</p>':'';
  const routeLink=q?questionUrl(q):tool?toolUrl(b||a):'';
  // Only use a public site address. Never share search terms, local paths or private preview URLs.
  const pageLink=routeLink&&['chalkbadger.com','www.chalkbadger.com','chalkbadger.github.io'].includes(location.hostname)
    ? 'https://'+location.hostname+'/'+routeLink : '';
  const src=[pageLink,...(q?[q,...(q.also||[])].map(sourceUrl):tool?[gh+tool.repo]:[])].filter(Boolean).join('\n');
  let title,body,label,template,other;
  if(type==='propose'){
    title='Request a badge';
    body='<p class="lead">Start with one promise a user can check. If the claim and test are already on GitHub, send their links.</p>'+
      section('What we need','<ul><li>The published claim, including its limits.</li><li>A tagged release with a license that lets us publish our findings.</li><li>The exact setup and a test we can repeat.</li></ul>')+
      section('How it works','<p>We agree on what the claim covers, record the plan and check the outcome. We publish unfavorable results too. A badge covers only the tested claim and setup.</p><p>If we select a maker’s claim and tests for a badge, the first replication is free. Subscriptions can fund further testing. Each report identifies any funding.</p>');
    label='Draft a badge request';
    template=[...(q?['Proposed test — '+q.next]:[]),'Tool and release','Link to the published claim and its limits','Setup','Link to a test or instructions to repeat it'];
    other=section('For toolmakers',snippets([link(rules+'#what-we-need-from-a-toolmaker','Testing requirements'),link(rules+'#independence-and-money','Funding and independence'),link(rules+'#showing-your-badge','Badge guidelines'),link('#tools','Find an existing result')]));
  }else if(type==='contribute'){
    title='Contribute an assay';
    body='<p class="lead">Share a test plan, a runnable test or a completed assay. It can stay in your repository.</p>'+
      section('What does it test?',(q||tool?'<p>'+(q||tool).next+'</p>':'')+
        '<p>Describe the claim and setup, what should happen and how someone else can check the outcome. Include any limits or unexpected results.</p>');
    label='Draft my contribution';
    template=['Link to my plan, test or assay','Claim and limits','Tool, version and setup','How to repeat the test','Results, if run','Who wrote it and who ran it'];
    other=section('How we use your work','<p>We credit the original authors and testers, link their evidence and label our own verification separately.</p>'+link(rules,'How Assay works'))+
      section('Reran an existing test?',link('#badges','Find the result and share a reproduction'));
  }else if(type==='worked'){
    title='Share what worked for me';
    body='<p class="lead">What changed after you tried it?</p>'+
      section('One example is enough','<p>Tell us what you tried, how you checked the result and where it stopped working. If you’ve already written it up, send the link. We credit the original author.</p>');
    label='Draft my answer';
    template=['Link to my reply or report, if public','Tool, version and setup','What I tried','How I checked the result','Limits or surprises','How to credit me'];
    other=section('How we use your answer','<p>We review contributions before adding them. We label a personal experience separately from our advice and from an independent test.</p>')+
      section('Have a repeatable test?',link(q?'#contribute/questions/'+q.id:'#contribute','Contribute an assay'));
  }else if(type==='evidence'){
    title='Share evidence';
    body='<p class="lead">Send a link to the original discussion, test, assay or badge. It can stay in your repository.</p>'+
      section('What would help?','<p>Tell us who wrote it and what it changes about a question or recommendation. For a badge, include the result it links to. We credit the original author and label our summaries, advice and tests.</p>');
    label='Draft an email with the link';
    template=['Public link','What this adds or corrects','Affected version or setup, if known'];
    other=section('Challenging an assay?','<p>Name the assay and include evidence someone else can reproduce. Report security issues privately.</p>'+link(rules+'#challenges','How challenges work'));
  }else{
    title='Ask for advice';
    body='<p class="lead">What would you like your agent to do? Where should it stop?</p>'+
      section('Ask by email','<p>Tell us which tool you use and what needs your approval. A link to an existing discussion is welcome.</p>'+
        (context?'<p>We’ve included the '+(q?'question':'tool name')+' in the draft. You can edit it before sending.</p>':''));
    label='Draft my email';
    template=['What I want to do','What must stay under my control','Tool and version, if known','Existing public discussion, if any'];
    other=section('Already have evidence?','<p>We welcome a report, a correction or a test posted elsewhere.</p>'+link('#evidence','Share a public link'))+section('I make a tool',link('#propose','Request a badge'));
  }
  const draft=email(title+(context?' — '+context:''),[context,src,'',...template.map(s=>s+' — '),'','Please leave out credentials, private settings and customer data.'].join('\n').trim());
  body+=section('Contact Chalkbadger','<p>Leave out credentials, private settings and customer data. Send security issues privately.</p><p>'+press(label,draft)+'</p><p class="small">Opens your email app. Nothing is sent until you send it. You can also write to '+link('mailto:'+mail,mail)+'.</p>');
  const back=type==='ask'?'':!q&&(type==='propose'||tool)?crumb('Tools','#tools'):crumb('Questions','#questions');
  return layout(title,ref+body,other,back);
}
function settingsPage(){
  return layout('What do my settings allow?',
    '<p class="lead">Stay Safe reads Claude Code and Codex settings, saved approvals and project instructions on your machine.</p>'+
    section('Check locally','<p>On macOS or Linux with Python 3.9+ and pipx, run these commands from the project folder. Stay Safe reads the settings without running the tools or changing their permissions.</p><pre>pipx install stay-safe==0.3.3\nstay-safe</pre>'+snippets([link(gh+'chalkbadger/stay-safe#install-from-pypi','Installation guide'),link(catalog+'docs/example-report.md','Sample report')]))+
    section('Compare with a test','<p>Check whether the version, permissions and route match. An installation can also depend on something outside the settings file.</p>'+link('#questions/proof','Will my rule stop a command or just record it?')),askPrompt(),crumb('Questions','#questions'));
}

const search=document.querySelector('#search');
const term=()=>new URLSearchParams(location.hash.split('?')[1]||'').get('q')||'';
const route=()=>location.hash.slice(1).split('?')[0].split('/');
function render(focus=true){
  if(location.hash==='#main'){main.focus();return;}
  const parts=route(),[tab,id,key]=parts;
  const q=findQuestion(id);
  let page, nav=tab, listing=false;
  if(tab==='questions'&&q)page=singleQuestion(q);
  else if(tab==='warnings'&&id)page=singleWarning(id);
  else if(tab==='warnings'){page=warningDirectory();listing=true;}
  else if(tab==='badges'){page=badgeDirectory();listing=true;}
  else if(tab==='tools'){listing=!id||!Object.hasOwn(toolsIndex,id);page=listing?toolDirectory():singleTool(id);}
  else if(tab==='reproduce'||tab==='challenge'){
    page=resultResponse(tab,id);
    nav='badges';
  }else if(['worked','evidence','propose','contribute','ask'].includes(tab)){
    const safe=parts.every(p=>/^[a-z0-9-]+$/.test(p)&&!(p in Object.prototype));
    page=correspondence(safe?parts:[tab]);
    if(tab!=='ask')nav=id==='tools'||(tab==='propose'&&id!=='questions')?'tools':'questions';
  }else if(tab==='settings')page=settingsPage();
  else {page=home(id);nav='questions';listing=true;}
  main.innerHTML=page;
  search.hidden=!listing;
  search.placeholder=tab==='tools'?'Search tools or status':tab==='warnings'?'Search warnings or tools':tab==='badges'?'Tool, claim or assay ID':'Search questions or tools';
  search.setAttribute('aria-label',tab==='tools'?'Search tools':tab==='warnings'?'Search warnings':tab==='badges'?'Search badges':'Search questions');
  search.value=listing?term():'';
  if(search.value)filterRows(false);
  document.title=main.querySelector('h1').textContent+' · Chalkbadger';
  const askHref=tab==='questions'&&q?'#ask/'+q.id:
    tab==='tools'&&Object.hasOwn(toolsIndex,id)?'#ask/tools/'+id:
    tab==='ask'?location.hash:'#ask';
  document.querySelectorAll('[data-tab]').forEach(a=>{
    if(a.dataset.tab==='ask')a.setAttribute('href',askHref);
    if(a.dataset.tab===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const answer=tab==='questions'&&q&&key&&document.getElementById('reply-'+key);
  if(answer){answer.focus({preventScroll:true});answer.scrollIntoView({block:'start'});}
  else if(focus){main.focus({preventScroll:true});window.scrollTo(0,0);}
}
function filterRows(save=true){
  const [tab,view='']=route();
  const query=search.value;
  const suffix=query?'?q='+encodeURIComponent(query):'';
  const results=document.getElementById('results');
  if(!results)return;
  const directory=['tools','warnings','badges'].includes(tab);
  results.innerHTML=tab==='tools'?toolRows(query):tab==='warnings'?warningRows(query):tab==='badges'?badgeRows(query):rowList(view,query);
  if(save&&location.protocol!=='file:')history.replaceState(null,'',(directory?'#'+tab:'#questions'+(view?'/'+view:''))+suffix);
  document.querySelectorAll('.filters a').forEach(a=>a.hash=a.hash.split('?')[0]+suffix);
}
search.addEventListener('input',()=>filterRows());
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
window.addEventListener('hashchange',()=>render());
render(false);
