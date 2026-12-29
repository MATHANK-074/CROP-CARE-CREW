export type DairyFinanceType = 'income' | 'expense';

export type DairyIncomeCategory =
  | 'milk_sales'
  | 'cattle_sales'
  | 'manure_sales'
  | 'subsidies'
  | 'other_income';

export type DairyExpenseCategory =
  | 'feed_fodder'
  | 'veterinary'
  | 'medicines'
  | 'vaccination'
  | 'labour'
  | 'breeding_ai'
  | 'water_electricity'
  | 'cattle_purchase'
  | 'shed_maintenance'
  | 'transport'
  | 'equipment'
  | 'other_expenses';

export type FinanceCategory = DairyIncomeCategory | DairyExpenseCategory;

export type PaymentStatus =
  | 'received'
  | 'partially_received'
  | 'pending'
  | 'paid'
  | 'partially_paid'
  | 'unpaid';

export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';

export type FinanceDateRange = 'today' | '7d' | 'this_month' | 'last_month' | 'custom';

export interface PaymentRecord {
  paymentId: string;
  amountInr: number;
  paymentDate: string;
  paymentMethod: PaymentMethod | null;
  notes?: string;
  recordedAt: string;
}

export interface DairyFinanceTransaction {
  id: string;
  farmId: string;
  type: DairyFinanceType;
  category: FinanceCategory;
  title: string;
  partyName: string; // Buyer or supplier/provider
  buyerType?: string;
  totalAmountInr: number;
  settledAmountInr: number; // Received (income) or Paid (expense)
  outstandingAmountInr: number;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  recipientScope?: 'herd' | 'individual';
  cattleId?: string | null;
  cattleName?: string | null;
  cattleTagId?: string | null;
  sourceModule:
    | 'manual'
    | 'manual_preview'
    | 'milk_sales'
    | 'livestock_milk_sale'
    | 'feed_inventory'
    | 'livestock_feed_inventory'
    | 'cattle_health'
    | 'livestock_health';
  linkedSourceId?: string | null;
  receiptNote?: string;
  notes?: string;
  payments: PaymentRecord[];
  createdAt: string;
  updatedAt: string;
}

export type IncomeRecord = DairyFinanceTransaction & { type: 'income'; category: DairyIncomeCategory };
export type ExpenseRecord = DairyFinanceTransaction & { type: 'expense'; category: DairyExpenseCategory };

export interface DairyFinanceSummary {
  totalIncomeDueInr: number;
  incomeReceivedInr: number;
  totalExpensesDueInr: number;
  expensesPaidInr: number;
  netCashSurplusInr: number;
  outstandingReceivablesInr: number;
  outstandingPayablesInr: number;
  pendingPaymentsTotalInr: number;
  cashSurplusMarginPct: number | null;
  milkSalesValueInr: number;
  feedExpensesInr: number;
  veterinaryExpensesInr: number;
  transactionCount: number;
}

export type FinancialReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'income'
  | 'expense'
  | 'outstanding'
  | 'complete';

export interface FinancialReport {
  reportType: FinancialReportType;
  from: string;
  to: string;
  generatedAt: string;
  summary: DairyFinanceSummary;
  incomeByCategory: Array<{ category: FinanceCategory; amountInr: number; pct: number }>;
  expenseByCategory: Array<{ category: FinanceCategory; amountInr: number; pct: number }>;
  transactions: DairyFinanceTransaction[];
}
