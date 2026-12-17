// Bênção Consórcio — Cartas Contempladas (Netlify Function)
// Busca as cartas do fornecedor, soma o acréscimo na entrada e mostra com o seu WhatsApp.
// Endereço no site: /contempladas  (e /contempladas?segmento=veiculo)

// ---------- CONFIGURAÇÕES ----------
const MEU_WHATSAPP = '5584988737601';
const NOME_EMPRESA = 'Bênção Consórcio';
const MOSTRAR_CODIGO = true;
const CACHE_MINUTOS = 30;
const FONTE = 'https://contempladas.bielonegocios.com.br/?segmento=';

// Cartas próprias (não vêm do fornecedor): a entrada já é o valor final, sem acréscimo.
const CARTAS_PROPRIAS = {
  veiculo: [
    {
      codigo: '3046', adm: 'Embracon', credito: 34359.07, entrada: 18900,
      nParc: '56', vParc: 'R$ 482,95', saldo: 'R$ 27.045,20', transf: 'Consultar',
      venc: '21/12/2026', situacao: 'Disponível', obs: 'Reajuste anual em maio',
    },
    {
      // entrada do fornecedor R$ 14.500,00 + R$ 1.000,00 (regra veículo até R$ 99 mil)
      codigo: '3047', adm: 'Embracon', credito: 44500, entrada: 15500,
      nParc: '43', vParc: 'R$ 1.069,00', saldo: 'R$ 45.967,00', transf: 'Consultar',
      venc: '', situacao: 'Disponível', obs: '',
    },
    {
      // entrada do fornecedor R$ 38.000,00 + R$ 1.000,00 (regra veículo até R$ 99 mil)
      codigo: '3048', adm: 'Embracon', credito: 59200, entrada: 39000,
      nParc: '45', vParc: 'R$ 815,00', saldo: 'R$ 36.675,00', transf: 'Consultar',
      venc: '', situacao: 'Disponível', obs: '',
    },
  ],
  imovel: [],
};

function acrescimo(seg, credito) {
  if (seg === 'veiculo') return credito <= 99000 ? 1000 : 2000;
  return credito <= 400000 ? 2000 : 4000; // imóvel
}
// -----------------------------------

const brlParaNum = (v) => {
  const m = String(v || '').match(/[\d.]+,\d{2}/);
  return m ? parseFloat(m[0].replace(/\./g, '').replace(',', '.')) : null;
};
const numParaBrl = (n) =>
  'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function decodeEntities(t) {
  return t
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&([a-z]+);/gi, (m, n) => ({ ccedil: 'ç', atilde: 'ã', otilde: 'õ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ecirc: 'ê', ocirc: 'ô', acirc: 'â', Eacute: 'É', Oacute: 'Ó', times: '×' }[n] || m));
}

export function extrair(html, seg) {
  let t = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '');
  t = t.replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|span)>/gi, '$&\n');
  t = decodeEntities(t.replace(/<[^>]+>/g, '')).replace(/[ \t ]+/g, ' ');

  const partes = t.split(/Detalhes da cota/).slice(1);
  const campo = (b, rot) => {
    const m = b.match(new RegExp(rot + '\\s*:\\s*([^\\n]+)'));
    return m ? m[1].trim() : null;
  };

  const cartas = new Map();
  for (const b of partes) {
    const credito = brlParaNum(campo(b, 'Crédito'));
    const entrada = brlParaNum(campo(b, 'Entrada'));
    const cod = campo(b, 'Código');
    if (!credito || !entrada || !cod) continue;
    const parc = campo(b, 'Parcelas') || '';
    const pm = parc.match(/(\d+)\s*[x×]\s*(R\$\s*[\d.,]+)/);
    cartas.set(cod, {
      codigo: cod,
      adm: campo(b, 'Administradora') || '',
      credito,
      entrada: entrada + acrescimo(seg, credito),
      nParc: pm ? pm[1] : '',
      vParc: pm ? pm[2] : parc,
      transf: campo(b, 'Transferência') || 'Consultar',
      saldo: campo(b, 'Saldo devedor') || '',
      venc: campo(b, 'Próximo vencimento') || '',
      situacao: campo(b, 'Situação') || 'Disponível',
      obs: campo(b, 'Observações') || '',
    });
  }
  return [...cartas.values()].sort((a, b) => b.credito - a.credito);
}

