'use strict';
const cfg=window.TIKI_CONFIG || {};
const $=id=>document.getElementById(id);
const mk=(tag,text,klass)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(klass)a.className=klass;return a};
const option=(text,value)=>{const a=mk('option',text);a.value=value;return a};
const rows=(heads,items)=>{const t=mk('table');const h=mk('thead'),r=mk('tr');heads.forEach(k=>{const c=mk('th',k);c.scope='col';r.append(c)});h.append(r);t.append(h);const b=mk('tbody');items.forEach(item=>{const tr=mk('tr');item.forEach(v=>tr.append(mk('td',String(v??'–'))));b.append(tr)});t.append(b);return t};
const files=/^dados\/[a-zA-Z0-9._-]+\.(?:pdf|xlsx)$/i;
function download(file,title){if(!files.test(file))return null;const a=mk('a',title,'button outline');a.href=file;a.download='';return a}
let teams=[];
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
    teams=safeFeed(d);
    if(!teams.length){ $('atualizado').textContent='Os plantéis serão publicados antes do arranque.';return; }
    teams.forEach((t,i)=>$('clube-lista').append(option(t.nome,String(i))));
    document.querySelectorAll('a[data-planteis]').forEach(a=>a.hidden=false);
    const time=new Date(d.exportadoEm);
    $('atualizado').textContent=Number.isNaN(time.getTime())?'Data de atualização indisponível.':'Última atualização: '+time.toLocaleString('pt-PT',{timeZone:'Europe/Lisbon',dateStyle:'medium',timeStyle:'short'});
    if(location.protocol!=='file:'&&!Number.isNaN(time.getTime()))document.querySelectorAll('a[href="dados/planteis.xlsx"]').forEach(a=>a.href='dados/planteis.xlsx?v='+encodeURIComponent(d.exportadoEm));
    roster();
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
$('clube-lista').addEventListener('change',roster);
if(!cfg.demonstracao)$('demo').remove();
function offerDocument(id,file,title,override){
  const show=p=>{const a=download(p,title);if(a)$(id).replaceChildren(a)};
  if(override){show(override);return}
  if(location.protocol!=='file:')fetch(file,{method:'HEAD',cache:'no-store'}).then(r=>{if(r.ok)show(file)}).catch(()=>{});
}
offerDocument('ficheiro-draft','dados/draft-inaugural.xlsx','Descarregar Excel do draft inaugural',cfg.draftExcel);
offerDocument('ficheiro-livres','dados/jogadores-livres.xlsx','Descarregar Excel dos jogadores livres');
offerDocument('ficheiro-ficha','dados/ficha-jogo.xlsx','Descarregar ficha de jogo (Excel)');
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
route();loadFeed();
