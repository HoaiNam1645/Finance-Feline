import { prisma } from "@/lib/prisma";

const WALLET_STARTED_AT = new Date("2026-11-12T00:00:00+07:00");

export type UserUsdWalletEntry = {
  id: string;
  sourceType: "CONVERSION" | "TRANSACTION";
  direction: "IN" | "OUT";
  title: string;
  amount: number;
  currencyCode: "USD" | "VND";
  balanceAfter: number;
  occurredAt: string;
  status: string;
  reference: string | null;
  note: string | null;
  paymentAccountName: string | null;
  requestedUsd: number | null;
  receivedVnd: number | null;
};

export type UserUsdWallet = {
  userId: string;
  fullName: string;
  email: string;
  balanceUsd: number;
  balanceVnd: number;
  totalInUsd: number;
  totalInVnd: number;
  totalOutUsd: number;
  totalOutVnd: number;
  conversionHistory: UserUsdWalletEntry[];
  transactionHistory: UserUsdWalletEntry[];
};

export async function getUsdWalletsByRole(roleCode: "ADMIN" | "ACCOUNTANT"): Promise<UserUsdWallet[]> {
  const owners = await prisma.user.findMany({
    where: { roles: { some: { role: { code: roleCode } } } },
    orderBy: { fullName: "asc" },
    select: { id: true, fullName: true, email: true },
  });
  if (!owners.length) return [];

  const ownerIds = owners.map((owner) => owner.id);
  const [conversions, expenses] = await Promise.all([
    prisma.currencyConversion.findMany({
      where: {
        createdBy: { in: ownerIds },
        status: "SUCCEEDED",
        actualReceivedUsd: { not: null },
      },
      select: {
        id: true,
        createdBy: true,
        amountUsd: true,
        actualReceivedUsd: true,
        amountVnd: true,
        walletName: true,
        notes: true,
        receiveTransactionId: true,
        decidedAt: true,
        createdAt: true,
      },
    }),
    prisma.transaction.findMany({
      where: {
        currencyCode: { in: ["USD", "VND"] },
        affectsWallet: true,
        createdAt: { gte: WALLET_STARTED_AT },
        OR: [
          { approvedBy: { in: ownerIds } },
          { approvedBy: null, createdBy: { in: ownerIds } },
        ],
      },
      select: {
        id: true,
        direction: true,
        createdBy: true,
        approvedBy: true,
        amountOriginal: true,
        currencyCode: true,
        description: true,
        transactionRef: true,
        transactionDate: true,
        status: true,
        paymentAccount: { select: { accountName: true, bankName: true, accountNumber: true } },
        purchaseRequest: { select: { title: true } },
      },
    }),
  ]);

  return owners.map((owner) => {
    const rawEntries: Omit<UserUsdWalletEntry, "balanceAfter">[] = [
      ...conversions
        .filter((conversion) => conversion.createdBy === owner.id && conversion.actualReceivedUsd != null)
        .map((conversion) => ({
          id: conversion.id,
          sourceType: "CONVERSION" as const,
          direction: "IN" as const,
          title: `Quy đổi #${conversion.id.slice(-6).toUpperCase()}`,
          amount: Number(conversion.actualReceivedUsd),
          currencyCode: "USD" as const,
          occurredAt: (conversion.decidedAt ?? conversion.createdAt).toISOString(),
          status: "SUCCEEDED",
          reference: conversion.receiveTransactionId,
          note: conversion.notes,
          paymentAccountName: conversion.walletName,
          requestedUsd: Number(conversion.amountUsd),
          receivedVnd: Number(conversion.amountVnd),
        })),
      ...expenses
        .filter((transaction) => (transaction.approvedBy ?? transaction.createdBy) === owner.id)
        .map((transaction) => ({
          id: transaction.id,
          sourceType: "TRANSACTION" as const,
          direction: transaction.direction,
          title: transaction.purchaseRequest?.title ?? transaction.description.split("\n")[0] ?? "Giao dịch chi",
          amount: Number(transaction.amountOriginal),
          currencyCode: transaction.currencyCode as "USD" | "VND",
          occurredAt: transaction.transactionDate.toISOString(),
          status: transaction.status,
          reference: transaction.transactionRef,
          note: transaction.description,
          paymentAccountName: transaction.paymentAccount
            ? `${transaction.paymentAccount.accountName} - ${transaction.paymentAccount.bankName} ${transaction.paymentAccount.accountNumber}`
            : null,
          requestedUsd: null,
          receivedVnd: null,
        })),
    ].sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());

    const runningBalance = { USD: 0, VND: 0 };
    const entriesWithBalance = rawEntries.map((entry) => {
      if (entry.direction === "IN") runningBalance[entry.currencyCode] += entry.amount;
      if (entry.direction === "OUT") runningBalance[entry.currencyCode] -= entry.amount;
      return { ...entry, balanceAfter: runningBalance[entry.currencyCode] };
    });
    const total = (currencyCode: "USD" | "VND", direction: "IN" | "OUT") =>
      rawEntries
        .filter((entry) => entry.currencyCode === currencyCode && entry.direction === direction)
        .reduce((sum, entry) => sum + entry.amount, 0);
    const totalInUsd = total("USD", "IN");
    const totalInVnd = total("VND", "IN");
    const totalOutUsd = total("USD", "OUT");
    const totalOutVnd = total("VND", "OUT");

    return {
      userId: owner.id,
      fullName: owner.fullName,
      email: owner.email,
      balanceUsd: totalInUsd - totalOutUsd,
      balanceVnd: totalInVnd - totalOutVnd,
      totalInUsd,
      totalInVnd,
      totalOutUsd,
      totalOutVnd,
      conversionHistory: entriesWithBalance
        .filter((entry) => entry.sourceType === "CONVERSION")
        .reverse(),
      transactionHistory: entriesWithBalance
        .filter((entry) => entry.sourceType === "TRANSACTION")
        .reverse(),
    };
  });
}