// ---------- PARCELAS VENCIDAS ----------
// O fornecedor às vezes avança a data de vencimento sem atualizar entrada, parcelas e saldo.
// Por isso o site guarda, para cada carta, a data de vencimento de quando os valores foram vistos
// pela primeira vez. Enquanto os valores não mudarem, os ajustes são calculados a partir dessa data.
// Vencimentos reais já conhecidos (quando o fornecedor avançou a data antes do site começar a guardar):
const VENCIMENTO_CONHECIDO = {
  'veiculo-589': '13/11/2026',
};

async function aplicarHistorico(cartas, seg) {
  let store = null, hist = {};
  try {
    const { getStore } = await import('@netlify/blobs');
    store = getStore({ name: 'cartas-historico', consistency: 'strong' });
    hist = (await store.get(seg, { type: 'json' })) || {};
  } catch (e) { store = null; hist = {}; }
  let mudou = false;
  const saida = cartas.map((c) => {
    const assinatura = [c.entrada, c.nParc, c.vParc, c.saldo].join('|');
    let h = hist[c.codigo];
    if (!h || h.assinatura !== assinatura) {
      h = { assinatura, venc: VENCIMENTO_CONHECIDO[seg + '-' + c.codigo] || c.venc };
      hist[c.codigo] = h;
      mudou = true;
    }
    return ajustarVencida({ ...c, venc: h.venc || c.venc });
  });
  for (const cod of Object.keys(hist)) {
    if (!cartas.some((c) => c.codigo === cod)) { delete hist[cod]; mudou = true; }
  }
  if (store && mudou && cartas.length) {
    try { await store.setJSON(seg, hist); } catch (e) { /* segue sem guardar */ }
  }
  return saida;
}

// Data de hoje no horário de Brasília (AAAA-MM-DD)
function hojeBrasil() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

// Parcela vencida: passa o vencimento para o próximo mês, soma a parcela na entrada,
// tira a parcela do saldo devedor e diminui 1 parcela. Repete se houver mais de uma vencida.
function ajustarVencida(c) {
  const m = String(c.venc).match(/(\d{2})\/(\d{2})\/(\d{4})/);
  const parcela = brlParaNum(c.vParc);
  const saldo = brlParaNum(c.saldo);
  let n = parseInt(c.nParc, 10);
  if (!m || !parcela || !n) return c;
  const dia = +m[1];
  let mes = +m[2], ano = +m[3];
  const hoje = hojeBrasil();
  const iso = () => {
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    const d = Math.min(dia, ultimo);
    return { txt: String(d).padStart(2, '0') + '/' + String(mes).padStart(2, '0') + '/' + ano,
             cmp: ano + '-' + String(mes).padStart(2, '0') + '-' + String(d).padStart(2, '0') };
  };
  let atual = iso();
  let entrada = c.entrada, sd = saldo, mudou = false;
  while (atual.cmp < hoje && n > 1) {
    entrada += parcela;
    if (sd != null) sd -= parcela;
    n -= 1;
    mes += 1; if (mes > 12) { mes = 1; ano += 1; }
    atual = iso();
    mudou = true;
  }
  if (!mudou) return c;
  return { ...c, entrada, nParc: String(n), saldo: sd != null ? numParaBrl(sd) : c.saldo, venc: atual.txt };
}

// Texto usado no botão "Copiar" (sem WhatsApp e sem nome da empresa, para repassar a indicadores)
function textoCopiar(c, rotuloSeg) {
  const icone = rotuloSeg === 'Veículo' ? '🚗' : '🏠';
  return [
    `${icone} Carta contemplada – ${rotuloSeg}`,
    c.adm ? `Administradora: ${c.adm}` : '',
    MOSTRAR_CODIGO ? `Código: ${c.codigo}` : '',
    `Crédito: ${numParaBrl(c.credito)}`,
    `Entrada: ${numParaBrl(c.entrada)}`,
    `Parcelas: ${c.nParc}x ${c.vParc}`,
    c.saldo ? `Saldo devedor: ${c.saldo}` : '',
    c.transf ? `Transferência: ${c.transf}` : '',
    c.venc ? `Próximo vencimento: ${c.venc}` : '',
    c.obs ? `Obs.: ${c.obs}` : '',
    /reserv/i.test(c.situacao) ? `Situação: ${c.situacao}` : '',
  ].filter(Boolean).join('\n');
}

