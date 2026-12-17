(function () {
  var ACCOUNT_ICONS = {
    banco: { icon: 'fa-solid fa-landmark', cls: 'text-sky' },
    billetera: { icon: 'fa-solid fa-mobile-screen-button', cls: 'text-fuchsia' },
    efectivo: { icon: 'fa-solid fa-wallet', cls: 'text-emerald' },
    debito: { icon: 'fa-regular fa-credit-card', cls: 'text-sky' },
    credito: { icon: 'fa-regular fa-credit-card', cls: 'text-amber' },
    prestamo: { icon: 'fa-solid fa-file-invoice-dollar', cls: 'text-violet' },
  };

  function detectAccountIconKey(acc) {
    if (acc && acc.icon && acc.icon !== 'auto' && ACCOUNT_ICONS[acc.icon]) {
      return acc.icon;
    }
    if (acc && acc.kind === 'credito') {
      return 'prestamo';
    }
    var lower = String((acc && acc.name) || '').toLowerCase();
    if ((acc && acc.kind === 'deuda') || lower.indexOf('crédito') !== -1 || lower.indexOf('credito') !== -1) {
      return 'credito';
    }
    if (lower.indexOf('nequi') !== -1 || lower.indexOf('daviplata') !== -1 || lower.indexOf('dale') !== -1 || lower.indexOf('billetera') !== -1 || lower.indexOf('movii') !== -1) {
      return 'billetera';
    }
    if (lower.indexOf('efectivo') !== -1 || lower.indexOf('caja') !== -1 || lower.indexOf('mano') !== -1) {
      return 'efectivo';
    }
    if (lower.indexOf('débito') !== -1 || lower.indexOf('debito') !== -1 || lower.indexOf('tarjeta') !== -1) {
      return 'debito';
    }
    return 'banco';
  }

  function getAccountIcon(acc) {
    return ACCOUNT_ICONS[detectAccountIconKey(acc)] || ACCOUNT_ICONS.banco;
  }

  function renderResumenView(state) {
    var container = document.getElementById('view-resumen');
    if (!container) return;

    var esc = window.escapeHTML;
    var fmt = window.AppFormat;
    var hide = Boolean(state.hideValues);
    var mCOP = function (v) { return fmt.maskCOP(v, hide); };
    var summary = state.summary;
    var data = state.data;
    var ccDebt = summary.totalDebt;
    var isSurplus = summary.ccSurplusOrDeficit >= 0;

    // 1. Cuentas
    var accountsHtml = (data.accounts || []).map(function (acc) {
      var balance = summary.endBalances[acc.name] || 0;
      if (acc.kind === 'deuda') {
        var limit = acc.creditLimit != null ? acc.creditLimit : 2400000;
        var available = limit - balance;
        var usagePct = limit > 0 ? Math.min(100, Math.max(0, Math.round((balance / limit) * 100))) : 0;
        var isPaidFull = balance <= 0;
        return (
          '<div class="account-card ' + (isPaidFull ? '' : 'debt') + '"' + (isPaidFull ? ' style="border-color:rgba(16,185,129,0.38);background:rgba(16,185,129,0.06)"' : '') + '>' +
            '<div class="account-top"><span>' + esc(acc.name) + (isPaidFull ? ' (Al día)' : ' (Deuda)') + '</span><i class="fa-regular fa-credit-card ' + (isPaidFull ? 'text-emerald' : 'text-amber') + '"></i></div>' +
            '<p class="account-balance tabular"' + (isPaidFull ? ' style="color:var(--emerald)"' : '') + '>' + esc(mCOP(Math.max(0, balance))) + '</p>' +
            '<div class="credit-meta"' + (isPaidFull ? ' style="color:var(--text-muted)"' : '') + '><span>Cupo disp: ' + esc(mCOP(available)) + '</span><span>' + usagePct + '% de ' + esc(mCOP(limit)) + '</span></div>' +
            '<div class="progress-track"><div class="progress-fill ' + (usagePct >= 85 ? 'high' : '') + '" style="width:' + usagePct + '%"></div></div>' +
          '</div>'
        );
      }
      if (acc.kind === 'credito') {
        var totalMonths = Number(acc.totalMonths) || 12;
        var paidCount = (summary.creditPaidCounts && summary.creditPaidCounts[acc.name]) || 0;
        var progressPct = totalMonths > 0 ? Math.min(100, Math.max(0, Math.round((paidCount / totalMonths) * 100))) : 0;
        var st = (summary.creditStatusByAccount && summary.creditStatusByAccount[acc.name]) || {};
        var cuota = st.cuota != null ? st.cuota : (Number(acc.monthlyInstallment) || 0);
        var pendingMonth = st.pendingInstallment != null ? st.pendingInstallment : Math.min(Math.max(0, balance), cuota);
        var capPaid = st.capitalPaid != null ? st.capitalPaid : (Number(acc.initialPaidCapital) || 0);
        var intPaid = st.interestPaid != null ? st.interestPaid : (Number(acc.initialPaidInterest) || 0);
        var totalPaidFull = st.totalPaidFull != null ? st.totalPaidFull : (capPaid + intPaid);
        var isMora = Boolean(st.isOverdue);
        var isPaidMonth = Boolean(st.isPaidThisMonth);
        var isCoveredPrepaid = Boolean(st.coveredByPrepayment);
        var notStartedYet = Boolean(st.notStartedYet);
        var dueDay = Number(acc.dueDay) || 0;
        var statusBadge = isMora
          ? '<span class="badge badge-rose">Estás en mora</span>'
          : (notStartedYet
              ? '<span class="badge badge-emerald">Al día (inicia ' + esc(fmt.formatMonthLabel(st.startMonth)) + ')</span>'
              : (isPaidMonth
                  ? '<span class="badge badge-emerald">' + (isCoveredPrepaid ? 'Cuota adelantada' : 'Cuota pagada') + '</span>'
                  : '<span class="badge badge-violet">' + (dueDay > 0 ? 'Vence día ' + dueDay : 'Pendiente') + '</span>'));
        var pendingColor = pendingMonth > 0 ? (isMora ? 'var(--rose)' : 'var(--amber)') : 'var(--emerald)';
        var crIc = getAccountIcon(acc);
        return (
          '<div class="account-card ' + (isMora ? 'debt' : '') + '">' +
            '<div class="account-top"><span><i class="' + crIc.icon + ' ' + crIc.cls + '" style="margin-right:0.4rem"></i>' + esc(acc.name) + ' (Crédito)</span>' + statusBadge + '</div>' +
            '<p class="account-balance tabular">' + esc(mCOP(Math.max(0, balance))) + '</p>' +
            '<div class="credit-meta" style="color:' + (isMora ? 'var(--rose)' : 'var(--text-muted)') + '">' +
              '<span>' + (cuota > 0 ? 'Cuota: ' + esc(mCOP(cuota)) : 'Sin cuota fija') + (dueDay > 0 ? ' · Lím: día ' + dueDay : '') + '</span>' +
              '<span>' + paidCount + ' / ' + totalMonths + ' meses</span>' +
            '</div>' +
            '<div class="progress-track"><div class="progress-fill ' + (isMora ? 'high' : '') + '" style="width:' + progressPct + '%;' + (isMora ? '' : 'background:#6366f1;') + '"></div></div>' +
            '<p class="account-sub" style="margin-top:0.35rem;color:' + pendingColor + '">Pendiente cuota: <strong class="tabular">' + esc(mCOP(pendingMonth)) + '</strong></p>' +
            '<div style="margin-top:0.45rem;padding-top:0.4rem;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;gap:0.45rem 0.85rem;font-size:0.75rem;color:var(--text-muted)">' +
              '<span>Total pagado: <strong class="tabular" style="color:var(--text-strong)">' + esc(mCOP(totalPaidFull)) + '</strong></span>' +
              '<span>Capital: <strong class="tabular text-emerald">' + esc(mCOP(capPaid)) + '</strong></span>' +
              '<span>Int/Gastos: <strong class="tabular text-amber">' + esc(mCOP(intPaid)) + '</strong></span>' +
            '</div>' +
          '</div>'
        );
      }
      var ic = getAccountIcon(acc);
      return (
        '<div class="account-card">' +
          '<div class="account-top"><span>' + esc(acc.name) + '</span><i class="' + ic.icon + ' ' + ic.cls + '"></i></div>' +
          '<p class="account-balance tabular">' + esc(mCOP(balance)) + '</p>' +
          '<p class="account-sub">Liquidez disponible</p>' +
        '</div>'
      );
    }).join('');

    // 2. Termómetro TC
    var payCcBtn = ccDebt > 0
      ? '<button type="button" id="btn-quick-pay-cc" class="btn btn-sky">Pagar TC</button>'
      : '';

    var thermometerHtml =
      '<section class="thermometer-card ' + (isSurplus ? '' : 'deficit') + '">' +
        '<div>' +
          '<h3 class="thermometer-title">' +
            '<i class="' + (isSurplus ? 'fa-regular fa-circle-check text-emerald' : 'fa-solid fa-triangle-exclamation text-rose') + '"></i>' +
            '<span>Capacidad de Pago Total — Tarjeta de Crédito</span>' +
          '</h3>' +
          '<p class="thermometer-desc">' +
            'Tienes <strong style="color:var(--text-strong)">' + esc(mCOP(summary.liquidityTotal)) + '</strong> en liquidez operativa ' +
            'frente a <strong class="text-amber">' + esc(mCOP(ccDebt)) + '</strong> de deuda en TC' +
            (summary.totalPendingCreditInstallments > 0 ? ' y <strong class="text-rose">' + esc(mCOP(summary.totalPendingCreditInstallments)) + '</strong> en cuotas de crédito pendientes del mes' : '') +
            '.' +
          '</p>' +
        '</div>' +
        '<div class="thermometer-right">' +
          '<div>' +
            '<p class="obligation-sub">' + (isSurplus ? 'Te sobraría después del pago total' : 'Te falta para cubrir el total') + '</p>' +
            '<p class="thermometer-amount tabular ' + (isSurplus ? 'text-emerald' : 'text-rose') + '">' + esc(mCOP(Math.abs(summary.ccSurplusOrDeficit))) + '</p>' +
          '</div>' +
          payCcBtn +
        '</div>' +
      '</section>';

    // 3. KPIs
    var kpisHtml =
      '<section class="kpi-grid">' +
        '<div class="kpi-card"><div class="kpi-label text-emerald"><i class="fa-solid fa-arrow-trend-up"></i> Ingresos del mes</div><p class="kpi-value tabular">' + esc(mCOP(summary.totalIncome)) + '</p></div>' +
        '<div class="kpi-card"><div class="kpi-label text-rose"><i class="fa-solid fa-arrow-trend-down"></i> Egresos de consumo</div><p class="kpi-value tabular">' + esc(mCOP(summary.totalConsumptionExpense)) + '</p></div>' +
        '<div class="kpi-card"><div class="kpi-label text-violet"><i class="fa-solid fa-right-left"></i> Enviado a Inversiones</div><p class="kpi-value tabular">' + esc(mCOP(summary.totalArqInvestment)) + '</p></div>' +
        '<div class="kpi-card"><div class="kpi-label text-muted">Flujo neto del mes</div><p class="kpi-value tabular ' + (summary.netFlow >= 0 ? 'text-emerald' : 'text-rose') + '">' + (hide ? '' : (summary.netFlow >= 0 ? '+' : '')) + esc(mCOP(summary.netFlow)) + '</p></div>' +
      '</section>';

    // 4. Obligaciones
    var obOriginAccounts = (state.data.accounts || []).filter(function (a) {
      return a.kind === 'liquidez' || a.kind === 'deuda';
    });
    var obOriginLiquid = (state.data.accounts || []).filter(function (a) {
      return a.kind === 'liquidez';
    });
    var buildObOriginOpts = function (selectedName, isPagoTc) {
      var list = isPagoTc ? obOriginLiquid : obOriginAccounts;
      var cur = selectedName || 'Tarjeta de Débito';
      return list.map(function (a) {
        return '<option value="' + esc(a.name) + '" ' + (cur === a.name ? 'selected' : '') + '>' + esc(a.name) + '</option>';
      }).join('');
    };

    var obListHtml = state.obligationStatuses.map(function (st, idx) {
      var ob = st.obligation;
      var untilSuffix = st.coveredUntil && st.coveredUntil > state.selectedMonth
        ? ' · Cubierto hasta ' + fmt.formatMonthLabel(st.coveredUntil)
        : '';
      var subText = st.isPrepaid
        ? 'Adelantado (desde ' + fmt.formatMonthLabel(st.coveredFromMonth) + ')' + untilSuffix
        : (st.isPaid
            ? 'Pagado: ' + mCOP(st.paidAmount) + untilSuffix
            : (ob.estimatedAmount > 0 ? 'Estimado: ' + mCOP(ob.estimatedAmount) : 'Pendiente este mes'));
      var isConfirmingDel = state.pendingDeleteObligationId === ob.id;
      var deleteCtrl = isConfirmingDel
        ? '<div class="inline-confirm">' +
            '<span class="text-rose" style="font-weight:500">¿Eliminar?</span>' +
            '<button type="button" class="inline-confirm-btn no" data-cancel-del-ob="' + esc(ob.id) + '">No</button>' +
            '<button type="button" class="inline-confirm-btn yes" data-confirm-del-ob="' + esc(ob.id) + '">Sí</button>' +
          '</div>'
        : '<button type="button" class="icon-delete-btn" data-ask-del-ob="' + esc(ob.id) + '" title="Eliminar obligación"><i class="fa-regular fa-trash-can"></i></button>';

      return (
        '<div class="obligation-item">' +
          '<div class="obligation-left">' +
            '<span class="dot-status ' + (st.isPaid ? 'paid' : '') + '"></span>' +
            '<div>' +
              '<p class="obligation-name">' + esc(ob.name) + '</p>' +
              '<p class="obligation-sub">' + esc(subText) + '</p>' +
              '<div style="margin-top:0.25rem;display:flex;align-items:center;gap:0.35rem">' +
                '<span style="font-size:0.7rem;color:var(--text-muted)">Origen:</span>' +
                '<select class="select ob-origin-select" data-ob-origin-id="' + esc(ob.id) + '" style="width:auto;padding:0.15rem 0.45rem;font-size:0.72rem;border-radius:0.45rem" title="Origen predeterminado al pagar">' +
                  buildObOriginOpts(ob.defaultFromAccount, ob.matchType === 'PagoTC') +
                '</select>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="obligation-actions">' +
            (st.isPaid ? '<span class="badge badge-emerald">Pagada</span>' : '') +
            '<button type="button" class="btn btn-secondary btn-ob-pay" data-ob-index="' + idx + '">' + (st.isPaid ? '+ Otro pago' : 'Registrar pago') + '</button>' +
            deleteCtrl +
          '</div>' +
        '</div>'
      );
    }).join('');

    // 5. Egresos por concepto (consumo arriba + aportes a inversión por fondo abajo)
    var limitByCat = {};
    (state.data.categories || []).forEach(function (c) {
      if (c && c.type === 'Egreso' && Number(c.monthlyLimit) > 0) {
        limitByCat[String(c.name || '').trim().toLowerCase()] = Number(c.monthlyLimit);
      }
    });
    var invFunds = summary.investmentsByFund || [];
    var maxConsumoVal = summary.expensesByCategory.length > 0 ? summary.expensesByCategory[0].amount : 0;
    var maxInvVal = invFunds.length > 0 ? invFunds[0].amount : 0;
    var maxGlobalConceptRef = Math.max(1, maxConsumoVal, maxInvVal);
    function renderConceptBarList(items, labelKey, fillClass, useLimits) {
      var maxAmt = maxGlobalConceptRef;
      return '<div class="cat-bar-list">' + items.map(function (item) {
        var catLimit = useLimits ? (limitByCat[String(item[labelKey] || '').trim().toLowerCase()] || 0) : 0;
        var hasLimit = catLimit > 0;
        var pctOfLimit = hasLimit ? Math.round((item.amount / catLimit) * 100) : 0;
        var pct = Math.max(4, Math.round((item.amount / maxAmt) * 100));
        var barColor = '';
        var limitTag = '';
        if (hasLimit) {
          if (pctOfLimit >= 100) {
            barColor = 'background:var(--rose);';
            limitTag = ' <span class="badge badge-rose" style="font-size:0.65rem;padding:0.08rem 0.4rem">' + pctOfLimit + '% (+' + esc(mCOP(item.amount - catLimit)) + ')</span>';
          } else if (pctOfLimit >= 80) {
            barColor = 'background:var(--amber);';
            limitTag = ' <span class="badge" style="font-size:0.65rem;padding:0.08rem 0.4rem;background:var(--amber-bg);color:var(--amber)">' + pctOfLimit + '% de ' + esc(mCOP(catLimit)) + '</span>';
          } else {
            barColor = 'background:var(--emerald);';
            limitTag = ' <span style="font-size:0.7rem;color:var(--text-muted)">(' + pctOfLimit + '% de ' + esc(mCOP(catLimit)) + ')</span>';
          }
        }
        return (
          '<div>' +
            '<div class="cat-bar-head">' +
              '<span style="color:var(--text-main)">' + esc(item[labelKey]) + limitTag + '</span>' +
              '<span class="tabular" style="font-weight:600;color:var(--text-strong)">' + esc(mCOP(item.amount)) + '</span>' +
            '</div>' +
            '<div class="cat-bar-track"><div class="cat-bar-fill ' + fillClass + '" style="width:' + pct + '%;' + barColor + '"></div></div>' +
          '</div>'
        );
      }).join('') + '</div>';
    }

    var hasConsumption = summary.expensesByCategory.length > 0;
    var hasInvestments = invFunds.length > 0;

    var consumptionHtml = hasConsumption
      ? renderConceptBarList(summary.expensesByCategory, 'category', '', true)
      : (hasInvestments
          ? '<p class="text-dim" style="padding:0.5rem 0;font-size:0.8125rem">Sin egresos de consumo en este mes.</p>'
          : '<p class="text-dim" style="text-align:center;padding:2rem 0;font-size:0.875rem">Sin egresos registrados en este mes.</p>');

    var investmentsHtml = hasInvestments
      ? '<div style="margin-top:1.15rem;padding-top:1rem;border-top:1px solid var(--border)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem">' +
            '<span style="font-size:0.8125rem;font-weight:600;color:var(--text-strong);display:flex;align-items:center;gap:0.45rem">' +
              'Aportes a Inversión <span class="badge badge-violet">Inversión</span>' +
            '</span>' +
            '<span class="tabular text-violet" style="font-size:0.8125rem;font-weight:600">' + esc(mCOP(summary.totalArqInvestment)) + '</span>' +
          '</div>' +
          renderConceptBarList(invFunds, 'fund', 'arq') +
        '</div>'
      : '';

    var backingList = summary.conceptBackingList || [];
    var backingHtml = backingList.length === 0
      ? ''
      : '<section class="card" style="margin-bottom:1.25rem">' +
          '<h3 class="section-title" style="display:flex;align-items:center;gap:0.45rem;margin-bottom:0.75rem">' +
            '<i class="fa-solid fa-shield-halved text-emerald"></i> Respaldo de Inversión por Concepto' +
          '</h3>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:0.65rem">' +
            backingList.map(function (b, bIdx) {
              var isOk = b.missingToFund <= 0 && b.funded > 0;
              var statusPill = b.missingToFund > 0
                ? '<span class="badge badge-rose" style="font-size:0.68rem">Faltan ' + esc(mCOP(b.missingToFund)) + '</span>'
                : (isOk
                    ? '<span class="badge badge-emerald" style="font-size:0.68rem">Cubierto · disp. ' + esc(mCOP(b.remainingBacking)) + '</span>'
                    : '<span class="badge badge-violet" style="font-size:0.68rem">Sin tope</span>');
              return (
                '<div class="config-box" style="margin:0;padding:0.65rem 0.8rem">' +
                  '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap">' +
                    '<div style="font-size:0.82rem;font-weight:600;color:var(--text-strong)">' + esc(b.category) + ' <span style="font-weight:400;color:var(--text-muted)">(' + b.pct + '% &rarr; ' + esc(b.fund) + ')</span></div>' +
                    statusPill +
                  '</div>' +
                  '<div style="margin-top:0.35rem;display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;font-size:0.74rem;color:var(--text-muted)">' +
                    '<span>Fondeado: <strong class="tabular" style="color:var(--text-strong)">' + esc(mCOP(b.funded)) + '</strong>' + (b.carryIn > 0 ? ' <span style="font-size:0.68rem">(incl. ' + esc(mCOP(b.carryIn)) + ' ant.)</span>' : '') + ' · Consumido: <strong class="tabular">' + esc(mCOP(b.consumedFromBacking)) + '</strong></span>' +
                    (b.missingToFund > 0
                      ? '<button type="button" class="btn btn-primary btn-fund-backing" data-backing-idx="' + bIdx + '" style="padding:0.25rem 0.6rem;font-size:0.72rem">' +
                          '<i class="fa-solid fa-arrow-up-right-from-square"></i> Transferir ' + esc(mCOP(b.missingToFund)) +
                        '</button>'
                      : '') +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</section>';

    var catHtml = consumptionHtml + investmentsHtml;

    var closedBadge = state.existingClose
      ? '<span class="badge badge-emerald"><i class="fa-solid fa-lock"></i> Mes cerrado</span>'
      : '';

    container.innerHTML =
      '<div class="view-sticky-header">' +
        '<div class="section-header" style="margin-bottom:0">' +
          '<h2 class="section-title-upper">Saldos al cierre de ' + esc(fmt.formatMonthLabel(state.selectedMonth)) + '</h2>' +
          closedBadge +
        '</div>' +
      '</div>' +
      '<section>' +
        '<div class="accounts-grid">' + accountsHtml + '</div>' +
      '</section>' +
      thermometerHtml +
      kpisHtml +
      backingHtml +
      '<section class="resumen-panels">' +
        '<div class="card">' +
          '<h3 class="section-title">Cuentas Pagadas / Obligaciones del Mes</h3>' +
          '<div class="obligation-list">' + obListHtml + '</div>' +
          '<form id="form-new-obligation" class="obligation-form" style="flex-wrap:wrap">' +
            '<input type="text" id="new-ob-name" class="input" placeholder="Nueva cuenta fija (ej. Internet)" />' +
            '<input type="text" id="new-ob-amount" class="input input-amount" inputmode="numeric" placeholder="Estimado ' + esc(fmt.getBaseCurrency()) + '" />' +
            '<select id="new-ob-origin" class="select" style="width:auto;min-width:9.5rem" title="Origen predeterminado">' +
              buildObOriginOpts('Tarjeta de Débito', false) +
            '</select>' +
            '<button type="submit" class="btn btn-primary">Agregar</button>' +
          '</form>' +
        '</div>' +
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.75rem">' +
            '<h3 class="section-title" style="margin:0">Egresos por Concepto</h3>' +
            '<button type="button" id="btn-open-awareness" class="link-btn" style="font-size:0.76rem;white-space:nowrap" title="Abrir tarjeta de conciencia de gastos"><i class="fa-solid fa-bullseye"></i> Vista rápida</button>' +
          '</div>' +
          catHtml +
        '</div>' +
      '</section>';

    // Bind events
    var awBtn = document.getElementById('btn-open-awareness');
    if (awBtn) {
      awBtn.addEventListener('click', function () {
        if (window.AppActions && window.AppActions.openAwarenessModal) {
          window.AppActions.openAwarenessModal();
        }
      });
    }

    container.querySelectorAll('.btn-fund-backing').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var bIdx = Number(btn.getAttribute('data-backing-idx'));
        var bItem = (summary.conceptBackingList || [])[bIdx];
        if (!bItem) return;
        window.AppActions.openMoveModal({
          type: 'Egreso',
          category: 'Inversión de Activos',
          invFund: bItem.fund,
          linkedConcept: bItem.category,
          amount: bItem.missingToFund > 0 ? bItem.missingToFund : undefined,
          description: 'Respaldo ' + bItem.pct + '%: ' + bItem.category,
        });
      });
    });

    var payBtn = document.getElementById('btn-quick-pay-cc');
    if (payBtn) {
      payBtn.addEventListener('click', function () {
        window.AppActions.openMoveModal({
          type: 'Traspaso',
          fromAccount: 'Tarjeta de Débito',
          toAccount: 'Tarjeta de Crédito',
          amount: Math.round(ccDebt),
          description: 'Pago Tarjeta de Crédito',
        });
      });
    }

    container.querySelectorAll('.btn-ob-pay').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-ob-index'));
        var st = state.obligationStatuses[idx];
        if (!st) return;
        var ob = st.obligation;
        var defOrigin = ob.defaultFromAccount || 'Tarjeta de Débito';
        if (ob.matchType === 'PagoTC') {
          window.AppActions.openMoveModal({
            type: 'Traspaso',
            fromAccount: defOrigin,
            toAccount: 'Tarjeta de Crédito',
            amount: ccDebt > 0 ? Math.round(ccDebt) : undefined,
          });
        } else {
          window.AppActions.openMoveModal({
            type: 'Egreso',
            fromAccount: defOrigin,
            category: ob.category,
            amount: st.isPaid ? undefined : (ob.estimatedAmount || undefined),
            description: ob.name,
          });
        }
      });
    });

    container.querySelectorAll('.ob-origin-select').forEach(function (sel) {
      sel.addEventListener('change', function () {
        window.AppActions.updateObligationOrigin(sel.getAttribute('data-ob-origin-id'), sel.value);
      });
    });

    var obForm = document.getElementById('form-new-obligation');
    if (obForm) {
      obForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nameEl = document.getElementById('new-ob-name');
        var amtEl = document.getElementById('new-ob-amount');
        var originEl = document.getElementById('new-ob-origin');
        window.AppActions.addObligation(nameEl.value, amtEl.value, originEl ? originEl.value : '');
      });
    }

    container.querySelectorAll('[data-ask-del-ob]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.askDeleteObligation(btn.getAttribute('data-ask-del-ob'));
      });
    });

    container.querySelectorAll('[data-cancel-del-ob]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.askDeleteObligation(null);
      });
    });

    container.querySelectorAll('[data-confirm-del-ob]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.AppActions.deleteObligation(btn.getAttribute('data-confirm-del-ob'));
      });
    });
  }

  window.renderResumenView = renderResumenView;
})();
