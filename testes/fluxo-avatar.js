/* Fluxo de integração do avatar no navegador real.
   Valida primeira visita, provador, cancelamento, salvamento durante o jogo
   e retomada da exploração. Uso: npm run teste:avatar */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');

const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpeg': 'image/jpeg', '.json': 'application/json' };

function servidor() {
  return new Promise(resolve => {
    const server = http.createServer((req, rsp) => {
      const arquivo = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
      if (!arquivo.startsWith(RAIZ) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
      fs.createReadStream(arquivo).pipe(rsp);
    }).listen(0, '127.0.0.1', () => resolve(server));
  });
}

function chromiumPath() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const base = path.join(process.env.HOME || '', 'Library/Caches/ms-playwright');
  if (fs.existsSync(base)) {
    const dirs = fs.readdirSync(base).filter(d => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const d of dirs) for (const sub of ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
      const arquivo = path.join(base, d, sub); if (fs.existsSync(arquivo)) return arquivo;
    }
  }
  return undefined;
}

(async () => {
  const server = await servidor();
  let browser;
  const falhas = [], erros = [];
  const ok = (condicao, mensagem) => {
    console.log((condicao ? '  ✔ ' : '  ✘ ') + mensagem);
    if (!condicao) falhas.push(mensagem);
  };
  try {
    browser = await chromium.launch({ executablePath: chromiumPath(), headless: !process.argv.includes('--janela'), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
    require('./navegador').comNome(browser);   // o nome é obrigatório para entrar
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', erro => erros.push(erro.message));
    page.on('console', mensagem => { if (mensagem.type() === 'error') erros.push(mensagem.text()); });
    const url = process.env.ORVALHO_URL || `http://127.0.0.1:${server.address().port}/index.html`; // ORVALHO_URL: testar o site publicado

    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    ok((await page.locator('#btn-entrar span').textContent()).includes('Criar avatar'), 'primeira visita oferece criar avatar');

    await page.click('#btn-entrar');
    await page.waitForSelector('#provador:not([hidden])');
    ok(await page.locator('#provador').isVisible(), 'provador abre antes da primeira entrada');

    await page.click('#cat-corpo');
    await page.click('#prov-pane [data-v="gota"]');
    await page.click('#cat-cores');
    await page.click('#prov-pane [data-v="rosa"]');
    await page.click('#prov-enter');
    await page.waitForFunction(() => Orvalho.jogo.ativo());
    await page.waitForTimeout(900);
    let estado = await page.evaluate(() => ({ corpo: localStorage.getItem('orvalho-avatar-corpo'), cor: localStorage.getItem('orvalho-avatar-cor'), raio: Orvalho.jogo._debug().raio }));
    ok(estado.corpo === 'gota' && estado.cor === 'rosa', 'corpo Gota e cor Rosa são salvos ao entrar');
    const raioGota = estado.raio;

    await page.keyboard.press('KeyP');
    await page.waitForSelector('#provador:not([hidden])');
    await page.click('#cat-corpo');
    await page.click('#prov-pane [data-v="esguio"]');
    await page.click('#prov-cancel');
    await page.waitForSelector('#provador', { state: 'hidden' });
    estado = await page.evaluate(() => ({ corpo: localStorage.getItem('orvalho-avatar-corpo'), raio: Orvalho.jogo._debug().raio }));
    ok(estado.corpo === 'gota' && Math.abs(estado.raio - raioGota) < 0.001, 'Cancelar descarta a mudança feita durante o jogo');

    await page.keyboard.press('KeyP');
    await page.waitForSelector('#provador:not([hidden])');
    await page.click('#cat-corpo');
    await page.click('#prov-pane [data-v="esguio"]');
    await page.click('#prov-save');
    await page.waitForSelector('#provador', { state: 'hidden' });
    estado = await page.evaluate(() => ({ corpo: localStorage.getItem('orvalho-avatar-corpo'), raio: Orvalho.jogo._debug().raio }));
    ok(estado.corpo === 'esguio' && estado.raio < raioGota, 'Salvar aplica o corpo Esguio e atualiza seu colisor');

    await page.click('#hud-casa');
    await page.waitForSelector('#inicio:not([hidden])');
    ok(await page.locator('#btn-continuar').isVisible(), 'ao voltar ao início, Continuar exploração fica disponível');
    await page.click('#btn-continuar');
    await page.waitForFunction(() => Orvalho.jogo.ativo());
    await page.waitForTimeout(900);
    estado = await page.evaluate(() => ({ corpo: localStorage.getItem('orvalho-avatar-corpo'), raio: Orvalho.jogo._debug().raio, ambiente: Orvalho.jogo._debug().amb.def.id }));
    ok(estado.corpo === 'esguio' && estado.raio < raioGota && estado.ambiente === 'terceiro-andar', 'Continuar restaura avatar e ambiente da exploração (3º andar, onde fica o Lab)');

    /* ---------- vestiário completo: todas as abas, todas as opções, prévia 3D, aleatório, salvar ---------- */
    const errosAntes = erros.length;
    await page.keyboard.press('KeyP');
    await page.waitForSelector('#provador:not([hidden])');
    const listas = await page.evaluate(() => { const P = Orvalho.paleta; return { olhos: Object.keys(P.EYES), corpo: Object.keys(P.BODIES), bracos: Object.keys(P.ARMS), cores: Object.keys(P.PRESETS), acess: Object.keys(P.ACC) }; });
    const painel = () => page.evaluate(() => { const p = document.getElementById('prov-pane'); return { titulo: (p.querySelector('h2') || {}).textContent, opts: [...p.querySelectorAll('.opt[data-v]')].map(o => ({ v: o.dataset.v, thumb: !!o.querySelector('svg.thumb'), nome: o.textContent.trim() })), cores: p.querySelectorAll('.color-opt[data-v]').length, coresAcc: p.querySelectorAll('[data-acc-color]').length, bracos: p.querySelectorAll('[data-arms]').length }; });
    const escolhido = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(o => o.getAttribute('aria-checked') === 'true').map(o => o.dataset.v || o.dataset.arms || o.dataset.accColor), sel);
    const titulos = { olhos: 'Olhos', corpo: 'Corpo', cores: 'Cores', acess: 'Acessórios' };
    for (const cat of ['olhos', 'corpo', 'cores', 'acess']) {
      await page.click('#cat-' + cat); await page.waitForTimeout(120);
      const pn = await painel();
      ok(pn.titulo === titulos[cat], `aba ${titulos[cat]} abre (${pn.titulo || 'sem título'})`);
      if (cat === 'cores') ok(pn.cores === listas.cores.length && pn.coresAcc === listas.cores.length, `Cores: ${pn.cores} cores do boneco e ${pn.coresAcc} do acessório`);
      else {
        const esperado = cat === 'acess' ? listas.acess : listas[cat];
        ok(pn.opts.length === esperado.length && pn.opts.every(o => o.thumb && o.nome), `${titulos[cat]}: ${pn.opts.length}/${esperado.length} opções, todas com miniatura e nome`);
      }
    }
    /* cada acessório: marca a opção, atualiza a prévia 3D e não gera erro */
    await page.click('#cat-acess');
    let acessOk = 0;
    for (const v of listas.acess) {
      await page.click(`#prov-pane .opt[data-v="${v}"]`); await page.waitForTimeout(60);
      const marc = await escolhido('#prov-pane .opt[data-v]');
      if (marc.length === 1 && marc[0] === v && erros.length === errosAntes) acessOk++; else console.log('    acessório com problema:', v, marc, erros.slice(errosAntes));
    }
    ok(acessOk === listas.acess.length, `todos os ${listas.acess.length} acessórios selecionáveis (incluindo a Tiara), prévia sem erros`);
    /* olhos (com o Piscar), corpos e braços */
    await page.click('#cat-olhos');
    for (const v of listas.olhos) await page.click(`#prov-pane .opt[data-v="${v}"]`);
    await page.click('#prov-pane .switch-row'); await page.click('#prov-pane .switch-row');
    ok((await escolhido('#prov-pane .opt[data-v]'))[0] === listas.olhos[listas.olhos.length - 1], 'Olhos: todas as opções e o Piscar respondem');
    await page.click('#cat-corpo');
    for (const v of listas.corpo) await page.click(`#prov-pane .opt[data-v="${v}"]`);
    for (const v of listas.bracos) await page.click(`#prov-pane [data-arms="${v}"]`);
    ok((await escolhido('#prov-pane [data-arms]'))[0] === listas.bracos[listas.bracos.length - 1], 'Corpo: todos os corpos e braços respondem');
    /* aba Interface (Fundo e Mouse) e volta ao Provador na última categoria */
    await page.click('.prov-tab [data-mode="ui"]');
    for (const cat of ['fundo', 'mouse']) {
      await page.click('#cat-' + cat);
      const n = await page.evaluate(() => document.querySelectorAll('#prov-pane [data-ui]').length);
      const prim = await page.getAttribute('#prov-pane [data-ui]:last-child', 'data-v'); await page.click(`#prov-pane [data-v="${prim}"]`);
      ok(n > 0 && (await escolhido('#prov-pane [data-ui]'))[0] === prim, `Interface › ${cat === 'fundo' ? 'Fundo' : 'Mouse'}: ${n} opções, escolha marcada`);
    }
    await page.click('.prov-tab [data-mode="prov"]');
    ok((await painel()).titulo === 'Corpo', 'voltar à aba Provador reabre a última categoria');
    /* Aleatório na aba Acessórios (sorteia qualquer acessório, inclusive a Tiara), girar, acenar e centralizar */
    await page.click('#cat-acess');
    let randOk = 0;
    for (let i = 0; i < 25; i++) { await page.click('#prov-rand'); const pn = await painel(); if (pn.titulo === 'Acessórios' && pn.opts.length === listas.acess.length) randOk++; }
    ok(randOk === 25 && erros.length === errosAntes, 'Aleatório (25 vezes) mantém a aba Acessórios inteira e sem erros');
    await page.fill('#prov-spin', '90'); await page.dispatchEvent('#prov-spin', 'input');
    await page.click('#prov-wave'); await page.click('#prov-reset');
    ok((await page.inputValue('#prov-spin')) === '0', 'girar, acenar e centralizar o boneco funcionam');
    /* salva a Tiara com uma cor de acessório e confere ao reabrir */
    await page.click('#prov-pane .opt[data-v="tiara"]');
    await page.click('#cat-cores');
    const corAcc = listas.cores[2]; await page.click(`#prov-pane [data-acc-color="${corAcc}"]`);
    await page.click('#prov-save');
    await page.waitForSelector('#provador', { state: 'hidden' });
    estado = await page.evaluate(() => ({ acc: localStorage.getItem('orvalho-avatar-acessorio'), cor: localStorage.getItem('orvalho-avatar-acessorio-cor') }));
    ok(estado.acc === 'tiara' && estado.cor === corAcc, `Tiara e a cor ${corAcc} são salvas`);
    await page.keyboard.press('KeyP');
    await page.waitForSelector('#provador:not([hidden])');
    await page.click('#cat-acess');
    ok(JSON.stringify(await escolhido('#prov-pane .opt[data-v]')) === '["tiara"]', 'ao reabrir, a aba Acessórios mostra a Tiara escolhida');
    await page.click('#prov-cancel');
    await page.waitForSelector('#provador', { state: 'hidden' });
    ok(erros.length === errosAntes, 'vestiário inteiro sem erros no console');

    ok(erros.length === 0, erros.length ? `console contém erros: ${erros.join(' | ')}` : 'console sem erros');

    const relatorio = { data: new Date().toISOString(), falhas, erros, estadoFinal: estado };
    fs.writeFileSync(path.join(__dirname, 'relatorio-fluxo-avatar.json'), JSON.stringify(relatorio, null, 2) + '\n');
    if (falhas.length) throw new Error(`${falhas.length} verificação(ões) falharam`);
    console.log('\n✔ fluxo do avatar validado · relatório em testes/relatorio-fluxo-avatar.json');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(erro => { console.error('\n✘ ' + erro.stack); process.exitCode = 1; });
