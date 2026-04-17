create table invoices (
  id uuid primary key,
  customer_id uuid not null,
  status text not null,
  due_at timestamptz not null,
  aging_bucket text not null default 'current'
);
