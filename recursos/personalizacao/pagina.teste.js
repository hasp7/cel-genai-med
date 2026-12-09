/* Teste de interface. Corre a página num DOM simulado e exercita os fluxos.
 *
 *   npm install jsdom && node pagina.teste.js
 *
 * O motor tem teste próprio, sem dependências: node motor.teste.js
 */
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) {
  console.error('Falta o jsdom. Corra:  npm install jsdom');
  process.exit(2);
}
const fs = require('fs');
const DIR = __dirname + '/';

const erros = [];
const dom = new JSDOM(fs.readFileSync(DIR + 'index.html', 'utf8'), {
  runScripts: 'outside-only', url: 'https://hasp7.github.io/cel-genai-med/recursos/personalizacao/'
});
const w = dom.window;
w.addEventListener('error', e => erros.push('window error: ' + e.message));
// localStorage existe no jsdom; clipboard não.
w.navigator.clipboard = undefined;
w.alert = m => erros.push('alert: ' + m);
w.confirm = () => true;
w.HTMLElement.prototype.scrollIntoView = function(){};

try {
  w.eval(fs.readFileSync(DIR + 'motor.js', 'utf8'));
  const inline = fs.readFileSync(DIR + 'index.html', 'utf8');
  const js = inline.slice(inline.lastIndexOf('<script>') + 8, inline.lastIndexOf('</script>'));
  w.eval(js);
} catch (e) { erros.push('arranque: ' + e.message + '\n' + e.stack.split('\n').slice(0,3).join('\n')); }

const d = w.document;
const $ = s => d.querySelector(s);
const $$ = s => [...d.querySelectorAll(s)];

function check(nome, cond, extra) {
  console.log(`${cond ? '  ok  ' : ' FALHA'} ${nome}${cond ? '' : ' — ' + (extra||'')}`);
  if (!cond) erros.push(nome);
}

check('8 secções construídas (A–F, P, S)', $$('.sec').length === 8, $$('.sec').length);
check('textareas presentes', $$('.sec textarea').length === 8);
check('blocos de saída ChatGPT', $$('#saida .bloco').length === 4, $$('#saida .bloco').length);
check('quatro abas de fornecedor', $$('.aba').length === 4, $$('.aba').length);
check('fontes incluem Google', $$('#lista-fontes li').some(li => li.textContent.startsWith('Google')));
check('lista de fontes preenchida', $$('#lista-fontes li').length >= 4);
check('camada 2 escondida no arranque', $('#camada2').hidden);
check('secções são painéis fechados à partida',
  $$('#secoes details.sec').length === 8 && $$('#secoes details.sec').every(d => !d.open));
check('aviso de privacidade removido', !d.querySelector('.privado'));
check('língua pt-PT para hifenização', d.documentElement.lang === 'pt-PT');
$('#btn-abrir-todas').dispatchEvent(new w.Event('click'));
check('abrir todas abre os 8 painéis', $$('#secoes details.sec').every(d => d.open)
  && $('#btn-abrir-todas').getAttribute('aria-expanded') === 'true');
$('#btn-abrir-todas').dispatchEvent(new w.Event('click'));
check('fechar todas volta a fechar', $$('#secoes details.sec').every(d => !d.open));

// escrever numa secção dispara avisos
const ta = $('#ta-a');
ta.value = 'Tenho 30 anos de experiência e licenciei-me em Coimbra.';
ta.dispatchEvent(new w.Event('input'));
check('aviso de biografia aparece', $$('#av-a li').length > 0, $$('#av-a li').length);
check('secção marcada como preenchida', $('#sec-a').classList.contains('preenchida'));
check('cabeçalho fechado mostra palavras e avisos',
  /\d+ palavras · \d+ avisos?/.test($('#sec-a .sec-estado').textContent), $('#sec-a .sec-estado').textContent);
check('saída do perfil recebe o texto', ($('#saida pre')||{textContent:''}).textContent.includes('Coimbra'));

// exemplo: divulgação com estado e "usar como ponto de partida"
const btnEx = $('#sec-b .exemplo-btn');
check('exemplo começa fechado e anuncia o estado', btnEx.getAttribute('aria-expanded') === 'false');
btnEx.dispatchEvent(new w.Event('click'));
check('exemplo abre com aria-expanded=true', btnEx.getAttribute('aria-expanded') === 'true' && !$('#ex-b').hidden);
$('#ex-b .usar-exemplo').dispatchEvent(new w.Event('click'));
check('usar exemplo preenche a secção vazia', $('#ta-b').value.startsWith('Usa português europeu'));
check('estado do perfil junto às ações', /Perfil: \d+ palavras/.test($('#estado-perfil').textContent),
  $('#estado-perfil').textContent);

