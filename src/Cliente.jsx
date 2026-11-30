
import { useEffect, useState } from "react";
import { supabase } from "./supabase";


export default function Cliente() {
  const [clients, setClients] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [queueOpen, setQueueOpen] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [registration, setRegistration] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("barbearia-registration"));
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadSchedule() {
    const { data, error } = await supabase
      .from("queue_schedule")
      .select(`
        opening_time,
        closing_time,
        lunch_active,
        lunch_start_time,
        lunch_return_time,
        custom_message
      `)
      .eq("id", 1)
      .single();

    if (error) {
      console.error("Erro ao carregar horários:", error);
      return;
    }

    setSchedule(data);
  }

  async function loadQueue() {
    const { data, error } = await supabase.rpc("get_public_queue");

    if (error) {
      console.error("Erro ao carregar fila:", error);
      setError("Não foi possível carregar a fila: " + error.message);
      return;
    }

    setClients(data || []);

    const { data: settingsData, error: settingsError } = await supabase
      .from("queue_settings")
      .select("is_open")
      .eq("id", 1)
      .single();

    if (settingsError) {
      console.error("Erro ao consultar estado da fila:", settingsError.message);
    } else {
      setQueueOpen(settingsData.is_open);
    }

    if (registration) {
      const mine = (data || []).find(
        (c) => c.id === registration.client_id
      );

      if (mine) {
        const updated = {
          ...registration,
          attendance_status: mine.attendance_status,
          status: mine.status,
          position: mine.position,
        };

        setRegistration(updated);
        localStorage.setItem(
          "barbearia-registration",
          JSON.stringify(updated)
        );
      } else {
        const savedRegistration = JSON.parse(
          localStorage.getItem("barbearia-registration") || "null"
        );

        if (savedRegistration?.status === "cancelled") {
          setRegistration(savedRegistration);
        } else {
          localStorage.removeItem("barbearia-registration");
          setRegistration(null);
          setMessage(
            "Seu atendimento foi finalizado! Se desejar, você já pode entrar novamente na fila."
          );
        }
      }
    }
  }

  useEffect(() => {
    loadQueue();
    loadSchedule();

    const channel = supabase
      .channel("fila-publica")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "clients",
        },
        () => loadQueue()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queue_settings",
        },
        () => loadQueue()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queue_schedule",
        },
        () => loadSchedule()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function joinQueue(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!name.trim() || !phone.trim()) {
      setError("Preencha seu nome e WhatsApp.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.rpc("join_queue", {
      p_name: name.trim(),
      p_phone: phone.trim(),
    });

    setLoading(false);

    if (error) {
  console.error("Erro ao cadastrar cliente:", error);
  setError("Erro no cadastro: " + error.message);
  return;
}

    const result = Array.isArray(data) ? data[0] : data;

    if (!result) {
      setError("Não recebemos a confirmação do cadastro.");
      return;
    }

    const saved = {
      client_id: result.client_id,
      access_token: result.access_token,
      name: name.trim(),
      phone: phone.trim(),
      status: "waiting",
      position: result.queue_position,
      attendance_status: "pending",
    };

    setRegistration(saved);
    localStorage.setItem(
      "barbearia-registration",
      JSON.stringify(saved)
    );

    setName("");
    setPhone("");
    setMessage("Você entrou na fila com sucesso!");
    await loadQueue();
  }

  async function decide(decision) {
    if (!registration) return;

    setLoading(true);
    setError("");
    setMessage("");

    const { data, error } = await supabase.rpc("set_queue_decision", {
      p_client_id: registration.client_id,
      p_access_token: registration.access_token,
      p_decision: decision,
    });

    setLoading(false);

    if (error) {
      setError("Não foi possível atualizar sua participação.");
      return;
    }

    const updated = {
      ...registration,
      status: decision === "cancel" ? "cancelled" : "waiting",
      attendance_status:
        decision === "confirm" ? "confirmed" : "pending",
    };

    setRegistration(updated);
    localStorage.setItem(
      "barbearia-registration",
      JSON.stringify(updated)
    );

    setMessage(
      decision === "confirm"
        ? "Presença confirmada com sucesso!"
        : "Sua participação foi cancelada."
    );

    await loadQueue();
  }

  const waitingClients = clients
  .filter((c) => c.status === "waiting")
  .sort((a, b) => a.position - b.position);

