(function () {
  function isDebtAccount(accounts, name) {
    return accounts.some(function (a) {
      return a.name === name && a.kind === 'deuda';
    });
  }

  function isDebtLikeAccount(accounts, name) {
    return accounts.some(function (a) {
      return a.name === name && (a.kind === 'deuda' || a.kind === 'credito');
    });
  }

  function applyMovementToBalances(balances, accounts, mov) {
    var amount = Number(mov.amount) || 0;

    if (mov.type === 'Ingreso') {
      if (mov.toAccount in balances) {
        if (isDebtLikeAccount(accounts, mov.toAccount)) {
          var targetAccObj = accounts.find(function (a) { return a.name === mov.toAccount; });
          var isCreditAcc = targetAccObj && targetAccObj.kind === 'credito';
          var capApplied = (isCreditAcc && mov.capitalAmount != null && mov.capitalAmount !== '')
            ? Math.min(amount, Math.max(0, Number(mov.capitalAmount) || 0))
            : amount;
          balances[mov.toAccount] -= capApplied;
        } else {
          balances[mov.toAccount] += amount;
        }
      }
      return;
    }

    if (mov.type === 'Egreso') {
      if (mov.fromAccount in balances) {
        if (isDebtLikeAccount(accounts, mov.fromAccount)) {
          balances[mov.fromAccount] += amount;
        } else {
          balances[mov.fromAccount] -= amount;
        }
      }
      return;
    }

    if (mov.type === 'Traspaso') {
      if (mov.fromAccount in balances) {
        if (isDebtLikeAccount(accounts, mov.fromAccount)) {
          balances[mov.fromAccount] += amount;
        } else {
          balances[mov.fromAccount] -= amount;
        }
      }
      if (mov.toAccount in balances) {
        if (isDebtLikeAccount(accounts, mov.toAccount)) {
          var targetAccObj = accounts.find(function (a) { return a.name === mov.toAccount; });
          var isCreditAcc = targetAccObj && targetAccObj.kind === 'credito';
          var capApplied = (isCreditAcc && mov.capitalAmount != null && mov.capitalAmount !== '')
            ? Math.min(amount, Math.max(0, Number(mov.capitalAmount) || 0))
            : amount;
          balances[mov.toAccount] -= capApplied;
        } else {
          balances[mov.toAccount] += amount;
        }
      }
    }
  }

  function getMovMonth(mov) {
    if (mov && mov.date && window.AppFormat && window.AppFormat.getAccountingMonthForDate) {
      return window.AppFormat.getAccountingMonthForDate(mov.date);
    }
    return mov ? mov.month : '';
  }

  function calculateMonthSummary(data, targetMonth) {
    var balances = {};
    (data.accounts || []).forEach(function (acc) {
      balances[acc.name] = Number(acc.initialBalance) || 0;
    });

    var arqCategoryNames = new Set(
      (data.categories || []).filter(function (c) { return c.isArq; }).map(function (c) { return c.name; })
    );
    arqCategoryNames.add(window.AppStorage.ARQ_CATEGORY);
    arqCategoryNames.add('Inversión de Activos');
    arqCategoryNames.add('Aporte a Inversión');

    var relevantMovements = (data.movements || [])
      .filter(function (m) { return getMovMonth(m) <= targetMonth; })
      .sort(function (a, b) {
        return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      });

    var totalIncome = 0;
    var totalConsumptionExpense = 0;
    var totalArqInvestment = 0;
    var ccExpensesInMonth = 0;
    var ccPaymentsInMonth = 0;
    var categoryTotals = new Map();
    var investmentFundTotals = new Map();
    var creditPaidCounts = {};
    var creditMonthInfo = {};
    var creditFirstMovMonth = {};
    var creditCapitalPaid = {};
    var creditInterestPaid = {};
    (data.accounts || []).forEach(function (a) {
      if (a.kind === 'credito') {
        creditPaidCounts[a.name] = 0;
        creditMonthInfo[a.name] = {};
        creditFirstMovMonth[a.name] = '';
        creditCapitalPaid[a.name] = Number(a.initialPaidCapital) || 0;
        creditInterestPaid[a.name] = Number(a.initialPaidInterest) || 0;
      }
    });

    relevantMovements.forEach(function (mov) {
      applyMovementToBalances(balances, data.accounts || [], mov);
      var movMonth = getMovMonth(mov);
      if (mov.type === 'Traspaso' && (mov.toAccount in creditPaidCounts)) {
        var movAmt = Number(mov.amount) || 0;
        var capPart = (mov.capitalAmount != null && mov.capitalAmount !== '')
          ? Math.min(movAmt, Math.max(0, Number(mov.capitalAmount) || 0))
          : movAmt;
        var intPart = Math.max(0, movAmt - capPart);
        creditCapitalPaid[mov.toAccount] += capPart;
        creditInterestPaid[mov.toAccount] += intPart;
        if (!creditMonthInfo[mov.toAccount][movMonth]) {
          creditMonthInfo[mov.toAccount][movMonth] = { paid: 0, required: 0 };
        }
        creditMonthInfo[mov.toAccount][movMonth].paid += movAmt;
        if (Number(mov.creditRequiredAmount) > 0) {
          creditMonthInfo[mov.toAccount][movMonth].required = Number(mov.creditRequiredAmount);
        }
        if (!creditFirstMovMonth[mov.toAccount] || movMonth < creditFirstMovMonth[mov.toAccount]) {
          creditFirstMovMonth[mov.toAccount] = movMonth;
        }
      }
      if (movMonth !== targetMonth) return;

      var amt = Number(mov.amount) || 0;
      var isReimbMov = Boolean(mov.isReimbursable) || mov.category === 'Reembolsable' || mov.category === 'Reembolso recibido';
      if (mov.type === 'Ingreso' && !isReimbMov) {
        totalIncome += amt;
      } else if (mov.type === 'Egreso' && !isReimbMov) {
        var isArq = arqCategoryNames.has(mov.category);
        if (isArq) {
          totalArqInvestment += amt;
          var fundName = (mov.toAccount && mov.toAccount !== 'Externo')
            ? mov.toAccount
            : (mov.category === window.AppStorage.ARQ_CATEGORY ? 'ARQ' : mov.category);
          investmentFundTotals.set(fundName, (investmentFundTotals.get(fundName) || 0) + amt);
        } else {
          totalConsumptionExpense += amt;
          categoryTotals.set(mov.category, (categoryTotals.get(mov.category) || 0) + amt);
        }
        if (isDebtAccount(data.accounts || [], mov.fromAccount)) {
          ccExpensesInMonth += amt;
        }
      } else if (mov.type === 'Traspaso') {
        if (isDebtAccount(data.accounts || [], mov.toAccount)) {
          ccPaymentsInMonth += amt;
        }
      }
    });

    var totalExpense = totalConsumptionExpense + totalArqInvestment;
    var liquidityTotal = (data.accounts || [])
      .filter(function (a) { return a.kind === 'liquidez'; })
      .reduce(function (sum, a) { return sum + (balances[a.name] || 0); }, 0);

    var totalDebt = (data.accounts || [])
      .filter(function (a) { return a.kind === 'deuda'; })
      .reduce(function (sum, a) { return sum + (balances[a.name] || 0); }, 0);

    var totalCreditDebt = (data.accounts || [])
      .filter(function (a) { return a.kind === 'credito'; })
      .reduce(function (sum, a) { return sum + Math.max(0, balances[a.name] || 0); }, 0);

    var now = new Date();
    var closeDay = (window.AppFormat && window.AppFormat.getMonthCloseDay) ? window.AppFormat.getMonthCloseDay() : 0;
    var currentMonthKey = (window.AppFormat && window.AppFormat.getCurrentMonthKey)
      ? window.AppFormat.getCurrentMonthKey()
      : (now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'));
    var todayDay = now.getDate();
    var creditStatusByAccount = {};
    var totalPendingCreditInstallments = 0;

    function listMonthsRange(fromMonth, toMonth, maxCount) {
      var out = [];
      if (!fromMonth || !toMonth || fromMonth > toMonth) return [toMonth];
      var p1 = fromMonth.split('-').map(Number);
      var y = p1[0], m = p1[1];
      while (out.length < maxCount) {
        var key = y + '-' + String(m).padStart(2, '0');
        out.push(key);
        if (key === toMonth) break;
        m += 1;
        if (m > 12) { m = 1; y += 1; }
      }
      return out;
    }

    (data.accounts || []).filter(function (a) { return a.kind === 'credito'; }).forEach(function (a) {
      var bal = Math.max(0, balances[a.name] || 0);
      var cuota = Number(a.monthlyInstallment) || 0;
      var totalMonths = Number(a.totalMonths) || 12;
      var monthMap = creditMonthInfo[a.name] || {};
      var paidMonthsKeys = Object.keys(monthMap).filter(function (mk) { return monthMap[mk] && monthMap[mk].paid > 0; }).sort();
      var latestPaidMonth = paidMonthsKeys.length > 0 ? paidMonthsKeys[paidMonthsKeys.length - 1] : '';
      var startM = a.startMonth || creditFirstMovMonth[a.name] || targetMonth;
      var notStartedYet = Boolean(a.startMonth && targetMonth < a.startMonth);
      var monthsSpan = notStartedYet ? [] : listMonthsRange(startM, targetMonth, totalMonths);
      var preStartCarry = 0;
      Object.keys(monthMap).forEach(function (mk) {
        if (mk < startM && monthMap[mk] && monthMap[mk].paid > 0) {
          preStartCarry += monthMap[mk].paid;
        }
      });

      var carry = preStartCarry;
      var totalUnpaid = 0;
      var pastUnpaid = 0;
      var coveredInSpanCount = 0;
      var coveredByPrepayment = false;

      monthsSpan.forEach(function (mk) {
        var info = monthMap[mk];
        var reqForM = (info && info.required > 0) ? info.required : cuota;
        var paidForM = info ? info.paid : 0;
        var available = paidForM + carry;
        var diff = Math.max(0, reqForM - available);

        if (mk === targetMonth && carry > 0 && paidForM < reqForM && available >= reqForM) {
          coveredByPrepayment = true;
        }

        if (reqForM > 0) {
          if (available >= reqForM) {
            coveredInSpanCount += 1;
            carry = available - reqForM;
          } else {
            carry = 0;
          }
        } else {
          if (paidForM > 0) coveredInSpanCount += 1;
          carry = available;
        }

        totalUnpaid += diff;
        if (mk < targetMonth && diff > 0) pastUnpaid += diff;
      });

      var extraPrepaidInstallments = cuota > 0 ? Math.floor(carry / cuota) : 0;
      var paidInstallmentsCount = coveredInSpanCount + extraPrepaidInstallments;
      if (notStartedYet && cuota > 0 && preStartCarry > 0) {
        paidInstallmentsCount = Math.floor(preStartCarry / cuota);
      }
      creditPaidCounts[a.name] = (Number(a.initialPaidInstallments) || 0) + paidInstallmentsCount;

      var pendingInstallment = (!notStartedYet && bal > 0) ? Math.min(bal, totalUnpaid) : 0;
      var targetInfo = monthMap[targetMonth];
      var targetReq = (targetInfo && targetInfo.required > 0) ? targetInfo.required : cuota;
      var targetPaid = targetInfo ? targetInfo.paid : 0;
      var isPaidThisMonth = notStartedYet || bal <= 0 || (pendingInstallment <= 0 && (targetPaid > 0 || coveredByPrepayment || targetReq <= 0));
      var dueDay = Number(a.dueDay) || 0;
      var isTodayPastDueInCurrentPeriod = false;
      if (dueDay > 0) {
        if (!closeDay || closeDay <= 0 || closeDay >= 31) {
          isTodayPastDueInCurrentPeriod = todayDay > dueDay;
        } else if (dueDay >= closeDay) {
          isTodayPastDueInCurrentPeriod = (todayDay >= closeDay && todayDay > dueDay) || (todayDay < closeDay);
        } else {
          isTodayPastDueInCurrentPeriod = (todayDay < closeDay && todayDay > dueDay);
        }
      }
      var pastDueDate = !isPaidThisMonth && dueDay > 0 && (
        targetMonth < currentMonthKey || (targetMonth === currentMonthKey && isTodayPastDueInCurrentPeriod)
      );
      var isOverdue = bal > 0 && pendingInstallment > 0 && (Boolean(a.inMora) || pastUnpaid > 0 || pastDueDate);

      var capPaidTot = creditCapitalPaid[a.name] || 0;
      var intPaidTot = creditInterestPaid[a.name] || 0;
      totalPendingCreditInstallments += pendingInstallment;
      creditStatusByAccount[a.name] = {
        balance: bal,
        cuota: targetReq,
        pendingInstallment: pendingInstallment,
        isPaidThisMonth: isPaidThisMonth,
        coveredByPrepayment: coveredByPrepayment,
        dueDay: dueDay,
        isOverdue: isOverdue,
        notStartedYet: notStartedYet,
        startMonth: a.startMonth || '',
        capitalPaid: capPaidTot,
        interestPaid: intPaidTot,
        totalPaidFull: capPaidTot + intPaidTot,
      };
    });

    var expensesByCategory = Array.from(categoryTotals.entries())
      .map(function (entry) {
        return {
          category: entry[0],
          amount: entry[1],
          isArq: false,
        };
      })
      .sort(function (a, b) { return b.amount - a.amount; });

    var investmentsByFund = Array.from(investmentFundTotals.entries())
      .map(function (entry) {
        return {
          fund: entry[0],
          amount: entry[1],
        };
      })
      .sort(function (a, b) { return b.amount - a.amount; });

    var conceptBackingList = [];
    (data.categories || []).filter(function (c) {
      return c && c.type === 'Egreso' && !c.isArq && Number(c.autoInvPct) > 0 && c.autoInvFund;
    }).forEach(function (c) {
      var catLower = String(c.name || '').trim().toLowerCase();
      var pct = Number(c.autoInvPct) || 0;
      var limit = Number(c.monthlyLimit) || 0;
      var startRuleDate = c.autoInvStartDate ? String(c.autoInvStartDate).slice(0, 10) : '';
      var spentByM = {};
      var fundedByM = {};
      var monthsSet = new Set([targetMonth]);

      (data.movements || []).forEach(function (m) {
        var mm = getMovMonth(m);
        if (!mm || mm > targetMonth || m.type !== 'Egreso') return;
        if (startRuleDate && m.date && String(m.date).slice(0, 10) < startRuleDate) return;
        if (arqCategoryNames.has(m.category)) {
          if (String(m.linkedConcept || '').trim().toLowerCase() === catLower) {
            fundedByM[mm] = (fundedByM[mm] || 0) + (Number(m.amount) || 0);
            monthsSet.add(mm);
          }
        } else if (String(m.category || '').trim().toLowerCase() === catLower) {
          spentByM[mm] = (spentByM[mm] || 0) + (Number(m.amount) || 0);
          monthsSet.add(mm);
        }
      });

      var sortedMonths = Array.from(monthsSet).sort();
      var carry = 0;
      var targetCarryIn = 0;
      var targetFundedInM = 0;
      var targetSpent = 0;
      var targetConsumed = 0;
      var targetRemaining = 0;

      sortedMonths.forEach(function (mk) {
        var fInM = fundedByM[mk] || 0;
        var sInM = spentByM[mk] || 0;
        var consInM = Math.round(sInM * (pct / 100));
        var availInM = carry + fInM;
        var endCarry = Math.max(0, availInM - consInM);
        if (mk === targetMonth) {
          targetCarryIn = carry;
          targetFundedInM = fInM;
          targetSpent = sInM;
          targetConsumed = consInM;
          targetRemaining = endCarry;
        }
        carry = endCarry;
      });

      var fundedTotal = targetCarryIn + targetFundedInM;
      var requiredTotal = Math.round(Math.max(limit, targetSpent) * (pct / 100));
      conceptBackingList.push({
        category: c.name,
        fund: c.autoInvFund,
        pct: pct,
        limit: limit,
        spent: targetSpent,
        requiredBase: Math.round(limit * (pct / 100)),
        consumedFromBacking: targetConsumed,
        requiredTotal: requiredTotal,
        carryIn: targetCarryIn,
        fundedInMonth: targetFundedInM,
        funded: fundedTotal,
        remainingBacking: targetRemaining,
        missingToFund: Math.max(0, requiredTotal - fundedTotal),
      });
    });

    var totalHistoricalRuleInvested = (data.movements || []).filter(function (m) {
      return m.type === 'Egreso' && arqCategoryNames.has(m.category) && Boolean(String(m.linkedConcept || '').trim());
    }).reduce(function (acc, m) { return acc + (Number(m.amount) || 0); }, 0);

    return {
      month: targetMonth,
      totalIncome: totalIncome,
      totalConsumptionExpense: totalConsumptionExpense,
      totalArqInvestment: totalArqInvestment,
      totalExpense: totalExpense,
      netFlow: totalIncome - totalExpense,
      ccExpensesInMonth: ccExpensesInMonth,
      ccPaymentsInMonth: ccPaymentsInMonth,
      endBalances: balances,
      liquidityTotal: liquidityTotal,
      totalDebt: totalDebt,
      totalCreditDebt: totalCreditDebt,
      totalPendingCreditInstallments: totalPendingCreditInstallments,
      creditStatusByAccount: creditStatusByAccount,
      creditPaidCounts: creditPaidCounts,
      ccSurplusOrDeficit: liquidityTotal - (totalDebt + totalPendingCreditInstallments),
      expensesByCategory: expensesByCategory,
      investmentsByFund: investmentsByFund,
      conceptBackingList: conceptBackingList,
      totalHistoricalRuleInvested: totalHistoricalRuleInvested,
    };
  }

  function addMonths(monthKey, offset) {
    var parts = String(monthKey || '').split('-');
    var y = Number(parts[0]) || 2026;
    var m = (Number(parts[1]) || 1) - 1 + (Number(offset) || 0);
    var d = new Date(y, m, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function getObligationsStatus(obligations, movements, month, accounts) {
    var allMovs = movements || [];
    var monthMovs = allMovs.filter(function (m) { return getMovMonth(m) === month; });
    var debtNames = new Set(
      (accounts || []).filter(function (a) { return a.kind === 'deuda'; }).map(function (a) { return a.name; })
    );
    if (debtNames.size === 0) debtNames.add('Tarjeta de Crédito');

    return (obligations || []).map(function (ob) {
      if (ob.matchType === 'PagoTC') {
        var tcPaid = monthMovs
          .filter(function (m) { return m.type === 'Traspaso' && debtNames.has(m.toAccount); })
          .reduce(function (acc, m) { return acc + (Number(m.amount) || 0); }, 0);
        return {
          obligation: ob,
          paidAmount: tcPaid,
          directPaidAmount: tcPaid,
          isPaid: tcPaid > 0,
          isPrepaid: false,
          coveredUntil: tcPaid > 0 ? month : null,
          coveredFromMonth: tcPaid > 0 ? month : null,
        };
      }

      var obCatLower = String(ob.category || '').trim().toLowerCase();
      var obNameLower = String(ob.name || '').trim().toLowerCase();
      var matchesOb = function (m) {
        if (m.type !== 'Egreso') return false;
        var mCat = String(m.category || '').trim().toLowerCase();
        var mDesc = String(m.description || '').trim().toLowerCase();
        return (obCatLower && mCat === obCatLower) || (obNameLower && mDesc === obNameLower);
      };

      var directPaid = monthMovs
        .filter(matchesOb)
        .reduce(function (acc, m) { return acc + (Number(m.amount) || 0); }, 0);

      // Cola acumulativa FIFO de meses cubiertos (pagos por adelantado se suman a continuación)
      var allMatching = allMovs.filter(matchesOb).slice().sort(function (a, b) {
        var ma = getMovMonth(a);
        var mb = getMovMonth(b);
        if (ma !== mb) return ma.localeCompare(mb);
        var da = String(a.date || '');
        var db = String(b.date || '');
        if (da !== db) return da.localeCompare(db);
        return String(a.id || '').localeCompare(String(b.id || ''));
      });

      var coveredMap = {};
      var cursor = null;
      allMatching.forEach(function (m) {
        var mMonth = getMovMonth(m);
        if (!mMonth) return;
        var k = Math.max(1, Math.round(Number(m.coveredMonths) || 1));
        var startM = (!cursor || mMonth > cursor) ? mMonth : cursor;
        var perMonthAmt = (Number(m.amount) || 0) / k;
        for (var i = 0; i < k; i++) {
          var targetM = addMonths(startM, i);
          if (!coveredMap[targetM]) {
            coveredMap[targetM] = {
              allocatedAmount: 0,
              sourceMonth: mMonth,
              coveredMonths: k,
            };
          }
          coveredMap[targetM].allocatedAmount += perMonthAmt;
          coveredMap[targetM].sourceMonth = mMonth;
          coveredMap[targetM].coveredMonths = k;
        }
        cursor = addMonths(startM, k);
      });

      var covInfo = coveredMap[month] || null;
      var lastCovered = cursor ? addMonths(cursor, -1) : null;
      var coveredUntil = lastCovered && lastCovered >= month ? lastCovered : null;

      return {
        obligation: ob,
        paidAmount: directPaid > 0 ? directPaid : (covInfo ? Math.round(covInfo.allocatedAmount) : 0),
        directPaidAmount: directPaid,
        isPaid: directPaid > 0 || Boolean(covInfo),
        isPrepaid: directPaid === 0 && Boolean(covInfo),
        coveredUntil: coveredUntil,
        coveredFromMonth: covInfo ? covInfo.sourceMonth : null,
      };
    });
  }

  function getAvailableMonths(data, currentMonth) {
    var set = new Set([currentMonth]);
    (data.movements || []).forEach(function (m) {
      var mm = getMovMonth(m);
      if (mm) set.add(mm);
    });
    (data.monthlyCloses || []).forEach(function (c) { if (c.month) set.add(c.month); });
    return Array.from(set).sort(function (a, b) { return b.localeCompare(a); });
  }

  window.AppAccounting = {
    calculateMonthSummary: calculateMonthSummary,
    getObligationsStatus: getObligationsStatus,
    getAvailableMonths: getAvailableMonths,
  };
})();
