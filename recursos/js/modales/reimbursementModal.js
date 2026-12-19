(function () {
  function openReimbursementModal(opts) {
    var root = document.getElementById('modales-root');
    if (!root) return;

    var esc = window.escapeHTML;
    var fmt = window.AppFormat;
    var mode = opts.mode || 'new-account'; // 'new-account' | 'add-expense' | 'add-payment'
    var accountObj = opts.reimbursement || null;
    var expenseAccounts = opts.expenseAccounts || [];
    var liquidAccounts = opts.liquidAccounts || [];
    var accountBalances = opts.accountBalances || {};

    var state = {
      name: '',
      entity: '',
      notes: '',
      date: fmt.getTodayISO(),
      description: '',
      amountStr: opts.defaultAmount ? String(Math.round(Number(opts.defaultAmount))) : '',
      account: '',
    };

    function render() {
      var title = mode === 'new-account'
        ? 'Nueva Cuenta de Reembolso'
        : (mode === 'add-expense'
            ? 'Agregar gasto a ' + (accountObj ? accountObj.name : 'Reembolso')
            : 'Registrar cobro · ' + (accountObj ? accountObj.name : 'Reembolso'));

      var bodyHtml = '';
      if (mode === 'new-account') {
        bodyHtml =
          '<div class="field-group">' +
            '<label class="field-label">Nombre de la cuenta / ocasión</label>' +
            '<input type="text" id="rm-name" class="input" placeholder="Ej. Gastos Empresa Dic, Viaje Bogotá..." value="' + esc(state.name) + '" required />' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">Empresa o tercero (opcional)</label>' +
            '<input type="text" id="rm-entity" class="input" placeholder="Ej. Empresa XYZ, Cliente..." value="' + esc(state.entity) + '" />' +
          '</div>' +
          '<div class="field-group" style="margin-bottom:0">' +
            '<label class="field-label">Notas (opcional)</label>' +
            '<input type="text" id="rm-notes" class="input" placeholder="Detalle adicional..." value="' + esc(state.notes) + '" />' +
          '</div>';
      } else {
        var accList = mode === 'add-payment' ? liquidAccounts : expenseAccounts;
        var accOpts = '<option value="" disabled ' + (!state.account ? 'selected' : '') + '>Selecciona una cuenta...</option>' +
          accList.map(function (name) {
            var bal = accountBalances[name] || 0;
            return '<option value="' + esc(name) + '" ' + (state.account === name ? 'selected' : '') + '>' + esc(name) + ' (' + esc(fmt.formatCOP(bal)) + ')</option>';
          }).join('');

        bodyHtml =
          '<div class="form-grid-2">' +
            '<div class="field-group"><label class="field-label">Fecha</label><div id="rm-datepicker"></div></div>' +
            '<div class="field-group">' +
              '<label class="field-label">Monto (' + esc(fmt.getBaseCurrency()) + ')</label>' +
              '<input type="text" inputmode="decimal" id="rm-amount" class="input input-amount" placeholder="0" value="' + esc(state.amountStr) + '" required />' +
            '</div>' +
          '</div>' +
          '<div class="field-group">' +
            '<label class="field-label">' + (mode === 'add-payment' ? '¿A qué cuenta entró el dinero?' : '¿De qué cuenta salió el dinero?') + '</label>' +
            '<select id="rm-account" class="select" required>' + accOpts + '</select>' +
          '</div>' +
          '<div class="field-group" style="margin-bottom:0">' +
            '<label class="field-label">' + (mode === 'add-payment' ? 'Concepto / nota del cobro' : '¿En qué se gastó?') + '</label>' +
            '<input type="text" id="rm-desc" class="input" placeholder="' + (mode === 'add-payment' ? 'Ej. Consignación reintegro empresa...' : 'Ej. Taxi, papelería, almuerzo cliente...') + '" value="' + esc(state.description) + '" ' + (mode === 'add-expense' ? 'required' : '') + ' />' +
          '</div>' +
          '<div class="alert-banner alert-indigo" style="margin-top:0.75rem;margin-bottom:0;font-size:0.76rem">' +
            (mode === 'add-payment'
              ? '<i class="fa-solid fa-circle-info"></i> Sumará el saldo a tu cuenta seleccionada sin inflar tus ingresos personales.'
              : '<i class="fa-solid fa-circle-info"></i> Descontará el dinero de tu cuenta real sin contarlo como gasto de consumo personal.') +
          '</div>';
      }

      root.innerHTML =
        '<div class="modal-backdrop" id="rm-backdrop">' +
          '<form id="rm-form" class="modal-box modal-flex">' +
            '<div class="modal-top-fixed">' +
              '<div class="modal-header" style="margin-bottom:0">' +
                '<h2 class="modal-title">' + esc(title) + '</h2>' +
                '<button type="button" class="modal-close" id="rm-close"><i class="fa-solid fa-xmark"></i></button>' +
              '</div>' +
            '</div>' +
            '<div class="modal-body-scroll">' + bodyHtml + '</div>' +
            '<div class="modal-bottom-fixed">' +
              '<button type="button" class="btn btn-secondary" id="rm-cancel">Cancelar</button>' +
              '<button type="submit" class="btn btn-primary" id="rm-save">' +
                (mode === 'new-account' ? 'Crear cuenta' : (mode === 'add-expense' ? 'Agregar gasto' : 'Registrar cobro')) +
              '</button>' +
            '</div>' +
          '</form>' +
        '</div>';

      var closeModal = function () { root.innerHTML = ''; };
      document.getElementById('rm-close').addEventListener('click', closeModal);
      document.getElementById('rm-cancel').addEventListener('click', closeModal);
      document.getElementById('rm-backdrop').addEventListener('click', function (e) {
        if (e.target === e.currentTarget) closeModal();
      });

      if (mode === 'new-account') {
        document.getElementById('rm-name').addEventListener('input', function (e) { state.name = e.target.value; });
        document.getElementById('rm-entity').addEventListener('input', function (e) { state.entity = e.target.value; });
        document.getElementById('rm-notes').addEventListener('input', function (e) { state.notes = e.target.value; });
      } else {
        window.createDatePicker(document.getElementById('rm-datepicker'), state.date, function (iso) {
          state.date = iso;
        });
        document.getElementById('rm-amount').addEventListener('input', function (e) { state.amountStr = e.target.value; });
        document.getElementById('rm-account').addEventListener('change', function (e) { state.account = e.target.value; });
        document.getElementById('rm-desc').addEventListener('input', function (e) { state.description = e.target.value; });
      }

      document.getElementById('rm-form').addEventListener('submit', function (e) {
        e.preventDefault();
        if (mode === 'new-account') {
          if (!state.name.trim()) return;
          opts.onSave({
            name: state.name.trim(),
            entity: state.entity.trim(),
            notes: state.notes.trim(),
          });
          closeModal();
        } else {
          var amt = fmt.parseDecimalInput(state.amountStr);
          if (amt <= 0 || !state.account) return;
          if (mode === 'add-expense' && !state.description.trim()) return;
          opts.onSave({
            reimbursementId: accountObj.id,
            date: state.date,
            amount: amt,
            account: state.account,
            description: state.description.trim() || (mode === 'add-payment' ? 'Reembolso recibido' : 'Gasto reembolsable'),
          });
          closeModal();
        }
      });
    }

    render();
  }

  window.openReimbursementModal = openReimbursementModal;
})();
