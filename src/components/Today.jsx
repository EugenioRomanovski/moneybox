import { useState } from 'react';
import { addDays } from '../lib/budget.js';
import { money, floorMoney, timeOf, plural, dayTitle } from '../lib/format.js';
import { category } from '../lib/categories.js';
import { Avatar, SwipeRow } from './ui.jsx';

function Ring({ spent, limit }) {
  const r = 100;
  const c = 2 * Math.PI * r;
  const over = limit <= 0 ? spent > 0 : spent > limit;
  const ratio = limit > 0 ? Math.min(spent / limit, 1) : over ? 1 : 0;
  const leftRatio = 1 - ratio;
  const color = over ? 'var(--red)' : leftRatio < 0.25 ? 'var(--orange)' : 'var(--green)';
  return (
    <svg viewBox="0 0 236 236" aria-hidden="true">
      <circle className="ring-track" cx="118" cy="118" r={r} fill="none" strokeWidth="22" />
      <circle className="ring-bar" cx="118" cy="118" r={r} fill="none" strokeWidth="22" strokeLinecap="round"
        stroke={color} strokeDasharray={c} strokeDashoffset={c * (over ? 0 : ratio)} />
    </svg>
  );
}

export function ExpenseRow({ e, currency, members, accounts = [], onEdit, onDelete, showDay }) {
  const c = category(e.category);
  const acc = e.account_id ? accounts.find((a) => a.id === e.account_id) : null;
  const who = members.length > 1 ? members.find((m) => m.user_id === e.user_id) : null;
  const row = (
    <button className="row" onClick={() => onEdit(e)}>
      <span className="icon" style={{ background: `${c.color}2e` }}>{c.emoji}</span>
      <div className="main">
        <div className="title">{e.note || c.name}</div>
        <div className="subtitle">
          {e.note ? `${c.name} · ` : ''}{showDay ? dayTitle(e.spent_on) : timeOf(e.created_at)}{acc ? ` · ${acc.title}` : ''}{who ? ` · ${who.display_name}` : ''}
        </div>
      </div>
      {who && <Avatar name={who.display_name} url={who.avatar_url} size={24} />}
      <div className="value">−{money(e.amount, currency)}</div>
    </button>
  );
  return onDelete ? <SwipeRow onDelete={() => onDelete(e)}>{row}</SwipeRow> : row;
}

