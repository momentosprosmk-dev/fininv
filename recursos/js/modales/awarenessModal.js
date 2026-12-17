(function () {
  var AWARENESS_ENABLED_KEY = 'fininv_awareness_modal';

  function isAwarenessEnabled() {
    try {
      return localStorage.getItem(AWARENESS_ENABLED_KEY) !== 'false';
    } catch (e) {
      return true;
    }
  }

  function setAwarenessEnabled(flag) {
    try {
      localStorage.setItem(AWARENESS_ENABLED_KEY, flag ? 'true' : 'false');
    } catch (e) { /* ignore */ }
  }

  function openAwarenessModal(opts) {
    var root = document.getElementById('modales-root');
    if (!root) return;

    var esc = window.escapeHTML;
    var fmt = window.AppFormat;
    var hide = Boolean(opts.hideValues);
    var mCOP = function (v) { return fmt.maskCOP(v, hide); };
    var summary = opts.summary || {};
    var expenses = summary.expensesByCategory || [];
    var invFunds = summary.investmentsByFund || [];
    var totalConsumo = Number(summary.totalConsumptionExpense) || 0;
    var totalInv = Number(summary.totalArqInvestment) || 0;
    var totalRuleInvHist = Number(summary.totalHistoricalRuleInvested) || 0;
    var monthLabel = fmt.formatMonthLabel(opts.month || fmt.getCurrentMonthKey());
    var enabled = isAwarenessEnabled();
    var limitByCat = {};
    (opts.categories || []).forEach(function (c) {
      if (c && c.type === 'Egreso' && Number(c.monthlyLimit) > 0) {
        limitByCat[String(c.name || '').trim().toLowerCase()] = Number(c.monthlyLimit);
      }
    });

    var maxExpVal = expenses.length > 0 && expenses[0].amount > 0 ? expenses[0].amount : 0;
    var maxInvVal = invFunds.length > 0 && invFunds[0].amount > 0 ? invFunds[0].amount : 0;
    var maxRef = Math.max(1, maxExpVal, maxInvVal);
    var expListHtml = expenses.length === 0
      ? '<p class="text-dim" style="text-align:center;padding:1.25rem 0;font-size:0.85rem">Sin egresos de consumo registrados en este mes.</p>'
      : '<div class="cat-bar-list">' + expenses.map(function (item, idx) {
          var catKey = String(item.category || '').trim().toLowerCase();
          var catLimit = limitByCat[catKey] || 0;
          var hasLimit = catLimit > 0;
          var pctOfLimit = hasLimit ? Math.round((item.amount / catLimit) * 100) : 0;
          var relPct = Math.round((item.amount / maxRef) * 100);
          var pctWidth = Math.max(4, relPct);
          var isTop = idx === 0 && maxExpVal >= maxInvVal && expenses.length > 1;
          var barColor = '';
          var limitBadge = '';
          if (hasLimit) {
            if (pctOfLimit >= 100) {
              barColor = 'background:var(--rose);';
              limitBadge = '<span class="badge badge-rose" style="font-size:0.65rem;padding:0.1rem 0.45rem">' + pctOfLimit + '% · +' + esc(mCOP(item.amount - catLimit)) + '</span>';
            } else if (pctOfLimit >= 80) {
              barColor = 'background:var(--amber);';
              limitBadge = '<span class="badge" style="font-size:0.65rem;padding:0.1rem 0.45rem;background:var(--amber-bg);color:var(--amber)">' + pctOfLimit + '% de ' + esc(mCOP(catLimit)) + '</span>';
            } else {
              barColor = 'background:var(--emerald);';
              limitBadge = '<span class="badge badge-emerald" style="font-size:0.65rem;padding:0.1rem 0.45rem">' + pctOfLimit + '% de ' + esc(mCOP(catLimit)) + '</span>';
            }
          }
          return (
            '<div>' +
              '<div class="cat-bar-head">' +
                '<span style="color:var(--text-main);display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap">' +
                  esc(item.category) +
                  (limitBadge || (isTop ? '<span class="badge badge-rose" style="font-size:0.65rem;padding:0.1rem 0.45rem">Mayor gasto</span>' : '')) +
                '</span>' +
                '<span class="tabular" style="font-weight:600;color:var(--text-strong)">' +
                  esc(mCOP(item.amount)) +
                  ' <span style="font-size:0.72rem;font-weight:500;color:var(--text-muted)">(' + relPct + '%)</span>' +
                '</span>' +
              '</div>' +
              '<div class="cat-bar-track"><div class="cat-bar-fill" style="width:' + pctWidth + '%;' + barColor + '"></div></div>' +
            '</div>'
          );
        }).join('') + '</div>';

    var backingList = summary.conceptBackingList || [];
    var backingHtml = backingList.length === 0
      ? ''
      : '<div style="margin-top:0.95rem;padding-top:0.85rem;border-top:1px solid var(--border-subtle)">' +
          '<div style="font-size:0.8rem;font-weight:600;color:var(--text-strong);margin-bottom:0.55rem;display:flex;align-items:center;gap:0.4rem">' +
            '<i class="fa-solid fa-shield-halved text-emerald"></i> Respaldo de Inversión' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:0.45rem">' +
            backingList.map(function (b, bIdx) {
              var pill = b.missingToFund > 0
                ? '<span class="badge badge-rose" style="font-size:0.65rem">Faltan ' + esc(mCOP(b.missingToFund)) + '</span>'
                : '<span class="badge badge-emerald" style="font-size:0.65rem">Disp. ' + esc(mCOP(b.remainingBacking)) + '</span>';
              return (
                '<div class="config-box" style="margin:0;padding:0.5rem 0.7rem">' +
                  '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;flex-wrap:wrap">' +
                    '<span style="font-size:0.78rem;font-weight:600;color:var(--text-strong)">' + esc(b.category) + ' <span style="font-weight:400;color:var(--text-muted)">(' + b.pct + '% → ' + esc(b.fund) + ')</span></span>' +
                    pill +
                  '</div>' +
                  '<div style="margin-top:0.3rem;display:flex;align-items:center;justify-content:space-between;gap:0.4rem;flex-wrap:wrap;font-size:0.72rem;color:var(--text-muted)">' +
                    '<span>Fondeado: <strong class="tabular" style="color:var(--text-strong)">' + esc(mCOP(b.funded)) + '</strong>' + (b.carryIn > 0 ? ' (' + esc(mCOP(b.carryIn)) + ' ant.)' : '') + ' · Usado: <strong class="tabular">' + esc(mCOP(b.consumedFromBacking)) + '</strong></span>' +
                    (b.missingToFund > 0
                      ? '<button type="button" class="btn btn-primary aw-fund-backing" data-aw-backing="' + bIdx + '" style="padding:0.2rem 0.55rem;font-size:0.7rem">Transferir ' + esc(mCOP(b.missingToFund)) + '</button>'
                      : '') +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>';

    var invHtml = invFunds.length === 0
      ? ''
      : '<div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--border-subtle)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.65rem">' +
            '<span style="font-size:0.82rem;font-weight:600;color:var(--text-strong);display:flex;align-items:center;gap:0.4rem">' +
              'Aportes a Inversión <span class="badge badge-violet">Inversión</span>' +
            '</span>' +
            '<span class="tabular text-violet" style="font-size:0.82rem;font-weight:600">' + esc(mCOP(totalInv)) + '</span>' +
          '</div>' +
          '<div class="cat-bar-list">' + invFunds.map(function (item) {
            var relInvPct = Math.round((item.amount / maxRef) * 100);
            var pctWidth = Math.max(4, relInvPct);
            return (
              '<div>' +
                '<div class="cat-bar-head">' +
                  '<span style="color:var(--text-main)">' + esc(item.fund) + '</span>' +
                  '<span class="tabular" style="font-weight:600;color:var(--text-strong)">' +
                    esc(mCOP(item.amount)) +
                    ' <span style="font-size:0.72rem;font-weight:500;color:var(--text-muted)">(' + relInvPct + '%)</span>' +
                  '</span>' +
                '</div>' +
                '<div class="cat-bar-track"><div class="cat-bar-fill arq" style="width:' + pctWidth + '%"></div></div>' +
              '</div>'
            );
          }).join('') + '</div>' +
        '</div>';

    root.innerHTML =
      '<div class="modal-backdrop" id="aw-backdrop">' +
        '<div class="modal-box modal-flex" style="max-width:32rem;max-height:min(90vh, 48rem)">' +
          '<div class="modal-top-fixed">' +
            '<div class="modal-header" style="margin-bottom:0.5rem">' +
              '<h2 class="modal-title" style="display:flex;align-items:center;gap:0.45rem">' +
                '<i class="fa-solid fa-bullseye text-rose"></i> Conciencia de Gastos' +
              '</h2>' +
              '<div style="display:flex;align-items:center;gap:0.3rem">' +
                '<button type="button" class="modal-close" id="aw-startup-btn" title="' + (enabled ? 'Mostrar al abrir: Activado (clic para desactivar)' : 'Mostrar al abrir: Desactivado (clic para activar)') + '" style="color:' + (enabled ? '#818cf8' : 'var(--text-muted)') + '">' +
                  '<i class="fa-regular ' + (enabled ? 'fa-eye' : 'fa-eye-slash') + '"></i>' +
                '</button>' +
                '<button type="button" class="modal-close" id="aw-close"><i class="fa-solid fa-xmark"></i></button>' +
              '</div>' +
            '</div>' +
            '<div style="display:flex;gap:0.5rem;flex-wrap:wrap">' +
              '<div class="config-box" style="flex:1 1 0;min-width:8rem;margin:0;padding:0.55rem 0.75rem">' +
                '<div style="font-size:0.7rem;color:var(--text-muted)">Consumo del mes</div>' +
                '<div class="tabular text-rose" style="font-size:0.95rem;font-weight:700">' + esc(mCOP(totalConsumo)) + '</div>' +
              '</div>' +
              '<div class="config-box" style="flex:1 1 0;min-width:8rem;margin:0;padding:0.55rem 0.75rem">' +
                '<div style="font-size:0.7rem;color:var(--text-muted)">Aportes a inversión</div>' +
                '<div class="tabular text-violet" style="font-size:0.95rem;font-weight:700">' + esc(mCOP(totalInv)) + '</div>' +
              '</div>' +
            '</div>' +
            (totalRuleInvHist > 0
              ? '<div style="margin-top:0.45rem;font-size:0.72rem;color:var(--emerald);display:flex;align-items:center;gap:0.35rem">' +
                  '<i class="fa-solid fa-trophy"></i> <span>Invertido acumulado por reglas de control: <strong class="tabular">' + esc(mCOP(totalRuleInvHist)) + '</strong></span>' +
                '</div>'
              : '') +
          '</div>' +
          '<div class="modal-body-scroll">' +
            '<p style="margin:0 0 0.75rem;font-size:0.78rem;color:var(--text-muted)">Revisa cómo va tu distribución este mes antes de registrar nuevos gastos.</p>' +
            expListHtml +
            backingHtml +
            invHtml +
          '</div>' +
          '<div class="modal-bottom-fixed" style="padding:0.75rem 1.25rem">' +
            '<button type="button" class="btn btn-primary" id="aw-continue" style="width:100%;justify-content:center">Entendido, continuar</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var closeModal = function () { root.innerHTML = ''; };
    document.getElementById('aw-close').addEventListener('click', closeModal);
    document.getElementById('aw-continue').addEventListener('click', closeModal);
    document.getElementById('aw-backdrop').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeModal();
    });
    var startupBtn = document.getElementById('aw-startup-btn');
    if (startupBtn) {
      startupBtn.addEventListener('click', function () {
        enabled = !enabled;
        setAwarenessEnabled(enabled);
        startupBtn.style.color = enabled ? '#818cf8' : 'var(--text-muted)';
        startupBtn.title = enabled
          ? 'Mostrar al abrir: Activado (clic para desactivar)'
          : 'Mostrar al abrir: Desactivado (clic para activar)';
        var icon = startupBtn.querySelector('i');
        if (icon) icon.className = 'fa-regular ' + (enabled ? 'fa-eye' : 'fa-eye-slash');
      });
    }
    root.querySelectorAll('.aw-fund-backing').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var bIdx = Number(btn.getAttribute('data-aw-backing'));
        var bItem = backingList[bIdx];
        if (!bItem || !window.AppActions || !window.AppActions.openMoveModal) return;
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
  }

  window.isAwarenessModalEnabled = isAwarenessEnabled;
  window.openAwarenessModal = openAwarenessModal;
})();
