import { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import Button from "../components/Button";
import { api } from "../provider/api";
import { calcularKpisNoIntervalo, criarIntervaloMensal, validarIntervalo } from "../provider/dashboard";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import styles from "./Dashboard.module.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
);

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// O gráfico mostra o ano inteiro (Jan a Dez), sem depender do período.
// Sem filtro, as KPIs de cotações usam o último período.
const ANO_GRAFICO = new Date().getFullYear();
const FILTROS_RAPIDOS = [
  { meses: 1, rotulo: "Este mês" },
  { meses: 3, rotulo: "Últimos 3 meses" },
  { meses: 6, rotulo: "Últimos 6 meses" },
];

function formatPercent(valor) {
  const numero = Number(valor ?? 0);
  return `${numero.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function formataBadge(total, totalGeral) {
  if (!totalGeral || totalGeral === 0) {
    return "0 / 0";
  }

  return `${total} / ${totalGeral}`;
}

function montarDadosMensais(dados = []) {
  const mapMes = new Map();

  dados.forEach((item) => {
    const mes = Number(item?.mes ?? 0);
    if (mes > 0) {
      mapMes.set(mes, item);
    }
  });

  return MESES.map((label, index) => {
    const mesNumero = index + 1;
    const item = mapMes.get(mesNumero) ?? {};

    return {
      label,
      mes: mesNumero,
      totalCompras: Number(item.totalCompras ?? 0),
      totalVendas: Number(item.totalVendas ?? 0),
      lucro: Number(item.lucro ?? 0),
    };
  });
}

function Dashboard() {
  const [dadosDashboard, setDadosDashboard] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [cotacoes, setCotacoes] = useState({});
  const [carregandoKpis, setCarregandoKpis] = useState(true);
  const [erroKpis, setErroKpis] = useState("");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [erroFiltro, setErroFiltro] = useState("");
  const [intervalo, setIntervalo] = useState(null);

  useEffect(() => {
    let cancelado = false;
    async function carregarDadosDashboard() {
      try {
        setCarregando(true);
        setErro("");

        const { data: mensal } = await api.get("/movimentacoes/dados-mensais", {
          params: { ano: ANO_GRAFICO },
        });

        if (cancelado) return;
        setDadosDashboard({
          mensal: montarDadosMensais(Array.isArray(mensal) ? mensal : []),
        });
      } catch (error) {
        if (cancelado) return;
        const mensagem =
          error?.response?.data?.message ||
          error?.response?.data?.error ||
          "Não foi possível carregar os dados do dashboard.";

        setErro(mensagem);
        setDadosDashboard(null);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    carregarDadosDashboard();
    return () => { cancelado = true; };
  }, []);

  useEffect(() => {
    let cancelado = false;
    async function carregarKpis() {
      try {
        setCarregandoKpis(true);
        setErroKpis("");
        let resultado;
        if (intervalo) {
          const [respostaCotacoes, respostaSaidas] = await Promise.all([
            api.get("/movimentacoes/tipo/COTACAO"),
            api.get("/movimentacoes/tipo/SAIDA"),
          ]);
          resultado = calcularKpisNoIntervalo(
            respostaCotacoes.data, respostaSaidas.data, intervalo.inicio, intervalo.fim,
          );
        } else {
          let periodoId;
          try {
            const resposta = await api.get("/periodos/ultimo");
            periodoId = resposta.data?.id;
          } catch (error) {
            if (error.response?.status !== 404) throw error;
          }
          resultado = periodoId
            ? (await api.get(`/movimentacoes/${periodoId}/status-cotacoes`)).data
            : {};
        }
        if (!cancelado) setCotacoes(resultado);
      } catch (error) {
        if (!cancelado) {
          setErroKpis(
            error.response?.data?.message || error.message ||
            "Não foi possível carregar as KPIs.",
          );
        }
      } finally {
        if (!cancelado) setCarregandoKpis(false);
      }
    }
    carregarKpis();
    return () => { cancelado = true; };
  }, [intervalo]);

  function aplicarFiltro(event) {
    event.preventDefault();
    const mensagem = validarIntervalo(inicio, fim);
    setErroFiltro(mensagem);
    if (mensagem) return;
    setCarregandoKpis(true);
    setIntervalo({ inicio, fim });
  }

  function limparFiltro() {
    setInicio("");
    setFim("");
    setErroFiltro("");
    if (intervalo) setCarregandoKpis(true);
    setIntervalo(null);
  }

  function aplicarFiltroRapido(meses) {
    const novoIntervalo = criarIntervaloMensal(meses);
    setInicio(novoIntervalo.inicio);
    setFim(novoIntervalo.fim);
    setErroFiltro("");
    setCarregandoKpis(true);
    setIntervalo({ ...novoIntervalo, meses });
  }

  const chartData = useMemo(() => {
    const dadosMensais = dadosDashboard?.mensal ?? montarDadosMensais();

    return {
      labels: dadosMensais.map((mes) => mes.label),
      datasets: [
        {
          label: "Compras",
          data: dadosMensais.map((mes) => mes.totalCompras),
          backgroundColor: "#0052cc",
          borderRadius: 0,
        },
        {
          label: "Vendas",
          data: dadosMensais.map((mes) => mes.totalVendas),
          backgroundColor: "#ff9f1c",
          borderRadius: 0,
        },
        {
          label: "Lucro",
          data: dadosMensais.map((mes) => mes.lucro),
          backgroundColor: "#10b981",
          borderRadius: 0,
        },
      ],
    };
  }, [dadosDashboard]);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        align: "center",
        labels: {
          usePointStyle: true,
          pointStyle: "rect",
          boxWidth: 12,
          boxHeight: 12,
          color: "#64748b",
          font: {
            family: "sans-serif",
            size: 13,
            weight: "500",
          },
        },
      },
      tooltip: {
        backgroundColor: "#1e293b",
        padding: 12,
        callbacks: {
          label: (context) => `R$ ${Number(context.parsed.y).toLocaleString("pt-BR")}`,
        },
      },
    },
    scales: {
      y: {
        // Lucro pode ser negativo (mês com mais compras que vendas), então o eixo não fixa o mínimo em 0
        suggestedMin: 0,
        suggestedMax: Math.max(...chartData.datasets.flatMap((dataset) => dataset.data), 1000) * 1.2,
        ticks: {
          callback: (value) => `R$ ${Number(value) / 1000}k`,
          color: "#94a3b8",
          font: { size: 11 },
        },
        grid: {
          color: "#f1f5f9",
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: "#94a3b8",
          font: { size: 11 },
        },
      },
    },
  }), [chartData]);

  const kpisIndisponiveis = carregandoKpis || Boolean(erroKpis);

  return (
    <div className={styles.dashboardContainer}>
      <Header />
      <div className={styles.dashboardWrapper}>
        <form className={styles.filtro} onSubmit={aplicarFiltro} noValidate>
          <div className={styles.filtroTitulo}>
            <h1>Filtrar KPIs por data e horário</h1>
            <p id="descricao-filtro">Data de criação das cotações, no horário local. O gráfico anual não é alterado.</p>
          </div>
          <div className={styles.filtroCampos}>
            <label htmlFor="kpi-inicio">
              Data e hora inicial
              <input id="kpi-inicio" type="datetime-local" value={inicio}
                onChange={(event) => setInicio(event.target.value)}
                aria-describedby="descricao-filtro erro-filtro" aria-invalid={Boolean(erroFiltro)} />
            </label>
            <label htmlFor="kpi-fim">
              Data e hora final
              <input id="kpi-fim" type="datetime-local" value={fim}
                onChange={(event) => setFim(event.target.value)}
                aria-describedby="descricao-filtro erro-filtro" aria-invalid={Boolean(erroFiltro)} />
            </label>
            <div className={styles.filtrosRapidos} role="group" aria-label="Filtros rápidos das KPIs">
              {FILTROS_RAPIDOS.map(({ meses, rotulo }) => (
                <button key={meses} type="button" className={styles.filtroRapido}
                  aria-pressed={intervalo?.meses === meses && intervalo.inicio === inicio && intervalo.fim === fim}
                  onClick={() => aplicarFiltroRapido(meses)}>
                  {rotulo}
                </button>
              ))}
            </div>
            <Button type="submit">Aplicar filtro</Button>
            <Button estilo="editar" onClick={limparFiltro}>Limpar filtro</Button>
          </div>
          <p id="erro-filtro" className={styles.erroFiltro} role="alert">{erroFiltro}</p>
        </form>
        {erroKpis && <div className={styles.cardError} role="alert">{erroKpis}</div>}
        {erro ? (
          <div className={styles.cardError}>{erro}</div>
        ) : (
          <>
            <div className={styles.cardsGrid} aria-busy={carregandoKpis}>
              <div className={`${styles.card} ${styles.blueBorder}`}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitle}>Cotações que viraram Pedidos</span>
                </div>
                <div className={styles.cardBody}>
                  <h2 className={styles.cardValue}>
                    {kpisIndisponiveis ? "--" : formatPercent(cotacoes.porcentagemViraramPedidos)}
                  </h2>
                  <span className={styles.cardBadge}>
                    {kpisIndisponiveis
                      ? "--"
                      : formataBadge(
                        cotacoes.totalCotacoesViraramPedidos,
                        cotacoes.totalCotacoes,
                      )}
                  </span>
                </div>
              </div>

              <div className={`${styles.card} ${styles.greenBorder}`}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitle}>Cotações Concluídas Completamente</span>
                </div>
                <div className={styles.cardBody}>
                  <h2 className={styles.cardValue}>
                    {kpisIndisponiveis ? "--" : formatPercent(cotacoes.porcentagemConcluidasTotalmente)}
                  </h2>
                  <span className={styles.cardBadge}>
                    {kpisIndisponiveis
                      ? "--"
                      : formataBadge(
                        cotacoes.totalCotacoesConcluidasTotalmente,
                        cotacoes.totalCotacoes,
                      )}
                  </span>
                </div>
              </div>

              <div className={`${styles.card} ${styles.orangeBorder}`}>
                <div className={styles.cardHeader}>
                  <span className={styles.cardTitle}>Cotações Concluídas Parcialmente</span>
                </div>
                <div className={styles.cardBody}>
                  <h2 className={styles.cardValue}>
                    {kpisIndisponiveis ? "--" : formatPercent(cotacoes.porcentagemConcluidasParcial)}
                  </h2>
                  <span className={styles.cardBadge}>
                    {kpisIndisponiveis
                      ? "--"
                      : formataBadge(
                        cotacoes.totalCotacoesConcluidasParcial,
                        cotacoes.totalCotacoes,
                      )}
                  </span>
                </div>
              </div>
            </div>

            <div className={styles.chartSection}>
              <h3 className={styles.chartSectionTitle}>
                Compras, Vendas e Lucro por Mês ({ANO_GRAFICO})
              </h3>
              <div className={styles.chartContainer}>
                {carregando ? <p>Carregando gráfico...</p> : <Bar data={chartData} options={chartOptions} />}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Dashboard;