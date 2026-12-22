'use strict';
const cfg=window.TIKI_CONFIG || {};
const $=id=>document.getElementById(id);
const mk=(tag,text,klass)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(klass)a.className=klass;return a};
const option=(text,value)=>{const a=mk('option',text);a.value=value;return a};
const rows=(heads,items)=>{const t=mk('table');const h=mk('thead'),r=mk('tr');heads.forEach(k=>{const c=mk('th',k);c.scope='col';r.append(c)});h.append(r);t.append(h);const b=mk('tbody');items.forEach(item=>{const tr=mk('tr');item.forEach(v=>tr.append(mk('td',String(v??'–'))));b.append(tr)});t.append(b);return t};
const files=/^dados\/[a-zA-Z0-9._-]+\.(?:pdf|xlsx)$/i;
function download(file,title){if(!files.test(file))return null;const a=mk('a',title,'button outline');a.href=file;a.download='';return a}
const formations={
 '4-4-2 clássico':'GR DD DC DC DE MD MC MC ME PL PL','4-4-2 losango':'GR DD DC DC DE MDC MC MC MO PL PL',
 '4-2-3-1':'GR DD DC DC DE MDC MDC ED MO EE PL','4-3-3 com MDC':'GR DD DC DC DE MDC MC MC ED PL EE',
 '4-3-3 com MO':'GR DD DC DC DE MC MC MO ED PL EE','4-1-4-1':'GR DD DC DC DE MDC MD MC MC ME PL',
 '4-5-1':'GR DD DC DC DE MD MC MC MC ME PL','4-3-2-1':'GR DD DC DC DE MC MC MC MO MO PL',
 '4-2-2-2':'GR DD DC DC DE MDC MDC MO MO PL PL','4-2-4':'GR DD DC DC DE MC MC ED PL PL EE',
 '3-5-2':'GR DC DC DC MD MDC MC MC ME PL PL','3-4-3':'GR DC DC DC MD MC MC ME ED PL EE',
 '3-4-2-1':'GR DC DC DC MD MC MC ME MO MO PL','5-3-2':'GR DD DC DC DC DE MC MC MC PL PL',
 '5-4-1':'GR DD DC DC DC DE MD MC MC ME PL','5-2-3':'GR DD DC DC DC DE MC MC ED PL EE'
};
const tactics={
 'Mentalidade':['Equilibrada','Defensiva','Ofensiva'],'Estilo':['Equilibrado','Posse','Direto','Contra-ataque','Pelas alas'],
 'Pressão':['Média','Baixa','Alta'],'Ritmo':['Normal','Lento','Rápido'],'Linha defensiva':['Média','Baixa','Alta']
};
const players=new Map();let teams=[];let assignedTeam=null;
const query=new URLSearchParams(location.search);
const teamLink=query.getAll('equipa').length===1?query.get('equipa'):null;
function setTeamLink(){
 const select=$('equipa');
 assignedTeam=teamLink===null?null:teams.find(t=>t.nome===teamLink)||null;
 select.replaceChildren(option(assignedTeam?assignedTeam.nome:'Usa o teu link de equipa',assignedTeam?String(teams.indexOf(assignedTeam)):''));
 select.disabled=true;
 $('mudanca').textContent=assignedTeam?'Envia a ficha usando o email autorizado da tua equipa. O administrador confirmará o remetente.':(teamLink?'A equipa indicada não está disponível. Confirma o link com o administrador.':'Pede ao administrador o link individual da tua equipa para preencher a ficha.');
 rebuild(false);
}
function safeFeed(d){
 if(!d||!Array.isArray(d.equipas))throw Error('Plantéis em falta');
 const codes=new Set(), clubs=new Set();
 return d.equipas.map(t=>{
   if(typeof t.nome!=='string'||!t.nome||clubs.has(t.nome)||!Array.isArray(t.jogadores))throw Error('Equipa inválida');
   clubs.add(t.nome);
   return {nome:t.nome,jogadores:t.jogadores.map(j=>{
    if(typeof j.nome!=='string'||typeof j.codigo!=='string'||!/^[A-Z0-9-]+$/i.test(j.codigo)||codes.has(j.codigo))throw Error('Código de jogador inválido');
    codes.add(j.codigo);
    return {nome:j.nome,codigo:j.codigo,posicoes:Array.isArray(j.posicoes)?j.posicoes.filter(s=>typeof s==='string'):[],lesaoJogos:Math.max(0,Number(j.lesaoJogos)||0),suspensaoJogos:Math.max(0,Number(j.suspensaoJogos)||0),provasSuspensas:Array.isArray(j.provasSuspensas)?j.provasSuspensas.filter(s=>typeof s==='string'):[]};
   })};
 });
}
async function loadFeed(){
 try {
    let d;
    if(location.protocol==='file:')d=window.TIKI_LOCAL||{equipas:[]};
    else {const r=await fetch('dados/planteis.json',{cache:'no-store'});if(!r.ok)throw Error('Ficheiro indisponível');d=await r.json()}
    teams=safeFeed(d);players.clear();
    if(!teams.length){ $('atualizado').textContent='Os plantéis serão publicados antes do arranque.';setTeamLink();return; }
    teams.forEach(t=>t.jogadores.forEach(j=>players.set(j.codigo,j)));
    teams.forEach((t,i)=>$('clube-lista').append(option(t.nome,String(i))));
    document.querySelectorAll('a[data-planteis]').forEach(a=>a.hidden=false);
    const time=new Date(d.exportadoEm);
    $('atualizado').textContent=Number.isNaN(time.getTime())?'Data de atualização indisponível.':'Última atualização: '+time.toLocaleString('pt-PT',{timeZone:'Europe/Lisbon',dateStyle:'medium',timeStyle:'short'});
    if(location.protocol!=='file:'&&!Number.isNaN(time.getTime()))document.querySelectorAll('a[href="dados/planteis.xlsx"]').forEach(a=>a.href='dados/planteis.xlsx?v='+encodeURIComponent(d.exportadoEm));
    roster();setTeamLink();
 } catch(e) {$('atualizado').textContent='Não foi possível carregar os plantéis. Pede a versão atualizada ao administrador.'}
}
const status=j=>j.lesaoJogos
 ? 'Lesão · '+j.lesaoJogos+' jogo(s)'
 : j.suspensaoJogos ? 'Suspensão · '+j.suspensaoJogos+' jogo(s)'+(j.provasSuspensas.length?' ('+j.provasSuspensas.join(', ')+')':'')
 : 'Disponível na exportação';
