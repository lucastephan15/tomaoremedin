// ============================================================
// TomaORemedin — protótipo (demo)
// Tudo roda no celular; nada é enviado para servidor.
// ============================================================

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ---------- Armazenamento local ----------
const DB = {
  getMeds: () => JSON.parse(localStorage.getItem('tor_meds') || '[]'),
  setMeds: (v) => localStorage.setItem('tor_meds', JSON.stringify(v)),
  getRegs: () => JSON.parse(localStorage.getItem('tor_regs') || '[]'),
  setRegs: (v) => localStorage.setItem('tor_regs', JSON.stringify(v)),
  // adesão: mapa { "AAAA-MM-DD|medId|HH:MM": "tomado" | "nao" }
  getDoses: () => JSON.parse(localStorage.getItem('tor_doses') || '{}'),
  setDoses: (v) => localStorage.setItem('tor_doses', JSON.stringify(v)),
};

// ---------- Datas ----------
function diaStr(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function ultimosDias(n) {
  const arr = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    arr.push(diaStr(d));
  }
  return arr;
}
function escapar(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// ============================================================
// NAVEGAÇÃO ENTRE TELAS
// ============================================================
$$('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    $$('.tab').forEach((t) => t.classList.remove('ativa'));
    tab.classList.add('ativa');
    $$('.tela').forEach((t) => (t.hidden = true));
    $('#' + tab.dataset.tela).hidden = false;
    if (tab.dataset.tela === 'tela-hoje') renderHoje();
    if (tab.dataset.tela === 'tela-registro') desenharGrafico();
    if (tab.dataset.tela === 'tela-painel') renderPainel();
  });
});

// ============================================================
// TELA INFORMAÇÕES — acordeão
// ============================================================
$$('.card-info__cabeca').forEach((cab) => {
  cab.addEventListener('click', () => {
    const card = cab.closest('.card-info');
    const aberto = card.dataset.aberto === 'true';
    card.dataset.aberto = (!aberto).toString();
    cab.setAttribute('aria-expanded', (!aberto).toString());
  });
});

// ============================================================
// MODAL genérico
// ============================================================
const modal = $('#modal');
let onSalvar = null;

function abrirModal(titulo, htmlCorpo, salvarFn) {
  $('#modal-titulo').textContent = titulo;
  $('#modal-corpo').innerHTML = htmlCorpo;
  $('#modal-erro').hidden = true;
  onSalvar = salvarFn;
  modal.hidden = false;
}
function fecharModal() { modal.hidden = true; onSalvar = null; }
function erroModal(msg) { const e = $('#modal-erro'); e.textContent = msg; e.hidden = false; }
$('#modal-cancelar').addEventListener('click', fecharModal);
$('#modal-salvar').addEventListener('click', () => { if (onSalvar) onSalvar(); });
modal.addEventListener('click', (e) => { if (e.target === modal) fecharModal(); });

// ============================================================
// TELA HOJE — doses do dia (tomei / não)
// ============================================================
function dosesDoDia(dia) {
  // Gera a lista de doses agendadas para um dia a partir dos remédios.
  const doses = [];
  DB.getMeds().forEach((m) => {
    m.horarios.forEach((h) => doses.push({ medId: m.id, nome: m.nome, dose: m.dose, hora: h }));
  });
  return doses.sort((a, b) => a.hora.localeCompare(b.hora));
}