export default function Today({ budget, monthMode, savings, expenses, currency, members, accounts, familyName, onAdd, onEdit, onDelete, goPayments, plan, savedPlan, today, onSavePlan }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState('');
  const [end, setEnd] = useState('');
  const t = plan ? { ...budget.today, limit: plan.limit, left: plan.left, spent: plan.dailySpent, carry: 0 } : budget.today;
  const openPlan = () => {
    setAmount(String(plan ? Math.max(0, plan.remaining + plan.spent) : Math.max(0, budget.leftTotal + budget.today.spent)));
    setEnd(plan?.end || addDays(today, 14));
    setEditing(true);
  };
  const noBudget = !plan && budget.income <= 0;
  const left = t.left;
  const todays = expenses.filter((e) => e.spent_on === t.date);
  const recent = expenses.filter((e) => e.spent_on < t.date).slice(0, 5);

  return (
    <div className="screen">
      <header className="nav">
        <div>
          <h1>Сегодня</h1>
          <div className="sub">{dayTitle(t.date) === 'Сегодня' ? new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()) : dayTitle(t.date)}{members.length > 1 ? ` · ${familyName}` : ''}</div>
        </div>
      </header>

      {noBudget && (
        <button className="banner glass" style={{ width: '100%', textAlign: 'left' }} onClick={goPayments}>
          <span className="icon">💡</span>
          <span style={{ flex: 1 }}>Добавьте доход и регулярные платежи — посчитаю, сколько можно тратить в день.</span>
          <span className="chev muted">›</span>
        </button>
      )}

      <section className="card glass hero">
        <div className="ring-wrap">
          <Ring spent={t.spent} limit={t.limit} />
          <div className="ring-center">
            <div className="cap">{left >= 0 ? 'Можно потратить' : 'Перерасход'}</div>
            <div className={`big${left < 0 ? ' neg' : ''}`} style={{ fontSize: floorMoney(Math.abs(left), currency).length > 9 ? 30 : undefined }}>{floorMoney(Math.abs(left), currency)}</div>
            <div className="small">потрачено {money(t.spent, currency)}{plan?.paidToday > 0 && <span> · без обязательных</span>}</div>
          </div>
        </div>
        <div className="stats">
          <div className="stat"><div className="k">Лимит дня</div><div className="v">{floorMoney(t.limit, currency)}</div></div>
          <div className="stat">
            <div className="k">Перенос</div>
            <div className={`v ${t.carry > 0.5 ? 'pos' : t.carry < -0.5 ? 'neg' : ''}`}>{money(Math.round(t.carry), currency, { sign: true })}</div>
          </div>
          <div className="stat">
            <div className="k">Завтра</div>
            <div className="v">{plan ? (plan.tomorrow === null ? '—' : floorMoney(plan.tomorrow, currency)) : budget.tomorrow ? floorMoney(budget.tomorrow.limit, currency) : '—'}</div>
          </div>
        </div>
      </section>

      {!plan && <p className="footnote" style={{ marginTop: -6 }}>
        База {floorMoney(budget.dailyBase, currency)} в день. Неизрасходованное сегодня перейдёт на завтра.
        До конца периода {budget.daysLeft} {plural(budget.daysLeft, 'день', 'дня', 'дней')}, в запасе {floorMoney(budget.leftTotal, currency)}.
        {monthMode === 'carry' && Math.abs(budget.carryIn) >= 1 && (
          <> С прошлого месяца {budget.carryIn > 0 ? 'перенесено' : 'перенесён перерасход'}{' '}
            <span className={budget.carryIn > 0 ? 'pos' : 'neg'}>{money(Math.round(budget.carryIn), currency, { sign: true })}</span> — уже учтено в базе.</>
        )}
        {monthMode === 'savings' && Math.abs(savings) >= 1 && (
          <> В копилке <span className={savings >= 0 ? 'pos' : 'neg'}>{money(Math.round(savings), currency)}</span>.</>
        )}
      </p>}
      <section className="card glass">
        <div className="section-title"><span>Период дневного лимита</span><button onClick={openPlan}>{plan ? 'Изменить' : 'Настроить'}</button></div>
        {plan ? <div>
          <p>До {new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(plan.end + 'T12:00:00'))} (не включая) · {plan.daysLeft} {plural(plan.daysLeft, 'день', 'дня', 'дней')}</p>
          <div className="row plain"><span className="main">Всего осталось</span><strong>{money(plan.remaining, currency)}</strong></div>
          <div className="row plain"><span className="main">Предстоящие платежи</span><strong>{money(plan.reserved, currency)}</strong></div>
          <div className="row plain"><span className="main">Свободно на период</span><strong className={plan.free < 0 ? 'neg' : 'pos'}>{money(plan.free, currency)}</strong></div>
          <div className="row plain"><span className="main">Можно потратить сегодня</span><strong>{money(plan.left, currency)}</strong></div>
        </div> : <p className="footnote">{savedPlan ? 'Выбранный период завершён. Используется обычный месячный лимит.' : 'По умолчанию — месячный бюджет.'}</p>}
        {editing && <form onSubmit={e => { e.preventDefault(); if (!Number.isFinite(Number(amount)) || Number(amount) < 0 || end <= today) return; onSavePlan({ start: today, end, amount: Number(amount) }); setEditing(false); }}>
          <label>Доступно на начало сегодняшнего дня<input className="input" type="number" min="0" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} /></label>
          <label>Следующая зарплата (дата не включается)<input className="input" type="date" min={addDays(today, 1)} required value={end} onChange={e => setEnd(e.target.value)} /></label>
          <button type="submit" className="btn">Сохранить</button>
          <button type="button" className="btn secondary" onClick={() => setEditing(false)}>Отмена</button>
        </form>}
        {savedPlan && <button className="btn secondary small" onClick={() => { onSavePlan(null); setEditing(false); }}>Вернуться к месячному лимиту</button>}
        <p className="footnote">Укажите всю доступную сумму, не вычитая обязательные платежи. Неоплаченные платежи до конца периода резервируются автоматически; после оплаты они учитываются как фактические расходы. Месячный учёт не меняется.</p>
      </section>

      <div className="section-title">
        <span>Траты сегодня</span>
        <button onClick={onAdd}>Добавить</button>
      </div>
      <div className="list glass">
        {todays.length === 0 ? (
          <div className="empty"><b>☀️</b>Сегодня ещё ничего не потрачено</div>
        ) : todays.map((e) => <ExpenseRow key={e.id} e={e} currency={currency} members={members} accounts={accounts} onEdit={onEdit} onDelete={onDelete} />)}
      </div>

      {recent.length > 0 && (
        <>
          <div className="section-title"><span>Недавние</span></div>
          <div className="list glass">
            {recent.map((e) => <ExpenseRow key={e.id} e={e} currency={currency} members={members} accounts={accounts} onEdit={onEdit} onDelete={onDelete} showDay />)}
          </div>
        </>
      )}
    </div>
  );
}
