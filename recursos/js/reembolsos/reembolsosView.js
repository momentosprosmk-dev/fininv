(function () {
  function downloadReimbCsv(items, reembById, currency) {
    var headers = ['Fecha', 'Cuenta Reembolso', 'Tipo', 'Detalle (en que)', 'Cuenta Finanzas', 'Monto (' + currency + ')'];
    var csvCell = function (val) {
      var s = String(val == null ? '' : val).replace(/"/g, '""');
      return '"' + s + '"';
    };
    var lines = [headers.map(csvCell).join(',')];
    (items || []).forEach(function (it) {
      var r = reembById[it.reimbursementId];
      lines.push([
        it.date || '',
        r ? r.name : '—',
        it.type === 'cobro' ? 'Cobro recibido' : 'Gasto por cobrar',
        it.description || '',
        it.account || '',
        Number(it.amount || 0),
      ].map(csvCell).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'fininv-reembolsos.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderReembolsosView(state) {
    var container = document.getElementById('view-reembolsos');
    if (!container) return;

    var esc = window.escapeHTML;
    var fmt = window.AppFormat;
    var hide = Boolean(state.hideValues);
    var mCOP = function (v) { return fmt.maskCOP(v, hide); };

    var data = state.data || {};
    var accounts = data.reimbursements || [];
    var items = data.reimbursementItems || [];
    var reembById = {};
    accounts.forEach(function (r) { reembById[r.id] = r; });

    var stats = accounts.map(function (r) {
      var rItems = items.filter(function (it) { return it.reimbursementId === r.id; })
        .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      var totalSpent = rItems.filter(function (it) { return it.type !== 'cobro'; })
        .reduce(function (acc, it) { return acc + (Number(it.amount) || 0); }, 0);
      var totalPaid = rItems.filter(function (it) { return it.type === 'cobro'; })
        .reduce(function (acc, it) { return acc + (Number(it.amount) || 0); }, 0);
      var pending = Math.max(0, totalSpent - totalPaid);
      var isSettled = totalSpent > 0 && pending <= 0;
      return {
        reimbursement: r,
        items: rItems,
        totalSpent: totalSpent,
        totalPaid: totalPaid,
        pending: pending,
        isSettled: isSettled,
      };
    });

    var totalSpentAll = stats.reduce(function (acc, s) { return acc + s.totalSpent; }, 0);
    var totalPendingAll = stats.reduce(function (acc, s) { return acc + s.pending; }, 0);
    var totalPaidAll = stats.reduce(function (acc, s) { return acc + s.totalPaid; }, 0);
    var pendingCount = stats.filter(function (s) { return !s.isSettled; }).length;
    var settledCount = stats.filter(function (s) { return s.isSettled; }).length;
    var recoveryPct = totalSpentAll > 0 ? Math.min(100, Math.round((totalPaidAll / totalSpentAll) * 100)) : 0;
    var activeTab = state.reembActiveTab || 'estado';
    var filter = state.reembFilter || 'Pendientes';

    var filteredStats = stats.filter(function (s) {
      if (filter === 'Pendientes') return !s.isSettled;
      if (filter === 'Saldadas') return s.isSettled;
      return true;
    });

    var filterPills = ['Pendientes', 'Saldadas', 'Todas'].map(function (f) {
      return '<button type="button" class="filter-pill ' + (filter === f ? 'active' : '') + '" data-reemb-filter="' + f + '" style="padding:0.38rem 0.68rem;font-size:0.82rem">' + f + '</button>';
    }).join('');

    var cardsHtml = filteredStats.length === 0
      ? '<div class="card" style="text-align:center;padding:2.5rem 1rem"><p class="text-dim" style="margin:0">No hay cuentas de reembolso en esta vista. Usa <strong>+ Nueva cuenta</strong> para crear una.</p></div>'
      : '<div class="accounts-grid">' + filteredStats.map(function (st) {
          var r = st.reimbursement;
          var badge = st.isSettled
            ? '<span class="badge badge-emerald">Saldada</span>'
            : (st.totalSpent === 0
                ? '<span class="badge badge-indigo">Abierta</span>'
                : '<span class="badge" style="background:var(--amber-bg);color:var(--amber)">Por cobrar</span>');

          var isConfirmDel = state.pendingDeleteReembId === r.id;
          var delCtrl = isConfirmDel
            ? '<div class="inline-confirm">' +
                '<span class="text-rose" style="font-weight:500">¿Eliminar?</span>' +
                '<button type="button" class="inline-confirm-btn no" data-cancel-del-reemb="' + esc(r.id) + '">No</button>' +
                '<button type="button" class="inline-confirm-btn yes" data-confirm-del-reemb="' + esc(r.id) + '">Sí</button>' +
              '</div>'
            : '<button type="button" class="icon-delete-btn" data-ask-del-reemb="' + esc(r.id) + '" title="Eliminar cuenta"><i class="fa-regular fa-trash-can"></i></button>';

          var itemsDropdownHtml = st.items.length === 0
            ? ''
            : '<details style="margin-top:0.55rem;padding-top:0.45rem;border-top:1px solid var(--border)">' +
                '<summary style="cursor:pointer;font-size:0.76rem;font-weight:600;color:var(--indigo-hover);list-style:none;display:flex;align-items:center;justify-content:space-between;user-select:none">' +
                  '<span><i class="fa-solid fa-list-ul" style="margin-right:0.35rem"></i>Ver movimientos (' + st.items.length + ')</span>' +
                  '<i class="fa-solid fa-chevron-down" style="font-size:0.65rem"></i>' +
                '</summary>' +
                '<div style="margin-top:0.45rem;max-height:12rem;overflow-y:auto">' +
                  st.items.map(function (it) {
                    var isCobro = it.type === 'cobro';
                    var cleanItDesc = String(it.description || '').replace(/^\[Reembolso:\s*[^\]]+\]\s*/i, '').trim() || '—';
                    return (
                      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;font-size:0.74rem;padding:0.3rem 0;border-bottom:1px dashed var(--border-subtle)">' +
                        '<div style="min-width:0;flex:1">' +
                          '<div style="color:var(--text-soft);word-break:break-word">' + esc(cleanItDesc) + '</div>' +
                          '<div class="text-muted" style="font-size:0.68rem">' + esc(it.date) + (it.account ? ' · ' + esc(it.account) : '') + '</div>' +
                        '</div>' +
                        '<span class="tabular ' + (isCobro ? 'text-emerald' : 'text-amber') + '" style="font-weight:600;white-space:nowrap;flex-shrink:0">' +
                          (isCobro ? '-' : '+') + esc(mCOP(it.amount)) +
                        '</span>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +
              '</details>';

          return (
            '<div class="account-card" style="min-width:0;overflow:hidden">' +
              '<div class="account-top" style="gap:0.45rem;flex-wrap:wrap"><span style="font-weight:700;min-width:0;word-break:break-word">' + esc(r.name) + (r.entity ? ' <span class="text-muted" style="font-weight:400;font-size:0.76rem">(' + esc(r.entity) + ')</span>' : '') + '</span>' + badge + '</div>' +
              '<p class="account-balance tabular" style="color:' + (st.pending > 0 ? 'var(--amber)' : 'var(--emerald)') + '">' + esc(mCOP(st.pending)) + '</p>' +
              '<div class="credit-meta" style="color:var(--text-muted);flex-wrap:wrap;gap:0.35rem">' +
                '<span>Gastado: ' + esc(mCOP(st.totalSpent)) + ' · Cobrado: ' + esc(mCOP(st.totalPaid)) + '</span>' +
                '<span>' + st.items.length + ' reg.</span>' +
              '</div>' +
              itemsDropdownHtml +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.45rem;margin-top:0.65rem;flex-wrap:wrap">' +
                '<div style="display:flex;gap:0.4rem;flex:1;min-width:0;flex-wrap:wrap">' +
                  '<button type="button" class="btn btn-primary btn-reemb-add-exp" data-reemb-id="' + esc(r.id) + '" style="flex:1;min-width:7.5rem;padding:0.38rem 0.6rem;font-size:0.76rem;white-space:nowrap">' +
                    '<i class="fa-solid fa-plus"></i> Agregar gasto' +
                  '</button>' +
                  (st.pending > 0
                    ? '<button type="button" class="btn btn-secondary btn-reemb-add-pay" data-reemb-id="' + esc(r.id) + '" style="flex:1;min-width:6.5rem;padding:0.38rem 0.6rem;font-size:0.76rem;white-space:nowrap">' +
                        '<i class="fa-solid fa-circle-check text-emerald"></i> Cobrar' +
                      '</button>'
                    : '') +
                '</div>' +
                delCtrl +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>';

    var sortedItems = items.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

    var historyRowsHtml = sortedItems.length === 0
      ? '<tr><td colspan="7" class="text-dim" style="text-align:center;padding:2rem 1rem">Aún no hay gastos ni cobros en Reembolsos.</td></tr>'
      : sortedItems.map(function (it) {
          var r = reembById[it.reimbursementId];
          var isCobro = it.type === 'cobro';
          var cleanItDesc = String(it.description || '').replace(/^\[Reembolso:\s*[^\]]+\]\s*/i, '').trim() || '—';
          return (
            '<tr>' +
              '<td class="text-muted" style="white-space:nowrap">' + esc(it.date) + '</td>' +
              '<td style="font-weight:500;color:var(--text-strong)">' + esc(r ? r.name : '—') + '</td>' +
              '<td><span class="badge ' + (isCobro ? 'badge-emerald' : '') + '" ' + (isCobro ? '' : 'style="background:var(--amber-bg);color:var(--amber)"') + '>' + (isCobro ? 'Cobro' : 'Gasto') + '</span></td>' +
              '<td class="text-muted">' + esc(cleanItDesc) + '</td>' +
              '<td class="text-muted" style="font-size:0.76rem">' + esc(it.account || '—') + '</td>' +
              '<td class="text-right tabular ' + (isCobro ? 'text-emerald' : 'text-amber') + '" style="font-weight:600;white-space:nowrap">' + esc(mCOP(it.amount)) + '</td>' +
              '<td class="text-right"><button type="button" class="icon-delete-btn btn-del-reemb-item" data-reemb-item-id="' + esc(it.id) + '" title="Eliminar registro"><i class="fa-regular fa-trash-can"></i></button></td>' +
            '</tr>'
          );
        }).join('');

    if (activeTab === 'movimientos') {
      container.innerHTML =
        '<div class="view-sticky-header">' +
          '<div class="section-header" style="margin-bottom:0;flex-wrap:wrap;gap:0.5rem">' +
            '<h2 class="section-title-upper" style="margin:0">Historial de Reembolsos</h2>' +
            '<button type="button" id="btn-export-reemb-csv" class="btn btn-secondary" style="padding:0.38rem 0.7rem;font-size:0.76rem"><i class="fa-solid fa-file-csv"></i> CSV</button>' +
          '</div>' +
        '</div>' +
        '<section class="card" style="padding:0;overflow:hidden;max-width:100%">' +
          '<div class="table-wrap" style="border:none;background:transparent;overflow-x:auto;width:100%">' +
            '<table class="data-table" style="min-width:620px;font-size:0.8rem">' +
              '<thead><tr><th>Fecha</th><th>Cuenta</th><th>Tipo</th><th>Detalle (en qué)</th><th>Cuenta Finanzas</th><th class="text-right">Monto</th><th class="text-right">Acción</th></tr></thead>' +
              '<tbody>' + historyRowsHtml + '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>';
    } else if (activeTab === 'lista') {
      container.innerHTML =
        '<div class="view-sticky-header">' +
          '<div class="section-header" style="margin-bottom:0;flex-wrap:wrap;gap:0.5rem">' +
            '<h2 class="section-title-upper" style="margin:0">Reembolsos</h2>' +
            '<button type="button" id="btn-new-reemb" class="btn btn-primary" style="padding:0.42rem 0.75rem;font-size:0.8rem"><i class="fa-solid fa-plus"></i> Nueva cuenta</button>' +
          '</div>' +
          '<div class="movimientos-toolbar" style="margin-top:0.65rem">' +
            '<div class="filter-pills" style="flex-wrap:wrap">' + filterPills + '</div>' +
          '</div>' +
        '</div>' +
        cardsHtml;
    } else {
      var pendingListHtml = stats.filter(function (s) { return s.pending > 0; }).map(function (st) {
        var r = st.reimbursement;
        return (
          '<div class="config-item">' +
            '<div>' +
              '<div style="font-size:0.85rem;font-weight:600;color:var(--text-strong)">' + esc(r.name) + (r.entity ? ' <span class="text-muted" style="font-weight:400;font-size:0.76rem">(' + esc(r.entity) + ')</span>' : '') + '</div>' +
              '<div style="font-size:0.74rem;color:var(--text-muted)">Gastado: ' + esc(mCOP(st.totalSpent)) + ' · Cobrado: ' + esc(mCOP(st.totalPaid)) + '</div>' +
            '</div>' +
            '<strong class="tabular" style="color:var(--amber);font-size:0.9rem">' + esc(mCOP(st.pending)) + '</strong>' +
          '</div>'
        );
      }).join('');

      container.innerHTML =
        '<div class="view-sticky-header">' +
          '<h2 class="section-title-upper" style="margin:0">Estado Financiero de Reembolsos</h2>' +
        '</div>' +
        '<div class="kpi-grid" style="margin-bottom:1rem">' +
          '<div class="kpi-card"><p class="kpi-label">Total por recuperar</p><p class="kpi-value tabular" style="color:var(--amber)">' + esc(mCOP(totalPendingAll)) + '</p></div>' +
          '<div class="kpi-card"><p class="kpi-label">Total reembolsado</p><p class="kpi-value tabular text-emerald">' + esc(mCOP(totalPaidAll)) + '</p></div>' +
          '<div class="kpi-card"><p class="kpi-label">Total cubierto (gastos)</p><p class="kpi-value tabular" style="color:var(--text-strong)">' + esc(mCOP(totalSpentAll)) + '</p></div>' +
          '<div class="kpi-card"><p class="kpi-label">Cuentas (Activas / Saldadas)</p><p class="kpi-value tabular" style="color:var(--text-strong)">' + pendingCount + ' / ' + settledCount + '</p></div>' +
        '</div>' +
        '<section class="card" style="margin-bottom:1rem">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem">' +
            '<span style="font-size:0.85rem;font-weight:600;color:var(--text-strong)">Recuperación global</span>' +
            '<span class="tabular text-emerald" style="font-size:0.85rem;font-weight:700">' + recoveryPct + '%</span>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + recoveryPct + '%;background:#10b981"></div></div>' +
        '</section>' +
        '<section class="card">' +
          '<h3 class="section-title">Cuentas con saldo por cobrar</h3>' +
          (pendingListHtml
            ? '<div class="config-list">' + pendingListHtml + '</div>'
            : '<p class="text-dim" style="text-align:center;padding:1.25rem 0;margin:0;font-size:0.85rem">No tienes saldos pendientes por cobrar.</p>') +
        '</section>';
    }

    var newBtn = document.getElementById('btn-new-reemb');
    if (newBtn) newBtn.addEventListener('click', function () { window.AppActions.openNewReimbursement(); });

    container.querySelectorAll('[data-reemb-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.setReembFilter(btn.getAttribute('data-reemb-filter'));
      });
    });

    container.querySelectorAll('.btn-reemb-add-exp').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.openReimbursementExpense(btn.getAttribute('data-reemb-id'));
      });
    });

    container.querySelectorAll('.btn-reemb-add-pay').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.openReimbursementPayment(btn.getAttribute('data-reemb-id'));
      });
    });

    container.querySelectorAll('[data-ask-del-reemb]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.askDeleteReimbursement(btn.getAttribute('data-ask-del-reemb'));
      });
    });
    container.querySelectorAll('[data-cancel-del-reemb]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.askDeleteReimbursement(null);
      });
    });
    container.querySelectorAll('[data-confirm-del-reemb]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.deleteReimbursement(btn.getAttribute('data-confirm-del-reemb'));
      });
    });
    container.querySelectorAll('.btn-del-reemb-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.deleteReimbursementItem(btn.getAttribute('data-reemb-item-id'));
      });
    });
    var csvBtn = document.getElementById('btn-export-reemb-csv');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        downloadReimbCsv(sortedItems, reembById, fmt.getBaseCurrency());
      });
    }
  }

  window.renderReembolsosView = renderReembolsosView;
})();
