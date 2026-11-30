
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import Cliente from "./Cliente";

const initialClients = [];

export default function App() {
 const [clients, setClients] = useState([]);
 const [queueOpen, setQueueOpen] = useState(true);
const [schedule, setSchedule] = useState({
  opening_time: "08:00",
  closing_time: "18:00",
  lunch_active: false,
  lunch_return_time: "13:00",
  custom_message: "",
});
  const [currentId, setCurrentId] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [minutes, setMinutes] = useState("");
  const [search, setSearch] = useState("");
const [session, setSession] = useState(null);
const [loginUser, setLoginUser] = useState("");
const [loginPassword, setLoginPassword] = useState("");
const [loginError, setLoginError] = useState("");
const [loadingLogin, setLoadingLogin] = useState(true);

useEffect(() => {
  supabase.auth.getSession().then(({ data }) => {
    setSession(data.session);
    setLoadingLogin(false);
  });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    setSession(session);
  });

  return () => subscription.unsubscribe();
}, []);

async function handleLogin(e) {
  e.preventDefault();
  setLoginError("");

  if (loginUser.trim().toLowerCase() !== "clayton") {
    setLoginError("Usuário ou senha incorretos.");
    return;
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: "bcuca9488@gmail.com",
    password: loginPassword,
  });

  if (error) {
    setLoginError("Usuário ou senha incorretos.");
  }
}

async function handleLogout() {
  await supabase.auth.signOut();
}
  

useEffect(() => {
  if (!session) return;

  let active = true;

  async function loadClients() {
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Erro ao carregar clientes:", error.message);
      return;
    }

    if (!active) return;

    setClients(data);

    const { data: settingsData, error: settingsError } = await supabase
      .from("queue_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (settingsError) {
      console.error("Erro ao carregar estado da fila:", settingsError.message);
    } else {
      setQueueOpen(settingsData.is_open);
      const { data: scheduleData, error: scheduleError } = await supabase
  .from("queue_schedule")
  .select("*")
  .eq("id", 1)
  .single();

if (scheduleError) {
  console.error("Erro ao carregar horários:", scheduleError.message);
} else {
  setSchedule({
    ...scheduleData,
    opening_time: scheduleData.opening_time?.slice(0, 5) || "08:00",
    closing_time: scheduleData.closing_time?.slice(0, 5) || "18:00",
    lunch_return_time: scheduleData.lunch_return_time?.slice(0, 5) || "13:00",
  });
}
    }

    const currentClient = data.find(
      (client) => client.status === "in_service"
    );

    setCurrentId(currentClient ? currentClient.id : null);
  }

  loadClients();

  const channel = supabase
    .channel("admin-queue")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "clients",
      },
      loadClients
    )
    .subscribe();

  return () => {
    active = false;
    supabase.removeChannel(channel);
  };
}, [session]);



  const current = clients.find((c) => c.id === currentId);
  const waiting = clients.filter(
  (c) => c.status === "waiting" && c.id !== currentId
);
  const next = waiting[0];

  
async function addClient(e) {
  e.preventDefault();

  if (!name.trim() || !phone.trim()) {
    alert("Preencha o nome e o WhatsApp do cliente.");
    return;
  }

  const { data: lastClient, error: searchError } = await supabase
    .from("clients")
    .select("position")
    .eq("status", "waiting")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (searchError) {
    alert("Não foi possível consultar a fila.");
    console.error(searchError);
    return;
  }

  const nextPosition = (lastClient?.position || 0) + 1;

  const { error } = await supabase
    .from("clients")
    .insert({
      name: name.trim(),
      phone: phone.trim(),
      status: "waiting",
      position: nextPosition,
    });

  if (error) {
    alert("Erro ao adicionar cliente: " + error.message);
    console.error(error);
    return;
  }

  setName("");
  setPhone("");
}

  async function startService() {
  if (current || !next) return;

  const { error } = await supabase
    .from("clients")
    .update({ status: "in_service" })
    .eq("id", next.id);

  if (error) {
    alert("Erro ao iniciar atendimento: " + error.message);
    console.error(error);
    return;
  }

  setMinutes("");
}

 async function finishService() {
  if (!current) return;

  const { error } = await supabase
    .from("clients")
    .update({ status: "finished" })
    .eq("id", currentId);

  if (error) {
    alert("Erro ao finalizar atendimento: " + error.message);
    console.error(error);
    return;
  }

  setMinutes("");
}

 async function moveToEnd(id) {
  const { data: lastClient, error: searchError } = await supabase
    .from("clients")
    .select("position")
    .eq("status", "waiting")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (searchError) {
    alert("Não foi possível consultar a fila.");
    console.error(searchError);
    return;
  }

  const nextPosition = (lastClient?.position || 0) + 1;

  const { error } = await supabase
    .from("clients")
    .update({
      status: "waiting",
      position: nextPosition,
    })
    .eq("id", id);

  if (error) {
    alert("Erro ao mover cliente: " + error.message);
    console.error(error);
    return;
  }

  if (id === currentId) {
    setMinutes("");
  }
}

  async function removeClient(id) {
  if (!window.confirm("Deseja realmente remover este cliente?")) return;

  const { error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Erro ao remover cliente: " + error.message);
    console.error(error);
    return;
  }

  if (id === currentId) {
    setMinutes("");
  }
}

  function updateTime(value) {
    setMinutes(value);
  }