function linkWhats(c, rotuloSeg) {
  const msg =
    'Olá! Tenho interesse nesta carta contemplada:\n\n' +
    `Segmento: ${rotuloSeg}\n` +
    (MOSTRAR_CODIGO ? `Código: ${c.codigo}\n` : '') +
    `Administradora: ${c.adm}\n` +
    `Crédito: ${numParaBrl(c.credito)}\n` +
    `Entrada: ${numParaBrl(c.entrada)}\n` +
    `Parcelas: ${c.nParc} x ${c.vParc}`;
  return `https://wa.me/${MEU_WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

export function pagina(cartas, seg) {
  const rotuloSeg = seg === 'veiculo' ? 'Veículo' : 'Imóvel';
  const cards = cartas.map((c) => {
    const res = /reserv/i.test(c.situacao);
    return `
    <article class="carta" data-credito="${c.credito}" data-entrada="${c.entrada}" data-adm="${esc(c.adm)}" data-cod="${esc(c.codigo)}" data-parcela="${brlParaNum(c.vParc) || ''}" data-nparc="${esc(c.nParc)}" data-saldo="${brlParaNum(c.saldo) || ''}" data-transf="${brlParaNum(c.transf) ?? ''}">
      <div class="topo"><span>${esc(c.adm)}${MOSTRAR_CODIGO ? ' · Cód. ' + esc(c.codigo) : ''}</span>
        <span class="selo ${res ? 'res' : ''}">${esc(c.situacao)}</span></div>
      <div class="credito">${numParaBrl(c.credito)}</div>
      <dl>
        <dt>Entrada</dt><dd class="entrada">${numParaBrl(c.entrada)}</dd>
        <dt>Parcelas</dt><dd>${esc(c.nParc)}x ${esc(c.vParc)}</dd>
        <dt>Saldo devedor</dt><dd>${esc(c.saldo)}</dd>
        <dt>Transferência</dt><dd>${esc(c.transf)}</dd>
        ${c.venc ? `<dt>Próx. vencimento</dt><dd>${esc(c.venc)}</dd>` : ''}
        ${c.obs ? `<dt>Obs.</dt><dd>${esc(c.obs)}</dd>` : ''}
      </dl>
      <div class="acoes">
        <button type="button" class="copiar" data-texto="${esc(textoCopiar(c, rotuloSeg))}">Copiar</button>
        <button type="button" class="somar" aria-pressed="false">+ Somar</button>
        <a class="btn" target="_blank" rel="noopener" href="${esc(linkWhats(c, rotuloSeg))}">Tenho interesse</a>
      </div>
    </article>`;
  }).join('');

  const vazio = cartas.length ? '' :
    `<p class="vazio">No momento não conseguimos carregar as cartas. Fale com a gente no <a href="https://wa.me/${MEU_WHATSAPP}">WhatsApp</a>.</p>`;

  return `<!DOCTYPE html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cartas Contempladas de ${rotuloSeg} | ${NOME_EMPRESA}</title>
<meta name="description" content="Cartas de consórcio contempladas de ${rotuloSeg} disponíveis na ${NOME_EMPRESA}.">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--azul:#0B3445;--azul2:#124E66;--ouro:#A58D69;--fundo:#F6F3EE;--card:#fff;--txt:#123A4A;--suave:#5A6E76;--borda:rgba(18,78,102,.2);--verde:#1a8f4a}
*{box-sizing:border-box}body{margin:0;font-family:Montserrat,system-ui,sans-serif;background:var(--fundo);color:var(--txt)}
header{background:linear-gradient(160deg,var(--azul),var(--azul2));color:#F6F3EE;padding:20px 16px 72px;text-align:center}
.voltar{display:block;text-align:left;max-width:1180px;margin:0 auto 16px;color:#F6F3EE;font-size:.9rem}
header h1{margin:0 0 6px;font-size:clamp(1.5rem,4vw,2.2rem)}header p{margin:0;opacity:.85}
.abas{display:flex;gap:8px;justify-content:center;margin-top:20px}
.abas a{color:#F6F3EE;text-decoration:none;padding:10px 22px;border-radius:999px;border:1px solid #ffffff55;font-weight:600}
.abas a.ativa{background:var(--ouro);border-color:var(--ouro);color:var(--azul)}
main{max-width:1180px;margin:-48px auto 40px;padding:0 16px}
.filtro{background:var(--card);border-radius:14px;padding:14px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;box-shadow:0 6px 20px #0b344514;margin-bottom:18px}
.filtro label{font-size:.85rem;color:var(--suave)}.filtro input{padding:9px 10px;border:1px solid var(--borda);border-radius:8px;width:150px;font:inherit}
.filtro span{margin-left:auto;font-size:.9rem;color:var(--suave)}
.grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.carta{background:var(--card);border-radius:14px;padding:18px;box-shadow:0 4px 14px #0b344510;display:flex;flex-direction:column;border-top:4px solid var(--ouro)}
.topo{display:flex;justify-content:space-between;gap:8px;font-size:.8rem;color:var(--suave);margin-bottom:6px}
.selo{background:#e5f4ea;color:var(--verde);padding:2px 9px;border-radius:999px;font-weight:600;white-space:nowrap}
.selo.res{background:#fbf0dc;color:#8a5a00}
.credito{font-size:1.6rem;font-weight:700;color:var(--azul);margin:2px 0 12px}
dl{margin:0 0 14px;display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:.9rem}
dt{color:var(--suave)}dd{margin:0;text-align:right;font-weight:600}dd.entrada{color:var(--azul2);font-size:1.05rem}
.acoes{margin-top:auto;display:flex;gap:8px;align-items:center}
.btn{flex:1;display:block;text-align:center;background:var(--verde);color:#fff;text-decoration:none;padding:12px;border-radius:10px;font-weight:700}
.copiar{flex:none;display:flex;align-items:center;justify-content:center;gap:4px;padding:6px 9px;border-radius:8px;border:1px solid var(--borda);background:#fff;color:var(--suave);font:inherit;font-size:.75rem;font-weight:600;cursor:pointer}
.copiar::before{content:"";width:12px;height:12px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='9' width='11' height='11' rx='2'/%3E%3Cpath d='M5 15V6a2 2 0 0 1 2-2h9'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='9' width='11' height='11' rx='2'/%3E%3Cpath d='M5 15V6a2 2 0 0 1 2-2h9'/%3E%3C/svg%3E") center/contain no-repeat}
.copiar:hover,.somar:hover{border-color:var(--ouro)}
.somar{flex:none;padding:6px 9px;border-radius:8px;border:1px solid var(--borda);background:#fff;color:var(--suave);font:inherit;font-size:.75rem;font-weight:600;cursor:pointer}
.somar[aria-pressed="true"]{background:var(--azul);border-color:var(--azul);color:#F6F3EE}
.somar:disabled{opacity:.4;cursor:not-allowed}
.carta.somando{outline:3px solid var(--azul2);outline-offset:-1px}
.carta.bloq{opacity:.55}
.soma{position:fixed;left:0;right:0;bottom:0;z-index:20;background:var(--azul);color:#F6F3EE;box-shadow:0 -8px 24px #0b344540;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px))}
.soma[hidden]{display:none}
.soma-in{max-width:1180px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px}
.soma-tit{font-size:.8rem;opacity:.85;width:100%}
.soma-tit strong{color:var(--ouro);opacity:1}
.soma dl{margin:0;display:flex;flex-wrap:wrap;gap:4px 18px;font-size:.85rem;grid-template-columns:none}
.soma dl div{display:flex;gap:6px}.soma dt{color:#B9CBD1}.soma dd{color:#fff;text-align:left}
.soma-acoes{display:flex;gap:8px;margin-left:auto}
.soma-acoes button,.soma-acoes a{font:inherit;font-size:.85rem;font-weight:700;border-radius:9px;padding:9px 12px;cursor:pointer;text-decoration:none;border:1px solid #ffffff55;background:transparent;color:#F6F3EE}
.soma-acoes a{background:var(--verde);border-color:var(--verde)}
.soma-acoes button.ok{background:#e5f4ea;color:var(--verde)}
body.com-soma{padding-bottom:170px}
.copiar.ok{background:#e5f4ea;border-color:var(--verde);color:var(--verde)}
.vazio{text-align:center;padding:40px;color:var(--suave)}
footer{text-align:center;font-size:.8rem;color:var(--suave);padding:0 16px 32px;max-width:800px;margin:0 auto}
</style>
<script type="text/javascript">
(function(c,l,a,r,i,t,y){
  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "zms9q7v9t3");
</script>
</head><body>
<header>
  <a class="voltar" href="/">← Voltar ao início</a>
  <h1>Cartas Contempladas</h1>
  <p>${NOME_EMPRESA} · crédito liberado, sem esperar sorteio</p>
  <nav class="abas">
    <a href="/contempladas?segmento=imovel" class="${seg === 'imovel' ? 'ativa' : ''}">Imóvel</a>
    <a href="/contempladas?segmento=veiculo" class="${seg === 'veiculo' ? 'ativa' : ''}">Veículo</a>
  </nav>
</header>
<main>
  <div class="filtro">
    <label>Crédito mínimo<br><input id="min" inputmode="numeric" placeholder="ex: 100000"></label>
    <label>Entrada máxima<br><input id="maxEnt" inputmode="numeric" placeholder="ex: 50000"></label>
    <span id="cont">${cartas.length} cartas</span>
  </div>
  <div class="grade">${vazio}${cards}</div>
</main>
<div class="soma" id="soma" hidden>
  <div class="soma-in">
    <div class="soma-tit" id="somaTit"></div>
    <dl id="somaDl"></dl>
    <div class="soma-acoes">
      <button type="button" id="somaLimpar">Limpar</button>
      <button type="button" id="somaCopiar">Copiar soma</button>
      <a id="somaWhats" target="_blank" rel="noopener" href="#">Tenho interesse</a>
    </div>
  </div>
</div>
<footer>Valores sujeitos a alteração e à disponibilidade da carta no momento da negociação. A transferência depende de análise e aprovação da administradora.<br><br>Este site usa cookies de análise de navegação (Microsoft Clarity) para entender como os visitantes usam as páginas e melhorar sua experiência.</footer>
<script>
const n=v=>parseFloat(String(v).replace(/\\D/g,''))||0;
function filtrar(){const mi=n(min.value),me=n(maxEnt.value);let k=0;
 document.querySelectorAll('.carta').forEach(c=>{const ok=(!mi||+c.dataset.credito>=mi)&&(!me||+c.dataset.entrada<=me);c.style.display=ok?'':'none';k+=ok});
 cont.textContent=k+' cartas';}
min.oninput=maxEnt.oninput=filtrar;
function copiarTexto(t){
 if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t);
 return new Promise((ok,erro)=>{const a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{document.execCommand('copy')?ok():erro()}catch(e){erro(e)}a.remove();});
}
function avisar(b,txt){const o=b.dataset.rotulo||b.textContent;b.dataset.rotulo=o;b.textContent=txt;b.classList.add('ok');clearTimeout(b._t);b._t=setTimeout(()=>{b.textContent=o;b.classList.remove('ok')},1800);}
function ev(n){try{if(window.clarity)window.clarity('event',n)}catch(e){}}
document.querySelectorAll('.copiar').forEach(b=>b.onclick=()=>{ev('copiar_carta');copiarTexto(b.dataset.texto).then(()=>avisar(b,'Copiado!'),()=>avisar(b,'Não copiou'))});
document.querySelectorAll('.carta .btn').forEach(a=>a.addEventListener('click',()=>ev('tenho_interesse_${seg}')));
min.addEventListener('change',()=>ev('filtro_credito'));maxEnt.addEventListener('change',()=>ev('filtro_entrada'));
/* ===== Somar cartas (mesma administradora e mesmo segmento) ===== */
const NL=String.fromCharCode(10);
const brl=v=>'R$ '+v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const SEG='${rotuloSeg}', ICONE='${seg === 'veiculo' ? '🚗' : '🏠'}', WHATS='${MEU_WHATSAPP}';
let sel=[];
const soma=document.getElementById('soma'), somaTit=document.getElementById('somaTit'), somaDl=document.getElementById('somaDl');
const somaCopiar=document.getElementById('somaCopiar'), somaWhats=document.getElementById('somaWhats');
function dados(){
 const adm=sel[0].dataset.adm, num=k=>sel.reduce((t,c)=>t+(parseFloat(c.dataset[k])||0),0);
 const temTransf=sel.every(c=>c.dataset.transf!=='');
 const prazos=sel.map(c=>c.dataset.nparc+'x '+brl(parseFloat(c.dataset.parcela)||0)).join(' + ');
 return {adm,cods:sel.map(c=>c.dataset.cod),credito:num('credito'),entrada:num('entrada'),parcela:num('parcela'),prazos,saldo:num('saldo'),transf:temTransf?brl(num('transf')):'Consultar'};
}
function textoSoma(d){
 return [ICONE+' Cartas contempladas somadas – '+SEG+' ('+d.adm+')','Códigos: '+d.cods.join(' + '),'Crédito total: '+brl(d.credito),'Entrada total: '+brl(d.entrada),'Parcelas: '+brl(d.parcela)+' por mês ('+d.prazos+')','Saldo devedor total: '+brl(d.saldo),'Transferência: '+d.transf].join(NL);
}
function atualizarSoma(){
 const adm=sel.length?sel[0].dataset.adm:null;
 document.querySelectorAll('.carta').forEach(c=>{const on=sel.includes(c),b=c.querySelector('.somar'),bloq=!!adm&&c.dataset.adm!==adm;
  c.classList.toggle('somando',on);c.classList.toggle('bloq',bloq);b.disabled=bloq;b.setAttribute('aria-pressed',on);b.textContent=on?'✓ Somando':'+ Somar';
  b.title=bloq?'Só dá para somar cartas da mesma administradora ('+adm+')':'';});
 soma.hidden=!sel.length;document.body.classList.toggle('com-soma',!!sel.length);
 if(!sel.length)return;
 if(sel.length<2){somaTit.innerHTML='<strong>'+adm+'</strong> · escolha mais uma carta da '+adm+' para somar';somaDl.innerHTML='';somaCopiar.hidden=somaWhats.hidden=true;return;}
 const d=dados();somaCopiar.hidden=somaWhats.hidden=false;
 somaTit.innerHTML='<strong>'+sel.length+' cartas '+adm+'</strong> · códigos '+d.cods.join(' + ');
 somaDl.innerHTML=[['Crédito',brl(d.credito)],['Entrada',brl(d.entrada)],['Parcelas',brl(d.parcela)+'/mês'],['Saldo',brl(d.saldo)],['Transf.',d.transf]].map(x=>'<div><dt>'+x[0]+'</dt><dd>'+x[1]+'</dd></div>').join('');
 somaWhats.href='https://wa.me/'+WHATS+'?text='+encodeURIComponent('Olá! Tenho interesse em somar estas cartas contempladas:'+NL+NL+textoSoma(d));
}
document.querySelectorAll('.somar').forEach(b=>b.onclick=()=>{const c=b.closest('.carta'),i=sel.indexOf(c);
 if(i>-1)sel.splice(i,1);else{if(sel.length&&sel[0].dataset.adm!==c.dataset.adm)return;sel.push(c);ev('somar_carta');}
 atualizarSoma();});
document.getElementById('somaLimpar').onclick=()=>{sel=[];atualizarSoma();};
somaCopiar.onclick=()=>{ev('copiar_soma');copiarTexto(textoSoma(dados())).then(()=>avisar(somaCopiar,'Copiado!'),()=>avisar(somaCopiar,'Não copiou'));};
somaWhats.addEventListener('click',()=>ev('interesse_soma'));
</script>
</body></html>`;
}

export default async (req) => {
  const url = new URL(req.url);
  const seg = url.searchParams.get('segmento') === 'veiculo' ? 'veiculo' : 'imovel';
  let cartas = [];
  try {
    const r = await fetch(FONTE + seg, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36' },
    });
    if (r.ok) cartas = extrair(await r.text(), seg);
  } catch (e) { /* fornecedor fora do ar */ }
  const doFornecedor = cartas.length;
  cartas = [...cartas, ...(CARTAS_PROPRIAS[seg] || [])].sort((a, b) => b.credito - a.credito);
  if (cartas.length) cartas = await aplicarHistorico(cartas, seg);

  return new Response(pagina(cartas, seg), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // guarda a página no cache da Netlify por 30 min; se o fornecedor cair, usa a última versão por até 1 dia
      'Netlify-CDN-Cache-Control': doFornecedor
        ? `public, durable, s-maxage=${CACHE_MINUTOS * 60}, stale-while-revalidate=86400`
        : 'no-store',
      'Netlify-Vary': 'query=segmento',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
};

export const config = { path: '/contempladas' };
