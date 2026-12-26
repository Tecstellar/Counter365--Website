import { Bill, ExpenseRecord, DayClosingReport, MonthlyReportData, Shop } from '../types/models';

const istDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

function toLocalDateStr(date: Date = new Date()): string {
  return istDateFormatter.format(date);
}

function getUpfrontPaidForBill(b: Bill): number {
  const cols = b.collections || [];
  const colSum = cols.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const paidAmt = b.paidAmount !== undefined ? Number(b.paidAmount) || 0 : (b.paymentMode === 'Pending' ? 0 : Number(b.totalAmount) || 0);
  return Math.max(0, Math.round((paidAmt - colSum) * 100) / 100);
}

function addPaymentSplit(
  b: Bill,
  amount: number,
  mode: string | undefined,
  onCash: (v: number) => void,
  onGpay: (v: number) => void
) {
  if (amount <= 0) return;
  if (mode === 'GPay' || mode === 'UPI') {
    onGpay(amount);
  } else if (mode === 'Cash + GPay' && (b.cashAmount !== undefined || b.gpayAmount !== undefined)) {
    const splitTotal = (b.cashAmount || 0) + (b.gpayAmount || 0);
    if (splitTotal > 0) {
      const cashRatio = (b.cashAmount || 0) / splitTotal;
      const cashPart = Math.round(amount * cashRatio * 100) / 100;
      onCash(cashPart);
      onGpay(Math.round((amount - cashPart) * 100) / 100);
    } else {
      onCash(amount);
    }
  } else {
    onCash(amount);
  }
}

function isSameLocalCalendarDay(dateValue: string | undefined | null, targetDateStr: string): boolean {
  if (!dateValue) return false;
  const trimmed = String(dateValue).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed === targetDateStr;
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return false;
  return toLocalDateStr(d) === targetDateStr;
}

