ALTER TABLE `external_receivable_payments`
  ADD COLUMN `transaction_id` VARCHAR(191) NULL AFTER `payment_account_id`;
