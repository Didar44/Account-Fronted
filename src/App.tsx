import { useEffect, useMemo, useState } from "react";
import "./App.css";


const API_URL = "https://account-backend-u1mx.onrender.com";

type TransactionType = "INCOME" | "EXPENSE";

type AuthResponse = {
  token: string;
  tokenType: string;
  expiresIn: number;
};

type Account = {
  id: number;
  name: string;
  initialBalance: number;
  currency: string;
  currentBalance: number;
};

type Transaction = {
  id: number;
  accountId: number;
  accountName: string;
  amount: number;
  date: string;
  type: TransactionType;
  category: string;
  comment?: string;
};

const currencies = ["KZT", "USD", "EUR", "RUB", "TRY", "CNY", "AED"];

const defaultCategories: Record<TransactionType, string[]> = {
  EXPENSE: [
    "Еда",
    "Продукты",
    "Кафе и рестораны",
    "Кофе",
    "Транспорт",
    "Такси",
    "Топливо",
    "Дом",
    "Аренда",
    "Коммунальные услуги",
    "Интернет",
    "Мобильная связь",
    "Одежда",
    "Обувь",
    "Здоровье",
    "Аптека",
    "Спорт",
    "Образование",
    "Развлечения",
    "Кино",
    "Путешествия",
    "Подарки",
    "Семья",
    "Подписки",
    "Кредит",
    "Налоги",
    "Ремонт",
    "Другое",
  ],
  INCOME: [
    "Зарплата",
    "Аванс",
    "Премия",
    "Фриланс",
    "Бизнес",
    "Продажи",
    "Инвестиции",
    "Дивиденды",
    "Кэшбэк",
    "Возврат",
    "Подарок",
    "Подработка",
    "Стипендия",
    "Перевод",
    "Бонус",
    "Другое",
  ],
};

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  const [username, setUsername] = useState("Ale");
  const [surname, setSurname] = useState("Ivanov");
  const [email, setEmail] = useState("alex@example.com");
  const [password, setPassword] = useState("password123");

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<string[]>(defaultCategories.EXPENSE);

  const [accountName, setAccountName] = useState("Kaspi");
  const [initialBalance, setInitialBalance] = useState(0);
  const [currency, setCurrency] = useState("KZT");

  const [selectedAccountId, setSelectedAccountId] = useState<number | "">("");
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [category, setCategory] = useState(defaultCategories.EXPENSE[0]);
  const [comment, setComment] = useState("");
  const [amount, setAmount] = useState(1000);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [filterCategory, setFilterCategory] = useState("");
  const [apiSum, setApiSum] = useState<number | null>(null);

  const [statStartDate, setStatStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [statEndDate, setStatEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [message, setMessage] = useState("");

  const isLoggedIn = Boolean(token);

  const selectedAccount = accounts.find((account) => account.id === selectedAccountId);

  const balanceByCurrency = useMemo(() => {
    return accounts.reduce<Record<string, number>>((result, account) => {
      result[account.currency] = (result[account.currency] || 0) + account.currentBalance;
      return result;
    }, {});
  }, [accounts]);

  const periodTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      return transaction.date >= statStartDate && transaction.date <= statEndDate;
    });
  }, [transactions, statStartDate, statEndDate]);

  const periodStats = useMemo(() => {
    const result: Record<string, { income: number; expense: number; total: number }> = {};

    for (const transaction of periodTransactions) {
      const account = accounts.find((item) => item.id === transaction.accountId);
      const transactionCurrency = account?.currency || "KZT";

      if (!result[transactionCurrency]) {
        result[transactionCurrency] = { income: 0, expense: 0, total: 0 };
      }

      if (transaction.type === "INCOME") {
        result[transactionCurrency].income += transaction.amount;
        result[transactionCurrency].total += transaction.amount;
      } else {
        result[transactionCurrency].expense += transaction.amount;
        result[transactionCurrency].total -= transaction.amount;
      }
    }

    return result;
  }, [periodTransactions, accounts]);

  async function request<T>(url: string, options: RequestInit = {}, withAuth = true): Promise<T> {
    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(withAuth && token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `Ошибка: ${response.status}`);
    }

    return response.json();
  }

  async function handleAuth() {
    try {
      setMessage("");

      const url = authMode === "login" ? "/auth/login" : "/auth/register";
      const body = authMode === "login"
        ? { email, password }
        : { username, surname, email, password };

      const data = await request<AuthResponse>(url, {
        method: "POST",
        body: JSON.stringify(body),
      }, false);

      localStorage.setItem("token", data.token);
      setToken(data.token);
      setMessage("Успешно вошли");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ошибка авторизации");
    }
  }

  async function loadAccounts() {
    const data = await request<Account[]>("/accounts");
    setAccounts(data);

    if (data.length > 0 && selectedAccountId === "") {
      setSelectedAccountId(data[0].id);
    }
  }

  async function loadTransactions() {
    const data = await request<Transaction[]>("/account/expenses");
    setTransactions(data);
  }

  async function loadSum() {
    const data = await request<number>("/account/sum");
    setApiSum(data);
  }

  async function loadCategories(nextType = type) {
    try {
      const data = await request<string[]>(`/account/categories?type=${nextType}`);
      const list = data.length > 0 ? data : defaultCategories[nextType];
      setCategories(list);
      setCategory(list[0] || "");
    } catch {
      setCategories(defaultCategories[nextType]);
      setCategory(defaultCategories[nextType][0]);
    }
  }

  async function loadByCategory() {
    if (!filterCategory) {
      await loadTransactions();
      return;
    }

    const data = await request<Transaction[]>(
      `/account/expenses/by-category?category=${encodeURIComponent(filterCategory)}`,
    );

    setTransactions(data);
  }

  async function loadData() {
    try {
      await loadAccounts();
      await loadTransactions();
      await loadSum();
      await loadCategories();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ошибка загрузки данных");
    }
  }

  async function createAccount() {
    try {
      setMessage("");

      await request<Account>("/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: accountName,
          initialBalance,
          currency,
        }),
      });

      setAccountName("");
      setInitialBalance(0);

      await loadAccounts();
      await loadSum();

      setMessage("Счёт создан");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ошибка создания счёта");
    }
  }

  async function addTransaction() {
    try {
      setMessage("");

      if (!selectedAccountId) {
        setMessage("Сначала создай или выбери счёт");
        return;
      }

      await request<Transaction>("/account/add", {
        method: "POST",
        body: JSON.stringify({
          accountId: selectedAccountId,
          type,
          category,
          amount,
          date,
          comment,
        }),
      });

      setComment("");
      setAmount(0);

      await loadAccounts();
      await loadTransactions();
      await loadSum();
      await loadCategories(type);

      setMessage("Транзакция добавлена");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ошибка добавления транзакции");
    }
  }

  function changeType(nextType: TransactionType) {
    setType(nextType);
    loadCategories(nextType);
  }

  function logout() {
    localStorage.removeItem("token");
    setToken("");
    setAccounts([]);
    setTransactions([]);
    setMessage("Вы вышли из аккаунта");
  }

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  if (!isLoggedIn) {
    return (
      <div className="page">
        <div className="card auth-card">
          <h1>Account App</h1>
          <p className="muted">Войди или зарегистрируйся</p>

          <div className="tabs">
            <button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>
              Login
            </button>
            <button className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>
              Register
            </button>
          </div>

          {authMode === "register" && (
            <>
              <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
              <input placeholder="Surname" value={surname} onChange={(e) => setSurname(e.target.value)} />
            </>
          )}

          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />

          <button className="primary" onClick={handleAuth}>
            {authMode === "login" ? "Войти" : "Создать аккаунт"}
          </button>

          {message && <p className="message">{message}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="header">
        <div>
          <h1>Account Dashboard</h1>
          <p className="muted">Доходы, расходы и счета</p>
        </div>

        <button onClick={logout}>Выйти</button>
      </header>

      {message && <div className="alert">{message}</div>}

      <section className="summary">
        {Object.entries(balanceByCurrency).map(([itemCurrency, balance]) => (
          <div className="card" key={itemCurrency}>
            <p className="muted">Баланс {itemCurrency}</p>
            <h2>{balance} {itemCurrency}</h2>
          </div>
        ))}

        

        <div className="card">
          <p className="muted">Транзакций</p>
          <h2>{transactions.length}</h2>
        </div>
      </section>

      <main className="grid">
        <section className="card">
          <h2>Создать счёт</h2>

          <input placeholder="Название счёта" value={accountName} onChange={(e) => setAccountName(e.target.value)} />

          <input
            placeholder="Начальный баланс"
            type="number"
            value={initialBalance}
            onChange={(e) => setInitialBalance(Number(e.target.value))}
          />

          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {currencies.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          <button className="primary" onClick={createAccount}>Добавить счёт</button>
        </section>

        <section className="card">
          <h2>Добавить доход / расход</h2>

          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">Выбери счёт</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} — {account.currentBalance} {account.currency}
              </option>
            ))}
          </select>

          <select value={type} onChange={(e) => changeType(e.target.value as TransactionType)}>
            <option value="EXPENSE">Расход</option>
            <option value="INCOME">Доход</option>
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          <textarea
            placeholder="Комментарий"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          <input placeholder="Сумма" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />

          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />

          <button className="primary" onClick={addTransaction}>
            Добавить транзакцию {selectedAccount ? `в ${selectedAccount.currency}` : ""}
          </button>
        </section>
      </main>

      <section className="card">
        <h2>Статистика за период</h2>

        <input type="date" value={statStartDate} onChange={(e) => setStatStartDate(e.target.value)} />
        <input type="date" value={statEndDate} onChange={(e) => setStatEndDate(e.target.value)} />

        <div className="stat-grid">
          {Object.entries(periodStats).map(([itemCurrency, stat]) => (
            <div className="stat-result" key={itemCurrency}>
              <p className="muted">Период: {statStartDate} — {statEndDate}</p>
              <p className="income">Доход: {stat.income} {itemCurrency}</p>
              <p className="expense">Расход: {stat.expense} {itemCurrency}</p>
              <h2>Общий: {stat.total} {itemCurrency}</h2>
            </div>
          ))}

          {Object.keys(periodStats).length === 0 && (
            <div className="stat-result">
              <p className="muted">За этот период транзакций нет</p>
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Фильтр по категории</h2>

        <div className="filter-row">
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">Все категории</option>
            {[...new Set([...categories, ...transactions.map((item) => item.category)])].map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          <button className="primary" onClick={loadByCategory}>Показать</button>
        </div>
      </section>

      <section className="card">
        <h2>Мои счета</h2>

        <div className="list">
          {accounts.map((account) => (
            <div className="list-item" key={account.id}>
              <div>
                <strong>{account.name}</strong>
                <p className="muted">Старт: {account.initialBalance} {account.currency}</p>
              </div>

              <strong>{account.currentBalance} {account.currency}</strong>
            </div>
          ))}

          {accounts.length === 0 && <p className="muted">Счетов пока нет</p>}
        </div>
      </section>

      <section className="card">
        <h2>Транзакции</h2>

        <div className="list">
          {transactions.map((transaction) => {
            const account = accounts.find((item) => item.id === transaction.accountId);
            const transactionCurrency = account?.currency || "";

            return (
              <div className="list-item" key={transaction.id}>
                <div>
                  <strong>{transaction.category}</strong>
                  <p className="muted">{transaction.accountName} · {transaction.date}</p>
                  {transaction.comment && <p className="muted">{transaction.comment}</p>}
                </div>

                <strong className={transaction.type === "INCOME" ? "income" : "expense"}>
                  {transaction.type === "INCOME" ? "+" : "-"}
                  {transaction.amount} {transactionCurrency}
                </strong>
              </div>
            );
          })}

          {transactions.length === 0 && <p className="muted">Транзакций пока нет</p>}
        </div>
      </section>
    </div>
  );
}