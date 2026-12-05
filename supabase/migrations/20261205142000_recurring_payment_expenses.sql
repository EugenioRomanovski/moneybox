alter table moneybox.recurring_paid add column if not exists expense_id uuid references moneybox.expenses(id) on delete cascade;
create unique index if not exists recurring_paid_expense_unique on moneybox.recurring_paid(expense_id) where expense_id is not null;
create or replace function public.mb_set_recurring_paid(p_recurring_id uuid, p_period_start date, p_paid boolean, p_spent_on date)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r moneybox.recurring%rowtype;
  e uuid;
begin
  if auth.uid() is null or p_paid is null or p_period_start is null or p_spent_on is null then raise exception 'invalid_payment'; end if;
  select * into r from moneybox.recurring where id=p_recurring_id and family_id=private.mb_family() for update;
  if not found then raise exception 'payment_not_found'; end if;
  select expense_id into e from moneybox.recurring_paid where recurring_id=r.id and period_start=p_period_start and family_id=r.family_id;
  if p_paid then
    if found then return; end if;
    if not r.active then raise exception 'payment_inactive'; end if;
    insert into moneybox.expenses(family_id,user_id,amount,category,note,spent_on)
      values(r.family_id,auth.uid(),r.amount,'recurring',left(r.title,200),p_spent_on) returning id into e;
    insert into moneybox.recurring_paid(recurring_id,period_start,family_id,expense_id)
      values(r.id,p_period_start,r.family_id,e);
  else
    delete from moneybox.recurring_paid where recurring_id=r.id and period_start=p_period_start and family_id=r.family_id;
    if e is not null then delete from moneybox.expenses where id=e and family_id=r.family_id; end if;
  end if;
end;
$$;
revoke all on function public.mb_set_recurring_paid(uuid,date,boolean,date) from public, anon;
grant execute on function public.mb_set_recurring_paid(uuid,date,boolean,date) to authenticated;
notify pgrst, 'reload schema';
