from flask import Flask, render_template, request, jsonify
from datetime import datetime
import sqlite3
import os

app = Flask(__name__)

DB_PATH = os.path.join(os.path.dirname(__file__), 'fastborrow.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS emprestimos (
            id                INTEGER PRIMARY KEY AUTOINCREMENT,
            patrimonio        TEXT NOT NULL,
            tipo_equipamento  TEXT NOT NULL DEFAULT 'chromebook',
            responsavel       TEXT NOT NULL,
            sala              TEXT NOT NULL,
            horario_retirada  TEXT NOT NULL,
            horario_devolucao TEXT,
            funcionario       TEXT NOT NULL,
            observacoes       TEXT,
            status            TEXT NOT NULL DEFAULT 'ativo',
            data_criacao      TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)
    conn.commit()
    conn.close()

# ── PÁGINA PRINCIPAL ──────────────────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')

# ── LISTAR EMPRÉSTIMOS ────────────────────────────────────────────────────────
@app.route('/api/emprestimos', methods=['GET'])
def listar_emprestimos():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM emprestimos ORDER BY data_criacao DESC"
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

# ── CRIAR EMPRÉSTIMO ──────────────────────────────────────────────────────────
@app.route('/api/emprestimos', methods=['POST'])
def criar_emprestimo():
    data = request.json
    conn = get_db()
    cur = conn.execute("""
        INSERT INTO emprestimos
            (patrimonio, tipo_equipamento, responsavel, sala,
             horario_retirada, funcionario, observacoes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'ativo')
    """, (
        data['patrimonio'],
        data['tipo_equipamento'],
        data['responsavel'],
        data['sala'],
        data['horario_retirada'],
        data['funcionario'],
        data.get('observacoes', '')
    ))
    conn.commit()
    new_id = cur.lastrowid
    conn.close()
    return jsonify({'success': True, 'id': new_id}), 201

# ── EDITAR EMPRÉSTIMO ─────────────────────────────────────────────────────────
@app.route('/api/emprestimos/<int:id>', methods=['PUT'])
def editar_emprestimo(id):
    data = request.json
    conn = get_db()
    conn.execute("""
        UPDATE emprestimos SET
            patrimonio       = ?,
            tipo_equipamento = ?,
            responsavel      = ?,
            sala             = ?,
            horario_retirada = ?,
            funcionario      = ?,
            observacoes      = ?
        WHERE id = ?
    """, (
        data['patrimonio'],
        data['tipo_equipamento'],
        data['responsavel'],
        data['sala'],
        data['horario_retirada'],
        data['funcionario'],
        data.get('observacoes', ''),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# ── REGISTRAR DEVOLUÇÃO ───────────────────────────────────────────────────────
@app.route('/api/emprestimos/<int:id>/devolver', methods=['PUT'])
def devolver_emprestimo(id):
    conn = get_db()
    conn.execute("""
        UPDATE emprestimos SET
            status            = 'devolvido',
            horario_devolucao = ?
        WHERE id = ?
    """, (datetime.now().strftime('%Y-%m-%dT%H:%M:%S'), id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# ── EXCLUIR EMPRÉSTIMO ────────────────────────────────────────────────────────
@app.route('/api/emprestimos/<int:id>', methods=['DELETE'])
def excluir_emprestimo(id):
    conn = get_db()
    conn.execute("DELETE FROM emprestimos WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# ── ESTATÍSTICAS ──────────────────────────────────────────────────────────────
@app.route('/api/stats', methods=['GET'])
def stats():
    conn = get_db()
    ativos            = conn.execute("SELECT COUNT(*) FROM emprestimos WHERE status = 'ativo'").fetchone()[0]
    devolvidos        = conn.execute("SELECT COUNT(*) FROM emprestimos WHERE status = 'devolvido'").fetchone()[0]
    total             = conn.execute("SELECT COUNT(*) FROM emprestimos").fetchone()[0]
    equipamentos_fora = conn.execute("SELECT COUNT(DISTINCT patrimonio) FROM emprestimos WHERE status = 'ativo'").fetchone()[0]
    conn.close()
    return jsonify({
        'ativos':            ativos,
        'devolvidos':        devolvidos,
        'total':             total,
        'equipamentos_fora': equipamentos_fora
    })

# ── INICIAR ───────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    init_db()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
