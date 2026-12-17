(function () {
  function openAccountsModal(opts) {
    var root = document.getElementById('modales-root');
    if (!root) return;

    var invFundsList = window.sortAlpha((opts.investmentAccounts || []).slice(), function (a) { return a.name; });

    var state = {
      tab: 'cuentas',
      draftAccounts: (opts.accounts || []).map(function (a) { return Object.assign({}, a); }),
      draftCategories: (opts.categories || []).map(function (c) {
        var copy = Object.assign({}, c);
        if (copy.type === 'Egreso' && Number(copy.autoInvPct) > 0 && !copy.autoInvStartDate) {
          copy.autoInvStartDate = window.AppFormat.getTodayISO();
        }
        return copy;
      }),
      newAccName: '',
      newAccKind: 'liquidez',
      newAccIcon: 'auto',
      newAccBalance: '',
      newAccLimit: '2400000',
      newAccMonths: '24',
      newAccInstallment: '',
      newAccDueDay: '15',
      newAccStartMonth: window.AppFormat.getCurrentMonthKey(),
      newAccPaidInstallments: '',
      newAccPaidCapital: '',
      newAccPaidInterest: '',
      catFilter: 'Egreso',
      newCatName: '',
      confirmReset: false,
      editingAccIdx: null,
      showAddAccount: false,
      showAddCat: false,
      newCatLimit: '',
      pendingDelete: null, // { kind: 'account' | 'category', key, label }
    };

    function render() {
      var prevScrollEl = root.querySelector('.modal-body-scroll');
      var prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;
      var esc = window.escapeHTML;
      var bodyHtml = '';

      if (state.tab === 'cuentas') {
        var iconOptions = [
          { value: 'auto', label: 'Icono: Automático' },
          { value: 'banco', label: 'Banco / Cuenta' },
          { value: 'billetera', label: 'Billetera digital' },
          { value: 'efectivo', label: 'Efectivo' },
          { value: 'debito', label: 'Tarjeta de Débito' },
          { value: 'credito', label: 'Tarjeta de Crédito' },
          { value: 'prestamo', label: 'Crédito Bancario (Cuotas)' },
        ];
        var renderIconSelect = function (cls, attr, selectedVal) {
          return '<select class="select ' + cls + '" ' + attr + ' style="padding:0.3rem 0.5rem;font-size:0.75rem">' +
            iconOptions.map(function (op) {
              return '<option value="' + op.value + '" ' + ((selectedVal || 'auto') === op.value ? 'selected' : '') + '>' + op.label + '</option>';
            }).join('') +
          '</select>';
        };

        var renderMonthSelect = function (cls, attr, selectedVal, styleStr) {
          var baseKey = window.AppFormat.getCurrentMonthKey();
          var baseParts = baseKey.split('-').map(Number);
          var monthsList = [];
          for (var offset = -3; offset <= 24; offset++) {
            var d = new Date(baseParts[0], baseParts[1] - 1 + offset, 1);
            var mk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
            monthsList.push(mk);
          }
          if (selectedVal && monthsList.indexOf(selectedVal) === -1) {
            monthsList.unshift(selectedVal);
          }
          return '<select class="select ' + cls + '" ' + attr + (styleStr ? ' style="' + styleStr + '"' : '') + '>' +
            monthsList.map(function (mk) {
              return '<option value="' + mk + '"' + (selectedVal === mk ? ' selected' : '') + '>' + esc(window.AppFormat.formatMonthLabel(mk)) + '</option>';
            }).join('') +
          '</select>';
        };

        var accItems = state.draftAccounts.map(function (acc, idx) {
          var limitInput = acc.kind === 'deuda'
            ? '<div style="display:flex;align-items:center;gap:0.4rem"><span class="text-muted" style="font-size:0.78rem">Cupo TC:</span><input type="text" inputmode="numeric" class="input acc-limit-inp" data-acc-idx="' + idx + '" value="' + (acc.creditLimit != null ? acc.creditLimit : 2400000) + '" style="padding:0.3rem 0.5rem;font-size:0.8rem;width:7.5rem" /></div>'
            : (acc.kind === 'credito'
              ? '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem">' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Meses:<input type="text" inputmode="numeric" class="input acc-months-inp" data-acc-idx="' + idx + '" value="' + (acc.totalMonths || 12) + '" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:3.8rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Cuotas pagas:<input type="text" inputmode="numeric" class="input acc-paid-inst-inp" data-acc-idx="' + idx + '" value="' + (acc.initialPaidInstallments || 0) + '" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:3.5rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Cuota:<input type="text" inputmode="decimal" class="input acc-inst-inp" data-acc-idx="' + idx + '" value="' + (acc.monthlyInstallment || 0) + '" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:6.5rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Cap. pagado:<input type="text" inputmode="decimal" class="input acc-paid-cap-inp" data-acc-idx="' + idx + '" value="' + (acc.initialPaidCapital || 0) + '" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:6rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Int. pagado:<input type="text" inputmode="decimal" class="input acc-paid-int-inp" data-acc-idx="' + idx + '" value="' + (acc.initialPaidInterest || 0) + '" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:6rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Día límite:<input type="text" inputmode="numeric" class="input acc-due-inp" data-acc-idx="' + idx + '" value="' + (acc.dueDay || '') + '" placeholder="15" style="padding:0.3rem 0.45rem;font-size:0.8rem;width:3.5rem" /></label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.78rem;color:var(--text-muted)">Cobrar desde:' + renderMonthSelect('acc-start-month-inp', 'data-acc-idx="' + idx + '"', acc.startMonth || window.AppFormat.getCurrentMonthKey(), 'padding:0.25rem 0.45rem;font-size:0.78rem;width:auto') + '</label>' +
                  '<label style="display:flex;align-items:center;gap:0.3rem;font-size:0.8rem;color:#fda4af;cursor:pointer"><input type="checkbox" class="acc-mora-chk" data-acc-idx="' + idx + '" ' + (acc.inMora ? 'checked' : '') + ' /> En mora</label>' +
                '</div>'
              : '');
          var kindBadgeCls = acc.kind === 'deuda' ? 'badge-rose' : (acc.kind === 'credito' ? 'badge-violet' : 'badge-sky');
          var kindBadgeLbl = acc.kind === 'deuda' ? 'Deuda / TC' : (acc.kind === 'credito' ? 'Crédito' : 'Liquidez');
          var deleteBtn = state.draftAccounts.length > 1
            ? '<button type="button" class="icon-delete-btn ask-del-acc" data-acc-idx="' + idx + '" title="Eliminar cuenta"><i class="fa-regular fa-trash-can"></i></button>'
            : '';

          var isEditingAcc = state.editingAccIdx === idx;
          var detailsHtml = isEditingAcc
            ? '<div style="margin-top:0.6rem;padding-top:0.6rem;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:0.55rem">' +
                '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem">' +
                  '<div style="width:10.5rem">' + renderIconSelect('acc-icon-sel', 'data-acc-idx="' + idx + '"', acc.icon || 'auto') + '</div>' +
                  '<div style="display:flex;align-items:center;gap:0.4rem">' +
                    '<span class="text-muted" style="font-size:0.75rem">Saldo inicial:</span>' +
                    '<input type="text" inputmode="decimal" class="input acc-bal-inp" data-acc-idx="' + idx + '" value="' + (acc.initialBalance || 0) + '" style="padding:0.3rem 0.5rem;font-size:0.8rem;width:7.5rem;text-align:right" />' +
                  '</div>' +
                '</div>' +
                (limitInput ? '<div>' + limitInput + '</div>' : '') +
              '</div>'
            : '';

          return (
            '<div class="config-item" style="flex-direction:column;align-items:stretch">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
                '<div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap">' +
                  '<strong style="font-size:0.88rem;color:var(--text-strong)">' + esc(acc.name) + '</strong>' +
                  '<span class="badge ' + kindBadgeCls + '">' + kindBadgeLbl + '</span>' +
                '</div>' +
                '<div style="display:flex;align-items:center;gap:0.4rem">' +
                  '<button type="button" class="btn btn-secondary toggle-edit-acc" data-acc-idx="' + idx + '" style="padding:0.28rem 0.6rem;font-size:0.76rem">' +
                    '<i class="fa-regular ' + (isEditingAcc ? 'fa-eye-slash' : 'fa-pen-to-square') + '"></i> ' + (isEditingAcc ? 'Ocultar' : 'Editar') +
                  '</button>' +
                  deleteBtn +
                '</div>' +
              '</div>' +
              detailsHtml +
            '</div>'
          );
        }).join('');

        var delAccBanner = (state.pendingDelete && state.pendingDelete.kind === 'account')
          ? '<div class="alert-banner alert-rose" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
              '<span>¿Eliminar cuenta <strong>' + esc(state.pendingDelete.label) + '</strong>?</span>' +
              '<div style="display:flex;gap:0.4rem">' +
                '<button type="button" class="btn btn-secondary" id="cfg-cancel-del" style="padding:0.25rem 0.6rem;font-size:0.72rem">Cancelar</button>' +
                '<button type="button" class="btn btn-primary" id="cfg-confirm-del" style="background:#e11d48;padding:0.25rem 0.6rem;font-size:0.72rem">Sí, eliminar</button>' +
              '</div>' +
            '</div>'
          : '';

        bodyHtml =
          '<div class="config-list">' + accItems + '</div>' +
          delAccBanner +
          '<div class="config-box">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
              '<span class="field-label" style="margin:0;color:var(--text-strong)"><i class="fa-solid fa-plus text-emerald" style="margin-right:0.35rem"></i>Agregar nueva cuenta</span>' +
              '<button type="button" id="cfg-toggle-add-acc" class="link-btn">' + (state.showAddAccount ? 'Ocultar' : '+ Agregar') + '</button>' +
            '</div>' +
            (state.showAddAccount
              ? '<div style="margin-top:0.65rem">' +
                  '<div class="form-grid-2" style="margin-bottom:0.5rem">' +
                    '<input type="text" id="new-acc-name" class="input" placeholder="Nombre (ej. Bancolombia, Daviplata)" value="' + esc(state.newAccName) + '" />' +
                    '<select id="new-acc-kind" class="select">' +
                      '<option value="liquidez" ' + (state.newAccKind === 'liquidez' ? 'selected' : '') + '>Liquidez (Débito/Efectivo)</option>' +
                      '<option value="deuda" ' + (state.newAccKind === 'deuda' ? 'selected' : '') + '>Deuda (Tarjeta de Crédito)</option>' +
                      '<option value="credito" ' + (state.newAccKind === 'credito' ? 'selected' : '') + '>Crédito Bancario (Cuotas)</option>' +
                    '</select>' +
                  '</div>' +
                  '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">' +
                    '<select id="new-acc-icon" class="select" style="flex:1;min-width:9rem">' +
                      iconOptions.map(function (op) {
                        return '<option value="' + op.value + '" ' + (state.newAccIcon === op.value ? 'selected' : '') + '>' + op.label + '</option>';
                      }).join('') +
                    '</select>' +
                    (state.newAccKind === 'credito'
                      ? '<div class="form-grid-2" style="width:100%;gap:0.5rem">' +
                          '<div><label class="field-label" style="font-size:0.75rem">Capital pendiente actual (' + esc(window.AppFormat.getBaseCurrency()) + ')</label><input type="text" id="new-acc-bal" class="input" inputmode="decimal" placeholder="Ej. 9000000" value="' + esc(state.newAccBalance) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Cuota mensual (' + esc(window.AppFormat.getBaseCurrency()) + ')</label><input type="text" id="new-acc-installment" class="input" inputmode="decimal" placeholder="Ej. 250637" value="' + esc(state.newAccInstallment) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Cuotas totales (meses)</label><input type="text" id="new-acc-months" class="input" inputmode="numeric" placeholder="Ej. 60" value="' + esc(state.newAccMonths) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Cuotas ya pagadas</label><input type="text" id="new-acc-paid-inst" class="input" inputmode="numeric" placeholder="Ej. 0" value="' + esc(state.newAccPaidInstallments) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Capital pagado antes</label><input type="text" id="new-acc-paid-cap" class="input" inputmode="decimal" placeholder="0" value="' + esc(state.newAccPaidCapital) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Intereses pagados antes</label><input type="text" id="new-acc-paid-int" class="input" inputmode="decimal" placeholder="0" value="' + esc(state.newAccPaidInterest) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Día límite de pago (1-31)</label><input type="text" id="new-acc-due-day" class="input" inputmode="numeric" placeholder="15" value="' + esc(state.newAccDueDay) + '" /></div>' +
                          '<div><label class="field-label" style="font-size:0.75rem">Cobrar / alertar desde (mes)</label>' + renderMonthSelect('', 'id="new-acc-start-month"', state.newAccStartMonth, '') + '</div>' +
                        '</div>'
                      : '<input type="text" id="new-acc-bal" class="input" inputmode="decimal" placeholder="Saldo inicial ' + esc(window.AppFormat.getBaseCurrency()) + '" value="' + esc(state.newAccBalance) + '" style="flex:1;min-width:8rem" />' +
                        (state.newAccKind === 'deuda'
                          ? '<input type="text" id="new-acc-limit" class="input" inputmode="numeric" placeholder="Cupo TC" value="' + esc(state.newAccLimit) + '" style="flex:1;min-width:8rem" />'
                          : '')) +
                    '<button type="button" id="btn-add-acc" class="btn btn-primary" style="width:100%"><i class="fa-solid fa-plus"></i> Guardar cuenta</button>' +
                  '</div>' +
                '</div>'
              : '') +
          '</div>';
      } else {
        var filteredCats = state.draftCategories.filter(function (c) { return c.type === state.catFilter; });
        var catItems = filteredCats.map(function (c) {
          var isProtectedDefaultInv = c.type === 'Egreso' && (c.name === 'Inversión de Activos' || c.id === 'cat-e7' || c.id === 'egr-7');
          var showLimitInput = c.type === 'Egreso' && !c.isArq && !isProtectedDefaultInv;
          var curLimit = Number(c.monthlyLimit) > 0 ? String(Math.round(Number(c.monthlyLimit))) : '';
          var curInvPct = Number(c.autoInvPct) > 0 ? String(Number(c.autoInvPct)) : '';
          var curInvFund = c.autoInvFund || (invFundsList[0] ? invFundsList[0].name : '');
          var curInvStart = c.autoInvStartDate || window.AppFormat.getTodayISO();
          var invFundOpts = invFundsList.map(function (ia) {
            return '<option value="' + esc(ia.name) + '" ' + (curInvFund === ia.name ? 'selected' : '') + '>' + esc(ia.name) + '</option>';
          }).join('');
          return (
            '<div class="config-item" style="gap:0.45rem;flex-wrap:wrap">' +
              '<div style="font-size:0.85rem;color:var(--text-strong);flex:1;min-width:8rem">' + esc(c.name) +
                (c.isArq ? ' <span class="badge badge-violet">Inversión</span>' : '') +
                (isProtectedDefaultInv ? ' <span class="badge badge-sky">Por defecto</span>' : '') +
                (Number(c.autoInvPct) > 0 && c.autoInvFund ? ' <span class="badge badge-emerald" style="font-size:0.65rem">' + Number(c.autoInvPct) + '% &rarr; ' + esc(c.autoInvFund) + '</span>' : '') +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap">' +
                (showLimitInput
                  ? '<input type="text" inputmode="numeric" class="input cat-limit-input" data-cat-limit-id="' + esc(c.id) + '" placeholder="Tope mes" title="Tope mensual sugerido (opcional)" value="' + esc(curLimit) + '" style="width:6rem;padding:0.25rem 0.4rem;font-size:0.74rem;text-align:right" />' +
                    (invFundsList.length > 0
                      ? '<input type="text" inputmode="decimal" class="input cat-invpct-input" data-cat-invpct-id="' + esc(c.id) + '" placeholder="% Inv" title="Porcentaje de respaldo a inversión (ej. 150)" value="' + esc(curInvPct) + '" style="width:4.1rem;padding:0.25rem 0.35rem;font-size:0.74rem;text-align:right" />' +
                        '<select class="select cat-invfund-select" data-cat-invfund-id="' + esc(c.id) + '" title="Fondo de inversión para respaldo" style="width:auto;max-width:6.8rem;padding:0.24rem 0.35rem;font-size:0.72rem">' + invFundOpts + '</select>' +
                        (Number(c.autoInvPct) > 0
                          ? '<input type="date" class="input cat-invstart-input" data-cat-invstart-id="' + esc(c.id) + '" title="Aplicar regla desde esta fecha" value="' + esc(curInvStart) + '" style="width:7.6rem;padding:0.22rem 0.35rem;font-size:0.7rem" />'
                          : '')
                      : '')
                  : '') +
                (isProtectedDefaultInv
                  ? '<span class="text-dim" title="Concepto por defecto (no eliminable)" style="padding:0.25rem 0.45rem;font-size:0.8rem"><i class="fa-solid fa-lock"></i></span>'
                  : '<button type="button" class="icon-delete-btn ask-del-cat" data-cat-id="' + esc(c.id) + '" data-cat-name="' + esc(c.name) + '" title="Eliminar concepto"><i class="fa-regular fa-trash-can"></i></button>') +
              '</div>' +
            '</div>'
          );
        }).join('');

        var delCatBanner = (state.pendingDelete && state.pendingDelete.kind === 'category')
          ? '<div class="alert-banner alert-rose" style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
              '<span>¿Eliminar concepto <strong>' + esc(state.pendingDelete.label) + '</strong>?</span>' +
              '<div style="display:flex;gap:0.4rem">' +
                '<button type="button" class="btn btn-secondary" id="cfg-cancel-del" style="padding:0.25rem 0.6rem;font-size:0.72rem">Cancelar</button>' +
                '<button type="button" class="btn btn-primary" id="cfg-confirm-del" style="background:#e11d48;padding:0.25rem 0.6rem;font-size:0.72rem">Sí, eliminar</button>' +
              '</div>' +
            '</div>'
          : '';

        bodyHtml =
          '<div class="config-list">' + (catItems || '<p class="text-dim" style="text-align:center;font-size:0.8rem">Sin conceptos en este tipo.</p>') + '</div>' +
          delCatBanner +
          '<div class="config-box">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">' +
              '<span class="field-label" style="margin:0;color:var(--text-strong)"><i class="fa-solid fa-plus text-emerald" style="margin-right:0.35rem"></i>Nuevo concepto de ' + esc(state.catFilter) + '</span>' +
              '<button type="button" id="cfg-toggle-add-cat" class="link-btn">' + (state.showAddCat ? 'Ocultar' : '+ Agregar') + '</button>' +
            '</div>' +
            (state.showAddCat
              ? '<div style="margin-top:0.65rem">' +
                  '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">' +
                    '<input type="text" id="new-cat-name" class="input" placeholder="Nombre del concepto..." value="' + esc(state.newCatName) + '" style="flex:1;min-width:9rem" />' +
                    (state.catFilter === 'Egreso'
                      ? '<input type="text" inputmode="numeric" id="new-cat-limit" class="input" placeholder="Tope mes (opc.)" value="' + esc(state.newCatLimit) + '" style="width:7.5rem" />'
                      : '') +
                    '<button type="button" id="btn-add-cat" class="btn btn-primary"><i class="fa-solid fa-plus"></i> Agregar</button>' +
                  '</div>' +
                '</div>'
              : '') +
          '</div>';
      }

      var catSubTabsHtml = state.tab === 'conceptos'
        ? '<div class="segmented-tabs" style="margin-top:0.6rem;margin-bottom:0">' +
            '<button type="button" class="seg-btn ' + (state.catFilter === 'Egreso' ? 'active-rose' : '') + '" data-cat-type="Egreso">Egresos</button>' +
            '<button type="button" class="seg-btn ' + (state.catFilter === 'Ingreso' ? 'active-emerald' : '') + '" data-cat-type="Ingreso">Ingresos</button>' +
            '<button type="button" class="seg-btn ' + (state.catFilter === 'Traspaso' ? 'active-sky' : '') + '" data-cat-type="Traspaso">Traspasos</button>' +
          '</div>'
        : '';

      root.innerHTML =
        '<div class="modal-backdrop">' +
          '<div class="modal-box modal-flex">' +
            '<div class="modal-top-fixed">' +
              '<div class="modal-header">' +
                '<div><h2 class="modal-title">Cuentas y Conceptos (' + esc(window.AppFormat.getBaseCurrency()) + ')</h2><p class="modal-subtitle">Administra tus cuentas, saldos iniciales y conceptos vinculados a Google Sheets.</p></div>' +
                '<button type="button" class="modal-close" id="cfg-close"><i class="fa-solid fa-xmark"></i></button>' +
              '</div>' +
              '<div class="segmented-tabs cols-2">' +
                '<button type="button" class="seg-btn ' + (state.tab === 'cuentas' ? 'active-indigo' : '') + '" data-cfg-tab="cuentas">Cuentas (' + state.draftAccounts.length + ')</button>' +
                '<button type="button" class="seg-btn ' + (state.tab === 'conceptos' ? 'active-indigo' : '') + '" data-cfg-tab="conceptos">Conceptos (' + state.draftCategories.length + ')</button>' +
              '</div>' +
              catSubTabsHtml +
            '</div>' +
            '<form id="cfg-form" style="display:flex;flex-direction:column;flex:1;min-height:0">' +
              '<div class="modal-body-scroll">' +
                bodyHtml +
              '</div>' +
              '<div class="modal-bottom-fixed">' +
                '<button type="button" class="btn btn-secondary" id="cfg-cancel">Cancelar</button>' +
                '<button type="submit" class="btn btn-primary">Guardar cambios</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>';

      var closeFn = function () { root.innerHTML = ''; };
      document.getElementById('cfg-close').addEventListener('click', closeFn);
      document.getElementById('cfg-cancel').addEventListener('click', closeFn);

      root.querySelectorAll('[data-cfg-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.tab = btn.getAttribute('data-cfg-tab');
          state.pendingDelete = null;
          render();
        });
      });

      // Accounts bindings
      root.querySelectorAll('.acc-bal-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].initialBalance = Number(e.target.value.replace(',', '.').replace(/[^0-9.-]/g, '')) || 0;
        });
      });
      root.querySelectorAll('.acc-limit-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].creditLimit = Number(e.target.value.replace(/[^0-9]/g, '')) || 0;
        });
      });
      root.querySelectorAll('.acc-months-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].totalMonths = Math.max(1, Number(e.target.value.replace(/[^0-9]/g, '')) || 1);
        });
      });
      root.querySelectorAll('.acc-paid-inst-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].initialPaidInstallments = Math.max(0, Number(e.target.value.replace(/[^0-9]/g, '')) || 0);
        });
      });
      root.querySelectorAll('.acc-paid-cap-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].initialPaidCapital = Number(e.target.value.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
        });
      });
      root.querySelectorAll('.acc-paid-int-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].initialPaidInterest = Number(e.target.value.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
        });
      });
      root.querySelectorAll('.acc-inst-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].monthlyInstallment = Number(e.target.value.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
        });
      });
      root.querySelectorAll('.acc-due-inp').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          var day = Number(e.target.value.replace(/[^0-9]/g, '')) || 0;
          state.draftAccounts[idx].dueDay = day > 31 ? 31 : day;
        });
      });
      root.querySelectorAll('.acc-start-month-inp').forEach(function (inp) {
        inp.addEventListener('change', function (e) {
          var idx = Number(inp.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].startMonth = e.target.value || '';
        });
      });
      root.querySelectorAll('.acc-mora-chk').forEach(function (chk) {
        chk.addEventListener('change', function (e) {
          var idx = Number(chk.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].inMora = e.target.checked;
        });
      });
      root.querySelectorAll('.acc-icon-sel').forEach(function (sel) {
        sel.addEventListener('change', function (e) {
          var idx = Number(sel.getAttribute('data-acc-idx'));
          state.draftAccounts[idx].icon = e.target.value;
        });
      });
      root.querySelectorAll('.toggle-edit-acc').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-acc-idx'));
          state.editingAccIdx = state.editingAccIdx === idx ? null : idx;
          render();
        });
      });
      root.querySelectorAll('.ask-del-acc').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-acc-idx'));
          state.pendingDelete = { kind: 'account', key: idx, label: state.draftAccounts[idx].name };
          render();
        });
      });

      var toggleAddAccBtn = document.getElementById('cfg-toggle-add-acc');
      if (toggleAddAccBtn) {
        toggleAddAccBtn.addEventListener('click', function () {
          state.showAddAccount = !state.showAddAccount;
          render();
        });
      }

      var toggleAddCatBtn = document.getElementById('cfg-toggle-add-cat');
      if (toggleAddCatBtn) {
        toggleAddCatBtn.addEventListener('click', function () {
          state.showAddCat = !state.showAddCat;
          render();
        });
      }

      var newAccName = document.getElementById('new-acc-name');
      if (newAccName) newAccName.addEventListener('input', function (e) { state.newAccName = e.target.value; });
      var newAccKind = document.getElementById('new-acc-kind');
      if (newAccKind) newAccKind.addEventListener('change', function (e) { state.newAccKind = e.target.value; render(); });
      var newAccIcon = document.getElementById('new-acc-icon');
      if (newAccIcon) newAccIcon.addEventListener('change', function (e) { state.newAccIcon = e.target.value; });
      var newAccBal = document.getElementById('new-acc-bal');
      if (newAccBal) newAccBal.addEventListener('input', function (e) { state.newAccBalance = e.target.value; });
      var newAccLim = document.getElementById('new-acc-limit');
      if (newAccLim) newAccLim.addEventListener('input', function (e) { state.newAccLimit = e.target.value; });
      var newAccMonths = document.getElementById('new-acc-months');
      if (newAccMonths) newAccMonths.addEventListener('input', function (e) { state.newAccMonths = e.target.value; });
      var newAccInst = document.getElementById('new-acc-installment');
      if (newAccInst) newAccInst.addEventListener('input', function (e) { state.newAccInstallment = e.target.value; });
      var newAccDue = document.getElementById('new-acc-due-day');
      if (newAccDue) newAccDue.addEventListener('input', function (e) { state.newAccDueDay = e.target.value; });
      var newAccStartM = document.getElementById('new-acc-start-month');
      if (newAccStartM) newAccStartM.addEventListener('change', function (e) { state.newAccStartMonth = e.target.value; });
      var newAccPaidInst = document.getElementById('new-acc-paid-inst');
      if (newAccPaidInst) newAccPaidInst.addEventListener('input', function (e) { state.newAccPaidInstallments = e.target.value; });
      var newAccPaidCap = document.getElementById('new-acc-paid-cap');
      if (newAccPaidCap) newAccPaidCap.addEventListener('input', function (e) { state.newAccPaidCapital = e.target.value; });
      var newAccPaidInt = document.getElementById('new-acc-paid-int');
      if (newAccPaidInt) newAccPaidInt.addEventListener('input', function (e) { state.newAccPaidInterest = e.target.value; });
      var addAccBtn = document.getElementById('btn-add-acc');
      if (addAccBtn) {
        addAccBtn.addEventListener('click', function () {
          var trimmed = state.newAccName.trim();
          if (!trimmed) return;
          if (state.draftAccounts.some(function (a) { return a.name.toLowerCase() === trimmed.toLowerCase(); })) return;
          var item = {
            name: trimmed,
            kind: state.newAccKind,
            icon: state.newAccIcon || 'auto',
            initialBalance: Number(state.newAccBalance.replace(',', '.').replace(/[^0-9.-]/g, '')) || 0,
          };
          if (state.newAccKind === 'deuda') item.creditLimit = Number(state.newAccLimit.replace(/[^0-9]/g, '')) || 2400000;
          if (state.newAccKind === 'credito') {
            item.totalMonths = Math.max(1, Number(state.newAccMonths.replace(/[^0-9]/g, '')) || 12);
            item.monthlyInstallment = Number(state.newAccInstallment.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
            item.initialPaidInstallments = Math.max(0, Number(state.newAccPaidInstallments.replace(/[^0-9]/g, '')) || 0);
            item.initialPaidCapital = Number(state.newAccPaidCapital.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
            item.initialPaidInterest = Number(state.newAccPaidInterest.replace(',', '.').replace(/[^0-9.]/g, '')) || 0;
            var d = Number(state.newAccDueDay.replace(/[^0-9]/g, '')) || 0;
            item.dueDay = d > 31 ? 31 : d;
            item.startMonth = state.newAccStartMonth || window.AppFormat.getCurrentMonthKey();
            item.inMora = false;
          }
          state.draftAccounts.push(item);
          state.newAccName = '';
          state.newAccIcon = 'auto';
          state.newAccBalance = '';
          state.newAccInstallment = '';
          state.newAccPaidInstallments = '';
          state.newAccPaidCapital = '';
          state.newAccPaidInterest = '';
          state.showAddAccount = false;
          render();
        });
      }

      // Categories bindings
      root.querySelectorAll('[data-cat-type]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.catFilter = btn.getAttribute('data-cat-type');
          state.pendingDelete = null;
          render();
        });
      });
      root.querySelectorAll('.cat-limit-input').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var cid = inp.getAttribute('data-cat-limit-id');
          var val = Number(String(e.target.value || '').replace(/[^0-9]/g, '')) || 0;
          state.draftCategories = state.draftCategories.map(function (c) {
            if (c.id !== cid) return c;
            var next = Object.assign({}, c);
            if (val > 0) next.monthlyLimit = val;
            else delete next.monthlyLimit;
            return next;
          });
        });
      });

      root.querySelectorAll('.cat-invpct-input').forEach(function (inp) {
        inp.addEventListener('input', function (e) {
          var cid = inp.getAttribute('data-cat-invpct-id');
          var val = window.AppFormat.parseDecimalInput(e.target.value);
          state.draftCategories = state.draftCategories.map(function (c) {
            if (c.id !== cid) return c;
            var next = Object.assign({}, c);
            if (val > 0) {
              next.autoInvPct = val;
              if (!next.autoInvFund && invFundsList[0]) next.autoInvFund = invFundsList[0].name;
              if (!next.autoInvStartDate) next.autoInvStartDate = window.AppFormat.getTodayISO();
            } else {
              delete next.autoInvPct;
            }
            return next;
          });
        });
      });

      root.querySelectorAll('.cat-invfund-select').forEach(function (sel) {
        sel.addEventListener('change', function (e) {
          var cid = sel.getAttribute('data-cat-invfund-id');
          var fname = e.target.value;
          state.draftCategories = state.draftCategories.map(function (c) {
            if (c.id !== cid) return c;
            return Object.assign({}, c, { autoInvFund: fname });
          });
        });
      });

      root.querySelectorAll('.cat-invstart-input').forEach(function (inp) {
        inp.addEventListener('change', function (e) {
          var cid = inp.getAttribute('data-cat-invstart-id');
          var dval = String(e.target.value || '').trim();
          state.draftCategories = state.draftCategories.map(function (c) {
            if (c.id !== cid) return c;
            return Object.assign({}, c, { autoInvStartDate: dval || window.AppFormat.getTodayISO() });
          });
        });
      });

      var newCatLimitEl = document.getElementById('new-cat-limit');
      if (newCatLimitEl) {
        newCatLimitEl.addEventListener('input', function (e) { state.newCatLimit = e.target.value; });
      }

      root.querySelectorAll('.ask-del-cat').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.pendingDelete = {
            kind: 'category',
            key: btn.getAttribute('data-cat-id'),
            label: btn.getAttribute('data-cat-name'),
          };
          render();
        });
      });
      var newCatName = document.getElementById('new-cat-name');
      if (newCatName) newCatName.addEventListener('input', function (e) { state.newCatName = e.target.value; });
      var addCatBtn = document.getElementById('btn-add-cat');
      if (addCatBtn) {
        addCatBtn.addEventListener('click', function () {
          var trimmed = state.newCatName.trim();
          if (!trimmed) return;
          var exists = state.draftCategories.some(function (c) {
            return c.type === state.catFilter && c.name.toLowerCase() === trimmed.toLowerCase();
          });
          if (exists) return;
          var newLimitVal = state.catFilter === 'Egreso'
            ? (Number(String(state.newCatLimit || '').replace(/[^0-9]/g, '')) || 0)
            : 0;
          var createdCat = {
            id: 'cat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            name: trimmed,
            type: state.catFilter,
            isArq: false,
          };
          if (newLimitVal > 0) createdCat.monthlyLimit = newLimitVal;
          state.draftCategories.push(createdCat);
          state.newCatName = '';
          state.newCatLimit = '';
          state.showAddCat = false;
          render();
        });
      }

      // Confirm delete
      var cancelDel = document.getElementById('cfg-cancel-del');
      if (cancelDel) cancelDel.addEventListener('click', function () { state.pendingDelete = null; render(); });
      var confirmDel = document.getElementById('cfg-confirm-del');
      if (confirmDel) {
        confirmDel.addEventListener('click', function () {
          if (state.pendingDelete.kind === 'account') {
            if (state.draftAccounts.length > 1) state.draftAccounts.splice(state.pendingDelete.key, 1);
          } else {
            state.draftCategories = state.draftCategories.filter(function (c) { return c.id !== state.pendingDelete.key; });
          }
          state.pendingDelete = null;
          render();
        });
      }

      document.getElementById('cfg-form').addEventListener('submit', function (e) {
        e.preventDefault();
        opts.onSave(state.draftAccounts, state.draftCategories);
        closeFn();
      });

      var nextScrollEl = root.querySelector('.modal-body-scroll');
      if (nextScrollEl) nextScrollEl.scrollTop = prevScrollTop;
    }

    render();
  }

  window.openAccountsModal = openAccountsModal;
})();
