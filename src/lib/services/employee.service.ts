import { db } from "@/lib/db";
import type {
  EmployeeDocumentType,
  EmploymentStatus,
  Prisma,
  SalaryTransactionType,
} from "@prisma/client";
import {
  createPresignedDownloadUrl,
  deleteR2Object,
  isR2Configured,
} from "@/lib/storage/r2";
import type {
  employeeInputSchema,
  salaryTransactionInputSchema,
} from "@/lib/validation/employee";
import type { z } from "zod";

async function generateEmployeeCode(): Promise<string> {
  const count = await db.employee.count();
  return `EMP-${String(count + 1).padStart(4, "0")}`;
}

export function getExpiryStatus(expiresAt: Date | null): "valid" | "expiring" | "expired" | "none" {
  if (!expiresAt) return "none";
  const now = Date.now();
  const exp = expiresAt.getTime();
  if (exp < now) return "expired";
  const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;
  if (exp - now <= sixtyDaysMs) return "expiring";
  return "valid";
}

export async function listEmployees(params: {
  search?: string;
  department?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 20));
  const q = params.search?.trim() ?? "";

  const where: Prisma.EmployeeWhereInput = {
    AND: [
      params.department && params.department !== "all"
        ? { department: params.department }
        : {},
      params.status && params.status !== "all"
        ? { employmentStatus: params.status as EmploymentStatus }
        : {},
      q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { employeeCode: { contains: q, mode: "insensitive" } },
              { passportNumber: { contains: q, mode: "insensitive" } },
              { mobileNumber: { contains: q, mode: "insensitive" } },
              { jobDesignation: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const sixtyDaysFromNow = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

  const [
    total,
    items,
    activeCount,
    expiringDocsCount,
    activeSalaryAgg,
    deptGroups,
  ] = await Promise.all([
    db.employee.count({ where }),
    db.employee.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: {
          select: { documents: { where: { isCurrent: true } } },
        },
        documents: {
          where: {
            isCurrent: true,
          },
          select: {
            documentType: true,
            documentNumber: true,
            title: true,
            expiresAt: true,
          },
        },
        salaryTransactions: {
          select: {
            transactionType: true,
            amount: true,
          },
        },
      },
    }),
    db.employee.count({ where: { employmentStatus: "ACTIVE" } }),
    db.employeeDocument.count({
      where: {
        isCurrent: true,
        expiresAt: { lte: sixtyDaysFromNow },
      },
    }),
    db.employee.aggregate({
      where: { employmentStatus: { in: ["ACTIVE", "PROBATION", "ON_LEAVE"] } },
      _sum: { totalMonthlySalary: true },
    }),
    db.employee.groupBy({ by: ["department"] }),
  ]);

  const r2Ready = isR2Configured();

  const mappedItems = await Promise.all(
    items.map(async (e) => {
      let photoUrl: string | null = null;
      if (r2Ready && e.photoR2Key) {
        try {
          photoUrl = await createPresignedDownloadUrl({
            key: e.photoR2Key,
            expiresInSeconds: 180,
          });
        } catch {
          photoUrl = null;
        }
      }

      const emiratesIdDoc = e.documents.find(
        (d) =>
          d.documentType === "EMIRATES_ID" &&
          Boolean(d.documentNumber && d.documentNumber.trim())
      );

      const expiringAlerts = e.documents
        .filter((d) => {
          if (!d.expiresAt) return false;
          const st = getExpiryStatus(d.expiresAt);
          return st === "expiring" || st === "expired";
        })
        .map((d) => {
          const exp = d.expiresAt!;
          const daysRemaining = Math.ceil(
            (exp.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
          );
          return {
            documentType: d.documentType,
            title: d.title,
            expiresAt: exp.toISOString(),
            daysRemaining,
            status: daysRemaining < 0 ? ("expired" as const) : ("expiring" as const),
          };
        });

      const previousBalanceNum = Number(e.previousSalaryBalance);
      let totalAdditions = 0;
      let totalDeductions = 0;
      let totalPayments = 0;
      for (const tx of e.salaryTransactions) {
        const amt = Number(tx.amount);
        if (tx.transactionType === "ADDITION") totalAdditions += amt;
        else if (tx.transactionType === "DEDUCTION") totalDeductions += amt;
        else if (tx.transactionType === "PAYMENT") totalPayments += amt;
      }
      const netBalance = Number(
        (
          previousBalanceNum +
          totalAdditions -
          totalDeductions -
          totalPayments
        ).toFixed(2)
      );

      return {
        id: e.id,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        photoUrl,
        passportNumber: e.passportNumber,
        emiratesIdNumber: emiratesIdDoc?.documentNumber ?? null,
        nationality: e.nationality,
        mobileNumber: e.mobileNumber,
        jobDesignation: e.jobDesignation,
        department: e.department,
        employmentStatus: e.employmentStatus,
        basicSalary: Number(e.basicSalary),
        allowances: Number(e.allowances),
        totalMonthlySalary: Number(e.totalMonthlySalary),
        previousSalaryBalance: previousBalanceNum,
        netBalance,
        joiningDate: e.joiningDate.toISOString(),
        documentsCount: e._count.documents,
        expiringAlerts,
      };
    })
  );

  return {
    items: mappedItems,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    departments: deptGroups.map((d) => d.department),
    summary: {
      activeCount,
      expiringDocsCount,
      monthlyPayrollAed: Number(activeSalaryAgg._sum.totalMonthlySalary ?? 0),
    },
  };
}

