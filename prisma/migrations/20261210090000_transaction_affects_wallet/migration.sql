ALTER TABLE `transactions`
  ADD COLUMN `affects_wallet` BOOLEAN NOT NULL DEFAULT false AFTER `payment_account_id`;