function renderHoje() {
  const hoje = new Date();
  $('#data-hoje').textContent = hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  const dia = diaStr();
  const doses = dosesDoDia(dia);
  const registro = DB.getDoses();
  const lista = $('#lista-doses');
  lista.innerHTML = '';
  $('#vazio-doses').hidden = doses.length > 0;
  $('#resumo-hoje').hidden = doses.length === 0;

  let tomadas = 0;
  doses.forEach((d) => {
    const chave = `${dia}|${d.medId}|${d.hora}`;
    const status = registro[chave]; // undefined | 'tomado' | 'nao'
    if (status === 'tomado') tomadas++;

    const li = document.createElement('li');
    li.className = 'dose-item dose-' + (status || 'pendente');
    li.innerHTML = `
      <div class="dose-hora">${d.hora}</div>
      <div class="dose-info">
        <div class="dose-nome">💊 ${escapar(d.nome)}</div>
        ${d.dose ? `<div class="dose-dose">${escapar(d.dose)}</div>` : ''}
      </div>
      <div class="dose-acoes">
        <button class="dose-btn dose-btn--sim ${status === 'tomado' ? 'on' : ''}" data-chave="${chave}" data-val="tomado" aria-label="Tomei">✓</button>
        <button class="dose-btn dose-btn--nao ${status === 'nao' ? 'on' : ''}" data-chave="${chave}" data-val="nao" aria-label="Não tomei">✕</button>
      </div>`;
    lista.appendChild(li);
  });

  // resumo
  if (doses.length) {
    const pct = Math.round((tomadas / doses.length) * 100);
    $('#resumo-circulo').innerHTML = `<span>${pct}%</span>`;
    $('#resumo-circulo').style.background =
      `conic-gradient(var(--verde) ${pct * 3.6}deg, #e3e9e8 0deg)`;
    $('#resumo-texto').textContent = `${tomadas} de ${doses.length} doses tomadas hoje`;
  }

  // cliques
  $$('.dose-btn').forEach((b) =>
    b.addEventListener('click', () => {
      const reg = DB.getDoses();
      const chave = b.dataset.chave, val = b.dataset.val;
      reg[chave] = reg[chave] === val ? undefined : val; // toca de novo = desmarca
      if (reg[chave] === undefined) delete reg[chave];
      DB.setDoses(reg);
      renderHoje();
    })
  );
}

// ============================================================
// REMÉDIOS
// ============================================================
function renderMeds() {
  const meds = DB.getMeds();
  const lista = $('#lista-meds');
  lista.innerHTML = '';
  $('#vazio-meds').hidden = meds.length > 0;

  meds.forEach((m) => {
    const li = document.createElement('li');
    li.className = 'med-item';
    li.innerHTML = `
      <div class="med-item__info">
        <div class="med-item__nome">💊 ${escapar(m.nome)}</div>
        ${m.dose ? `<div class="med-item__dose">${escapar(m.dose)}</div>` : ''}
        <div class="med-item__horarios">
          ${m.horarios.map((h) => `<span class="chip-hora">${h}</span>`).join('')}
        </div>
      </div>
      <button class="btn-apagar" aria-label="Apagar" data-id="${m.id}">🗑️</button>`;
    lista.appendChild(li);
  });

  $$('.btn-apagar').forEach((b) =>
    b.addEventListener('click', () => {
      DB.setMeds(DB.getMeds().filter((m) => m.id !== b.dataset.id));
      renderMeds();
      reagendarTodos();
    })
  );
}

$('#btn-add-med').addEventListener('click', () => {
  abrirModal(
    'Adicionar remédio',
    `
    <div class="campo">
      <label>Nome do remédio</label>
      <input id="in-nome" type="text" placeholder="Ex.: Losartana" />
    </div>
    <div class="campo">
      <label>Dose (opcional)</label>
      <input id="in-dose" type="text" placeholder="Ex.: 1 comprimido — 50mg" />
    </div>
    <div class="campo">
      <label>Horários</label>
      <div class="horarios-edit" id="horarios-edit">
        <input type="time" value="08:00" />
        <button type="button" class="btn-add-hora" id="btn-mais-hora">+ horário</button>
      </div>
    </div>`,
    () => {
      const nome = $('#in-nome').value.trim();
      if (!nome) { erroModal('Dê um nome ao remédio.'); return; }
      const horarios = [...$$('#horarios-edit input[type=time]')]
        .map((i) => i.value).filter(Boolean).sort();
      if (!horarios.length) { erroModal('Defina ao menos um horário.'); return; }
      const meds = DB.getMeds();
      meds.push({ id: Date.now().toString(), nome, dose: $('#in-dose').value.trim(), horarios });
      DB.setMeds(meds);
      renderMeds();
      reagendarTodos();
      fecharModal();
      pedirPermissaoNotif();
    }
  );
  $('#btn-mais-hora').addEventListener('click', () => {
    const novo = document.createElement('input');
    novo.type = 'time';
    novo.value = '20:00';
    $('#horarios-edit').insertBefore(novo, $('#btn-mais-hora'));
  });
});