const myPosition = waitingClients.findIndex(
  (c) => c.id === registration?.client_id
);

  const myClient = clients.find(
    (c) => c.id === registration?.client_id
  );

  const activeClients = clients.filter(
    (c) => c.status === "waiting" || c.status === "in_service"
  );
const sortedClients = [...activeClients].sort((a, b) => {
  if (a.status === "in_service") return -1;
  if (b.status === "in_service") return 1;
  return a.position - b.position;
});
  return (
    <div className="customer-page">
      <style>{`
        * { box-sizing: border-box; }
       body {
  margin: 0;
  background: #151b2b;
  color: #ffffff;
  font-family: Arial, sans-serif;
}

.customer-page {
  min-height: 100vh;
  padding: 25px 15px 45px;
  background: #151b2b;
}
        .customer-page {
          min-height: 100vh;
          padding: 25px 15px 45px;
        }
        .customer-container {
          max-width: 520px;
          margin: auto;
        }
        .customer-header {
          background: #151b2b;
          color: white;
          padding: 28px 20px;
          border-radius: 18px;
          text-align: center;
          margin-bottom: 20px;
        }
        .customer-header h1 {
          margin: 0 0 8px;
          font-size: 25px;
        }
        .customer-header p {
          margin: 0;
          color: #cbd2df;
          font-size: 13px;
        }
.customer-card {
  background: #202d43;
  color: #ffffff;
  border: 1px solid #35435d;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: 0 4px 15px #00000020;
}
        .customer-card h2 {
          font-size: 18px;
          margin: 0 0 16px;
        }
        .queue-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid #edf0f3;
}

.queue-item.in-service {
  background: #000000;
  border: 1px solid #c5a56e;
  border-radius: 12px;
  padding: 14px;
  margin: 8px 0;
}

.queue-item.in-service .queue-name {
  color: #15803d;
  font-weight: bold;
}

.queue-item.in-service .queue-status {
  color: #15803d;
  font-weight: bold;
}

.queue-item:last-child {
  border-bottom: 0;
}
        .queue-name { font-weight: 700; }
       .queue-status {
  font-size: 12px;
  background: #f3a623;
  color: #151b2b;
  font-weight: bold;
  padding: 7px 12px;
  border-radius: 20px;
  white-space: nowrap;
}
        .customer-page input {
          display: block;
          width: 100%;
          padding: 14px;
          border: 1px solid #dce1e8;
          border-radius: 10px;
          margin-bottom: 12px;
          font-size: 15px;
          color: #172033;
          background: white;
        }
        .customer-page button {
          width: 100%;
          padding: 14px;
          border: 0;
          border-radius: 10px;
          background: #e69514;
          color: #151b2b;
          font-size: 15px;
          font-weight: 700;
          cursor: pointer;
          margin-top: 5px;
        }
        .customer-page button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }
        .customer-page .confirm-button {
          background: #16834b;
          color: white;
        }
        .customer-page .cancel-button {
          background: #fff;
          color: #bd3030;
          border: 1px solid #e5baba;
        }
        .customer-message {
          padding: 12px;
          border-radius: 10px;
          background: #e7f7ed;
          color: #176b39;
          margin-bottom: 14px;
          font-size: 14px;
        }
        .customer-error {
          padding: 12px;
          border-radius: 10px;
          background: #fff0f0;
          color: #a62929;
          margin-bottom: 14px;
          font-size: 14px;
        }
        .customer-position {
          background: #151b2b;
          color: white;
          text-align: center;
          border-radius: 14px;
          padding: 20px;
          margin-bottom: 15px;
        }
        .customer-position strong {
          display: block;
          font-size: 36px;
          margin-top: 5px;
          color: #f3a623;
        }
        .customer-muted {
        color: #cbd2df;
        font-size: 13px;
        line-height: 1.5;
        }
      `}</style>

      <div className="customer-container">
        <header className="customer-header">
          <h1>BARBEARIA</h1>
          <p>Acompanhe sua posição na fila em tempo real</p>
        </header>
        {schedule && (
  <section className="customer-card">
    <h2>HORÁRIO DE FUNCIONAMENTO</h2>

    <p>
      Abertura: <strong>{schedule.opening_time?.slice(0, 5)}</strong>
    </p>

    <p>
      Fechamento: <strong>{schedule.closing_time?.slice(0, 5)}</strong>
    </p>

    {schedule.lunch_active && (
      <p>
        Almoço: <strong>
          {schedule.lunch_start_time?.slice(0, 5)}
          {" às "}
          {schedule.lunch_return_time?.slice(0, 5)}
        </strong>
      </p>
    )}
  </section>
)}

{schedule?.custom_message?.trim() && (
  <section className="customer-card">
    <h2>AVISO AOS CLIENTES</h2>
    <p>{schedule.custom_message}</p>
  </section>
)}

        {message && <div className="customer-message">{message}</div>}
        {error && <div className="customer-error">{error}</div>}

        <section className="customer-card">
          <h2>Fila de espera</h2>

          {activeClients.length === 0 ? (
            <p className="customer-muted">A fila está vazia no momento.</p>
          ) : (
           sortedClients.map((client) => (
             <div
  className={`queue-item ${client.status === "in_service" ? "in-service" : ""}`}
  key={client.id}
>
                <div>
                  <div className="queue-name">{client.name}</div>
                  <div className="customer-muted">
                    {client.status === "in_service"
                      ? "Em atendimento"
                      : client.attendance_status === "confirmed"
                      ? "Presença confirmada"
                      : "Aguardando"}
                  </div>
                </div>
                <span className="queue-status">
                  {client.status === "in_service"
                    ? "Cortando"
                    : `${waitingClients.findIndex((c) => c.id === client.id) + 1}º lugar`}
                </span>
              </div>
            ))
          )}

          <p className="customer-muted">
            A fila é atualizada automaticamente quando há alterações.
          </p>
        </section>

        {registration?.status === "waiting" && myClient && (
          <section className="customer-card">
            <h2>Sua participação</h2>
            <div className="customer-position">
              Sua posição
              <strong>
                {myClient.status === "in_service"
                  ? "Em atendimento"
                  : `${myPosition + 1}º`}
              </strong>
            </div>

            <p>
              Olá, <strong>{registration.name}</strong>!
            </p>

            <p className="customer-muted">
              {myClient.attendance_status === "confirmed"
                ? "Você confirmou que vai comparecer."
                : "Você ainda não confirmou sua presença."}
            </p>

            <button
              className="confirm-button"
              disabled={loading || myClient.attendance_status === "confirmed"}
              onClick={() => decide("confirm")}
            >
              {myClient.attendance_status === "confirmed"
                ? "Presença confirmada"
                : "Confirmar que vou"}
            </button>

            <button
              className="cancel-button"
              disabled={loading || myClient.status !== "waiting"}
              onClick={() => {
                if (window.confirm("Deseja realmente sair da fila?")) {
                  decide("cancel");
                }
              }}
            >
              Não vou mais
            </button>
          </section>
        )}

        {registration?.status === "cancelled" && (
  <section className="customer-card">
    <h2>Participação cancelada</h2>
    <p className="customer-muted">
      Você não está mais na fila.
    </p>

    <button
      onClick={() => {
        localStorage.removeItem("barbearia-registration");
        setRegistration(null);
        setMessage("");
        setError("");
      }}
    >
      Entrar novamente na fila
    </button>
  </section>
)}

        {registration?.status === "not_found" && (
  <section className="customer-card">
    <h2>Participação encerrada</h2>
    <p className="customer-muted">
      Sua participação anterior foi encerrada. Você já pode entrar novamente na fila.
    </p>

    <button
      onClick={() => {
        localStorage.removeItem("barbearia-registration");
        setRegistration(null);
        setMessage("");
        setError("");
      }}
    >
      Fazer novo cadastro
    </button>
  </section>
)}

        {!registration && (
          <section className="customer-card">
            <h2>Entrar na fila</h2>
            <p className="customer-muted">
              Informe seus dados para participar da fila.
            </p>
{!queueOpen && (
  <div className="queue-closed">
    <strong>Fila fechada no momento</strong>
    <p>Estamos temporariamente sem receber novos clientes.</p>
  </div>
)}
            {queueOpen && (
  <form onSubmit={joinQueue}>
              <input
                placeholder="Seu nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
              />

              <input
                placeholder="Seu WhatsApp com DDD"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                type="tel"
                maxLength={20}
              />

              <button disabled={loading}>
                {loading ? "Aguarde..." : "Entrar na fila"}
              </button>
             </form>
)}
          </section>
        )}
      </div>
    </div>
  );
}
