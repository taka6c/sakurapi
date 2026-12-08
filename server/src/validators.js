import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;

export const accountSchema = z.object({
  name: z.string().trim().min(1, 'Nama dompet wajib diisi').max(60),
  owner: z.string().trim().min(1).max(40).optional().default('Taka'),
  provider: z.string().trim().max(50).optional().default(''),
  type: z.enum(['bank', 'ewallet', 'cash', 'credit', 'savings']),
  balance: z.coerce.number().finite('Saldo harus berupa angka valid').default(0),
  credit_limit: z.coerce.number().finite().min(0).optional().default(0),
  color_theme: z.string().trim().min(1).max(30).optional().default('sage'),
  note: z.string().trim().max(200).optional().default(''),
  sort_order: z.coerce.number().int().optional().default(0)
});

export const accountUpdateSchema = accountSchema.partial();

export const transactionSchema = z.object({
  type: z.enum(['expense', 'income', 'transfer', 'savings']),
  amount: z.coerce.number().finite().positive('Nominal harus lebih dari 0'),
  category: z.string().trim().min(1, 'Kategori wajib dipilih').max(50),
  account_id: z.string().trim().min(1, 'Dompet sumber wajib dipilih'),
  to_account_id: z.string().trim().nullable().optional().default(null),
  goal_id: z.string().trim().nullable().optional().default(null),
  note: z.string().trim().max(240).optional().default(''),
  occurred_at: z.string().trim().optional(),
  occurred_date: z.string().trim().regex(dateRegex, 'Format tanggal harus YYYY-MM-DD').optional()
}).superRefine((data, ctx) => {
  if (data.type === 'transfer') {
    if (!data.to_account_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Dompet tujuan wajib dipilih untuk transfer',
        path: ['to_account_id']
      });
    } else if (data.to_account_id === data.account_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Dompet asal dan tujuan tidak boleh sama',
        path: ['to_account_id']
      });
    }
  }
  if (data.type === 'savings' && !data.goal_id) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Target tabungan wajib dipilih',
      path: ['goal_id']
    });
  }
});

export const budgetSchema = z.object({
  month: z.string().trim().regex(monthRegex, 'Format bulan harus YYYY-MM'),
  category: z.string().trim().min(1, 'Kategori anggaran wajib diisi').max(50),
  amount_limit: z.coerce.number().finite().positive('Batas anggaran harus lebih dari 0')
});

export const goalSchema = z.object({
  name: z.string().trim().min(1, 'Nama target wajib diisi').max(80),
  icon: z.string().trim().min(1).max(30).optional().default('shield'),
  color: z.string().trim().min(1).max(30).optional().default('sage'),
  target_amount: z.coerce.number().finite().positive('Target dana harus lebih dari 0'),
  saved_amount: z.coerce.number().finite().min(0).optional().default(0),
  deadline: z.string().trim().max(20).optional().default(''),
  priority: z.enum(['tinggi', 'sedang', 'rendah']).optional().default('sedang'),
  status: z.enum(['active', 'completed', 'archived']).optional().default('active'),
  note: z.string().trim().max(240).optional().default('')
});

export const goalUpdateSchema = goalSchema.partial();

export const goalContributeSchema = z.object({
  amount: z.coerce.number().finite().positive('Nominal setoran harus lebih dari 0'),
  account_id: z.string().trim().min(1, 'Pilih dompet sumber dana'),
  note: z.string().trim().max(200).optional().default(''),
  occurred_date: z.string().trim().regex(dateRegex).optional()
});

export const settingsUpdateSchema = z.object({
  profile_name: z.string().trim().min(1).max(60).optional(),
  profile_initials: z.string().trim().min(1).max(4).optional(),
  profile_avatar: z.string().max(500000).optional(),
  daily_budget_limit: z.coerce.number().finite().min(0).optional(),
  daily_alarm_enabled: z.boolean().optional(),
  daily_alarm_warning_80: z.boolean().optional(),
  daily_alarm_sound: z.enum(['chime', 'bell', 'alert']).optional(),
  daily_alarm_volume: z.coerce.number().min(0).max(1).optional(),
  sheets_mode: z.enum(['none', 'apps_script', 'sheets_api']).optional(),
  sheets_webhook_url: z.string().trim().max(500).optional(),
  sheets_api_token: z.string().trim().max(256).optional(),
  sheets_spreadsheet_id: z.string().trim().max(200).optional(),
  sheets_service_email: z.string().trim().max(200).optional(),
  sheets_private_key: z.string().max(10000).optional(),
  sheets_auto_sync: z.boolean().optional(),
  wallet_owners: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  custom_expense_categories: z.array(z.string().trim().min(1).max(50)).max(60).optional(),
  custom_income_categories: z.array(z.string().trim().min(1).max(50)).max(60).optional()
});