export async function getEmployeeById(id: string) {
  const employee = await db.employee.findUnique({
    where: { id },
    include: {
      documents: {
        orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
      },
      salaryTransactions: {
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!employee) return null;

  const r2Ready = isR2Configured();
  let photoUrl: string | null = null;
  if (r2Ready && employee.photoR2Key) {
    try {
      photoUrl = await createPresignedDownloadUrl({
        key: employee.photoR2Key,
        expiresInSeconds: 180,
      });
    } catch {
      photoUrl = null;
    }
  }

  const documents = await Promise.all(
    employee.documents.map(async (doc) => {
      let previewUrl: string | null = null;
      let downloadUrl: string | null = null;
      if (r2Ready && doc.r2Key) {
        try {
          [previewUrl, downloadUrl] = await Promise.all([
            createPresignedDownloadUrl({
              key: doc.r2Key,
              expiresInSeconds: 180,
            }),
            createPresignedDownloadUrl({
              key: doc.r2Key,
              expiresInSeconds: 180,
              downloadFileName: doc.fileName,
            }),
          ]);
        } catch {
          previewUrl = null;
          downloadUrl = null;
        }
      }

      return {
        id: doc.id,
        documentType: doc.documentType,
        title: doc.title,
        documentNumber: doc.documentNumber,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        issuedAt: doc.issuedAt?.toISOString() ?? null,
        expiresAt: doc.expiresAt?.toISOString() ?? null,
        expiryStatus: getExpiryStatus(doc.expiresAt),
        isCurrent: doc.isCurrent,
        replacedById: doc.replacedById,
        notes: doc.notes,
        previewUrl,
        downloadUrl,
        createdAt: doc.createdAt.toISOString(),
      };
    })
  );

  const salaryTransactions = employee.salaryTransactions.map((t) => ({
    id: t.id,
    employeeId: t.employeeId,
    transactionType: t.transactionType,
    reason: t.reason,
    amount: Number(t.amount),
    transactionDate: t.transactionDate.toISOString(),
    notes: t.notes,
    createdAt: t.createdAt.toISOString(),
  }));

  const balanceSummary = computeEmployeeBalanceSummary(
    Number(employee.totalMonthlySalary),
    Number(employee.previousSalaryBalance),
    salaryTransactions
  );

  return {
    id: employee.id,
    employeeCode: employee.employeeCode,
    photoR2Key: employee.photoR2Key,
    photoUrl,
    fullName: employee.fullName,
    passportNumber: employee.passportNumber,
    nationality: employee.nationality,
    dateOfBirth: employee.dateOfBirth?.toISOString() ?? null,
    mobileNumber: employee.mobileNumber,
    emergencyContact: employee.emergencyContact,
    joiningDate: employee.joiningDate.toISOString(),
    jobDesignation: employee.jobDesignation,
    department: employee.department,
    employmentStatus: employee.employmentStatus,
    basicSalary: Number(employee.basicSalary),
    allowances: Number(employee.allowances),
    totalMonthlySalary: Number(employee.totalMonthlySalary),
    previousSalaryBalance: Number(employee.previousSalaryBalance),
    bankName: employee.bankName,
    iban: employee.iban,
    createdAt: employee.createdAt.toISOString(),
    updatedAt: employee.updatedAt.toISOString(),
    documents,
    salaryTransactions,
    balanceSummary,
  };
}

function isSalaryCountedStatus(status: EmploymentStatus): boolean {
  return status !== "RESIGNED" && status !== "TERMINATED";
}

export async function createEmployee(
  input: z.infer<typeof employeeInputSchema>
) {
  const employeeCode = await generateEmployeeCode();
  const totalMonthlySalary = isSalaryCountedStatus(input.employmentStatus)
    ? Number((input.basicSalary + input.allowances).toFixed(2))
    : 0;

  return db.employee.create({
    data: {
      employeeCode,
      fullName: input.fullName,
      passportNumber: input.passportNumber,
      nationality: input.nationality,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      mobileNumber: input.mobileNumber,
      emergencyContact: input.emergencyContact || null,
      joiningDate: new Date(input.joiningDate),
      jobDesignation: input.jobDesignation,
      department: input.department,
      employmentStatus: input.employmentStatus,
      basicSalary: input.basicSalary,
      allowances: input.allowances,
      totalMonthlySalary,
      previousSalaryBalance: input.previousSalaryBalance ?? 0,
      bankName: input.bankName || null,
      iban: input.iban || null,
    },
  });
}

export async function updateEmployee(
  id: string,
  input: z.infer<typeof employeeInputSchema>
) {
  const totalMonthlySalary = isSalaryCountedStatus(input.employmentStatus)
    ? Number((input.basicSalary + input.allowances).toFixed(2))
    : 0;

  return db.employee.update({
    where: { id },
    data: {
      fullName: input.fullName,
      passportNumber: input.passportNumber,
      nationality: input.nationality,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      mobileNumber: input.mobileNumber,
      emergencyContact: input.emergencyContact || null,
      joiningDate: new Date(input.joiningDate),
      jobDesignation: input.jobDesignation,
      department: input.department,
      employmentStatus: input.employmentStatus,
      basicSalary: input.basicSalary,
      allowances: input.allowances,
      totalMonthlySalary,
      previousSalaryBalance: input.previousSalaryBalance ?? 0,
      bankName: input.bankName || null,
      iban: input.iban || null,
    },
  });
}

export async function saveEmployeeDocumentRecord(params: {
  employeeId: string;
  documentType: EmployeeDocumentType;
  title: string;
  documentNumber?: string;
  r2Key: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  issuedAt?: string;
  expiresAt?: string;
  notes?: string;
  replaceDocumentId?: string | null;
}) {
  return db.$transaction(async (tx) => {
    const created = await tx.employeeDocument.create({
      data: {
        employeeId: params.employeeId,
        documentType: params.documentType,
        title: params.title,
        documentNumber: params.documentNumber || null,
        r2Key: params.r2Key,
        fileName: params.fileName,
        mimeType: params.mimeType,
        fileSize: params.fileSize,
        issuedAt: params.issuedAt ? new Date(params.issuedAt) : null,
        expiresAt: params.expiresAt ? new Date(params.expiresAt) : null,
        isCurrent: true,
        notes: params.notes || null,
      },
    });

    if (params.documentType === "PHOTO") {
      await tx.employeeDocument.updateMany({
        where: {
          employeeId: params.employeeId,
          documentType: "PHOTO",
          id: { not: created.id },
          isCurrent: true,
        },
        data: { isCurrent: false, replacedById: created.id },
      });
      await tx.employee.update({
        where: { id: params.employeeId },
        data: { photoR2Key: params.r2Key },
      });
    } else if (params.replaceDocumentId) {
      await tx.employeeDocument.update({
        where: {
          id: params.replaceDocumentId,
          employeeId: params.employeeId,
        },
        data: {
          isCurrent: false,
          replacedById: created.id,
        },
      });
    }

    return created;
  });
}

export async function deleteEmployeeDocument(
  employeeId: string,
  documentId: string
) {
  const doc = await db.employeeDocument.findUnique({
    where: { id: documentId, employeeId },
  });
  if (!doc) {
    throw new Error("NOT_FOUND");
  }

  if (isR2Configured() && doc.r2Key) {
    await deleteR2Object(doc.r2Key);
  }

  await db.$transaction(async (tx) => {
    await tx.employeeDocument.delete({ where: { id: documentId } });
    if (doc.documentType === "PHOTO" && doc.isCurrent) {
      await tx.employee.update({
        where: { id: employeeId },
        data: { photoR2Key: null },
      });
    }
  });
}

export function computeEmployeeBalanceSummary(
  baseSalary: number,
  previousBalance: number,
  transactions: Array<{ transactionType: SalaryTransactionType; amount: number }>
) {
  let totalDeductions = 0;
  let totalAdditions = 0;
  let totalPayments = 0;

  for (const tx of transactions) {
    if (tx.transactionType === "DEDUCTION") {
      totalDeductions += tx.amount;
    } else if (tx.transactionType === "ADDITION") {
      totalAdditions += tx.amount;
    } else if (tx.transactionType === "PAYMENT") {
      totalPayments += tx.amount;
    }
  }

  const netBalance = Number(
    (
      previousBalance +
      totalAdditions -
      totalDeductions -
      totalPayments
    ).toFixed(2)
  );

  return {
    baseSalary: Number(baseSalary.toFixed(2)),
    previousBalance: Number(previousBalance.toFixed(2)),
    totalDeductions: Number(totalDeductions.toFixed(2)),
    totalAdditions: Number(totalAdditions.toFixed(2)),
    totalPayments: Number(totalPayments.toFixed(2)),
    netBalance,
  };
}

export async function createSalaryTransaction(
  employeeId: string,
  input: z.infer<typeof salaryTransactionInputSchema>
) {
  let created;
  try {
    created = await db.employeeSalaryTransaction.create({
      data: {
        employeeId,
        transactionType: input.transactionType,
        reason: input.reason,
        amount: input.amount,
        transactionDate: new Date(input.transactionDate),
        notes: input.notes || null,
      },
    });
  } catch (err) {
    const code =
      typeof err === "object" && err && "code" in err
        ? (err as { code?: string }).code
        : undefined;
    if (code === "P2003") {
      throw new Error("NOT_FOUND");
    }
    throw err;
  }

  return {
    id: created.id,
    employeeId: created.employeeId,
    transactionType: created.transactionType,
    reason: created.reason,
    amount: Number(created.amount),
    transactionDate: created.transactionDate.toISOString(),
    notes: created.notes,
    createdAt: created.createdAt.toISOString(),
  };
}

const SALARY_ROLLBACK_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

export function isWithinSalaryRollbackWindow(createdAt: Date): boolean {
  return Date.now() - createdAt.getTime() <= SALARY_ROLLBACK_WINDOW_MS;
}

export async function updateSalaryTransaction(
  employeeId: string,
  txId: string,
  input: z.infer<typeof salaryTransactionInputSchema>
) {
  const existing = await db.employeeSalaryTransaction.findUnique({
    where: { id: txId, employeeId },
  });
  if (!existing) {
    throw new Error("NOT_FOUND");
  }
  if (!isWithinSalaryRollbackWindow(existing.createdAt)) {
    throw new Error("ROLLBACK_EXPIRED");
  }

  const updated = await db.employeeSalaryTransaction.update({
    where: { id: txId },
    data: {
      transactionType: input.transactionType,
      reason: input.reason,
      amount: input.amount,
      transactionDate: new Date(input.transactionDate),
      notes: input.notes || null,
    },
  });

  return {
    id: updated.id,
    employeeId: updated.employeeId,
    transactionType: updated.transactionType,
    reason: updated.reason,
    amount: Number(updated.amount),
    transactionDate: updated.transactionDate.toISOString(),
    notes: updated.notes,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteSalaryTransaction(
  employeeId: string,
  txId: string
) {
  const existing = await db.employeeSalaryTransaction.findUnique({
    where: { id: txId, employeeId },
  });
  if (!existing) {
    throw new Error("NOT_FOUND");
  }
  if (!isWithinSalaryRollbackWindow(existing.createdAt)) {
    throw new Error("ROLLBACK_EXPIRED");
  }
  await db.employeeSalaryTransaction.delete({ where: { id: txId } });
}

export async function getEmployeeBalanceSheet(params?: {
  employeeId?: string;
  transactionType?: string;
  search?: string;
}) {
  const search = params?.search?.trim() ?? "";
  const employeeId =
    params?.employeeId && params.employeeId !== "ALL"
      ? params.employeeId
      : undefined;
  const transactionType =
    params?.transactionType && params.transactionType !== "ALL"
      ? (params.transactionType as SalaryTransactionType)
      : undefined;

  const employees = await db.employee.findMany({
    where: {
      ...(employeeId ? { id: employeeId } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: "insensitive" } },
              { employeeCode: { contains: search, mode: "insensitive" } },
              { jobDesignation: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { fullName: "asc" },
    include: {
      salaryTransactions: {
        orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  const employeeSummaries = employees.map((emp) => {
    const txs = emp.salaryTransactions.map((t) => ({
      transactionType: t.transactionType,
      amount: Number(t.amount),
    }));
    const summary = computeEmployeeBalanceSummary(
      Number(emp.totalMonthlySalary),
      Number(emp.previousSalaryBalance),
      txs
    );
    return {
      id: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      jobDesignation: emp.jobDesignation,
      employmentStatus: emp.employmentStatus,
      ...summary,
      transactionsCount: emp.salaryTransactions.length,
    };
  });

  const transactions = employees
    .flatMap((emp) =>
      emp.salaryTransactions
        .filter((t) => !transactionType || t.transactionType === transactionType)
        .map((t) => ({
          id: t.id,
          employeeId: emp.id,
          employeeName: emp.fullName,
          employeeCode: emp.employeeCode,
          jobDesignation: emp.jobDesignation,
          employmentStatus: emp.employmentStatus,
          transactionType: t.transactionType,
          reason: t.reason,
          amount: Number(t.amount),
          transactionDate: t.transactionDate.toISOString(),
          notes: t.notes,
          createdAt: t.createdAt.toISOString(),
        }))
    )
    .sort(
      (a, b) =>
        new Date(b.transactionDate).getTime() -
        new Date(a.transactionDate).getTime()
    );

  const totals = employeeSummaries.reduce(
    (acc, row) => ({
      baseSalary: Number((acc.baseSalary + row.baseSalary).toFixed(2)),
      previousBalance: Number(
        (acc.previousBalance + row.previousBalance).toFixed(2)
      ),
      totalDeductions: Number(
        (acc.totalDeductions + row.totalDeductions).toFixed(2)
      ),
      totalAdditions: Number(
        (acc.totalAdditions + row.totalAdditions).toFixed(2)
      ),
      totalPayments: Number(
        (acc.totalPayments + row.totalPayments).toFixed(2)
      ),
      netBalance: Number((acc.netBalance + row.netBalance).toFixed(2)),
    }),
    {
      baseSalary: 0,
      previousBalance: 0,
      totalDeductions: 0,
      totalAdditions: 0,
      totalPayments: 0,
      netBalance: 0,
    }
  );

  return {
    employeeSummaries,
    transactions,
    totals,
  };
}