function roster(){
 const t=teams[Number($('clube-lista').value)];
 if(!t)return;
 $('lista').replaceChildren(rows(['Jogador','Posições','Estado'],t.jogadores.map(j=>[j.nome,j.posicoes.join(' / '),status(j)])));
}
const all=()=>[...document.querySelectorAll('select.slot')];
const selectedTeam=()=>assignedTeam;
function rebuild(keep){
 const prev=keep?all().map(a=>a.value):[];
 const roles=formations[$('formacao').value].split(' ');
 [$('onze-slots'),$('banco-slots')].forEach((wrap,g)=>{
   wrap.replaceChildren();
   (g?Array.from({length:7},(_,i)=>'Suplente '+(i+1)):roles).forEach((r,i)=>{
     const lab=mk('label',g?r:(i+1)+'. '+r);const s=mk('select',null,'slot');
     s.required=!g;s.dataset.idx=String(g?11+i:i);s.dataset.role=g?r:((i+1)+'. '+r);
     s.dataset.initial=prev[Number(s.dataset.idx)]||'';
     s.addEventListener('change',()=>{refresh(false);hideSummary()});lab.append(s);wrap.append(lab);
   });
 });refresh(true);hideSummary();
}
function refresh(initial){
 const t=selectedTeam();const a=all();
 const picks=a.map(s=>initial?s.dataset.initial:s.value);
 const labels=new Map();
 t?.jogadores.forEach(j=>labels.set(j.nome,(labels.get(j.nome)||0)+1));
 a.forEach((slot,i)=>{
   const chosen=picks[i];slot.replaceChildren(option(t?'Escolher jogador':'Escolhe primeiro a equipa',''));slot.disabled=!t;
   (t?.jogadores||[]).filter(j=>!j.lesaoJogos&&!picks.some((code,k)=>k!==i&&code===j.codigo)).forEach(j=>{
     let label=j.nome+' · '+j.posicoes.join('/');
     if(labels.get(j.nome)>1)label+=' · '+j.codigo;
     if(j.suspensaoJogos)label+=' · suspensão a confirmar';
     slot.append(option(label,j.codigo));
   });
   if([...slot.options].some(o=>o.value===chosen))slot.value=chosen;
 });
}
function hideSummary(){$('resumo').hidden=true;$('rotulo-resumo').hidden=true;$('estado').textContent=''}
$('equipa').addEventListener('change',()=>{
 const picked=all().some(x=>x.value);
 rebuild(false);$('mudanca').textContent=picked?'A equipa mudou. As escolhas anteriores foram limpas.':'';
});
$('clube-lista').addEventListener('change',roster);
Object.keys(formations).forEach(f=>$('formacao').append(option(f,f)));
$('formacao').addEventListener('change',()=>rebuild(true));
Object.entries(tactics).forEach(([name,opts])=>{
 const l=mk('label',name),s=mk('select',null,'tactic');s.dataset.label=name;opts.forEach(o=>s.append(option(o,o)));s.addEventListener('change',hideSummary);l.append(s);$('opcoes').append(l);
});
function prepare(){
 const team=selectedTeam(), slots=all();
 if(!team){$('estado').textContent='Abre o link individual da tua equipa, enviado pelo administrador.';return null}if(!$('form').reportValidity()){ $('estado').textContent='Completa o onze inicial.';return null }
 const codes=slots.map(s=>s.value).filter(Boolean);
 if(new Set(codes).size!==codes.length||codes.some(c=>!team.jogadores.some(j=>j.codigo===c&&!j.lesaoJogos))){
   $('estado').textContent='A ficha tem jogadores duplicados ou indisponíveis. Atualiza as escolhas.';return null;
 }
 const list=slots.map(s=>{const p=players.get(s.value);return p?s.dataset.role+' — '+p.nome+' ['+p.codigo+']':null});
 const body=['Equipa: '+team.nome,'Formação: '+$('formacao').value,'','ONZE INICIAL',...list.slice(0,11),'','BANCO',...(list.slice(11).filter(Boolean).length?list.slice(11).filter(Boolean):['Sem suplentes indicados.']),'','OPÇÕES TÁTICAS',...[...document.querySelectorAll('.tactic')].map(e=>e.dataset.label+': '+e.value)].join('\n');
 $('resumo').value=body;$('resumo').hidden=false;$('rotulo-resumo').hidden=false;
 return {subject:'Tiki-Tasca | Ficha de jogo | '+team.nome, body};
}
$('form').addEventListener('submit',e=>{
 e.preventDefault();const p=prepare();if(!p)return;
 const addr=String(cfg.emailLiga||'');
 if(!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(addr)){
  $('estado').textContent='O email da liga ainda não está configurado. Podes copiar a ficha abaixo.';return;
 }
 $('estado').textContent='Ficha preparada. Confirma o destinatário e envia no teu email: '+addr;
 location.href='mailto:'+encodeURIComponent(addr).replace('%40','@')+'?subject='+encodeURIComponent(p.subject)+'&body='+encodeURIComponent(p.body.replace(/\n/g,'\r\n'));
});
$('copiar').addEventListener('click',async ()=>{
 const p=prepare();if(!p)return;
 try {await navigator.clipboard.writeText(p.body);$('estado').textContent='Ficha copiada.'}
 catch(e){$('resumo').focus();$('resumo').select();$('estado').textContent='O navegador não permitiu copiar automaticamente. Copia o texto selecionado.'}
});
if(!cfg.demonstracao)$('demo').remove();
const showDraft=(file)=>{const a=download(file,'Descarregar Excel do draft inaugural');if(a)$('ficheiro-draft').replaceChildren(a)};
if(cfg.draftExcel)showDraft(cfg.draftExcel);
else if(location.protocol!=='file:') fetch('dados/draft-inaugural.xlsx',{method:'HEAD',cache:'no-store'}).then(r=>{if(r.ok)showDraft('dados/draft-inaugural.xlsx')}).catch(()=>{});
function fixture(g){
 const r=mk('div',null,'fixture');
 const final=g.estado==='final'&&Number.isInteger(g.golosCasa)&&Number.isInteger(g.golosFora)&&g.golosCasa>=0&&g.golosFora>=0;
 r.append(mk('small',g.info),mk('strong',g.casa),mk('span',final?g.golosCasa+'–'+g.golosFora:'VS'),mk('strong',g.fora));return r;
}
function renderLeague(data){
 const games=Array.isArray(data.jogos)?data.jogos:[];
 const upcoming=games.filter(g=>g.estado!=='final');
 if(games.length)$('jogos').replaceChildren(...games.map(fixture));
 if(upcoming.length)$('home-jogos').replaceChildren(...upcoming.slice(0,4).map(fixture));
 const table=Array.isArray(data.classificacao)?data.classificacao:[];
 if(table.length){
  $('tabela').replaceChildren(rows(['#','Equipa','J','V','E','D','Pts'],table.map((t,i)=>[i+1,t.equipa,t.jogos,t.vitorias,t.empates,t.derrotas,t.pontos])));
  $('home-tabela').replaceChildren(rows(['#','Equipa','Pts'],table.slice(0,5).map((t,i)=>[i+1,t.equipa,t.pontos])));
 }
 const highlights=data.destaques||{};const eleven=download(highlights.onzePdf,'Descarregar PDF');if(eleven){$('onze').replaceChildren(eleven);const a=download(highlights.onzePdf,'Ver Onze da Jornada');$('home-onze').replaceChildren(a)}
 function fillLeaders(id,mini,title,entries,clear){
   if(!Array.isArray(entries)||!entries.length)return;const w=$(id),h=$(mini);
   if(clear||!w.querySelector('table'))w.replaceChildren();
   w.append(rows(['Jogador',title],entries.map(x=>[x.jogador,x.total])));
   if(clear||!h.querySelector('table'))h.replaceChildren();
   h.append(rows(['Jogador',title],entries.slice(0,3).map(x=>[x.jogador,x.total])));
 }
 fillLeaders('marcadores','home-marcadores','Golos',highlights.marcadores,true);
 fillLeaders('lideres','home-lideres','Assistências',highlights.assistencias,false);
 fillLeaders('lideres','home-lideres','MVP',highlights.mvp,false);
}
renderLeague(cfg);
if(location.protocol!=='file:')fetch('dados/liga.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&typeof d==='object')renderLeague(d)}).catch(()=>{});
function route(){
 const raw=(location.hash||'#inicio').slice(1);
 const pages=[...document.querySelectorAll('[data-view]')];
 const name=pages.some(p=>p.dataset.view===raw)?raw:'inicio';
 pages.forEach(p=>p.hidden=p.dataset.view!==name);
 document.querySelectorAll('header nav a').forEach(a=>{if(a.getAttribute('href')==='#'+name)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
route();setTeamLink();loadFeed();
