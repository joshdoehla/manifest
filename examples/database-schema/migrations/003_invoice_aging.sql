alter table invoices
add column aging_bucket text not null default 'current';