export const reportService = {
  getDayClosingReport(bills: Bill[], expenses: ExpenseRecord[], shop: Shop, targetDate?: string): DayClosingReport {
    const todayStr = targetDate || toLocalDateStr(new Date());
    const filteredBills = bills.filter(
      b =>
        !b.isDeleted &&
        b.status !== 'deleted' &&
        !b.isCancelled &&
        b.status !== 'cancelled' &&
        isSameLocalCalendarDay(b.createdAt, todayStr)
    );
    const filteredExpenses = expenses.filter(e => isSameLocalCalendarDay(e.expenseDate, todayStr));

    let cashSales = 0;
    let gpaySales = 0;
    let pendingSales = 0;
    let totalSales = 0;

    filteredBills.forEach(b => {
      totalSales += b.totalAmount;
      if (b.paymentMode === 'Cash') {
        cashSales += b.paidAmount;
      } else if (b.paymentMode === 'GPay') {
        gpaySales += b.paidAmount;
      } else if (b.paymentMode === 'Cash + GPay') {
        cashSales += b.cashAmount || 0;
        gpaySales += b.gpayAmount || 0;
      } else if (b.paymentMode === 'Pending') {
        pendingSales += b.pendingAmount;
      } else if (b.paymentMode === 'Partial Pay') {
        cashSales += b.paidAmount || 0;
        pendingSales += b.pendingAmount || 0;
      } else {
        cashSales += b.paidAmount;
      }
    });

    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = totalSales - totalExpenses;

    return {
      date: todayStr,
      shopTitle: shop.name || 'Counter 365 Shop',
      shopAddress: shop.address || '',
      phone: shop.phone || '',
      totalSales,
      cashSales,
      gpaySales,
      pendingSales,
      totalExpenses,
      netProfit,
      billsCount: filteredBills.length,
      hoursNote: 'Full Day Business Summary',
    };
  },

  getMonthlyReportData(bills: Bill[], expenses: ExpenseRecord[], year: number, month: number): MonthlyReportData {
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

    const isInTargetMonth = (dateValue: string | undefined | null): boolean => {
      if (!dateValue) return false;
      const trimmed = String(dateValue).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed.startsWith(monthPrefix);
      const d = new Date(trimmed);
      if (isNaN(d.getTime())) return false;
      return toLocalDateStr(d).startsWith(monthPrefix);
    };

    const monthBills = bills.filter(b => {
      if (b.isDeleted || b.status === 'deleted' || b.isCancelled || b.status === 'cancelled') return false;
      const createdInMonth = isInTargetMonth(b.createdAt);
      const settledInMonth = isInTargetMonth(b.settledAt);
      const collectionsInMonth = b.collections && b.collections.some(c => isInTargetMonth(c.paidAt));
      return createdInMonth || settledInMonth || collectionsInMonth;
    });
    const monthExpenses = expenses.filter(e => isInTargetMonth(e.expenseDate));

    let totalSales = 0;
    let cashSales = 0;
    let gpaySales = 0;
    let pendingSales = 0;

    monthBills.forEach(b => {
      const createdInMonth = isInTargetMonth(b.createdAt);

      if (b.collections && b.collections.length > 0) {
        b.collections.forEach(c => {
          if (isInTargetMonth(c.paidAt)) {
            totalSales += c.amount;
            addPaymentSplit(
              b,
              c.amount,
              c.paymentMode,
              (v) => { cashSales += v; },
              (v) => { gpaySales += v; }
            );
          }
        });
        const upfrontPaid = getUpfrontPaidForBill(b);
        if (upfrontPaid > 0 && createdInMonth) {
          totalSales += upfrontPaid;
          addPaymentSplit(
            b,
            upfrontPaid,
            b.paymentMode,
            (v) => { cashSales += v; },
            (v) => { gpaySales += v; }
          );
        }
        if (createdInMonth && (b.pendingAmount || 0) > 0) {
          pendingSales += b.pendingAmount || 0;
        }
      } else {
        const paid = b.paidAmount !== undefined ? b.paidAmount : (b.paymentMode === 'Pending' ? 0 : b.totalAmount);
        totalSales += paid;
        if (b.paymentMode === 'Cash') cashSales += paid;
        else if (b.paymentMode === 'GPay' || (b.paymentMode as string) === 'UPI') gpaySales += paid;
        else if (b.paymentMode === 'Cash + GPay') {
          cashSales += b.cashAmount || 0;
          gpaySales += b.gpayAmount || 0;
        } else if (b.paymentMode === 'Pending') {
          cashSales += b.paidAmount || 0;
          pendingSales += b.pendingAmount !== undefined ? b.pendingAmount : b.totalAmount;
        } else if (b.paymentMode === 'Partial Pay') {
          cashSales += b.paidAmount || 0;
          pendingSales += b.pendingAmount || 0;
        } else {
          cashSales += paid;
        }
      }
    });

    const totalExpenses = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const profit = totalSales - totalExpenses;
    const profitMarginPct = totalSales > 0 ? Math.round((profit / totalSales) * 100) : 0;

    // Top Selling Items
    const itemMap: Record<string, { quantity: number; amount: number }> = {};
    monthBills.forEach(b => {
      (b.items || []).forEach(it => {
        const key = it.itemName;
        if (!itemMap[key]) itemMap[key] = { quantity: 0, amount: 0 };
        itemMap[key].quantity += it.quantity;
        itemMap[key].amount += it.lineTotal;
      });
    });

    const topItems = Object.entries(itemMap)
      .map(([name, data]) => ({
        rank: 1,
        name,
        quantity: data.quantity,
        amount: data.amount,
        pct: totalSales > 0 ? `${Math.round((data.amount / totalSales) * 100)}%` : '0%',
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    // Days in Month
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNumber = i + 1;
      const dayDateStr = `${monthPrefix}-${String(dayNumber).padStart(2, '0')}`;
      const dayBills = monthBills.filter(b =>
        isSameLocalCalendarDay(b.createdAt, dayDateStr) ||
        isSameLocalCalendarDay(b.settledAt, dayDateStr) ||
        (b.collections && b.collections.some(c => isSameLocalCalendarDay(c.paidAt, dayDateStr)))
      );
      const dayExpenses = monthExpenses.filter(e => isSameLocalCalendarDay(e.expenseDate, dayDateStr));
      const daySales = dayBills.reduce((s, b) => {
        if (b.collections && b.collections.length > 0) {
          const colSum = b.collections.reduce((cs, c) =>
            isSameLocalCalendarDay(c.paidAt, dayDateStr) ? cs + c.amount : cs, 0);
          const upfrontPaid = isSameLocalCalendarDay(b.createdAt, dayDateStr) ? getUpfrontPaidForBill(b) : 0;
          return s + colSum + upfrontPaid;
        }
        return s + (b.paidAmount !== undefined ? b.paidAmount : (b.paymentMode === 'Pending' ? 0 : b.totalAmount));
      }, 0);
      const dayExp = dayExpenses.reduce((s, e) => s + e.amount, 0);

      const d = new Date(year, month, dayNumber);
      const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });

      return {
        dayNumber,
        dateFormatted: dayDateStr,
        dayOfWeek,
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        isToday: dayDateStr === toLocalDateStr(new Date()),
        sales: daySales,
        expenses: dayExp,
        profit: daySales - dayExp,
      };
    });

    // Best Day
    let bestDay = { day: 1, dow: 'Mon', profit: 0 };
    days.forEach(d => {
      if (d.profit > bestDay.profit) {
        bestDay = { day: d.dayNumber, dow: d.dayOfWeek, profit: d.profit };
      }
    });

    // Payment Modes
    const paymentModes = [
      {
        name: 'Cash',
        amount: cashSales,
        pct: totalSales > 0 ? `${Math.round((cashSales / totalSales) * 100)}%` : '0%',
        color: '#16A34A',
      },
      {
        name: 'GPay / UPI',
        amount: gpaySales,
        pct: totalSales > 0 ? `${Math.round((gpaySales / totalSales) * 100)}%` : '0%',
        color: '#2563EB',
      },
      {
        name: 'Pending Due',
        amount: pendingSales,
        pct: totalSales > 0 ? `${Math.round((pendingSales / totalSales) * 100)}%` : '0%',
        color: '#D97706',
      },
    ];

    return {
      month,
      year,
      monthLabel: `${monthNames[month]} ${year}`,
      monthShort: shortMonths[month],
      rangeLabel: `1 ${shortMonths[month]} - ${daysInMonth} ${shortMonths[month]} ${year}`,
      totalSales,
      totalExpenses,
      profit,
      profitMarginPct,
      billsCount: monthBills.length,
      bestDay,
      weeks: [],
      paymentModes,
      days,
      topItems,
    };
  },
};
