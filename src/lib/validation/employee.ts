import { z } from "zod";

export const employmentStatusEnum = z.enum([
  "ACTIVE",
  "PROBATION",
  "ON_LEAVE",
  "RESIGNED",
  "TERMINATED",
]);

export const employeeDocumentTypeEnum = z.enum([
  "PHOTO",
  "PASSPORT",
  "EMIRATES_ID",
  "VISA",
  "LABOUR_CONTRACT",
  "MEDICAL_INSURANCE",
  "OTHER",
]);

export const employeeInputSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  passportNumber: z.string().trim().min(3, "Passport number is required").max(60),
  nationality: z.string().trim().min(2, "Nationality is required").max(80),
  dateOfBirth: z.string().optional().default(""),
  mobileNumber: z.string().trim().min(7, "Mobile number is required").max(30),
  emergencyContact: z.string().trim().max(120).optional().default(""),
  joiningDate: z.string().min(4, "Joining date is required"),
  jobDesignation: z.string().trim().min(2, "Job designation is required").max(100),
  department: z.string().trim().max(80).optional().default("General"),
  employmentStatus: employmentStatusEnum.default("ACTIVE"),
  basicSalary: z.coerce.number().min(0, "Basic salary must be >= 0"),
  allowances: z.coerce.number().min(0, "Allowances must be >= 0").default(0),
  previousSalaryBalance: z.coerce
    .number()
    .min(0, "Previous salary balance must be >= 0")
    .default(0),
  bankName: z.string().trim().max(100).optional().default(""),
  iban: z.string().trim().max(50).optional().default(""),
});

export const employeeDocumentMetaSchema = z.object({
  documentType: employeeDocumentTypeEnum,
  title: z.string().trim().min(1, "Document title is required").max(140),
  documentNumber: z.string().trim().max(80).optional().default(""),
  issuedAt: z.string().optional().default(""),
  expiresAt: z.string().optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  replaceDocumentId: z.string().trim().optional().nullable(),
});

export const salaryTransactionTypeEnum = z.enum([
  "DEDUCTION",
  "ADDITION",
  "PAYMENT",
]);

export const salaryTransactionInputSchema = z.object({
  transactionType: salaryTransactionTypeEnum,
  reason: z.string().trim().min(2, "Reason is required").max(120),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  transactionDate: z.string().min(4, "Date is required"),
  notes: z.string().trim().max(500).optional().default(""),
});