// teclado nos separadores
const abas0 = $$('.aba');
check('só a aba selecionada entra na ordem Tab', abas0.filter(a => a.tabIndex === 0).length === 1);
abas0[0].dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
check('seta para a direita passa ao Claude', abas0[1].getAttribute('aria-selected') === 'true');
abas0[1].dispatchEvent(new w.KeyboardEvent('keydown', { key: 'End', bubbles: true }));
check('Fim passa ao Neutro', abas0[3].getAttribute('aria-selected') === 'true');
abas0[3].dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));

// trocar de fornecedor
$$('.aba').find(a => a.getAttribute('data-forn') === 'claude').dispatchEvent(new w.Event('click'));
check('aba Claude muda os blocos',
  $$('#saida .bloco-cab h4').map(h=>h.textContent).join('|').includes('Instruções para o Claude'),
  $$('#saida .bloco-cab h4').map(h=>h.textContent).join('|'));
check('caminho do Claude atualizado (Your Claude)',
  $$('#saida .onde2').some(e => e.textContent.includes('Your Claude')));
check('inglês da interface em itálico e entre parênteses',
  $$('#saida .onde2 em').some(e => e.textContent === 'Your Claude')
  && $$('#saida .onde2').some(e => e.textContent.includes('(Your Claude)')));
check('nenhum nome em inglês fora do itálico no Claude',
  !$$('#saida .onde2, #saida .vazio2').some(e => {
    const semEm = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('');
    return /Your Claude|Use account memory|Include sensitive|Customize|Manage/.test(semEm); }));
check('Claude sem seletor de estilo', !d.querySelector('#saida').textContent.includes('seletor de estilo'));

// secção S vira SKILL.md
const ts = $('#ta-s');
ts.value = 'Usar quando eu colar um artigo e pedir leitura crítica.\n1. Identifica a pergunta PICO.';
ts.dispatchEvent(new w.Event('input'));
const skillPre = $$('#saida pre').map(p => p.textContent).find(t => t.startsWith('---'));
check('skill sai como SKILL.md com descrição',
  !!skillPre && skillPre.includes('description: Usar quando eu colar') && skillPre.includes('name: '),
  skillPre);
check('skill não entra no perfil', !($('#saida pre')||{textContent:''}).textContent.startsWith('---')
  && !($('#saida pre')||{textContent:''}).textContent.includes('PICO'));

// Gemini
$$('.aba').find(a => a.getAttribute('data-forn') === 'gemini').dispatchEvent(new w.Event('click'));
const hGem = $$('#saida .bloco-cab h4').map(h=>h.textContent).join('|');
check('aba Gemini com instruções e skill', hGem.includes('Instruções para o Gemini') && hGem.includes('Skill'), hGem);
check('Gemini avisa expiração de 18 meses', d.querySelector('#saida').textContent.includes('18 meses'));

// orçamento sem limite publicado (Claude/Gemini) não dá achado de limite
$('#plano').value = '0';
$('#avaliar-texto').value = 'Separa evidência de inferência. '.repeat(60);
$('#btn-analisar').dispatchEvent(new w.Event('click'));
check('sem limite publicado não acusa orçamento',
  !$$('#resultado .achado h4').some(h => /orçamento|limite/.test(h.textContent)));
$('#plano').value = '5000';

// avaliar
$('#avaliar-texto').value = `Sou médico de família.
Lembra-te que o doente Manuel tem creatinina 2,1 mg/dL.
Separa evidência de inferência.`;
$('#btn-analisar').dispatchEvent(new w.Event('click'));
check('placar desenhado', !!$('#resultado .placar'));
check('8 barras de dimensão', $$('#resultado .dim').length === 8, $$('#resultado .dim').length);
check('achado crítico listado', $$('#resultado .achado.g-critico').length > 0);
check('fonte com link', !!$('#resultado .achado .fonte a'));
check('camada 2 revelada', !$('#camada2').hidden);
check('prompt de auditoria gerado', $('#prompt-auditoria').textContent.length > 400,
  $('#prompt-auditoria').textContent.length);
check('prompt inclui o texto auditado',
  $('#prompt-auditoria').textContent.includes('Separa evidência de inferência'));

// botão avaliar-o-que-construí
$('#btn-avaliar-construido').dispatchEvent(new w.Event('click'));
check('modo muda para avaliar', $('#tab-avaliar').getAttribute('aria-selected') === 'true');
check('texto do perfil copiado para o avaliador',
  $('#avaliar-texto').value.includes('Coimbra'));

// persistência
check('gravou em localStorage', !!w.localStorage.getItem('cel-personalizacao-v1'));

// limpar
$('#btn-limpar').dispatchEvent(new w.Event('click'));
check('limpou as secções', $('#ta-a').value === '');

console.log(erros.length ? `\n${erros.length} problema(s):\n` + erros.join('\n')
                         : '\nPágina corre sem erros.');
process.exit(erros.length ? 1 : 0);