// ============================================================
// NOTIFICAÇÕES (demo — dispara só com o app aberto)
// ============================================================
let timers = [];
function pedirPermissaoNotif() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') Notification.requestPermission().then(atualizarAvisoPermissao);
}
function atualizarAvisoPermissao() {
  const aviso = $('#aviso-permissao');
  if (!('Notification' in window)) { aviso.hidden = true; return; }
  aviso.hidden = Notification.permission === 'granted';
}
$('#btn-permitir').addEventListener('click', () =>
  Notification.requestPermission().then(() => { atualizarAvisoPermissao(); reagendarTodos(); })
);
function dispararNotif(med, hora) {
  if (Notification.permission !== 'granted') return;
  new Notification('Hora do remédio 💊', {
    body: `${med.nome}${med.dose ? ' — ' + med.dose : ''} (${hora})`,
    icon: 'icon.svg', tag: med.id + hora,
  });
}
function reagendarTodos() {
  timers.forEach(clearTimeout);
  timers = [];
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  DB.getMeds().forEach((med) => {
    med.horarios.forEach((hora) => {
      const [h, mnt] = hora.split(':').map(Number);
      const agora = new Date(), alvo = new Date();
      alvo.setHours(h, mnt, 0, 0);
      if (alvo <= agora) alvo.setDate(alvo.getDate() + 1);
      const ms = alvo - agora;
      if (ms < 24 * 3600 * 1000) timers.push(setTimeout(() => { dispararNotif(med, hora); reagendarTodos(); }, ms));
    });
  });
}
$('#btn-testar-notif').addEventListener('click', () => {
  if (!('Notification' in window)) { alert('Este navegador não suporta notificações.'); return; }
  if (Notification.permission === 'granted') dispararNotif({ nome: 'Losartana', dose: '1 comprimido' }, 'agora');
  else Notification.requestPermission().then((p) => { atualizarAvisoPermissao(); if (p === 'granted') dispararNotif({ nome: 'Losartana', dose: '1 comprimido' }, 'agora'); });
});

// ============================================================
// SAÚDE (pressão / glicemia)
// ============================================================
let tipoAtivo = 'pressao';
$$('.aba-reg[data-tipo]').forEach((aba) =>
  aba.addEventListener('click', () => {
    $$('.aba-reg[data-tipo]').forEach((a) => a.classList.remove('ativa'));
    aba.classList.add('ativa');
    tipoAtivo = aba.dataset.tipo;
    renderRegistros();
    desenharGrafico();
  })
);

$('#btn-add-registro').addEventListener('click', () => {
  const corpo =
    tipoAtivo === 'pressao'
      ? `<div class="dois-campos">
           <div class="campo"><label>Máxima (sistólica)</label><input id="in-sis" type="number" inputmode="numeric" placeholder="120" /></div>
           <div class="campo"><label>Mínima (diastólica)</label><input id="in-dia" type="number" inputmode="numeric" placeholder="80" /></div>
         </div>`
      : `<div class="campo"><label>Glicemia (mg/dL)</label><input id="in-glic" type="number" inputmode="numeric" placeholder="99" /></div>`;

  abrirModal(tipoAtivo === 'pressao' ? 'Registrar pressão' : 'Registrar glicemia', corpo, () => {
    const regs = DB.getRegs();
    const base = { id: Date.now().toString(), tipo: tipoAtivo, data: new Date().toISOString() };
    if (tipoAtivo === 'pressao') {
      const sis = parseInt($('#in-sis').value, 10), dia = parseInt($('#in-dia').value, 10);
      if (!sis || !dia) { erroModal('Preencha a máxima e a mínima.'); return; }
      regs.push({ ...base, sis, dia });
    } else {
      const valor = parseInt($('#in-glic').value, 10);
      if (!valor) { erroModal('Informe o valor da glicemia.'); return; }
      regs.push({ ...base, valor });
    }
    DB.setRegs(regs);
    renderRegistros();
    desenharGrafico();
    fecharModal();
  });
});

