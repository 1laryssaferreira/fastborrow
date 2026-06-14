let todosEmprestimos = [];

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  iniciarRelogio();
  carregarDados();
  definirHorarioAtual();
});

// ── RELÓGIO ───────────────────────────────────────────────────────────────────
function iniciarRelogio() {
  const dias  = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  function atualizar() {
    const agora = new Date();
    const h = String(agora.getHours()).padStart(2, '0');
    const m = String(agora.getMinutes()).padStart(2, '0');
    document.getElementById('relogio').textContent = `${h}:${m}`;
    document.getElementById('data-hoje').textContent =
      `${dias[agora.getDay()]}, ${agora.getDate()} ${meses[agora.getMonth()]}`;
  }
  atualizar();
  setInterval(atualizar, 1000);
}

// ── VIEWS ─────────────────────────────────────────────────────────────────────
function showView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`view-${view}`).classList.add('active');
  document.querySelector(`[data-view="${view}"]`).classList.add('active');

  const titles = { dashboard: 'Dashboard', emprestimos: 'Empréstimos', historico: 'Histórico' };
  document.getElementById('page-title').textContent = titles[view] || view;

  if (view === 'emprestimos') renderTabela();
  if (view === 'historico')   renderHistorico();
}

// ── CARREGAR DADOS ────────────────────────────────────────────────────────────
async function carregarDados() {
  try {
    const [empRes, statsRes] = await Promise.all([
      fetch('/api/emprestimos'),
      fetch('/api/stats')
    ]);
    todosEmprestimos = await empRes.json();
    const stats = await statsRes.json();

    animarNumero('stat-ativos',     stats.ativos);
    animarNumero('stat-devolvidos', stats.devolvidos);
    animarNumero('stat-total',      stats.total);
    animarNumero('stat-fora',       stats.equipamentos_fora);

    renderAtivos();
    renderTabela();
    renderHistorico();
  } catch (err) {
    console.error('Erro ao carregar dados:', err);
    toast('Erro ao carregar dados do servidor', 'error');
  }
}

function animarNumero(id, valor) {
  const el = document.getElementById(id);
  let atual = 0;
  const passo = Math.max(1, Math.ceil(valor / 20));
  const timer = setInterval(() => {
    atual = Math.min(atual + passo, valor);
    el.textContent = atual;
    if (atual >= valor) clearInterval(timer);
  }, 40);
}

