// Bênção Consórcio — Central de apresentações (Netlify Function)
// Endereço no site: /apresentacoes
// Acesso aberto (sem senha), mas fora dos buscadores (noindex).
// Para incluir apresentações, edite a lista "decks" dentro da página abaixo.

const PAGINA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Apresentações · Bênção Consórcio</title>
<meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
/* VOICE: sóbrio e organizado, como a pasta de propostas de um consultor.
   IDEA: um arquivo de pastas: cada apresentação é uma ficha com etiqueta.
   PICTURE: a própria lista de fichas, com busca e filtros no topo.
   COLOUR and TYPE: azul-petróleo #0B1C24, areia #C4A87A, creme #F2EEE6; Montserrat.
   LAYOUT: título curto, busca e filtros, grade de fichas; propostas de clientes antes dos modelos. */
:root{color-scheme:light dark;--bg:light-dark(#F2EEE6,#0B1C24);--panel:light-dark(#fff,#11262F);--ink:light-dark(#0B1C24,#F2EEE6);--mute:light-dark(#5A6E76,#8FA3AC);--line:light-dark(#DDD5C6,#1E3A46);--sand:#C4A87A;--sandink:light-dark(#8A6D3E,#C4A87A)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Montserrat,system-ui,sans-serif;overflow-x:clip}
.band{padding:clamp(28px,4vw,56px) max(5vw,16px);max-width:1240px;margin:0 auto}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<style>
header{background:#0B1C24;color:#F2EEE6;border-bottom:3px solid var(--sand)}
header .band{display:flex;flex-wrap:wrap;gap:16px 32px;align-items:flex-end;justify-content:space-between;padding-block:clamp(28px,4vw,48px)}
.brand{font-weight:800;letter-spacing:.04em;color:var(--sand);font-size:14px;margin:0 0 8px}
h1{font-size:clamp(30px,4vw,46px);line-height:1.05;margin:0;font-weight:800;text-wrap:balance}
.sub{margin:10px 0 0;color:#8FA3AC;max-width:56ch}
.count{display:flex;gap:28px}
.count div{text-align:right}
.count b{display:block;font-size:40px;line-height:1;color:var(--sand);font-weight:800}
.count span{font-size:13px;color:#8FA3AC}
</style>
<header><div class="band">
<div><p class="brand">Bênção Consórcio · área do consultor</p><h1>Apresentações comerciais</h1><p class="sub">Escolha a apresentação para abrir.</p></div>
<div class="count"><div><b id="nC">0</b><span>de clientes</span></div><div><b id="nM">0</b><span>modelos</span></div></div>
</div></header>

<style>
.tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:28px}
.search{flex:1 1 280px;display:flex;align-items:center;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:0 14px;min-height:48px}
.search svg{flex:none}
.search input{flex:1;border:0;background:transparent;color:var(--ink);font:500 16px Montserrat,system-ui,sans-serif;min-height:46px;outline:none}
.search:focus-within{border-color:var(--sand)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:600 14px Montserrat,system-ui,sans-serif;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--sand);border-color:var(--sand);color:#0B1C24}
.chips button:focus-visible,.card:focus-visible{outline:3px solid var(--sand);outline-offset:2px}
h2{font-size:20px;margin:36px 0 14px;font-weight:700}
h2 small{font-weight:500;color:var(--mute);font-size:14px;margin-left:8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:16px}
.card{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:20px 22px;color:inherit;text-decoration:none;transition:border-color .15s,transform .15s}
.card:hover{border-color:var(--sand);transform:translateY(-2px)}
.tag{align-self:flex-start;font-size:13px;font-weight:700;color:var(--sandink);background:light-dark(#F5EDDF,#1A3340);border-radius:999px;padding:3px 10px}
.card h3{margin:0;font-size:19px;line-height:1.25;font-weight:700}
.card p{margin:0;color:var(--mute);font-size:15px}
.meta{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:10px;border-top:1px solid var(--line);font-size:13px;color:var(--mute)}
.meta strong{color:var(--sandink);font-weight:700;white-space:nowrap}
.empty{padding:40px;text-align:center;color:var(--mute);border:1px dashed var(--line);border-radius:16px}
.howto{margin-top:44px;font-size:14px;color:var(--mute)}
</style>
<main class="band">
<div class="tools">
<label class="search"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16.5 16.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="q" type="search" placeholder="Buscar por cliente, bem ou valor" aria-label="Buscar apresentação"></label>
<div class="chips" id="chips" role="group" aria-label="Filtrar por tipo"></div>
</div>
<section id="secC"><h2>Propostas de clientes <small id="cC"></small></h2><div class="grid" id="gC"></div></section>
<section id="secM"><h2>Modelos por perfil <small id="cM"></small></h2><div class="grid" id="gM"></div></section>
<p class="howto">As apresentações abrem no Claude, com a sua conta. Para incluir uma nova, peça ao Claude para adicioná-la à lista.</p>
</main>

<script>
{
const A='https://claude.ai/artifact/';
const decks=[
  {g:'C',t:'BB · carta de R$ 49 mil',d:'Adesão Banco do Brasil · lance de 50% · abater no prazo ou na parcela',k:'Veículo',dt:'2026-12-29',u:'6Vs5TUCHxGkXMiFChEULfJ'},
 {g:'C',t:'Thuan',d:'Carta de R$ 62,8 mil · carro · lance livre de até R$ 30 mil · 49 meses',k:'Veículo',dt:'2026-12-29',u:'966QFUyFf5gRzpfk3AAu8e'},
 {g:'C',t:'Rodolfo',d:'Carta de R$ 700 mil · imóvel · parcela em torno de R$ 3.500 · Embracon x Canopus',k:'Imóvel',dt:'2026-12-27',u:'LK9dPkmNgxk72QhcoKFdSK'},
 {g:'C',t:'Iponaks',d:'Carta de R$ 150 mil · troca com o Civic · parcela até R$ 1.500 · Embracon x Canopus',k:'Veículo',dt:'2026-12-23',u:'NSpwXzADvMRCtkCi3X8jeZ'},
 {g:'C',t:'Noé',d:'Carta de R$ 80 mil · investir e vender a carta contemplada · Embracon x Canopus',k:'Veículo',dt:'2026-12-22',u:'NMTmZRqo2Egxb2DM2KQy6U'},
 {g:'C',t:'Moisés Vieira',d:'Carta de R$ 50 mil · só embutido · Embracon x Canopus',k:'Veículo',dt:'2026-12-21',u:'26Fb5mYSfD7xZXeYttTBWp'},
 {g:'C',t:'Eric Medeiros',d:'Construção · BB Consórcios grupo 001465 · carta + reserva rendendo',k:'Imóvel',dt:'2026-12-21',u:'DaqyRJxQi4yvVabESEuqcg'},
 {g:'C',t:'Izamar',d:'Compra planejada · carro de R$ 60 mil · lance fixo de 50% após o treinamento',k:'Veículo',dt:'2026-12-21',u:'CJtx2hR1DoSMVBaUPmJgQ4'},
 {g:'C',t:'Alan',d:'Troca planejada · carro de R$ 60 mil · carta + carro de R$ 30 mil',k:'Veículo',dt:'2026-12-17',u:'28WCo1mQfieAaXm4JwFuFK'},
 {g:'C',t:'Wberlan',d:'Levantar capital · carta de imóvel de R$ 400 mil · contemplar e vender',k:'Alavancagem',dt:'2026-12-16',u:'UCuSNhHCUx4zbMHAkZ4cMY'},
 {g:'C',t:'Manoel Nogueira',d:'Planejamento de longo prazo · R$ 400 a 500 por mês · automóvel x imóvel',k:'Alavancagem',dt:'2026-12-16',u:'4a2QqujainUz12u3azKbAd'},
 {g:'C',t:'Gabriel',d:'Alavancagem com ágio · R$ 500 por mês · mora na Bélgica, renda passiva',k:'Alavancagem',dt:'2026-12-14',u:'7TZvshdPBtp9ZJQYFoWUyC'},
 {g:'C',t:'Antonio Wendison',d:'Troca planejada · carta de R$ 80 mil com embutido · Classic vira renda',k:'Veículo',dt:'2026-12-09',u:'3AibJvMXrVsZmMHhW78BK2'},
 {g:'C',t:'Danielle Brito',d:'Alavancagem com ágio · carta de automóvel ou de imóvel · só lance embutido',k:'Alavancagem',dt:'2026-12-07',u:'BU1QwtNMyU9ZAXAkVHyro4'},
 {g:'C',t:'Kalyano',d:'Veículo pesado · lance fixo com embutido · Embracon e Canopus',k:'Pesados',dt:'2026-12-08',u:'PDcmC9rNVxsqn9bhwkTxeT'},
 {g:'C',t:'Moto MT 2021',d:'Carta de R$ 40 mil · Canopus',k:'Moto',dt:'2026-12-02',u:'Y9F3aXt6PMHNZQ9PGGV8Rt'},
 {g:'C',t:'Alavancagem R$ 600 mil',d:'Simulação de alavancagem patrimonial',k:'Alavancagem',dt:'2026-11-27',u:'N3j4ApZ1KKzd4wjc3NcVxQ'},
 {g:'C',t:'Kariny',d:'Troca planejada · carta de R$ 110 mil',k:'Veículo',dt:'2026-11-25',u:'HFiFfhcxYXMAQiaB1rbhGf'},
 {g:'C',t:'Alavancagem R$ 150 mil',d:'Simulação de alavancagem patrimonial',k:'Alavancagem',dt:'2026-11-24',u:'JAvKZPgQKCp57UZPGGK1rt'},
 {g:'M',t:'Alavancagem Patrimonial',d:'Modelo para quem quer construir patrimônio',k:'Alavancagem',dt:'2026-11-24',u:'AiLDWwmjejchttA4mkriwJ'},
 {g:'M',t:'Primeiro Carro',d:'Modelo para quem ainda não tem carro',k:'Veículo',dt:'2026-11-23',u:'Xwqnt3hiMaTtNgYTifCrey'},
 {g:'M',t:'Casa Própria',d:'Modelo para quem mora de aluguel',k:'Imóvel',dt:'2026-11-21',u:'9uSMy2a3LBD55T6TBL1nd2'},
 {g:'M',t:'Troca Planejada',d:'Modelo para quem quer trocar de carro',k:'Veículo',dt:'2026-11-21',u:'2oUUoXyacuPB2bfLhvhY8H'}
];
const kinds=['Todas','Imóvel','Veículo','Pesados','Moto','Alavancagem'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>{const[y,m,d]=s.split('-');return d+'/'+m+'/'+y};
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
let kind='Todas';
try{const k=localStorage.getItem('bc-hub-kind');if(kinds.includes(k))kind=k}catch(e){}
const chips=document.getElementById('chips'),q=document.getElementById('q');
const card=x=>\`<a class="card" href="\${A}\${esc(x.u)}"><span class="tag">\${esc(x.k)}</span><h3>\${esc(x.t)}</h3><p>\${esc(x.d)}</p><div class="meta"><span>\${fmt(x.dt)}</span><strong>Abrir ›</strong></div></a>\`;
function render(){
 chips.innerHTML=kinds.map(k=>\`<button type="button" data-k="\${k}" aria-pressed="\${k===kind}">\${k}</button>\`).join('');
 const term=norm(q.value.trim());
 const list=decks.filter(x=>(kind==='Todas'||x.k===kind)&&(!term||norm(x.t+' '+x.d+' '+x.k).includes(term))).sort((a,b)=>b.dt.localeCompare(a.dt));
 for(const g of ['C','M']){
  const items=list.filter(x=>x.g===g),total=decks.filter(x=>x.g===g).length;
  document.getElementById('g'+g).innerHTML=items.length?items.map(card).join(''):'<div class="empty">Nenhuma apresentação encontrada.</div>';
  document.getElementById('c'+g).textContent=items.length+' de '+total;
  document.getElementById('n'+g).textContent=total;
 }
}
chips.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;kind=b.dataset.k;try{localStorage.setItem('bc-hub-kind',kind)}catch(e){}render()});
q.addEventListener('input',render);
render();
}
</script>
</body>
</html>
`;

export default async () => {
  const base = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  return new Response(PAGINA, { headers: { ...base, 'Content-Type': 'text/html; charset=utf-8' } });
};

export const config = { path: '/apresentacoes' };