function renderRegistros() {
  const regs = DB.getRegs().filter((r) => r.tipo === tipoAtivo).reverse();
  const lista = $('#lista-registros');
  lista.innerHTML = '';
  $('#vazio-registros').hidden = regs.length > 0;
  regs.forEach((r) => {
    const li = document.createElement('li');
    li.className = 'reg-item';
    const valor = r.tipo === 'pressao' ? `${r.sis}/${r.dia} mmHg` : `${r.valor} mg/dL`;
    li.innerHTML = `<span class="reg-item__valor">${valor}</span><span class="reg-item__data">${formatarData(r.data)}</span>`;
    lista.appendChild(li);
  });
}
function formatarData(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// ---- Gráfico de saúde (canvas puro) ----
function desenharGrafico() {
  const cv = $('#grafico'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, pad = 34;
  ctx.clearRect(0, 0, W, H);
  const regs = DB.getRegs().filter((r) => r.tipo === tipoAtivo);
  if (!regs.length) { textoVazio(ctx, W, H, 'Sem dados ainda — registre para ver o gráfico'); return; }

  const series = tipoAtivo === 'pressao'
    ? [{ key: 'sis', cor: '#c0392b' }, { key: 'dia', cor: '#0f8a7e' }]
    : [{ key: 'valor', cor: '#0f8a7e' }];
  linhas(ctx, W, H, pad, regs.map((r, i) => i), series, regs);
}

// Desenha eixo + séries de linha genéricas.
function linhas(ctx, W, H, pad, xs, series, dados) {
  const valores = dados.flatMap((r) => series.map((s) => r[s.key]).filter((v) => v != null));
  let min = Math.min(...valores), max = Math.max(...valores);
  if (min === max) { min -= 10; max += 10; }
  min = Math.floor(min / 10) * 10 - 5; max = Math.ceil(max / 10) * 10 + 5;
  const n = dados.length;
  const x = (i) => pad + (i * (W - pad * 2)) / Math.max(1, n - 1);
  const y = (v) => H - pad - ((v - min) / (max - min)) * (H - pad * 2);

  ctx.strokeStyle = '#eef3f2'; ctx.fillStyle = '#9aa'; ctx.font = '12px system-ui'; ctx.textAlign = 'right';
  for (let g = 0; g <= 4; g++) {
    const val = min + ((max - min) * g) / 4, yy = y(val);
    ctx.beginPath(); ctx.moveTo(pad, yy); ctx.lineTo(W - pad, yy); ctx.stroke();
    ctx.fillText(Math.round(val), pad - 6, yy + 4);
  }
  series.forEach((s) => {
    ctx.strokeStyle = s.cor; ctx.lineWidth = 2.5; ctx.beginPath();
    let comecou = false;
    dados.forEach((r, i) => {
      if (r[s.key] == null) return;
      const px = x(i), py = y(r[s.key]);
      comecou ? ctx.lineTo(px, py) : ctx.moveTo(px, py); comecou = true;
    });
    ctx.stroke();
    ctx.fillStyle = s.cor;
    dados.forEach((r, i) => { if (r[s.key] != null) { ctx.beginPath(); ctx.arc(x(i), y(r[s.key]), 3.5, 0, 7); ctx.fill(); } });
  });
}
function textoVazio(ctx, W, H, msg) {
  ctx.fillStyle = '#9aa'; ctx.font = '15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(msg, W / 2, H / 2);
}

// ============================================================
// PAINEL — adesão x desfecho
// ============================================================
let metricaPainel = 'pressao';
$$('.aba-reg[data-metrica]').forEach((aba) =>
  aba.addEventListener('click', () => {
    $$('.aba-reg[data-metrica]').forEach((a) => a.classList.remove('ativa'));
    aba.classList.add('ativa');
    metricaPainel = aba.dataset.metrica;
    renderPainel();
  })
);

// Adesão por dia: tomadas / agendadas (considerando os horários atuais).
function adesaoPorDia(dias) {
  const meds = DB.getMeds(), doses = DB.getDoses();
  const totalAgendadoDia = meds.reduce((s, m) => s + m.horarios.length, 0);
  return dias.map((dia) => {
    if (!totalAgendadoDia) return { dia, pct: null };
    let tomadas = 0;
    meds.forEach((m) => m.horarios.forEach((h) => {
      if (doses[`${dia}|${m.id}|${h}`] === 'tomado') tomadas++;
    }));
    return { dia, pct: Math.round((tomadas / totalAgendadoDia) * 100) };
  });
}

// Média do desfecho por dia.
function metricaPorDia(dias, tipo) {
  const regs = DB.getRegs().filter((r) => r.tipo === tipo);
  return dias.map((dia) => {
    const doDia = regs.filter((r) => diaStr(new Date(r.data)) === dia);
    if (!doDia.length) return { dia, valor: null };
    const key = tipo === 'pressao' ? 'sis' : 'valor';
    const media = doDia.reduce((s, r) => s + r[key], 0) / doDia.length;
    return { dia, valor: Math.round(media) };
  });
}

function renderPainel() {
  const dias = ultimosDias(14);
  const ades = adesaoPorDia(dias);
  const comDados = ades.filter((a) => a.pct != null);
  const mediaAdesao = comDados.length
    ? Math.round(comDados.reduce((s, a) => s + a.pct, 0) / comDados.length) : null;
  $('#kpi-adesao').textContent = mediaAdesao == null ? '—' : mediaAdesao + '%';

  barrasAdesao(ades);

  const met = metricaPorDia(dias, metricaPainel);
  $('#metrica-titulo').textContent = metricaPainel === 'pressao' ? 'Pressão (máxima) por dia' : 'Glicemia por dia';
  const cv = $('#grafico-metrica'), ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (met.every((m) => m.valor == null)) textoVazio(ctx, cv.width, cv.height, 'Sem medições nos últimos 14 dias');
  else linhas(ctx, cv.width, cv.height, 34, dias, [{ key: 'valor', cor: metricaPainel === 'pressao' ? '#c0392b' : '#0f8a7e' }], met);

  gerarInsight(ades, met);
}

function barrasAdesao(ades) {
  const cv = $('#grafico-adesao'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, pad = 24;
  ctx.clearRect(0, 0, W, H);
  if (ades.every((a) => a.pct == null)) { textoVazio(ctx, W, H, 'Cadastre remédios e marque as doses na aba Hoje'); return; }
  const n = ades.length, lg = (W - pad * 2) / n;
  ades.forEach((a, i) => {
    const h = a.pct == null ? 0 : (a.pct / 100) * (H - pad * 2);
    const x = pad + i * lg + 2, y = H - pad - h;
    ctx.fillStyle = a.pct == null ? '#eef3f2' : (a.pct >= 80 ? '#0f8a7e' : a.pct >= 50 ? '#f1c40f' : '#e08a3c');
    ctx.fillRect(x, a.pct == null ? H - pad - 3 : y, lg - 4, a.pct == null ? 3 : h);
  });
  ctx.strokeStyle = '#dce7e5'; ctx.beginPath(); ctx.moveTo(pad, H - pad); ctx.lineTo(W - pad, H - pad); ctx.stroke();
}

// Compara o desfecho entre dias de boa e baixa adesão.
function gerarInsight(ades, met) {
  const adMap = Object.fromEntries(ades.map((a) => [a.dia, a.pct]));
  const pares = met.filter((m) => m.valor != null && adMap[m.dia] != null);
  const unidade = metricaPainel === 'pressao' ? 'mmHg (máxima)' : 'mg/dL';
  const nome = metricaPainel === 'pressao' ? 'pressão' : 'glicemia';
  const el = $('#insight-texto');

  if (pares.length < 4) {
    el.innerHTML = `Ainda faltam dados para comparar. Registre por alguns dias as doses (aba <strong>Hoje</strong>) e a ${nome} (aba <strong>Saúde</strong>) — bastam alguns dias com os dois para o painel começar a cruzar.`;
    return;
  }
  const boa = pares.filter((p) => adMap[p.dia] >= 80);
  const baixa = pares.filter((p) => adMap[p.dia] < 80);
  const media = (arr) => Math.round(arr.reduce((s, p) => s + p.valor, 0) / arr.length);

  if (!boa.length || !baixa.length) {
    el.innerHTML = `Por enquanto há dados só de um nível de adesão. Quando houver dias de <strong>boa</strong> e de <strong>baixa</strong> adesão, o painel compara a ${nome} entre eles.`;
    return;
  }
  const mb = media(boa), mr = media(baixa), dif = mr - mb;
  const direcao = dif > 0
    ? `a ${nome} foi <strong>mais baixa</strong> nos dias de boa adesão (o que se esperaria se o remédio estiver ajudando)`
    : `a ${nome} não ficou mais baixa nos dias de boa adesão`;
  el.innerHTML = `Nos dias de <strong>boa adesão</strong> (≥80%), a ${nome} média foi <strong>${mb} ${unidade}</strong>. ` +
    `Nos dias de <strong>baixa adesão</strong>, foi <strong>${mr} ${unidade}</strong>. ` +
    `Ou seja, ${direcao}.`;
}

// ============================================================
// MODO DEMONSTRAÇÃO — popula 14 dias fictícios com correlação
// (adesão alta -> pressão/glicemia mais baixas), para apresentar.
// ============================================================
$('#btn-demo-seed').addEventListener('click', () => {
  // 1 remédio se ainda não houver
  let meds = DB.getMeds();
  if (!meds.length) {
    meds = [{ id: 'demo1', nome: 'Losartana', dose: '1 comprimido — 50mg', horarios: ['08:00', '20:00'] }];
    DB.setMeds(meds);
  }
  const dias = ultimosDias(14);
  const doses = DB.getDoses();
  const regs = DB.getRegs();
  const ruido = (amp) => Math.round((Math.random() - 0.5) * 2 * amp);

  dias.forEach((dia, idx) => {
    // adesão sobe ao longo das semanas (40% -> ~100%)
    const alvo = Math.min(1, 0.4 + idx * 0.05);
    meds.forEach((m) => m.horarios.forEach((h) => {
      doses[`${dia}|${m.id}|${h}`] = Math.random() < alvo ? 'tomado' : 'nao';
    }));
    const adh = alvo; // aproximação para gerar o desfecho correlacionado
    // pressão e glicemia caem conforme a adesão sobe
    const sis = Math.round(150 - 25 * adh + ruido(4));
    const dia_ = Math.round(95 - 12 * adh + ruido(3));
    const glic = Math.round(180 - 65 * adh + ruido(8));
    const iso = dia + 'T08:30:00';
    regs.push({ id: 'd-p-' + dia, tipo: 'pressao', data: iso, sis, dia: dia_ });
    regs.push({ id: 'd-g-' + dia, tipo: 'glicemia', data: iso, valor: glic });
  });
  DB.setDoses(doses);
  DB.setRegs(regs);
  renderHoje(); renderMeds(); renderRegistros(); renderPainel();
  alert('Dados de exemplo criados! Veja o painel e a aba Saúde.');
});

$('#btn-demo-clear').addEventListener('click', () => {
  if (!confirm('Isto apaga TODOS os dados (remédios, registros e adesão). Continuar?')) return;
  localStorage.removeItem('tor_meds');
  localStorage.removeItem('tor_regs');
  localStorage.removeItem('tor_doses');
  renderHoje(); renderMeds(); renderRegistros(); renderPainel();
});

// ============================================================
// INICIALIZAÇÃO
// ============================================================
renderHoje();
renderMeds();
renderRegistros();
atualizarAvisoPermissao();
reagendarTodos();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