async function toggleQueue() {
  const newStatus = !queueOpen;

  const { error } = await supabase
    .from("queue_settings")
    .update({ is_open: newStatus })
    .eq("id", 1);

  if (error) {
    alert("Não foi possível alterar o estado da fila.");
    console.error(error);
    return;
  }

   setQueueOpen(newStatus);
}
async function closeDay() {
  if (!window.confirm(
    "Deseja encerrar o expediente? Todos os clientes que estão aguardando serão apagados."
  )) return;

  if (clients.some((c) => c.status === "in_service")) {
    alert("Finalize o atendimento atual antes de encerrar o expediente.");
    return;
  }

  const { error: closeError } = await supabase
    .from("queue_settings")
    .update({ is_open: false })
    .eq("id", 1);

  if (closeError) {
    alert("Não foi possível fechar a fila.");
    console.error(closeError);
    return;
  }

  setQueueOpen(false);

 const { error: deleteError } = await supabase
  .from("clients")
  .delete()
  .in("status", ["waiting", "finished"]);

  if (deleteError) {
    alert("A fila foi fechada, mas não foi possível apagar os clientes.");
    console.error(deleteError);
    return;
  }

  setClients((previous) =>
  previous.filter(
    (client) => !["waiting", "finished"].includes(client.status)
  )
);

  alert("Expediente encerrado com sucesso!");
}
async function saveSchedule() {
  const { error } = await supabase
    .from("queue_schedule")
    .update({
      opening_time: schedule.opening_time,
      closing_time: schedule.closing_time,
      lunch_active: schedule.lunch_active,
      lunch_return_time: schedule.lunch_return_time,
      custom_message: schedule.custom_message,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (error) {
    alert("Não foi possível salvar os horários.");
    console.error(error);
    return;
  }

  alert("Horários e avisos salvos com sucesso!");
}

const visibleClients = waiting.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const finished = clients.filter((c) => c.status === "finished").length;

  if (window.location.pathname === "/cliente") {
  return <Cliente />;
}
if (loadingLogin) {
  return <div style={{ padding: 40, textAlign: "center" }}>
    Carregando...
  </div>;
}


if (!session) {
  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #111827, #26344d)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      fontFamily: "Inter, Arial, sans-serif"
    }}>
      <form onSubmit={handleLogin} style={{
        background: "#ffffff",
        width: "100%",
        maxWidth: 440,
        padding: "45px 38px",
        borderRadius: 22,
        boxShadow: "0 25px 70px rgba(0,0,0,0.35)"
      }}>
        <div style={{
          width: 66,
          height: 66,
          borderRadius: 18,
          background: "#000000",
          display: "grid",
          placeItems: "center",
          fontSize: 34,
          marginBottom: 25
        }}>
          ✂
        </div>

        <div style={{
          color: "#c69a55",
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: 2,
          marginBottom: 10
        }}>
          ÁREA RESTRITA
        </div>

        <h1 style={{
          fontSize: 29,
          color: "#172033",
          margin: "0 0 10px"
        }}>
          Bem-vindo de volta!
        </h1>

        <p style={{
          color: "#7b8494",
          fontSize: 15,
          lineHeight: 1.6,
          marginBottom: 32
        }}>
          Entre com seus dados para acessar o painel da barbearia.
        </p>

        <label style={{
          display: "block",
          fontSize: 14,
          fontWeight: 700,
          color: "#344054",
          marginBottom: 9
        }}>
          Usuário
        </label>

        <input
          value={loginUser}
          onChange={(e) => setLoginUser(e.target.value)}
          placeholder="Digite seu usuário"
          autoComplete="username"
          style={{
            width: "100%",
            height: 56,
            padding: "0 16px",
            border: "1px solid #dce1e8",
            borderRadius: 11,
            fontSize: 16,
            marginBottom: 23,
            outline: "none"
          }}
        />

        <label style={{
          display: "block",
          fontSize: 14,
          fontWeight: 700,
          color: "#344054",
          marginBottom: 9
        }}>
          Senha
        </label>

        <input
          type="password"
          value={loginPassword}
          onChange={(e) => setLoginPassword(e.target.value)}
          placeholder="Digite sua senha"
          autoComplete="current-password"
          style={{
            width: "100%",
            height: 56,
            padding: "0 16px",
            border: "1px solid #dce1e8",
            borderRadius: 11,
            fontSize: 16,
            marginBottom: 18,
            outline: "none"
          }}
        />

        {loginError && (
          <p style={{
            color: "#c0392b",
            fontSize: 14,
            marginBottom: 15
          }}>
            {loginError}
          </p>
        )}

        <button type="submit" style={{
          width: "100%",
          height: 58,
          background: "#c69a55",
          color: "#172033",
          border: "none",
          borderRadius: 11,
          fontSize: 17,
          fontWeight: 800,
          cursor: "pointer",
          marginTop: 8
        }}>
          ENTRAR NO PAINEL →
        </button>

        <p style={{
          textAlign: "center",
          color: "#98a1af",
          fontSize: 12,
          marginTop: 28,
          marginBottom: 0
        }}>
          Sistema administrativo da barbearia
        </p>
      </form>
    </div>
  );
}

  return (
    <div className="app">
      <style>{`
        * { box-sizing: border-box; }
        body {
          margin: 0;
          background: #f4f5f7;
          color: #172033;
          font-family: Inter, Arial, sans-serif;
        }
        button, input {
  color: #151b2b;
  background-color: #ffffff;
}
        button { cursor: pointer; }
        .app { min-height: 100vh; }
        .topbar {
          background: #151b2b;
          color: white;
          padding: 20px 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
        }
        .brand { display: flex; align-items: center; gap: 12px; }
        .brand-icon {
          width: 43px; height: 43px; border-radius: 12px;
          display: grid; place-items: center;
          background: #e69514; color: #151b2b;
          font-size: 23px;
        }
        .brand h1 { font-size: 19px; margin: 0; }
        .brand p { margin: 4px 0 0; color: #aeb7c8; font-size: 12px; }
        .online {
          color: #a7edc0; font-size: 12px;
          background: #243a35; padding: 8px 12px;
          border-radius: 30px;
        }
        .container { max-width: 1200px; margin: auto; padding: 32px 22px; }
        .heading {
          display: flex; justify-content: space-between;
          align-items: center; gap: 15px; margin-bottom: 25px;
        }
        .heading h2 { margin: 0; font-size: 26px; }
        .heading p { color: #7c8798; margin: 7px 0 0; font-size: 14px; }
        .stats {
          display: grid; grid-template-columns: repeat(3, 1fr);
          gap: 16px; margin-bottom: 22px;
        }
        .stat, .panel {
          background: white; border: 1px solid #e8ebf0;
          border-radius: 15px; padding: 20px;
        }
        .stat-label { color: #7c8798; font-size: 13px; }
        .stat-number { font-size: 29px; font-weight: 750; margin-top: 10px; }
        .stat-icon { float: right; font-size: 22px; }
        .main-grid {
          display: grid; grid-template-columns: 1fr 1fr;
          gap: 18px; align-items: start;
        }
        .panel-title {
          font-size: 16px; font-weight: 700;
          margin: 0 0 17px;
        }
        .current-card {
          background: #172033; color: white;
          border-radius: 13px; padding: 20px;
        }
        .current-card .muted { color: #b7c1d1; font-size: 12px; }
        .current-name { font-size: 24px; font-weight: 700; margin: 9px 0; }
        .time-label { color: #c2cad6; font-size: 12px; margin-top: 20px; }
        .time-input {
          width: 100%; padding: 12px; border-radius: 9px;
          border: 1px solid #4a5568; background: #263147;
          color: white; margin-top: 8px;
        }
        .btn {
          border: 0; border-radius: 9px; padding: 12px 15px;
          font-weight: 650; font-size: 13px;
        }
        .btn-gold { background: #c69a55; color: #172033; }
        .btn-green { background: #16865b; color: white; }
        .btn-red { background: #fff0ef; color: #c23b34; }
        .btn-light { background: #eef1f5; color: #344054; }
        .btn:disabled { opacity: .45; cursor: not-allowed; }
        .full { width: 100%; margin-top: 13px; }
        .next-box {
          border: 1px dashed #d7dce5; border-radius: 12px;
          padding: 15px; margin-top: 15px;
        }
        .next-box strong { display: block; margin-top: 7px; }
        .form { display: grid; gap: 11px; }
        .field-label { font-size: 12px; color: #667085; font-weight: 650; }
        .field {
          width: 100%; border: 1px solid #dfe3e9;
          border-radius: 9px; padding: 12px;
          outline: none; margin-top: 6px; background: white;
        }
        .field:focus { border-color: #c69a55; }
        .queue-panel { margin-top: 18px; }
        .queue-header {
          display: flex; justify-content: space-between;
          align-items: center; gap: 12px; margin-bottom: 15px;
        }
        .queue-header h3 { margin: 0; font-size: 16px; }
        .client {
          display: flex; align-items: center; gap: 12px;
          padding: 13px 0; border-top: 1px solid #edf0f3;
        }
        .number {
          width: 34px; height: 34px; flex-shrink: 0;
          background: #f0f2f5; border-radius: 10px;
          display: grid; place-items: center; font-weight: 700;
          color: #596579; font-size: 13px;
        }
        .client-info { flex: 1; min-width: 0; }
        .client-info strong { font-size: 14px; display: block; }
        .client-info small { color: #8993a2; font-size: 12px; }
        .client-actions { display: flex; gap: 6px; }
        .small-btn {
          border: 0; border-radius: 7px; padding: 8px 9px;
          background: #eef1f5; color: #465267; font-size: 12px;
        }
        .empty {
          text-align: center; padding: 30px 10px;
          color: #8993a2; font-size: 13px;
        }
        .search { max-width: 210px; }
        .tag {
          font-size: 10px; color: #16865b;
          background: #e6f6ee; padding: 5px 8px;
          border-radius: 20px; white-space: nowrap;
        }
        .footer {
          text-align: center; color: #9aa3b1;
          font-size: 11px; padding: 25px;
        }
        @media(max-width: 750px) {
          .container { padding: 23px 14px; }
          .main-grid { grid-template-columns: 1fr; }
          .stats { gap: 9px; }
          .stat { padding: 13px; }
          .stat-number { font-size: 24px; }
          .stat-label { font-size: 11px; }
          .heading h2 { font-size: 22px; }
          .topbar { padding: 16px; }
          .client-actions { flex-direction: column; }
          .small-btn { padding: 7px; }
        }
      `}</style>

      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">✂</div>
          <div>
            <h1>BARBEARIA</h1>
            <p>Gerenciamento de fila</p>
          </div>
        </div>
        <div className="online">● Sistema ativo</div>
        <button className="btn btn-light" onClick={handleLogout}>
  Sair
</button>
      </header>

      <main className="container">
       <div className="heading">
  <div>
    <h2>Painel de controle</h2>
    <p>Gerencie seus atendimentos e organize sua fila.</p>
  </div>

 <button
  className={`btn ${queueOpen ? "btn-red" : "btn-green"}`}
  onClick={toggleQueue}
>
  {queueOpen ? "Fechar fila" : "Abrir fila"}
</button>
<button
  className="btn btn-red"
  onClick={closeDay}
>
  Finalizar dia
</button>
</div>


<details style={{
  marginBottom: 24,
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 16
}}>
  <summary style={{
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: 16
  }}>
    ⚙️ Horários e avisos
  </summary>

  <div style={{ marginTop: 20 }}>
    <h3>Horário de atendimento</h3>

    <label>Horário de abertura</label>
    <input
      type="time"
      value={schedule.opening_time}
      onChange={(e) =>
        setSchedule({ ...schedule, opening_time: e.target.value })
      }
    />

    <label>Horário de encerramento</label>
    <input
      type="time"
      value={schedule.closing_time}
      onChange={(e) =>
        setSchedule({ ...schedule, closing_time: e.target.value })
      }
    />

    <hr />

    <h3>Intervalo de almoço</h3>

    <label>
      <input
        type="checkbox"
        checked={schedule.lunch_active}
        onChange={(e) =>
          setSchedule({ ...schedule, lunch_active: e.target.checked })
        }
      />
      Está em horário de almoço
    </label>

    <label>Horário de retorno</label>
    <input
      type="time"
      value={schedule.lunch_return_time}
      onChange={(e) =>
        setSchedule({ ...schedule, lunch_return_time: e.target.value })
      }
    />

    <hr />

    <h3>Mensagem para os clientes</h3>

    <textarea
      value={schedule.custom_message}
      onChange={(e) =>
        setSchedule({ ...schedule, custom_message: e.target.value })
      }
      placeholder="Ex.: Estamos em horário de almoço. Retornaremos às 13h."
      rows={3}
    />

    <button className="btn btn-green" onClick={saveSchedule}>
      Salvar configurações
    </button>
  </div>
</details>



        <section className="stats">
          <div className="stat">
            <span className="stat-icon">👥</span>
            <div className="stat-label">Na fila</div>
            <div className="stat-number">{waiting.length}</div>
          </div>
          <div className="stat">
            <span className="stat-icon">✂️</span>
            <div className="stat-label">Em atendimento</div>
            <div className="stat-number">{current ? 1 : 0}</div>
          </div>
          <div className="stat">
            <span className="stat-icon">✓</span>
            <div className="stat-label">Finalizados</div>
            <div className="stat-number">{finished}</div>
          </div>
        </section>

        <section className="main-grid">
          <div className="panel">
            <h3 className="panel-title">✂ Atendimento atual</h3>

            {current ? (
              <div className="current-card">
                <div className="muted">CLIENTE NA CADEIRA</div>
                <div className="current-name">{current.name}</div>
                <div className="muted">{current.phone}</div>

                <div className="time-label">Previsão manual de término</div>
                <input
                  className="time-input"
                  type="number"
                  min="0"
                  placeholder="Quantos minutos faltam?"
                  value={minutes}
                  onChange={(e) => updateTime(e.target.value)}
                />

                <button className="btn btn-green full" onClick={finishService}>
                  ✓ Finalizar atendimento
                </button>

                <button
                  className="btn btn-red full"
                  onClick={() => moveToEnd(current.id)}
                >
                  Cliente ausente — mover para o final
                </button>
              </div>
            ) : (
              <div className="empty">
                <div style={{ fontSize: 32, marginBottom: 10 }}>💈</div>
                Nenhum atendimento iniciado.
                <button
                  className="btn btn-gold full"
                  disabled={!next}
                  onClick={startService}
                >
                  Iniciar próximo atendimento
                </button>
              </div>
            )}

            <div className="next-box">
              <span className="field-label">PRÓXIMO CLIENTE</span>
              {next ? (
                <>
                  <strong>{next.name}</strong>
                  <small style={{ color: "#8993a2" }}>{next.phone}</small>
                </>
              ) : (
                <strong style={{ color: "#8993a2" }}>Ninguém aguardando</strong>
              )}
            </div>
          </div>

          <div className="panel">
            <h3 className="panel-title">＋ Adicionar cliente</h3>
            <form className="form" onSubmit={addClient}>
              <label>
                <span className="field-label">NOME DO CLIENTE</span>
                <input
                  className="field"
                  placeholder="Ex.: João Silva"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>

              <label>
                <span className="field-label">WHATSAPP</span>
                <input
                  className="field"
                  placeholder="Ex.: (21) 99999-9999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>

              <button className="btn btn-gold full" type="submit">
                + Adicionar à fila
              </button>
            </form>
          </div>
        </section>

        <section className="panel queue-panel">
          <div className="queue-header">
            <h3>Fila de espera ({waiting.length})</h3>
            <input
              className="field search"
              placeholder="Buscar cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {visibleClients.length === 0 ? (
            <div className="empty">Nenhum cliente aguardando na fila.</div>
          ) : (
            visibleClients.map((client, index) => (
              <div className="client" key={client.id}>
                <div className="number">{index + 1}</div>
                <div className="client-info">
                  <strong>{client.name}</strong>
                  <small>{client.phone}</small>
                </div>
                {index === 0 && <span className="tag">PRÓXIMO</span>}
                <div className="client-actions">
                  <button
                    className="small-btn"
                    onClick={() => moveToEnd(client.id)}
                    title="Mover para o final"
                  >
                    ↻ Final
                  </button>
                  <button
                    className="small-btn"
                    onClick={() => removeClient(client.id)}
                    title="Remover cliente"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <div className="footer">
          Sistema de gerenciamento de fila • Primeira versão de desenvolvimento
        </div>
      </main>
    </div>
  );
}