// ── RENDER ATIVOS (DASHBOARD) ─────────────────────────────────────────────────
function renderAtivos() {
  const ativos    = todosEmprestimos.filter(e => e.status === 'ativo');
  const container = document.getElementById('lista-ativos');

  if (!ativos.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">◎</div>
        <div class="empty-state-text">Nenhum empréstimo ativo no momento</div>
      </div>`;
    return;
  }

  container.innerHTML = ativos.map(e => `
    <div class="emp-card card-ativo">
      <div class="card-header">
        <div class="card-patrimonio">${e.patrimonio}</div>
        <span class="badge badge-${e.tipo_equipamento}">${e.tipo_equipamento}</span>
      </div>
      <div class="card-info">
        👤 <span>${e.responsavel}</span><br>
        🏫 Sala: <span>${e.sala}</span><br>
        🕐 Retirada: <span>${formatarData(e.horario_retirada)}</span><br>
        👷 Funcionário: <span>${e.funcionario}</span>
        ${e.observacoes ? `<br>📝 <span>${e.observacoes}</span>` : ''}
      </div>
      <div class="card-actions">
        <button class="btn-sm btn-devolver" onclick="devolver(${e.id})">✓ Devolver</button>
        <button class="btn-sm btn-editar"   onclick="abrirEditar(${e.id})">✎ Editar</button>
      </div>
    </div>
  `).join('');
}

// ── RENDER TABELA ─────────────────────────────────────────────────────────────
function renderTabela(dados = null) {
  const lista = dados || todosEmprestimos;
  const tbody = document.getElementById('tbody-emprestimos');

  if (!lista.length) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--text3)">Nenhum registro encontrado</td></tr>`;
    return;
  }

  tbody.innerHTML = lista.map(e => `
    <tr>
      <td class="mono">#${e.id}</td>
      <td class="mono"><strong style="color:var(--accent)">${e.patrimonio}</strong></td>
      <td><span class="badge badge-${e.tipo_equipamento}">${e.tipo_equipamento}</span></td>
      <td style="color:var(--text)">${e.responsavel}</td>
      <td>${e.sala}</td>
      <td class="mono" style="font-size:12px">${formatarData(e.horario_retirada)}</td>
      <td class="mono" style="font-size:12px">${e.horario_devolucao ? formatarData(e.horario_devolucao) : '—'}</td>
      <td>${e.funcionario}</td>
      <td><span class="badge badge-${e.status}">${e.status === 'ativo' ? 'Ativo' : 'Devolvido'}</span></td>
      <td>
        <div style="display:flex;gap:6px;align-items:center">
          ${e.status === 'ativo'
            ? `<button class="btn-sm btn-devolver" onclick="devolver(${e.id})">✓</button>`
            : ''}
          <button class="btn-sm btn-editar"  onclick="abrirEditar(${e.id})">✎</button>
          <button class="btn-sm btn-excluir" onclick="excluir(${e.id})">✕</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// ── RENDER HISTÓRICO ──────────────────────────────────────────────────────────
function renderHistorico() {
  const container = document.getElementById('lista-historico');
  if (!todosEmprestimos.length) {
    container.innerHTML = '<p style="color:var(--text3)">Nenhum registro no histórico.</p>';
    return;
  }
  container.innerHTML = todosEmprestimos.map(e => `
    <div class="timeline-item">
      <div class="timeline-dot dot-${e.status}"></div>
      <div class="timeline-body">
        <div class="timeline-main">
          <strong>${e.patrimonio}</strong> — ${e.responsavel}
          <span class="badge badge-${e.status}" style="margin-left:8px">${e.status === 'ativo' ? 'Ativo' : 'Devolvido'}</span>
        </div>
        <div class="timeline-meta">
          Sala: ${e.sala} &nbsp;|&nbsp;
          Tipo: ${e.tipo_equipamento} &nbsp;|&nbsp;
          Retirada: ${formatarData(e.horario_retirada)} &nbsp;|&nbsp;
          ${e.horario_devolucao ? 'Devolvido: ' + formatarData(e.horario_devolucao) + ' &nbsp;|&nbsp;' : ''}
          Funcionário: ${e.funcionario}
        </div>
      </div>
    </div>
  `).join('');
}

// ── FILTRO ────────────────────────────────────────────────────────────────────
function filtrarTabela() {
  const busca  = document.getElementById('busca-input').value.toLowerCase();
  const status = document.getElementById('filtro-status').value;

  const filtrado = todosEmprestimos.filter(e => {
    const matchBusca = !busca ||
      e.patrimonio.toLowerCase().includes(busca) ||
      e.responsavel.toLowerCase().includes(busca) ||
      e.sala.toLowerCase().includes(busca) ||
      e.funcionario.toLowerCase().includes(busca);
    const matchStatus = !status || e.status === status;
    return matchBusca && matchStatus;
  });

  renderTabela(filtrado);
}

// ── MODAL ─────────────────────────────────────────────────────────────────────
function abrirModal() {
  document.getElementById('modal-title').textContent = 'Novo Empréstimo';
  document.getElementById('edit-id').value = '';
  limparForm();
  definirHorarioAtual();
  document.getElementById('modal-overlay').classList.add('open');
}

function abrirEditar(id) {
  const e = todosEmprestimos.find(x => x.id === id);
  if (!e) return;

  document.getElementById('modal-title').textContent  = 'Editar Empréstimo';
  document.getElementById('edit-id').value            = id;
  document.getElementById('f-patrimonio').value       = e.patrimonio;
  document.getElementById('f-tipo').value             = e.tipo_equipamento;
  document.getElementById('f-responsavel').value      = e.responsavel;
  document.getElementById('f-sala').value             = e.sala;
  document.getElementById('f-horario').value          = e.horario_retirada ? e.horario_retirada.slice(0, 16) : '';
  document.getElementById('f-funcionario').value      = e.funcionario;
  document.getElementById('f-obs').value              = e.observacoes || '';

  document.getElementById('modal-overlay').classList.add('open');
}

function fecharModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

function fecharModalOverlay(e) {
  if (e.target === document.getElementById('modal-overlay')) fecharModal();
}

function limparForm() {
  ['f-patrimonio', 'f-responsavel', 'f-sala', 'f-funcionario', 'f-obs'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('f-tipo').value = 'chromebook';
}

function definirHorarioAtual() {
  const agora = new Date();
  agora.setMinutes(agora.getMinutes() - agora.getTimezoneOffset());
  document.getElementById('f-horario').value = agora.toISOString().slice(0, 16);
}

// ── SALVAR ────────────────────────────────────────────────────────────────────
async function salvarEmprestimo() {
  const id          = document.getElementById('edit-id').value;
  const patrimonio  = document.getElementById('f-patrimonio').value.trim();
  const responsavel = document.getElementById('f-responsavel').value.trim();
  const sala        = document.getElementById('f-sala').value.trim();
  const horario     = document.getElementById('f-horario').value;
  const funcionario = document.getElementById('f-funcionario').value.trim();

  if (!patrimonio || !responsavel || !sala || !horario || !funcionario) {
    toast('Preencha todos os campos obrigatórios', 'error');
    return;
  }

  const payload = {
    patrimonio,
    tipo_equipamento: document.getElementById('f-tipo').value,
    responsavel,
    sala,
    horario_retirada: horario,
    funcionario,
    observacoes: document.getElementById('f-obs').value
  };

  try {
    const url    = id ? `/api/emprestimos/${id}` : '/api/emprestimos';
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      fecharModal();
      toast(id ? 'Empréstimo atualizado!' : 'Empréstimo registrado!', 'success');
      await carregarDados();
    } else {
      toast('Erro ao salvar empréstimo', 'error');
    }
  } catch (err) {
    toast('Erro de conexão com o servidor', 'error');
  }
}

// ── DEVOLVER ──────────────────────────────────────────────────────────────────
async function devolver(id) {
  const emp = todosEmprestimos.find(e => e.id === id);
  if (!confirm(`Confirmar devolução do equipamento ${emp?.patrimonio}?`)) return;

  try {
    const res = await fetch(`/api/emprestimos/${id}/devolver`, { method: 'PUT' });
    if (res.ok) {
      toast('Devolução registrada com sucesso!', 'success');
      await carregarDados();
    } else {
      toast('Erro ao registrar devolução', 'error');
    }
  } catch (err) {
    toast('Erro de conexão com o servidor', 'error');
  }
}

// ── EXCLUIR ───────────────────────────────────────────────────────────────────
async function excluir(id) {
  const emp = todosEmprestimos.find(e => e.id === id);
  if (!confirm(`Excluir o registro do patrimônio ${emp?.patrimonio}? Esta ação não pode ser desfeita.`)) return;

  try {
    const res = await fetch(`/api/emprestimos/${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Registro excluído', 'success');
      await carregarDados();
    } else {
      toast('Erro ao excluir registro', 'error');
    }
  } catch (err) {
    toast('Erro de conexão com o servidor', 'error');
  }
}

// ── HELPERS ───────────────────────────────────────────────────────────────────
function formatarData(str) {
  if (!str) return '—';
  const d = new Date(str);
  if (isNaN(d)) return str;
  return d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function toast(msg, tipo = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${tipo} show`;
  setTimeout(() => el.classList.remove('show'), 3200);
}
